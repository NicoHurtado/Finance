"use client"
import { splitHoldings, type HoldingsSide } from "@/lib/finance/sync"
import { formatMoneyLabeled } from "@/lib/finance/format"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import type {
  Currency,
  InvestmentAccount,
  InvestmentPosition,
} from "@/lib/types"

const SIDE_LABEL = {
  COP: { title: "En pesos", market: "Bolsa de Colombia" },
  USD: { title: "En dólares", market: "Bolsa de EE. UU." },
} as const

const MARKET_LABEL: Record<InvestmentPosition["market"], string> = {
  co: "BVC",
  us: "EE. UU.",
  fund: "Fondo",
}

function formatQty(q: number): string {
  return q.toLocaleString("es-CO", {
    maximumFractionDigits: Number.isInteger(q) ? 0 : 4,
  })
}

function pnlTone(pnl: number, currency: Currency): string {
  if (Math.abs(pnl) < (currency === "COP" ? 0.5 : 0.005))
    return "text-muted-foreground"
  return pnl > 0 ? "text-positive" : "text-destructive"
}

function signedMoney(n: number, currency: Currency): string {
  const zero = Math.abs(n) < (currency === "COP" ? 0.5 : 0.005)
  return `${zero ? "" : n > 0 ? "+" : "-"}${formatMoneyLabeled(Math.abs(n), currency)}`
}

