import type { Account } from "@/lib/types"

/**
 * Cómo se presenta una cuenta en el inicio: las que tienen plástico (débito y
 * crédito) van en la franja de tarjetas; las demás (fiducuentas, cajitas, CDT,
 * inversiones) van como filas. El usuario ordena cada grupo a su gusto.
 */
export type AccountGroup = "cards" | "products"

export const accountGroup = (account: Pick<Account, "type">): AccountGroup =>
  account.type === "debit" || account.type === "credit" ? "cards" : "products"

/** Las cuentas de un grupo que el usuario quiere ver en el inicio, en su orden. */
export const homeAccounts = (accounts: Account[], group: AccountGroup) =>
  accounts.filter((a) => a.showOnHome !== false && accountGroup(a) === group)
