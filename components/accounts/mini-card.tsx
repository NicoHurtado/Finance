"use client"
import { getColorDef, type AccountColor } from "@/lib/finance/colors"
import { resolveCardArt } from "@/lib/finance/card-art"
import { CardBrandLogo } from "./card-brand"
import { CardFace } from "./card-face"
import { savingsIcon } from "./savings-face"
import { institutionFor } from "@/lib/finance/institutions"
import type { Account, CardNetwork } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Small account identifier. Debit and credit accounts show a thumbnail of the
 * real card art — same design as the big card, cropped to the tile — so a card
 * is recognisable straight from the list. Fixed income and investments keep the
 * dark tile with the accent monogram.
 */
export function MiniCard({
  account,
  className,
}: {
  account: Account
  className?: string
}) {
  const accent = getColorDef(account.color as AccountColor | undefined).base

  if (account.type === "debit" || account.type === "credit") {
    const network = account.network as CardNetwork | undefined
    const art = resolveCardArt(account)
    return (
      <div
        className={cn(
          "relative flex h-9 w-12 shrink-0 items-end justify-end overflow-hidden rounded-md p-1",
          art?.imageUrl ? "" : "border",
          art ? "" : "bg-muted",
          className
        )}
        style={
          art
            ? { borderColor: art.border }
            : { borderLeft: `2px solid ${accent}` }
        }
      >
        {art ? (
          <CardFace art={art} detail="mini" />
        ) : (
          <div
            className="absolute top-1.5 left-1.5 h-1.5 w-2 rounded-[1px]"
            style={{ background: accent }}
          />
        )}
        {!art?.imageUrl && (
          <span
            style={{ color: art ? art.brandColor : accent }}
            className="relative inline-flex"
          >
            <CardBrandLogo network={network} className="h-2.5 w-auto" />
          </span>
        )}
      </div>
    )
  }

  // Renta fija / inversión con logo de entidad (Trii, Bancolombia…): el logo,
  // aunque la cuenta tenga una etiqueta corta guardada.
  const known =
    account.type === "fixed_income" || account.type === "investment"
      ? institutionFor(account)
      : null
  if (known) {
    return (
      <div
        className={cn(
          "flex h-9 w-12 shrink-0 items-center justify-center rounded-md border bg-muted",
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={known.logo}
          alt={known.label}
          className="size-6 rounded-[5px]"
        />
      </div>
    )
  }

  // Renta fija / inversión sin logo: el mismo ícono del producto que en la ficha grande.
  if (
    !account.miniLabel &&
    (account.type === "fixed_income" || account.type === "investment")
  ) {
    return (
      <div
        className={cn(
          "flex h-9 w-12 shrink-0 items-center justify-center rounded-md border bg-muted",
          className
        )}
        style={{ borderLeft: `2px solid ${accent}`, color: accent }}
      >
        {savingsIcon(account.type, "size-5")}
      </div>
    )
  }

  // Etiqueta propia (miniLabel) o cualquier otro producto: monograma.
  const fallback =
    account.type === "fixed_income"
      ? "RF"
      : account.type === "investment"
        ? "IN"
        : "·"
  const label = (account.miniLabel ?? fallback).slice(0, 5).toUpperCase()
  return (
    <div
      className={cn(
        "flex h-9 w-12 shrink-0 items-center justify-center rounded-md border bg-muted px-0.5 font-mono font-semibold tracking-wider",
        label.length <= 2
          ? "text-[10px]"
          : label.length <= 3
            ? "text-[9px]"
            : "text-[8px]",
        className
      )}
      style={{ borderLeft: `2px solid ${accent}`, color: accent }}
    >
      {label}
    </div>
  )
}
