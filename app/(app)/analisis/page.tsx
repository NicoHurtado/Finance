"use client"
import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"
import { startOfMonth, subMonths } from "date-fns"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import {
  accountBalanceInBase,
  transactionAmountInBase,
} from "@/lib/finance/net-worth"
import { formatMoney } from "@/lib/finance/format"
import { useCategoriesStore } from "@/lib/store/categories"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { cn } from "@/lib/utils"
import { CategoryMonthDiff } from "@/components/analysis/category-month-diff"
import { PageHeader } from "@/components/nav/page-header"
import { txTime } from "@/lib/finance/time"
import { DeferUntilVisible } from "@/components/defer-until-visible"

const TYPE_LABEL = {
  debit: "Débito",
  credit: "Crédito",
  fixed_income: "Renta Fija",
  investment: "Inversiones",
} as const

const TYPE_COLOR = {
  debit: "var(--chart-1)", // liquidez
  fixed_income: "var(--chart-2)", // renta fija
  investment: "var(--chart-3)", // inversión
  credit: "var(--destructive)", // strong red (deuda)
} as const

const distributionConfig = {
  value: { label: "Total" },
  debit: { label: "Débito", color: TYPE_COLOR.debit },
  credit: { label: "Crédito", color: TYPE_COLOR.credit },
  fixed_income: { label: "Renta Fija", color: TYPE_COLOR.fixed_income },
  investment: { label: "Inversiones", color: TYPE_COLOR.investment },
} satisfies ChartConfig

// One distinct color per category bar instead of a single flat primary tone.
const CATEGORY_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
] as const

const categoryConfig = {
  amount: { label: "Monto", color: "var(--primary)" },
} satisfies ChartConfig

