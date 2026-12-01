import { getMyStores } from "@/actions/stores/getAllStores"
import DiarioClient from "@/components/Diario/DiarioClient"
import { getCurrentMes, isValidMes } from "@/components/Diario/diario.utils"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"

type DiarioPageProps = {
    searchParams?: Promise<{ mes?: string | string[]; storeID?: string | string[] }>
}

const parseParam = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)

export default async function DiarioPage({ searchParams }: DiarioPageProps) {
    const resolvedSearchParams = await searchParams
    const mesParam = parseParam(resolvedSearchParams?.mes)
    const requestedStoreID = parseParam(resolvedSearchParams?.storeID)

    const storesResult = await Promise.allSettled([getMyStores()])
    const stores: IStore[] = storesResult[0].status === "fulfilled" ? storesResult[0].value : []
    const loadError =
        storesResult[0].status === "rejected"
            ? "No se pudieron cargar las tiendas. Intenta recargar la página."
            : undefined

    const storeID = requestedStoreID === "all" ? "all" : resolveAccessibleStoreID(requestedStoreID, stores)
    const mes = isValidMes(mesParam) ? mesParam : getCurrentMes()

    return (
        <div className="mx-auto flex-1 px-4 py-2 sm:px-6 lg:px-8">
            <DiarioClient initialMes={mes} initialStoreId={storeID} stores={stores} loadError={loadError} />
        </div>
    )
}
