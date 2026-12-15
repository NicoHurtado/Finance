"use client";
import { Wallet } from "lucide-react";
import { splitHoldings, type HoldingsSide } from "@/lib/finance/sync";
import { formatMoneyLabeled } from "@/lib/finance/format";
import { cn } from "@/lib/utils";
import type { InvestmentAccount, InvestmentPosition } from "@/lib/types";

const SIDE_LABEL = {
  COP: { title: "Pesos", market: "Bolsa de Colombia" },
  USD: { title: "Dólares", market: "Bolsa de EE. UU." },
} as const;

function formatQty(q: number): string {
  return q.toLocaleString("es-CO", { maximumFractionDigits: Number.isInteger(q) ? 0 : 4 });
}

function PnlText({ pnl, cost, currency, className }: {
  pnl: number;
  cost: number;
  currency: HoldingsSide["currency"];
  className?: string;
}) {
  const pct = cost > 0 ? (pnl / cost) * 100 : null;
  const zero = Math.abs(pnl) < (currency === "COP" ? 0.5 : 0.005);
  return (
    <span className={cn("tabular-nums", zero ? "text-muted-foreground" : pnl > 0 ? "text-positive" : "text-destructive", className)}>
      {pnl > 0 && !zero ? "+" : pnl < 0 && !zero ? "-" : ""}
      {formatMoneyLabeled(Math.abs(pnl), currency)}
      {pct != null && ` (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`}
    </span>
  );
}

function PositionRow({ p }: { p: InvestmentPosition }) {
  const cost = p.costBasis;
  const pnl = p.unrealizedPnl ?? (cost != null ? p.marketValue - cost : null);
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold tracking-[-0.01em]">{p.symbol}</div>
        <div className="truncate text-xs text-muted-foreground tabular-nums">
          {p.quantity != null ? `${formatQty(p.quantity)} ${p.quantity === 1 ? "unidad" : "unidades"}` : p.name ?? ""}
          {p.quantity != null && p.price != null && ` · ${formatMoneyLabeled(p.price, p.currency)} c/u`}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="text-sm font-semibold tabular-nums">{formatMoneyLabeled(p.marketValue, p.currency)}</div>
        {pnl != null && cost != null && (
          <PnlText pnl={pnl} cost={cost} currency={p.currency} className="text-xs" />
        )}
      </div>
    </li>
  );
}

function SideCard({ side, usdToCop }: { side: HoldingsSide; usdToCop?: number }) {
  const label = SIDE_LABEL[side.currency];
  if (side.positions.length === 0 && side.cash === 0) return null;
  return (
    <section className="surface rounded-2xl p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            {label.title} · {label.market}
          </div>
          <div className="mt-1 text-2xl font-semibold leading-none tabular-nums">
            {formatMoneyLabeled(side.total, side.currency)}
          </div>
          {side.currency === "USD" && usdToCop ? (
            <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">
              ≈ {formatMoneyLabeled(side.total * usdToCop, "COP")} COP
            </div>
          ) : null}
        </div>
        {side.hasPnl && (
          <div className="shrink-0 text-right">
            <div className="text-xs text-muted-foreground">Ganancia / pérdida</div>
            <PnlText pnl={side.pnl} cost={side.cost} currency={side.currency} className="text-sm font-medium" />
          </div>
        )}
      </div>

      <ul className="mt-3 divide-y divide-border/60">
        {side.positions.map((p) => (
          <PositionRow key={`${p.market}-${p.symbol}`} p={p} />
        ))}
        <li className="flex items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <Wallet className="size-4 shrink-0" /> Efectivo disponible
          </div>
          <div className="shrink-0 text-sm font-medium tabular-nums">
            {formatMoneyLabeled(side.cash, side.currency)}
          </div>
        </li>
      </ul>
    </section>
  );
}

/**
 * Lo que hay en la cartera según la última sincronización: una tarjeta por
 * moneda (pesos en la bolsa colombiana, dólares en la de EE. UU.) con sus
 * posiciones, el valor de cada una, su ganancia o pérdida y el efectivo.
 */
export function InvestmentHoldings({ account }: { account: InvestmentAccount }) {
  const h = account.lastSyncHoldings;
  if (!h) return null;
  const sides = splitHoldings(h);
  const usdToCop = account.lastSyncBreakdown?.usdToCop;
  return (
    <div className="space-y-2">
      <h2 className="px-1 text-sm font-semibold tracking-[-0.01em]">Posiciones</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <SideCard side={sides.COP} />
        <SideCard side={sides.USD} usdToCop={usdToCop} />
      </div>
    </div>
  );
}
