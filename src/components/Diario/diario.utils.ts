import type { DiarioCategoria, DiarioDireccion, DiarioOrigen } from "@/interfaces/reports/IDiario"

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

export const getCurrentMes = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

export const formatMesLabel = (mes: string) => {
    const [year, month] = mes.split("-").map(Number)
    if (!year || !month || month < 1 || month > 12) return mes
    return `${MESES[month - 1]} ${year}`
}
