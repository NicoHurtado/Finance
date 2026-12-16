"use client"
import { useAccountsStore } from "./accounts"
import { useTransactionsStore } from "./transactions"
import { useSettingsStore } from "./settings"
import { useCategoriesStore } from "./categories"
import { useSubscriptionsStore } from "./subscriptions"
import { useExchangeRateStore } from "./exchange-rate"
import { syncState, whenWritesIdle } from "./sync"
import { readSnapshot, writeSnapshot, type SnapshotData } from "./snapshot"

/**
 * Cómo se llenan los stores al abrir la app:
 *
 * 1. restoreSnapshot: lo último que se vio en este dispositivo (instantáneo).
 * 2. applyServerData: los datos frescos que el servidor manda en el mismo
 *    HTML (en streaming), que reemplazan a la copia local.
 * 3. hydrateAll: lo que falte se pide a la API (y se reintenta).
 */

/** Lo común a los stores de datos del usuario. */
interface DataStore {
  getState: () => { loaded: boolean }
  setState: (partial: { loaded: boolean }) => void
  subscribe: (listener: () => void) => () => void
}

const DATA_STORES: DataStore[] = [
  useAccountsStore,
  useTransactionsStore,
  useSettingsStore,
  useCategoriesStore,
  useSubscriptionsStore,
]

function seedAll(data: SnapshotData) {
  useAccountsStore.getState().seed(data.accounts)
  useTransactionsStore.getState().seed(data.transactions)
  useSettingsStore.getState().seed(data.settings)
  useCategoriesStore.getState().seed(data.categories)
  useSubscriptionsStore.getState().seed(data.subscriptions)
}

export function restoreSnapshot(uid: string): void {
  // Ya hay datos (p. ej. llegaron del servidor antes): nada que restaurar.
  if (DATA_STORES.some((store) => store.getState().loaded)) return
  const data = readSnapshot(uid)
  if (!data) return
  seedAll(data)
  syncState.fromSnapshot = true
  syncState.mutatedSinceSnapshot = false
}

/** Pide todo de nuevo a la API, sin borrar lo que se ve mientras llega. */
function refetchAll() {
  syncState.fromSnapshot = false
  syncState.mutatedSinceSnapshot = false
  for (const store of DATA_STORES) store.setState({ loaded: false })
  hydrateAll()
}

/** Datos del servidor (o null si no los pudo leer). */
export function applyServerData(data: SnapshotData | null): void {
  if (syncState.fromSnapshot) {
    if (!data) {
      refetchAll()
      return
    }
    if (syncState.mutatedSinceSnapshot) {
      // El servidor leyó antes de los cambios hechos sobre la copia local:
      // se espera a que se guarden y se vuelve a pedir todo.
      void whenWritesIdle().then(refetchAll)
      return
    }
    // Reemplaza la copia local (seed() no pisa un store ya cargado).
    for (const store of DATA_STORES) store.setState({ loaded: false })
    syncState.fromSnapshot = false
  }
  if (data) seedAll(data)
  hydrateAll()
}

/** Carga desde la API lo que aún no esté cargado. Barato si ya lo está. */
export function hydrateAll(): void {
  void useAccountsStore.getState().hydrate()
  void useTransactionsStore.getState().hydrate()
  void useSettingsStore.getState().hydrate()
  void useCategoriesStore.getState().hydrate()
  void useExchangeRateStore.getState().hydrate()
  void useSubscriptionsStore.getState().hydrate()
}

/** Todo cargado con datos frescos (no solo la copia local). */
export function allFresh(): boolean {
  return (
    !syncState.fromSnapshot &&
    DATA_STORES.every((store) => store.getState().loaded) &&
    useExchangeRateStore.getState().loaded
  )
}

function currentData(): SnapshotData {
  const settings = useSettingsStore.getState()
  return {
    accounts: useAccountsStore.getState().accounts,
    transactions: useTransactionsStore.getState().transactions,
    settings: {
      userName: settings.userName,
      defaultCurrency: settings.defaultCurrency,
      lastUsedAccountId: settings.lastUsedAccountId,
      homeWidgets: settings.homeWidgets,
    },
    categories: useCategoriesStore.getState().categories,
    subscriptions: useSubscriptionsStore.getState().subscriptions,
  }
}

/**
 * Guarda la copia local cada vez que cambian los datos (ya frescos), sin
 * estorbar: espera a que pase un rato sin cambios y a que el navegador esté
 * libre. Devuelve la función para dejar de guardar.
 */
export function persistSnapshot(uid: string): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    if (syncState.fromSnapshot) return
    if (!DATA_STORES.every((store) => store.getState().loaded)) return
    writeSnapshot(uid, currentData())
  }
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === "function")
        window.requestIdleCallback(save, { timeout: 5000 })
      else save()
    }, 1500)
  }
  const unsubscribers = DATA_STORES.map((store) => store.subscribe(schedule))
  schedule()
  return () => {
    clearTimeout(timer)
    unsubscribers.forEach((unsubscribe) => unsubscribe())
  }
}
