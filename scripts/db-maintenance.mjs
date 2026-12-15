// Mantenimiento de la base de datos de Coffee. Deja los datos y los índices
// como los espera la versión actual de la app (ver lib/db/models.ts y
// lib/db/mongodb.ts). Es idempotente: correrlo dos veces no cambia nada más.
//
//   npm run db:maintenance            → solo muestra lo que haría (no toca nada)
//   npm run db:maintenance -- --apply → aplica los cambios
//
// Conviene sacar un respaldo antes de aplicar (Atlas: Backup → Snapshot, o
// `mongodump --uri "$MONGODB_URI"`).
import { connect } from "./lib/env.mjs"

const APPLY = process.argv.includes("--apply")
const { client, db, dbName } = await connect()

const tag = APPLY ? "[APLICA]" : "[SIMULA]"
const log = (...args) => console.log(tag, ...args)
const section = (title) => console.log(`\n── ${title}`)
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const SYNC_DESCRIPTIONS = ["Sincronización IBKR", "Sincronización Trii"]

const col = (name) => db.collection(name)

async function collectionExists(name) {
  return (
    (await db.listCollections({ name }, { nameOnly: true }).toArray()).length >
    0
  )
}

async function dropIndexIfPresent(collection, name, why) {
  if (!(await collectionExists(collection))) return
  const indexes = await col(collection).indexes()
  if (!indexes.some((i) => i.name === name)) return
  log(`borrar índice ${collection}.${name} (${why})`)
  if (APPLY) await col(collection).dropIndex(name)
}

