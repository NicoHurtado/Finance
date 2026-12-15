import "server-only"
import { getDb } from "./mongodb"
import type { Account, Currency, Subscription, Transaction } from "@/lib/types"
import type {
  AccountDoc,
  CategoryDoc,
  SubscriptionDoc,
  TransactionDoc,
  UserDoc,
} from "./models"
import { normalizeTransaction } from "@/lib/finance/transactions"

/**
 * Server-side data access, shared by the API routes and the (app) layout's
 * initial prefetch. Single source of truth for what the client receives.
 */

/** Lo que nunca sale al cliente: el `_id` de Mongo y el dueño. */
export const OWNED_PROJECTION = { _id: 0, userId: 0 } as const
export const ACCOUNT_PROJECTION = OWNED_PROJECTION

export interface SettingsData {
  userName: string
  defaultCurrency: Currency
  lastUsedAccountId?: string
  /** Casillas del resumen del inicio, en orden (ver lib/finance/home-widgets). */
  homeWidgets?: string[]
}

export type CategoryData = CategoryDoc

export async function getAccountsForUser(uid: string): Promise<Account[]> {
  const db = await getDb()
  return db
    .collection<AccountDoc>("accounts")
    .find({ userId: uid }, { projection: ACCOUNT_PROJECTION })
    .toArray()
}

export async function getTransactionsForUser(
  uid: string
): Promise<Transaction[]> {
  const db = await getDb()
  const transactions = await db
    .collection<TransactionDoc>("transactions")
    .find({ userId: uid }, { projection: OWNED_PROJECTION })
    .sort({ occurredAt: -1 })
    .toArray()
  return transactions.map(normalizeTransaction)
}

export async function getSubscriptionsForUser(
  uid: string
): Promise<Subscription[]> {
  const db = await getDb()
  return db
    .collection<SubscriptionDoc>("subscriptions")
    .find({ userId: uid }, { projection: OWNED_PROJECTION })
    .sort({ billingDay: 1 })
    .toArray()
}

export async function getSettingsForUser(uid: string): Promise<SettingsData> {
  const db = await getDb()
  const user = await db
    .collection<UserDoc>("users")
    .findOne(
      { id: uid },
      { projection: { _id: 0, name: 1, username: 1, preferences: 1 } }
    )
  return {
    userName: user?.name ?? user?.username ?? "",
    defaultCurrency: user?.preferences?.defaultCurrency ?? "COP",
    lastUsedAccountId: user?.preferences?.lastUsedAccountId,
    homeWidgets: user?.preferences?.homeWidgets,
  }
}

export async function getCategories(): Promise<CategoryData[]> {
  const db = await getDb()
  return db
    .collection<CategoryDoc>("categories")
    .find({}, { projection: { _id: 0, name: 1, color: 1 } })
    .toArray()
}
