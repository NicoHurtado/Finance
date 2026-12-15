"use client"
import { useState } from "react"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { formatMoneyLabeled } from "@/lib/finance/format"
import { convertCurrency, type CreditDebts } from "@/lib/finance/credit"
import type { CreditAccount, Currency } from "@/lib/types"
import { transferDirectionFor } from "@/lib/finance/transactions"

interface Props {
  open: boolean
  onOpenChange: (o: boolean) => void
  creditAccount: CreditAccount
  /** Deuda en pesos y deuda en dólares de la tarjeta. */
  debts: CreditDebts
}

const CURRENCY_LABEL: Record<Currency, string> = {
  COP: "Deuda en pesos",
  USD: "Deuda en dólares",
}

export function PayCreditCardDialog({
  open,
  onOpenChange,
  creditAccount,
  debts,
}: Props) {
  const activeAccounts = useAccountsStore((s) => s.activeAccounts)
  const addManyTxs = useTransactionsStore((s) => s.addMany)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)

  const sources = activeAccounts.filter(
    (a) => a.type === "debit" || a.type === "fixed_income"
  )

  // Por defecto se paga la deuda de la moneda de la tarjeta, salvo que solo
  // haya deuda en la otra.
  const other: Currency = creditAccount.currency === "COP" ? "USD" : "COP"
  const [debtCurrency, setDebtCurrency] = useState<Currency>(
    debts[creditAccount.currency] <= 0 && debts[other] > 0
      ? other
      : creditAccount.currency
  )
  const [sourceId, setSourceId] = useState<string>(
    (sources.find((a) => a.currency === "COP") ?? sources[0])?.id ?? ""
  )
  const [paymentType, setPaymentType] = useState<"total" | "parcial">("total")
  const [partialAmount, setPartialAmount] = useState("")
  // Monto que de verdad salió de la cuenta origen cuando se paga en otra
  // moneda (el banco aplica su propia tasa). Vacío = convertir con la TRM.
  const [sourceAmountInput, setSourceAmountInput] = useState("")
  const [loading, setLoading] = useState(false)

  const currentDebt = Math.max(0, debts[debtCurrency])
  const payAmount =
    paymentType === "total" ? currentDebt : parseFloat(partialAmount || "0")

  const sourceAccount = sources.find((a) => a.id === sourceId)
  const crossCurrency =
    !!sourceAccount && sourceAccount.currency !== debtCurrency
  const convertedAmount = sourceAccount
    ? convertCurrency(payAmount, debtCurrency, sourceAccount.currency, usdToCop)
    : 0
  const sourceAmount = crossCurrency
    ? sourceAmountInput !== ""
      ? parseFloat(sourceAmountInput)
      : sourceAccount.currency === "COP"
        ? Math.round(convertedAmount)
        : Math.round(convertedAmount * 100) / 100
    : payAmount

  const canConfirm =
    payAmount > 0 &&
    !!sourceAccount &&
    Number.isFinite(sourceAmount) &&
    sourceAmount > 0

  const confirm = async () => {
    if (!canConfirm || !sourceAccount) return
    setLoading(true)
    try {
      const now = new Date().toISOString()
      const pairId = `pair-${Date.now()}`
      const saved = await addManyTxs([
        {
          accountId: creditAccount.id,
          kind: "transfer",
          direction: transferDirectionFor(creditAccount.type, "destination"),
          amount: payAmount,
          category: "Traslado",
          description:
            debtCurrency === "USD" ? "Pago tarjeta (USD)" : "Pago tarjeta",
          occurredAt: now,
          transferPairId: pairId,
          ...(debtCurrency !== creditAccount.currency || crossCurrency
            ? { currency: debtCurrency }
            : {}),
        },
        {
          accountId: sourceAccount.id,
          kind: "transfer",
          direction: transferDirectionFor(sourceAccount.type, "source"),
          amount: sourceAmount,
          category: "Traslado",
          description: `Pago ${creditAccount.name}`,
          occurredAt: now,
          transferPairId: pairId,
        },
      ])
      if (saved.length !== 2) return
      toast.success(
        `Pago de ${formatMoneyLabeled(payAmount, debtCurrency)} registrado`
      )
      onOpenChange(false)
      setPaymentType("total")
      setPartialAmount("")
      setSourceAmountInput("")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogTitle>Pagar tarjeta</DialogTitle>

        <div className="space-y-4 pt-1">
          {/* Qué deuda se paga: pesos o dólares son deudas distintas. */}
          <div className="grid grid-cols-2 gap-2">
            {(["COP", "USD"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setDebtCurrency(c)
                  setSourceAmountInput("")
                }}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left transition",
                  debtCurrency === c
                    ? "border-foreground bg-foreground text-background"
                    : "hover:bg-accent"
                )}
              >
                <div className="text-[11px] opacity-70">
                  {CURRENCY_LABEL[c]}
                </div>
                <div className="text-sm font-bold tabular-nums">
                  {formatMoneyLabeled(Math.max(0, debts[c]), c)}
                </div>
              </button>
            ))}
          </div>

          {/* Cuenta fuente */}
          <div className="space-y-2">
            <Label className="text-sm">Pagar desde</Label>
            <div className="flex flex-col gap-1.5">
              {sources.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSourceId(a.id)
                    setSourceAmountInput("")
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition",
                    sourceId === a.id
                      ? "border-foreground bg-foreground text-background"
                      : "hover:bg-accent"
                  )}
                >
                  <span className="font-medium">{a.name}</span>
                  <span className="text-xs opacity-70">
                    {a.type === "debit" ? "Débito" : "Renta Fija"} ·{" "}
                    {a.currency}
                  </span>
                </button>
              ))}
              {sources.length === 0 && (
                <p className="py-2 text-xs text-muted-foreground">
                  No tienes cuentas débito o renta fija disponibles.
                </p>
              )}
            </div>
          </div>

          {/* Tipo de pago */}
          <div className="space-y-2">
            <Label className="text-sm">Tipo de pago</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["total", "parcial"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPaymentType(t)}
                  className={cn(
                    "rounded-lg border py-2 text-sm font-medium capitalize transition",
                    paymentType === t
                      ? "border-foreground bg-foreground text-background"
                      : "hover:bg-accent"
                  )}
                >
                  {t === "total" ? "Pago total" : "Pago parcial"}
                </button>
              ))}
            </div>
          </div>

          {/* Monto */}
          {paymentType === "total" ? (
            <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
              <span className="text-sm text-muted-foreground">
                Monto a pagar
              </span>
              <span className="text-base font-bold tabular-nums">
                {formatMoneyLabeled(currentDebt, debtCurrency)}
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="partial">Monto a pagar ({debtCurrency})</Label>
              <Input
                id="partial"
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={partialAmount}
                onChange={(e) => setPartialAmount(e.target.value)}
              />
            </div>
          )}

          {crossCurrency && sourceAccount && (
            <div className="space-y-1.5">
              <Label htmlFor="source-amount">
                Valor debitado de {sourceAccount.name} ({sourceAccount.currency}
                )
              </Label>
              <Input
                id="source-amount"
                type="number"
                inputMode="decimal"
                placeholder={String(sourceAmount || 0)}
                value={sourceAmountInput}
                onChange={(e) => setSourceAmountInput(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                {usdToCop
                  ? `Calculado con la TRM (${formatMoneyLabeled(usdToCop, "COP")}). Cámbialo si el banco cobró otro valor.`
                  : "No hay TRM disponible: escribe el valor que cobró el banco."}
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!canConfirm || loading} onClick={confirm}>
            Confirmar pago
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
