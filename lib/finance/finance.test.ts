import { describe, expect, it } from "vitest"
import type {
  Account,
  CreditAccount,
  FixedIncomeAccount,
  Transaction,
} from "../types"
import {
  accountBalance,
  creditDebts,
  creditTotalDebt,
  utilizationPct,
} from "./credit"
import { fixedIncomeBalance } from "./fixed-income"
import { formatAccountBalance, formatDebt, formatSignedMoney } from "./format"
import { netWorth, portfolioTotals, toBaseCurrency } from "./net-worth"
import { isValidTransferPair, transferDirectionFor } from "./transactions"

const at = "2026-01-10T12:00:00.000Z"

function account(overrides: Partial<Account> = {}): Account {
  return {
    id: "account-1",
    type: "debit",
    institution: "Bank",
    name: "Account",
    currency: "COP",
    initialBalance: 1_000,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  } as Account
}

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: crypto.randomUUID(),
    accountId: "account-1",
    kind: "expense",
    amount: 100,
    category: "Otro",
    occurredAt: at,
    ...overrides,
  }
}

describe("account balances", () => {
  it("adds income and subtracts expenses from debit accounts", () => {
    const result = accountBalance(account(), [
      tx({ kind: "income", amount: 250 }),
      tx({ kind: "expense", amount: 100 }),
    ])
    expect(result).toBe(1_150)
  })

  it("never turns a legacy negative expense into income", () => {
    expect(
      accountBalance(account(), [tx({ kind: "expense", amount: -100 })])
    ).toBe(900)
  })

  it("subtracts an expense when a debit account is already overdrawn", () => {
    const overdrawn = account({ initialBalance: -480_000 })
    const balance = accountBalance(overdrawn, [
      tx({ kind: "expense", amount: 50_000 }),
    ])

    expect(balance).toBe(-530_000)
    expect(
      formatAccountBalance(overdrawn.type, balance, overdrawn.currency)
    ).toBe("-$530,000")
  })

  it("treats credit-card expenses as debt and payments as debt reduction", () => {
    const credit = account({
      type: "credit",
      initialBalance: 0,
      creditLimit: 2_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    })
    const transactions = [
      tx({ kind: "expense", amount: 300 }),
      tx({ kind: "income", amount: 50 }),
    ]
    expect(accountBalance(credit, transactions)).toBe(250)
    expect(netWorth([credit], transactions)).toBe(-250)
  })

  it("applies absolute adjustments chronologically and keeps later movements", () => {
    const investment = account({ type: "investment", initialBalance: 500 })
    const transactions = [
      tx({
        kind: "income",
        amount: 50,
        occurredAt: "2026-01-04T00:00:00.000Z",
      }),
      tx({
        kind: "adjustment",
        amount: 1_200,
        occurredAt: "2026-01-02T00:00:00.000Z",
      }),
      tx({
        kind: "expense",
        amount: 100,
        occurredAt: "2026-01-03T00:00:00.000Z",
      }),
      tx({
        kind: "income",
        amount: 900,
        occurredAt: "2026-01-01T12:00:00.000Z",
      }),
    ]
    expect(accountBalance(investment, transactions)).toBe(1_150)
  })

  it("excludes accounts and movements that did not exist at the requested date", () => {
    const createdLater = account({ createdAt: "2026-02-01T00:00:00.000Z" })
    expect(
      accountBalance(createdLater, [], new Date("2026-01-01T00:00:00.000Z"))
    ).toBe(0)
    expect(
      accountBalance(
        account(),
        [
          tx({
            kind: "income",
            amount: 500,
            occurredAt: "2026-03-01T00:00:00.000Z",
          }),
        ],
        new Date("2026-02-01T00:00:00.000Z")
      )
    ).toBe(1_000)
  })
})

