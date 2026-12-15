"use client";
import { useEffect, useState } from "react";
import { useAccountsStore } from "@/lib/store/accounts";
import { useTransactionsStore } from "@/lib/store/transactions";
import { useExchangeRateStore } from "@/lib/store/exchange-rate";
import CuentasPage from "@/app/(app)/cuentas/page";
import type { Account, Transaction } from "@/lib/types";

const accounts = [
  { id: "f", type: "fixed_income", institution: "Bancolombia", name: "Fiducuenta", miniLabel: "FIDU", currency: "COP", initialBalance: 1504682, createdAt: "2026-01-01T00:00:00Z", annualRate: 8, startDate: "2026-01-01" },
  { id: "t", type: "investment", institution: "Trii", name: "Trii", miniLabel: "TRII", currency: "COP", initialBalance: 4904737, createdAt: "2026-01-01T00:00:00Z" },
  { id: "x", type: "investment", institution: "Otro", name: "Otra", miniLabel: "OTRA", currency: "COP", initialBalance: 1000, createdAt: "2026-01-01T00:00:00Z" },
] as unknown as Account[];

export default function Preview() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    useAccountsStore.getState().seed(accounts);
    useTransactionsStore.getState().seed([] as Transaction[]);
    useExchangeRateStore.setState({ usdToCop: 3502.5, loaded: true } as never);
    setTimeout(() => setOk(true), 0);
  }, []);
  return ok ? <CuentasPage /> : null;
}
