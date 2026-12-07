"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { getIncomeStatement } from "@/actions/reports/getIncomeStatement"
import { formatCLP } from "@/components/Expenses/expenses.utils"
import { ANIO_OPTIONS, getCurrentAnio, isValidAnio } from "@/components/PreBalance/pre-balance.utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { IIncomeStatement } from "@/interfaces/reports/IIncomeStatement"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"
import { useTienda } from "@/stores/tienda.store"
import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    Calculator,
    Clock3,
    FileText,
    Landmark,
    Loader2,
    Scale,
    TrendingUp,
} from "lucide-react"
import {
    buildAmortizationSchedule,
    buildComparativePeriods,
    formatVariation,
    getAnnualMetrics,
    type ComparativeMode,
    type PeriodMetrics,
} from "./informes.utils"

interface InformesClientProps {
    initialAnio: number
    initialStoreId: string
    stores: IStore[]
    loadError?: string
}

const ALL_STORES = "all"

const parseNumber = (value: string): number => {
    const parsed = Number(value.replace(",", "."))
    return Number.isFinite(parsed) ? parsed : Number.NaN
}

const variationClassName = (actual: number, anterior: number, invert = false): string => {
    if (actual === anterior) return "text-slate-500 dark:text-slate-400"
    const isPositive = invert ? actual < anterior : actual > anterior
    return isPositive ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"
}

function MetricSummary({
    label,
    actual,
    anterior,
    anio,
    invertVariation = false,
}: {
    label: string
    actual: number
    anterior: number
    anio: number
    invertVariation?: boolean
}) {
    return (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
            <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">{formatCLP(actual)}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {anio - 1}: {formatCLP(anterior)} ·{" "}
                <span className={`font-semibold ${variationClassName(actual, anterior, invertVariation)}`}>
                    {formatVariation(actual, anterior)}
                </span>
            </p>
        </div>
    )
}

function ComparativeCells({
    actual,
    anterior,
    invertVariation = false,
}: {
    actual: number
    anterior: number
    invertVariation?: boolean
}) {
    return (
        <>
            <TableCell className="text-right font-medium">{formatCLP(actual)}</TableCell>
            <TableCell className="text-right text-slate-500 dark:text-slate-400">{formatCLP(anterior)}</TableCell>
            <TableCell
                className={`text-right font-semibold ${variationClassName(actual, anterior, invertVariation)}`}
            >
                {formatVariation(actual, anterior)}
            </TableCell>
        </>
    )
}

