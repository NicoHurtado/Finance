"use client"
import { use, useState, useCallback, useMemo } from "react"
import { startOfMonth } from "date-fns"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { ArrowLeft, Pencil, Plus, Scale } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Progress } from "@/components/ui/progress"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useUIStore } from "@/lib/store/ui"
import {
  computeAccountBalance,
  transactionsInCurrency,
} from "@/lib/finance/net-worth"
import {
  formatAccountBalance,
  formatDebt,
  formatMoney,
  formatMoneyLabeled,
} from "@/lib/finance/format"
import {
  utilizationPct,
  availableCredit,
  creditDebts,
  creditTotalDebt,
} from "@/lib/finance/credit"
import { accruedYield, daysToMaturity } from "@/lib/finance/fixed-income"
import { CardPhoto } from "@/components/accounts/card-photo"
import { CardFace } from "@/components/accounts/card-face"
import {
  ProductMark,
  savingsSubtitle,
} from "@/components/accounts/savings-face"
import { resolveCardArt } from "@/lib/finance/card-art"
import { PayCreditCardDialog } from "@/components/accounts/pay-credit-card-dialog"
import { FixedIncomeDepositDialog } from "@/components/accounts/fixed-income-deposit-dialog"
import { TransferToFixedIncomeDialog } from "@/components/accounts/transfer-to-fixed-income-dialog"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { AccountActivity } from "@/components/accounts/account-activity"
import { AdjustBalanceDialog } from "@/components/accounts/adjust-balance-dialog"
import { SyncStatus } from "@/components/accounts/sync-status"
import { InvestmentHoldings } from "@/components/accounts/investment-holdings"
import { splitHoldings } from "@/lib/finance/sync"
import { InstallmentPurchases } from "@/components/accounts/installment-purchases"
import { creditPaymentSummary } from "@/lib/finance/installments"
import type { CreditDebts } from "@/lib/finance/credit"
import type { Currency } from "@/lib/types"
import { txTime } from "@/lib/finance/time"

// recharts pesa cientos de KB y solo lo usan las cuentas de inversión: se
// carga aparte para que abrir cualquier otra cuenta no lo descargue ni lo
// ejecute. Va al final de la página, así que no necesita esqueleto.
const InvestmentBalanceChart = dynamic(
  () =>
    import("@/components/accounts/investment-balance-chart").then(
      (m) => m.InvestmentBalanceChart
    ),
  { ssr: false }
)

