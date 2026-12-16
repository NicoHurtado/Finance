"use client"
import { useMemo } from "react"
import { startOfMonth } from "date-fns"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { RowContent } from "@/components/accounts/product-row"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { useTransactionsStore } from "@/lib/store/transactions"
import { formatMoney } from "@/lib/finance/format"
import { transactionAmountInBase } from "@/lib/finance/net-worth"
import { txTime } from "@/lib/finance/time"

const movements = (n: number) =>
  n === 0 ? "Sin movimientos" : `${n} ${n === 1 ? "movimiento" : "movimientos"}`

/** Ingresos y gastos del mes, como filas iguales a las de las cuentas. */
export function MonthFlowRows() {
  const txs = useTransactionsStore((s) => s.transactions)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const { income, expense } = useMemo(() => {
    const start = startOfMonth(new Date()).getTime()
    const income = { total: 0, count: 0 }
    const expense = { total: 0, count: 0 }
    for (const t of txs) {
      if (t.kind !== "income" && t.kind !== "expense") continue
      if (txTime(t) < start) continue
      const side = t.kind === "income" ? income : expense
      side.total += transactionAmountInBase(t, usdToCop)
      side.count++
    }
    return { income, expense }
  }, [txs, usdToCop])

  return (
    <>
      <RowContent
        mark={
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-positive/10 text-positive">
            <ArrowUpRight className="size-5" aria-hidden="true" />
          </span>
        }
        title="Ingresos del mes"
        subtitle={movements(income.count)}
        value={`+${formatMoney(income.total, "COP")}`}
        valueClassName="text-positive"
        note="Este mes"
      />
      <RowContent
        mark={
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <ArrowDownRight className="size-5" aria-hidden="true" />
          </span>
        }
        title="Gastos del mes"
        subtitle={movements(expense.count)}
        value={`-${formatMoney(expense.total, "COP")}`}
        valueClassName="text-destructive"
        note="Este mes"
      />
    </>
  )
}
