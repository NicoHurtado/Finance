import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { getDb } from "@/lib/db/mongodb"
import { ACCOUNT_PROJECTION } from "@/lib/db/queries"
import { parseAccountPatch } from "@/lib/finance/account-validation"
import { accountWidget } from "@/lib/finance/home-widgets"
import type { AccountDoc, UserDoc } from "@/lib/db/models"
import { requireUid } from "@/lib/api-auth"

export const dynamic = "force-dynamic"

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth
  const uid = auth

  const { id } = await params
  const db = await getDb()
  const accounts = db.collection<AccountDoc>("accounts")
  // Filter by userId so a user can only modify their own accounts.
  const current = await accounts.findOne(
    { id, userId: uid },
    { projection: { _id: 0, type: 1 } }
  )
  if (!current)
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 })

  let patch
  try {
    // Solo los campos del tipo de cuenta; null = quitar un campo opcional
    // (p. ej. quitar la meta de ahorro borra isGoal/goalTarget en la DB).
    patch = parseAccountPatch(current.type, await req.json())
  } catch (error) {
    const details = error instanceof ZodError ? error.issues : undefined
    return NextResponse.json(
      { error: "Cambio inválido", details },
      { status: 400 }
    )
  }

  const ops: { $set?: Record<string, unknown>; $unset?: Record<string, ""> } =
    {}
  if (Object.keys(patch.$set).length) ops.$set = patch.$set
  if (patch.unset.length)
    ops.$unset = Object.fromEntries(patch.unset.map((k) => [k, ""]))

  const doc = Object.keys(ops).length
    ? await accounts.findOneAndUpdate({ id, userId: uid }, ops, {
        returnDocument: "after",
        projection: ACCOUNT_PROJECTION,
      })
    : await accounts.findOne(
        { id, userId: uid },
        { projection: ACCOUNT_PROJECTION }
      )
  return NextResponse.json(doc)
}

/**
 * Borra la cuenta y todo lo que depende de ella: sus movimientos, sus
 * suscripciones (si no, el cron las seguiría cobrando a una cuenta que ya no
 * existe) y las referencias en el usuario (mapeo de SMS, última cuenta usada,
 * casilla del inicio). Las patas de traslados que viven en OTRAS cuentas se
 * conservan: esa plata sí salió o entró de ellas.
 *
 * La cuenta se borra de última: si algo falla a mitad de camino, sigue ahí y
 * se puede reintentar.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth
  const uid = auth

  const { id } = await params
  const db = await getDb()
  const exists = await db
    .collection("accounts")
    .countDocuments({ id, userId: uid }, { limit: 1 })
  if (!exists) return NextResponse.json({ ok: true })

  await db.collection("transactions").deleteMany({ accountId: id, userId: uid })
  await db
    .collection("subscriptions")
    .deleteMany({ accountId: id, userId: uid })

  const users = db.collection<UserDoc>("users")
  const user = await users.findOne(
    { id: uid },
    { projection: { _id: 0, "bankSms.accountMap": 1 } }
  )
  const mapped = Object.entries(user?.bankSms?.accountMap ?? {})
    .filter(([, accountId]) => accountId === id)
    .map(([key]) => [`bankSms.accountMap.${key}`, ""] as const)
  if (mapped.length) {
    await users.updateOne({ id: uid }, { $unset: Object.fromEntries(mapped) })
  }
  await users.updateOne(
    { id: uid, "preferences.lastUsedAccountId": id },
    { $unset: { "preferences.lastUsedAccountId": "" } }
  )
  await users.updateOne(
    { id: uid },
    { $pull: { "preferences.homeWidgets": accountWidget(id) } }
  )

  await db.collection("accounts").deleteOne({ id, userId: uid })
  return NextResponse.json({ ok: true })
}