export default function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const account = useAccountsStore((s) => s.getById(id))
  const accountsLoaded = useAccountsStore((s) => s.loaded)
  const txs = useTransactionsStore((s) => s.forAccount(id))
  const openQuickAdd = useUIStore((s) => s.openQuickAdd)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)

  const [payOpen, setPayOpen] = useState(false)
  const [depositOpen, setDepositOpen] = useState(false)
  const [depositMode, setDepositMode] = useState<"ingreso" | "retiro">(
    "ingreso"
  )
  const [transferOpen, setTransferOpen] = useState(false)
  const [adjustOpen, setAdjustOpen] = useState(false)
  // Volver con el historial del navegador es instantáneo: restaura la página
  // anterior ya renderizada (router cache) en vez de disparar una navegación
  // nueva que vuelve a pedir el RSC de /cuentas al servidor. Si se entró por
  // enlace directo (sin historial), se cae al push normal.
  const goBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back()
    } else {
      router.push("/cuentas")
    }
  }, [router])

  // Month-to-date flow summary for the account (used to fill the debit detail).
  const monthStats = useMemo(() => {
    const ms = startOfMonth(new Date()).getTime()
    let income = 0
    let expense = 0
    let count = 0
    for (const t of txs) {
      if (txTime(t) < ms) continue
      count++
      // Las cifras del mes van en la moneda de la cuenta; los movimientos de
      // una tarjeta en la otra moneda solo cuentan como movimiento.
      if (t.currency && t.currency !== account?.currency) continue
      if (t.kind === "income") income += t.amount
      else if (t.kind === "expense") expense += t.amount
    }
    return { income, expense, net: income - expense, count }
  }, [txs, account?.currency])

  // Al recargar de golpe, el store todavía no tiene nada: eso no es una cuenta
  // inexistente, es que aún no ha llegado. Sin esta distinción la pantalla
  // parpadea en "Cuenta no encontrada" antes de pintar.
  if (!account) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        {accountsLoaded ? "Cuenta no encontrada." : "Cargando…"}
      </div>
    )
  }

  const balance = computeAccountBalance(account, txs)

  const isInvestmentUsd =
    account.type === "investment" && account.currency === "USD"
  const copValue =
    isInvestmentUsd && usdToCop
      ? Math.round(balance * usdToCop).toLocaleString("es-CO", {
          style: "currency",
          currency: "COP",
          maximumFractionDigits: 0,
        })
      : null

  // Una inversión sincronizada (Trii) tiene plata en pesos y en dólares: se
  // muestran por separado y el valor total las suma en la moneda de la cuenta.
  const synced =
    account.type === "investment" &&
    account.syncSource &&
    account.lastSyncBreakdown
      ? account
      : null
  const syncRate = synced?.lastSyncBreakdown?.usdToCop ?? usdToCop ?? null
  const sides = synced?.lastSyncHoldings
    ? splitHoldings(synced.lastSyncHoldings)
    : null
  const totalPnlCop =
    sides && (sides.COP.hasPnl || sides.USD.hasPnl)
      ? sides.COP.pnl + (syncRate ? sides.USD.pnl * syncRate : 0)
      : null

  const art = resolveCardArt(account)
  const isCard = account.type === "debit" || account.type === "credit"

  const heading =
    account.type === "credit"
      ? "Deuda actual"
      : account.type === "investment"
        ? synced
          ? "Valor total"
          : "Valor actual"
        : "Saldo"
  const subtitle = isCard
    ? `${account.type === "credit" ? "Crédito" : "Débito"} · ${account.institution}`
    : savingsSubtitle(
        account.type,
        account.name,
        account.institution,
        account.type === "fixed_income" ? account.annualRate : undefined
      )

  const util =
    account.type === "credit" ? utilizationPct(account, txs, usdToCop) : 0
  const available =
    account.type === "credit" ? availableCredit(account, txs, usdToCop) : 0

  // Una tarjeta de crédito lleva dos deudas distintas: en pesos y en dólares.
  // Cada una tiene su propio pago del mes y sus compras a cuotas; la deuda
  // general las suma en pesos con la TRM del día.
  const debts = account.type === "credit" ? creditDebts(account, txs) : null
  const generalDebt = debts ? creditTotalDebt(debts, usdToCop) : 0
  const payments =
    account.type === "credit" && debts
      ? (["COP", "USD"] as const).map((currency) => ({
          currency,
          summary: creditPaymentSummary(
            transactionsInCurrency(account, txs, currency),
            debts[currency]
          ),
        }))
      : []
  const payment =
    payments.find((p) => p.currency === account.currency)?.summary ?? null
  const hasDeferred = !!payment && payment.active.length > 0

  /** Cifras del producto: mismas casillas para todos, contenido por tipo. */
  const metrics: {
    label: string
    value: string
    tone?: "up" | "down"
    progress?: number
  }[] =
    account.type === "credit"
      ? [
          {
            label: "Límite utilizado",
            value: `${util.toFixed(0)}%`,
            tone: "down",
            progress: Math.min(100, util),
          },
          {
            label: "Crédito disponible",
            value: formatMoney(available, account.currency),
            tone: "up",
            progress:
              account.creditLimit > 0
                ? (available / account.creditLimit) * 100
                : 0,
          },
          {
            label: "Cupo total",
            value: formatMoney(account.creditLimit, account.currency),
          },
          { label: "Movimientos del mes", value: String(monthStats.count) },
        ]
      : account.type === "debit"
        ? [
            {
              label: "Ingresos del mes",
              value: `+${formatMoney(monthStats.income, account.currency)}`,
              tone: "up",
            },
            {
              label: "Gastos del mes",
              value: `-${formatMoney(monthStats.expense, account.currency)}`,
              tone: "down",
            },
            {
              label: "Flujo neto",
              value: `${monthStats.net >= 0 ? "+" : "-"}${formatMoney(Math.abs(monthStats.net), account.currency)}`,
              tone: monthStats.net >= 0 ? "up" : "down",
            },
            { label: "Movimientos del mes", value: String(monthStats.count) },
          ]
        : account.type === "fixed_income"
          ? [
              {
                label: "Rendimiento",
                value: formatMoney(
                  accruedYield(account, txs),
                  account.currency
                ),
                tone: "up",
              },
              { label: "Tasa anual", value: `${account.annualRate}%` },
              {
                label: "Balance inicial",
                value: formatAccountBalance(
                  account.type,
                  account.initialBalance,
                  account.currency
                ),
              },
              account.maturityDate
                ? {
                    label: "Días restantes",
                    value: String(daysToMaturity(account)),
                  }
                : { label: "Vencimiento", value: "Sin fecha" },
            ]
          : synced && sides
            ? [
                {
                  label: "Invertido en pesos",
                  value: formatMoneyLabeled(sides.COP.invested, "COP"),
                },
                {
                  label: "Invertido en dólares",
                  value: formatMoneyLabeled(sides.USD.invested, "USD"),
                },
                totalPnlCop != null
                  ? {
                      label: "Ganancia / pérdida",
                      value: `${totalPnlCop >= 0.5 ? "+" : totalPnlCop <= -0.5 ? "-" : ""}${formatMoney(Math.abs(totalPnlCop), "COP")}`,
                      tone:
                        totalPnlCop >= 0.5
                          ? "up"
                          : totalPnlCop <= -0.5
                            ? "down"
                            : undefined,
                    }
                  : { label: "Entidad", value: account.institution },
                {
                  label: "TRM",
                  value: syncRate ? formatMoney(syncRate, "COP") : "—",
                },
              ]
            : synced
              ? [
                  {
                    label: "En pesos",
                    value: formatMoneyLabeled(
                      synced.lastSyncBreakdown!.cop,
                      "COP"
                    ),
                  },
                  {
                    label: "En dólares",
                    value: formatMoneyLabeled(
                      synced.lastSyncBreakdown!.usd,
                      "USD"
                    ),
                  },
                  {
                    label: "TRM",
                    value: syncRate ? formatMoney(syncRate, "COP") : "—",
                  },
                  { label: "Entidad", value: account.institution },
                ]
              : [
                  { label: "Valor en COP", value: copValue ?? "—" },
                  {
                    label: "Balance inicial",
                    value: formatAccountBalance(
                      account.type,
                      account.initialBalance,
                      account.currency
                    ),
                  },
                  { label: "Moneda", value: account.currency },
                  { label: "Entidad", value: account.institution },
                ]

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5 p-4 pb-32 md:p-8 md:pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          aria-label="Volver"
          className="flex size-9 items-center justify-center rounded-full hover:bg-muted"
        >
          <ArrowLeft className="size-5" />
        </button>
        <h1 className="text-base font-medium md:text-lg md:font-semibold">
          Detalle de Cuenta
        </h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAdjustOpen(true)}
            className="flex size-9 items-center justify-center rounded-full hover:bg-muted"
            aria-label="Ajustar balance"
            title="Ajustar balance"
          >
            <Scale className="size-4" />
          </button>
          <Link
            prefetch
            href={`/cuentas/${account.id}/editar`}
            className="flex size-9 items-center justify-center rounded-full hover:bg-muted"
            aria-label="Editar"
          >
            <Pencil className="size-4" />
          </Link>
        </div>
      </div>

      {/* Una sola pieza: el arte a la izquierda, las cifras y las acciones a la
          derecha. Nada de tarjetas dentro de tarjetas ni huecos en blanco. */}
      <section
        className={cn(
          "surface gap-6 p-5 md:p-6",
          // Solo las tarjetas parten la pieza en dos: su arte ocupa una columna.
          // Los productos sin plástico no tienen qué poner ahí, así que van a
          // una sola columna en vez de dejar medio panel en blanco.
          isCard
            ? "grid md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:items-start"
            : "flex flex-col"
        )}
      >
        {isCard ? (
          <div className="flex flex-col gap-3">
            {art?.imageUrl ? (
              <CardPhoto src={art.imageUrl} name={account.name} />
            ) : (
              <div className="relative aspect-[1010/630] w-full overflow-hidden rounded-2xl border">
                {art && <CardFace art={art} />}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold">
                {account.name}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {subtitle}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <ProductMark account={account} type={account.type} size={44} />
            <div className="min-w-0">
              <div className="truncate text-[17px] font-semibold tracking-[-0.02em]">
                {account.name}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {subtitle}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-5">
          {debts ? (
            <CreditDebtsHeadline
              debts={debts}
              generalDebt={generalDebt}
              usdToCop={usdToCop}
              payments={payments}
            />
          ) : (
            <div>
              <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground">
                {heading}
              </div>
              <div
                className={cn(
                  "mt-1 text-[2rem] leading-none font-semibold tabular-nums md:text-[2.5rem]",
                  ((account.type === "credit" && balance > 0) ||
                    (account.type !== "credit" && balance < 0)) &&
                    "text-destructive"
                )}
              >
                {formatAccountBalance(account.type, balance, account.currency)}
              </div>
              {hasDeferred && payment && (
                <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                  Pago del mes{" "}
                  <span className="font-medium text-foreground">
                    {formatMoney(payment.monthlyPayment, account.currency)}
                  </span>
                  <span className="text-muted-foreground/80">
                    {" "}
                    · {formatMoney(payment.singlePayment, account.currency)} a 1
                    cuota +{" "}
                    {formatMoney(payment.installmentsTotal, account.currency)}{" "}
                    en cuotas
                  </span>
                </div>
              )}
              {synced && (
                <SyncedSplit
                  cop={synced.lastSyncBreakdown!.cop}
                  usd={synced.lastSyncBreakdown!.usd}
                  usdToCop={syncRate}
                />
              )}
              {isInvestmentUsd && copValue && (
                <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                  {copValue} COP
                </div>
              )}
              {account.type === "fixed_income" && account.maturityDate && (
                <div className="mt-1.5 text-xs text-muted-foreground">
                  Vence el {account.maturityDate}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-2xl bg-muted/50 px-4 py-3">
                <div className="text-[11px] font-medium tracking-[-0.005em] text-muted-foreground">
                  {m.label}
                </div>
                <div
                  className={cn(
                    "mt-1 truncate text-[17px] font-semibold tabular-nums",
                    m.tone === "up" && "text-positive",
                    m.tone === "down" && "text-destructive"
                  )}
                >
                  {m.value}
                </div>
                {m.progress !== undefined && (
                  <Progress className="mt-2 h-1.5" value={m.progress} />
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => openQuickAdd({ accountId: account.id })}
            >
              <Plus className="size-4" /> Registrar movimiento
            </Button>
            {account.type === "debit" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTransferOpen(true)}
              >
                Pasar a renta fija
              </Button>
            )}
            {account.type === "credit" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPayOpen(true)}
              >
                Pagar tarjeta
              </Button>
            )}
            {(account.type === "fixed_income" ||
              account.type === "investment") && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDepositMode("ingreso")
                    setDepositOpen(true)
                  }}
                >
                  Depositar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDepositMode("retiro")
                    setDepositOpen(true)
                  }}
                >
                  Retirar
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      {account.type === "investment" && account.syncSource && (
        <SyncStatus account={account} />
      )}

      {account.type === "investment" && (
        <InvestmentHoldings account={account} />
      )}

      {account.type === "investment" && (
        <InvestmentBalanceChart account={account} />
      )}

      {payments.map(({ currency, summary }) =>
        summary.active.length > 0 ? (
          <InstallmentPurchases
            key={currency}
            summary={summary}
            currency={currency}
          />
        ) : null
      )}

      <AccountActivity accountId={account.id} />

      {account.type === "credit" && (
        <PayCreditCardDialog
          open={payOpen}
          onOpenChange={setPayOpen}
          creditAccount={account}
          debts={debts!}
        />
      )}

      {(account.type === "fixed_income" || account.type === "investment") && (
        <FixedIncomeDepositDialog
          key={`${depositOpen ? "open" : "closed"}-${depositMode}`}
          open={depositOpen}
          onOpenChange={setDepositOpen}
          account={account}
          currentBalance={balance}
          initialMode={depositMode}
        />
      )}

      <AdjustBalanceDialog
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        account={account}
        currentBalance={balance}
        creditDebts={debts ?? undefined}
      />

      {account.type === "debit" && (
        <TransferToFixedIncomeDialog
          open={transferOpen}
          onOpenChange={setTransferOpen}
          sourceAccount={account}
          sourceBalance={balance}
        />
      )}
    </div>
  )
}

