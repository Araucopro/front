// Tipos del Pre-Balance anual — espejo del PreBalanceDto del back (PR #35,
// Araucopro/desi-backend-nest, GET /reports/prebalance).
// Contrato verificado por lectura directa del DTO en la rama feat/pre-balance
// del back (src/reports/dto/pre-balance.dto.ts y pre-balance-datos.dto.ts).

export interface IPreBalanceFila {
    concepto: string
    monto: number
}

export interface IPreBalanceTab1Activos {
    inventario: number
    otros: number
    totalCorriente: number
    activosFijos: number
    totalNoCorriente: number
    intangibles: number
    total: number
}

export interface IPreBalanceTab1Pasivos {
    cuentasPorPagar: number
    creditosCortoPlazo: number
    totalCorriente: number
    creditosLargoPlazo: number
    totalNoCorriente: number
    total: number
}

export interface IPreBalanceTab1Patrimonio {
    utilidadesRetenidas: number
    reservas: number
    capitalSocial: number
    total: number
}

export interface IPreBalanceTab1 {
    activos: IPreBalanceTab1Activos
    pasivos: IPreBalanceTab1Pasivos
    patrimonio: IPreBalanceTab1Patrimonio
    descuadre: number
    cuadrado: boolean
}

export interface IPreBalanceTab2Totales {
    activo: number
    pasivo: number
    perdida: number
    ganancia: number
    utilidadEjercicio: number
    gastosRechazados: number
}

export interface IPreBalanceTab2Sumas {
    izquierda: number
    derecha: number
}

export interface IPreBalanceTab2 {
    activo: IPreBalanceFila[]
    pasivo: IPreBalanceFila[]
    perdida: IPreBalanceFila[]
    ganancia: IPreBalanceFila[]
    totales: IPreBalanceTab2Totales
    sumasIguales: IPreBalanceTab2Sumas
    descuadre: number
    cuadrado: boolean
}

export interface IPreBalancePpmTienda {
    storeId: string
    ppmPorcentaje: number
    ventasBrutas: number
    ppmEstimado: number
}

export interface IPreBalancePrimeraCategoria {
    tasa: number
    base: number
    provision: number
}

export interface IPreBalanceFiscal {
    ppmPorcentaje: number | null
    ppmPorTienda: IPreBalancePpmTienda[]
    ppmEstimado: number
    primeraCategoria: IPreBalancePrimeraCategoria
    ivaPorcentaje: number
}

export interface IPreBalanceDatos {
    anio: number
    storeId?: string | null
    capitalSocial: number
    remanenteIvaAnterior: number
    utilidadesAcumuladas: number
    clientes: number
    proveedores: number
    honorariosAdicionales: number
    reservas: number
    guardado: boolean
}

export interface IUpsertPreBalanceDatos {
    anio: number
    storeId?: string
    capitalSocial?: number
    remanenteIvaAnterior?: number
    utilidadesAcumuladas?: number
    clientes?: number
    proveedores?: number
    honorariosAdicionales?: number
    reservas?: number
}

export interface IFixedAsset {
    id: string
    storeId: string
    descripcion: string
    valorOriginal: number
    depAnual: number
    depAnio: number
    valorLibro: number
    vidaUtilMeses?: number | null
}

export interface ICreateFixedAsset {
    storeId: string
    descripcion: string
    valorOriginal: number
    depAnual: number
    vidaUtilMeses?: number
}

export interface IUpdateFixedAsset {
    descripcion?: string
    valorOriginal?: number
    depAnual?: number
    vidaUtilMeses?: number
}

export interface IPreBalance {
    anio: number
    storeId?: string
    datos: IPreBalanceDatos
    activosFijos: IFixedAsset[]
    tab1: IPreBalanceTab1
    tab2: IPreBalanceTab2
    fiscal: IPreBalanceFiscal
    advertencias: string[]
}
