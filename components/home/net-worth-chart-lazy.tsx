"use client"
import dynamic from "next/dynamic"

// recharts is heavy (~hundreds of KB). Loading the chart with ssr:false keeps it
// out of the home route's initial JS bundle — the rest of the dashboard hydrates
// and paints first, then the chart streams in. A skeleton holds its layout so
// nothing shifts when it arrives.
const NetWorthChart = dynamic(
  () => import("./net-worth-chart").then((m) => m.NetWorthChart),
  {
    ssr: false,
    loading: () => (
      <section className="surface space-y-3 rounded-2xl p-4">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-7 w-40 animate-pulse rounded bg-muted" />
        <div className="h-56 w-full animate-pulse rounded bg-muted/60" />
      </section>
    ),
  }
)

export function NetWorthChartLazy() {
  return <NetWorthChart />
}
