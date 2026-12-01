import { API_URL } from "@/lib/enviroments"
import { fetcher } from "@/lib/fetcher"
import { normalizeExpense } from "@/lib/normalize-expense"
import { IExpense } from "@/interfaces/expenses/IExpense"

/**
 * Aprueba un gasto en el Diario Contable.
 * PATCH /expenses/:id/aprobar
 * (endpoint nuevo del PR #31 del back; idempotente, no toca montos ni el ledger).
 */
export const approveExpense = async (id: string): Promise<IExpense> => {
    const expense = await fetcher<unknown>(`${API_URL}/expenses/${id}/aprobar`, {
        method: "PATCH",
    })
    const normalized = normalizeExpense(expense)
    if (!normalized) throw new Error("No se pudo aprobar el gasto")
    return normalized
}
