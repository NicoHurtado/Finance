"use client"
import { CARD_PRESETS, type CardPreset } from "@/lib/finance/card-presets"
import { CardBrandLogo } from "./card-brand"
import { cn } from "@/lib/utils"
import { Check } from "lucide-react"

/**
 * Grid of the real card designs. Picking one pins the account's art; leaving it
 * on "Automático" lets the institution name decide (Bancolombia → amarilla,
 * Nu → morada, …).
 */
export function CardPresetPicker({
  value,
  onChange,
}: {
  value?: string
  onChange: (preset: CardPreset | null) => void
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onChange(null)}
          className={cn(
            "relative flex h-20 flex-col items-center justify-center gap-1 rounded-xl border text-xs transition",
            value == null
              ? "border-foreground ring-2 ring-foreground/20"
              : "border-dashed hover:bg-accent"
          )}
        >
          <span className="text-muted-foreground">Automático</span>
          <span className="text-[10px] text-muted-foreground">
            (según institución)
          </span>
        </button>

        {CARD_PRESETS.map((p) => {
          const active = value === p.id
          const isLight = p.textTone === "light"
          if (p.imageUrl)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p)}
                aria-pressed={active}
                className={cn(
                  "space-y-2 self-start rounded-xl border p-2 text-left",
                  active && "ring-2 ring-foreground ring-offset-2"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- bundled artwork */}
                <img
                  src={p.imageUrl}
                  alt=""
                  className="block h-auto w-full rounded-md"
                />
                <span className="block text-xs font-medium text-foreground">
                  {p.issuer} · {p.label}
                </span>
              </button>
            )
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p)}
              className={cn(
                "relative flex h-20 flex-col justify-between overflow-hidden rounded-xl border p-2 text-left transition",
                isLight ? "text-white" : "text-zinc-900",
                active
                  ? "ring-2 ring-foreground ring-offset-2"
                  : "hover:scale-[1.02]"
              )}
              style={{
                background: p.pattern
                  ? `${p.pattern}, ${p.gradient}`
                  : p.gradient,
                borderColor: p.border,
              }}
            >
              <div className="relative truncate text-[9px] tracking-[-0.005em] opacity-80">
                {p.issuer}
              </div>
              <div className="relative flex items-end justify-between gap-2 rounded bg-black/70 px-1 text-white">
                <span className="truncate text-xs font-semibold">
                  {p.label}
                </span>
                <span
                  style={{ color: p.brandColor }}
                  className="inline-flex shrink-0"
                >
                  <CardBrandLogo network={p.network} className="h-3 w-auto" />
                </span>
              </div>
              {active && (
                <div className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-foreground text-background">
                  <Check className="size-3" />
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
