"use client";
import Link from "next/link";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  delta,
  icon: Icon,
  tone = "neutral",
  valueTone = "neutral",
  href,
}: {
  label: string;
  value: string;
  delta?: string;
  icon?: LucideIcon;
  tone?: "up" | "down" | "neutral";
  valueTone?: "up" | "down" | "neutral";
  /** Si se da, la casilla lleva al detalle (p. ej. la cuenta de inversión). */
  href?: string;
}) {
  const valueColor =
    valueTone === "up"
      ? "text-positive"
      : valueTone === "down"
        ? "text-destructive"
        : "text-foreground";
  const deltaColor =
    tone === "up" ? "text-positive" : tone === "down" ? "text-destructive" : "text-muted-foreground";
  const Box = href ? Link : "div";
  return (
    <Box
      href={href as string}
      className={cn(
        "coffee-kpi surface rounded-2xl p-4 flex flex-col gap-4",
        href && "transition-colors hover:bg-muted/40",
      )}
    >
      <div className="flex min-h-9 items-start justify-between gap-2">
        <span className="text-[13px] font-medium tracking-[-0.01em] text-muted-foreground">
          {label}
        </span>
        {Icon && <span className="coffee-kpi-icon"><Icon className="size-4" /></span>}
      </div>
      <div className={cn("coffee-kpi-value font-semibold tabular-nums leading-none tracking-[-0.03em]", valueColor)}>
        {value}
      </div>
      {delta && (
        <div data-tone={tone} className={cn("coffee-kpi-delta text-[11px] flex items-center gap-1 tabular-nums font-medium", deltaColor)}>
          {tone === "up" && <ArrowUp className="size-3" />}
          {tone === "down" && <ArrowDown className="size-3" />}
          {delta}
        </div>
      )}
    </Box>
  );
}
