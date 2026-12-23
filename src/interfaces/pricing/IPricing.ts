export type PriceType = "list" | "cost"
export type DiscountType = "PERCENTAGE" | "FIXED_AMOUNT" | "FIXED_PRICE" | "BUY_X_GET_Y" | "SECOND_UNIT_PERCENTAGE" | "BUNDLE"
export type DiscountScope = "UNIT" | "TOTAL"
export type DiscountTargetScope = "VARIATION" | "STORE" | "PRODUCT" | "CATEGORY" | "BRAND" | "MODEL"
export type OfferSalesChannel = "PHYSICAL" | "ONLINE"

export interface IOfferOptions {
    stores: Array<{ storeID: string; name: string; onlineEnabled: boolean }>
    salesChannels: OfferSalesChannel[]
}

// ─── Actualización de precio ──────────────────────────────────────────────────

export interface IUpdatePricePayload {
    storeID: string
    variationID: string
    priceType: PriceType
    newPrice: number
    reason?: string
    changedBy?: string
}

export interface IUpdatePriceStoreProduct {
    storeProductID: string
    stock: number
    priceCost: number
    priceList: number
    createdAt: string
    updatedAt: string
}

export interface IUpdatePriceResponse {
    historyID: string
    storeProduct: IUpdatePriceStoreProduct
    priceType: PriceType
    oldPrice: number
    newPrice: number
    reason?: string | null
    effectiveDate: string
    changedBy?: string | null
}

// ─── Historial de precios ─────────────────────────────────────────────────────

export interface IPriceHistoryItem {
    historyID: string
    storeID: string
    variationID: string
    priceType: PriceType
    oldPrice: number
    newPrice: number
    reason?: string
    changedBy?: string
    createdAt?: string
    effectiveDate?: string
}

// ─── Ofertas especiales ───────────────────────────────────────────────────────

export interface ICreateOfferBundleItemPayload {
    storeProductID?: string
    productID?: string
    requiredQuantity: number
}

export interface ICreateOfferPayload {
    salesChannels?: OfferSalesChannel[]
    storeIDs?: string[]
    storeProductID?: string
    targetScope?: DiscountTargetScope
    storeID?: string
    productIDs?: string[]
    categoryID?: string
    includeSubcategories?: boolean
    brand?: string
    model?: string
    buyQuantity?: number
    payQuantity?: number
    priority?: number
    bundleItems?: ICreateOfferBundleItemPayload[]
    discountType: DiscountType
    value: number
    startDate: string
    description?: string
    endDate?: string
    isActive: boolean
    scope?: DiscountScope
    exclusive?: boolean
    allowBelowMargin?: boolean
}

export type IUpdateOfferPayload = Partial<ICreateOfferPayload>

export interface IOffer {
    salesChannels?: OfferSalesChannel[]
    storeIDs?: string[]
    productTargets?: Array<{ productID: string; product?: { productID: string; name: string } | null }>
    offerID: string
    storeProductID?: string | null
    targetScope?: DiscountTargetScope
    storeID?: string | null
    productID?: string | null
    productIDs?: string[]
    categoryID?: string | null
    includeSubcategories?: boolean
    brand?: string | null
    model?: string | null
    buyQuantity?: number | null
    payQuantity?: number | null
    priority?: number
    bundleItems?: ICreateOfferBundleItemPayload[]
    description?: string
    discountType: DiscountType
    value: number
    startDate: string
    endDate?: string
    isActive: boolean
    scope?: DiscountScope
    exclusive?: boolean
    allowBelowMargin?: boolean
    createdAt: string
    updatedAt: string
}

export interface ISpecialOfferStoreProductVariation {
    variationID: string
    sku?: string
    size?: string
    sizeNumber?: string
    color?: string
    product?: {
        productID: string
        name: string
        image?: string
        description?: string
    }
}

export interface ISpecialOfferStoreProductStore {
    storeID: string
    name: string
}

export interface ISpecialOfferStoreProduct {
    storeProductID: string
    priceList?: number
    priceCost?: number
    store?: ISpecialOfferStoreProductStore
    Store?: ISpecialOfferStoreProductStore
    variation?: ISpecialOfferStoreProductVariation
    variationID?: string
}

export interface ISpecialOffer extends Omit<IOffer, "storeProductID"> {
    storeProductID?: string
    storeProduct?: ISpecialOfferStoreProduct | null
    store?: ISpecialOfferStoreProductStore | null
    product?: ISpecialOfferStoreProductVariation["product"] | null
    category?: {
        categoryID: string
        name: string
    } | null
}

// ─── Price Check (precio final con oferta) ────────────────────────────────────

export interface IPriceCheck {
    storeProductID: string
    basePrice: number
    finalPrice: number
    discount?: number
    discountType?: DiscountType
    activeOffer?: IOffer
    hasActiveOffer: boolean
}

export interface ICalculateCartPayload {
    storeID: string
    items: Array<{ storeProductID: string; quantity: number }>
}

export interface ICartPricingItem {
    storeProductID: string
    quantity: number
    baseUnitPrice: number
    finalUnitPrice: number
    lineTotal: number
    discountsApplied: Array<{
        source: "AUTO" | "MANUAL"
        applied: boolean
        offerID?: string
        description?: string
        discountType?: DiscountType
        value?: number
    }>
}

export interface ICartPricing {
    items: ICartPricingItem[]
    totals: { subtotal: number; discount: number; total: number }
    pricingContext: { storeID?: string; pricingDate: string }
}