describe("every income and expense reaches the balances", () => {
  const now = new Date("2026-12-18T16:07:00.000Z")
  const debit = account({ id: "debit", initialBalance: 1_000_000 })
  const credit = account({
    id: "credit",
    type: "credit",
    initialBalance: 0,
    creditLimit: 10_000_000,
    last4: "5364",
    expDate: "01/30",
    network: "mastercard",
  }) as CreditAccount
  const investment = account({
    id: "trii",
    type: "investment",
    initialBalance: 0,
  })
  const accounts = [debit, credit, investment]

  it.each([
    [
      "income on a debit account",
      tx({ accountId: "debit", kind: "income", amount: 2_421_580 }),
      "debit",
      3_421_580,
      2_421_580,
    ],
    [
      "expense on a debit account",
      tx({ accountId: "debit", kind: "expense", amount: 50_000 }),
      "debit",
      950_000,
      -50_000,
    ],
    [
      "expense on a credit card",
      tx({ accountId: "credit", kind: "expense", amount: 80_000 }),
      "credit",
      80_000,
      -80_000,
    ],
    [
      "income (refund) on a credit card",
      tx({ accountId: "credit", kind: "income", amount: 30_000 }),
      "credit",
      -30_000,
      30_000,
    ],
    [
      "income on an investment",
      tx({ accountId: "trii", kind: "income", amount: 200_000 }),
      "trii",
      200_000,
      200_000,
    ],
  ] as const)("%s", (_, movement, accountId, balance, netChange) => {
    const target = accounts.find((a) => a.id === accountId)!
    const movementNow = { ...movement, occurredAt: now.toISOString() }
    const before = portfolioTotals(accounts, [], now, 4_000).netWorth
    expect(accountBalance(target, [movementNow], now)).toBe(balance)
    expect(
      portfolioTotals(accounts, [movementNow], now, 4_000).netWorth - before
    ).toBe(netChange)
  })

  it("counts a movement made after the latest balance adjustment", () => {
    const txs = [
      tx({
        accountId: "debit",
        kind: "adjustment",
        amount: 500_000,
        occurredAt: "2026-12-18T14:00:00.000Z",
      }),
      tx({
        accountId: "debit",
        kind: "income",
        amount: 2_421_580,
        occurredAt: now.toISOString(),
      }),
    ]
    expect(accountBalance(debit, txs, now)).toBe(2_921_580)
  })

  it("leaves a movement dated in the future out until its time comes", () => {
    const noon = tx({
      accountId: "debit",
      kind: "income",
      amount: 2_421_580,
      occurredAt: "2026-12-18T17:00:00.000Z",
    })
    expect(accountBalance(debit, [noon], now)).toBe(1_000_000)
    expect(
      accountBalance(debit, [noon], new Date("2026-12-18T17:00:01.000Z"))
    ).toBe(3_421_580)
  })
})

describe("money presentation", () => {
  it("preserves negative signs for asset accounts and presents credit debt as negative", () => {
    expect(formatSignedMoney(-480_000, "COP")).toBe("-$480,000")
    expect(formatAccountBalance("debit", -480_000, "COP")).toBe("-$480,000")
    expect(formatAccountBalance("credit", 530_000, "COP")).toBe("-$530,000")
  })
})

