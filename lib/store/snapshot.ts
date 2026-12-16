"use client"
import type { Account, Subscription, Transaction } from "@/lib/types"
import type { CategoryDoc } from "./categories"
import type { Currency } from "@/lib/types"

/**
 * Copia local (localStorage) de los datos del usuario, para que al abrir la
 * app se pinte todo al instante con lo último que se vio, mientras llegan los
 * datos frescos del servidor (que la reemplazan en cuanto llegan).
 *
 * Va marcada con el id del usuario: nunca se muestra a otra sesión, y se borra
 * al cerrar sesión.
 */

const KEY = "coffee_snapshot"
const VERSION = 1
/** Una copia más vieja que esto ya no ayuda: mejor esperar al servidor. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
/** localStorage tiene ~5 MB por origen: no se intenta guardar más que esto. */
const MAX_CHARS = 3_500_000

export interface SnapshotData {
  accounts: Account[]
  transactions: Transaction[]
  settings: {
    userName: string
    defaultCurrency: Currency
    lastUsedAccountId?: string
    homeWidgets?: string[]
  }
  categories: CategoryDoc[]
  subscriptions: Subscription[]
}

interface Stored {
  v: number
  uid: string
  savedAt: number
  data: SnapshotData
}

export function readSnapshot(uid: string): SnapshotData | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as Stored
    if (stored.v !== VERSION || stored.uid !== uid) return null
    if (Date.now() - stored.savedAt > MAX_AGE_MS) return null
    const d = stored.data
    if (
      !Array.isArray(d?.accounts) ||
      !Array.isArray(d.transactions) ||
      !Array.isArray(d.categories) ||
      !Array.isArray(d.subscriptions) ||
      typeof d.settings !== "object"
    )
      return null
    return d
  } catch {
    return null
  }
}

export function writeSnapshot(uid: string, data: SnapshotData): void {
  try {
    const raw = JSON.stringify({
      v: VERSION,
      uid,
      savedAt: Date.now(),
      data,
    } satisfies Stored)
    if (raw.length > MAX_CHARS) {
      localStorage.removeItem(KEY)
      return
    }
    localStorage.setItem(KEY, raw)
  } catch {
    // Sin espacio o almacenamiento bloqueado: la app funciona igual, solo
    // que el próximo arranque espera al servidor.
    clearSnapshot()
  }
}

export function clearSnapshot(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
