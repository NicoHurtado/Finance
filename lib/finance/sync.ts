import type { InvestmentAccount, Transaction } from "@/lib/types";

/** Plataformas desde las que se puede sincronizar el valor de una inversión. */
export const SYNC_SOURCES = {
  trii: "Trii",
} as const;
export type SyncSource = keyof typeof SYNC_SOURCES;

/** Descripción con la que cada integración registra sus ajustes de balance. */
export function syncDescription(source: SyncSource): string {
  return `Sincronización ${SYNC_SOURCES[source]}`;
}

/**
 * Descripciones de ajustes automáticos. Se conserva la de Interactive Brokers
 * para que el historial de esa cuenta siga oculto aunque la integración ya no
 * exista.
 */
const SYNC_DESCRIPTIONS = new Set<string>([
  "Sincronización IBKR",
  ...Object.keys(SYNC_SOURCES).map((s) => syncDescription(s as SyncSource)),
]);

/**
 * Un ajuste que registró una sincronización automática. Actualiza el balance
 * de la cuenta de inversión, pero NO debe aparecer en el historial ni en la
 * actividad reciente como movimiento.
 */
export function isSyncTx(t: Transaction): boolean {
  return t.kind === "adjustment" && SYNC_DESCRIPTIONS.has(t.description ?? "");
}

/** Valor del portafolio en la moneda de la cuenta: pesos + dólares a la TRM. */
export function combineBalance(
  currency: InvestmentAccount["currency"],
  cop: number,
  usd: number,
  usdToCop: number | null,
): number | null {
  const foreign = currency === "COP" ? usd : cop;
  if (foreign === 0) return Math.round((currency === "COP" ? cop : usd) * 100) / 100;
  if (usdToCop == null || !(usdToCop > 0)) return null;
  const total = currency === "COP" ? cop + usd * usdToCop : usd + cop / usdToCop;
  return Math.round(total * 100) / 100;
}
