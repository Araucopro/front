import { IStore } from "../stores/IStore"
import { IUser } from "../users/IUser"
import type { IReturn } from "../returns/IReturn"
import type { PaymentMethodType } from "../cash-registers/ICashCatalogs"

// Para enviar una nueva venta desde el frontend
export type FmaPago = "1" | "2" | "3"
export type SaleType = "BOLETA" | "FACTURA" | "NOTA_VENTA"
export type ElectronicDocumentType = Exclude<SaleType, "NOTA_VENTA">
export type PaymentStatus =
    | "Pagado"
    | "Pendiente"
    | "Anulado"
    | "EMITIDA"
    | "CONVERTIDA"
    | "ANULADA"
    | "DEVUELTA"
    | "CORREGIDA"

export interface ISaleItemRequest {
    storeProductID: string
    quantity: number
}

export interface ISalePaymentRequest {
    paymentMethodID: string
    amount: number
    authorizationCode?: string
    transactionID?: string
    reference?: string
}

export interface ISaleReceiver {
    rut: string
    name: string
    email?: string
    address: string
    city: string
    giro: string
}

export interface ISaleRequest {
    saleType: SaleType
    fmaPago: FmaPago
    issueDate?: string
    receiver?: ISaleReceiver
    clientID?: string
    items: ISaleItemRequest[]
    cashRegisterID?: string
    payments?: ISalePaymentRequest[]
}

export type SalePaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED" | "REFUNDED"

export interface ISalePaymentMethod {
    paymentMethodID: string
    code: string
    name: string
    type: PaymentMethodType
}

export interface ISaleCommerce {
    origin: "WEB"
    paymentProvider: string
    isTest: boolean
    customerDetails?: {
        phone: string | null
        shipping: {
            street: string
            comuna: string
            region: string
            cost?: number
            carrier?: string
            serviceName?: string
        } | null
        notes: string | null
    }
}

export interface ISalePayment {
    paymentID: string
    paymentMethodID: string
    paymentMethod: ISalePaymentMethod | null
    amount: number
    status: SalePaymentStatus
    paidAt: string
    authorizationCode: string | null
    transactionID: string | null
    reference: string | null
}

export interface ISaleDte {
    dteDocumentID: string
    TOKEN: string
    FOLIO: number | null
    STATUS: string
    PDF?: string
    XML?: string
    WARNING: unknown[]
    saleID: string | null
}

export interface ISaleOperationResponse {
    sale: ISaleResponse
    dte: ISaleDte | null
}

export interface ISaleListFilters {
    saleType?: SaleType
    status?: "EMITIDA" | "CONVERTIDA" | "ANULADA" | "DEVUELTA" | "CORREGIDA"
    from?: string
    to?: string
    page?: number
    limit?: number
}

export interface ISaleListMeta {
    page: number
    limit: number
    total: number
}

export interface ISaleListResponse {
    sales: ISaleResponse[]
    meta: ISaleListMeta
}

export interface IUpdateSaleStatus {
    status: PaymentStatus
}

// Para representar un producto vendido
export interface IProductSold {
    storeProductID: string
    quantitySold: number
}

// Variación de producto dentro de una venta (tal como la devuelve el API)
export interface IVariationInSale {
    variationID: string
    productID: string
    sku: string
    color: string
    size: string
    createdAt: string
    updatedAt: string
}

export interface ISaleProduct {
    saleItemID: string
    saleProductID: string
    saleID: string
    variationID: string
    storeProductID?: string
    productName?: string
    variation: IVariationInSale
    unitPrice: number | string
    subtotal: number | string
    quantitySold: number
    createdAt: string
    updatedAt: string
}

// Para representar una venta que viene desde el backend (respuesta)
export interface ISaleResponse {
    saleID: string
    storeID: string
    total: number
    subtotal?: number
    discount?: number
    netTotal?: number
    taxTotal?: number
    status: PaymentStatus
    createdAt: string
    fmaPago?: FmaPago
    payments: ISalePayment[]
    commerce?: ISaleCommerce | null
    /** Compatibilidad temporal con ventas antiguas previas a payments[]. */
    paymentType?: string
    saleType?: SaleType
    folio?: number | null
    issueDate?: string
    manualDiscount?: number
    receiver?: ISaleReceiver | null
    dte?: ISaleDte | null
    Store: IStore
    SaleProducts: ISaleProduct[]
    Return: ISaleReturn | null
    Returns: IReturn[]
}

export interface IsaleProductReturned {
    returnItemID: string
    returnID: string
    storeProductID?: string
    saleProductID?: string
    variationID?: string
    returnedQuantity: number
    unitPrice: string
    createdAt: string
    updatedAt: string
}

export interface ISaleReturn {
    returnID: string
    saleID: string
    clientEmail: string
    reason: string
    type: "DEVOLUCION" | "GARANTIA"
    processedBy: string
    additionalNotes: string
    createdAt: string
    updatedAt: string
    User: IUser
    ProductAnulations: IsaleProductReturned[]
}

export type ISendSaleReturn = Omit<ISaleReturn, "returnID" | "createdAt" | "updatedAt" | "User" | "saleID"> & {
    returnedProducts?: {
        storeProductID?: string
        saleProductID?: string
        variationID?: string
        quantity: number
    }[]
}
