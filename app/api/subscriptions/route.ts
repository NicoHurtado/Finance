import { NextResponse } from "next/server"
import { v4 as uuid } from "uuid"
import { ZodError } from "zod"
import { getDb } from "@/lib/db/mongodb"
import { getSubscriptionsForUser } from "@/lib/db/queries"
import { newSubscriptionSchema } from "@/lib/finance/subscriptions"
import type { Subscription } from "@/lib/types"
import { requireUid } from "@/lib/api-auth"

export const dynamic = "force-dynamic"

export async function GET() {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth
  const uid = auth

  return NextResponse.json(await getSubscriptionsForUser(uid))
}

export async function POST(req: Request) {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth
  const uid = auth

  let input
  try {
    input = newSubscriptionSchema.parse(await req.json())
  } catch (error) {
    const details = error instanceof ZodError ? error.issues : undefined
    return NextResponse.json(
      { error: "Suscripción inválida", details },
      { status: 400 }
    )
  }

  const db = await getDb()
  const owns = await db
    .collection("accounts")
    .countDocuments({ id: input.accountId, userId: uid }, { limit: 1 })
  if (!owns)
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 })

  const subscription: Subscription = {
    ...input,
    id: input.id ?? uuid(),
    createdAt: input.createdAt ?? new Date().toISOString(),
  }
  await db
    .collection("subscriptions")
    .insertOne({ ...subscription, userId: uid })
  return NextResponse.json(subscription, { status: 201 })
}
