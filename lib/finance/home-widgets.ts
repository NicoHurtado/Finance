import type { Account } from "@/lib/types"

/**
 * Casillas del resumen del inicio. "Patrimonio total" siempre va primero y no
 * se configura; las demás se guardan, en orden, en las preferencias de cada
 * usuario:
 *   - "income", "expense", "debt": siempre visibles, solo se pueden mover.
 *   - "account:<id>": el saldo de una cuenta; se ponen y se quitan a gusto.
 */
export type WidgetId = "income" | "expense" | "debt" | `account:${string}`

export const FIXED_WIDGETS = ["income", "expense", "debt"] as const

export function isFixedWidget(id: string): boolean {
  return (FIXED_WIDGETS as readonly string[]).includes(id)
}

export function isWidgetId(id: unknown): id is WidgetId {
  return (
    typeof id === "string" &&
    (isFixedWidget(id) || /^account:[A-Za-z0-9_-]{1,64}$/.test(id))
  )
}

export const accountWidget = (accountId: string): WidgetId =>
  `account:${accountId}`

export function widgetAccountId(id: string): string | null {
  return id.startsWith("account:") ? id.slice("account:".length) : null
}

/**
 * Las casillas a mostrar, en orden. Sin preferencia guardada: las inversiones
 * que tenga (bolsa y renta fija) y luego las fijas. Se descartan las de cuentas que
 * ya no existen o están inactivas, y las fijas nunca faltan.
 */
export function resolveWidgets(
  saved: readonly string[] | undefined,
  accounts: Account[]
): WidgetId[] {
  const active = new Set(
    accounts.filter((a) => a.active !== false).map((a) => a.id)
  )
  const base: readonly string[] = saved ?? [
    ...accounts
      .filter(
        (a) =>
          a.active !== false &&
          (a.type === "investment" || a.type === "fixed_income")
      )
      .sort((a, b) =>
        a.type === b.type ? 0 : a.type === "investment" ? -1 : 1
      )
      .map((a) => accountWidget(a.id)),
    ...FIXED_WIDGETS,
  ]
  const out: WidgetId[] = []
  for (const id of base) {
    if (!isWidgetId(id) || out.includes(id)) continue
    const accountId = widgetAccountId(id)
    if (accountId && !active.has(accountId)) continue
    out.push(id)
  }
  for (const id of FIXED_WIDGETS) if (!out.includes(id)) out.push(id)
  return out
}
