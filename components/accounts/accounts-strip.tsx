"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useAccountsStore } from "@/lib/store/accounts"
import type { AccountType } from "@/lib/types"
import { cn } from "@/lib/utils"
import { AccountCard } from "./account-card"

const ORDER: AccountType[] = ["debit", "credit", "fixed_income", "investment"]

/**
 * Franja de cuentas del inicio en computador: todas las tarjetas visibles en
 * una sola fila, una al lado de la otra (débito, crédito, renta fija e
 * inversiones). Si no caben, la fila se desliza con las flechas de la
 * cabecera o con el trackpad, y siempre se detiene cuadrada en una tarjeta.
 */
export function AccountsStrip({ actions }: { actions?: React.ReactNode }) {
  const all = useAccountsStore((s) => s.activeAccounts)
  const accounts = all
    .filter((a) => a.showOnHome !== false)
    .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type))

  const rail = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = useCallback(() => {
    const el = rail.current
    if (!el) return
    setEdges({
      start: el.scrollLeft <= 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
    })
  }, [])

  useEffect(() => {
    const el = rail.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    el.addEventListener("scroll", measure, { passive: true })
    return () => {
      ro.disconnect()
      el.removeEventListener("scroll", measure)
    }
  }, [measure, accounts.length])

  const page = (dir: 1 | -1) => {
    const el = rail.current
    if (el)
      el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" })
  }

  const overflow = !(edges.start && edges.end)
  const arrow =
    "flex size-8 items-center justify-center rounded-[5px] border bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40 disabled:hover:text-muted-foreground"

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="coffee-label">
          Mis cuentas
          <span className="ml-2 font-mono font-normal tracking-normal normal-case">
            {accounts.length}
          </span>
        </h2>
        <div className="flex items-center gap-2">
          {overflow && (
            <>
              <button
                type="button"
                aria-label="Ver cuentas anteriores"
                className={arrow}
                disabled={edges.start}
                onClick={() => page(-1)}
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Ver más cuentas"
                className={arrow}
                disabled={edges.end}
                onClick={() => page(1)}
              >
                <ChevronRight className="size-4" />
              </button>
            </>
          )}
          {actions}
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="rounded-[6px] border border-dashed p-8 text-center text-sm text-muted-foreground">
          {all.length > 0
            ? "No hay tarjetas visibles. Usa Organizar para mostrarlas aquí."
            : "Aún no tienes cuentas."}
        </div>
      ) : (
        <div
          ref={rail}
          className="-mt-1 flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain pt-1 [&::-webkit-scrollbar]:hidden"
        >
          {accounts.map((a) => (
            <div
              key={a.id}
              className={cn(
                "min-w-[220px] shrink-0 snap-start",
                // 3 por fila en pantallas medianas, 4 en grandes y 5 en muy anchas.
                "basis-[calc((100%-2rem)/3)] xl:basis-[calc((100%-3rem)/4)] 2xl:basis-[calc((100%-4rem)/5)]",
                "[&>a]:w-full [&>a]:max-w-none [&>a]:min-w-0"
              )}
            >
              <AccountCard account={a} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
