import { describe, expect, it } from "vitest"
import { byNewest, txTime } from "./time"

describe("txTime", () => {
  it("reads occurredAt as milliseconds", () => {
    const tx = { occurredAt: "2026-12-15T20:54:00.000Z" }
    expect(txTime(tx)).toBe(Date.parse(tx.occurredAt))
    expect(txTime(tx)).toBe(Date.parse(tx.occurredAt))
  })

  it("follows a changed movement, which is always a new object", () => {
    const before = { occurredAt: "2026-01-01T00:00:00.000Z" }
    const after = { ...before, occurredAt: "2026-02-01T00:00:00.000Z" }
    expect(txTime(before)).toBeLessThan(txTime(after))
  })

  it("sorts newest first", () => {
    const list = [
      { occurredAt: "2026-01-02T00:00:00.000Z" },
      { occurredAt: "2026-03-01T00:00:00.000Z" },
      { occurredAt: "2025-12-31T00:00:00.000Z" },
    ]
    expect(list.sort(byNewest).map((t) => t.occurredAt.slice(0, 7))).toEqual([
      "2026-03",
      "2026-01",
      "2025-12",
    ])
  })
})