export default function InformesClient({ initialAnio, initialStoreId, stores, loadError }: InformesClientProps) {
    const router = useRouter()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const [isNavigating, startTransition] = useTransition()
    const setStoreSelected = useTienda((state) => state.setStoreSelected)
    const anioParam = searchParams.get("anio")
    const requestedStoreID = searchParams.get("storeID") ?? initialStoreId
    const anio = isValidAnio(anioParam) ? Number(anioParam) : initialAnio || getCurrentAnio()
    const storeId =
        requestedStoreID === ALL_STORES
            ? ALL_STORES
            : resolveAccessibleStoreID(requestedStoreID, stores) || ALL_STORES

    const [comparativeMode, setComparativeMode] = useState<ComparativeMode>("trimestres")
    const [actualStatement, setActualStatement] = useState<IIncomeStatement | null>(null)
    const [previousStatement, setPreviousStatement] = useState<IIncomeStatement | null>(null)
    const [isLoadingComparative, setIsLoadingComparative] = useState(true)
    const [comparativeError, setComparativeError] = useState<string | null>(null)

    const [amortizationAmount, setAmortizationAmount] = useState("1000000")
    const [amortizationRate, setAmortizationRate] = useState("12")
    const [amortizationMonths, setAmortizationMonths] = useState("12")

    const updateFilters = (updates: { anio?: number; storeID?: string }) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set("anio", String(updates.anio ?? anio))
        params.set("storeID", updates.storeID ?? storeId)
        startTransition(() => {
            router.replace(`${pathname}?${params.toString()}`, { scroll: false })
        })
    }

    useEffect(() => {
        setStoreSelected(stores.find((store) => store.storeID === storeId) ?? null)
    }, [storeId, stores, setStoreSelected])

    useEffect(() => {
        let active = true
        const loadComparative = async () => {
            setIsLoadingComparative(true)
            setActualStatement(null)
            setPreviousStatement(null)
            setComparativeError(null)
            try {
                const selectedStoreId = storeId === ALL_STORES ? undefined : storeId
                const [actual, previous] = await Promise.all([
                    getIncomeStatement(anio, selectedStoreId),
                    getIncomeStatement(anio - 1, selectedStoreId),
                ])
                if (!active) return
                setActualStatement(actual)
                setPreviousStatement(previous)
            } catch (fetchError) {
                if (!active) return
                console.error("InformesClient: error fetching income statement comparative", fetchError)
                setComparativeError(
                    "No fue posible cargar la comparativa. El endpoint de Estado de Resultados no respondió; revisa la conexión con el servidor e intenta recargar la página.",
                )
            } finally {
                if (active) setIsLoadingComparative(false)
            }
        }
        loadComparative()
        return () => {
            active = false
        }
    }, [anio, storeId])

    const comparativePeriods = useMemo(
        () =>
            actualStatement && previousStatement
                ? buildComparativePeriods(actualStatement, previousStatement, comparativeMode)
                : [],
        [actualStatement, previousStatement, comparativeMode],
    )
    const annualActual: PeriodMetrics | null = actualStatement ? getAnnualMetrics(actualStatement) : null
    const annualPrevious: PeriodMetrics | null = previousStatement ? getAnnualMetrics(previousStatement) : null

    const amortizationSchedule = useMemo(
        () =>
            buildAmortizationSchedule(
                parseNumber(amortizationAmount),
                parseNumber(amortizationRate),
                parseNumber(amortizationMonths),
            ),
        [amortizationAmount, amortizationRate, amortizationMonths],
    )

    const preBalanceHref = `/home/pre-balance?anio=${anio}&storeID=${encodeURIComponent(storeId)}`
    const selectedStoreName =
        storeId === ALL_STORES ? "Todas las tiendas" : stores.find((store) => store.storeID === storeId)?.name

    return (
        <div className="space-y-5">
            {loadError && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                    {loadError}
                </div>
            )}

            <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                        Finanzas
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                        <FileText className="h-5 w-5 text-pink-600" />
                        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Informes</h1>
                    </div>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                        Concentrador de informes financieros de {selectedStoreName ?? "la tienda seleccionada"}.
                    </p>
                </div>

                <div className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center">
                    <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Año
                        <Select
                            value={String(anio)}
                            onValueChange={(value) => updateFilters({ anio: Number(value) })}
                            disabled={isNavigating}
                        >
                            <SelectTrigger className="w-full lg:w-40">
                                <SelectValue placeholder="Año" />
                            </SelectTrigger>
                            <SelectContent>
                                {ANIO_OPTIONS.map((option) => (
                                    <SelectItem key={option} value={String(option)}>
                                        {option}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Tienda
                        <Select
                            value={storeId}
                            onValueChange={(value) => updateFilters({ storeID: value })}
                            disabled={isNavigating}
                        >
                            <SelectTrigger className="w-full lg:w-56">
                                <SelectValue placeholder="Todas las tiendas" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_STORES}>Todas las tiendas</SelectItem>
                                {stores.map((store) => (
                                    <SelectItem key={store.storeID} value={store.storeID}>
                                        {store.name ?? store.storeID}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </label>
                </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <Scale className="h-7 w-7 text-amber-600" />
                    <h2 className="mt-3 text-lg font-bold text-slate-950 dark:text-white">Pre-Balance</h2>
                    <p className="mt-1 flex-1 text-sm text-slate-500 dark:text-slate-300">
                        Activos, Pasivos y Patrimonio Neto
                    </p>
                    <Button asChild className="mt-5 self-start">
                        <Link href={preBalanceHref}>
                            Ver informe <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                    </Button>
                </article>

                <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <BarChart3 className="h-7 w-7 text-green-600" />
                    <h2 className="mt-3 text-lg font-bold text-slate-950 dark:text-white">
                        Estado de Resultados Comparado
                    </h2>
                    <p className="mt-1 flex-1 text-sm text-slate-500 dark:text-slate-300">
                        Trimestres y semestres {anio - 1} vs {anio}
                    </p>
                    <Button asChild className="mt-5 self-start">
                        <a href="#estado-resultados-comparado">
                            Ver comparativa <ArrowRight className="ml-2 h-4 w-4" />
                        </a>
                    </Button>
                </article>

                <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <Calculator className="h-7 w-7 text-violet-600" />
                    <h2 className="mt-3 text-lg font-bold text-slate-950 dark:text-white">Tabla de Amortización</h2>
                    <p className="mt-1 flex-1 text-sm text-slate-500 dark:text-slate-300">
                        Desglose cuota por cuota · Sistema Francés
                    </p>
                    <Button asChild className="mt-5 self-start">
                        <a href="#tabla-amortizacion">
                            Ver tabla <ArrowRight className="ml-2 h-4 w-4" />
                        </a>
                    </Button>
                </article>

                <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 opacity-80 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div className="flex items-start justify-between gap-3">
                        <TrendingUp className="h-7 w-7 text-slate-500" />
                        <Badge variant="outline" className="border-slate-300 text-slate-600 dark:text-slate-300">
                            <Clock3 className="mr-1 h-3 w-3" /> Próximamente
                        </Badge>
                    </div>
                    <h2 className="mt-3 text-lg font-bold text-slate-950 dark:text-white">Flujo de Caja Proyectado</h2>
                    <p className="mt-1 flex-1 text-sm text-slate-500 dark:text-slate-300">Proyección 6–12 meses</p>
                    <Button type="button" variant="outline" disabled className="mt-5 self-start">
                        Próximamente
                    </Button>
                </article>

                <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 opacity-80 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div className="flex items-start justify-between gap-3">
                        <Landmark className="h-7 w-7 text-slate-500" />
                        <Badge variant="outline" className="border-slate-300 text-slate-600 dark:text-slate-300">
                            <Clock3 className="mr-1 h-3 w-3" /> Próximamente
                        </Badge>
                    </div>
                    <h2 className="mt-3 text-lg font-bold text-slate-950 dark:text-white">Informe de Pasivos</h2>
                    <p className="mt-1 flex-1 text-sm text-slate-500 dark:text-slate-300">
                        Resumen de deudas y vencimientos
                    </p>
                    <Button type="button" variant="outline" disabled className="mt-5 self-start">
                        Próximamente
                    </Button>
                </article>
            </section>

            <section
                id="estado-resultados-comparado"
                className="scroll-mt-24 rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
                <div className="flex flex-col gap-3 border-b border-slate-200 p-5 dark:border-slate-700 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                            Estado de Resultados Comparado · {anio - 1} vs {anio}
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-300">
                            Ingresos de ventas y órdenes de compra, gastos y resultado neto por período.
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant={comparativeMode === "trimestres" ? "default" : "outline"}
                            onClick={() => setComparativeMode("trimestres")}
                        >
                            Trimestres
                        </Button>
                        <Button
                            type="button"
                            variant={comparativeMode === "semestres" ? "default" : "outline"}
                            onClick={() => setComparativeMode("semestres")}
                        >
                            Semestres
                        </Button>
                    </div>
                </div>

                {isLoadingComparative || isNavigating ? (
                    <div className="flex items-center justify-center py-16">
                        <Loader2 className="mr-3 h-6 w-6 animate-spin text-green-600" />
                        <span className="text-sm text-slate-500 dark:text-slate-400">Cargando comparativa...</span>
                    </div>
                ) : comparativeError ? (
                    <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                        <p className="flex items-center gap-2 font-semibold">
                            <AlertTriangle className="h-4 w-4" /> Error al cargar el informe
                        </p>
                        <p className="mt-1">{comparativeError}</p>
                    </div>
                ) : annualActual && annualPrevious ? (
                    <div className="space-y-5 p-5">
                        <div className="grid gap-4 md:grid-cols-3">
                            <MetricSummary
                                label={`Ingresos ${anio}`}
                                actual={annualActual.ingresos}
                                anterior={annualPrevious.ingresos}
                                anio={anio}
                            />
                            <MetricSummary
                                label={`Gastos ${anio}`}
                                actual={annualActual.gastos}
                                anterior={annualPrevious.gastos}
                                anio={anio}
                                invertVariation
                            />
                            <MetricSummary
                                label={`Resultado ${anio}`}
                                actual={annualActual.resultado}
                                anterior={annualPrevious.resultado}
                                anio={anio}
                            />
                        </div>

                        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                            <Table className="min-w-[1120px]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Período</TableHead>
                                        <TableHead className="text-right">Ingresos {anio}</TableHead>
                                        <TableHead className="text-right">Ingresos {anio - 1}</TableHead>
                                        <TableHead className="text-right">Var.</TableHead>
                                        <TableHead className="text-right">Gastos {anio}</TableHead>
                                        <TableHead className="text-right">Gastos {anio - 1}</TableHead>
                                        <TableHead className="text-right">Var.</TableHead>
                                        <TableHead className="text-right">Resultado {anio}</TableHead>
                                        <TableHead className="text-right">Resultado {anio - 1}</TableHead>
                                        <TableHead className="text-right">Var.</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {comparativePeriods.map((period) => (
                                        <TableRow key={period.id}>
                                            <TableCell className="font-semibold">{period.label}</TableCell>
                                            <ComparativeCells
                                                actual={period.actual.ingresos}
                                                anterior={period.anterior.ingresos}
                                            />
                                            <ComparativeCells
                                                actual={period.actual.gastos}
                                                anterior={period.anterior.gastos}
                                                invertVariation
                                            />
                                            <ComparativeCells
                                                actual={period.actual.resultado}
                                                anterior={period.anterior.resultado}
                                            />
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <p className="text-xs text-slate-400">
                            La variación se calcula contra el mismo período del año anterior. Si el año anterior fue
                            cero y el actual no, se muestra “—”.
                        </p>
                    </div>
                ) : null}
            </section>

            <section
                id="tabla-amortizacion"
                className="scroll-mt-24 rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
                <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-950 dark:text-white">Tabla de Amortización</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-300">
                        Calculadora de cuota fija con sistema francés. La tasa anual nominal se divide en 12 meses.
                    </p>
                </div>

                <div className="space-y-5 p-5">
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="space-y-2">
                            <Label htmlFor="amortization-amount">Monto del crédito</Label>
                            <CurrencyInput
                                id="amortization-amount"
                                value={amortizationAmount}
                                onValueChange={setAmortizationAmount}
                                placeholder="1.000.000"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="amortization-rate">Tasa anual (%)</Label>
                            <Input
                                id="amortization-rate"
                                type="number"
                                min="0"
                                step="0.01"
                                value={amortizationRate}
                                onChange={(event) => setAmortizationRate(event.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="amortization-months">Plazo (meses)</Label>
                            <Input
                                id="amortization-months"
                                type="number"
                                min="1"
                                max="600"
                                step="1"
                                value={amortizationMonths}
                                onChange={(event) => setAmortizationMonths(event.target.value)}
                            />
                        </div>
                    </div>

                    {amortizationSchedule ? (
                        <>
                            <div className="grid gap-4 md:grid-cols-3">
                                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        Cuota mensual
                                    </p>
                                    <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                        {formatCLP(amortizationSchedule.cuotaMensual)}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        Total intereses
                                    </p>
                                    <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                        {formatCLP(amortizationSchedule.totalIntereses)}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        Total pagado
                                    </p>
                                    <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                        {formatCLP(amortizationSchedule.totalPagado)}
                                    </p>
                                </div>
                            </div>

                            <div className="max-h-[520px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Cuota</TableHead>
                                            <TableHead className="text-right">Pago</TableHead>
                                            <TableHead className="text-right">Interés</TableHead>
                                            <TableHead className="text-right">Capital</TableHead>
                                            <TableHead className="text-right">Saldo</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {amortizationSchedule.rows.map((row) => (
                                            <TableRow key={row.cuota}>
                                                <TableCell className="font-medium">{row.cuota}</TableCell>
                                                <TableCell className="text-right">{formatCLP(row.pago)}</TableCell>
                                                <TableCell className="text-right">{formatCLP(row.interes)}</TableCell>
                                                <TableCell className="text-right">{formatCLP(row.capital)}</TableCell>
                                                <TableCell className="text-right">{formatCLP(row.saldo)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                            <p className="text-xs text-slate-400">
                                Montos redondeados a pesos enteros; la última cuota ajusta el saldo a cero.
                            </p>
                        </>
                    ) : (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                            Ingresa un monto mayor que cero, una tasa anual desde 0% y un plazo entre 1 y 600 meses.
                        </div>
                    )}
                </div>
            </section>
        </div>
    )
}
