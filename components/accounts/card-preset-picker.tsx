"use client"
import {
  OFFICIAL_CARD_PRESETS,
  type CardPreset,
} from "@/lib/finance/card-presets"
import { cn } from "@/lib/utils"

/**
 * Grid of the cards with official artwork. Picking one pins the account's art; leaving it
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

        {OFFICIAL_CARD_PRESETS.map((p) => {
          const active = value === p.id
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
        })}
      </div>
    </div>
  )
}
