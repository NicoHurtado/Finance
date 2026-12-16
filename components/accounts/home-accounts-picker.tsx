"use client"

import { useId, useState } from "react"
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react"
import { toast } from "sonner"
import { useAccountsStore } from "@/lib/store/accounts"
import { accountGroup, type AccountGroup } from "@/lib/finance/account-group"
import type { AccountType } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"

const TYPE_LABEL: Record<AccountType, string> = {
  credit: "Crédito",
  debit: "Débito",
  fixed_income: "Renta fija",
  investment: "Inversión",
}

const TEXT: Record<
  AccountGroup,
  { title: string; what: string; empty: string }
> = {
  cards: {
    title: "Organizar tarjetas",
    what: "qué tarjetas",
    empty: "Aún no tienes tarjetas.",
  },
  products: {
    title: "Organizar cuentas e inversiones",
    what: "qué cuentas",
    empty: "Aún no tienes fiducuentas, cajitas ni inversiones.",
  },
}

/** Elegir qué cuentas de un grupo se ven en el inicio y en qué orden. */
export function HomeAccountsPicker({ group }: { group: AccountGroup }) {
  const all = useAccountsStore((s) => s.activeAccounts)
  const accounts = all.filter((a) => accountGroup(a) === group)
  const setHomeVisibility = useAccountsStore((s) => s.setHomeVisibility)
  const reorder = useAccountsStore((s) => s.reorder)
  const [saving, setSaving] = useState(false)
  const id = useId()

  async function toggle(accountId: string, visible: boolean) {
    setSaving(true)
    try {
      await setHomeVisibility(accountId, visible)
    } catch {
      toast.error("No se pudo guardar la selección. Inténtalo de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  async function move(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= accounts.length) return
    const ids = accounts.map((a) => a.id)
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    setSaving(true)
    try {
      await reorder(ids)
    } catch {
      toast.error("No se pudo guardar el orden. Inténtalo de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <SlidersHorizontal aria-hidden="true" /> Organizar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{TEXT[group].title}</DialogTitle>
          <DialogDescription>
            Elige {TEXT[group].what} ver en el inicio y ordénalas con las
            flechas, como quieras. Los saldos y totales no cambian.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[45dvh] overflow-y-auto" aria-busy={saving}>
          {accounts.length === 0 && (
            <p className="text-sm text-muted-foreground">{TEXT[group].empty}</p>
          )}
          {accounts.map((account, index) => (
            <div
              key={account.id}
              className="flex min-h-16 items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted/50"
            >
              <Checkbox
                id={`${id}-${account.id}`}
                checked={account.showOnHome !== false}
                disabled={saving}
                onCheckedChange={(checked) =>
                  void toggle(account.id, checked === true)
                }
              />
              <label
                htmlFor={`${id}-${account.id}`}
                className="min-w-0 flex-1 cursor-pointer"
              >
                <span className="block font-medium break-words">
                  {account.name}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {TYPE_LABEL[account.type]} · {account.institution} ·{" "}
                  {account.currency}
                  {"last4" in account && account.last4
                    ? ` · ${account.last4}`
                    : ""}
                </span>
              </label>
              {accounts.length > 1 && (
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={saving || index === 0}
                    onClick={() => void move(index, -1)}
                    aria-label={`Subir ${account.name}`}
                  >
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={saving || index === accounts.length - 1}
                    onClick={() => void move(index, 1)}
                    aria-label={`Bajar ${account.name}`}
                  >
                    <ChevronDown className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          ))}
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