/** Lo que hay en pesos y lo que hay en dólares, cada uno en su moneda. */
function SyncedSplit({
  cop,
  usd,
  usdToCop,
}: {
  cop: number
  usd: number
  usdToCop: number | null
}) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-4">
      <div className="min-w-0">
        <div className="text-[12px] font-medium text-muted-foreground">
          En pesos
        </div>
        <div className="mt-1 truncate text-lg font-semibold tabular-nums md:text-xl">
          {formatMoneyLabeled(cop, "COP")}
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-[12px] font-medium text-muted-foreground">
          En dólares
        </div>
        <div className="mt-1 truncate text-lg font-semibold tabular-nums md:text-xl">
          {formatMoneyLabeled(usd, "USD")}
        </div>
        {usdToCop ? (
          <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            ≈ {formatMoneyLabeled(usd * usdToCop, "COP")} COP
          </div>
        ) : null}
      </div>
    </div>
  )
}

type PaymentByCurrency = {
  currency: Currency
  summary: ReturnType<typeof creditPaymentSummary>
}

/** Deuda en pesos y deuda en dólares de una tarjeta, más su suma (deuda
 *  general) en pesos con la TRM. */
function CreditDebtsHeadline({
  debts,
  generalDebt,
  usdToCop,
  payments,
}: {
  debts: CreditDebts
  generalDebt: number
  usdToCop: number | null
  payments: PaymentByCurrency[]
}) {
  const signed = (amount: number, currency: Currency) =>
    formatDebt(amount, currency)
  const usdInCop = usdToCop ? debts.USD * usdToCop : null

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4">
        {(["COP", "USD"] as const).map((currency) => {
          const amount = debts[currency]
          const payment = payments.find((p) => p.currency === currency)?.summary
          const deferred = !!payment && payment.active.length > 0
          return (
            <div key={currency} className="min-w-0">
              <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground">
                {currency === "COP" ? "Deuda en pesos" : "Deuda en dólares"}
              </div>
              <div
                className={cn(
                  "mt-1 truncate text-[1.6rem] leading-none font-semibold tabular-nums md:text-[2.25rem]",
                  amount > 0 && "text-destructive"
                )}
              >
                {signed(amount, currency)}
              </div>
              {currency === "USD" && (
                <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                  {usdInCop != null
                    ? `≈ ${formatDebt(usdInCop, "COP")} COP`
                    : "TRM no disponible"}
                </div>
              )}
              {deferred && payment && (
                <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                  Pago del mes{" "}
                  <span className="font-medium text-foreground">
                    {formatMoneyLabeled(payment.monthlyPayment, currency)}
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-2xl bg-muted/50 px-4 py-3">
        <div className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground">
          Deuda general
          {usdToCop && debts.USD !== 0 && (
            <span className="ml-1 font-normal text-muted-foreground/80">
              · TRM {formatMoney(usdToCop, "COP")}
            </span>
          )}
        </div>
        <div
          className={cn(
            "text-lg font-semibold tabular-nums",
            generalDebt > 0 && "text-destructive"
          )}
        >
          {formatDebt(generalDebt, "COP")}
        </div>
      </div>
    </div>
  )
}
