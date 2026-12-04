"use server"

import { API_URL } from "@/lib/enviroments"
import { fetcher } from "@/lib/fetcher"
import type { ICreateFixedAsset, IFixedAsset, IUpdateFixedAsset } from "@/interfaces/reports/IPreBalance"

/**
 * Lista los activos fijos con depreciación del año y valor libro.
 * GET /reports/prebalance/activos-fijos?storeId=
 * (endpoints nuevos del PR #35 del back; ver README del borrador).
 * Ojo: el parámetro de la API es `storeId`, no `storeID`.
 */
export const listActivosFijos = async (storeId?: string): Promise<IFixedAsset[]> => {
    try {
        const params = new URLSearchParams()
        if (storeId) {
            params.set("storeId", storeId)
        }
        const query = params.toString()
        return await fetcher<IFixedAsset[]>(`${API_URL}/reports/prebalance/activos-fijos${query ? `?${query}` : ""}`)
    } catch (error) {
        throw new Error("Error fetching activos fijos", { cause: error })
    }
}

/**
 * Crea un activo fijo.
 * POST /reports/prebalance/activos-fijos
 */
export const createActivoFijo = async (payload: ICreateFixedAsset): Promise<IFixedAsset> => {
    try {
        return await fetcher<IFixedAsset>(`${API_URL}/reports/prebalance/activos-fijos`, {
            method: "POST",
            body: JSON.stringify(payload),
        })
    } catch (error) {
        throw new Error("Error creando activo fijo", { cause: error })
    }
}

/**
 * Actualiza un activo fijo (parcial).
 * PATCH /reports/prebalance/activos-fijos/:id
 */
export const updateActivoFijo = async (id: string, payload: IUpdateFixedAsset): Promise<IFixedAsset> => {
    try {
        return await fetcher<IFixedAsset>(`${API_URL}/reports/prebalance/activos-fijos/${id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        })
    } catch (error) {
        throw new Error("Error actualizando activo fijo", { cause: error })
    }
}

/**
 * Elimina un activo fijo.
 * DELETE /reports/prebalance/activos-fijos/:id
 */
export const deleteActivoFijo = async (id: string): Promise<void> => {
    try {
        await fetcher<void>(`${API_URL}/reports/prebalance/activos-fijos/${id}`, {
            method: "DELETE",
        })
    } catch (error) {
        throw new Error("Error eliminando activo fijo", { cause: error })
    }
}
