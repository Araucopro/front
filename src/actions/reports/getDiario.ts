"use server"

import { API_URL } from "@/lib/enviroments"
import { fetcher } from "@/lib/fetcher"
import type { IDiario } from "@/interfaces/reports/IDiario"

const MES_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Obtiene el Diario Contable de un mes.
 * GET /reports/diario?mes=YYYY-MM&storeId=&categoria=
 * (endpoint nuevo del PR #31 del back; ver README del borrador).
 * Ojo: el parámetro de la API es `storeId`, no `storeID`.
 */
export const getDiario = async (mes: string, storeId?: string, categoria?: string): Promise<IDiario> => {
    try {
        if (!MES_REGEX.test(mes)) {
            throw new Error("El mes debe tener el formato YYYY-MM")
        }
        const params = new URLSearchParams()
        params.set("mes", mes)
        if (storeId) {
            params.set("storeId", storeId)
        }
        if (categoria) {
            params.set("categoria", categoria)
        }
        return await fetcher<IDiario>(`${API_URL}/reports/diario?${params.toString()}`)
    } catch (error) {
        throw new Error("Error fetching diario", { cause: error })
    }
}
