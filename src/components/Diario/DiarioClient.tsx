"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { approveExpense } from "@/actions/expenses/approveExpense"
import { deleteExpense } from "@/actions/expenses/deleteExpense"
import { getExpenseById } from "@/actions/expenses/getExpenseById"
import { getDiario } from "@/actions/reports/getDiario"
import ExpenseDialog from "@/components/Expenses/ExpenseDialog"
import { formatCLP } from "@/components/Expenses/expenses.utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { IExpense } from "@/interfaces/expenses/IExpense"
import type { DiarioCategoria, IDiario, IDiarioMovimiento } from "@/interfaces/reports/IDiario"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"
import { useTienda } from "@/stores/tienda.store"
import { Edit, Loader2, Receipt, Search, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
    CATEGORIA_LABELS,
    DIRECCION_LABELS,
    ORIGEN_LABELS,
    formatMesLabel,
    getCurrentMes,
    isDiarioCategoria,
    isValidMes,
} from "./diario.utils"

type CategoriaFilter = DiarioCategoria | "ALL"

interface DiarioClientProps {
    initialMes: string
    initialStoreId: string
    stores: IStore[]
    loadError?: string
}

const ALL_STORES = "all"
const ALL_CATEGORIES = "ALL"

export default function DiarioClient({ initialMes, initialStoreId, stores, loadError }: DiarioClientProps) {
    const router = useRouter()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const [isNavigating, startTransition] = useTransition()
    const setStoreSelected = useTienda((state) => state.setStoreSelected)
    const mesParam = searchParams.get("mes")
    const requestedStoreID = searchParams.get("storeID") ?? initialStoreId
    const categoriaParam = searchParams.get("categoria")
    const mes = isValidMes(mesParam) ? mesParam : initialMes || getCurrentMes()
    const storeId = requestedStoreID === ALL_STORES
        ? ALL_STORES
        : resolveAccessibleStoreID(requestedStoreID, stores) || ALL_STORES
    const categoria = isDiarioCategoria(categoriaParam) ? categoriaParam : ALL_CATEGORIES
    const [reloadKey, setReloadKey] = useState(0)
    const [search, setSearch] = useState("")
    const [data, setData] = useState<IDiario | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [approvingId, setApprovingId] = useState<string | null>(null)
    const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)
    const [editingExpense, setEditingExpense] = useState<IExpense | null>(null)
    const [isDialogOpen, setIsDialogOpen] = useState(false)

    const updateFilters = (updates: { mes?: string; storeID?: string; categoria?: CategoriaFilter }) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set("mes", updates.mes ?? mes)
        params.set("storeID", updates.storeID ?? storeId)
        const nextCategoria = updates.categoria ?? categoria
        if (nextCategoria === ALL_CATEGORIES) params.delete("categoria")
        else params.set("categoria", nextCategoria)

        startTransition(() => {
            router.replace(`${pathname}?${params.toString()}`, { scroll: false })
        })
    }

    const refreshDiario = () => setReloadKey((current) => current + 1)

    useEffect(() => {
        setStoreSelected(stores.find((store) => store.storeID === storeId) ?? null)
    }, [storeId, stores, setStoreSelected])

    useEffect(() => {
        let active = true
        const loadDiario = async () => {
            setIsLoading(true)
            setData(null)
            setError(null)
            try {
                const response = await getDiario(
                    mes,
                    storeId === ALL_STORES ? undefined : storeId,
                    categoria === ALL_CATEGORIES ? undefined : categoria,
                )
                if (active) setData(response)
            } catch (fetchError) {
                if (!active) return
                console.error("DiarioClient: error fetching diario", fetchError)
                setError("No fue posible cargar el Diario Contable. Intenta nuevamente.")
            } finally {
                if (active) setIsLoading(false)
            }
        }
        loadDiario()
        return () => {
            active = false
        }
    }, [mes, storeId, categoria, reloadKey])

    const filteredMovements = useMemo(() => {
        const query = search.trim().toLowerCase()
        const movements = data?.movimientos ?? []
        if (!query) return movements
        return movements.filter((movement) => {
            return (
                movement.origenDetalle.toLowerCase().includes(query) ||
                CATEGORIA_LABELS[movement.categoria].toLowerCase().includes(query) ||
                ORIGEN_LABELS[movement.origen].toLowerCase().includes(query) ||
                DIRECCION_LABELS[movement.direccion].toLowerCase().includes(query)
            )
        })
    }, [data, search])

    const totals = data?.totales

    const handleApprove = async (movement: IDiarioMovimiento) => {
        if (!movement.gastoId) return
        setApprovingId(movement.id)
        try {
            await approveExpense(movement.gastoId)
            toast.success("Gasto aprobado correctamente")
            refreshDiario()
        } catch (approveError) {
            toast.error(approveError instanceof Error ? approveError.message : "No se pudo aprobar el gasto")
        } finally {
            setApprovingId(null)
        }
    }

    const openEditDialog = async (movement: IDiarioMovimiento) => {
        if (!movement.gastoId) return
        try {
            const expense = await getExpenseById(movement.gastoId)
            setEditingExpense(expense)
            setIsDialogOpen(true)
            setConfirmingDeleteId(null)
        } catch (fetchError) {
            toast.error(fetchError instanceof Error ? fetchError.message : "No se pudo cargar el gasto para editarlo")
        }
    }

    const handleSaved = () => {
        setIsDialogOpen(false)
        setEditingExpense(null)
        refreshDiario()
    }

    const handleDelete = async (movement: IDiarioMovimiento) => {
        if (!movement.gastoId) return
        try {
            await deleteExpense(movement.gastoId)
            toast.success("Gasto eliminado correctamente")
            setConfirmingDeleteId(null)
            refreshDiario()
        } catch (deleteError) {
            toast.error(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar el gasto")
        }
    }

    return (
        <div className="space-y-5">
            {loadError && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                    {loadError}
                </div>
            )}

            <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                                Finanzas
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                                <Receipt className="h-5 w-5 text-cyan-600" />
                                <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Diario Contable</h1>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Movimientos del mes, agrupados por categoría, con aprobación de gastos.
                            </p>
                        </div>
                        {data && data.pendientesAprobacion > 0 && (
                            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                                {data.pendientesAprobacion} gasto(s) pendiente(s) de aprobación
                            </Badge>
                        )}
                    </div>
                </div>

                <div className="flex flex-col gap-3 border-b border-slate-200 p-5 dark:border-slate-700 lg:flex-row lg:items-center">
                    <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Mes
                        <Input
                            type="month"
                            value={mes}
                            onChange={(event) => {
                                if (isValidMes(event.target.value)) updateFilters({ mes: event.target.value })
                            }}
                            disabled={isNavigating}
                            className="w-full lg:w-48"
                        />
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
                    <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Categoría
                        <Select
                            value={categoria}
                            onValueChange={(value) => updateFilters({ categoria: value as CategoriaFilter })}
                            disabled={isNavigating}
                        >
                            <SelectTrigger className="w-full lg:w-64">
                                <SelectValue placeholder="Todas las categorías" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_CATEGORIES}>Todas las categorías</SelectItem>
                                {(Object.keys(CATEGORIA_LABELS) as DiarioCategoria[]).map((key) => (
                                    <SelectItem key={key} value={key}>
                                        {CATEGORIA_LABELS[key]}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </label>
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                            type="text"
                            placeholder="Buscar por detalle, categoría u origen..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className="pl-10"
                        />
                    </div>
                </div>
            </section>

            {isLoading || isNavigating ? (
                <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-16 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <Loader2 className="mr-3 h-6 w-6 animate-spin text-cyan-500" />
                    <span className="text-sm text-slate-500 dark:text-slate-400">Cargando Diario Contable...</span>
                </div>
            ) : error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                    {error}
                </div>
            ) : data ? (
                <div className="space-y-5">
                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ingresos</p>
                            <p className="mt-1 text-xl font-bold text-green-700 dark:text-green-400">
                                {formatCLP(totals?.ingresos ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Egresos</p>
                            <p className="mt-1 text-xl font-bold text-red-700 dark:text-red-400">
                                {formatCLP(totals?.egresos ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Neto del mes</p>
                            <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                {formatCLP(totals?.neto ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">IVA total</p>
                            <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                {formatCLP(totals?.totalIva ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Crédito fiscal
                            </p>
                            <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                {formatCLP(totals?.creditoFiscal ?? 0)}
                            </p>
                        </div>
                    </section>

                    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                        <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                Resumen por categoría · {formatMesLabel(data.mes)}
                            </h2>
                        </div>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Categoría</TableHead>
                                    <TableHead className="text-right">Movimientos</TableHead>
                                    <TableHead className="text-right">Total neto</TableHead>
                                    <TableHead className="text-right">IVA</TableHead>
                                    <TableHead className="text-right">Crédito fiscal</TableHead>
                                    <TableHead className="text-right">Aceptado</TableHead>
                                    <TableHead className="text-right">Rechazado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.resumen.map((item) => (
                                    <TableRow key={item.categoria}>
                                        <TableCell className="font-medium">{CATEGORIA_LABELS[item.categoria]}</TableCell>
                                        <TableCell className="text-right">{item.cantidadMovimientos}</TableCell>
                                        <TableCell className="text-right">{formatCLP(item.total)}</TableCell>
                                        <TableCell className="text-right">{formatCLP(item.totalIva)}</TableCell>
                                        <TableCell className="text-right">{formatCLP(item.creditoFiscal)}</TableCell>
                                        <TableCell className="text-right">{formatCLP(item.aceptado)}</TableCell>
                                        <TableCell className="text-right">{formatCLP(item.rechazado)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </section>

                    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                        <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                Movimientos · {filteredMovements.length} de {data.movimientos.length}
                            </h2>
                        </div>
                        {filteredMovements.length === 0 ? (
                            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                                No hay movimientos en este mes con los filtros actuales.
                            </p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Fecha</TableHead>
                                        <TableHead>Detalle</TableHead>
                                        <TableHead>Origen</TableHead>
                                        <TableHead>Categoría</TableHead>
                                        <TableHead>Dirección</TableHead>
                                        <TableHead className="text-right">Monto</TableHead>
                                        <TableHead className="text-right">IVA</TableHead>
                                        <TableHead>Aprobación</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredMovements.map((movement) => {
                                        const isExpense = movement.origen === "EXPENSE" && Boolean(movement.gastoId)
                                        const isPending = isExpense && movement.gastoAprobado === false
                                        const isApproved = isExpense && movement.gastoAprobado === true
                                        return (
                                            <TableRow key={movement.id}>
                                                <TableCell className="whitespace-nowrap">{movement.fecha}</TableCell>
                                                <TableCell className="font-medium">{movement.origenDetalle}</TableCell>
                                                <TableCell>{ORIGEN_LABELS[movement.origen]}</TableCell>
                                                <TableCell>{CATEGORIA_LABELS[movement.categoria]}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">
                                                        {DIRECCION_LABELS[movement.direccion]}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">{formatCLP(movement.monto)}</TableCell>
                                                <TableCell className="text-right">{formatCLP(movement.iva)}</TableCell>
                                                <TableCell>
                                                    {isApproved ? (
                                                        <Badge className="bg-green-600 text-white hover:bg-green-700">
                                                            Aprobado
                                                        </Badge>
                                                    ) : isPending ? (
                                                        <Badge variant="outline" className="border-amber-300 text-amber-800">
                                                            Pendiente
                                                        </Badge>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {isExpense ? (
                                                        <div className="flex justify-end gap-1">
                                                            {isPending && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    onClick={() => handleApprove(movement)}
                                                                    disabled={approvingId === movement.id}
                                                                    className="bg-green-600 text-white hover:bg-green-700"
                                                                >
                                                                    {approvingId === movement.id ? (
                                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                                    ) : (
                                                                        "Aprobar"
                                                                    )}
                                                                </Button>
                                                            )}
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => openEditDialog(movement)}
                                                            >
                                                                <Edit className="h-4 w-4" />
                                                            </Button>
                                                            {confirmingDeleteId === movement.id ? (
                                                                <>
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="destructive"
                                                                        onClick={() => handleDelete(movement)}
                                                                    >
                                                                        Confirmar
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        onClick={() => setConfirmingDeleteId(null)}
                                                                    >
                                                                        Cancelar
                                                                    </Button>
                                                                </>
                                                            ) : (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => setConfirmingDeleteId(movement.id)}
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        )
                                    })}
                                </TableBody>
                            </Table>
                        )}
                    </section>
                </div>
            ) : null}

            <ExpenseDialog
                open={isDialogOpen}
                onOpenChange={setIsDialogOpen}
                expense={editingExpense}
                stores={stores}
                defaultStoreID={storeId === ALL_STORES ? undefined : storeId}
                onSaved={handleSaved}
            />
        </div>
    )
}
