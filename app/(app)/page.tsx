import { Greeting } from "@/components/home/greeting"
import { NetWorthPanel } from "@/components/home/net-worth-panel"
import { HomeRows } from "@/components/home/home-rows"
import { NetWorthChartLazy } from "@/components/home/net-worth-chart-lazy"
import { ExpensesBreakdown } from "@/components/home/expenses-breakdown"
import { AccountsSlider } from "@/components/accounts/accounts-slider"
import { AccountsStrip } from "@/components/accounts/accounts-strip"
import { RecentActivity } from "@/components/home/recent-activity"
import { AddTransactionButton } from "@/components/nav/add-transaction-button"
import { ThemeToggle } from "@/components/nav/theme-toggle"
import { LogoutButton } from "@/components/nav/logout-button"
import { HomeAccountsPicker } from "@/components/accounts/home-accounts-picker"
import { ResponsiveSwitch } from "@/components/nav/responsive-switch"

export default function HomePage() {
  return <ResponsiveSwitch mobile={<MobileHome />} desktop={<DesktopHome />} />
}

function MobileHome() {
  return (
    <div className="space-y-5 p-4 md:hidden">
      <div className="flex items-start justify-between gap-4">
        <Greeting />
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <LogoutButton />
        </div>
      </div>
      <NetWorthPanel />
      <HomeRows />
      <div className="flex items-center justify-between gap-2">
        <h2 className="coffee-label">Mis tarjetas</h2>
        <HomeAccountsPicker group="cards" />
      </div>
      <AccountsSlider />
      <NetWorthChartLazy />
      <RecentActivity card />
      <ExpensesBreakdown />
    </div>
  )
}

function DesktopHome() {
  return (
    <div className="hidden space-y-6 p-6 md:block lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Greeting />
        <AddTransactionButton />
      </div>

      <NetWorthPanel />

      <HomeRows />

      <AccountsStrip actions={<HomeAccountsPicker group="cards" />} />

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 flex flex-col gap-6 xl:col-span-8">
          <NetWorthChartLazy />
          <ExpensesBreakdown />
        </div>
        <div className="col-span-12 xl:col-span-4">
          <div className="surface h-full p-4">
            <RecentActivity limit={7} />
          </div>
        </div>
      </div>
    </div>
  )
}
