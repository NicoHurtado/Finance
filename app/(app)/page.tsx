import { Greeting } from "@/components/home/greeting";
import { NetWorth } from "@/components/home/net-worth";
import { NetWorthChartLazy } from "@/components/home/net-worth-chart-lazy";
import { ExpensesBreakdown } from "@/components/home/expenses-breakdown";
import { AccountsSlider } from "@/components/accounts/accounts-slider";
import { ProductList } from "@/components/accounts/product-row";
import { AccountsGrid } from "@/components/accounts/accounts-grid";
import { RecentActivity } from "@/components/home/recent-activity";
import { AddTransactionButton } from "@/components/nav/add-transaction-button";
import { HomeKpis, HomeWidgetsGrid } from "@/components/home/home-kpis";
import { ThemeToggle } from "@/components/nav/theme-toggle";
import { LogoutButton } from "@/components/nav/logout-button";
import { HomeAccountsPicker } from "@/components/accounts/home-accounts-picker";

export default function HomePage() {
  return (
    <>
      {/* MOBILE LAYOUT */}
      <div className="md:hidden p-4 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <Greeting />
          <div className="flex items-center gap-1 shrink-0">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
        <NetWorth details={false} />
        <HomeWidgetsGrid />
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Mis cuentas</h2>
          <HomeAccountsPicker />
        </div>
        <AccountsSlider />
        <ProductList homeOnly />
        <NetWorthChartLazy />
        <ExpensesBreakdown />
        <RecentActivity card />
      </div>

      {/* DESKTOP DASHBOARD */}
      <div className="hidden md:block p-6 lg:p-8 space-y-6">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <Greeting />
          <AddTransactionButton />
        </div>

        <HomeKpis />

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 xl:col-span-8 flex flex-col gap-6">
            <NetWorthChartLazy />
            <ExpensesBreakdown />
          </div>
          <div className="col-span-12 xl:col-span-4">
            <div className="surface rounded-2xl p-5 h-full">
              <RecentActivity limit={7} />
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between pb-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">
              Mis cuentas
            </h2>
            <HomeAccountsPicker />
          </div>
          <AccountsGrid homeOnly />
        </section>
      </div>
    </>
  );
}
