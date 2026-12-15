import type { Account, Currency, Subscription, Transaction } from "@/lib/types";

/**
 * Modelo de datos en MongoDB (base `MONGODB_DB`, por defecto "financepro").
 *
 * Convenciones:
 * - Cada documento lleva su propio `id` (UUID) además del `_id` de Mongo: el
 *   cliente genera el `id` para poder pintar al instante (UI optimista). El
 *   `_id` nunca sale al cliente.
 * - Todo lo que es de un usuario lleva `userId` (el `id` del usuario) y toda
 *   consulta filtra por él: por eso `userId` encabeza cada índice.
 * - Fechas en texto ISO 8601 UTC ("2026-12-15T20:54:00.000Z"), que se ordenan
 *   bien como texto; días sueltos como "YYYY-MM-DD" y meses como "YYYY-MM".
 * - Montos como número en la moneda del documento.
 *
 * Colecciones:
 * - users          1 por persona. Preferencias y la integración de SMS van
 *                  embebidas (1:1, siempre se leen junto al usuario).
 * - accounts       cuentas del usuario (`Account`).
 * - transactions   movimientos (`Transaction`). Un traslado son dos documentos
 *                  con el mismo `transferPairId`.
 * - subscriptions  cobros mensuales que el cron convierte en gastos.
 * - categories     lista compartida de categorías (solo lectura en la app).
 * - sms_events     un documento por SMS procesado, para no registrarlo dos
 *                  veces; se borra solo a los 180 días (índice TTL).
 *
 * Los índices se crean al arrancar (lib/db/mongodb.ts) y el mantenimiento de
 * datos viejos está en scripts/db-maintenance.mjs.
 */

export type Owned<T> = T & { userId: string };

export type AccountDoc = Owned<Account>;
export type TransactionDoc = Owned<Transaction>;
export type SubscriptionDoc = Owned<Subscription>;

export interface Preferences {
  defaultCurrency?: Currency;
  lastUsedAccountId?: string;
  /** Casillas del resumen del inicio, en orden (ver lib/finance/home-widgets). */
  homeWidgets?: string[];
}

/** An SMS the app could not turn into a movement, kept for the user to review. */
export interface PendingSms {
  id: string;
  text: string;
  receivedAt: string;
  reason: string;
  /** Last 4 digits read from the SMS, so the UI can offer to map them. */
  last4?: string;
}

/**
 * Integración de SMS del banco, embebida en el usuario. Solo se guarda el
 * SHA-256 del token: el token en claro se muestra una vez al crearlo.
 */
export interface BankSmsDoc {
  tokenHash?: string;
  tokenCreatedAt?: string;
  /** "1234" (last 4 digits in the SMS) or "AHORROS" → accountId. */
  accountMap?: Record<string, string>;
  /** Products seen in incoming SMS (or typed by the user), so the UI can map them. */
  seenProducts?: string[];
  lastEventAt?: string;
  pending?: PendingSms[];
}

export interface UserDoc {
  id: string;
  /** Único, en minúsculas. */
  username: string;
  name?: string;
  passwordHash: string;
  createdAt?: string;
  preferences?: Preferences;
  bankSms?: BankSmsDoc;
}

export interface CategoryDoc {
  name: string;
  color: string;
}

export interface SmsEventDoc {
  userId: string;
  /** Texto normalizado del SMS (ver smsFingerprint). */
  fingerprint: string;
  transactionIds: string[];
  /** Date (no texto) para que el índice TTL lo expire. */
  createdAt: Date;
}
