"use client"
import { useMemo } from "react"
import { startOfMonth } from "date-fns"
import {
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  Landmark,
  LineChart,
  PiggyBank,
  type LucideIcon,
} from "lucide-react"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import {
  computeAccountBalance,
  groupTransactionsByAccount,
  portfolioTotals,
  toBaseCurrency,
  transactionAmountInBase,
} from "@/lib/finance/net-worth"
import { creditDebts, creditTotalDebt } from "@/lib/finance/credit"
import {
  formatDebt,
  formatMoney,
  formatMoneyLabeled,
} from "@/lib/finance/format"
import {
  isFixedWidget,
  resolveWidgets,
  widgetAccountId,
  type WidgetId,
} from "@/lib/finance/home-widgets"
import type { Account, Transaction } from "@/lib/types"
import { txTime } from "@/lib/finance/time"

export interface SummaryWidget {
  id: WidgetId
  label: string
  value: string
  detail?: string
  /** Filas de detalle (p. ej. la deuda de cada tarjeta). */
  breakdown?: { label: string; value: string }[]
  valueTone?: "up" | "down" | "neutral"
  icon: LucideIcon
  href?: string
  /** La cuenta de la casilla, para mostrar el logo de su entidad. */
  account?: Pick<Account, "institution" | "name" | "color">
  fixed: boolean
}

const signedCop = (n: number) => `${n < 0 ? "-" : ""}${formatMoney(n, "COP")}`

/** La casilla de una cuenta, según su tipo. */
function accountSummary(
  account: Account,
  txs: Transaction[],
  usdToCop: number | null
): Omit<SummaryWidget, "id" | "fixed"> {
  const href = `/cuentas/${account.id}`
  const logo = {
    institution: account.institution,
    name: account.name,
    color: account.color,
  }
  const institution = account.institution.trim() || account.name

  if (account.type === "credit") {
    const debts = creditDebts(account, txs)
    const total = creditTotalDebt(debts, usdToCop)
    return {
      label: account.name,
      value: formatDebt(total, "COP"),
      detail: [
        `Crédito · ${institution}`,
        debts.USD > 0 ? `incluye ${formatMoneyLabeled(debts.USD, "USD")}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      valueTone: total > 0.5 ? "down" : "neutral",
      icon: CreditCard,
      href,
      account: logo,
    }
  }

  const balance = computeAccountBalance(account, txs)
  const valueCop = toBaseCurrency(balance, account.currency, usdToCop)

  if (account.type === "investment") {
    const b = account.syncSource ? account.lastSyncBreakdown : undefined
    return {
      label: `Inversiones en bolsa (${institution})`,
      value: signedCop(valueCop),
      detail:
        b && b.usd > 0
          ? `${formatMoneyLabeled(b.cop, "COP")} + ${formatMoneyLabeled(b.usd, "USD")}`
          : account.currency === "USD"
            ? formatMoneyLabeled(balance, "USD")
            : undefined,
      icon: LineChart,
      href,
      account: logo,
    }
  }

  const parts: string[] = []
  if (account.name.trim().toLowerCase() !== institution.toLowerCase())
    parts.push(institution)
  if (account.type === "fixed_income" && account.annualRate)
    parts.push(`${account.annualRate}% E.A.`)
  if (account.type === "debit") parts.unshift("Débito")
  if (account.currency === "USD") parts.push(formatMoneyLabeled(balance, "USD"))
  return {
    label: account.name,
    value: signedCop(valueCop),
    detail: parts.join(" · ") || undefined,
    valueTone: valueCop < 0 ? "down" : "neutral",
    icon: account.type === "fixed_income" ? PiggyBank : Landmark,
    href,
    account: logo,
  }
}

/**
 * Todo el resumen del inicio: el patrimonio total (siempre primero) y las
 * casillas que el usuario eligió, en su orden.
 */
export function useHomeSummary() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const saved = useSettingsStore((s) => s.homeWidgets)

  return useMemo(() => {
    const now = new Date()
    const monthStart = startOfMonth(now)
    const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const pastTime = past.getTime()
    const monthStartTime = monthStart.getTime()
    let expense = 0
    let income = 0
    const pastTransactions: Transaction[] = []
    for (const t of txs) {
      const occurredAt = txTime(t)
      if (occurredAt <= pastTime) pastTransactions.push(t)
      if (occurredAt < monthStartTime) continue
      if (t.kind === "expense") expense += transactionAmountInBase(t, usdToCop)
      else if (t.kind === "income")
        income += transactionAmountInBase(t, usdToCop)
    }
    const current = portfolioTotals(accounts, txs, now, usdToCop)
    const previous = portfolioTotals(
      accounts,
      pastTransactions,
      past,
      usdToCop
    ).netWorth
    const pct =
      previous === 0
        ? 0
        : ((current.netWorth - previous) / Math.abs(previous)) * 100

    const grouped = groupTransactionsByAccount(txs)
    const byId = new Map(accounts.map((a) => [a.id, a]))

    // Dónde está la deuda: cada tarjeta con saldo pendiente, de mayor a menor.
    const debtPlaces = accounts
      .filter((a) => a.type === "credit")
      .map((a) => ({
        name: a.name,
        amount: creditTotalDebt(
          creditDebts(a, grouped.get(a.id) ?? [], now),
          usdToCop
        ),
      }))
      .filter((d) => d.amount > 0.5)
      .sort((a, b) => b.amount - a.amount)

    const fixed: Record<string, Omit<SummaryWidget, "id" | "fixed">> = {
      income: {
        label: "Ingresos del mes",
        value: `+${formatMoney(income, "COP")}`,
        valueTone: "up",
        icon: ArrowUpRight,
      },
      expense: {
        label: "Gastos del mes",
        value: `-${formatMoney(expense, "COP")}`,
        valueTone: "down",
        icon: ArrowDownRight,
      },
      debt: {
        label: "Deuda general",
        value: formatDebt(current.debt, "COP"),
        valueTone: current.debt > 0.5 ? "down" : "neutral",
        icon: CreditCard,
        detail:
          debtPlaces.length === 0
            ? "Sin deudas"
            : debtPlaces.length === 1
              ? `En ${debtPlaces[0].name} · pago del mes ${formatMoney(current.nextPayment, "COP")}`
              : `Pago del mes ${formatMoney(current.nextPayment, "COP")}`,
        breakdown:
          debtPlaces.length > 1
            ? debtPlaces.map((d) => ({
                label: d.name,
                value: formatDebt(d.amount, "COP"),
              }))
            : undefined,
      },
    }

    const widgets: SummaryWidget[] = []
    for (const id of resolveWidgets(saved, accounts)) {
      const accountId = widgetAccountId(id)
      if (accountId) {
        const account = byId.get(accountId)
        if (!account) continue
        widgets.push({
          id,
          fixed: false,
          ...accountSummary(account, grouped.get(account.id) ?? [], usdToCop),
        })
      } else if (isFixedWidget(id)) {
        widgets.push({ id, fixed: true, ...fixed[id] })
      }
    }

    return { netWorth: current.netWorth, pct, widgets }
  }, [accounts, txs, usdToCop, saved])
}
