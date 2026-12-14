import { describe, expect, it } from "vitest";
import { combineBalance, isSyncTx, syncDescription } from "./sync";
import type { Transaction } from "@/lib/types";

const tx = (description: string, kind: Transaction["kind"] = "adjustment") =>
  ({ id: "1", accountId: "a", kind, amount: 1, occurredAt: "2026-12-14T00:00:00.000Z", category: "Otro", description }) as Transaction;

describe("isSyncTx", () => {
  it("hides Trii syncs and the legacy IBKR ones", () => {
    expect(isSyncTx(tx(syncDescription("trii")))).toBe(true);
    expect(isSyncTx(tx("Sincronización IBKR"))).toBe(true);
  });
  it("keeps manual adjustments and other movements", () => {
    expect(isSyncTx(tx("Ajuste manual"))).toBe(false);
    expect(isSyncTx(tx(syncDescription("trii"), "income"))).toBe(false);
  });
});

describe("combineBalance", () => {
  it("adds dollars to a peso account at the TRM", () => {
    expect(combineBalance("COP", 1_000_000, 100, 4000)).toBe(1_400_000);
  });
  it("needs no rate when everything is already in the account currency", () => {
    expect(combineBalance("COP", 2_500_000, 0, null)).toBe(2_500_000);
    expect(combineBalance("USD", 0, 250.5, null)).toBe(250.5);
  });
  it("converts pesos into a dollar account", () => {
    expect(combineBalance("USD", 400_000, 50, 4000)).toBe(150);
  });
  it("refuses to mix currencies without a rate", () => {
    expect(combineBalance("COP", 1, 100, null)).toBeNull();
  });
});
