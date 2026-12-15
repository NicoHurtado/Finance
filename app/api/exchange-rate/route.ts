import { NextResponse } from "next/server"
import { requireUid } from "@/lib/api-auth"
import { getUsdToCop } from "@/lib/finance/trm-server"

export const dynamic = "force-dynamic"

export async function GET() {
  const auth = await requireUid()
  if (auth instanceof NextResponse) return auth

  const rate = await getUsdToCop()
  if (!rate)
    return NextResponse.json(
      { error: "No se pudo obtener la TRM" },
      { status: 503 }
    )
  return NextResponse.json(rate)
}
