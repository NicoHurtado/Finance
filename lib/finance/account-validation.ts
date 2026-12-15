import { z } from "zod"
import type { Account, AccountType } from "@/lib/types"

/**
 * Esquemas de lo que el cliente puede guardar en una cuenta. Todo campo que no
 * esté aquí se descarta: así a la DB solo llegan los campos del modelo, nunca
 * basura ni campos que solo escribe el servidor (los de sincronización).
 */

const text = (max: number) => z.string().trim().max(max)
const money = z.number().finite().min(-1e13).max(1e13)
const network = z.enum(["visa", "mastercard", "amex", "other"])
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, "Fecha inválida")
  .max(30)

const base = {
  institution: text(100),
  name: text(100).min(1),
  currency: z.enum(["COP", "USD"]),
  initialBalance: money,
  color: text(40).optional(),
  presetId: text(100).optional(),
  /** URL de la foto de la tarjeta (http(s), ruta local o data: pegada). */
  artImageUrl: z.string().trim().max(200_000).optional(),
  miniLabel: text(8).optional(),
  active: z.boolean().optional(),
  showOnHome: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
}

const fieldsByType = {
  debit: z.object({
    ...base,
    last4: z
      .string()
      .regex(/^\d{0,4}$/)
      .optional(),
    network: network.optional(),
  }),
  credit: z.object({
    ...base,
    creditLimit: z.number().finite().min(0).max(1e13),
    last4: z.string().regex(/^\d{0,4}$/),
    expDate: text(10),
    network,
  }),
  fixed_income: z.object({
    ...base,
    annualRate: z.number().finite().min(-100).max(1000),
    startDate: isoDay,
    maturityDate: isoDay.optional(),
    isGoal: z.boolean().optional(),
    goalTarget: z.number().finite().min(0).max(1e13).optional(),
    goalName: text(100).optional(),
  }),
  investment: z.object({
    ...base,
    syncSource: z.enum(["trii"]).optional(),
  }),
} satisfies Record<AccountType, z.ZodObject>

const identity = {
  id: z.string().min(1).max(100).optional(),
  createdAt: z
    .string()
    .refine((v) => Number.isFinite(Date.parse(v)), "Fecha inválida")
    .transform((v) => new Date(v).toISOString())
    .optional(),
}

const newAccountSchema = z.discriminatedUnion("type", [
  fieldsByType.debit.extend({ type: z.literal("debit"), ...identity }),
  fieldsByType.credit.extend({ type: z.literal("credit"), ...identity }),
  fieldsByType.fixed_income.extend({
    type: z.literal("fixed_income"),
    ...identity,
  }),
  fieldsByType.investment.extend({
    type: z.literal("investment"),
    ...identity,
  }),
])

export type NewAccountInput = z.infer<typeof newAccountSchema>

/** Valida una cuenta nueva. Lanza ZodError si no es válida. */
export function parseNewAccount(value: unknown): NewAccountInput {
  return newAccountSchema.parse(value)
}

export interface AccountPatch {
  $set: Partial<Account>
  /** Campos opcionales que el cliente pidió borrar (llegaron como null). */
  unset: string[]
}

/**
 * Valida un cambio parcial a una cuenta del tipo dado. `null` en un campo
 * opcional significa "quitarlo" (JSON no lleva undefined); los obligatorios no
 * se pueden quitar. El tipo, el id y la fecha de creación no se cambian.
 */
export function parseAccountPatch(
  type: AccountType,
  value: unknown
): AccountPatch {
  const schema = fieldsByType[type]
  const raw = z.record(z.string(), z.unknown()).parse(value)
  const unset: string[] = []
  const values: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(raw)) {
    const field = (schema.shape as Record<string, z.ZodType>)[key]
    if (!field) continue
    if (v === null) {
      if (!field.safeParse(undefined).success) {
        throw new z.ZodError([
          {
            code: "custom",
            path: [key],
            message: "Campo obligatorio",
            input: v,
          },
        ])
      }
      unset.push(key)
    } else {
      values[key] = v
    }
  }
  const $set = schema.partial().parse(values) as Partial<Account>
  return { $set, unset }
}
