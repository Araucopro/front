import { getMyStores } from "@/actions/stores/getAllStores"
import PreBalanceClient from "@/components/PreBalance/PreBalanceClient"
import { getCurrentAnio, isValidAnio } from "@/components/PreBalance/pre-balance.utils"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"

type PreBalancePageProps = {
    searchParams?: Promise<{ anio?: string | string[]; storeID?: string | string[] }>
}

const parseParam = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)

export default async function PreBalancePage({ searchParams }: PreBalancePageProps) {
    const resolvedSearchParams = await searchParams
    const anioParam = parseParam(resolvedSearchParams?.anio)
    const requestedStoreID = parseParam(resolvedSearchParams?.storeID)

    const storesResult = await Promise.allSettled([getMyStores()])
    const stores: IStore[] = storesResult[0].status === "fulfilled" ? storesResult[0].value : []
    const loadError =
        storesResult[0].status === "rejected"
            ? "No se pudieron cargar las tiendas. Intenta recargar la página."
            : undefined

    const storeID = requestedStoreID === "all" ? "all" : resolveAccessibleStoreID(requestedStoreID, stores)
    const anio = isValidAnio(anioParam) ? Number(anioParam) : getCurrentAnio()

    return (
        <div className="mx-auto flex-1 px-4 py-2 sm:px-6 lg:px-8">
            <PreBalanceClient initialAnio={anio} initialStoreId={storeID} stores={stores} loadError={loadError} />
        </div>
    )
}
