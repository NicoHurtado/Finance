import { describe, expect, it } from "vitest"
import type { Account, Transaction } from "@/lib/types"
import { netWorth, netWorthBreakdown } from "./net-worth"

const acc = (id: string, type: Account["type"], initialBalance: number) =>
  ({
    id,
    type,
    name: id,
    institution: "x",
    currency: "COP",
    initialBalance,
    createdAt: "2026-01-01",
  }) as Account

const spend = (accountId: string, amount: number): Transaction => ({
  id: `${accountId}-${amount}`,
  accountId,
  kind: "expense",
  amount,
  category: "otros",
  occurredAt: "2026-02-01T12:00:00.000Z",
})

describe("netWorthBreakdown", () => {
  const now = new Date("2026-03-01")
  const accounts = [
    acc("deb", "debit", 100_000),
    acc("rojo", "debit", 0),
    acc("trii", "investment", 900_000),
    acc("cred", "credit", 0),
    acc("vacia", "debit", 0),
  ]
  const txs = [spend("cred", 250_000), spend("rojo", 20_000)]

  it("splits assets by kind and treats cards and overdrafts as debt", () => {
    const b = netWorthBreakdown(accounts, txs, now)
    expect(b.groups.map((g) => [g.kind, g.total])).toEqual([
      ["investment", 900_000],
      ["cash", 100_000],
    ])
    expect(b.debts.map((d) => [d.id, d.value])).toEqual([
      ["cred", 250_000],
      ["rojo", 20_000],
    ])
  })

  it("adds up to the net worth", () => {
    expect(netWorthBreakdown(accounts, txs, now).total).toBe(
      netWorth(accounts, txs, now)
    )
  })
})
