"use client";
import { useMemo } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useAccountsStore } from "@/lib/store/accounts";
import { useTransactionsStore } from "@/lib/store/transactions";
import { useSettingsStore } from "@/lib/store/settings";
import { useExchangeRateStore } from "@/lib/store/exchange-rate";
import Link from "next/link";
import { investmentProducts, monthlyChangePct, portfolioTotals } from "@/lib/finance/net-worth";
import { investmentKpi } from "./investment-kpis";
import { formatMoney, formatMoneyLabeled, formatPct } from "@/lib/finance/format";

export function NetWorth({
  size = "xl",
  bare = false,
  details = true,
}: {
  size?: "xl" | "lg";
  /** Sin su propio panel: para cuando ya vive dentro de otra tarjeta. */
  bare?: boolean;
  /** Mostrar debajo las inversiones y la deuda (en el inicio van aparte). */
  details?: boolean;
}) {
  const accounts = useAccountsStore((s) => s.activeAccounts);
  const txs = useTransactionsStore((s) => s.transactions);
  const currency = useSettingsStore((s) => s.defaultCurrency);
  const usdToCop = useExchangeRateStore((s) => s.usdToCop);
  const { total, pct, products, debt, debtUsd } = useMemo(() => {
    const now = new Date();
    const totals = portfolioTotals(accounts, txs, now, usdToCop);
    return {
      total: totals.netWorth,
      pct: monthlyChangePct(accounts, txs, now, usdToCop),
      products: investmentProducts(accounts, txs, now, usdToCop).map(investmentKpi),
      debt: totals.debt,
      debtUsd: totals.debtUsd,
    };
  }, [accounts, txs, usdToCop]);
  const up = pct >= 0;
  const negative = total < 0;
  return (
    <div className={bare ? undefined : "coffee-net-worth"}>
      <div
        className={`${size === "xl" ? "text-4xl" : "text-3xl"} font-bold tabular-nums ${negative ? "text-destructive" : ""}`}
      >
        {negative ? "-" : ""}
        {formatMoney(total, currency)}
      </div>
      <div
        className={`mt-1 text-sm flex items-center gap-1 ${up ? "text-positive" : "text-destructive"}`}
      >
        {up ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        {formatPct(pct)} este mes
      </div>
      {details && (
      <div className="mt-3 grid grid-cols-2 gap-3">
        {products.map((p) => (
          <Link key={p.key} href={p.href} className="min-w-0 rounded-xl -m-1 p-1 hover:bg-muted/40">
            <div className="truncate text-[12px] tracking-[-0.005em] text-muted-foreground">
              {p.label}
            </div>
            <div className="text-sm font-semibold tabular-nums mt-0.5">{p.value}</div>
            {p.detail && (
              <div className="truncate text-[10px] text-muted-foreground tabular-nums mt-0.5">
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
            <div className="text-sm font-semibold tabular-nums mt-0.5 text-destructive">
              -{formatMoney(debt, currency)}
            </div>
            {debtUsd > 0 && (
              <div className="text-[10px] text-muted-foreground tabular-nums mt-0.5">
                Incluye {formatMoneyLabeled(debtUsd, "USD")}
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
