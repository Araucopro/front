// Tipos del Diario Contable — espejo del DiarioDto del back (PR #31,
// Araucopro/desi-backend-nest, GET /reports/diario).
// Contrato verificado por lectura del README de implementación del back
// (~/workspace/arauco/diario-contable-implementacion/README.md §2).

export type DiarioCategoria =
    | "VENTA"
    | "COSTO_VENTA"
    | "COMPRA"
    | "GASTO_OPERACIONAL"
    | "GASTO_ADMINISTRATIVO"
    | "GASTO_FINANCIERO"

export type DiarioDireccion = "INGRESO" | "EGRESO"

export type DiarioOrigen = "DTE_DOCUMENT" | "PURCHASE_ORDER" | "EXPENSE" | "SALE_NOTE" | "RETURN"

export interface IDiarioResumenCategoria {
    categoria: DiarioCategoria
    cantidadMovimientos: number
    total: number
    totalIva: number
    creditoFiscal: number
    aceptado: number
    rechazado: number
}

export interface IDiarioTotales {
    ingresos: number
    egresos: number
    neto: number
    totalIva: number
    creditoFiscal: number
}

export interface IDiarioMovimiento {
    id: string
    fecha: string
    direccion: DiarioDireccion
    categoria: DiarioCategoria
    monto: number
    iva: number
    creditoFiscal: boolean
    aceptadoParaImpuestos: boolean
    origen: DiarioOrigen
    origenId: string
    origenDetalle: string
    gastoId?: string
    gastoAprobado?: boolean
}

export interface IDiario {
    mes: string
    storeId?: string
    resumen: IDiarioResumenCategoria[]
    totales: IDiarioTotales
    pendientesAprobacion: number
    movimientos: IDiarioMovimiento[]
}
