import { describe, expect, it } from "vitest"
import {
  combineBalance,
  holdingsTotals,
  isSyncTx,
  splitHoldings,
  syncDescription,
} from "./sync"
import type { Transaction } from "@/lib/types"

const tx = (description: string, kind: Transaction["kind"] = "adjustment") =>
  ({
    id: "1",
    accountId: "a",
    kind,
    amount: 1,
    occurredAt: "2026-12-14T00:00:00.000Z",
    category: "Otro",
    description,
  }) as Transaction

describe("isSyncTx", () => {
  it("hides Trii syncs and the legacy IBKR ones", () => {
    expect(isSyncTx(tx(syncDescription("trii")))).toBe(true)
    expect(isSyncTx(tx("Sincronización IBKR"))).toBe(true)
  })
  it("keeps manual adjustments and other movements", () => {
    expect(isSyncTx(tx("Ajuste manual"))).toBe(false)
    expect(isSyncTx(tx(syncDescription("trii"), "income"))).toBe(false)
  })
})

describe("combineBalance", () => {
  it("adds dollars to a peso account at the TRM", () => {
    expect(combineBalance("COP", 1_000_000, 100, 4000)).toBe(1_400_000)
  })
  it("needs no rate when everything is already in the account currency", () => {
    expect(combineBalance("COP", 2_500_000, 0, null)).toBe(2_500_000)
    expect(combineBalance("USD", 0, 250.5, null)).toBe(250.5)
  })
  it("converts pesos into a dollar account", () => {
    expect(combineBalance("USD", 400_000, 50, 4000)).toBe(150)
  })
  it("refuses to mix currencies without a rate", () => {
    expect(combineBalance("COP", 1, 100, null)).toBeNull()
  })
})

describe("holdings", () => {
  const h = {
    cash: { cop: 4390.5, usd: 0.67 },
    positions: [
      {
        symbol: "ICOLCAP",
        market: "co" as const,
        currency: "COP" as const,
        quantity: 33,
        price: 23030.5,
        marketValue: 760006.5,
        costBasis: 764470,
        unrealizedPnl: -4463.5,
      },
      {
        symbol: "SMH",
        market: "us" as const,
        currency: "USD" as const,
        marketValue: 93.29,
        costBasis: 93.04,
      },
      {
        symbol: "VT",
        market: "us" as const,
        currency: "USD" as const,
        marketValue: 973.15,
        costBasis: 975.44,
        unrealizedPnl: -2.29,
      },
    ],
  }
  it("adds cash and positions per currency without mixing them", () => {
    expect(holdingsTotals(h)).toEqual({ cop: 764397, usd: 1067.11 })
  })
  it("splits by currency, biggest position first, with P&L", () => {
    const s = splitHoldings(h)
    expect(s.COP.total).toBeCloseTo(764397)
    expect(s.COP.pnl).toBeCloseTo(-4463.5)
    expect(s.USD.positions.map((p) => p.symbol)).toEqual(["VT", "SMH"])
    expect(s.USD.invested).toBeCloseTo(1066.44)
    expect(s.USD.pnl).toBeCloseTo(-2.29 + 0.25)
  })
})
