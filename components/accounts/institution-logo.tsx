import { institutionFor } from "@/lib/finance/institutions"
import { getColorDef, type AccountColor } from "@/lib/finance/colors"
import type { Account } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Logo de la entidad de una cuenta (Trii, Bancolombia, Nu…). Si la entidad no
 * tiene logo, un monograma con el color de la cuenta.
 */
export function InstitutionLogo({
  account,
  size = 28,
  className,
}: {
  account: Pick<Account, "institution" | "name" | "color">
  size?: number
  className?: string
}) {
  const inst = institutionFor(account)
  const radius = Math.max(4, Math.round(size * 0.2))
  if (inst) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={inst.logo}
        alt={inst.label}
        width={size}
        height={size}
        className={cn("shrink-0", className)}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    )
  }
  const accent = getColorDef(account.color as AccountColor | undefined).base
  const letter = (account.institution || account.name || "·")
    .trim()
    .charAt(0)
    .toUpperCase()
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center font-semibold",
        className
      )}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        fontSize: Math.round(size * 0.44),
        color: accent,
        background: `color-mix(in srgb, ${accent} 16%, transparent)`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 30%, transparent)`,
      }}
    >
      {letter}
    </span>
  )
}
