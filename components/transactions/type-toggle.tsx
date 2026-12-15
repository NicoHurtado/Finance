"use client"
import { cn } from "@/lib/utils"

type ToggleValue = "expense" | "income" | "transfer"

export function TypeToggle({
  value,
  onChange,
}: {
  value: ToggleValue
  onChange: (v: ToggleValue) => void
}) {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted p-1">
      <button
        type="button"
        onClick={() => onChange("expense")}
        className={cn(
          "rounded-md py-2 text-sm font-medium transition",
          value === "expense"
            ? "bg-destructive text-white"
            : "text-muted-foreground"
        )}
      >
        Gasto
      </button>
      <button
        type="button"
        onClick={() => onChange("income")}
        className={cn(
          "rounded-md py-2 text-sm font-medium transition",
          value === "income"
            ? "bg-positive text-positive-foreground"
            : "text-muted-foreground"
        )}
      >
        Ingreso
      </button>
      <button
        type="button"
        onClick={() => onChange("transfer")}
        className={cn(
          "rounded-md py-2 text-sm font-medium transition",
          value === "transfer"
            ? "bg-foreground text-background"
            : "text-muted-foreground"
        )}
      >
        Traslado
      </button>
    </div>
  )
}
