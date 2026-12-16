"use client"
import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { netWorth, transactionAmountInBase } from "@/lib/finance/net-worth"
import { formatMoney } from "@/lib/finance/format"
import { cn } from "@/lib/utils"
import { txTime } from "@/lib/finance/time"

/** Compact tick label, e.g. 8500000 -> "$8.5M", 24900 -> "$25K". */
function compactMoney(v: number): string {
  const a = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(1)}M`
  if (a >= 1_000) return `${sign}$${Math.round(a / 1_000)}K`
  return `${sign}$${Math.round(a)}`
}

// Cube-root, sign-preserving. A handful of huge outlier days (e.g. one big
// income deposit) would otherwise force a linear axis so wide that every
// ordinary day's movement flattens to a sliver. Compressing the scale keeps
// the sign and relative ordering intact while giving small bars real height.
function signedCbrt(v: number): number {
  return Math.sign(v) * Math.cbrt(Math.abs(v))
}
function signedCbrtInverse(v: number): number {
  return Math.sign(v) * Math.abs(v) ** 3
}

const RANGES = [
  { key: "1M", days: 30, label: "1M" },
  { key: "3M", days: 90, label: "3M" },
  { key: "6M", days: 180, label: "6M" },
  { key: "1Y", days: 365, label: "1A" },
] as const
type RangeKey = (typeof RANGES)[number]["key"]

const chartConfig = {
  value: { label: "Patrimonio", color: "var(--primary)" },
  income: { label: "Ingresos", color: "var(--positive)" },
  expense: { label: "Gastos", color: "var(--destructive)" },
} satisfies ChartConfig

export function NetWorthChart() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const [range, setRange] = useState<RangeKey>("1M")

  const days = RANGES.find((r) => r.key === range)?.days ?? 90
  const step = Math.max(1, Math.floor(days / 30))

  const data = useMemo(() => {
    type Item = { label: string; amount: number }
    const out: {
      ts: number
      label: string
      value: number
      income: number
      expense: number
      incomeItems: Item[]
      expenseItems: Item[]
    }[] = []
    const dayMs = 24 * 60 * 60 * 1000
    const stepMs = step * dayMs
    // Anchor buckets to calendar-day boundaries (local midnight), not the
    // current time-of-day. Otherwise a tx from yesterday evening would land in
    // "today" because the rolling `now - i*day` cutoff sits at the current hour.
    const nowDate = new Date()
    const todayStart = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate()
    ).getTime()

    // Parse each timestamp once and sort ascending, so each chart point can
    // advance a pointer instead of re-filtering the whole list. Net worth at a
    // point is computed from the prefix slice (all txs up to that date), since
    // the balance helpers just sum whatever txs they receive.
    const sorted = txs
      .map((t) => ({ t, time: txTime(t) }))
      .sort((a, b) => a.time - b.time)
    const sortedTxs = sorted.map((x) => x.t)

    let until = 0 // count of txs with time < periodEnd
    for (let i = days; i >= 0; i -= step) {
      // Each bucket spans the calendar window [periodStart, periodEnd).
      const periodStart = todayStart - i * dayMs
      const periodEnd = periodStart + stepMs
      while (until < sorted.length && sorted[until].time < periodEnd) until++

      // Income/expense within [periodStart, periodEnd): walk back from the
      // prefix edge only across this step's window. Newest-first.
      let income = 0
      let expense = 0
      const incomeItems: Item[] = []
      const expenseItems: Item[] = []
      for (let j = until - 1; j >= 0 && sorted[j].time >= periodStart; j--) {
        const t = sorted[j].t
        if (t.kind === "income") {
          const amount = transactionAmountInBase(t, usdToCop)
          income += amount
          incomeItems.push({ label: t.description || t.category, amount })
        } else if (t.kind === "expense") {
          const amount = transactionAmountInBase(t, usdToCop)
          expense += amount
          expenseItems.push({ label: t.description || t.category, amount })
        }
      }

      out.push({
        ts: periodStart,
        label: format(
          new Date(periodStart),
          days > 180 ? "MMM yyyy" : "d MMM",
          {
            locale: es,
          }
        ),
        value: netWorth(
          accounts,
          sortedTxs.slice(0, until),
          new Date(periodEnd - 1),
          usdToCop
        ),
        income,
        expense,
        incomeItems,
        expenseItems,
      })
    }
    return out
  }, [accounts, txs, days, step, usdToCop])

  // Bottom panel: one net bar per day (income − expense), and only for days
  // that actually had a movement — days with no income/expense are dropped
  // entirely instead of rendering as an empty gap.
  const flowData = useMemo(
    () =>
      data
        .filter((d) => d.income > 0 || d.expense > 0)
        .map((d) => {
          const net = d.income - d.expense
          return { ...d, net, netScaled: signedCbrt(net) }
        }),
    [data]
  )

  if (accounts.length === 0) return null

  const first = data[0]?.value ?? 0
  const last = data[data.length - 1]?.value ?? 0
  const delta = last - first
  const deltaPct = first !== 0 ? (delta / Math.abs(first)) * 100 : 0
  const up = delta >= 0

  function renderFlowTooltip(
    payload: readonly { payload?: unknown }[] | undefined
  ) {
    if (!payload || payload.length === 0) return null
    const d = payload[0]?.payload as (typeof data)[number] | undefined
    if (!d) return null
    return (
      <div className="glass max-w-[280px] min-w-[220px] space-y-3 rounded-2xl border p-3.5 text-xs">
        <div className="font-medium">
          {format(new Date(d.ts), "d MMM yyyy", { locale: es })}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="h-0.5 w-3 bg-primary" /> Patrimonio
          </span>
          <span className="font-semibold tabular-nums">
            {d.value < 0 ? "-" : ""}
            {formatMoney(d.value, currency)}
          </span>
        </div>

        {(d.income > 0 || d.expense > 0) && (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className="size-2 rounded-sm"
                    style={{ background: "var(--positive)" }}
                  />
                  Ingresos
                </span>
                <span className="font-semibold text-positive tabular-nums">
                  +{formatMoney(d.income, currency)}
                </span>
              </div>
              {d.incomeItems.length > 0 && (
                <ul className="space-y-0.5 pl-4 text-positive">
                  {d.incomeItems.slice(0, 6).map((it, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{it.label}</span>
                      <span className="shrink-0 tabular-nums">
                        +{formatMoney(it.amount, currency)}
                      </span>
                    </li>
                  ))}
                  {d.incomeItems.length > 6 && (
                    <li className="opacity-70">
                      +{d.incomeItems.length - 6} más…
                    </li>
                  )}
                </ul>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className="size-2 rounded-sm"
                    style={{ background: "var(--destructive)" }}
                  />
                  Gastos
                </span>
                <span className="font-semibold text-destructive tabular-nums">
                  -{formatMoney(d.expense, currency)}
                </span>
              </div>
              {d.expenseItems.length > 0 && (
                <ul className="space-y-0.5 pl-4 text-destructive">
                  {d.expenseItems.slice(0, 6).map((it, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{it.label}</span>
                      <span className="shrink-0 tabular-nums">
                        -{formatMoney(it.amount, currency)}
                      </span>
                    </li>
                  ))}
                  {d.expenseItems.length > 6 && (
                    <li className="opacity-70">
                      +{d.expenseItems.length - 6} más…
                    </li>
                  )}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <section className="surface space-y-4 rounded-2xl p-5 md:p-6">
      <div className="coffee-chart-heading flex items-start justify-between gap-2">
        <div>
          <div className="text-xs tracking-[-0.005em] text-muted-foreground">
            Patrimonio
          </div>
          <div
            className={cn(
              "text-xl font-semibold tabular-nums",
              last < 0 && "text-destructive"
            )}
          >
            {last < 0 ? "-" : ""}
            {formatMoney(last, currency)}
          </div>
          <div
            className={cn("text-xs", up ? "text-positive" : "text-destructive")}
          >
            {up ? "+" : "-"}
            {formatMoney(Math.abs(delta), currency)} ({deltaPct >= 0 ? "+" : ""}
            {deltaPct.toFixed(1)}%)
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

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-primary" />
          <span className="text-muted-foreground">Patrimonio</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: "var(--positive)" }}
          />
          <span className="text-muted-foreground">Día con ahorro</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: "var(--destructive)" }}
          />
          <span className="text-muted-foreground">Día con gasto neto</span>
        </span>
      </div>

      {/* Panel de patrimonio: escala propia a su rango de valores. */}
      <ChartContainer config={chartConfig} className="h-56 w-full">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 6, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--color-value)"
                stopOpacity={0.22}
              />
              <stop
                offset="65%"
                stopColor="var(--color-value)"
                stopOpacity={0.05}
              />
              <stop
                offset="100%"
                stopColor="var(--color-value)"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="2 8"
            stroke="var(--border)"
          />
          <XAxis dataKey="label" hide />
          <YAxis
            domain={["dataMin", "dataMax"]}
            tickFormatter={compactMoney}
            tickLine={false}
            axisLine={false}
            width={52}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
          />
          <ChartTooltip
            cursor={{
              stroke: "var(--muted-foreground)",
              strokeWidth: 1,
              strokeDasharray: "3 3",
            }}
            content={(props) => renderFlowTooltip(props.payload)}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="Patrimonio"
            stroke="var(--color-value)"
            strokeWidth={1.8}
            fill="url(#netWorthFill)"
            dot={false}
            activeDot={{ r: 5, strokeWidth: 3, stroke: "var(--card)" }}
          />
        </AreaChart>
      </ChartContainer>

      {/* Panel de flujo: una barra neta (ingreso − gasto) por día con
          movimiento. Los días sin ingresos ni gastos no aparecen — en vez de
          un hueco vacío, el eje solo muestra días reales, y cada barra se
          colorea según si ese día ahorraste (verde) o gastaste de más (rojo). */}
      {flowData.length > 0 && (
        <ChartContainer config={chartConfig} className="h-28 w-full">
          <BarChart
            data={flowData}
            margin={{ top: 4, right: 6, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="2 8"
              stroke="var(--border)"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              minTickGap={32}
            />
            <YAxis
              domain={[
                (min: number) => Math.min(0, min),
                (max: number) => Math.max(0, max),
              ]}
              tickFormatter={(v: number) => compactMoney(signedCbrtInverse(v))}
              tickLine={false}
              axisLine={false}
              width={52}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6, radius: 8 }}
              content={(props) => renderFlowTooltip(props.payload)}
            />
            <Bar
              dataKey="netScaled"
              name="Flujo neto"
              radius={[3, 3, 3, 3]}
              maxBarSize={8}
            >
              {flowData.map((d) => (
                <Cell
                  key={d.ts}
                  fill={d.net >= 0 ? "var(--positive)" : "var(--destructive)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </section>
  )
}
