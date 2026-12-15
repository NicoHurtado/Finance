"use client"
import { Wallet } from "lucide-react"
import { formatMoney, formatPct } from "@/lib/finance/format"
import { KpiCard } from "./kpi-card"
import { HomeWidgetsEditor } from "./home-widgets-editor"
import { useHomeSummary, type SummaryWidget } from "./use-home-summary"

function WidgetCard({ w }: { w: SummaryWidget }) {
  return (
    <KpiCard
      label={w.label}
      value={w.value}
      delta={w.detail}
      icon={w.icon}
      valueTone={w.valueTone}
      href={w.href}
      breakdown={w.breakdown}
    />
  )
}

/** Resumen del inicio en computador: patrimonio total y las casillas elegidas. */
export function HomeKpis() {
  const { netWorth, pct, widgets } = useHomeSummary()
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold tracking-[-0.02em]">Resumen</h2>
        <HomeWidgetsEditor />
      </div>
      <div className="coffee-kpis grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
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
        <h2 className="text-[17px] font-semibold">Resumen</h2>
        <HomeWidgetsEditor />
      </div>
      <div className="coffee-kpis grid grid-cols-2 gap-3">
        {widgets.map((w) => (
          <WidgetCard key={w.id} w={w} />
        ))}
      </div>
    </section>
  )
}
