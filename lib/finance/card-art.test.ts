import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { resolveCardArtFrom } from "./card-art"
import { OFFICIAL_CARD_PRESETS } from "./card-presets"

describe("resolveCardArtFrom · Bancolombia Amex Gold", () => {
  const gold = "/cards/app/bancolombia-amex-gold.webp"

  it("uses the official art for a Bancolombia Amex Gold", () => {
    const art = resolveCardArtFrom({
      institution: "Bancolombia",
      name: "Amex gold Bancolombia",
      type: "credit",
      network: "amex",
    })
    expect(art?.imageUrl).toBe(gold)
    expect(art?.network).toBe("amex")
  })

  it("replaces the generic Gold design picked at creation", () => {
    const art = resolveCardArtFrom({
      presetId: "amex-gold",
      institution: "Bancolombia",
      name: "Amex Gold",
      type: "credit",
      network: "amex",
    })
    expect(art?.imageUrl).toBe(gold)
  })

  it("keeps the Visa Platinum for other Bancolombia Visa cards", () => {
    const art = resolveCardArtFrom({
      institution: "Bancolombia",
      name: "Visa Bancolombia Platino",
      type: "credit",
      network: "visa",
    })
    expect(art?.imageUrl).toBe("/cards/app/bancolombia-visa-platinum.webp")
  })

  it("uses the official art for a Bancolombia Mastercard Platinum", () => {
    const art = resolveCardArtFrom({
      institution: "Bancolombia",
      name: "Mastercard Platino",
      type: "credit",
      network: "mastercard",
    })
    expect(art?.imageUrl).toBe(
      "/cards/app/bancolombia-mastercard-platinum.webp"
    )
    expect(art?.network).toBe("mastercard")
  })

  it("keeps the generic yellow design for other Bancolombia Mastercard credit cards", () => {
    const art = resolveCardArtFrom({
      institution: "Bancolombia",
      name: "Mastercard Clásica",
      type: "credit",
      network: "mastercard",
    })
    expect(art?.imageUrl).toBeUndefined()
  })

  it("does not apply to a non-Bancolombia Amex Gold", () => {
    const art = resolveCardArtFrom({
      institution: "American Express",
      name: "Gold",
      type: "credit",
      network: "amex",
    })
    expect(art?.imageUrl).toBeUndefined()
  })
})

describe("resolveCardArtFrom · Bancolombia Visa LifeMiles e Infinite", () => {
  const credit = (name: string, network: "visa" | "mastercard" = "visa") =>
    resolveCardArtFrom({
      institution: "BANCOLOMBIA",
      name,
      type: "credit",
      network,
    })?.imageUrl

  it("muestra la LifeMiles", () => {
    for (const name of ["LifeMiles 7136", "Life Miles", "Visa Avianca"])
      expect(credit(name)).toBe("/cards/app/bancolombia-visa-lifemiles.webp")
  })

  it("muestra la Infinite para la Visa Black", () => {
    for (const name of ["Black visa 1666", "Visa Infinite"])
      expect(credit(name)).toBe("/cards/app/bancolombia-visa-infinite.webp")
  })

  it("no confunde una Mastercard Black con la Visa", () => {
    expect(credit("BLACK Bancolombia", "mastercard")).toBeUndefined()
  })
})

describe("OFFICIAL_CARD_PRESETS", () => {
  it("solo ofrece tarjetas con imagen oficial, y el archivo existe", () => {
    expect(OFFICIAL_CARD_PRESETS.map((p) => p.id).sort()).toEqual([
      "arq",
      "bancolombia-amex-gold",
      "bancolombia-debito",
      "bancolombia-mastercard-platinum",
      "bancolombia-visa-infinite",
      "bancolombia-visa-lifemiles",
      "bancolombia-visa-platinum",
      "nu-nubank",
      "rappicard",
    ])
    for (const p of OFFICIAL_CARD_PRESETS)
      expect(existsSync(`public${p.imageUrl}`)).toBe(true)
  })
})
