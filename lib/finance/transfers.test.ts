import { describe, expect, it } from "vitest"
import { collapseTransferPairs } from "./transfers"
import type { Transaction } from "@/lib/types"

const tx = (id: string, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  accountId: "a",
  kind: "expense",
  amount: 1,
  category: "Otro",
  occurredAt: "2026-12-01T00:00:00.000Z",
  ...extra,
})
const leg = (id: string, pair: string, direction: "in" | "out") =>
  tx(id, { kind: "transfer", transferPairId: pair, direction })

describe("collapseTransferPairs", () => {
  it("keeps one row per transfer (the outgoing leg) in the original order", () => {
    const list = [tx("1"), leg("2", "p", "in"), leg("3", "p", "out"), tx("4")]
    expect(collapseTransferPairs(list).map((t) => t.id)).toEqual([
      "1",
      "3",
      "4",
    ])
  })

  it("rescues the incoming leg when the outgoing one is not in the list, in place", () => {
    const list = [tx("1"), leg("2", "p", "in"), tx("3")]
    expect(collapseTransferPairs(list).map((t) => t.id)).toEqual([
      "1",
      "2",
      "3",
    ])
  })

  it("stays fast with thousands of movements", () => {
    const list: Transaction[] = []
    for (let i = 0; i < 20_000; i++)
      list.push(i % 2 ? leg(`${i}`, `p${i}`, "in") : tx(`${i}`))
    const start = performance.now()
    expect(collapseTransferPairs(list)).toHaveLength(20_000)
    expect(performance.now() - start).toBeLessThan(500)
  })
})
