"use client"
import { createElement } from "react"
import { format } from "date-fns"
import { getCategoryIcon } from "@/lib/finance/categories"
import { signedAmount } from "@/lib/finance/format"
import { installmentStatus, isDeferred } from "@/lib/finance/installments"
import type { Transaction, Currency, AccountType } from "@/lib/types"
import { cn } from "@/lib/utils"

export function TransactionItem({
  tx,
  currency = "USD",
  showTime = false,
  onClick,
  accountType,
}: {
  tx: Transaction
  currency?: Currency
  showTime?: boolean
  onClick?: () => void
  /** Tipo de la cuenta cuya actividad se está mostrando (vistas por cuenta). */
  accountType?: AccountType
}) {
  const icon = createElement(getCategoryIcon(tx.category), {
    className: "size-4.5 text-muted-foreground",
  })
  const isExpense = tx.kind === "expense"
  const isIncome = tx.kind === "income"
  const isTransfer = tx.kind === "transfer"
  // En una tarjeta de crédito, el traslado "out" es un pago que reduce la
  // deuda: se muestra en verde (como un ingreso) en vez de azul.
  const isCardPayment =
    isTransfer && accountType === "credit" && tx.direction !== "in"
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-3 text-left transition-colors hover:bg-muted"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">
          {tx.description || tx.category}
        </div>
        <div className="truncate text-[10.5px] tracking-[-0.005em] text-muted-foreground tabular-nums">
          {tx.category}
          {isExpense && isDeferred(tx.installments)
            ? (() => {
                const st = installmentStatus(tx, tx.installments)
                return st.finished
                  ? ` · ${st.count} cuotas`
                  : ` · Cuota ${st.current}/${st.count}`
              })()
            : ""}
          {showTime ? ` · ${format(new Date(tx.occurredAt), "HH:mm")}` : ""}
        </div>
      </div>
      <div
        className={cn(
          "text-sm font-semibold tabular-nums",
          isExpense && "text-destructive",
          isIncome && "text-positive",
          isTransfer && (isCardPayment ? "text-positive" : "text-foreground")
        )}
      >
        {signedAmount(tx.kind, tx.amount, tx.currency ?? currency)}
      </div>
    </button>
  )
}