/** Hace único el índice {userId, id} si hoy no lo es y no hay duplicados. */
async function ensureUniqueUserIdIndex(collection) {
  if (!(await collectionExists(collection))) return
  const duplicates = await col(collection)
    .aggregate([
      { $group: { _id: { userId: "$userId", id: "$id" }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
    ])
    .toArray()
  if (duplicates.length > 0) {
    log(
      `OJO ${collection}: ${duplicates.length} id(s) repetidos; no se puede hacer único {userId, id}.`
    )
    for (const d of duplicates.slice(0, 10))
      log(`   userId=${d._id.userId} id=${d._id.id} (${d.n} veces)`)
    return
  }
  const indexes = await col(collection).indexes()
  const current = indexes.find(
    (i) =>
      i.key?.userId === 1 && i.key?.id === 1 && Object.keys(i.key).length === 2
  )
  if (current?.unique) return
  if (current) {
    log(`índice ${collection}.${current.name} → único`)
    if (APPLY) await col(collection).dropIndex(current.name)
  } else {
    log(`crear índice único ${collection}.userId_id`)
  }
  if (APPLY)
    await col(collection).createIndex(
      { userId: 1, id: 1 },
      { name: "userId_id", unique: true }
    )
}

try {
  console.log(
    `\nMantenimiento de "${dbName}"${APPLY ? "" : " — simulación, no se cambia nada (usa --apply)"}`
  )

  section("Resumen")
  for (const name of [
    "users",
    "accounts",
    "transactions",
    "subscriptions",
    "categories",
    "sms_events",
    "settings",
  ]) {
    if (await collectionExists(name))
      console.log(`   ${name.padEnd(14)} ${await col(name).countDocuments()}`)
  }

  section("Colecciones e índices sobrantes")
  if (await collectionExists("settings")) {
    const n = await col("settings").countDocuments()
    // Las preferencias viven en el usuario desde hace rato; la colección
    // solo la escribía el viejo script de datos de prueba.
    log(`borrar colección settings (${n} documento(s), sin uso)`)
    if (APPLY) await col("settings").drop()
  }
  await dropIndexIfPresent("accounts", "userId", "prefijo de userId_id")
  await dropIndexIfPresent(
    "accounts",
    "active",
    "las consultas filtran por userId"
  )
  await dropIndexIfPresent(
    "transactions",
    "occurredAt_desc",
    "lo cubre userId_occurredAt_desc"
  )
  await dropIndexIfPresent(
    "transactions",
    "accountId_occurredAt_desc",
    "lo cubre userId_accountId_occurredAt_desc"
  )

  section("Campos viejos en cuentas")
  {
    const legacy = {
      $or: [{ syncUrl: { $exists: true } }, { syncToken: { $exists: true } }],
    }
    const n = await col("accounts").countDocuments(legacy)
    if (n) {
      log(
        `quitar syncUrl/syncToken (sincronización vieja de IBKR) de ${n} cuenta(s)`
      )
      if (APPLY)
        await col("accounts").updateMany(legacy, {
          $unset: { syncUrl: "", syncToken: "" },
        })
    }
  }

  section("Movimientos")
  {
    // Montos negativos de versiones viejas: la app guarda magnitudes positivas
    // (los ajustes son saldos absolutos y conservan su signo).
    const negative = { kind: { $ne: "adjustment" }, amount: { $lt: 0 } }
    const neg = await col("transactions")
      .find(negative, { projection: { _id: 1, amount: 1 } })
      .toArray()
    if (neg.length) {
      log(`montos negativos → positivos: ${neg.length}`)
      if (APPLY) {
        await col("transactions").bulkWrite(
          neg.map((t) => ({
            updateOne: {
              filter: { _id: t._id },
              update: { $set: { amount: Math.abs(t.amount) } },
            },
          }))
        )
      }
    }

    // Traslados de antes de que existiera `direction`: eran salidas.
    const noDirection = { kind: "transfer", direction: { $exists: false } }
    const nd = await col("transactions").countDocuments(noDirection)
    if (nd) {
      log(`traslados sin dirección → "out": ${nd}`)
      if (APPLY)
        await col("transactions").updateMany(noDirection, {
          $set: { direction: "out" },
        })
    }

    // Fechas: siempre ISO UTC con milisegundos, para que ordenen bien como texto.
    const dated = await col("transactions")
      .find({}, { projection: { _id: 1, occurredAt: 1 } })
      .toArray()
    const fixes = []
    for (const t of dated) {
      if (typeof t.occurredAt === "string" && ISO_UTC.test(t.occurredAt))
        continue
      const ms =
        t.occurredAt instanceof Date
          ? t.occurredAt.getTime()
          : Date.parse(t.occurredAt)
      if (Number.isFinite(ms))
        fixes.push({ _id: t._id, occurredAt: new Date(ms).toISOString() })
      else
        log(
          `OJO movimiento ${t._id} con fecha ilegible: ${JSON.stringify(t.occurredAt)}`
        )
    }
    if (fixes.length) {
      log(`fechas normalizadas a ISO UTC: ${fixes.length}`)
      if (APPLY) {
        await col("transactions").bulkWrite(
          fixes.map((f) => ({
            updateOne: {
              filter: { _id: f._id },
              update: { $set: { occurredAt: f.occurredAt } },
            },
          }))
        )
      }
    }

    // Un ajuste de sincronización por cuenta y por día de Colombia: se
    // conserva el último de cada día.
    const syncs = await col("transactions")
      .find(
        { kind: "adjustment", description: { $in: SYNC_DESCRIPTIONS } },
        { projection: { _id: 1, userId: 1, accountId: 1, occurredAt: 1 } }
      )
      .sort({ occurredAt: 1 })
      .toArray()
    const lastOfDay = new Map()
    const extra = []
    for (const t of syncs) {
      const day = new Date(Date.parse(t.occurredAt) - BOGOTA_OFFSET_MS)
        .toISOString()
        .slice(0, 10)
      const key = `${t.userId}|${t.accountId}|${day}`
      if (lastOfDay.has(key)) extra.push(lastOfDay.get(key))
      lastOfDay.set(key, t._id)
    }
    if (extra.length) {
      log(`ajustes de sincronización repetidos el mismo día: ${extra.length}`)
      if (APPLY) await col("transactions").deleteMany({ _id: { $in: extra } })
    }

    const ownerless = await col("transactions").countDocuments({
      userId: { $exists: false },
    })
    if (ownerless)
      log(
        `OJO ${ownerless} movimiento(s) sin userId (no se tocan; revísalos a mano)`
      )
  }

  section("Datos huérfanos (de cuentas que ya no existen)")
  {
    const accounts = await col("accounts")
      .find({}, { projection: { _id: 0, id: 1, userId: 1 } })
      .toArray()
    const known = new Set(accounts.map((a) => `${a.userId}|${a.id}`))

    for (const name of ["transactions", "subscriptions"]) {
      const docs = await col(name)
        .find(
          { userId: { $exists: true } },
          { projection: { _id: 1, userId: 1, accountId: 1 } }
        )
        .toArray()
      const orphans = docs
        .filter((d) => !known.has(`${d.userId}|${d.accountId}`))
        .map((d) => d._id)
      if (orphans.length) {
        log(`${name} de cuentas borradas: ${orphans.length}`)
        if (APPLY) await col(name).deleteMany({ _id: { $in: orphans } })
      }
    }

    const users = await col("users")
      .find(
        {},
        {
          projection: {
            _id: 1,
            id: 1,
            username: 1,
            preferences: 1,
            "bankSms.accountMap": 1,
          },
        }
      )
      .toArray()
    for (const user of users) {
      const exists = (accountId) => known.has(`${user.id}|${accountId}`)
      const $unset = {}
      for (const [key, accountId] of Object.entries(
        user.bankSms?.accountMap ?? {}
      )) {
        if (!exists(accountId)) $unset[`bankSms.accountMap.${key}`] = ""
      }
      const lastUsed = user.preferences?.lastUsedAccountId
      if (lastUsed && !exists(lastUsed))
        $unset["preferences.lastUsedAccountId"] = ""
      const widgets = user.preferences?.homeWidgets
      const keptWidgets = widgets?.filter(
        (w) => !w.startsWith("account:") || exists(w.slice("account:".length))
      )
      const update = {}
      if (Object.keys($unset).length) update.$unset = $unset
      if (widgets && keptWidgets.length !== widgets.length)
        update.$set = { "preferences.homeWidgets": keptWidgets }
      if (Object.keys(update).length) {
        log(
          `${user.username}: referencias a cuentas borradas → ${[...Object.keys($unset), ...Object.keys(update.$set ?? {})].join(", ")}`
        )
        if (APPLY) await col("users").updateOne({ _id: user._id }, update)
      }
    }
  }

  section("SMS procesados")
  if (await collectionExists("sms_events")) {
    // createdAt como Date para que el índice TTL (180 días) los expire.
    const stringDates = await col("sms_events")
      .find(
        { createdAt: { $type: "string" } },
        { projection: { _id: 1, createdAt: 1 } }
      )
      .toArray()
    if (stringDates.length) {
      log(`createdAt de texto → fecha: ${stringDates.length}`)
      if (APPLY) {
        await col("sms_events").bulkWrite(
          stringDates.map((e) => ({
            updateOne: {
              filter: { _id: e._id },
              update: { $set: { createdAt: new Date(e.createdAt) } },
            },
          }))
        )
      }
    }
  }

  section("Índices únicos")
  for (const name of ["transactions", "accounts", "subscriptions"])
    await ensureUniqueUserIdIndex(name)
  {
    const indexes = await col("users").indexes()
    const uname = indexes.find((i) => i.key?.username === 1)
    if (uname && !uname.unique) {
      log(`índice users.${uname.name} → único`)
      if (APPLY) {
        await col("users").dropIndex(uname.name)
        await col("users").createIndex({ username: 1 }, { unique: true })
      }
    }
  }
  // El resto de índices (TTL de sms_events, traslados…) los crea la app sola
  // al arrancar; ver lib/db/mongodb.ts.

  console.log(
    `\nListo.${APPLY ? "" : " Nada cambió: vuelve a correrlo con --apply para aplicar."}\n`
  )
} finally {
  await client.close()
}
