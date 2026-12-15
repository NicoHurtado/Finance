import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/mongodb";
import type { UserDoc } from "@/lib/db/models";
import { getSettingsForUser } from "@/lib/db/queries";
import { requireUid } from "@/lib/api-auth";
import { isWidgetId } from "@/lib/finance/home-widgets";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  defaultCurrency: z.enum(["COP", "USD"]).optional(),
  lastUsedAccountId: z.string().min(1).max(100).optional(),
  homeWidgets: z
    .array(z.string().refine(isWidgetId, "Casilla inválida"))
    .max(100)
    .transform((list) => [...new Set(list)])
    .optional(),
});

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

  let patch: z.infer<typeof patchSchema>;
  try {
    patch = patchSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Preferencias inválidas" }, { status: 400 });
  }

  // Dotted $set: only touch the keys provided, never clobber siblings.
  const set = Object.fromEntries(
    Object.entries(patch)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [`preferences.${key}`, value]),
  );
  const db = await getDb();
  if (Object.keys(set).length > 0) {
    await db.collection<UserDoc>("users").updateOne({ id: uid }, { $set: set });
  }
  return NextResponse.json(await getSettingsForUser(uid));
}
