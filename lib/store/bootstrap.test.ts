import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { applyServerData, restoreSnapshot } from "./bootstrap"
import { clearSnapshot, writeSnapshot, type SnapshotData } from "./snapshot"
import { syncState } from "./sync"
import { useAccountsStore } from "./accounts"
import { useTransactionsStore } from "./transactions"
import { useSettingsStore } from "./settings"
import { useCategoriesStore } from "./categories"
import { useSubscriptionsStore } from "./subscriptions"
import { useExchangeRateStore } from "./exchange-rate"
import type { Account, Transaction } from "../types"

const account = (id: string): Account => ({
  id,
  type: "debit",
  name: id,
  institution: "Banco",
  currency: "COP",
  initialBalance: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
})
const movement = (id: string): Transaction => ({
  id,
  accountId: "a1",
  kind: "expense",
  amount: 10,
  category: "Otro",
  occurredAt: "2026-12-01T00:00:00.000Z",
})
const data = (accounts: string[], txs: string[]): SnapshotData => ({
  accounts: accounts.map(account),
  transactions: txs.map(movement),
  settings: { userName: "Ana", defaultCurrency: "COP" },
  categories: [{ name: "Otro", color: "#888" }],
  subscriptions: [],
})

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, String(v)),
  }
}

const ids = () => ({
  accounts: useAccountsStore.getState().accounts.map((a) => a.id),
  txs: useTransactionsStore.getState().transactions.map((t) => t.id),
})

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage())
  // Every API call answers "unavailable": these tests check what the
  // stores show, not the network.
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("{}", { status: 503 }))
  )
  const reset = { loaded: false, isHydrating: false }
  useAccountsStore.setState(reset)
  useTransactionsStore.setState(reset)
  useSettingsStore.setState(reset)
  useCategoriesStore.setState(reset)
  useSubscriptionsStore.setState(reset)
  useAccountsStore.setState({ accounts: [], activeAccounts: [] })
  useTransactionsStore.setState({ transactions: [], txsByAccountId: new Map() })
  useExchangeRateStore.setState({ loaded: true })
  syncState.fromSnapshot = false
  syncState.mutatedSinceSnapshot = false
})
afterEach(() => {
  clearSnapshot()
  vi.unstubAllGlobals()
})

describe("startup data", () => {
  it("shows the local copy at once and replaces it with the server's", () => {
    writeSnapshot("u1", data(["a1"], ["t1"]))
    restoreSnapshot("u1")
    expect(ids()).toEqual({ accounts: ["a1"], txs: ["t1"] })
    expect(syncState.fromSnapshot).toBe(true)

    applyServerData(data(["a1", "a2"], ["t1", "t2"]))
    expect(ids()).toEqual({ accounts: ["a1", "a2"], txs: ["t1", "t2"] })
    expect(syncState.fromSnapshot).toBe(false)
  })

  it("never shows another user's copy", () => {
    writeSnapshot("u1", data(["a1"], ["t1"]))
    restoreSnapshot("u2")
    expect(ids()).toEqual({ accounts: [], txs: [] })
    expect(syncState.fromSnapshot).toBe(false)
  })

  it("does not restore over data that is already loaded", () => {
    applyServerData(data(["a2"], ["t2"]))
    writeSnapshot("u1", data(["a1"], ["t1"]))
    restoreSnapshot("u1")
    expect(ids()).toEqual({ accounts: ["a2"], txs: ["t2"] })
  })

  it("keeps a movement added over the local copy and asks the API again", async () => {
    writeSnapshot("u1", data(["a1"], ["t1"]))
    restoreSnapshot("u1")
    let saved!: () => void
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "POST")
        return new Promise<Response>((resolve) => {
          saved = () => resolve(new Response("{}", { status: 201 }))
        })
      if (url === "/api/transactions")
        return Promise.resolve(
          Response.json([movement("new-from-api"), movement("t1")])
        )
      return Promise.resolve(new Response("{}", { status: 503 }))
    })
    vi.stubGlobal("fetch", fetchMock)

    const added = await useTransactionsStore.getState().add(movement("x"))
    // The server read its data before the new movement was saved: using it
    // would make the movement disappear.
    applyServerData(data(["a1"], ["t1"]))
    expect(ids().txs).toContain(added!.id)
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => url === "/api/transactions" && !init?.method
      )
    ).toBe(false)

    // Once it is saved, everything is fetched again from the API.
    saved()
    await vi.waitFor(() => expect(ids().txs).toEqual(["new-from-api", "t1"]))
    expect(syncState.fromSnapshot).toBe(false)
  })

  it("falls back to the API when the server could not read the data", () => {
    writeSnapshot("u1", data(["a1"], ["t1"]))
    restoreSnapshot("u1")
    applyServerData(null)
    // The local copy stays on screen while the API answers.
    expect(ids()).toEqual({ accounts: ["a1"], txs: ["t1"] })
    expect(syncState.fromSnapshot).toBe(false)
    expect(fetch).toHaveBeenCalledWith("/api/transactions", {
      cache: "no-store",
    })
  })
})