export default function AnalisisPage() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const categories = useCategoriesStore((s) => s.categories)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const [monthsBack, setMonthsBack] = useState(6)

  // Distribution by account type (assets only — credit is debt, excluded)
  const distribution = useMemo(() => {
    const totals: Record<string, number> = {
      debit: 0,
      fixed_income: 0,
      investment: 0,
    }
    accounts.forEach((a) => {
      if (a.type === "credit") return // deuda, no es activo
      totals[a.type] += Math.max(0, accountBalanceInBase(a, txs, usdToCop))
    })
    return Object.entries(totals)
      .filter(([, v]) => v > 0)
      .map(([key, value]) => ({
        key,
        name: TYPE_LABEL[key as keyof typeof TYPE_LABEL],
        value,
      }))
  }, [accounts, txs, usdToCop])

  const totalAssets = distribution.reduce((s, d) => s + d.value, 0)

  const fromDate = useMemo(
    () => startOfMonth(subMonths(new Date(), monthsBack - 1)),
    [monthsBack]
  )

  // Top expense categories in selected window
  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>()
    categories.forEach((c) => map.set(c.name, 0))
    txs
      .filter((t) => t.kind === "expense" && txTime(t) >= fromDate.getTime())
      .forEach((t) =>
        map.set(
          t.category,
          (map.get(t.category) ?? 0) + transactionAmountInBase(t, usdToCop)
        )
      )
    return [...map.entries()]
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount], i) => ({
        category,
        amount,
        fill: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
      }))
  }, [txs, fromDate, categories, usdToCop])

  const totalExpenses = categoryTotals.reduce((s, d) => s + d.amount, 0)

  const totalIncome = useMemo(
    () =>
      txs
        .filter((t) => t.kind === "income" && txTime(t) >= fromDate.getTime())
        .reduce((s, t) => s + transactionAmountInBase(t, usdToCop), 0),
    [txs, fromDate, usdToCop]
  )
  const netFlow = totalIncome - totalExpenses

  const ranges = [3, 6, 12]

  return (
    <div className="space-y-6 p-6 lg:p-8">
      <PageHeader
        eyebrow="Inteligencia"
        title="Análisis"
        subtitle="Distribución de activos, gastos por categoría y flujo mensual."
      >
        <div className="flex gap-0.5 rounded-md border bg-card p-0.5">
          {ranges.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setMonthsBack(r)}
              className={cn(
                "rounded-sm px-3 py-1.5 text-[12px] font-medium tracking-[-0.005em] transition",
                monthsBack === r
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {r === 12 ? "1 año" : `${r} meses`}
            </button>
          ))}
        </div>
      </PageHeader>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="surface rounded-2xl p-5">
          <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground tabular-nums">
            Activos totales
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums">
            {formatMoney(totalAssets, currency)}
          </div>
        </div>
        <div className="surface rounded-2xl p-5">
          <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground tabular-nums">
            Ingresos del período
          </div>
          <div className="mt-1 text-2xl font-bold text-positive tabular-nums">
            +{formatMoney(totalIncome, currency)}
          </div>
        </div>
        <div className="surface rounded-2xl p-5">
          <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground tabular-nums">
            Gastos del período
          </div>
          <div className="mt-1 text-2xl font-bold text-destructive tabular-nums">
            -{formatMoney(totalExpenses, currency)}
          </div>
        </div>
        <div className="surface rounded-2xl p-5">
          <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground tabular-nums">
            Flujo neto
          </div>
          <div
            className={cn(
              "mt-1 text-2xl font-bold tabular-nums",
              netFlow >= 0 ? "text-positive" : "text-destructive"
            )}
          >
            {netFlow >= 0 ? "+" : "-"}
            {formatMoney(Math.abs(netFlow), currency)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Distribution donut */}
        <div className="surface col-span-12 rounded-2xl p-5 xl:col-span-5">
          <h2 className="mb-1 text-[15px] font-semibold tracking-[-0.02em] text-foreground">
            Distribución de activos
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Cómo se reparte tu patrimonio entre tipos de cuenta.
          </p>
          {distribution.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Sin datos suficientes.
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-6">
              {/* Las gráficas se montan justo después de pintar la página
                  (o al acercarse a la pantalla): abrir Análisis no espera a
                  recharts. */}
              <DeferUntilVisible
                placeholder={
                  <div className="h-56 w-56 shrink-0 animate-pulse rounded-full bg-muted/60" />
                }
              >
                <ChartContainer
                  config={distributionConfig}
                  className="h-56 w-56 shrink-0"
                >
                  <PieChart>
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          formatter={(v) => formatMoney(Number(v), currency)}
                        />
                      }
                    />
                    <Pie
                      data={distribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={85}
                      strokeWidth={0}
                      paddingAngle={3}
                      cornerRadius={7}
                    >
                      {distribution.map((d) => (
                        <Cell
                          key={d.key}
                          fill={TYPE_COLOR[d.key as keyof typeof TYPE_COLOR]}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
              </DeferUntilVisible>
              <div className="min-w-[220px] flex-1 space-y-2">
                {distribution.map((d) => (
                  <div
                    key={d.key}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-2 text-sm">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          background:
                            TYPE_COLOR[d.key as keyof typeof TYPE_COLOR],
                        }}
                      />
                      <span className="truncate">{d.name}</span>
                    </div>
                    <div className="shrink-0 text-right text-sm tabular-nums">
                      <span className="font-semibold">
                        {formatMoney(d.value, currency)}
                      </span>
                      <span className="ml-2 text-muted-foreground">
                        {((d.value / totalAssets) * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Categories bar */}
        <div className="surface col-span-12 rounded-2xl p-5 xl:col-span-7">
          <h2 className="mb-1 text-[15px] font-semibold tracking-[-0.02em] text-foreground">
            Gastos por categoría
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Total acumulado en el período seleccionado.
          </p>
          {categoryTotals.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Sin gastos en el período.
            </div>
          ) : (
            <DeferUntilVisible
              placeholder={
                <div className="h-64 w-full animate-pulse rounded-xl bg-muted/60" />
              }
            >
              <ChartContainer config={categoryConfig} className="h-64 w-full">
                <BarChart
                  data={categoryTotals}
                  layout="vertical"
                  margin={{ left: 12 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <XAxis type="number" hide />
                  <YAxis
                    dataKey="category"
                    type="category"
                    tickLine={false}
                    axisLine={false}
                    width={100}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(v) => formatMoney(Number(v), currency)}
                      />
                    }
                  />
                  <Bar dataKey="amount" radius={[8, 8, 8, 8]} maxBarSize={32}>
                    {categoryTotals.map((d) => (
                      <Cell key={d.category} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            </DeferUntilVisible>
          )}
        </div>
      </div>

      {/* Diferencia vs mes pasado */}
      <CategoryMonthDiff />
    </div>
  )
}
