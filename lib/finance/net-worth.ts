import type { Account, Currency, Transaction } from "@/lib/types"
import { accountBalance, txCurrency } from "./credit"
import { fixedIncomeBalance } from "./fixed-income"
import { creditPaymentSummary } from "./installments"
import { txTime } from "./time"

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
        const txsInCurrency = transactionsInCurrency(
          account,
          accountTxs,
          currency
        )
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

/** % cambio vs hace 30 días aprox. */
export function monthlyChangePct(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): number {
  const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const pastTime = past.getTime()
  const txsPast = txs.filter((t) => txTime(t) <= pastTime)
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
 * Las inversiones del usuario, una por cuenta: bolsa y renta fija
 * (fiducuentas, cajitas, CDT), en el orden que eligió.
 */
export function investmentProducts(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): InvestmentProduct[] {
  const grouped = groupTransactionsByAccount(txs)
  return accounts
    .filter(
      (a): a is InvestmentProduct["account"] =>
        a.active !== false &&
        (a.type === "investment" || a.type === "fixed_income")
    )
    .map((account) => {
      const balance = computeAccountBalance(
        account,
        grouped.get(account.id) ?? [],
        now
      )
      return {
        account,
        balance,
        valueCop: toBaseCurrency(balance, account.currency, usdToCop),
      }
    })
}

export type AssetKind = "investment" | "fixed_income" | "cash"

export interface BreakdownItem {
  id: string
  name: string
  /** En pesos, siempre positivo. */
  value: number
}

export interface NetWorthBreakdown {
  /** assets - debt */
  total: number
  assets: number
  debt: number
  /** Los activos por tipo (solo los que tienen saldo), de mayor a menor cuenta. */
  groups: { kind: AssetKind; total: number; items: BreakdownItem[] }[]
  debts: BreakdownItem[]
}

const ASSET_KINDS: AssetKind[] = ["investment", "fixed_income", "cash"]

/**
 * De qué está hecho el patrimonio. Una tarjeta de crédito con saldo a favor
 * cuenta como plata disponible, y una cuenta en rojo, como deuda.
 */
export function netWorthBreakdown(
  accounts: Account[],
  txs: Transaction[],
  now: Date = new Date(),
  usdToCop?: number | null
): NetWorthBreakdown {
  const grouped = groupTransactionsByAccount(txs)
  const assetsByKind: Record<AssetKind, BreakdownItem[]> = {
    investment: [],
    fixed_income: [],
    cash: [],
  }
  const debts: BreakdownItem[] = []
  for (const a of accounts) {
    const balance = accountBalanceInBase(
      a,
      grouped.get(a.id) ?? [],
      usdToCop,
      now
    )
    const value = a.type === "credit" ? -balance : balance
    if (Math.abs(value) < 0.5) continue
    const item = { id: a.id, name: a.name, value: Math.abs(value) }
    if (value < 0) debts.push(item)
    else if (a.type === "investment" || a.type === "fixed_income")
      assetsByKind[a.type].push(item)
    else assetsByKind.cash.push(item)
  }
  const sum = (items: BreakdownItem[]) => items.reduce((s, i) => s + i.value, 0)
  const byValue = (a: BreakdownItem, b: BreakdownItem) => b.value - a.value
  const groups = ASSET_KINDS.map((kind) => ({
    kind,
    total: sum(assetsByKind[kind]),
    items: assetsByKind[kind].sort(byValue),
  })).filter((g) => g.items.length > 0)
  const assets = groups.reduce((s, g) => s + g.total, 0)
  const debt = sum(debts)
  return {
    total: assets - debt,
    assets,
    debt,
    groups,
    debts: debts.sort(byValue),
  }
}
