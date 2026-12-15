"use client"
import { useMemo } from "react"
import {
  Wallet,
  CreditCard,
  ArrowDownRight,
  ArrowUpRight,
  LineChart,
  PiggyBank,
} from "lucide-react"
import { startOfMonth } from "date-fns"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import {
  investmentProducts,
  portfolioTotals,
  transactionAmountInBase,
} from "@/lib/finance/net-worth"
import { investmentKpi } from "./investment-kpis"
import { formatMoney, formatMoneyLabeled, formatPct } from "@/lib/finance/format"
import { KpiCard } from "./kpi-card"

export function HomeKpis() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)

  const { nw, products, debt, debtUsd, nextPayment, pct, expensesMonth, incomeMonth } =
    useMemo(() => {
      const now = new Date()
      const monthStart = startOfMonth(now)
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      let expense = 0
      let income = 0
      const pastTransactions = [] as typeof txs
      for (const t of txs) {
        const occurredAt = new Date(t.occurredAt)
        if (occurredAt <= past) pastTransactions.push(t)
        if (occurredAt < monthStart) continue
        if (t.kind === "expense") expense += transactionAmountInBase(t, usdToCop)
        else if (t.kind === "income") income += transactionAmountInBase(t, usdToCop)
      }
      const current = portfolioTotals(accounts, txs, now, usdToCop)
      const previous = portfolioTotals(
        accounts,
        pastTransactions,
        past,
        usdToCop
      ).netWorth
      return {
        nw: current.netWorth,
        products: investmentProducts(accounts, txs, now, usdToCop).map(investmentKpi),
        debt: current.debt,
        debtUsd: current.debtUsd,
        nextPayment: current.nextPayment,
        pct:
          previous === 0
            ? 0
            : ((current.netWorth - previous) / Math.abs(previous)) * 100,
        expensesMonth: expense,
        incomeMonth: income,
      }
    }, [accounts, txs, usdToCop])

  return (
    <div className="coffee-kpis grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
      <KpiCard
        label="Patrimonio total"
        value={`${nw < 0 ? "-" : ""}${formatMoney(nw, currency)}`}
        delta={`${formatPct(pct)} este mes`}
        icon={Wallet}
        tone={pct >= 0 ? "up" : "down"}
        valueTone={nw < 0 ? "down" : "neutral"}
      />
      {products.map((p) => (
        <KpiCard
          key={p.key}
          href={p.href}
          label={p.label}
          value={p.value}
          delta={p.detail}
          icon={p.label.startsWith("Inversiones en bolsa") ? LineChart : PiggyBank}
        />
      ))}
      <KpiCard
        label="Ingresos del mes"
        value={`+${formatMoney(incomeMonth, currency)}`}
        icon={ArrowUpRight}
        valueTone="up"
      />
      <KpiCard
        label="Gastos del mes"
        value={`-${formatMoney(expensesMonth, currency)}`}
        icon={ArrowDownRight}
        valueTone="down"
      />
      <KpiCard
        label="Deuda general"
        value={`${debt > 0 ? "-" : ""}${formatMoney(debt, currency)}`}
        delta={
          debtUsd > 0
            ? `Incluye ${formatMoneyLabeled(debtUsd, "USD")} · Pago del mes ${formatMoney(nextPayment, currency)}`
            : `Pago del mes ${formatMoney(nextPayment, currency)}`
        }
        icon={CreditCard}
        valueTone={debt > 0 ? "down" : "neutral"}
      />
    </div>
  )
}
