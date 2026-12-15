import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/mongodb";
import { getSettingsForUser } from "@/lib/db/queries";
import type { Currency } from "@/lib/types";
import { requireUid } from "@/lib/api-auth";
import { isWidgetId } from "@/lib/finance/home-widgets";

export const dynamic = "force-dynamic";

interface Preferences {
  defaultCurrency: Currency;
  lastUsedAccountId?: string;
  homeWidgets?: string[];
}

interface UserDoc {
  id: string;
  username: string;
  name?: string;
  preferences?: Preferences;
}

const DEFAULTS: Preferences = {
  defaultCurrency: "COP",
};

export async function GET() {
  const auth = await requireUid();
  if (auth instanceof NextResponse) return auth;
  const uid = auth;

  return NextResponse.json(await getSettingsForUser(uid));
}

export async function PATCH(req: Request) {
  const auth = await requireUid();
  if (auth instanceof NextResponse) return auth;
  const uid = auth;

  const patch = (await req.json()) as Partial<Preferences>;
  const db = await getDb();

  // Build a dotted $set so we only touch the keys provided, never clobber siblings.
  const set: Record<string, unknown> = {};
  if (patch.defaultCurrency !== undefined)
    set["preferences.defaultCurrency"] = patch.defaultCurrency;
  if (patch.lastUsedAccountId !== undefined)
    set["preferences.lastUsedAccountId"] = patch.lastUsedAccountId;
  if (patch.homeWidgets !== undefined) {
    const list = patch.homeWidgets;
    if (!Array.isArray(list) || list.length > 100 || !list.every(isWidgetId)) {
      return NextResponse.json({ error: "homeWidgets inválido" }, { status: 400 });
    }
    set["preferences.homeWidgets"] = [...new Set(list)];
  }

  if (Object.keys(set).length > 0) {
    await db.collection<UserDoc>("users").updateOne({ id: uid }, { $set: set });
  }

  const user = await db
    .collection<UserDoc>("users")
    .findOne({ id: uid }, { projection: { _id: 0, preferences: 1 } });

  return NextResponse.json(user?.preferences ?? DEFAULTS);
}
