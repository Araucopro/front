import type { IIncomeStatement } from "@/interfaces/reports/IIncomeStatement"

export type ComparativeMode = "trimestres" | "semestres"

export interface PeriodMetrics {
    ingresos: number
    gastos: number
    resultado: number
}

export interface ComparativePeriod {
    id: string
    label: string
    actual: PeriodMetrics
    anterior: PeriodMetrics
}

export interface AmortizationRow {
    cuota: number
    pago: number
    interes: number
    capital: number
    saldo: number
}

export interface AmortizationSchedule {
    cuotaMensual: number
    totalIntereses: number
    totalPagado: number
    rows: AmortizationRow[]
}

const PERIODS: Record<ComparativeMode, Array<{ id: string; label: string; months: number[] }>> = {
    trimestres: [
        { id: "q1", label: "Trimestre 1", months: [1, 2, 3] },
        { id: "q2", label: "Trimestre 2", months: [4, 5, 6] },
        { id: "q3", label: "Trimestre 3", months: [7, 8, 9] },
        { id: "q4", label: "Trimestre 4", months: [10, 11, 12] },
    ],
    semestres: [
        { id: "s1", label: "Semestre 1", months: [1, 2, 3, 4, 5, 6] },
        { id: "s2", label: "Semestre 2", months: [7, 8, 9, 10, 11, 12] },
    ],
}

const aggregateMonths = (statement: IIncomeStatement, months: number[]): PeriodMetrics =>
    months.reduce<PeriodMetrics>(
        (totals, monthNumber) => {
            const month = statement.months.find((item) => item.month === monthNumber)
            if (!month) return totals

            return {
                ingresos: totals.ingresos + month.salesIncome + month.purchaseOrdersIncome,
                gastos: totals.gastos + month.expenses,
                resultado: totals.resultado + month.net,
            }
        },
        { ingresos: 0, gastos: 0, resultado: 0 },
    )

export const buildComparativePeriods = (
    actual: IIncomeStatement,
    anterior: IIncomeStatement,
    mode: ComparativeMode,
): ComparativePeriod[] =>
    PERIODS[mode].map((period) => ({
        id: period.id,
        label: period.label,
        actual: aggregateMonths(actual, period.months),
        anterior: aggregateMonths(anterior, period.months),
    }))

export const getAnnualMetrics = (statement: IIncomeStatement): PeriodMetrics => ({
    ingresos: statement.totals.salesIncome + statement.totals.purchaseOrdersIncome,
    gastos: statement.totals.expenses,
    resultado: statement.totals.net,
})

export const formatVariation = (actual: number, anterior: number): string => {
    if (anterior === 0) return actual === 0 ? "0,0%" : "—"
    const variation = ((actual - anterior) / Math.abs(anterior)) * 100
    const sign = variation > 0 ? "+" : ""
    return `${sign}${variation.toLocaleString("es-CL", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    })}%`
}

export const buildAmortizationSchedule = (
    principal: number,
    annualRatePercent: number,
    months: number,
): AmortizationSchedule | null => {
    if (
        !Number.isFinite(principal) ||
        !Number.isFinite(annualRatePercent) ||
        !Number.isInteger(months) ||
        principal <= 0 ||
        annualRatePercent < 0 ||
        months <= 0 ||
        months > 600
    ) {
        return null
    }

    const monthlyRate = annualRatePercent / 100 / 12
    const exactPayment =
        monthlyRate === 0
            ? principal / months
            : (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months))
    const cuotaMensual = Math.ceil(exactPayment)

    let saldo = Math.round(principal)
    let totalIntereses = 0
    let totalPagado = 0
    const rows: AmortizationRow[] = []

    for (let cuota = 1; cuota <= months; cuota += 1) {
        const interes = Math.round(saldo * monthlyRate)
        const isLast = cuota === months
        const capital = isLast ? saldo : Math.min(saldo, Math.max(0, cuotaMensual - interes))
        const pago = capital + interes
        saldo = Math.max(0, saldo - capital)
        totalIntereses += interes
        totalPagado += pago
        rows.push({ cuota, pago, interes, capital, saldo })
    }

    return { cuotaMensual, totalIntereses, totalPagado, rows }
}
