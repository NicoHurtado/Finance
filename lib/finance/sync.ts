import type {
  Currency,
  InvestmentAccount,
  InvestmentHoldings,
  InvestmentPosition,
  Transaction,
} from "@/lib/types"

/** Plataformas desde las que se puede sincronizar el valor de una inversión. */
export const SYNC_SOURCES = {
  trii: "Trii",
} as const
export type SyncSource = keyof typeof SYNC_SOURCES

/** Descripción con la que cada integración registra sus ajustes de balance. */
export function syncDescription(source: SyncSource): string {
  return `Sincronización ${SYNC_SOURCES[source]}`
}

/**
 * Descripciones de ajustes automáticos. Se conserva la de Interactive Brokers
 * para que el historial de esa cuenta siga oculto aunque la integración ya no
 * exista.
 */
const SYNC_DESCRIPTIONS = new Set<string>([
  "Sincronización IBKR",
  ...Object.keys(SYNC_SOURCES).map((s) => syncDescription(s as SyncSource)),
])

/**
 * Un ajuste que registró una sincronización automática. Actualiza el balance
 * de la cuenta de inversión, pero NO debe aparecer en el historial ni en la
 * actividad reciente como movimiento.
 */
export function isSyncTx(t: Transaction): boolean {
  return t.kind === "adjustment" && SYNC_DESCRIPTIONS.has(t.description ?? "")
}

/** Valor del portafolio en la moneda de la cuenta: pesos + dólares a la TRM. */
export function combineBalance(
  currency: InvestmentAccount["currency"],
  cop: number,
  usd: number,
  usdToCop: number | null
): number | null {
  const foreign = currency === "COP" ? usd : cop
  if (foreign === 0)
    return Math.round((currency === "COP" ? cop : usd) * 100) / 100
  if (usdToCop == null || !(usdToCop > 0)) return null
  const total = currency === "COP" ? cop + usd * usdToCop : usd + cop / usdToCop
  return Math.round(total * 100) / 100
}

/** Valor de la cartera por moneda: efectivo + posiciones, sin mezclar monedas. */
export function holdingsTotals(h: InvestmentHoldings): {
  cop: number
  usd: number
} {
  let cop = h.cash.cop
  let usd = h.cash.usd
  for (const p of h.positions) {
    if (p.currency === "COP") cop += p.marketValue
    else usd += p.marketValue
  }
  return { cop: Math.round(cop * 100) / 100, usd: Math.round(usd * 100) / 100 }
}

export interface HoldingsSide {
  currency: Currency
  cash: number
  positions: InvestmentPosition[]
  /** Valor de mercado de las posiciones. */
  invested: number
  /** Efectivo + posiciones. */
  total: number
  /** Lo que costaron las posiciones con costo conocido. */
  cost: number
  /** Ganancia o pérdida no realizada de las posiciones con costo conocido. */
  pnl: number
  hasPnl: boolean
}

/** Cartera partida en pesos y en dólares, posiciones de mayor a menor valor. */
export function splitHoldings(
  h: InvestmentHoldings
): Record<Currency, HoldingsSide> {
  const side = (currency: Currency): HoldingsSide => {
    const positions = h.positions
      .filter((p) => p.currency === currency)
      .sort((a, b) => b.marketValue - a.marketValue)
    const cash = currency === "COP" ? h.cash.cop : h.cash.usd
    const invested = positions.reduce((s, p) => s + p.marketValue, 0)
    const known = positions.filter((p) => p.costBasis != null)
    const cost = known.reduce((s, p) => s + (p.costBasis ?? 0), 0)
    const pnl = known.reduce(
      (s, p) => s + (p.unrealizedPnl ?? p.marketValue - (p.costBasis ?? 0)),
      0
    )
    return {
      currency,
      cash,
      positions,
      invested,
      total: cash + invested,
      cost,
      pnl,
      hasPnl: known.length > 0,
    }
  }
  return { COP: side("COP"), USD: side("USD") }
}
