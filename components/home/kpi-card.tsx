"use client"
import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function KpiCard({
  label,
  value,
  delta,
  icon: Icon,
  tone = "neutral",
  valueTone = "neutral",
  href,
  breakdown,
  leading,
  className,
}: {
  label: string
  value: string
  delta?: string
  icon?: LucideIcon
  tone?: "up" | "down" | "neutral"
  valueTone?: "up" | "down" | "neutral"
  /** Si se da, la casilla lleva al detalle (p. ej. la cuenta de inversión). */
  href?: string
  /** Filas de detalle debajo del valor (p. ej. deuda por tarjeta). */
  breakdown?: { label: string; value: string }[]
  /** Algo antes del rótulo, p. ej. el logo de la entidad (reemplaza al ícono). */
  leading?: ReactNode
  className?: string
}) {
  const valueColor =
    valueTone === "up"
      ? "text-positive"
      : valueTone === "down"
        ? "text-destructive"
        : "text-foreground"
  const deltaColor =
    tone === "up"
      ? "text-positive"
      : tone === "down"
        ? "text-destructive"
        : "text-muted-foreground"
  const Box = href ? Link : "div"
  return (
    <Box
      href={href as string}
      {...(href ? { prefetch: true } : {})}
      className={cn(
        "coffee-kpi surface flex flex-col gap-3 p-4",
        href && "transition-colors hover:bg-muted/40",
        className
      )}
    >
      <div className="flex min-h-9 items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-muted-foreground">
          {leading}
          <span className="min-w-0">{label}</span>
        </span>
        {!leading && Icon && (
          <span className="coffee-kpi-icon">
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <div
        className={cn(
          "coffee-kpi-value leading-none font-semibold tracking-[-0.03em] tabular-nums",
          valueColor
        )}
      >
        {value}
      </div>
      {delta && (
        <div
          data-tone={tone}
          className={cn(
            "coffee-kpi-delta flex items-center gap-1 text-[11px] font-medium tabular-nums",
            deltaColor
          )}
        >
          {tone === "up" && <ArrowUp className="size-3" />}
          {tone === "down" && <ArrowDown className="size-3" />}
          {delta}
        </div>
      )}
      {breakdown && breakdown.length > 0 && (
        <ul className="-mt-1 space-y-1 text-[11px] tabular-nums">
          {breakdown.map((row) => (
            <li
              key={row.label}
              className="flex items-baseline justify-between gap-2"
            >
              <span className="min-w-0 truncate text-muted-foreground">
                {row.label}
              </span>
              <span className="shrink-0 font-medium">{row.value}</span>
            </li>
          ))}
        </ul>
      )}
    </Box>
  )
}
