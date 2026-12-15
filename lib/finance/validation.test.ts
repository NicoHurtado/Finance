import { describe, expect, it } from "vitest"
import { parseAccountPatch, parseNewAccount } from "./account-validation"
import { bogotaDay } from "./bogota"
import { newSubscriptionSchema, subscriptionPatchSchema } from "./subscriptions"
import { parseTransaction } from "./transaction-validation"

const debit = {
  type: "debit",
  institution: "Bancolombia",
  name: "Ahorros",
  currency: "COP",
  initialBalance: 1000,
}

describe("account validation", () => {
  it("accepts a new account and drops fields outside the model", () => {
    const parsed = parseNewAccount({
      ...debit,
      id: "a1",
      userId: "someone-else",
      lastSyncHoldings: { cash: { cop: 1, usd: 0 }, positions: [] },
      syncToken: "x",
    })
    expect(parsed).toEqual({ ...debit, id: "a1" })
  })

  it("requires the fields of each account type", () => {
    expect(() => parseNewAccount({ ...debit, type: "credit" })).toThrow()
    expect(() => parseNewAccount({ ...debit, name: "  " })).toThrow()
    expect(() => parseNewAccount({ ...debit, currency: "EUR" })).toThrow()
  })

  it("turns null into an unset and keeps only fields of the account type", () => {
    const patch = parseAccountPatch("fixed_income", {
      name: "CDT",
      isGoal: null,
      goalTarget: null,
      creditLimit: 5,
      type: "credit",
      lastSyncAt: "2026-01-01",
    })
    expect(patch).toEqual({
      $set: { name: "CDT" },
      unset: ["isGoal", "goalTarget"],
    })
  })

  it("never unsets a required field", () => {
    expect(() => parseAccountPatch("debit", { name: null })).toThrow()
  })
})

describe("subscription validation", () => {
  const sub = {
    accountId: "a1",
    name: "Netflix",
    amount: 30000,
    currency: "COP",
    category: "Facturas",
    billingDay: 31,
  }

  it("defaults to active and rejects impossible billing days", () => {
    expect(newSubscriptionSchema.parse(sub).active).toBe(true)
    expect(() =>
      newSubscriptionSchema.parse({ ...sub, billingDay: 32 })
    ).toThrow()
  })

  it("never lets the client set lastChargedMonth", () => {
    expect(
      subscriptionPatchSchema.parse({
        lastChargedMonth: "2026-12",
        active: false,
      })
    ).toEqual({ active: false })
  })
})

describe("dates", () => {
  it("stores movement dates as ISO UTC", () => {
    const tx = parseTransaction({
      id: "t",
      accountId: "a",
      kind: "expense",
      amount: 1,
      category: "Otro",
      occurredAt: "2026-01-01T10:00:00-05:00",
    })
    expect(tx.occurredAt).toBe("2026-01-01T15:00:00.000Z")
  })

  it("counts the day in Colombia, not in UTC", () => {
    // 8 p. m. del 15 de diciembre en Bogotá = 01:00 UTC del 16.
    const day = bogotaDay(new Date("2026-12-16T01:00:00.000Z"))
    expect(day.date).toBe("2026-12-15")
    expect(day.monthKey).toBe("2026-12")
    expect(day.startIso).toBe("2026-12-15T05:00:00.000Z")
    expect(day.endIso).toBe("2026-12-16T05:00:00.000Z")
  })
})
