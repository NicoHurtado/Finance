"use client"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { cn } from "@/lib/utils"

/** Cotización USD/COP (TRM vigente), como el ticker de una terminal. */
export function TrmChip({ className }: { className?: string }) {
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const trmDate = useExchangeRateStore((s) => s.trmDate)
  if (!usdToCop) return null
  return (
    <div
      className={cn(
        "flex h-8 items-center gap-2 rounded-[5px] border bg-card px-2.5 text-[12px]",
        className
      )}
      title={trmDate ? `TRM vigente ${trmDate}` : "TRM vigente"}
    >
      <span className="text-muted-foreground">USD/COP</span>
      <span className="font-mono font-medium tabular-nums">
        {usdToCop.toLocaleString("es-CO", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
      {trmDate && (
        <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
          {trmDate.slice(8, 10)}/{trmDate.slice(5, 7)}
        </span>
      )}
    </div>
  )
}