describe("transfers", () => {
  it("keeps net worth unchanged for debit-to-credit payments", () => {
    const debit = account({ id: "debit", initialBalance: 1_000 })
    const credit = account({
      id: "credit",
      type: "credit",
      initialBalance: 200,
      creditLimit: 2_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    })
    const pair = "pair-1"
    const transactions = [
      tx({
        accountId: debit.id,
        kind: "transfer",
        direction: transferDirectionFor(debit.type, "source"),
        transferPairId: pair,
      }),
      tx({
        accountId: credit.id,
        kind: "transfer",
        direction: transferDirectionFor(credit.type, "destination"),
        transferPairId: pair,
      }),
    ]
    expect(accountBalance(debit, transactions)).toBe(900)
    expect(accountBalance(credit, transactions)).toBe(100)
    expect(netWorth([debit, credit], transactions)).toBe(800)
  })

  it("keeps net worth unchanged for a credit-card cash advance", () => {
    const credit = account({
      id: "credit",
      type: "credit",
      initialBalance: 200,
      creditLimit: 2_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    })
    const debit = account({ id: "debit", initialBalance: 1_000 })
    const transactions = [
      tx({
        accountId: credit.id,
        kind: "transfer",
        direction: transferDirectionFor(credit.type, "source"),
        transferPairId: "pair-2",
      }),
      tx({
        accountId: debit.id,
        kind: "transfer",
        direction: transferDirectionFor(debit.type, "destination"),
        transferPairId: "pair-2",
      }),
    ]
    expect(accountBalance(credit, transactions)).toBe(300)
    expect(accountBalance(debit, transactions)).toBe(1_100)
    expect(netWorth([credit, debit], transactions)).toBe(800)
  })

  it("validates matched directions and rejects cross-currency pairs", () => {
    const debit = account({ id: "debit" })
    const credit = account({
      id: "credit",
      type: "credit",
      creditLimit: 2_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    })
    const pair: [Transaction, Transaction] = [
      tx({
        accountId: debit.id,
        kind: "transfer",
        direction: "out",
        transferPairId: "pair-3",
      }),
      tx({
        accountId: credit.id,
        kind: "transfer",
        direction: "out",
        transferPairId: "pair-3",
      }),
    ]
    expect(isValidTransferPair(pair, [debit, credit])).toBe(true)
    expect(
      isValidTransferPair(pair, [debit, { ...credit, currency: "USD" }])
    ).toBe(false)
    expect(
      isValidTransferPair(
        [{ ...pair[0], direction: "in" }, pair[1]],
        [debit, credit]
      )
    ).toBe(false)
  })

  it("pays the USD debt of a card from a COP account at its own amount", () => {
    const debit = account({ id: "debit" })
    const credit = account({
      id: "credit",
      type: "credit",
      creditLimit: 2_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    })
    const pair: [Transaction, Transaction] = [
      tx({
        accountId: debit.id,
        kind: "transfer",
        direction: "out",
        amount: 400_000,
        transferPairId: "pair-usd",
      }),
      tx({
        accountId: credit.id,
        kind: "transfer",
        direction: "out",
        amount: 100,
        currency: "USD",
        transferPairId: "pair-usd",
      }),
    ]
    expect(isValidTransferPair(pair, [debit, credit])).toBe(true)
    // Una cuenta débito no lleva movimientos en otra moneda.
    expect(
      isValidTransferPair(
        [{ ...pair[0], currency: "USD" }, pair[1]],
        [debit, credit]
      )
    ).toBe(false)
  })

  it("keeps COP and USD card debts apart and sums them with the TRM", () => {
    const credit = account({
      id: "credit",
      type: "credit",
      initialBalance: 0,
      creditLimit: 10_000_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    }) as CreditAccount
    const txs = [
      tx({ accountId: credit.id, kind: "expense", amount: 500_000 }),
      tx({
        accountId: credit.id,
        kind: "expense",
        amount: 50,
        currency: "USD",
      }),
      tx({ accountId: credit.id, kind: "income", amount: 20, currency: "USD" }),
    ]
    const now = new Date("2026-02-01T00:00:00.000Z")
    const debts = creditDebts(credit, txs, now)
    expect(debts).toEqual({ COP: 500_000, USD: 30 })
    expect(creditTotalDebt(debts, 4_000)).toBe(620_000)
    const totals = portfolioTotals([credit], txs, now, 4_000)
    expect(totals.debt).toBe(620_000)
    expect(totals.debtUsd).toBe(30)
    expect(totals.netWorth).toBe(-620_000)
    expect(utilizationPct(credit, txs, 4_000)).toBeCloseTo(6.2)
  })
})

describe("settled USD card debt", () => {
  it("shows 0, not -US$0.00, when purchases and payments cancel out", () => {
    const credit = account({
      id: "credit",
      type: "credit",
      initialBalance: 0,
      creditLimit: 10_000_000,
      last4: "1234",
      expDate: "01/30",
      network: "visa",
    }) as CreditAccount
    const txs = [
      tx({
        accountId: credit.id,
        kind: "expense",
        amount: 0.1,
        currency: "USD",
      }),
      tx({
        accountId: credit.id,
        kind: "expense",
        amount: 0.2,
        currency: "USD",
      }),
      tx({
        accountId: credit.id,
        kind: "income",
        amount: 0.3,
        currency: "USD",
      }),
    ]
    const debts = creditDebts(credit, txs, new Date("2026-02-01T00:00:00.000Z"))
    expect(debts.USD).toBe(0)
    expect(formatDebt(debts.USD, "USD")).toBe("US$0.00")
    expect(formatDebt(1e-10, "USD")).toBe("US$0.00")
    expect(formatDebt(20, "USD")).toBe("-US$20.00")
  })
})

describe("interest and currency arithmetic", () => {
  it("compounds fixed-income contributions and withdrawals independently", () => {
    const fixed = account({
      type: "fixed_income",
      initialBalance: 1_000,
      annualRate: 10,
      startDate: "2025-01-01T00:00:00.000Z",
    }) as FixedIncomeAccount
    const transactions = [
      tx({
        kind: "income",
        amount: 100,
        occurredAt: "2025-01-01T00:00:00.000Z",
      }),
      tx({
        kind: "expense",
        amount: 50,
        occurredAt: "2025-01-01T00:00:00.000Z",
      }),
      tx({
        kind: "income",
        amount: 999,
        occurredAt: "2027-01-01T00:00:00.000Z",
      }),
    ]
    expect(
      fixedIncomeBalance(
        fixed,
        transactions,
        new Date("2026-01-01T00:00:00.000Z")
      )
    ).toBeCloseTo(1_155, 8)
  })

  it("multiplies USD balances by the exchange rate", () => {
    expect(toBaseCurrency(10, "USD", 4_000)).toBe(40_000)
    expect(toBaseCurrency(10, "COP", 4_000)).toBe(10)
  })
})
