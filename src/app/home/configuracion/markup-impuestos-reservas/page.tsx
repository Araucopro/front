import { getMyStores } from "@/actions/stores/getAllStores"
import MarkupImpuestosReservasClient from "@/components/Configuracion/MarkupImpuestosReservasClient"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"

type MarkupImpuestosReservasPageProps = {
    searchParams?: Promise<{ storeID?: string | string[] }>
}

const parseParam = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)

export default async function MarkupImpuestosReservasPage({ searchParams }: MarkupImpuestosReservasPageProps) {
    const resolvedSearchParams = await searchParams
    const requestedStoreID = parseParam(resolvedSearchParams?.storeID)

    let stores: IStore[] = []
    let loadError: string | undefined
    try {
        stores = await getMyStores()
    } catch {
        loadError = "No se pudieron cargar las tiendas. Intenta recargar la página."
    }

    const storeID = resolveAccessibleStoreID(requestedStoreID, stores)
    const store = stores.find((item) => item.storeID === storeID) ?? null

    return (
        <div className="mx-auto flex-1 px-4 py-2 sm:px-6 lg:px-8">
            <MarkupImpuestosReservasClient stores={stores} initialStore={store} loadError={loadError} />
        </div>
    )
}
