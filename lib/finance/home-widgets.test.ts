import { describe, expect, it } from "vitest"
import { isWidgetId, resolveWidgets } from "./home-widgets"
import type { Account } from "@/lib/types"

const acc = (id: string, type: Account["type"], active = true) =>
  ({
    id,
    type,
    active,
    name: id,
    institution: "x",
    currency: "COP",
    initialBalance: 0,
    createdAt: "",
  }) as Account

const accounts = [
  acc("deb", "debit"),
  acc("fid", "fixed_income"),
  acc("trii", "investment"),
  acc("old", "investment", false),
]

describe("resolveWidgets", () => {
  it("defaults to the user's investments, stock first, then the fixed boxes", () => {
    expect(resolveWidgets(undefined, accounts)).toEqual([
      "account:trii",
      "account:fid",
      "income",
      "expense",
      "debt",
    ])
  })
  it("defaults to only the fixed boxes for someone without investments", () => {
    expect(resolveWidgets(undefined, [acc("deb", "debit")])).toEqual([
      "income",
      "expense",
      "debt",
    ])
  })
  it("keeps the saved order, drops gone accounts and never loses a fixed box", () => {
    expect(
      resolveWidgets(
        [
          "account:deb",
          "debt",
          "account:old",
          "account:nope",
          "income",
          "debt",
        ],
        accounts
      )
    ).toEqual(["account:deb", "debt", "income", "expense"])
  })
})

describe("isWidgetId", () => {
  it("accepts known ids and rejects anything else", () => {
    expect(isWidgetId("income")).toBe(true)
    expect(isWidgetId("account:3f2a-b_1")).toBe(true)
    expect(isWidgetId("account:")).toBe(false)
    expect(isWidgetId("account:$where")).toBe(false)
    expect(isWidgetId(42)).toBe(false)
  })
})
