"use client"

import { useState } from "react"
import {
  ChevronDown,
  ChevronUp,
  Lock,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { useAccountsStore } from "@/lib/store/accounts"
import { useSettingsStore } from "@/lib/store/settings"
import { accountWidget, resolveWidgets } from "@/lib/finance/home-widgets"
import type { AccountType } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useHomeSummary } from "./use-home-summary"

const TYPE_LABEL: Record<AccountType, string> = {
  investment: "Inversiones en bolsa",
  fixed_income: "Renta fija y fiducuentas",
  debit: "Cuentas de débito",
  credit: "Tarjetas de crédito",
}
const TYPE_ORDER: AccountType[] = [
  "investment",
  "fixed_income",
  "debit",
  "credit",
]

/**
 * Personalizar el resumen del inicio: el patrimonio total no se mueve; las
 * casillas fijas (ingresos, gastos, deuda) se pueden reordenar; las de cuentas
 * se ponen, se quitan y se reordenan. Cada cambio se guarda al instante.
 */
export function HomeWidgetsEditor({ className }: { className?: string }) {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const saved = useSettingsStore((s) => s.homeWidgets)
  const setHomeWidgets = useSettingsStore((s) => s.setHomeWidgets)
  const { widgets } = useHomeSummary()
  const [saving, setSaving] = useState(false)

  const ids = resolveWidgets(saved, accounts)
  const shown = new Set(ids)
  const available = TYPE_ORDER.map((type) => ({
    type,
    items: accounts.filter(
      (a) => a.type === type && !shown.has(accountWidget(a.id))
    ),
  })).filter((g) => g.items.length > 0)

  async function save(next: string[]) {
    setSaving(true)
    const ok = await setHomeWidgets(next)
    setSaving(false)
    if (!ok) toast.error("No se pudo guardar. Inténtalo de nuevo.")
  }

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    const next = [...ids]
    ;[next[index], next[target]] = [next[target], next[index]]
    void save(next)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className={className}>
          <SlidersHorizontal aria-hidden="true" /> Personalizar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Personalizar resumen</DialogTitle>
          <DialogDescription>
            Elige qué ver arriba en el inicio y en qué orden. El patrimonio
            total, los ingresos, los gastos y la deuda siempre se muestran.
          </DialogDescription>
        </DialogHeader>

        <div
          className="max-h-[55dvh] space-y-4 overflow-y-auto"
          aria-busy={saving}
        >
          <div>
            <div className="px-2 pb-1 text-[12px] font-medium text-muted-foreground">
              En el resumen
            </div>
            <div className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 text-muted-foreground">
              <Lock className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 font-medium text-foreground">
                Patrimonio total
              </span>
              <span className="text-xs">Siempre primero</span>
            </div>
            {widgets.map((w, index) => (
              <div
                key={w.id}
                className="flex min-h-12 items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/50"
              >
                <w.icon className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{w.label}</div>
                  <div className="truncate text-xs text-muted-foreground tabular-nums">
                    {w.value}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={saving || index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Subir ${w.label}`}
                  >
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={saving || index === widgets.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Bajar ${w.label}`}
                  >
                    <ChevronDown className="size-4" />
                  </Button>
                  {w.fixed ? (
                    <span
                      className="flex size-9 items-center justify-center text-muted-foreground"
                      title="Siempre visible"
                    >
                      <Lock className="size-3.5" />
                    </span>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={saving}
                      onClick={() => void save(ids.filter((id) => id !== w.id))}
                      aria-label={`Quitar ${w.label}`}
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div>
            <div className="px-2 pb-1 text-[12px] font-medium text-muted-foreground">
              Agregar
            </div>
            {available.length === 0 && (
              <p className="px-2 text-sm text-muted-foreground">
                {accounts.length === 0
                  ? "Aún no tienes cuentas."
                  : "Ya están todas tus cuentas en el resumen."}
              </p>
            )}
            {available.map(({ type, items }) => (
              <div key={type} className="pb-2">
                <div className="px-2 pt-1 text-[11px] text-muted-foreground/80">
                  {TYPE_LABEL[type]}
                </div>
                {items.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void save([...ids, accountWidget(a.id)])}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-muted/50 disabled:opacity-50"
                  >
                    <Plus className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {a.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {a.institution} · {a.currency}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <p
            role="status"
            className="mr-auto self-center text-xs text-muted-foreground"
          >
            {saving ? "Guardando…" : "Los cambios se guardan automáticamente."}
          </p>
          <DialogClose asChild>
            <Button>Listo</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