function signedPct(pnl: number, cost: number): string {
  if (cost <= 0) return ""
  const pct = (pnl / cost) * 100
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`
}

/** Cabecera de una moneda: su total, el mercado y la ganancia o pérdida. */
function SideCell({
  side,
  usdToCop,
}: {
  side: HoldingsSide
  usdToCop?: number
}) {
  const label = SIDE_LABEL[side.currency]
  return (
    <div className="coffee-kpi min-w-0 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="coffee-label">{label.title}</span>
        <span className="truncate font-mono text-[10px] text-muted-foreground">
          {label.market}
        </span>
      </div>
      <div className="mt-2 text-[22px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
        {formatMoneyLabeled(side.total, side.currency)}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
        {side.currency === "USD" && usdToCop ? (
          <span>≈ {formatMoneyLabeled(side.total * usdToCop, "COP")} COP</span>
        ) : null}
        {side.hasPnl && (
          <span>
            G/P{" "}
            <span
              className={cn("font-medium", pnlTone(side.pnl, side.currency))}
            >
              {signedMoney(side.pnl, side.currency)}{" "}
              {signedPct(side.pnl, side.cost)}
            </span>
          </span>
        )}
      </div>
    </div>
  )
}

interface Row {
  key: string
  currency: Currency
  position?: InvestmentPosition
  cash?: number
  valueCop: number
}

/**
 * Lo que hay en la cartera según la última sincronización, como en una
 * terminal: arriba el total en pesos y en dólares, y debajo una tabla con cada
 * activo (mercado, cantidad, precio, costo promedio, valor, ganancia o pérdida
 * y su peso en la cartera) y el efectivo disponible en cada moneda.
 */
export function InvestmentHoldings({
  account,
}: {
  account: InvestmentAccount
}) {
  const h = account.lastSyncHoldings
  if (!h) return null
  const sides = splitHoldings(h)
  const usdToCop = account.lastSyncBreakdown?.usdToCop
  const toCop = (amount: number, currency: Currency) =>
    currency === "USD" ? amount * (usdToCop ?? 0) : amount

  const rows: Row[] = h.positions
    .map((p) => ({
      key: `${p.market}-${p.symbol}`,
      currency: p.currency,
      position: p,
      valueCop: toCop(p.marketValue, p.currency),
    }))
    .sort((a, b) => b.valueCop - a.valueCop)
  for (const currency of ["COP", "USD"] as const) {
    const cash = sides[currency].cash
    if (cash > 0)
      rows.push({
        key: `cash-${currency}`,
        currency,
        cash,
        valueCop: toCop(cash, currency),
      })
  }
  // El peso de cada activo se mide en pesos: sin TRM no se puede comparar.
  const totalCop = rows.reduce((s, r) => s + r.valueCop, 0)
  const canWeigh =
    totalCop > 0 &&
    (usdToCop != null || rows.every((r) => r.currency === "COP"))

  const showCop = sides.COP.positions.length > 0 || sides.COP.cash > 0
  const showUsd = sides.USD.positions.length > 0 || sides.USD.cash > 0

  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 className="coffee-label">Posiciones</h2>
        <span className="font-mono text-[10px] text-muted-foreground">
          {h.positions.length} {h.positions.length === 1 ? "activo" : "activos"}
        </span>
      </div>

      <div className="surface overflow-hidden">
        {(showCop || showUsd) && (
          <div
            className={cn(
              "coffee-kpi-strip grid rounded-none border-0 border-b",
              showCop && showUsd ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
            )}
          >
            {showCop && <SideCell side={sides.COP} />}
            {showUsd && <SideCell side={sides.USD} usdToCop={usdToCop} />}
          </div>
        )}

        <Table className="text-[12px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Activo</TableHead>
              <TableHead className="hidden md:table-cell">Mercado</TableHead>
              <TableHead className="hidden text-right sm:table-cell">
                Cantidad
              </TableHead>
              <TableHead className="hidden text-right md:table-cell">
                Precio
              </TableHead>
              <TableHead className="hidden text-right lg:table-cell">
                Costo prom.
              </TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">G/P</TableHead>
              <TableHead className="hidden pr-4 text-right sm:table-cell">
                Peso
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="font-mono">
            {rows.map((r) => {
              const w = canWeigh ? (r.valueCop / totalCop) * 100 : null
              const weightCell = (
                <TableCell className="hidden pr-4 text-right tabular-nums sm:table-cell">
                  {w != null ? (
                    <div className="flex items-center justify-end gap-2">
                      <span className="hidden h-1 w-10 overflow-hidden rounded-full bg-muted lg:block">
                        <span
                          className="block h-full bg-positive/70"
                          style={{ width: `${Math.min(100, w)}%` }}
                        />
                      </span>
                      {w.toFixed(1)}%
                    </div>
                  ) : (
                    "—"
                  )}
                </TableCell>
              )

              if (r.cash != null) {
                return (
                  <TableRow key={r.key} className="text-muted-foreground">
                    <TableCell className="pl-4 font-sans">
                      <div className="font-medium text-foreground">
                        Efectivo
                      </div>
                      <div className="text-[10.5px]">
                        Disponible en {r.currency}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">—</TableCell>
                    <TableCell className="hidden text-right sm:table-cell">
                      —
                    </TableCell>
                    <TableCell className="hidden text-right md:table-cell">
                      —
                    </TableCell>
                    <TableCell className="hidden text-right lg:table-cell">
                      —
                    </TableCell>
                    <TableCell className="text-right text-foreground tabular-nums">
                      {formatMoneyLabeled(r.cash, r.currency)}
                      <div className="text-[10.5px] text-muted-foreground">
                        {r.currency}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">—</TableCell>
                    {weightCell}
                  </TableRow>
                )
              }

              const p = r.position!
              const cost = p.costBasis
              const pnl =
                p.unrealizedPnl ?? (cost != null ? p.marketValue - cost : null)
              const avg = cost != null && p.quantity ? cost / p.quantity : null
              return (
                <TableRow key={r.key}>
                  <TableCell className="pl-4 font-sans">
                    <div className="font-semibold tracking-[-0.01em]">
                      {p.symbol}
                    </div>
                    <div className="max-w-[18ch] truncate text-[10.5px] text-muted-foreground">
                      {p.name ?? MARKET_LABEL[p.market]}
                      {p.quantity != null && (
                        <span className="sm:hidden">
                          {" "}
                          · {formatQty(p.quantity)} u.
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {MARKET_LABEL[p.market]}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {p.quantity != null ? formatQty(p.quantity) : "—"}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">
                    {p.price != null
                      ? formatMoneyLabeled(p.price, p.currency)
                      : "—"}
                  </TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums lg:table-cell">
                    {avg != null ? formatMoneyLabeled(avg, p.currency) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoneyLabeled(p.marketValue, p.currency)}
                    <div className="text-[10.5px] font-normal text-muted-foreground">
                      {p.currency}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {pnl != null && cost != null ? (
                      <div
                        className={cn(
                          "flex flex-col items-end",
                          pnlTone(pnl, p.currency)
                        )}
                      >
                        <span>{signedMoney(pnl, p.currency)}</span>
                        <span className="text-[10.5px]">
                          {signedPct(pnl, cost)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  {weightCell}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
