import type { IStore, MarkupMayoristaPreset, TaxRegime } from "@/interfaces/stores/IStore"

/**
 * Política de precios y provisiones fiscales por tienda
 * (Configuración → Mark-up, Impuestos & Reservas, maqueta §5.11).
 *
 * Los valores viven en la tienda (PATCH /stores/:id). Cuando el back
 * devuelve null (tienda sin configurar) se usan estos defaults, que
 * coinciden con los defaults del backend.
 */

export const IVA_RATE = 19

export const MARKUP_GENERAL_DEFAULT = 2.2
export const MARKUP_MAYORISTA_PRESET_DEFAULT: MarkupMayoristaPreset = "supermercado"
export const PPM_RATE_DEFAULT = 1.0
export const TAX_REGIME_DEFAULT: TaxRegime = "pro_pyme_general"

export interface MarkupMayoristaPresetConfig {
    value: MarkupMayoristaPreset
    label: string
    piso: number
    techo: number
}

export const MARKUP_MAYORISTA_PRESETS: MarkupMayoristaPresetConfig[] = [
    { value: "retail", label: "Retail", piso: 1.6, techo: 2.999 },
    { value: "supermercado", label: "Supermercado", piso: 1.2, techo: 1.999 },
    { value: "ferreteria", label: "Ferretería", piso: 1.2, techo: 1.999 },
    { value: "otros", label: "Otros", piso: 1.4, techo: 2.499 },
]

export const getMarkupMayoristaPreset = (preset: MarkupMayoristaPreset): MarkupMayoristaPresetConfig =>
    MARKUP_MAYORISTA_PRESETS.find((item) => item.value === preset) ??
    MARKUP_MAYORISTA_PRESETS.find((item) => item.value === MARKUP_MAYORISTA_PRESET_DEFAULT)!

export interface TaxRegimeConfig {
    value: TaxRegime
    label: string
    description: string
}

export const TAX_REGIMES: TaxRegimeConfig[] = [
    {
        value: "pro_pyme_general",
        label: "Pro Pyme General (14D)",
        description: "Tasa transitoria: 12,5% en 2025–2027, 15% en 2028 y 25% desde 2029.",
    },
    {
        value: "semi_integrado",
        label: "Semi Integrado (grandes empresas)",
        description: "Tasa de Primera Categoría de 27%.",
    },
    {
        value: "pro_pyme_transparente",
        label: "Pro Pyme Transparente",
        description:
            "Sin impuesto de Primera Categoría a nivel empresa: los socios tributan directamente en su Global Complementario personal. La provisión interna es $0.",
    },
]

/**
 * Tasa sugerida de Primera Categoría según régimen y año.
 * Es la tasa que rige cuando `primeraCategoriaRate` es null en la tienda.
 */
export const getSuggestedPrimeraCategoriaRate = (regime: TaxRegime, year: number): number => {
    if (regime === "semi_integrado") return 27
    if (regime === "pro_pyme_transparente") return 0
    if (year <= 2027) return 12.5
    if (year === 2028) return 15
    return 25
}

export interface PricingConfig {
    markupGeneral: number
    markupMayoristaPreset: MarkupMayoristaPreset
    markupMayoristaMin: number
    markupMayoristaMax: number
    ppmRate: number
    taxRegime: TaxRegime
    /** Tasa efectiva: la personalizada si existe, si no la sugerida del régimen. */
    primeraCategoriaRate: number
    /** true cuando la tienda guarda una tasa propia (primeraCategoriaRate no nulo). */
    primeraCategoriaEsPersonalizada: boolean
}

/** Valores efectivos de la tienda, aplicando defaults cuando el back trae null. */
export const resolvePricingConfig = (store: IStore, year: number = new Date().getFullYear()): PricingConfig => {
    const preset = store.markupMayoristaPreset ?? MARKUP_MAYORISTA_PRESET_DEFAULT
    const presetConfig = getMarkupMayoristaPreset(preset)
    const taxRegime = store.taxRegime ?? TAX_REGIME_DEFAULT
    const primeraPersonalizada = store.primeraCategoriaRate ?? null

    return {
        markupGeneral: store.markupGeneral ?? MARKUP_GENERAL_DEFAULT,
        markupMayoristaPreset: preset,
        markupMayoristaMin: store.markupMayoristaMin ?? presetConfig.piso,
        markupMayoristaMax: store.markupMayoristaMax ?? presetConfig.techo,
        ppmRate: store.ppmRate ?? PPM_RATE_DEFAULT,
        taxRegime,
        primeraCategoriaRate: primeraPersonalizada ?? getSuggestedPrimeraCategoriaRate(taxRegime, year),
        primeraCategoriaEsPersonalizada: primeraPersonalizada !== null,
    }
}

type PricingConfigValues = Omit<PricingConfig, "primeraCategoriaEsPersonalizada" | "primeraCategoriaRate"> & {
    primeraCategoriaRate: number | null
}

/** PATCH parcial: conserva los valores guardados y los defaults que el usuario no editó. */
export const getPricingConfigChanges = (store: IStore, values: PricingConfigValues): Partial<IStore> => {
    const previous = resolvePricingConfig(store)
    return {
        ...(values.markupGeneral !== previous.markupGeneral ? { markupGeneral: values.markupGeneral } : {}),
        ...(values.markupMayoristaPreset !== previous.markupMayoristaPreset
            ? { markupMayoristaPreset: values.markupMayoristaPreset } : {}),
        ...(values.markupMayoristaMin !== previous.markupMayoristaMin
            ? { markupMayoristaMin: values.markupMayoristaMin } : {}),
        ...(values.markupMayoristaMax !== previous.markupMayoristaMax
            ? { markupMayoristaMax: values.markupMayoristaMax } : {}),
        ...(values.ppmRate !== previous.ppmRate ? { ppmRate: values.ppmRate } : {}),
        ...(values.taxRegime !== previous.taxRegime ? { taxRegime: values.taxRegime } : {}),
        ...(values.primeraCategoriaRate !== (store.primeraCategoriaRate ?? null)
            ? { primeraCategoriaRate: values.primeraCategoriaRate } : {}),
    }
}

/** Factor con 3 decimales y coma decimal, como la maqueta (ej: 2,200x). */
export const formatFactor = (value: number): string =>
    `${value.toLocaleString("es-CL", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}x`

/** Porcentaje con 1 decimal y coma decimal (ej: 12,5%). */
export const formatPercent = (value: number): string =>
    `${value.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`

/** Acepta coma o punto decimal; devuelve null si no es un número válido. */
export const parseDecimalInput = (value: string): number | null => {
    const trimmed = value.trim()
    // Con coma decimal, el punto es separador de miles (ej: 1.999,5); sin coma, el punto es decimal (ej: 2.2).
    const normalized = trimmed.includes(",") ? trimmed.replace(/\./g, "").replace(",", ".") : trimmed
    if (!normalized) return null
    const parsed = Number(normalized)
    return Number.isFinite(parsed) ? parsed : null
}

/** Número editable con coma decimal, sin ceros de relleno innecesarios. */
export const toDecimalInput = (value: number, maxDecimals = 3): string =>
    value.toLocaleString("es-CL", { minimumFractionDigits: 0, maximumFractionDigits: maxDecimals, useGrouping: false })
