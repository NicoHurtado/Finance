"use client"
import { useMemo } from "react"
import { ArrowDown, ArrowUp } from "lucide-react"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import Link from "next/link"
import {
  investmentProducts,
  monthlyChangePct,
  portfolioTotals,
} from "@/lib/finance/net-worth"
import { investmentKpi } from "./investment-kpis"
import {
  formatMoney,
  formatMoneyLabeled,
  formatPct,
} from "@/lib/finance/format"

export function NetWorth({
  size = "xl",
  bare = false,
  details = true,
}: {
  size?: "xl" | "lg"
  /** Sin su propio panel: para cuando ya vive dentro de otra tarjeta. */
  bare?: boolean
  /** Mostrar debajo las inversiones y la deuda (en el inicio van aparte). */
  details?: boolean
}) {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const { total, pct, products, debt, debtUsd } = useMemo(() => {
    const now = new Date()
    const totals = portfolioTotals(accounts, txs, now, usdToCop)
    return {
      total: totals.netWorth,
      pct: monthlyChangePct(accounts, txs, now, usdToCop),
      products: investmentProducts(accounts, txs, now, usdToCop).map(
        investmentKpi
      ),
      debt: totals.debt,
      debtUsd: totals.debtUsd,
    }
  }, [accounts, txs, usdToCop])
  const up = pct >= 0
  const negative = total < 0
  return (
    <div className={bare ? undefined : "coffee-net-worth"}>
      {!bare && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="coffee-label">Patrimonio total</span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {currency}
          </span>
        </div>
      )}
      <div
        className={`${size === "xl" ? "text-[32px]" : "text-[28px]"} leading-none font-semibold tracking-[-0.03em] tabular-nums ${negative ? "text-destructive" : ""}`}
      >
        {negative ? "-" : ""}
        {formatMoney(total, currency)}
      </div>
      <div
        className={`mt-2 flex w-fit items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-mono text-[11px] font-medium ${up ? "bg-positive/10 text-positive" : "bg-destructive/10 text-destructive"}`}
      >
        {up ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
        {formatPct(pct)} este mes
      </div>
      {details && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          {products.map((p) => (
            <Link
              key={p.key}
              href={p.href}
              className="-m-1 min-w-0 rounded-xl p-1 hover:bg-muted/40"
            >
              <div className="truncate text-[12px] tracking-[-0.005em] text-muted-foreground">
                {p.label}
              </div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums">
                {p.value}
              </div>
              {p.detail && (
                <div className="mt-0.5 truncate text-[10px] text-muted-foreground tabular-nums">
                  {p.detail}
                </div>
              )}
            </Link>
          ))}
          {debt > 0 && (
            <div>
              <div className="text-[12px] tracking-[-0.005em] text-muted-foreground">
                Deuda general
              </div>
              <div className="mt-0.5 text-sm font-semibold text-destructive tabular-nums">
                -{formatMoney(debt, currency)}
              </div>
              {debtUsd > 0 && (
                <div className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                  Incluye {formatMoneyLabeled(debtUsd, "USD")}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
