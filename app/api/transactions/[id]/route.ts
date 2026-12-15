import { NextResponse } from "next/server"
import { getDb } from "@/lib/db/mongodb"
import type { Account, Transaction } from "@/lib/types"
import type { TransactionDoc } from "@/lib/db/models"
import { OWNED_PROJECTION } from "@/lib/db/queries"
import { requireUid } from "@/lib/api-auth"
import { ZodError } from "zod"
import { parseTransaction } from "@/lib/finance/transaction-validation"

export const dynamic = "force-dynamic"

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth
  const uid = auth

  const { id } = await params
  let patch: Partial<Transaction>
  try {
    patch = (await req.json()) as Partial<Transaction>
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 })
  }
  const db = await getDb()
  const {
    id: _ignore,
    userId: _uidIgnore,
    ...rest
  } = patch as {
    id?: string
    userId?: string
    [k: string]: unknown
  }
  void _ignore
  void _uidIgnore
  const current = await db
    .collection<Transaction>("transactions")
    .findOne({ id, userId: uid })
  if (!current)
    return NextResponse.json(
      { error: "Transacción no encontrada" },
      { status: 404 }
    )

  let next: Transaction
  try {
    next = parseTransaction({ ...current, ...rest, id: current.id })
  } catch (error) {
    const details = error instanceof ZodError ? error.issues : undefined
    return NextResponse.json(
      { error: "Transacción inválida", details },
      { status: 400 }
    )
  }
  const account = await db
    .collection<Account>("accounts")
    .findOne({ id: next.accountId, userId: uid })
  if (!account)
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 })
  if (next.kind === "adjustment" && account.type !== "investment") {
    return NextResponse.json(
      { error: "Los ajustes absolutos solo aplican a inversiones" },
      { status: 400 }
    )
  }
  if (next.currency && account.type !== "credit") {
    return NextResponse.json(
      {
        error: "Solo las tarjetas de crédito llevan movimientos en otra moneda",
      },
      { status: 400 }
    )
  }
  if (current.kind !== "transfer" && next.kind === "transfer") {
    return NextResponse.json(
      { error: "Un traslado se crea con sus dos movimientos" },
      { status: 400 }
    )
  }
  if (current.kind === "transfer") {
    if (
      next.kind !== "transfer" ||
      next.accountId !== current.accountId ||
      next.direction !== current.direction ||
      next.transferPairId !== current.transferPairId ||
      next.currency !== current.currency
    ) {
      return NextResponse.json(
        { error: "No se puede cambiar la estructura de un traslado" },
        { status: 400 }
      )
    }
    // Un traslado entre monedas tiene un monto distinto en cada pata: solo se
    // sincroniza la fecha; el monto se edita en cada lado.
    const pair = await db
      .collection<Transaction>("transactions")
      .find({ transferPairId: current.transferPairId, userId: uid })
      .toArray()
    const pairAccounts = await db
      .collection<Account>("accounts")
      .find({ id: { $in: pair.map((t) => t.accountId) }, userId: uid })
      .toArray()
    const currencies = new Set(
      pair.map(
        (t) =>
          t.currency ?? pairAccounts.find((a) => a.id === t.accountId)?.currency
      )
    )
    await db
      .collection<Transaction>("transactions")
      .updateMany(
        { transferPairId: current.transferPairId, userId: uid },
        {
          $set:
            currencies.size > 1
              ? { occurredAt: next.occurredAt }
              : { amount: next.amount, occurredAt: next.occurredAt },
        }
      )
  }
  // Solo se escriben los campos que el cliente mandó, y con el valor ya
  // validado (y normalizado) por el esquema; cualquier otro campo se ignora.
  const { installments, currency } = rest as {
    installments?: unknown
    currency?: unknown
  }
  // Un plan de cuotas solo vive en gastos de tarjetas de crédito: si el
  // movimiento deja de serlo (o se pide null), se vuelve a una cuota.
  const keepInstallments = next.kind === "expense" && account.type === "credit"
  if (installments && !keepInstallments) {
    return NextResponse.json(
      {
        error:
          "Solo las compras con tarjeta de crédito se pueden diferir a cuotas",
      },
      { status: 400 }
    )
  }
  const editable = [
    "accountId",
    "kind",
    "amount",
    "category",
    "description",
    "occurredAt",
    "direction",
    "transferPairId",
  ] as const
  const $set: Record<string, unknown> = {}
  for (const key of editable) {
    if (key in rest && next[key] !== undefined) $set[key] = next[key]
  }
  if (installments) $set.installments = next.installments
  if (next.currency && next.currency !== account.currency)
    $set.currency = next.currency
  const $unset: Record<string, ""> = {}
  if (!installments && (installments === null || !keepInstallments))
    $unset.installments = ""
  // La moneda de la cuenta no se guarda: sin campo = moneda de la cuenta.
  if (
    currency !== undefined &&
    (!next.currency || next.currency === account.currency)
  )
    $unset.currency = ""
  const update: {
    $set?: Record<string, unknown>
    $unset?: Record<string, "">
  } = {}
  if (Object.keys($set).length > 0) update.$set = $set
  if (Object.keys($unset).length > 0) update.$unset = $unset
  const doc = await db
    .collection<TransactionDoc>("transactions")
    .findOneAndUpdate({ id, userId: uid }, update, {
      returnDocument: "after",
      projection: OWNED_PROJECTION,
    })
  return NextResponse.json(doc)
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth
  const uid = auth

  const { id } = await params
  const db = await getDb()
  const transactions = db.collection<TransactionDoc>("transactions")
  const target = await transactions.findOne(
    { id, userId: uid },
    { projection: { _id: 0, kind: 1, transferPairId: 1 } }
  )
  if (!target) return NextResponse.json({ ok: true, deleted: [] })
  // Un traslado son dos patas: se borran juntas en una sola operación, para
  // que nunca quede una sola y "aparezca" o "desaparezca" plata.
  const filter =
    target.kind === "transfer" && target.transferPairId
      ? { userId: uid, transferPairId: target.transferPairId }
      : { userId: uid, id }
  const ids = (
    await transactions.find(filter, { projection: { _id: 0, id: 1 } }).toArray()
  ).map((t) => t.id)
  await transactions.deleteMany(filter)
  return NextResponse.json({ ok: true, deleted: ids })
}
