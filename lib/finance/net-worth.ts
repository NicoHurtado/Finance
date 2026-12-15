import type { Account, Currency, Transaction } from "@/lib/types"
import { accountBalance, txCurrency } from "./credit"
import { fixedIncomeBalance } from "./fixed-income"
import { creditPaymentSummary } from "./installments"

export function computeAccountBalance(
  account: Account,
  txs: Transaction[],
  now: Date = new Date()
): number {
  if (account.type === "fixed_income")
    return fixedIncomeBalance(account, txs, now)
  return accountBalance(account, txs, now)
}

export function groupTransactionsByAccount(
  txs: Transaction[]
): Map<string, Transaction[]> {
  const grouped = new Map<string, Transaction[]>()
  for (const tx of txs) {
    const current = grouped.get(tx.accountId)
    if (current) current.push(tx)
    else grouped.set(tx.accountId, [tx])
  }
  return grouped
}

/** Calculate every balance with a single pass to partition transactions. */
export function computeAccountBalances(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date()
): Map<string, number> {
  const grouped = groupTransactionsByAccount(txs)
  return new Map(
    accounts.map((account) => [
      account.id,
      computeAccountBalance(account, grouped.get(account.id) ?? [], now),
    ])
  )
}

/** Monedas en las que una cuenta puede tener saldo. Las tarjetas de crédito
 *  llevan deuda en pesos y en dólares por separado; el resto, solo la suya. */
export function accountCurrencies(account: Account): Currency[] {
  if (account.type !== "credit") return [account.currency]
  return account.currency === "USD" ? ["USD", "COP"] : ["COP", "USD"]
}

/** Movimientos de una cuenta registrados en una moneda concreta. */
export function transactionsInCurrency(
  account: Account,
  txs: Transaction[],
  currency: Currency
): Transaction[] {
  return txs.filter((tx) => txCurrency(tx, account) === currency)
}

/** Saldo de la cuenta en COP sumando todas sus monedas (deuda general en
 *  las tarjetas de crédito: pesos + dólares convertidos con la TRM). */
export function accountBalanceInBase(
  account: Account,
  txs: Transaction[],
  usdToCop?: number | null,
  now: Date = new Date()
): number {
  if (account.type !== "credit")
    return toBaseCurrency(
      computeAccountBalance(account, txs, now),
      account.currency,
      usdToCop
    )
  let total = 0
  for (const currency of accountCurrencies(account))
    total += toBaseCurrency(
      accountBalance(account, txs, now, currency),
      currency,
      usdToCop
    )
  return total
}

/** Monto de un movimiento en COP. Solo los movimientos marcados en USD (los
 *  de tarjetas de crédito en dólares) se convierten con la TRM. */
export function transactionAmountInBase(
  tx: Pick<Transaction, "amount" | "currency">,
  usdToCop?: number | null
): number {
  return toBaseCurrency(tx.amount, tx.currency ?? "COP", usdToCop)
}

/** Convert a balance to COP. USD accounts use TRM if available, otherwise kept as-is. */
export function toBaseCurrency(
  balance: number,
  currency: string,
  usdToCop?: number | null
): number {
  if (currency === "USD" && usdToCop) return balance * usdToCop
  return balance
}

export function netWorth(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): number {
  return portfolioTotals(accounts, txs, now, usdToCop).netWorth
}

export interface PortfolioTotals {
  netWorth: number
  /** Activos líquidos menos el próximo pago de las tarjetas (no la deuda total). */
  liquidNetWorth: number
  investments: { cop: number; usd: number }
  /** Deuda general en COP: todo lo que se debe en tarjetas (pesos + dólares
   *  convertidos con la TRM), incluidas las cuotas futuras. */
  debt: number
  /** Parte de la deuda general que está en dólares, en USD. */
  debtUsd: number
  /** Lo que sí o sí toca pagar en el próximo corte: compras a 1 cuota + la
   *  cuota del mes (con intereses) de las compras diferidas. */
  nextPayment: number
}

