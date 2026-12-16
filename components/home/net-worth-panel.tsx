"use client"
import { useMemo } from "react"
import { ArrowDown, ArrowUp } from "lucide-react"
import { useAccountsStore } from "@/lib/store/accounts"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { useTransactionsStore } from "@/lib/store/transactions"
import {
  monthlyChangePct,
  netWorthBreakdown,
  type AssetKind,
} from "@/lib/finance/net-worth"
import {
  formatDebt,
  formatMoney,
  formatPct,
  formatSignedMoney,
} from "@/lib/finance/format"
import { cn } from "@/lib/utils"

/** El color es de cada tipo de activo, no de su puesto: no cambia con los saldos. */
const KINDS: Record<AssetKind, { label: string; color: string }> = {
  investment: { label: "Inversiones en bolsa", color: "bg-asset-investment" },
  fixed_income: { label: "Renta fija y cajitas", color: "bg-asset-fixed" },
  cash: { label: "Cuentas y débito", color: "bg-asset-cash" },
}

const sharePct = (share: number) =>
  share > 0 && share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`

/**
 * Patrimonio total y de qué está hecho: cuánto hay en cada tipo de activo (y
 * en cada cuenta, en computador) y cuánto se debe.
 */
export function NetWorthPanel() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const { breakdown, pct } = useMemo(() => {
    const now = new Date()
    return {
      breakdown: netWorthBreakdown(accounts, txs, now, usdToCop),
      pct: monthlyChangePct(accounts, txs, now, usdToCop),
    }
  }, [accounts, txs, usdToCop])
  const { total, assets, debt, groups, debts } = breakdown
  const up = pct >= 0

  return (
    <section className="coffee-ink-panel grid gap-5 p-[18px] md:p-6 lg:grid-cols-[minmax(240px,1fr)_minmax(0,2.4fr)] lg:gap-8">
      <div className="flex flex-col justify-center">
        <div className="flex items-center justify-between gap-2 lg:justify-start">
          <h2 className="coffee-label">Patrimonio total</h2>
          <span className="font-mono text-[10px] text-muted-foreground">
            COP
          </span>
        </div>
        <div
          className={cn(
            "mt-2 text-[32px] leading-none font-semibold tabular-nums md:text-[38px]",
            total < 0 && "text-destructive"
          )}
        >
          {formatSignedMoney(total, "COP")}
        </div>
        <div
          className={cn(
            "mt-2.5 flex w-fit items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-mono text-[11px] font-medium",
            up
              ? "bg-positive/10 text-positive"
              : "bg-destructive/10 text-destructive"
          )}
        >
          {up ? (
            <ArrowUp className="size-3" aria-hidden="true" />
          ) : (
            <ArrowDown className="size-3" aria-hidden="true" />
          )}
          {formatPct(pct)} este mes
        </div>
      </div>

      {(groups.length > 0 || debt > 0) && (
        <div className="flex min-w-0 flex-col justify-center gap-3 md:gap-4">
          <p className="hidden text-xs text-muted-foreground md:block">
            Tienes{" "}
            <span className="font-medium text-foreground tabular-nums">
              {formatMoney(assets, "COP")}
            </span>{" "}
            {debt > 0 ? (
              <>
                y debes{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {formatMoney(debt, "COP")}
                </span>
              </>
            ) : (
              "y no tienes deudas"
            )}
          </p>
          {assets > 0 && (
            <div className="flex h-2 gap-0.5" aria-hidden="true">
              {groups.map((g) => (
                <div
                  key={g.kind}
                  title={`${KINDS[g.kind].label}: ${formatMoney(g.total, "COP")} (${sharePct(g.total / assets)})`}
                  className={cn("min-w-1 rounded-[2px]", KINDS[g.kind].color)}
                  style={{ flex: `${g.total / assets} 1 0%` }}
                />
              ))}
            </div>
          )}
          <dl className="grid gap-x-6 gap-y-2 md:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] md:gap-y-4">
            {groups.map((g) => (
              <Part
                key={g.kind}
                dot={KINDS[g.kind].color}
                label={KINDS[g.kind].label}
                share={sharePct(g.total / assets)}
                value={formatMoney(g.total, "COP")}
                items={g.items.map((i) => ({
                  ...i,
                  value: formatMoney(i.value, "COP"),
                }))}
              />
            ))}
            <Part
              dot="bg-destructive"
              label="Deudas"
              value={debt > 0 ? formatDebt(debt, "COP") : "Sin deudas"}
              items={debts.map((i) => ({
                ...i,
                value: formatDebt(i.value, "COP"),
              }))}
            />
          </dl>
        </div>
      )}
    </section>
  )
}

function Part({
  dot,
  label,
  share,
  value,
  items,
}: {
  dot: string
  label: string
  share?: string
  value: string
  items: { id: string; name: string; value: string }[]
}) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 text-xs md:block">
      <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
        <span
          className={cn("size-2 shrink-0 rounded-[2px]", dot)}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
        {share && <span className="tabular-nums md:ml-auto">{share}</span>}
      </dt>
      <dd className="shrink-0 md:mt-1">
        <span className="font-semibold tabular-nums md:text-sm">{value}</span>
        {items.length > 0 && (
          <ul className="mt-1.5 hidden space-y-1 text-[11px] text-muted-foreground md:block">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span className="truncate">{i.name}</span>
                <span className="shrink-0 tabular-nums">{i.value}</span>
              </li>
            ))}
          </ul>
        )}
      </dd>
    </div>
  )
}
