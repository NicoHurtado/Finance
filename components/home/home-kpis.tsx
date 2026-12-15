"use client"
import { Wallet } from "lucide-react"
import { formatMoney, formatPct } from "@/lib/finance/format"
import { InstitutionLogo } from "@/components/accounts/institution-logo"
import { KpiCard } from "./kpi-card"
import { HomeWidgetsEditor } from "./home-widgets-editor"
import { useHomeSummary, type SummaryWidget } from "./use-home-summary"

function WidgetCard({
  w,
  className,
}: {
  w: SummaryWidget
  className?: string
}) {
  return (
    <KpiCard
      className={className}
      label={w.label}
      value={w.value}
      delta={w.detail}
      icon={w.icon}
      valueTone={w.valueTone}
      href={w.href}
      breakdown={w.breakdown}
      leading={
        w.account ? (
          <InstitutionLogo account={w.account} size={18} />
        ) : undefined
      }
    />
  )
}

/** Resumen del inicio en computador: patrimonio total y las casillas elegidas. */
export function HomeKpis() {
  const { netWorth, pct, widgets } = useHomeSummary()
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="coffee-label">Resumen</h2>
        <HomeWidgetsEditor />
      </div>
      <div className="coffee-kpis coffee-kpi-strip grid grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <KpiCard
          label="Patrimonio total"
          value={`${netWorth < 0 ? "-" : ""}${formatMoney(netWorth, "COP")}`}
          delta={`${formatPct(pct)} este mes`}
          icon={Wallet}
          tone={pct >= 0 ? "up" : "down"}
          valueTone={netWorth < 0 ? "down" : "neutral"}
        />
        {widgets.map((w) => (
          <WidgetCard key={w.id} w={w} />
        ))}
      </div>
    </section>
  )
}

/** Resumen del inicio en celular: las casillas elegidas, dos por fila, debajo
 *  de la tarjeta negra del patrimonio total. */
export function HomeWidgetsGrid() {
  const { widgets } = useHomeSummary()
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="coffee-label">Resumen</h2>
        <HomeWidgetsEditor />
      </div>
      <div className="coffee-kpis grid grid-cols-2 gap-2">
        {widgets.map((w, i) => {
          // La deuda (con su desglose) va a lo ancho; y si la última casilla
          // queda sola en su fila, también, para no dejar un hueco.
          const before = widgets
            .slice(0, i)
            .reduce((n, x) => n + (x.id === "debt" ? 2 : 1), 0)
          const wide =
            w.id === "debt" || (i === widgets.length - 1 && before % 2 === 0)
          return (
            <WidgetCard
              key={w.id}
              w={w}
              className={wide ? "col-span-2" : undefined}
            />
          )
        })}
      </div>
    </section>
  )
}
