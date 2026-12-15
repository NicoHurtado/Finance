import { formatMoney, formatMoneyLabeled } from "@/lib/finance/format"
import type { InvestmentProduct } from "@/lib/finance/net-worth"

/**
 * Cómo se presenta una inversión en el inicio: "Inversiones en bolsa (Trii)"
 * o el nombre de la fiducuenta, su valor en pesos y una línea de detalle.
 */
export function investmentKpi({
  account,
  balance,
  valueCop,
}: InvestmentProduct) {
  const institution = account.institution.trim() || account.name
  const label =
    account.type === "investment"
      ? `Inversiones en bolsa (${institution})`
      : account.name

  let detail: string | undefined
  if (account.type === "investment") {
    const b = account.syncSource ? account.lastSyncBreakdown : undefined
    if (b && b.usd > 0)
      detail = `${formatMoneyLabeled(b.cop, "COP")} + ${formatMoneyLabeled(b.usd, "USD")}`
    else if (account.currency === "USD")
      detail = formatMoneyLabeled(balance, "USD")
  } else {
    const parts: string[] = []
    if (account.name.trim().toLowerCase() !== institution.toLowerCase())
      parts.push(institution)
    if (account.annualRate) parts.push(`${account.annualRate}% E.A.`)
    if (account.currency === "USD")
      parts.push(formatMoneyLabeled(balance, "USD"))
    detail = parts.join(" · ") || undefined
  }

  return {
    key: account.id,
    href: `/cuentas/${account.id}`,
    label,
    value: `${valueCop < 0 ? "-" : ""}${formatMoney(valueCop, "COP")}`,
    detail,
  }
}
