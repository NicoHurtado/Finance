"use client"
import { usePathname } from "next/navigation"
import {
  Home,
  ListOrdered,
  Wallet,
  Target,
  BarChart3,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react"
import { ThemeToggle } from "./theme-toggle"
import { TrmChip } from "./trm-chip"
import { useSettingsStore } from "@/lib/store/settings"

const SECTIONS: { prefix: string; label: string; icon: LucideIcon }[] = [
  { prefix: "/historial", label: "Movimientos", icon: ListOrdered },
  { prefix: "/cuentas/suscripciones", label: "Suscripciones", icon: Wallet },
  { prefix: "/cuentas", label: "Cuentas", icon: Wallet },
  { prefix: "/metas", label: "Metas", icon: Target },
  { prefix: "/analisis", label: "Análisis", icon: BarChart3 },
  { prefix: "/", label: "Inicio", icon: Home },
]

function resolveSection(pathname: string) {
  return (
    SECTIONS.find((s) =>
      s.prefix === "/" ? pathname === "/" : pathname.startsWith(s.prefix)
    ) ?? { label: "Inicio", icon: LayoutGrid }
  )
}

/**
 * Thin sticky strip above every desktop page: a breadcrumb-style page title
 * (derived from the route) on the left, quick actions on the right. Gives
 * every page a consistent anchor point instead of each PageHeader floating
 * at the top of its own scroll container.
 */
export function TopBar() {
  const pathname = usePathname()
  const section = resolveSection(pathname)
  const Icon = section.icon
  const userName = useSettingsStore((s) => s.userName)

  return (
    <div className="sticky top-0 z-30 hidden h-12 items-center justify-between gap-4 border-b bg-background/95 px-6 backdrop-blur-md md:flex lg:px-8">
      <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Icon className="size-3.5" />
        {userName.trim() && (
          <>
            <span className="max-w-[16ch] truncate">{userName.trim()}</span>
            <span aria-hidden="true">›</span>
          </>
        )}
        <span className="font-medium text-foreground">{section.label}</span>
      </div>
      <div className="flex items-center gap-2">
        <TrmChip />
        <ThemeToggle className="size-8 rounded-[5px] border bg-card" />
      </div>
    </div>
  )
}
