import type { Account, CreditAccount, Currency, Transaction } from "@/lib/types"
import { transactionChangesBalance } from "./transactions"

/** Moneda en la que quedó registrado un movimiento. */
export function txCurrency(
  tx: Pick<Transaction, "currency">,
  account: Pick<Account, "currency">
): Currency {
  return tx.currency ?? account.currency
}

/**
 * Balance para cuentas no-fixed-income.
 * Débito: initial + ingresos - gastos + ajustes.
 * Crédito: initial + gastos - pagos (ingresos reducen deuda). El balance es la deuda actual.
 * Inversión: usa último ajuste si existe, sino initial + ingresos - gastos.
 *
 * Una tarjeta de crédito lleva una deuda por moneda. `currency` elige cuál;
 * sin él se usa la moneda de la cuenta (la deuda "principal"). El balance
 * inicial pertenece siempre a la moneda de la cuenta.
 */
/**
 * Redondea a centavos. Sumar y restar decimales (p. ej. US$20,00 comprados y
 * US$20,00 pagados) deja residuos como 0.0000000001 que se mostraban como
 * "-US$0.00"; así una deuda saldada queda en 0 exacto (sin "-0").
 */
export function roundMoney(amount: number): number {
  const rounded = Math.round(amount * 100) / 100
  return rounded === 0 ? 0 : rounded
}

export function accountBalance(
  account: Account,
  txs: Transaction[],
  now: Date = new Date(),
  currency: Currency = account.currency
): number {
  const nowTime = now.getTime()
  if (new Date(account.createdAt).getTime() > nowTime) return 0

  const inCurrency = (tx: Transaction) => txCurrency(tx, account) === currency

  // An adjustment is an absolute snapshot: only the most recent one matters.
  // Find it without allocating or sorting the complete history (O(n), rather
  // than O(n log n)), then add only movements made after that snapshot.
  let latestAdjustmentAt = Number.NEGATIVE_INFINITY
  let balance = currency === account.currency ? account.initialBalance : 0

  for (const tx of txs) {
    if (tx.accountId !== account.id || tx.kind !== "adjustment") continue
    if (!inCurrency(tx)) continue
    const time = new Date(tx.occurredAt).getTime()
    if (!Number.isFinite(time) || time > nowTime || time < latestAdjustmentAt)
      continue
    latestAdjustmentAt = time
    balance = tx.amount
  }

  for (const tx of txs) {
    if (tx.accountId !== account.id || tx.kind === "adjustment") continue
    if (!inCurrency(tx)) continue
    const time = new Date(tx.occurredAt).getTime()
    if (!Number.isFinite(time) || time > nowTime || time <= latestAdjustmentAt)
      continue
    balance += transactionChangesBalance(account.type, tx)
  }

  return roundMoney(balance)
}

export interface CreditDebts {
  /** Deuda en pesos (puede ser negativa si hay saldo a favor). */
  COP: number
  /** Deuda en dólares (puede ser negativa si hay saldo a favor). */
  USD: number
}

/** Las dos deudas de una tarjeta, cada una en su moneda. */
export function creditDebts(
  account: CreditAccount,
  txs: Transaction[],
  now: Date = new Date()
): CreditDebts {
  return {
    COP: accountBalance(account, txs, now, "COP"),
    USD: accountBalance(account, txs, now, "USD"),
  }
}

/** Convierte un monto entre COP y USD con la TRM. Sin TRM no hay conversión
 *  posible y se devuelve 0 (no se suman dólares como si fueran pesos). */
export function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency,
  usdToCop?: number | null
): number {
  if (from === to) return amount
  if (!usdToCop) return 0
  return from === "USD" ? amount * usdToCop : amount / usdToCop
}

/** Deuda general de la tarjeta (pesos + dólares) en la moneda pedida. */
export function creditTotalDebt(
  debts: CreditDebts,
  usdToCop?: number | null,
  to: Currency = "COP"
): number {
  return (
    convertCurrency(debts.COP, "COP", to, usdToCop) +
    convertCurrency(debts.USD, "USD", to, usdToCop)
  )
}

/** Deuda total de la tarjeta expresada en la moneda de su cupo. */
function debtAgainstLimit(
  account: CreditAccount,
  txs: Transaction[],
  usdToCop?: number | null
): number {
  const debts = creditDebts(account, txs)
  return (
    Math.max(0, convertCurrency(debts.COP, "COP", account.currency, usdToCop)) +
    Math.max(0, convertCurrency(debts.USD, "USD", account.currency, usdToCop))
  )
}

export function utilizationPct(
  account: CreditAccount,
  txs: Transaction[],
  usdToCop?: number | null
): number {
  const bal = debtAgainstLimit(account, txs, usdToCop)
  if (account.creditLimit <= 0) return 0
  return (bal / account.creditLimit) * 100
}

export function availableCredit(
  account: CreditAccount,
  txs: Transaction[],
  usdToCop?: number | null
): number {
  return Math.max(
    0,
    account.creditLimit - debtAgainstLimit(account, txs, usdToCop)
  )
}
