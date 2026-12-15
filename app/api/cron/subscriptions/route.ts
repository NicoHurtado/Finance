import { NextResponse } from "next/server"
import { v4 as uuid } from "uuid"
import { getDb } from "@/lib/db/mongodb"
import type {
  AccountDoc,
  SubscriptionDoc,
  TransactionDoc,
} from "@/lib/db/models"
import { bogotaDay } from "@/lib/finance/bogota"
import { lastDayOfMonth } from "@/lib/finance/subscriptions"
import { getUsdToCop } from "@/lib/finance/trm-server"

export const dynamic = "force-dynamic"

/**
 * Daily job (see vercel.json) that turns due subscriptions into real expense
 * transactions. A subscription is due today when its billingDay matches the
 * Colombian day of month (clamped to the last day for shorter months, e.g.
 * 31 → 28/29 Feb) and it hasn't already been charged this calendar month.
 *
 * Each subscription is first *claimed* by atomically setting its
 * lastChargedMonth; only the run that wins the claim inserts the expense, so
 * a retry or two overlapping runs can never double-charge.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get("authorization")
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const today = bogotaDay()
  const isLastDayOfMonth = today.day === lastDayOfMonth(today.year, today.month)

  const db = await getDb()
  const subscriptions = db.collection<SubscriptionDoc>("subscriptions")
  const due = await subscriptions
    .find({
      active: true,
      lastChargedMonth: { $ne: today.monthKey },
      $or: [
        { billingDay: today.day },
        ...(isLastDayOfMonth ? [{ billingDay: { $gt: today.day } }] : []),
      ],
    })
    .toArray()

  let charged = 0
  const skipped: string[] = []
  const occurredAt = new Date().toISOString()
  for (const sub of due) {
    const account = await db
      .collection<AccountDoc>("accounts")
      .findOne(
        { id: sub.accountId, userId: sub.userId },
        { projection: { _id: 0, type: 1, currency: 1 } }
      )
    if (!account) {
      // Su cuenta ya no existe: se pausa en vez de crear un gasto huérfano.
      await subscriptions.updateOne(
        { id: sub.id, userId: sub.userId },
        { $set: { active: false } }
      )
      skipped.push(sub.id)
      continue
    }

    // Moneda: una tarjeta de crédito lleva la deuda en la moneda del cobro;
    // otra cuenta recibe el monto convertido a su moneda con la TRM del día.
    let amount = sub.amount
    let currency: TransactionDoc["currency"]
    if (sub.currency !== account.currency) {
      if (account.type === "credit") {
        currency = sub.currency
      } else {
        const rate = (await getUsdToCop())?.rate
        if (!rate) {
          skipped.push(sub.id) // sin TRM se reintenta mañana
          continue
        }
        amount =
          Math.round(
            (sub.currency === "USD" ? sub.amount * rate : sub.amount / rate) *
              100
          ) / 100
      }
    }

    const claim = await subscriptions.updateOne(
      {
        id: sub.id,
        userId: sub.userId,
        lastChargedMonth: { $ne: today.monthKey },
      },
      { $set: { lastChargedMonth: today.monthKey } }
    )
    if (claim.modifiedCount === 0) continue // otra ejecución ya la cobró

    const tx: TransactionDoc = {
      id: uuid(),
      accountId: sub.accountId,
      kind: "expense",
      amount,
      category: sub.category,
      description: sub.name,
      occurredAt,
      ...(currency ? { currency } : {}),
      userId: sub.userId,
    }
    try {
      await db.collection<TransactionDoc>("transactions").insertOne(tx)
    } catch (error) {
      // Se libera el cobro para que la próxima ejecución lo reintente.
      await subscriptions.updateOne(
        { id: sub.id, userId: sub.userId },
        { $unset: { lastChargedMonth: "" } }
      )
      throw error
    }
    charged++
  }

  return NextResponse.json({ ok: true, charged, skipped, date: today.date })
}
