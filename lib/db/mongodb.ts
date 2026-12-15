import "server-only"
import { MongoClient, type CreateIndexesOptions, type Db } from "mongodb"

const uri = process.env.MONGODB_URI
const dbName = process.env.MONGODB_DB || "financepro"

if (!uri) {
  throw new Error("MONGODB_URI is not set")
}

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined
  var _mongoIndexesReady: Promise<void> | undefined
}

function newClientPromise(): Promise<MongoClient> {
  return (global._mongoClientPromise = new MongoClient(uri!, {
    maxPoolSize: 10,
    // Let idle serverless instances release every connection. With two users,
    // keeping a permanent minimum pool provides no meaningful latency benefit.
    minPoolSize: 0,
    maxIdleTimeMS: 60_000,
    // Cold serverless starts need room for DNS SRV + TLS + SCRAM (and an Atlas
    // tier that may be waking). 5s was too tight and made the first request of
    // the day fail; the retry then hit a warm client and succeeded.
    serverSelectionTimeoutMS: 15_000,
    retryWrites: true,
  })
    .connect()
    .catch((err) => {
      // Never cache a rejected promise: a poisoned global would make every
      // later request on this instance re-throw the same failure forever.
      global._mongoClientPromise = undefined
      throw err
    }))
}

// Kick off the connection at module load, but resolve it through the global on
// each call so that after a cleared (rejected) promise we reconnect cleanly
// instead of forever awaiting the original failed attempt.
if (!global._mongoClientPromise) newClientPromise()

// Build indexes once per process, in the background — never blocks a request.
// Each index is created independently so a name/spec conflict on one never
// prevents the others from being created. createIndex is a no-op when the
// same index already exists. scripts/db-maintenance.mjs brings an older
// database in line with these specs (e.g. turns old non-unique ones unique).
const SMS_EVENT_TTL_SECONDS = 180 * 24 * 60 * 60

async function ensureIndexes(db: Db): Promise<void> {
  const specs: Array<
    [
      collection: string,
      keys: Record<string, 1 | -1>,
      options: CreateIndexesOptions,
    ]
  > = [
    // All data queries are scoped by userId, so userId leads every index.
    // `id` is each document's public key: unique per user.
    ["transactions", { userId: 1, id: 1 }, { name: "userId_id", unique: true }],
    // Full history load, sorted newest first.
    [
      "transactions",
      { userId: 1, occurredAt: -1 },
      { name: "userId_occurredAt_desc" },
    ],
    // Per-account work: deleting an account, the daily investment sync.
    [
      "transactions",
      { userId: 1, accountId: 1, occurredAt: -1 },
      { name: "userId_accountId_occurredAt_desc" },
    ],
    // Both legs of a transfer (edit/delete them together). Only transfers
    // carry transferPairId, so the index stays small.
    [
      "transactions",
      { userId: 1, transferPairId: 1 },
      {
        name: "userId_transferPairId",
        partialFilterExpression: { transferPairId: { $exists: true } },
      },
    ],
    // A standalone {userId:1} index would be redundant (prefix of these).
    ["accounts", { userId: 1, id: 1 }, { name: "userId_id", unique: true }],
    [
      "subscriptions",
      { userId: 1, id: 1 },
      { name: "userId_id", unique: true },
    ],
    // Cron sweep filters active due subscriptions across all users by billing day.
    [
      "subscriptions",
      { active: 1, billingDay: 1 },
      { name: "active_billingDay" },
    ],
    // Preferences and the bank SMS config are embedded in the user doc (1:1).
    // Name left to Mongo's default ("username_1") so this matches the live
    // unique index exactly and stays a true no-op.
    ["users", { username: 1 }, { unique: true }],
    // The current user is resolved by `id` (session uid) on every page load.
    ["users", { id: 1 }, { unique: true }],
    // The bank SMS / investments webhooks resolve the user from the token hash.
    [
      "users",
      { "bankSms.tokenHash": 1 },
      { name: "bankSms_tokenHash", unique: true, sparse: true },
    ],
    // One movement per forwarded SMS, even if the Shortcut fires twice…
    [
      "sms_events",
      { userId: 1, fingerprint: 1 },
      { name: "userId_fingerprint", unique: true },
    ],
    // …and the record of it is only needed for a while: Mongo deletes it after 180 days.
    [
      "sms_events",
      { createdAt: 1 },
      { name: "createdAt_ttl", expireAfterSeconds: SMS_EVENT_TTL_SECONDS },
    ],
  ]
  const results = await Promise.allSettled(
    specs.map(([collection, keys, options]) =>
      db.collection(collection).createIndex(keys, options)
    )
  )
  results.forEach((result, i) => {
    if (result.status === "rejected") {
      const [collection, keys] = specs[i]
      console.warn(
        `[mongodb] index ${collection} ${JSON.stringify(keys)} not created:`,
        result.reason?.message
      )
    }
  })
}

export async function getDb(): Promise<Db> {
  const client = await (global._mongoClientPromise ?? newClientPromise())
  const db = client.db(dbName)
  // Fire-and-forget: indexes build in the background, requests don't wait.
  global._mongoIndexesReady ??= ensureIndexes(db).catch((e) => {
    console.error("[mongodb] ensureIndexes failed", e)
    global._mongoIndexesReady = undefined
  })
  return db
}
