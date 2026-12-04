"use server"

import { API_URL } from "@/lib/enviroments"
import { fetcher } from "@/lib/fetcher"
import type { IPreBalance, IPreBalanceDatos, IUpsertPreBalanceDatos } from "@/interfaces/reports/IPreBalance"

const ANIO_REGEX = /^\d{4}$/

const assertAnio = (anio: number) => {
    if (!ANIO_REGEX.test(String(anio)) || anio < 2000 || anio > 2100) {
        throw new Error("El año debe ser un año válido entre 2000 y 2100")
    }
}

/**
 * Obtiene el Pre-Balance anual completo (Tab 1, Tab 2, datos del período,
 * activos fijos y provisiones fiscales).
 * GET /reports/prebalance?anio=YYYY&storeId=
 * (endpoint nuevo del PR #35 del back; ver README del borrador).
 * Ojo: el parámetro de la API es `storeId`, no `storeID`.
 */
export const getPreBalance = async (anio: number, storeId?: string): Promise<IPreBalance> => {
    try {
        assertAnio(anio)
        const params = new URLSearchParams()
        params.set("anio", String(anio))
        if (storeId) {
            params.set("storeId", storeId)
        }
        return await fetcher<IPreBalance>(`${API_URL}/reports/prebalance?${params.toString()}`)
    } catch (error) {
        throw new Error("Error fetching pre-balance", { cause: error })
    }
}

/**
 * Obtiene solo los datos del período de un año.
 * GET /reports/prebalance/datos?anio=YYYY&storeId=
 */
export const getPreBalanceDatos = async (anio: number, storeId?: string): Promise<IPreBalanceDatos> => {
    try {
        assertAnio(anio)
        const params = new URLSearchParams()
        params.set("anio", String(anio))
        if (storeId) {
            params.set("storeId", storeId)
        }
        return await fetcher<IPreBalanceDatos>(`${API_URL}/reports/prebalance/datos?${params.toString()}`)
    } catch (error) {
        throw new Error("Error fetching datos del período", { cause: error })
    }
}

/**
 * Crea o actualiza los datos del período (parcial: solo los campos enviados).
 * PUT /reports/prebalance/datos
 */
export const upsertPreBalanceDatos = async (payload: IUpsertPreBalanceDatos): Promise<IPreBalanceDatos> => {
    try {
        assertAnio(payload.anio)
        return await fetcher<IPreBalanceDatos>(`${API_URL}/reports/prebalance/datos`, {
            method: "PUT",
            body: JSON.stringify(payload),
        })
    } catch (error) {
        throw new Error("Error guardando datos del período", { cause: error })
    }
}
