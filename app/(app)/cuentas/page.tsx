"use client"
import { useMemo } from "react"
import Link from "next/link"
import { MessageSquareText, Plus, Repeat } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useSettingsStore } from "@/lib/store/settings"
import {
  accountBalanceInBase,
  groupTransactionsByAccount,
} from "@/lib/finance/net-worth"
import { creditDebts } from "@/lib/finance/credit"
import {
  formatAccountBalance,
  formatDebt,
  formatSignedMoney,
} from "@/lib/finance/format"
import { NetWorth } from "@/components/home/net-worth"
import { MiniCard } from "@/components/accounts/mini-card"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { PageHeader, SectionHeading } from "@/components/nav/page-header"
import type { Account, AccountType } from "@/lib/types"

const GROUPS: { type: AccountType; title: string }[] = [
  { type: "debit", title: "Débito" },
  { type: "credit", title: "Tarjetas de Crédito" },
  { type: "fixed_income", title: "Renta Fija" },
  { type: "investment", title: "Inversiones" },
]

export default function CuentasPage() {
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const currency = useSettingsStore((s) => s.defaultCurrency)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  // Saldo de cada cuenta en COP. En las tarjetas es la deuda general: la deuda
  // en pesos más la deuda en dólares convertida con la TRM.
  const { balances, usdDebts } = useMemo(() => {
    const grouped = groupTransactionsByAccount(txs)
    const balances = new Map<string, number>()
    const usdDebts = new Map<string, number>()
    for (const a of accounts) {
      const accountTxs = grouped.get(a.id) ?? []
      balances.set(a.id, accountBalanceInBase(a, accountTxs, usdToCop))
      if (a.type === "credit" && a.currency === "COP")
        usdDebts.set(a.id, creditDebts(a, accountTxs).USD)
    }
    return { balances, usdDebts }
  }, [accounts, txs, usdToCop])

  const totalAssets = accounts.reduce((s, a) => {
    if (a.type === "credit") return s
    return s + (balances.get(a.id) ?? 0)
  }, 0)
  const totalDebt = accounts.reduce((s, a) => {
    if (a.type !== "credit") return s
    return s + (balances.get(a.id) ?? 0)
  }, 0)

  const gross = totalAssets + Math.abs(totalDebt)
  const assetShare = gross > 0 ? (totalAssets / gross) * 100 : 100

  return (
    <div className="p-4 md:p-8">
      <div className="space-y-6">
        <PageHeader eyebrow="Portafolio" title="Cuentas">
          <Link prefetch href="/cuentas/mensajes">
            <Button variant="outline" size="sm" className="gap-1">
              <MessageSquareText className="size-4" /> Mensajes
            </Button>
          </Link>
          <Link prefetch href="/cuentas/suscripciones">
            <Button variant="outline" size="sm" className="gap-1">
              <Repeat className="size-4" /> Suscripciones
            </Button>
          </Link>
          <Link prefetch href="/cuentas/nueva">
            <Button size="sm" className="gap-1">
              <Plus className="size-4" /> Nueva cuenta
            </Button>
          </Link>
        </PageHeader>

        {/* Patrimonio y su composición: una sola tarjeta. Activos y deuda no
            son cifras sueltas flotando en el vacío: cada una ocupa media
            columna y muestra cuánto pesa en la balanza. */}
        <section className="coffee-ink-panel grid gap-6 p-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:p-6">
          <div className="flex flex-col justify-center">
            <div className="mb-1 text-[12px] font-medium tracking-[-0.005em] text-muted-foreground">
              Patrimonio neto
            </div>
            <NetWorth size="lg" bare />
          </div>
          <div className="flex flex-col gap-3">
            {[
              {
                label: "Activos",
                value: formatSignedMoney(totalAssets, currency),
                share: assetShare,
                tone: "text-positive",
                bar: "bg-positive",
              },
              {
                label: "Deuda general",
                value: formatSignedMoney(-totalDebt, currency),
                share: 100 - assetShare,
                tone: "text-destructive",
                bar: "bg-destructive",
              },
            ].map((r) => (
              <div
                key={r.label}
                className="flex flex-1 flex-col justify-center gap-2 rounded-2xl bg-muted/50 px-4 py-3.5"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[12px] font-medium tracking-[-0.005em] text-muted-foreground">
                    {r.label}
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {r.share.toFixed(0)}%
                  </span>
                </div>
                <div className={`text-lg font-semibold tabular-nums ${r.tone}`}>
                  {r.value}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                  <div
                    className={`h-full rounded-full ${r.bar}`}
                    style={{ width: `${r.share}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-7">
          {GROUPS.map((g) => {
            const list = accounts.filter((a) => a.type === g.type)
            if (list.length === 0) return null
            const subtotal = list.reduce(
              (s, a) => s + (balances.get(a.id) ?? 0),
              0
            )
            const isCredit = g.type === "credit"
            return (
              <section key={g.type} className="space-y-2.5">
                <SectionHeading
                  right={
                    <span
                      className={`text-sm font-semibold tabular-nums ${isCredit ? "text-destructive" : ""}`}
                    >
                      {formatSignedMoney(
                        isCredit ? -subtotal : subtotal,
                        currency
                      )}
                    </span>
                  }
                >
                  {g.title} · {list.length}
                </SectionHeading>
                <div className="surface divide-y overflow-hidden rounded-2xl">
                  {list.map((a: Account) => {
                    const bal = balances.get(a.id) ?? 0
                    const usdDebt = usdDebts.get(a.id) ?? 0
                    // Productos en dólares: el saldo va en pesos y el valor
                    // original en USD debajo. Las tarjetas en pesos con deuda
                    // en dólares muestran esa parte debajo.
                    const usdNote =
                      a.currency === "USD" && usdToCop
                        ? formatAccountBalance(a.type, bal / usdToCop, "USD")
                        : usdDebt !== 0
                          ? `incl. ${formatDebt(usdDebt, "USD")}`
                          : null
                    const meta =
                      a.type === "fixed_income"
                        ? `${a.institution} · ${a.annualRate}% anual`
                        : a.institution
                    return (
                      <Link
                        prefetch
                        key={a.id}
                        href={`/cuentas/${a.id}`}
                        className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-accent/50"
                      >
                        <MiniCard account={a} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold">
                            {a.name}
                          </div>
                          <div className="truncate text-[12px] tracking-[-0.005em] text-muted-foreground">
                            {meta}
                          </div>
                        </div>
                        <div
                          className={`shrink-0 text-right ${isCredit ? "text-destructive" : ""}`}
                        >
                          <div className="text-sm font-semibold tabular-nums">
                            {formatAccountBalance(
                              a.type,
                              bal,
                              a.currency === "USD" && !usdToCop ? "USD" : "COP"
                            )}
                          </div>
                          {usdNote && (
                            <div className="text-[11px] text-muted-foreground tabular-nums">
                              {usdNote}
                            </div>
                          )}
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>

        {accounts.length === 0 && (
          <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Aún no tienes cuentas. Crea la primera con{" "}
            <strong>+ Nueva cuenta</strong>.
          </div>
        )}
      </div>
    </div>
  )
}
