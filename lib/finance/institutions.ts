import type { Account } from "@/lib/types"

/** Entidades con logo propio (archivos en public/logos). */
export interface Institution {
  key: string
  label: string
  logo: string
}

const KNOWN: { match: RegExp; inst: Institution }[] = [
  {
    match: /\btrii\b/i,
    inst: { key: "trii", label: "Trii", logo: "/logos/trii.svg" },
  },
  {
    // La Fiducuenta y las tarjetas de Bancolombia llevan el logo del banco.
    match: /bancolombia|fiducuenta/i,
    inst: {
      key: "bancolombia",
      label: "Bancolombia",
      logo: "/logos/bancolombia.svg",
    },
  },
  {
    match: /\bnu\b|nubank/i,
    inst: { key: "nu", label: "Nu", logo: "/logos/nu.svg" },
  },
]

/** La entidad de una cuenta según su institución (o, si no, su nombre). */
export function institutionFor(
  account: Pick<Account, "institution" | "name">
): Institution | null {
  for (const text of [account.institution, account.name]) {
    if (!text) continue
    const hit = KNOWN.find((k) => k.match.test(text))
    if (hit) return hit.inst
  }
  return null
}
