import type { IStore, MarkupMayoristaPreset, TaxRegime } from "@/interfaces/stores/IStore"
import type { IUser } from "@/interfaces/users/IUser"
import type { IUserStoreRelation } from "@/interfaces/common/IUserStoreRelation"
import { pickArray, pickFirst } from "./normalize-helpers"

type RawRelation = {
    userStoreID?: string
    role?: string
    createdAt?: string
    updatedAt?: string
    user?: IUser | null
    store?: IStore | null
    User?: IUser | null
    Store?: IStore | null
}

type RawUser = {
    userID?: string
    id?: string
    tenantID?: string
    name?: string
    email?: string
    role?: IUser["role"]
    roleID?: string
    status?: IUser["status"]
    password?: string
    userImg?: string | null
    phone?: string | null
    sessionVersion?: number
    createdAt?: string
    updatedAt?: string
    userStores?: RawRelation[]
    Stores?: IStore[]
}

type RawStore = {
    storeID?: string
    tenantID?: string
    name?: string
    storeImg?: string | null
    location?: string
    rut?: string
    phone?: string
    address?: string
    city?: string
    email?: string
    type?: IStore["type"]
    isCentralStore?: boolean
    requireClientForSale?: boolean
    allowNegativeStock?: boolean
    hasOpenfacturaKey?: boolean
    giro?: string
    acteco?: string
    cdgSIISucur?: string
    businessName?: string
    isAdminStore?: boolean
    markup?: string
    // Columnas decimales: el back puede devolverlas como número o string.
    ppmRate?: number | string | null
    markupGeneral?: number | string | null
    markupMayoristaMin?: number | string | null
    markupMayoristaMax?: number | string | null
    markupMayoristaPreset?: string | null
    taxRegime?: string | null
    primeraCategoriaRate?: number | string | null
    role?: string
    createdAt?: string
    updatedAt?: string
    StoreProduct?: IStore["StoreProduct"]
    userStores?: RawRelation[]
    Users?: IUser[]
}

const normalizeRelation = (relation: RawRelation): IUserStoreRelation => ({
    userStoreID: relation.userStoreID ?? "",
    role: relation.role,
    createdAt: relation.createdAt ?? "",
    updatedAt: relation.updatedAt ?? "",
    user: pickFirst(relation.user, relation.User) ?? null,
    store: pickFirst(relation.store, relation.Store) ?? null,
})

export const normalizeUser = (raw: RawUser): IUser => {
    const userStores = pickArray(raw.userStores).map(normalizeRelation)
    const stores = pickFirst(raw.Stores, userStores.map((relation) => relation.store).filter((store): store is IStore => Boolean(store))) ?? []

    return {
        userID: raw.userID ?? raw.id ?? "",
        tenantID: raw.tenantID,
        name: raw.name ?? "",
        email: raw.email ?? "",
        role: raw.role ?? "admin",
        roleID: raw.roleID,
        status: raw.status,
        password: raw.password ?? "",
        userImg: raw.userImg ?? null,
        phone: raw.phone ?? null,
        sessionVersion: raw.sessionVersion,
        createdAt: raw.createdAt ?? "",
        updatedAt: raw.updatedAt ?? "",
        userStores,
        Stores: stores,
    }
}

const toNullableNumber = (value: number | string | null | undefined): number | null => {
    if (value === null || value === undefined || value === "") return null
    const parsed = typeof value === "number" ? value : Number(value)
    return Number.isFinite(parsed) ? parsed : null
}

const MARKUP_MAYORISTA_PRESETS: MarkupMayoristaPreset[] = ["retail", "supermercado", "ferreteria", "otros"]
const TAX_REGIMES: TaxRegime[] = ["pro_pyme_general", "semi_integrado", "pro_pyme_transparente"]

const toMarkupMayoristaPreset = (value: string | null | undefined): MarkupMayoristaPreset | null =>
    MARKUP_MAYORISTA_PRESETS.includes(value as MarkupMayoristaPreset) ? (value as MarkupMayoristaPreset) : null

const toTaxRegime = (value: string | null | undefined): TaxRegime | null =>
    TAX_REGIMES.includes(value as TaxRegime) ? (value as TaxRegime) : null

export const normalizeStore = (raw: RawStore): IStore => {
    const userStores = pickArray(raw.userStores).map(normalizeRelation)
    const users = pickFirst(raw.Users, userStores.map((relation) => relation.user).filter((user): user is IUser => Boolean(user))) ?? []

    return {
        storeID: raw.storeID ?? "",
        tenantID: raw.tenantID,
        name: raw.name ?? "",
        storeImg: raw.storeImg ?? null,
        location: raw.location ?? "",
        rut: raw.rut ?? "",
        phone: raw.phone ?? "",
        address: raw.address ?? "",
        city: raw.city ?? "",
        email: raw.email ?? "",
        type: raw.type,
        isCentralStore: raw.isCentralStore,
        requireClientForSale: raw.requireClientForSale ?? false,
        allowNegativeStock: raw.allowNegativeStock ?? false,
        hasOpenfacturaKey: raw.hasOpenfacturaKey ?? false,
        giro: raw.giro,
        acteco: raw.acteco,
        cdgSIISucur: raw.cdgSIISucur,
        businessName: raw.businessName,
        isAdminStore: raw.isAdminStore,
        markup: raw.markup,
        ppmRate: toNullableNumber(raw.ppmRate),
        markupGeneral: toNullableNumber(raw.markupGeneral),
        markupMayoristaMin: toNullableNumber(raw.markupMayoristaMin),
        markupMayoristaMax: toNullableNumber(raw.markupMayoristaMax),
        markupMayoristaPreset: toMarkupMayoristaPreset(raw.markupMayoristaPreset),
        taxRegime: toTaxRegime(raw.taxRegime),
        primeraCategoriaRate: toNullableNumber(raw.primeraCategoriaRate),
        role: raw.role,
        createdAt: raw.createdAt ?? "",
        updatedAt: raw.updatedAt ?? "",
        StoreProduct: raw.StoreProduct,
        userStores,
        Users: users,
    }
}