/** All headline totals from one grouped balance calculation. */
export function portfolioTotals(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): PortfolioTotals {
  const grouped = groupTransactionsByAccount(txs)
  let net = 0
  let liquid = 0
  let investmentCop = 0
  let investmentUsd = 0
  let debt = 0
  let debtUsd = 0
  let nextPayment = 0

  for (const account of accounts) {
    const accountTxs = grouped.get(account.id) ?? []
    if (account.type === "credit") {
      // Cada moneda es una deuda distinta (con su saldo a favor y sus cuotas).
      for (const currency of accountCurrencies(account)) {
        const txsInCurrency = transactionsInCurrency(account, accountTxs, currency)
        const balance = accountBalance(account, txsInCurrency, now, currency)
        const balanceCop = toBaseCurrency(balance, currency, usdToCop)
        net -= balanceCop
        if (balance <= 0) {
          // Saldo a favor en la tarjeta: es plata disponible.
          liquid -= balanceCop
          continue
        }
        debt += balanceCop
        if (currency === "USD") debtUsd += balance
        // La liquidez solo descuenta el pago del mes, no las cuotas futuras.
        const payment = toBaseCurrency(
          creditPaymentSummary(txsInCurrency, balance, now).monthlyPayment,
          currency,
          usdToCop
        )
        nextPayment += payment
        liquid -= payment
      }
      continue
    }
    const balance = computeAccountBalance(account, accountTxs, now)
    const balanceCop = toBaseCurrency(balance, account.currency, usdToCop)
    net += balanceCop
    if (account.type === "investment") {
      investmentCop += balanceCop
      if (account.currency === "USD") investmentUsd += balance
    } else {
      liquid += balanceCop
    }
  }

  return {
    netWorth: net,
    liquidNetWorth: liquid,
    investments: { cop: investmentCop, usd: investmentUsd },
    debt,
    debtUsd,
    nextPayment,
  }
}

/** Patrimonio sin las inversiones de bolsa (plata que sí se puede tocar),
 *  descontando solo el próximo pago de las tarjetas. */
export function liquidNetWorth(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): number {
  return portfolioTotals(accounts, txs, now, usdToCop).liquidNetWorth
}

/** Total en cuentas de inversión: en COP (vía TRM) y el subtotal en USD. */
export function investmentsTotal(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): { cop: number; usd: number } {
  return portfolioTotals(accounts, txs, now, usdToCop).investments
}

/** % cambio vs hace 30 días aprox. */
export function monthlyChangePct(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): number {
  const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const txsPast = txs.filter((t) => new Date(t.occurredAt) <= past)
  const current = portfolioTotals(accounts, txs, now, usdToCop).netWorth
  const previous = portfolioTotals(accounts, txsPast, past, usdToCop).netWorth
  if (previous === 0) return 0
  return ((current - previous) / Math.abs(previous)) * 100
}

/** Un lugar donde hay plata invertida (bolsa, fiducuenta, CDT…) y su valor. */
export interface InvestmentProduct {
  account: Extract<Account, { type: "investment" | "fixed_income" }>
  /** Saldo en la moneda de la cuenta. */
  balance: number
  /** Saldo en pesos (los dólares con la TRM). */
  valueCop: number
}

/**
 * Las inversiones del usuario, una por cuenta: primero las de bolsa, luego las
 * de renta fija (fiducuentas, CDT), cada grupo en el orden que eligió.
 */
export function investmentProducts(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): InvestmentProduct[] {
  const grouped = groupTransactionsByAccount(txs)
  const rank = (a: Account) => (a.type === "investment" ? 0 : 1)
  return accounts
    .filter(
      (a): a is InvestmentProduct["account"] =>
        a.active !== false && (a.type === "investment" || a.type === "fixed_income")
    )
    .sort((a, b) => rank(a) - rank(b) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((account) => {
      const balance = computeAccountBalance(account, grouped.get(account.id) ?? [], now)
      return { account, balance, valueCop: toBaseCurrency(balance, account.currency, usdToCop) }
    })
}
