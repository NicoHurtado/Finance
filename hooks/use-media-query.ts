"use client"
import { useMemo, useSyncExternalStore } from "react"

function subscribeTo(query: string) {
  return (cb: () => void) => {
    const m = window.matchMedia(query)
    m.addEventListener("change", cb)
    return () => m.removeEventListener("change", cb)
  }
}

export function useMediaQuery(query: string): boolean {
  // Una sola suscripción por query, no una nueva en cada render.
  const subscribe = useMemo(() => subscribeTo(query), [query])
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

const DESKTOP_QUERY = "(min-width: 768px)"
const subscribeDesktop = subscribeTo(DESKTOP_QUERY)
const getDesktop = () => window.matchMedia(DESKTOP_QUERY).matches
const getUnknown = () => null

/**
 * Si la pantalla es de escritorio (el breakpoint `md` de Tailwind). Devuelve
 * null en el servidor y durante la hidratación, cuando aún no se sabe.
 *
 * Sirve para montar solo la versión de una página que se ve: con las dos
 * montadas (una escondida con CSS) cada cálculo y cada gráfica se hacían dos
 * veces. Mientras es null se pintan ambas y el CSS (`md:hidden` /
 * `hidden md:block`) decide cuál se ve, así el HTML del servidor ya sale bien.
 */
export function useIsDesktop(): boolean | null {
  return useSyncExternalStore(subscribeDesktop, getDesktop, getUnknown)
}
