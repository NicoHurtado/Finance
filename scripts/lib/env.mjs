import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { MongoClient } from "mongodb"

/**
 * Lee .env.local (sin dependencia de dotenv); las variables del entorno ganan.
 * Devuelve la conexión a la misma base que usa la app.
 */
export function loadEnv() {
  const envPath = resolve(process.cwd(), ".env.local")
  const fromFile = existsSync(envPath)
    ? Object.fromEntries(
        readFileSync(envPath, "utf8")
          .split(/\r?\n/)
          .filter(
            (line) => line.includes("=") && !line.trimStart().startsWith("#")
          )
          .map((line) => {
            const i = line.indexOf("=")
            return [
              line.slice(0, i).trim(),
              line
                .slice(i + 1)
                .trim()
                .replace(/^(['"])(.*)\1$/, "$2"),
            ]
          })
      )
    : {}
  return { ...fromFile, ...process.env }
}

export async function connect() {
  const env = loadEnv()
  if (!env.MONGODB_URI) {
    console.error("Falta MONGODB_URI (en .env.local o en el entorno).")
    process.exit(1)
  }
  const client = new MongoClient(env.MONGODB_URI)
  await client.connect()
  const dbName = env.MONGODB_DB || "financepro"
  return { client, db: client.db(dbName), dbName }
}
