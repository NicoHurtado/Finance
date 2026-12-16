"use client"
import type { ReactNode } from "react"
import { useIsDesktop } from "@/hooks/use-media-query"

/**
 * Monta solo la versión (móvil o escritorio) que se ve. Antes de saber el
 * tamaño de la pantalla (servidor e hidratación) monta las dos y cada una se
 * esconde con su propio CSS (`md:hidden` / `hidden md:block`).
 */
export function ResponsiveSwitch({
  mobile,
  desktop,
}: {
  mobile: ReactNode
  desktop: ReactNode
}) {
  const isDesktop = useIsDesktop()
  return (
    <>
      {isDesktop !== true && mobile}
      {isDesktop !== false && desktop}
    </>
  )
}
