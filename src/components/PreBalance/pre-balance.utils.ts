import { getChileYYYYMMDD } from "@/utils/chile-date"

export const getCurrentAnio = () => Number(getChileYYYYMMDD(new Date()).slice(0, 4))

export const isValidAnio = (value?: string | number | null): value is number => {
    const anio = Number(value)
    return Number.isInteger(anio) && anio >= 2000 && anio <= 2100
}

/** Años disponibles en el selector: desde 2020 hasta el año actual + 1. */
export const ANIO_OPTIONS: number[] = (() => {
    const current = getCurrentAnio()
    const options: number[] = []
    for (let anio = 2020; anio <= current + 1; anio += 1) {
        options.push(anio)
    }
    return options
})()

export interface DatoPeriodoField {
    key:
        | "capitalSocial"
        | "remanenteIvaAnterior"
        | "utilidadesAcumuladas"
        | "clientes"
        | "proveedores"
        | "honorariosAdicionales"
        | "reservas"
    label: string
    hint: string
}

/**
 * Campos de "Datos del período" (una vez por año fiscal), con las mismas
 * etiquetas y hints de la maqueta. `reservas` es el monto libre de Patrimonio
 * del Tab 1: NO es la provisión fiscal de Primera Categoría.
 */
export const DATOS_PERIODO_FIELDS: DatoPeriodoField[] = [
    {
        key: "capitalSocial",
        label: "Capital Social",
        hint: "Aportes de socios al inicio de la empresa",
    },
    {
        key: "remanenteIvaAnterior",
        label: "Remanente IVA año anterior",
        hint: "Crédito fiscal arrastrado del ejercicio previo",
    },
    {
        key: "utilidadesAcumuladas",
        label: "Utilidades acumuladas ant.",
        hint: "Ganancias retenidas de períodos anteriores",
    },
    {
        key: "clientes",
        label: "Clientes (Cuentas por Cobrar)",
        hint: "Ventas a crédito pendientes de cobro",
    },
    {
        key: "proveedores",
        label: "Proveedores (Cuentas por Pagar)",
        hint: "Compras a crédito pendientes de pago",
    },
    {
        key: "honorariosAdicionales",
        label: "Honorarios adicionales",
        hint: "Contador, abogados u otros no registrados",
    },
    {
        key: "reservas",
        label: "Reservas (Patrimonio)",
        hint: "Monto libre de Patrimonio. No es la provisión fiscal.",
    },
]

/** Tasa de Primera Categoría Pro Pyme General (14D) según el año (Ley 21.755). */
export const tasaPrimeraCategoria = (anio: number): number => {
    if (anio >= 2029) return 25
    if (anio === 2028) return 15
    return 12.5
}
