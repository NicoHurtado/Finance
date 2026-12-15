import "server-only"
import { v4 as uuidv4 } from "uuid"
import { z } from "zod"
import { getDb } from "@/lib/db/mongodb"
import type { Owned, TransactionDoc } from "@/lib/db/models"
import { OWNED_PROJECTION } from "@/lib/db/queries"
import { bogotaDay } from "@/lib/finance/bogota"
import { getUsdToCop } from "@/lib/finance/trm-server"
import {
  SYNC_SOURCES,
  combineBalance,
  holdingsTotals,
  syncDescription,
  type SyncSource,
} from "@/lib/finance/sync"
import type { InvestmentAccount, InvestmentHoldings } from "@/lib/types"

const amount = z.number().finite().min(0).max(1e13)
const signed = z.number().finite().min(-1e13).max(1e13)

const positionSchema = z.object({
  symbol: z.string().trim().min(1).max(40),
  name: z.string().trim().max(120).optional(),
  market: z.enum(["co", "us", "fund"]),
  currency: z.enum(["COP", "USD"]),
  quantity: amount.optional(),
  price: amount.optional(),
  marketValue: amount,
  costBasis: amount.optional(),
  unrealizedPnl: signed.optional(),
})

/**
 * Lo que manda la integración: el valor de la cartera separado por moneda
 * (`cop` y `usd`, tal como lo reporta la plataforma) o ya sumado en la moneda
 * de la cuenta (`balance`). `account` (id o nombre) solo hace falta si hay más
 * de una cuenta sincronizada con la misma plataforma.
 */
export const investmentSyncSchema = z
  .object({
    source: z
      .enum(Object.keys(SYNC_SOURCES) as [SyncSource, ...SyncSource[]])
      .default("trii"),
    account: z.string().trim().min(1).max(200).optional(),
    cop: amount.optional(),
    usd: amount.optional(),
    balance: amount.optional(),
    /** Efectivo por moneda y posiciones: se guardan para listarlos en la cuenta. */
    cash: z
      .object({ cop: amount.default(0), usd: amount.default(0) })
      .optional(),
    positions: z.array(positionSchema).max(300).optional(),
  })
  .refine(
    (b) =>
      b.cop != null ||
      b.usd != null ||
      b.balance != null ||
      b.cash != null ||
      b.positions != null,
    {
      message: "Envía cop, usd, balance o cash/positions",
    }
  )
export type InvestmentSyncInput = z.infer<typeof investmentSyncSchema>

export type InvestmentSyncResult =
  | {
      ok: true
      accountId: string
      accountName: string
      currency: InvestmentAccount["currency"]
      balance: number
      usdToCop?: number
    }
  | { ok: false; status: number; message: string }

async function findTarget(uid: string, input: InvestmentSyncInput) {
  const db = await getDb()
  const accounts = await db
    .collection<Owned<InvestmentAccount>>("accounts")
    .find({ userId: uid, type: "investment" }, { projection: OWNED_PROJECTION })
    .toArray()

  if (input.account) {
    const needle = input.account.toLowerCase()
    const byId = accounts.find((a) => a.id === input.account)
    if (byId) return byId
    const byName = accounts.filter(
      (a) =>
        a.name.trim().toLowerCase() === needle ||
        a.institution.trim().toLowerCase() === needle
    )
    return byName.length === 1
      ? byName[0]
      : byName.length > 1
        ? "ambiguous"
        : null
  }

  const linked = accounts.filter(
    (a) => a.syncSource === input.source && a.active !== false
  )
  if (linked.length === 1) return linked[0]
  if (linked.length > 1) return "ambiguous"

  // Primera sincronización: se enlaza la cuenta de la plataforma si ya existe
  // una con su nombre, y si no, se crea en pesos para que quede lista sola.
  const label = SYNC_SOURCES[input.source].toLowerCase()
  const named = accounts.filter(
    (a) =>
      a.active !== false &&
      (a.name.toLowerCase().includes(label) ||
        a.institution.toLowerCase().includes(label))
  )
  if (named.length > 1) return "ambiguous"
  const account: InvestmentAccount = named[0] ?? {
    id: uuidv4(),
    type: "investment",
    institution: SYNC_SOURCES[input.source],
    name: SYNC_SOURCES[input.source],
    currency: "COP",
    initialBalance: 0,
    createdAt: new Date().toISOString(),
    color: "teal",
    miniLabel: SYNC_SOURCES[input.source].toUpperCase().slice(0, 5),
    showOnHome: true,
  }
  if (named[0]) {
    await db
      .collection("accounts")
      .updateOne(
        { id: account.id, userId: uid },
        { $set: { syncSource: input.source } }
      )
  } else {
    await db
      .collection("accounts")
      .insertOne({ ...account, syncSource: input.source, userId: uid })
  }
  return { ...account, syncSource: input.source }
}

