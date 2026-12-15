export type AccountType = "debit" | "credit" | "fixed_income" | "investment";
export type Currency = "USD" | "COP";
export type CardNetwork = "visa" | "mastercard" | "amex" | "other";

export type Category = string;

export type TransactionKind = "expense" | "income" | "adjustment" | "transfer";
export type TransferDirection = "in" | "out";

export interface BaseAccount {
  id: string;
  type: AccountType;
  institution: string;
  name: string;
  currency: Currency;
  initialBalance: number;
  createdAt: string;
  color?: string;
  presetId?: string;
  /** Real photo of the card, pasted by the user. Overrides the preset art. */
  artImageUrl?: string;
  /** Short label (~5 chars) shown inside the mini-card tile. */
  miniLabel?: string;
  active?: boolean;
  /** Defaults to visible. Only affects the account's presentation on Home. */
  showOnHome?: boolean;
  /** Position chosen by the user within its type group (0 = first). */
  sortOrder?: number;
}

export interface DebitAccount extends BaseAccount {
  type: "debit";
  last4?: string;
  network?: CardNetwork;
}
export interface InvestmentAccount extends BaseAccount {
  type: "investment";
  /** Plataforma desde la que se sincroniza el valor (p. ej. "trii"). */
  syncSource?: "trii";
  lastSyncDate?: string; // YYYY-MM-DD — date of last successful sync
  /** ISO timestamp of the last successful sync. */
  lastSyncAt?: string;
  /** Desglose de la última sincronización, en la moneda de cada parte. */
  lastSyncBreakdown?: { cop: number; usd: number; usdToCop?: number };
  /** Efectivo y posiciones de la última sincronización (si la plataforma los
   *  manda): lo que se ve en la pestaña de la cuenta, por moneda. */
  lastSyncHoldings?: InvestmentHoldings;
}

/** Una posición de la cartera (acción, ETF o fondo) en su propia moneda. */
export interface InvestmentPosition {
  symbol: string;
  name?: string;
  /** "co": bolsa colombiana, "us": bolsa de EE. UU., "fund": fondo. */
  market: "co" | "us" | "fund";
  currency: Currency;
  quantity?: number;
  price?: number;
  marketValue: number;
  /** Lo que costó la posición (costo promedio × cantidad). */
  costBasis?: number;
  /** Ganancia o pérdida no realizada, en la moneda de la posición. */
  unrealizedPnl?: number;
}

export interface InvestmentHoldings {
  /** Efectivo disponible por moneda. */
  cash: { cop: number; usd: number };
  positions: InvestmentPosition[];
}
export interface CreditAccount extends BaseAccount {
  type: "credit";
  creditLimit: number;
  last4: string;
  expDate: string;
  network: CardNetwork;
}
export interface FixedIncomeAccount extends BaseAccount {
  type: "fixed_income";
  annualRate: number;
  startDate: string;
  maturityDate?: string;
  isGoal?: boolean;
  goalTarget?: number;
  goalName?: string;
}

export type Account =
  | DebitAccount
  | CreditAccount
  | FixedIncomeAccount
  | InvestmentAccount;

export interface Subscription {
  id: string;
  accountId: string;
  name: string;
  amount: number;
  currency: Currency;
  category: Category;
  /** Day of month the subscription is charged (1-31). Clamped to the last day
   *  of shorter months (e.g. 31 charges on Feb 28/29). */
  billingDay: number;
  active: boolean;
  createdAt: string;
  /** "YYYY-MM" of the last month a transaction was auto-created for this
   *  subscription. Prevents the cron job from double-charging. */
  lastChargedMonth?: string;
}

export type InstallmentRateType = "monthly" | "annual";

/** Compra con tarjeta de crédito diferida a varias cuotas. Sin este campo la
 *  compra es a una sola cuota (el comportamiento por defecto). */
export interface Installments {
  /** Número de cuotas (2-72). */
  count: number;
  /** Tasa de interés en porcentaje (p. ej. 1.9 para 1,9%). 0 = sin interés. */
  rate: number;
  /** "monthly" = mes vencido (M.V.), "annual" = efectiva anual (E.A.). */
  rateType: InstallmentRateType;
}

export interface Transaction {
  id: string;
  accountId: string;
  kind: TransactionKind;
  amount: number;
  category: Category;
  description?: string;
  occurredAt: string;
  transferPairId?: string;
  /** Solo cuando kind === "transfer": "out" sale de la cuenta, "in" entra.
   *  Registros viejos sin este campo se tratan como "out" (compat). */
  direction?: TransferDirection;
  /** Solo gastos en tarjetas de crédito diferidos a más de una cuota. */
  installments?: Installments;
  /** Moneda del movimiento. Solo tarjetas de crédito: llevan la deuda en
   *  pesos y la deuda en dólares por separado. Sin campo = moneda de la cuenta. */
  currency?: Currency;
}
