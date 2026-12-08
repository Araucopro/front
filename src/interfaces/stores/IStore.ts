import type { IUser } from "../users/IUser"
import { IStoreProduct } from "./IStoreProduct"
import type { IUserStoreRelation } from "@/interfaces/common/IUserStoreRelation"

/** Preset de mark-up mayorista según rubro (Configuración → Mark-up, Impuestos & Reservas). */
export type MarkupMayoristaPreset = "retail" | "supermercado" | "ferreteria" | "otros"

/** Régimen tributario de la tienda para la provisión de Primera Categoría. */
export type TaxRegime = "pro_pyme_general" | "semi_integrado" | "pro_pyme_transparente"

export interface IStore {
    storeID: string
    tenantID?: string
    name: string
    storeImg: string | null
    location: string
    rut: string
    phone: string
    address: string
    city: string
    email: string
    type?: string
    isCentralStore?: boolean
    requireClientForSale: boolean
    allowNegativeStock: boolean
    hasOpenfacturaKey?: boolean
    giro?: string
    acteco?: string
    cdgSIISucur?: string
    businessName?: string
    /** @deprecated use isCentralStore */
    isAdminStore?: boolean
    /**
     * @deprecated Campo decorativo anterior: nunca se persistió en el back.
     * Se conserva solo por compatibilidad de lectura; el factor vigente es markupGeneral.
     */
    markup?: string
    /** PPM: % sobre ventas brutas. Null/ausente = default 1,0%. */
    ppmRate?: number | null
    /** Factor general sobre costo neto (Precio Plaza = costo neto × factor, con IVA). Null = default 2,2. */
    markupGeneral?: number | null
    /** Piso del mark-up mayorista. Null = piso del preset. */
    markupMayoristaMin?: number | null
    /** Techo del mark-up mayorista. Null = techo del preset. */
    markupMayoristaMax?: number | null
    markupMayoristaPreset?: MarkupMayoristaPreset | null
    taxRegime?: TaxRegime | null
    /** Tasa de Primera Categoría personalizada; null = tasa sugerida según régimen y año. */
    primeraCategoriaRate?: number | null
    role?: string
    createdAt: string
    updatedAt: string
    StoreProduct?: IStoreProduct
    userStores: IUserStoreRelation[]
    Users?: IUser[]
}

export interface ISetOpenfacturaKeyResponse {
    hasOpenfacturaKey: boolean
}
