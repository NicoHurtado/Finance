"use client"
import { useEffect } from "react"
import dynamic from "next/dynamic"
import { DeferUntilVisible } from "@/components/defer-until-visible"
import { useAccountsStore } from "@/lib/store/accounts"

function ChartSkeleton() {
  return (
    <section className="surface space-y-3 rounded-2xl p-4">
      <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      <div className="h-7 w-40 animate-pulse rounded bg-muted" />
      <div className="h-56 w-full animate-pulse rounded bg-muted/60" />
    </section>
  )
}

// recharts is heavy (~hundreds of KB). Loading the chart with ssr:false keeps it
// out of the home route's initial JS bundle — the rest of the dashboard hydrates
// and paints first, then the chart streams in. A skeleton holds its layout so
// nothing shifts when it arrives.
const loadChart = () => import("./net-worth-chart")
const NetWorthChart = dynamic(() => loadChart().then((m) => m.NetWorthChart), {
  ssr: false,
  loading: ChartSkeleton,
})

// Rendering it is the most expensive part of Home (it recomputes the net worth
// for every point and draws two SVG charts): it is only mounted when it gets
// close to the screen, so opening Home is not held back by it.
export function NetWorthChartLazy() {
  // Until the accounts arrive Home is nearly empty and the chart would look
  // "visible" even though it ends up far below the fold.
  const ready = useAccountsStore((s) => s.loaded)
  // Load and initialize recharts while the browser is idle, so neither
  // scrolling down to the chart nor opening Análisis pays for it later.
  useEffect(() => {
    if (typeof window.requestIdleCallback !== "function") return
    const id = window.requestIdleCallback(() => void loadChart(), {
      timeout: 5000,
    })
    return () => window.cancelIdleCallback(id)
  }, [])
  return (
    <DeferUntilVisible placeholder={<ChartSkeleton />} ready={ready}>
      <NetWorthChart />
    </DeferUntilVisible>
  )
}
