"use client"
import type { ReactNode } from "react"
import Link from "next/link"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { computeAccountBalance } from "@/lib/finance/net-worth"
import { daysToMaturity } from "@/lib/finance/fixed-income"
import { formatSignedMoney } from "@/lib/finance/format"
import { ProductMark, savingsSubtitle } from "./savings-face"
import { homeAccounts } from "@/lib/finance/account-group"
import { cn } from "@/lib/utils"
import type { Account } from "@/lib/types"

/** La fila del inicio: marca, nombre con su detalle y, a la derecha, el valor. */
export function RowContent({
  mark,
  title,
  subtitle,
  value,
  note,
  valueClassName,
  className,
}: {
  mark: ReactNode
  title: string
  subtitle: string
  value: string
  note: string
  valueClassName?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "surface flex min-w-0 items-center gap-4 px-4 py-3.5",
        className
      )}
    >
      {mark}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{title}</div>
        <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
      </div>
      <div className="shrink-0 text-right">
        <div
          className={cn("text-base font-semibold tabular-nums", valueClassName)}
        >
          {value}
        </div>
        <div className="text-[11px] text-muted-foreground tabular-nums">
          {note}
        </div>
      </div>
    </div>
  )
}

/**
 * Renta fija e inversiones no son plástico y forzarlas al formato de una
 * tarjeta las hacía ver como lo que no son. Aquí van como lo que sí son:
 * una fila de producto —ícono, nombre y saldo— que se lee de corrido junto a
 * sus hermanas y no compite con el arte de las tarjetas reales.
 */
function ProductRow({ account }: { account: Account }) {
  const txs = useTransactionsStore((s) => s.forAccount(account.id))
  const balance = computeAccountBalance(account, txs)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  // Los productos en dólares se leen en pesos con la TRM del
  // día; el valor original en USD queda debajo, pequeño, como referencia.
  const showInCop = account.currency === "USD" && usdToCop != null
  const type = account.type as "fixed_income" | "investment"

  const subtitle = savingsSubtitle(
    type,
    account.name,
    account.institution,
    account.type === "fixed_income" ? account.annualRate : undefined
  )

  const footnote =
    account.type === "fixed_income" && account.maturityDate
      ? `${daysToMaturity(account)} días restantes`
      : type === "investment"
        ? "Valor actual"
        : "Saldo"

  return (
    <Link prefetch href={`/cuentas/${account.id}`} className="block min-w-0">
      <RowContent
        className="transition-colors hover:bg-muted/40"
        mark={<ProductMark account={account} type={type} size={40} />}
        title={account.name}
        subtitle={subtitle}
        value={
          showInCop
            ? formatSignedMoney(balance * usdToCop, "COP")
            : formatSignedMoney(balance, account.currency)
        }
        note={showInCop ? `${formatSignedMoney(balance, "USD")} USD` : footnote}
      />
    </Link>
  )
}

/** Las filas de los productos sin tarjeta visibles en el inicio, en su orden. */
export function ProductList() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  return homeAccounts(accounts, "products").map((a) => (
    <ProductRow key={a.id} account={a} />
  ))
}
