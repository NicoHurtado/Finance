"use client"
import Link from "next/link"
import { PageHeader } from "@/components/nav/page-header"
import { Progress } from "@/components/ui/progress"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { computeAccountBalance } from "@/lib/finance/net-worth"
import { formatMoney, formatSignedMoney } from "@/lib/finance/format"
import { colorStyle, type AccountColor } from "@/lib/finance/colors"
import { daysToMaturity } from "@/lib/finance/fixed-income"

export default function MetasPage() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)

  const goals = accounts.filter(
    (a) =>
      a.type === "fixed_income" && a.isGoal && a.goalTarget && a.goalTarget > 0
  )

  return (
    <div className="space-y-5 p-4 md:p-8">
      <PageHeader eyebrow="Objetivos de ahorro" title="Metas" />

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Aún no tienes metas de ahorro. Crea una cuenta de Renta Fija y márcala
          como meta para verla aquí.
        </div>
      ) : (
        <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 xl:grid-cols-3">
          {goals.map((a) => {
            if (a.type !== "fixed_income" || !a.goalTarget) return null
            const balance = computeAccountBalance(a, txs)
            const pct = Math.min(100, (balance / a.goalTarget) * 100)
            const remaining = Math.max(0, a.goalTarget - balance)
            const dtm = daysToMaturity(a)
            const s = colorStyle(a.color as AccountColor | undefined)
            return (
              <Link
                prefetch
                key={a.id}
                href={`/cuentas/${a.id}`}
                className="surface block space-y-3 rounded-2xl p-5 transition-colors hover:bg-accent/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[12px] font-medium tracking-[-0.005em]"
                      style={{ background: s.background, color: s.color }}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ background: s.muted }}
                      />
                      {a.name} · {a.institution}
                    </span>
                    <div className="mt-2 truncate text-lg font-semibold">
                      {a.goalName ?? a.name}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs text-muted-foreground">Avance</div>
                    <div className="text-lg font-bold tabular-nums">
                      {pct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <Progress
                  value={pct}
                  className="h-2.5 bg-foreground/[0.08] ring-foreground/10"
                  style={{ ["--progress-color" as string]: s.muted }}
                />

                <div className="flex items-center justify-between text-sm tabular-nums">
                  <span>
                    <strong style={{ color: s.muted }}>
                      {formatSignedMoney(balance, a.currency)}
                    </strong>
                    <span className="text-muted-foreground">
                      {" "}
                      / {formatMoney(a.goalTarget, a.currency)}
                    </span>
                  </span>
                  <span className="text-muted-foreground">
                    Faltan {formatMoney(remaining, a.currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{a.annualRate}% anual</span>
                  {dtm != null && <span>{dtm} días restantes</span>}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
