"use client"
import { useLayoutEffect } from "react"
import type { Account, Subscription, Transaction } from "@/lib/types"
import type { CategoryData, SettingsData } from "@/lib/db/queries"
import {
  applyServerData,
  persistSnapshot,
  restoreSnapshot,
} from "@/lib/store/bootstrap"

export interface InitialData {
  accounts: Account[]
  transactions: Transaction[]
  settings: SettingsData
  categories: CategoryData[]
  subscriptions: Subscription[]
}

/**
 * Pinta al instante lo último que se vio en este dispositivo (copia local) y
 * la mantiene al día. Va fuera de cualquier Suspense: corre en cuanto la app
 * hidrata, sin esperar a la base de datos.
 *
 * useLayoutEffect (no useEffect) para que el primer cuadro que se pinta tras
 * hidratar ya tenga los datos, sin un parpadeo de esqueletos.
 */
export function LocalSnapshot({ uid }: { uid: string }) {
  useLayoutEffect(() => {
    restoreSnapshot(uid)
    return persistSnapshot(uid)
  }, [uid])
  return null
}

/**
 * Llena los stores con los datos que el servidor mandó en el mismo HTML (en
 * streaming, dentro de un Suspense: llegan cuando la base responde, sin
 * frenar el resto de la página). `data` es null si el servidor no pudo leer;
 * entonces se piden a la API y se reintenta.
 *
 * Corre en el cliente (en un efecto) y no durante el render: los stores son
 * módulos compartidos entre peticiones en el servidor, y llenarlos al
 * renderizar no coincidiría con el HTML del servidor.
 */
export function StoreSeeder({ data }: { data: InitialData | null }) {
  useLayoutEffect(() => {
    applyServerData(data)
    // Solo con los datos del primer montaje; no es reactivo a propósito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
