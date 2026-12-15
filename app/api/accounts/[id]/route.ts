import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/mongodb";
import type { Account } from "@/lib/types";
import { requireUid } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUid();
  if (auth instanceof NextResponse) return auth;
  const uid = auth;

  const { id } = await params;
  const patch = (await req.json()) as Partial<Account>;
  const db = await getDb();
  // Strip fields the client must never override.
  const { id: _ignore, userId: _uidIgnore, ...rest } = patch as {
    id?: string;
    userId?: string;
    [k: string]: unknown;
  };
  void _ignore;
  void _uidIgnore;

  // Los datos de sincronización los escribe solo la integración; los viejos
  // campos de IBKR (syncUrl/syncToken) sí se pueden borrar (null) pero no fijar.
  for (const k of ["lastSyncDate", "lastSyncAt", "lastSyncBreakdown", "lastSyncHoldings", "syncUrl", "syncToken"]) {
    if (rest[k] !== null) delete rest[k];
  }

  // Nulls mean "remove this field" (JSON can't carry undefined): translate to $unset
  // so e.g. quitar la meta de ahorro realmente borre isGoal/goalTarget en la DB.
  const toSet: Record<string, unknown> = {};
  const toUnset: Record<string, ""> = {};
  for (const [k, v] of Object.entries(rest)) {
    if (v === null) toUnset[k] = "";
    else toSet[k] = v;
  }
  const ops: Record<string, unknown> = {};
  if (Object.keys(toSet).length) ops.$set = toSet;
  if (Object.keys(toUnset).length) ops.$unset = toUnset;

  // Filter by userId so a user can only modify their own accounts.
  if (Object.keys(ops).length) {
    await db.collection<Account>("accounts").updateOne({ id, userId: uid }, ops);
  }

  // Return doc without legacy syncToken / userId
  const doc = await db.collection<Account>("accounts").findOne(
    { id, userId: uid },
    { projection: { _id: 0, syncToken: 0, userId: 0 } },
  );
  return NextResponse.json(doc);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUid();
  if (auth instanceof NextResponse) return auth;
  const uid = auth;

  const { id } = await params;
  const db = await getDb();
  await db.collection("accounts").deleteOne({ id, userId: uid });
  await db.collection("transactions").deleteMany({ accountId: id, userId: uid });
  return NextResponse.json({ ok: true });
}
