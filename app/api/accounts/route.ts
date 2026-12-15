import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { ZodError } from "zod";
import { getDb } from "@/lib/db/mongodb";
import { getAccountsForUser } from "@/lib/db/queries";
import { parseNewAccount } from "@/lib/finance/account-validation";
import { requireUid } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUid();
  if (auth instanceof NextResponse) return auth;
  const uid = auth;

  return NextResponse.json(await getAccountsForUser(uid));
}

export async function POST(req: Request) {
  const auth = await requireUid();
  if (auth instanceof NextResponse) return auth;
  const uid = auth;

  let input;
  try {
    // Solo pasan los campos del modelo: los de sincronización los escribe la
    // integración, nunca el cliente.
    input = parseNewAccount(await req.json());
  } catch (error) {
    const details = error instanceof ZodError ? error.issues : undefined;
    return NextResponse.json({ error: "Cuenta inválida", details }, { status: 400 });
  }

  // Respect client-supplied id/createdAt (optimistic UI) so client and DB agree.
  // userId always comes from the session — never trust the client for ownership.
  const account = {
    ...input,
    id: input.id ?? uuid(),
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
  const db = await getDb();
  await db.collection("accounts").insertOne({ ...account, userId: uid });
  return NextResponse.json(account, { status: 201 });
}