/**
 * Fija el valor de una cuenta de inversión con lo que reporta la plataforma.
 * El balance de una inversión es su último ajuste, así que se registra (o, si
 * ya se sincronizó hoy, se actualiza) un único ajuste por cuenta y por día.
 */
export async function syncInvestment(
  uid: string,
  input: InvestmentSyncInput
): Promise<InvestmentSyncResult> {
  const account = await findTarget(uid, input)
  if (account === "ambiguous") {
    return {
      ok: false,
      status: 409,
      message: `Hay varias cuentas que coinciden; indica "account" con el id de la cuenta`,
    }
  }
  if (!account) {
    return {
      ok: false,
      status: 404,
      message: `No existe una cuenta de inversión llamada "${input.account}"`,
    }
  }

  const holdings: InvestmentHoldings | null =
    input.cash || input.positions
      ? {
          cash: input.cash ?? { cop: 0, usd: 0 },
          positions: input.positions ?? [],
        }
      : null
  // Si solo llega el detalle, el valor por moneda sale de sumarlo.
  const fromHoldings = holdings ? holdingsTotals(holdings) : null
  const cop = input.cop ?? fromHoldings?.cop ?? 0
  const usd = input.usd ?? fromHoldings?.usd ?? 0
  let rate: number | undefined
  let balance: number
  if (input.balance != null) {
    balance = input.balance
  } else {
    const needsRate = account.currency === "COP" ? usd !== 0 : cop !== 0
    if (needsRate) rate = (await getUsdToCop())?.rate
    const combined = combineBalance(account.currency, cop, usd, rate ?? null)
    if (combined == null) {
      return {
        ok: false,
        status: 503,
        message: "No se pudo obtener la TRM para convertir los dólares",
      }
    }
    balance = combined
  }

  const db = await getDb()
  const now = new Date()
  // "Hoy" en Colombia: una sincronización a las 8 p. m. sigue siendo del día.
  const today = bogotaDay(now)
  await db.collection<TransactionDoc>("transactions").updateOne(
    {
      userId: uid,
      accountId: account.id,
      kind: "adjustment",
      description: syncDescription(input.source),
      occurredAt: { $gte: today.startIso, $lt: today.endIso },
    },
    {
      $set: { amount: balance, occurredAt: now.toISOString() },
      $setOnInsert: { id: uuidv4(), category: "Otro" },
    },
    { upsert: true }
  )

  await db.collection("accounts").updateOne(
    { id: account.id, userId: uid },
    {
      $set: {
        syncSource: input.source,
        lastSyncDate: today.date,
        lastSyncAt: now.toISOString(),
        lastSyncBreakdown:
          input.balance != null
            ? {
                cop: account.currency === "COP" ? balance : 0,
                usd: account.currency === "USD" ? balance : 0,
              }
            : { cop, usd, ...(rate ? { usdToCop: rate } : {}) },
        // Sin detalle en esta sincronización no se deja uno viejo que ya no cuadra.
        ...(holdings ? { lastSyncHoldings: holdings } : {}),
      },
      ...(holdings ? {} : { $unset: { lastSyncHoldings: "" } }),
    }
  )

  return {
    ok: true,
    accountId: account.id,
    accountName: account.name,
    currency: account.currency,
    balance,
    ...(rate ? { usdToCop: rate } : {}),
  }
}
