import type { AccountType, Currency, TransactionKind } from "@/lib/types";

const SYMBOL: Record<Currency, string> = { USD: "$", COP: "$" };

export function formatMoney(amount: number, currency: Currency = "USD"): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: currency === "COP" ? 0 : 2,
    maximumFractionDigits: currency === "COP" ? 0 : 2,
  }).format(abs);
  return `${SYMBOL[currency]}${formatted}`;
}

/** Como formatMoney, pero los dólares llevan "US$" para no confundirlos con
 *  pesos cuando conviven en la misma pantalla (p. ej. tarjetas de crédito). */
export function formatMoneyLabeled(amount: number, currency: Currency): string {
  return currency === "USD" ? `US${formatMoney(amount, "USD")}` : formatMoney(amount, currency);
}

/** Format a real signed value. `formatMoney` intentionally formats magnitude only. */
export function formatSignedMoney(
  amount: number,
  currency: Currency = "USD",
): string {
  return `${amount < 0 ? "-" : ""}${formatMoney(amount, currency)}`;
}

/** Credit balances are debt; asset-account balances keep their natural sign. */
export function formatAccountBalance(
  accountType: AccountType,
  balance: number,
  currency: Currency,
): string {
  return formatSignedMoney(accountType === "credit" ? -balance : balance, currency);
}

export function signedAmount(kind: TransactionKind, amount: number, currency: Currency = "USD") {
  const money = formatMoneyLabeled(amount, currency);
  if (kind === "income") return `+${money}`;
  if (kind === "expense") return `-${money}`;
  if (kind === "transfer") return `↔ ${money}`;
  return money;
}

export function formatPct(n: number, digits = 1) {
  return `${n >= 0 ? "+" : ""}${n.toFixed(digits)}%`;
}
