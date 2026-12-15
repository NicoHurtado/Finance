"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, ListOrdered, Wallet, BarChart3, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUIStore } from "@/lib/store/ui"

const LEFT = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/historial", label: "Movim.", icon: ListOrdered },
]
const RIGHT = [
  { href: "/cuentas", label: "Cuentas", icon: Wallet },
  { href: "/analisis", label: "Análisis", icon: BarChart3 },
]

function NavLink({
  href,
  label,
  Icon,
  active,
}: {
  href: string
  label: string
  Icon: typeof Home
  active: boolean
}) {
  return (
    <Link
      href={href}
      prefetch
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium tracking-[-0.005em] transition-colors",
        active
          ? "text-foreground font-semibold"
          : "text-muted-foreground"
      )}
    >
      <Icon className="size-5" strokeWidth={active ? 2.1 : 1.75} />
      {label}
    </Link>
  )
}

export function BottomNav() {
  const pathname = usePathname()
  const openQuickAdd = useUIStore((s) => s.openQuickAdd)
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-sidebar/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="relative flex h-16 items-center px-1">
        {LEFT.map((it) => (
          <NavLink
            key={it.href}
            href={it.href}
            label={it.label}
            Icon={it.icon}
            active={
              it.href === "/" ? pathname === "/" : pathname.startsWith(it.href)
            }
          />
        ))}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            aria-label="Añadir transacción"
            onClick={() => openQuickAdd()}
            className="flex size-12 items-center justify-center rounded-[8px] bg-positive text-positive-foreground transition active:scale-95"
          >
            <Plus className="size-6" />
          </button>
        </div>
        {RIGHT.map((it) => (
          <NavLink
            key={it.href}
            href={it.href}
            label={it.label}
            Icon={it.icon}
            active={pathname.startsWith(it.href)}
          />
        ))}
      </div>
    </nav>
  )
}
