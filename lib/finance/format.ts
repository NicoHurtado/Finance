import type { AccountType, Currency, TransactionKind } from "@/lib/types"

const SYMBOL: Record<Currency, string> = { USD: "$", COP: "$" }

/** True when the amount rounds to zero at the currency's precision. */
function roundsToZero(amount: number, currency: Currency): boolean {
  return Math.abs(amount) < (currency === "COP" ? 0.5 : 0.005)
}

// Crear un Intl.NumberFormat es caro (mucho más que usarlo) y formatMoney se
// llama cientos de veces por pantalla: se crea uno por cantidad de decimales.
const NO_DECIMALS = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})
const TWO_DECIMALS = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatMoney(
  amount: number,
  currency: Currency = "USD"
): string {
  const abs = Math.abs(amount)
  const formatted = (currency === "COP" ? NO_DECIMALS : TWO_DECIMALS).format(
    abs
  )
  return `${SYMBOL[currency]}${formatted}`
}

/** Como formatMoney, pero los dólares llevan "US$" para no confundirlos con
 *  pesos cuando conviven en la misma pantalla (p. ej. tarjetas de crédito). */
export function formatMoneyLabeled(amount: number, currency: Currency): string {
  return currency === "USD"
    ? `US${formatMoney(amount, "USD")}`
    : formatMoney(amount, currency)
}

/** Format a real signed value. `formatMoney` intentionally formats magnitude only. */
export function formatSignedMoney(
  amount: number,
  currency: Currency = "USD"
): string {
  return `${amount < 0 && !roundsToZero(amount, currency) ? "-" : ""}${formatMoney(amount, currency)}`
}

/** Credit balances are debt; asset-account balances keep their natural sign. */
export function formatAccountBalance(
  accountType: AccountType,
  balance: number,
  currency: Currency
): string {
  return formatSignedMoney(
    accountType === "credit" ? -balance : balance,
    currency
  )
}

export function signedAmount(
  kind: TransactionKind,
  amount: number,
  currency: Currency = "USD"
) {
  const money = formatMoneyLabeled(amount, currency)
  if (kind === "income") return `+${money}`
  if (kind === "expense") return `-${money}`
  if (kind === "transfer") return `↔ ${money}`
  return money
}

export function formatPct(n: number, digits = 1) {
  return `${n >= 0 ? "+" : ""}${n.toFixed(digits)}%`
}

/** Una deuda se muestra con "-" delante; si no hay deuda (0 o residuo), sin signo. */
export function formatDebt(amount: number, currency: Currency): string {
  return `${amount > 0 && !roundsToZero(amount, currency) ? "-" : ""}${formatMoneyLabeled(amount, currency)}`
}
