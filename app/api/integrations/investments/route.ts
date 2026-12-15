import { NextResponse } from "next/server"
import { withRetry } from "@/lib/db/retry"
import { clientIp, rateLimit } from "@/lib/rate-limit"
import { findUserByToken } from "@/lib/integrations/bank-sms-server"
import {
  investmentSyncSchema,
  syncInvestment,
} from "@/lib/integrations/investment-sync-server"
import { formatMoneyLabeled } from "@/lib/finance/format"

export const dynamic = "force-dynamic"

/**
 * Recibe el valor de una cartera de inversión (hoy, Trii) desde fuera de la
 * app: una tarea programada lee la cartera con el conector de Trii y la manda
 * aquí con el token personal de Coffee (Cuentas → Mensajes), el mismo de los
 * SMS del banco. Cuerpo JSON:
 *
 *   { "source": "trii", "cop": 1500000, "usd": 120.5 }
 *
 * `cop` y `usd` son el valor de la cartera en cada moneda; los dólares se
 * pasan a la moneda de la cuenta con la TRM del día. Opcionalmente, `cash`
 * ({ cop, usd }) y `positions` ([{ symbol, market: "co"|"us"|"fund",
 * currency, quantity?, price?, marketValue, costBasis?, unrealizedPnl? }])
 * traen el detalle que se lista en la pestaña de la cuenta.
 */
function reply(
  ok: boolean,
  message: string,
  status = 200,
  extra: Record<string, unknown> = {}
) {
  return NextResponse.json({ ok, message, ...extra }, { status })
}

export async function POST(req: Request) {
  const limit = rateLimit(`${clientIp(req)}:investments`, 20, 60_000)
  if (!limit.ok)
    return reply(false, "Demasiadas solicitudes, intenta en un momento", 429)

  const token = (req.headers.get("authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim()
  if (!token)
    return reply(false, "Falta el token (encabezado Authorization)", 401)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return reply(false, "El cuerpo debe ser JSON", 400)
  }
  const parsed = investmentSyncSchema.safeParse(body)
  if (!parsed.success) {
    return reply(
      false,
      parsed.error.issues[0]?.message ?? "Datos inválidos",
      400
    )
  }

  const user = await withRetry(() => findUserByToken(token))
  if (!user) return reply(false, "Token inválido o revocado", 401)

  const result = await withRetry(() => syncInvestment(user.id, parsed.data))
  if (!result.ok) return reply(false, result.message, result.status)

  return reply(
    true,
    `${result.accountName}: ${formatMoneyLabeled(result.balance, result.currency)}`,
    200,
    {
      accountId: result.accountId,
      balance: result.balance,
      currency: result.currency,
      ...(result.usdToCop ? { usdToCop: result.usdToCop } : {}),
    }
  )
}
