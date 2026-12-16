"use client"
import { create } from "zustand"
import { writeFetch } from "./sync"
import type { Currency } from "@/lib/types"

interface State {
  userName: string
  defaultCurrency: Currency
  lastUsedAccountId?: string
  /** Casillas del resumen del inicio (undefined = las de por defecto). */
  homeWidgets?: string[]
  loaded: boolean
  isHydrating: boolean
  seed: (data: {
    userName: string
    defaultCurrency: Currency
    lastUsedAccountId?: string
    homeWidgets?: string[]
  }) => void
  hydrate: () => Promise<void>
  setLastUsedAccount: (id: string) => Promise<void>
  /** Guarda las casillas del inicio; devuelve false si no se pudo guardar. */
  setHomeWidgets: (ids: string[]) => Promise<boolean>
}

export const useSettingsStore = create<State>()((set, get) => ({
  userName: "",
  defaultCurrency: "COP",
  lastUsedAccountId: undefined,
  loaded: false,
  isHydrating: false,
  seed: (data) => {
    // Server-prefetched data: skip if the client already loaded fresher state.
    if (get().loaded) return
    set({
      userName: data.userName || get().userName,
      defaultCurrency: data.defaultCurrency ?? get().defaultCurrency,
      lastUsedAccountId: data.lastUsedAccountId,
      homeWidgets: data.homeWidgets,
      loaded: true,
    })
  },
  hydrate: async () => {
    const { loaded, isHydrating } = get()
    if (loaded || isHydrating) return
    set({ isHydrating: true })
    try {
      const res = await fetch("/api/settings", { cache: "no-store" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      set({
        userName: data.userName || get().userName,
        defaultCurrency: data.defaultCurrency ?? get().defaultCurrency,
        lastUsedAccountId: data.lastUsedAccountId,
        homeWidgets: data.homeWidgets,
        loaded: true,
        isHydrating: false,
      })
    } catch {
      set({ isHydrating: false })
    }
  },
  setLastUsedAccount: async (lastUsedAccountId) => {
    const previous = get().lastUsedAccountId
    set({ lastUsedAccountId })
    void writeFetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lastUsedAccountId }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
      })
      .catch(() => {
        // Do not overwrite a newer account selection made while saving.
        if (get().lastUsedAccountId === lastUsedAccountId) {
          set({ lastUsedAccountId: previous })
        }
      })
  },
  setHomeWidgets: async (homeWidgets) => {
    const previous = get().homeWidgets
    set({ homeWidgets })
    try {
      const res = await writeFetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ homeWidgets }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return true
    } catch {
      // Solo se revierte si no hubo otro cambio mientras se guardaba.
      if (get().homeWidgets === homeWidgets) set({ homeWidgets: previous })
      return false
    }
  },
}))
