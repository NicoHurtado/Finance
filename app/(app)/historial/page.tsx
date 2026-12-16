"use client"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { transactionAmountInBase } from "@/lib/finance/net-worth"
import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { AccountPills } from "@/components/transactions/account-pills"
import {
  PeriodPicker,
  defaultPeriod,
  type PeriodRange,
} from "@/components/transactions/period-picker"
import { TransactionList } from "@/components/transactions/transaction-list"
import { TransactionsTable } from "@/components/transactions/transactions-table"
import { AddTransactionButton } from "@/components/nav/add-transaction-button"
import { LayoutList, Table as TableIcon } from "lucide-react"
import { PageHeader } from "@/components/nav/page-header"
import { cn } from "@/lib/utils"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import { formatMoney } from "@/lib/finance/format"
import { isSyncTx } from "@/lib/finance/sync"
import { collapseTransferPairs } from "@/lib/finance/transfers"
import { useIsDesktop } from "@/hooks/use-media-query"
import { txTime } from "@/lib/finance/time"

export default function HistorialPage() {
  const txs = useTransactionsStore((s) => s.transactions)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const [q, setQ] = useState("")
  const [accountId, setAccountId] = useState<string | "all">("all")
  const [period, setPeriod] = useState<PeriodRange>(defaultPeriod())
  const [view, setView] = useState<"list" | "table">("list")
  // Solo se monta la versión que se ve (ver useIsDesktop).
  const isDesktop = useIsDesktop()
  const showMobile = isDesktop !== true
  const showDesktop = isDesktop !== false

  const filtered = useMemo(() => {
    const qLow = q.trim().toLowerCase()
    const base = txs.filter((t) => {
      if (isSyncTx(t)) return false
      const time = txTime(t)
      if (time < period.from.getTime() || time > period.to.getTime())
        return false
      if (accountId !== "all" && t.accountId !== accountId) return false
      if (qLow) {
        const hay = `${t.description ?? ""} ${t.category}`.toLowerCase()
        if (!hay.includes(qLow)) return false
      }
      return true
    })
    // En "Todas" un traslado son dos patas: colapsar a una sola fila.
    // Por cuenta no se colapsa (cada cuenta solo tiene su propia pata).
    return accountId === "all" ? collapseTransferPairs(base) : base
  }, [txs, q, accountId, period])

  const totals = useMemo(() => {
    const income = filtered
      .filter((t) => t.kind === "income")
      .reduce((s, t) => s + transactionAmountInBase(t, usdToCop), 0)
    const expense = filtered
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + transactionAmountInBase(t, usdToCop), 0)
    return { income, expense, net: income - expense }
  }, [filtered, usdToCop])

  return (
    <div className="space-y-4 p-4 md:p-8">
      <PageHeader eyebrow="Movimientos" title="Historial">
        <div className="hidden items-center gap-2 md:flex">
          <div className="flex items-center gap-1 rounded-md border bg-card p-0.5">
            <button
              type="button"
              onClick={() => setView("list")}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[12px] font-medium tracking-[-0.005em] transition",
                view === "list"
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <LayoutList className="size-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[12px] font-medium tracking-[-0.005em] transition",
                view === "table"
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <TableIcon className="size-3.5" />
              Tabla
            </button>
          </div>
          <AddTransactionButton />
        </div>
      </PageHeader>

      {/* MOBILE filters bar */}
      {showMobile && (
        <div className="sticky top-0 z-10 space-y-3 bg-background pt-2 pb-3 md:hidden">
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar"
              className="pl-9"
            />
          </div>
          <AccountPills value={accountId} onChange={setAccountId} />
          <div className="flex justify-end">
            <PeriodPicker value={period} onChange={setPeriod} />
          </div>
        </div>
      )}

      {/* MOBILE list */}
      {showMobile && (
        <div className="md:hidden">
          <TransactionList txs={filtered} currency={currency} />
        </div>
      )}

      {/* DESKTOP layout */}
      {showDesktop && (
        <div className="hidden gap-6 md:grid md:grid-cols-12">
          <aside className="col-span-3 space-y-4">
            <div className="surface space-y-4 rounded-2xl p-4">
              <div>
                <div className="mb-2 text-[10px] font-semibold tracking-[-0.005em] text-muted-foreground">
                  Buscar
                </div>
                <div className="relative">
                  <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Texto o categoría"
                    className="pl-9"
                  />
                </div>
              </div>
              <div>
                <div className="mb-2 text-[10px] font-semibold tracking-[-0.005em] text-muted-foreground">
                  Período
                </div>
                <PeriodPicker value={period} onChange={setPeriod} />
              </div>
              <div>
                <div className="mb-2 text-[10px] font-semibold tracking-[-0.005em] text-muted-foreground">
                  Cuenta
                </div>
                <AccountPills
                  value={accountId}
                  onChange={setAccountId}
                  variant="wrap"
                />
              </div>
            </div>

            <div className="surface space-y-3 rounded-2xl p-4">
              <div className="text-[10px] font-semibold tracking-[-0.005em] text-muted-foreground">
                Resumen del filtro
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Ingresos</span>
                <span className="font-semibold text-positive tabular-nums">
                  +{formatMoney(totals.income, currency)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Gastos</span>
                <span className="font-semibold text-destructive tabular-nums">
                  -{formatMoney(totals.expense, currency)}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2 text-sm">
                <span>Neto</span>
                <span
                  className={`font-bold tabular-nums ${totals.net >= 0 ? "text-positive" : "text-destructive"}`}
                >
                  {totals.net >= 0 ? "+" : "-"}
                  {formatMoney(Math.abs(totals.net), currency)}
                </span>
              </div>
              <div className="pt-1 text-xs text-muted-foreground">
                {filtered.length}{" "}
                {filtered.length === 1 ? "transacción" : "transacciones"}
              </div>
            </div>
          </aside>

          <div className="surface col-span-9 rounded-2xl p-4">
            {view === "table" ? (
              <TransactionsTable txs={filtered} currency={currency} />
            ) : (
              <TransactionList txs={filtered} currency={currency} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
