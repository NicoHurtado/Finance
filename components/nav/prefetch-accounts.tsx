"use client"
import { useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types"
import { useAccountsStore } from "@/lib/store/accounts"

/**
 * Deja precargada la página de cada cuenta, para que abrir cualquiera sea
 * instantáneo. Los <Link> solo precargan lo que está en pantalla: en el
 * celular, una cuenta que se toca justo después de desplazarse aún no estaba
 * precargada y la navegación esperaba al servidor. Son pocas y su respuesta es
 * diminuta (las páginas se pintan con los datos que ya hay en el cliente).
 *
 * Se hace cuando el navegador está libre, y otra vez al volver a la app (la
 * precarga caduca a los 5 minutos, ver staleTimes en next.config.ts).
 */
export function PrefetchAccounts() {
  const router = useRouter()
  const accounts = useAccountsStore((s) => s.activeAccounts)
  const ids = useMemo(() => accounts.map((a) => a.id).join(","), [accounts])

  useEffect(() => {
    if (!ids) return
    // "full": la página entera, como <Link prefetch>. Sin esto router.prefetch
    // de una ruta dinámica no trae la página.
    const prefetchAll = () => {
      for (const id of ids.split(","))
        router.prefetch(`/cuentas/${id}`, { kind: "full" as PrefetchKind })
    }
    // Safari no tiene requestIdleCallback.
    const hasIdle = typeof window.requestIdleCallback === "function"
    const idle = hasIdle
      ? window.requestIdleCallback(prefetchAll, { timeout: 4000 })
      : setTimeout(prefetchAll, 1500)
    const onVisible = () => {
      if (document.visibilityState === "visible") prefetchAll()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      if (hasIdle) window.cancelIdleCallback(idle as number)
      else clearTimeout(idle)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [ids, router])

  return null
}
