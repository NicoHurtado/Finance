import "server-only"

declare global {
  var _trmCache: { rate: number; date: string; fetchedAt: number } | null
}
global._trmCache ??= null
const CACHE_MS = 60 * 60 * 1000 // 1 hour

export interface Rate {
  rate: number
  date: string
  source: string
}

// TRM oficial — Superintendencia Financiera vía datos.gov.co
async function fetchOfficialTrm(): Promise<Rate> {
  const res = await fetch(
    "https://www.datos.gov.co/resource/mcec-87by.json?$limit=1&$order=vigenciadesde+DESC",
    { cache: "no-store", signal: AbortSignal.timeout(8000) }
  )
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data) || data.length === 0)
    throw new Error("Empty response")
  const rate = parseFloat(data[0].valor)
  const date: string = data[0].vigenciadesde?.slice(0, 10) ?? ""
  if (!(rate > 0)) throw new Error("Invalid rate value")
  return { rate, date, source: "trm" }
}

// Respaldo: tasa de mercado USD→COP (no es la TRM oficial, pero difiere muy poco).
async function fetchMarketRate(): Promise<Rate> {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const rate = Number(data?.rates?.COP)
  if (!(rate > 0)) throw new Error("Invalid rate value")
  const updated = data.time_last_update_unix
    ? new Date(data.time_last_update_unix * 1000).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10)
  return { rate, date: updated, source: "market" }
}

/**
 * TRM del día (USD → COP), con caché de una hora. Si las dos fuentes fallan
 * se usa la última tasa conocida; sin ninguna, devuelve null.
 */
export async function getUsdToCop(): Promise<Rate | null> {
  const cache = global._trmCache
  if (cache && Date.now() - cache.fetchedAt < CACHE_MS) {
    return { rate: cache.rate, date: cache.date, source: "cache" }
  }
  for (const source of [fetchOfficialTrm, fetchMarketRate]) {
    try {
      const rate = await source()
      global._trmCache = {
        rate: rate.rate,
        date: rate.date,
        fetchedAt: Date.now(),
      }
      return rate
    } catch (err) {
      console.error(`[exchange-rate] ${source.name} failed:`, err)
    }
  }
  // Both sources down: a stale rate beats none (USD would be summed as COP).
  if (cache) return { rate: cache.rate, date: cache.date, source: "stale" }
  return null
}
