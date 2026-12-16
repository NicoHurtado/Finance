"use client"
import { clearSnapshot } from "@/lib/store/snapshot"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useMemo } from "react"
import {
  BarChart3,
  LayoutGrid,
  ListOrdered,
  LogOut,
  Wallet,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useSettingsStore } from "@/lib/store/settings"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { investmentProducts } from "@/lib/finance/net-worth"
import { InstitutionLogo } from "@/components/accounts/institution-logo"
import { useIsDesktop } from "@/hooks/use-media-query"

const ITEMS = [
  { href: "/", label: "Inicio", icon: LayoutGrid },
  { href: "/historial", label: "Movimientos", icon: ListOrdered },
  { href: "/cuentas", label: "Cuentas", icon: Wallet },
  { href: "/analisis", label: "Análisis", icon: BarChart3 },
]

/** Monto corto para el menú: $4,89M, $820K. */
function compactCop(n: number): string {
  const abs = Math.abs(n)
  const sign = n < 0 ? "-" : ""
  if (abs >= 1e6)
    return `${sign}$${(abs / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 2 })}M`
  if (abs >= 1e3)
    return `${sign}$${Math.round(abs / 1e3).toLocaleString("es-CO")}K`
  return `${sign}$${Math.round(abs).toLocaleString("es-CO")}`
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2.5 pt-4 pb-1.5 text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
      {children}
    </div>
  )
}

export function Sidebar() {
  // En el celular está escondida: no se monta (ni calcula saldos) para nada.
  if (useIsDesktop() === false) return null
  return <SidebarContent />
}

function SidebarContent() {
  const pathname = usePathname()
  const userName = useSettingsStore((s) => s.userName)
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const txs = useTransactionsStore((s) => s.transactions)
  const usdToCop = useExchangeRateStore((s) => s.usdToCop)
  const investments = useMemo(
    () => investmentProducts(accounts, txs, new Date(), usdToCop),
    [accounts, txs, usdToCop]
  )

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" })
    // La copia local de los datos no se queda en el dispositivo.
    clearSnapshot()
    // Full-page load so the next user can't inherit this user's in-memory stores.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login")
  }

  const linkClass = (active: boolean) =>
    cn(
      "flex h-8 items-center gap-2.5 rounded-[5px] px-2.5 text-[13px] transition-colors",
      active
        ? "bg-sidebar-accent font-medium text-foreground"
        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
    )

  return (
    <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r bg-sidebar px-2.5 py-3.5 md:flex">
      <Link
        prefetch
        href="/"
        className="flex h-7 items-center gap-2.5 px-1.5 pb-2"
      >
        <span className="min-w-0 truncate text-[15px] font-semibold tracking-[-0.02em]">
          {userName.trim() || "Mis finanzas"}
        </span>
        <span className="ml-auto rounded-[3px] border px-1.5 py-px font-mono text-[10px] text-muted-foreground">
          COP
        </span>
      </Link>

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <SectionLabel>General</SectionLabel>
        <div className="flex flex-col gap-0.5">
          {ITEMS.map((it) => {
            const Icon = it.icon
            const active =
              it.href === "/" ? pathname === "/" : pathname.startsWith(it.href)
            return (
              <Link
                key={it.href}
                href={it.href}
                prefetch
                className={linkClass(active)}
              >
                <Icon className="size-4" strokeWidth={1.8} />
                {it.label}
              </Link>
            )
          })}
        </div>

        {investments.length > 0 && (
          <>
            <SectionLabel>Inversiones</SectionLabel>
            <div className="flex flex-col gap-0.5">
              {investments.map(({ account, valueCop }) => {
                const href = `/cuentas/${account.id}`
                return (
                  <Link
                    prefetch
                    key={account.id}
                    href={href}
                    className={linkClass(pathname === href)}
                  >
                    <InstitutionLogo account={account} size={16} />
                    <span className="min-w-0 flex-1 truncate">
                      {account.name}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {compactCop(valueCop)}
                    </span>
                  </Link>
                )
              })}
            </div>
          </>
        )}
      </nav>

      <div className="mt-2 flex items-center gap-2.5 rounded-[6px] border p-2">
        <span className="flex size-7 items-center justify-center rounded-[5px] bg-secondary text-[12px] font-semibold">
          {(userName || "·").charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium">{userName}</div>
          <div className="text-[11px] text-muted-foreground">
            Cuenta personal
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Salir"
          title="Salir"
          className="flex size-7 items-center justify-center rounded-[4px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <LogOut className="size-3.5" />
        </button>
      </div>
    </aside>
  )
}
