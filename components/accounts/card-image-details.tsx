import { formatSignedMoney } from "@/lib/finance/format"
import type { Currency } from "@/lib/types"

/** Account information lives above the photograph, never on top of it. */
export function CardImageDetails({
  name,
  balance,
  currency,
  credit,
}: {
  name: string
  balance: number
  currency: Currency
  credit: boolean
}) {
  const displayBalance = credit ? -balance : balance
  const negative = displayBalance < 0
  return (
    <div className="space-y-1 text-foreground">
      <div className="text-sm leading-5 font-semibold break-words">{name}</div>
      <div className="truncate text-xs text-muted-foreground">
        {credit ? "Crédito · Deuda actual" : "Débito · Saldo"}
      </div>
      <div
        className={`text-xl font-semibold break-words tabular-nums ${negative ? "text-destructive" : "text-foreground"}`}
      >
        {formatSignedMoney(displayBalance, currency)}
      </div>
    </div>
  )
}
