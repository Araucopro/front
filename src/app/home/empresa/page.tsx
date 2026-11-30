import { getMyStores } from "@/actions/stores/getAllStores"
import EmpresaClient from "@/components/Empresa/EmpresaClient"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"

type EmpresaPageProps = {
    searchParams?: Promise<{ storeID?: string | string[] }>
}

const parseParam = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)

export default async function EmpresaPage({ searchParams }: EmpresaPageProps) {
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
            <EmpresaClient stores={stores} initialStore={store} loadError={loadError} />
        </div>
    )
}
