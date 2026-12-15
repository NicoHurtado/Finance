import { NextResponse } from "next/server"
import { ZodError } from "zod"
import { getDb } from "@/lib/db/mongodb"
import type { SubscriptionDoc } from "@/lib/db/models"
import { OWNED_PROJECTION } from "@/lib/db/queries"
import { subscriptionPatchSchema } from "@/lib/finance/subscriptions"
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
  let patch
  try {
    patch = subscriptionPatchSchema.parse(await req.json())
  } catch (error) {
    const details = error instanceof ZodError ? error.issues : undefined
    return NextResponse.json(
      { error: "Cambio inválido", details },
      { status: 400 }
    )
  }

  const db = await getDb()
  if (patch.accountId) {
    const owns = await db
      .collection("accounts")
      .countDocuments({ id: patch.accountId, userId: uid }, { limit: 1 })
    if (!owns)
      return NextResponse.json(
        { error: "Cuenta no encontrada" },
        { status: 404 }
      )
  }

  const subscriptions = db.collection<SubscriptionDoc>("subscriptions")
  const doc = Object.keys(patch).length
    ? await subscriptions.findOneAndUpdate(
        { id, userId: uid },
        { $set: patch },
        { returnDocument: "after", projection: OWNED_PROJECTION }
      )
    : await subscriptions.findOne(
        { id, userId: uid },
        { projection: OWNED_PROJECTION }
      )
  if (!doc)
    return NextResponse.json(
      { error: "Suscripción no encontrada" },
      { status: 404 }
    )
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
  await db.collection("subscriptions").deleteOne({ id, userId: uid })
  return NextResponse.json({ ok: true })
}
