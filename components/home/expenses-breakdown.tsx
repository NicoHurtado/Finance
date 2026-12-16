"use client"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { transactionAmountInBase } from "@/lib/finance/net-worth"
import { useMemo, useState } from "react"
import { startOfMonth, subMonths, endOfMonth } from "date-fns"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import { useCategoriesStore } from "@/lib/store/categories"
import { getCategoryIcon, getCategoryColor } from "@/lib/finance/categories"
import { formatMoney } from "@/lib/finance/format"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { txTime } from "@/lib/finance/time"

const RANGES = [
  { key: "month", label: "Este mes" },
  { key: "prev", label: "Mes pasado" },
  { key: "3m", label: "3 meses" },
] as const
type RangeKey = (typeof RANGES)[number]["key"]

export function ExpensesBreakdown() {
  const txs = useTransactionsStore((s) => s.transactions)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const categories = useCategoriesStore((s) => s.categories)
  const [range, setRange] = useState<RangeKey>("month")

  const { from, to } = useMemo(() => {
    const now = new Date()
    if (range === "prev") {
      const m = subMonths(now, 1)
      return { from: startOfMonth(m), to: endOfMonth(m) }
    }
    if (range === "3m") {
      return { from: startOfMonth(subMonths(now, 2)), to: now }
    }
    return { from: startOfMonth(now), to: now }
  }, [range])

  const totals = useMemo(() => {
    const m = new Map<string, number>()
    categories.forEach((c) => m.set(c.name, 0))
    txs
      .filter((t) => {
        if (t.kind !== "expense") return false
        const time = txTime(t)
        return time >= from.getTime() && time <= to.getTime()
      })
      .forEach((t) =>
        m.set(
          t.category,
          (m.get(t.category) ?? 0) + transactionAmountInBase(t, usdToCop)
        )
      )
    return [...m.entries()]
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({ category, amount }))
  }, [txs, from, to, categories, usdToCop])

  const total = totals.reduce((s, c) => s + c.amount, 0)

  return (
    <section className="surface space-y-3 rounded-2xl p-4 md:p-5 xl:flex-1">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-xs tracking-[-0.005em] text-muted-foreground">
            Gastos por categoría
          </div>
          <div className="text-xl font-semibold tabular-nums">
            {formatMoney(total, currency)}
          </div>
        </div>
        <div className="flex gap-1 rounded-full bg-muted p-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={cn(
                "rounded-full px-3 py-1.5 text-[13px] font-medium transition",
                range === r.key
                  ? "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                  : "text-muted-foreground hover:bg-accent"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {total === 0 ? (
        <div className="py-6 text-center text-sm text-muted-foreground">
          Sin gastos en el período.
        </div>
      ) : (
        <>
          <TooltipProvider delayDuration={80}>
            <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
              {totals.map((c) => {
                const pct = (c.amount / total) * 100
                const Icon = getCategoryIcon(c.category)
                return (
                  <Tooltip key={c.category}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        style={{
                          width: `${pct}%`,
                          background: getCategoryColor(c.category),
                        }}
                        className="h-full transition-all hover:scale-y-125 hover:brightness-110 focus:outline-none"
                        aria-label={`${c.category}: ${formatMoney(c.amount, currency)}`}
                      />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ background: getCategoryColor(c.category) }}
                        />
                        <Icon className="size-3.5" />
                        <span className="font-semibold">{c.category}</span>
                      </div>
                      <div className="mt-1 text-sm tabular-nums">
                        {formatMoney(c.amount, currency)}{" "}
                        <span className="text-muted-foreground">
                          ({pct.toFixed(1)}%)
                        </span>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                )
              })}
            </div>
          </TooltipProvider>

          <div className="grid grid-cols-1 gap-x-4 gap-y-2 pt-1 sm:grid-cols-2 lg:grid-cols-3">
            {totals.map((c) => {
              const Icon = getCategoryIcon(c.category)
              const pct = (c.amount / total) * 100
              return (
                <div
                  key={c.category}
                  className="flex min-w-0 items-center justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: getCategoryColor(c.category) }}
                    />
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate text-[12px] tracking-[-0.005em]">
                      {c.category}
                    </span>
                  </div>
                  <div className="shrink-0 text-xs tabular-nums">
                    <span className="font-semibold">
                      {formatMoney(c.amount, currency)}
                    </span>
                    <span className="ml-1.5 text-muted-foreground">
                      {pct.toFixed(0)}%
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
