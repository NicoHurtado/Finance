import { cn } from "@/lib/utils"

/**
 * Shared page header: quiet eyebrow + title, optional subtitle,
 * and a right-aligned actions slot. Used across all top-level pages so the
 * visual hierarchy stays consistent.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
  className,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-4",
        className
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow && <span className="coffee-label">{eyebrow}</span>}
        <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.03em] md:text-[26px]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {children && (
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  )
}

/** Compact section heading with optional actions. */
export function SectionHeading({
  children,
  right,
  className,
}: {
  children: React.ReactNode
  right?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn("flex items-center justify-between gap-3 pb-1", className)}
    >
      <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
        {children}
      </h2>
      {right}
    </div>
  )
}
