"use client"
import { useEffect } from "react"
import { toast } from "sonner"
import { useAccountsStore } from "@/lib/store/accounts"
import { useTransactionsStore } from "@/lib/store/transactions"
import { useExchangeRateStore } from "@/lib/store/exchange-rate"
import { allFresh, hydrateAll } from "@/lib/store/bootstrap"

export function DataHydrator() {
  useEffect(() => {
    // La TRM no depende de la base: se pide (o se lee de su caché) ya. Los
    // datos del usuario llegan con el HTML (StoreSeeder), que es quien llama a
    // la API si el servidor no los pudo leer.
    void useExchangeRateStore.getState().hydrate()

    // Self-heal: if a load failed (e.g. DB was unreachable), keep retrying every
    // 10s until every store is loaded with fresh data, then stop. Recovers
    // without a manual reload. Each hydrate() is a no-op once its store is loaded.
    const interval = setInterval(() => {
      if (allFresh()) {
        clearInterval(interval)
        return
      }
      hydrateAll()
    }, 10_000)

    return () => clearInterval(interval)
  }, [])

  // Movements and accounts can be created from another device (or by the
  // subscriptions cron) while the app is closed. Pull both whenever the PWA
  // comes back to the foreground, so a new card shows up on Home right away.
  useEffect(() => {
    let lastPull = Date.now()
    async function onVisible() {
      if (document.visibilityState !== "visible") return
      if (Date.now() - lastPull < 15_000) return
      lastPull = Date.now()
      const [, count] = await Promise.all([
        useAccountsStore.getState().pullNew(),
        useTransactionsStore.getState().pullNew(),
      ])
      if (count > 0) {
        toast.success(
          count === 1 ? "1 movimiento nuevo" : `${count} movimientos nuevos`
        )
      }
    }
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("focus", onVisible)
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("focus", onVisible)
    }
  }, [])

  return null
}
