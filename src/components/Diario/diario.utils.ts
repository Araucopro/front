import type { DiarioCategoria, DiarioDireccion, DiarioOrigen } from "@/interfaces/reports/IDiario"
import { getChileYYYYMMDD } from "@/utils/chile-date"

export const CATEGORIA_LABELS: Record<DiarioCategoria, string> = {
    VENTA: "Ventas",
    COSTO_VENTA: "Costo de ventas",
    COMPRA: "Compras",
    GASTO_OPERACIONAL: "Gastos operacionales",
    GASTO_ADMINISTRATIVO: "Gastos administrativos",
    GASTO_FINANCIERO: "Gastos financieros",
}

export const DIRECCION_LABELS: Record<DiarioDireccion, string> = {
    INGRESO: "Ingreso",
    EGRESO: "Egreso",
}

export const ORIGEN_LABELS: Record<DiarioOrigen, string> = {
    DTE_DOCUMENT: "Documento tributario (DTE)",
    PURCHASE_ORDER: "Orden de compra",
    EXPENSE: "Gasto",
    SALE_NOTE: "Nota de venta",
    RETURN: "Devolución",
}

const MESES = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
]

export const getCurrentMes = () => getChileYYYYMMDD(new Date()).slice(0, 7)

export const isValidMes = (value?: string | null): value is string =>
    Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value))

export const isDiarioCategoria = (value?: string | null): value is DiarioCategoria =>
    Boolean(value && Object.prototype.hasOwnProperty.call(CATEGORIA_LABELS, value))

export const formatMesLabel = (mes: string) => {
    const [year, month] = mes.split("-").map(Number)
    if (!year || !month || month < 1 || month > 12) return mes
    return `${MESES[month - 1]} ${year}`
}
