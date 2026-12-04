"use client"

import { useEffect, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { pdf } from "@react-pdf/renderer"
import { createActivoFijo, deleteActivoFijo, updateActivoFijo } from "@/actions/reports/activosFijos"
import { getPreBalance, upsertPreBalanceDatos } from "@/actions/reports/getPreBalance"
import { formatCLP } from "@/components/Expenses/expenses.utils"
import { PreBalancePdfDocument } from "@/components/PreBalance/PreBalancePdfDocument"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { IFixedAsset, IPreBalance, IUpsertPreBalanceDatos } from "@/interfaces/reports/IPreBalance"
import type { IStore } from "@/interfaces/stores/IStore"
import { resolveAccessibleStoreID } from "@/lib/store-access"
import { useTienda } from "@/stores/tienda.store"
import { getChileYYYYMMDD } from "@/utils/chile-date"
import { AlertTriangle, Download, Edit, Loader2, Plus, Scale, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { ANIO_OPTIONS, DATOS_PERIODO_FIELDS, getCurrentAnio, isValidAnio } from "./pre-balance.utils"

type Tab = "tab1" | "tab2"

interface PreBalanceClientProps {
    initialAnio: number
    initialStoreId: string
    stores: IStore[]
    loadError?: string
}

const ALL_STORES = "all"

const parseMonto = (value: string): number | undefined => {
    const trimmed = value.trim()
    if (trimmed === "") return undefined
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : undefined
}

export default function PreBalanceClient({ initialAnio, initialStoreId, stores, loadError }: PreBalanceClientProps) {
    const router = useRouter()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const [isNavigating, startTransition] = useTransition()
    const setStoreSelected = useTienda((state) => state.setStoreSelected)
    const anioParam = searchParams.get("anio")
    const requestedStoreID = searchParams.get("storeID") ?? initialStoreId
    const anio = isValidAnio(anioParam) ? Number(anioParam) : initialAnio || getCurrentAnio()
    const storeId = requestedStoreID === ALL_STORES
        ? ALL_STORES
        : resolveAccessibleStoreID(requestedStoreID, stores) || ALL_STORES
    const [activeTab, setActiveTab] = useState<Tab>("tab1")
    const [reloadKey, setReloadKey] = useState(0)
    const [data, setData] = useState<IPreBalance | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [datosContext, setDatosContext] = useState<{ anio: number; storeId: string } | null>(null)
    const [datosForm, setDatosForm] = useState<Record<string, string>>({})
    const [isSavingDatos, setIsSavingDatos] = useState(false)
    const isEditingDatos = datosContext?.anio === anio && datosContext.storeId === storeId
    const [isAssetDialogOpen, setIsAssetDialogOpen] = useState(false)
    const [editingAsset, setEditingAsset] = useState<IFixedAsset | null>(null)
    const [assetForm, setAssetForm] = useState({
        descripcion: "",
        valorOriginal: "",
        depAnual: "20",
        vidaUtilMeses: "",
        storeId: "",
    })
    const [isSavingAsset, setIsSavingAsset] = useState(false)
    const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)

    const updateFilters = (updates: { anio?: number; storeID?: string }) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set("anio", String(updates.anio ?? anio))
        params.set("storeID", updates.storeID ?? storeId)

        startTransition(() => {
            router.replace(`${pathname}?${params.toString()}`, { scroll: false })
        })
    }

    const refreshPreBalance = () => setReloadKey((current) => current + 1)

    useEffect(() => {
        setStoreSelected(stores.find((store) => store.storeID === storeId) ?? null)
    }, [storeId, stores, setStoreSelected])

    useEffect(() => {
        setDatosContext(null)
        setDatosForm({})
    }, [anio, storeId])

    useEffect(() => {
        let active = true
        const loadPreBalance = async () => {
            setIsLoading(true)
            setData(null)
            setError(null)
            try {
                const response = await getPreBalance(anio, storeId === ALL_STORES ? undefined : storeId)
                if (active) setData(response)
            } catch (fetchError) {
                if (!active) return
                console.error("PreBalanceClient: error fetching pre-balance", fetchError)
                setError(
                    "No fue posible cargar el Pre-Balance. El endpoint aún no está disponible en el servidor (PR #35 del back sin unir o migraciones pendientes).",
                )
            } finally {
                if (active) setIsLoading(false)
            }
        }
        loadPreBalance()
        return () => {
            active = false
        }
    }, [anio, storeId, reloadKey])

    const storeName = (id: string) => stores.find((store) => store.storeID === id)?.name ?? id
    const selectedStoreName =
        storeId === ALL_STORES ? undefined : stores.find((store) => store.storeID === storeId)?.name

    const openDatosForm = () => {
        if (!data || isLoading || isNavigating) return
        setDatosForm({
            capitalSocial: String(data.datos.capitalSocial),
            remanenteIvaAnterior: String(data.datos.remanenteIvaAnterior),
            utilidadesAcumuladas: String(data.datos.utilidadesAcumuladas),
            clientes: String(data.datos.clientes),
            proveedores: String(data.datos.proveedores),
            honorariosAdicionales: String(data.datos.honorariosAdicionales),
            reservas: String(data.datos.reservas),
        })
        setDatosContext({ anio, storeId })
    }

    const handleSaveDatos = async () => {
        if (!isEditingDatos || !datosContext || isSavingDatos || isLoading || isNavigating) return

        const payload: IUpsertPreBalanceDatos = {
            anio: datosContext.anio,
            ...(datosContext.storeId !== ALL_STORES ? { storeId: datosContext.storeId } : {}),
        }
        for (const field of DATOS_PERIODO_FIELDS) {
            const rawValue = datosForm[field.key]?.trim() ?? ""
            const value = rawValue === "" ? 0 : parseMonto(rawValue)
            if (value === undefined || (field.key !== "utilidadesAcumuladas" && value < 0)) {
                toast.error(`${field.label}: ingresa un monto válido`)
                return
            }
            payload[field.key] = value
        }
        setIsSavingDatos(true)
        try {
            await upsertPreBalanceDatos(payload)
            toast.success("Datos del período guardados correctamente")
            setDatosContext((current) => current === datosContext ? null : current)
            refreshPreBalance()
        } catch (saveError) {
            toast.error(saveError instanceof Error ? saveError.message : "No se pudieron guardar los datos del período")
        } finally {
            setIsSavingDatos(false)
        }
    }

    const openAssetDialog = (asset?: IFixedAsset) => {
        if (asset) {
            setEditingAsset(asset)
            setAssetForm({
                descripcion: asset.descripcion,
                valorOriginal: String(asset.valorOriginal),
                depAnual: String(asset.depAnual),
                vidaUtilMeses: asset.vidaUtilMeses ? String(asset.vidaUtilMeses) : "",
                storeId: asset.storeId,
            })
        } else {
            setEditingAsset(null)
            setAssetForm({
                descripcion: "",
                valorOriginal: "",
                depAnual: "20",
                vidaUtilMeses: "",
                storeId: storeId === ALL_STORES ? stores[0]?.storeID ?? "" : storeId,
            })
        }
        setConfirmingDeleteId(null)
        setIsAssetDialogOpen(true)
    }

    const handleSaveAsset = async () => {
        const valorOriginal = parseMonto(assetForm.valorOriginal)
        const depAnual = parseMonto(assetForm.depAnual)
        const vidaUtilMeses = parseMonto(assetForm.vidaUtilMeses)
        if (!assetForm.descripcion.trim()) {
            toast.error("La descripción es obligatoria")
            return
        }
        if (valorOriginal === undefined || valorOriginal < 0) {
            toast.error("El valor original debe ser un monto válido")
            return
        }
        if (depAnual === undefined || depAnual < 0 || depAnual > 100) {
            toast.error("El % de depreciación anual debe estar entre 0 y 100")
            return
        }
        if (!assetForm.storeId) {
            toast.error("Elige la tienda del activo fijo")
            return
        }
        setIsSavingAsset(true)
        try {
            if (editingAsset) {
                await updateActivoFijo(editingAsset.id, {
                    descripcion: assetForm.descripcion.trim(),
                    valorOriginal,
                    depAnual,
                    ...(vidaUtilMeses ? { vidaUtilMeses } : {}),
                })
                toast.success("Activo fijo actualizado correctamente")
            } else {
                await createActivoFijo({
                    storeId: assetForm.storeId,
                    descripcion: assetForm.descripcion.trim(),
                    valorOriginal,
                    depAnual,
                    ...(vidaUtilMeses ? { vidaUtilMeses } : {}),
                })
                toast.success("Activo fijo creado correctamente")
            }
            setIsAssetDialogOpen(false)
            setEditingAsset(null)
            refreshPreBalance()
        } catch (saveError) {
            toast.error(saveError instanceof Error ? saveError.message : "No se pudo guardar el activo fijo")
        } finally {
            setIsSavingAsset(false)
        }
    }

    const handleDeleteAsset = async (asset: IFixedAsset) => {
        try {
            await deleteActivoFijo(asset.id)
            toast.success("Activo fijo eliminado correctamente")
            setConfirmingDeleteId(null)
            refreshPreBalance()
        } catch (deleteError) {
            toast.error(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar el activo fijo")
        }
    }

    const handleDownloadPdf = async () => {
        if (!data) return
        setIsDownloadingPdf(true)
        try {
            const blob = await pdf(
                <PreBalancePdfDocument data={data} storeName={selectedStoreName} />,
            ).toBlob()
            const url = URL.createObjectURL(blob)
            const link = document.createElement("a")
            link.href = url
            link.download = `PreBalance_${data.anio}_${getChileYYYYMMDD(new Date())}.pdf`
            link.click()
            URL.revokeObjectURL(url)
        } catch (downloadError) {
            toast.error(
                downloadError instanceof Error ? downloadError.message : "No se pudo descargar el PDF del Pre-Balance.",
            )
        } finally {
            setIsDownloadingPdf(false)
        }
    }

    const tab1 = data?.tab1
    const tab2 = data?.tab2
    const fiscal = data?.fiscal
    const activeCuadrado = activeTab === "tab1" ? tab1?.cuadrado : tab2?.cuadrado
    const activeDescuadre = activeTab === "tab1" ? tab1?.descuadre : tab2?.descuadre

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
                                <Scale className="h-5 w-5 text-amber-600" />
                                <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Pre-Balance</h1>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Balance anual de gestión y de trabajo, con datos del período y activos fijos.
                            </p>
                        </div>
                        <div className="flex flex-col items-start gap-2 lg:items-end">
                            {data && activeCuadrado !== undefined && (
                                <Badge
                                    variant="outline"
                                    className={
                                        activeCuadrado
                                            ? "border-green-300 bg-green-50 text-green-800"
                                            : "border-amber-300 bg-amber-50 text-amber-800"
                                    }
                                >
                                    {activeCuadrado
                                        ? "✓ Balance cuadrado"
                                        : `⚠ Descuadre estimado: ${formatCLP(activeDescuadre ?? 0)}`}
                                </Badge>
                            )}
                            <Button
                                type="button"
                                onClick={handleDownloadPdf}
                                disabled={!data || isDownloadingPdf || isLoading}
                                className="bg-violet-700 text-white hover:bg-violet-800"
                            >
                                {isDownloadingPdf ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Download className="mr-2 h-4 w-4" />
                                )}
                                Descargar PDF
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-3 border-b border-slate-200 p-5 dark:border-slate-700 lg:flex-row lg:items-center">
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
                    <div className="flex gap-2 lg:ml-auto">
                        <Button
                            type="button"
                            variant={activeTab === "tab1" ? "default" : "outline"}
                            onClick={() => setActiveTab("tab1")}
                        >
                            Pre-Balance de Gestión
                        </Button>
                        <Button
                            type="button"
                            variant={activeTab === "tab2" ? "default" : "outline"}
                            onClick={() => setActiveTab("tab2")}
                        >
                            Balance de Trabajo
                        </Button>
                    </div>
                </div>
            </section>

            {isLoading || isNavigating ? (
                <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-16 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <Loader2 className="mr-3 h-6 w-6 animate-spin text-amber-500" />
                    <span className="text-sm text-slate-500 dark:text-slate-400">Cargando Pre-Balance...</span>
                </div>
            ) : error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                    {error}
                </div>
            ) : data ? (
                <div className="space-y-5">
                    {data.advertencias.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                            <p className="flex items-center gap-2 font-semibold">
                                <AlertTriangle className="h-4 w-4" /> Estimación: partes del balance aún no tienen datos
                            </p>
                            <ul className="mt-2 list-disc pl-5">
                                {data.advertencias.map((advertencia) => (
                                    <li key={advertencia}>{advertencia}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {fiscal && (
                        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    PPM estimado {data.anio}
                                </p>
                                <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                    {formatCLP(fiscal.ppmEstimado)}
                                </p>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    {fiscal.ppmPorcentaje !== null
                                        ? `Tasa ${fiscal.ppmPorcentaje}% sobre ventas brutas`
                                        : "Tasas distintas por tienda"}
                                </p>
                                {fiscal.ppmPorTienda.length > 1 && (
                                    <ul className="mt-2 space-y-1 text-sm text-slate-500 dark:text-slate-400">
                                        {fiscal.ppmPorTienda.map((item) => (
                                            <li key={item.storeId}>
                                                {storeName(item.storeId)}: {item.ppmPorcentaje}% ·{" "}
                                                {formatCLP(item.ppmEstimado)}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <p className="mt-2 text-xs text-slate-400">
                                    La tasa se edita en Configuración → Mark-up, Impuestos &amp; Reservas.
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Provisión Primera Categoría
                                </p>
                                <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                    {formatCLP(fiscal.primeraCategoria.provision)}
                                </p>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    Tasa {fiscal.primeraCategoria.tasa}% sobre utilidad neta{" "}
                                    {formatCLP(fiscal.primeraCategoria.base)}
                                </p>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">IVA</p>
                                <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                                    {fiscal.ivaPorcentaje}%
                                </p>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    Tasa fija del IVA en Chile.
                                </p>
                            </div>
                        </section>
                    )}

                    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 dark:border-slate-700 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                    Datos del período · {data.anio}
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-slate-300">
                                    Se ingresan una vez por año fiscal.
                                    {!data.datos.guardado && " Mostrando valores por defecto (sin guardar)."}
                                </p>
                            </div>
                            {!isEditingDatos && (
                                <Button type="button" onClick={openDatosForm}>
                                    ✓ Ingresar Información
                                </Button>
                            )}
                        </div>
                        {isEditingDatos ? (
                            <div className="grid gap-4 p-5 sm:grid-cols-2">
                                {DATOS_PERIODO_FIELDS.map((field) => (
                                    <label
                                        key={field.key}
                                        className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                                    >
                                        {field.label}
                                        {field.key === "utilidadesAcumuladas" ? (
                                            <Input
                                                type="number"
                                                value={datosForm[field.key] ?? ""}
                                                onChange={(event) =>
                                                    setDatosForm((current) => ({
                                                        ...current,
                                                        [field.key]: event.target.value,
                                                    }))
                                                }
                                                placeholder="0"
                                            />
                                        ) : (
                                            <CurrencyInput
                                                value={datosForm[field.key] ?? ""}
                                                onValueChange={(value) =>
                                                    setDatosForm((current) => ({ ...current, [field.key]: value }))
                                                }
                                                placeholder="0"
                                            />
                                        )}
                                        <span className="text-[11px] font-normal normal-case text-slate-400">
                                            {field.hint}
                                        </span>
                                    </label>
                                ))}
                                <div className="flex gap-2 sm:col-span-2">
                                    <Button type="button" onClick={handleSaveDatos} disabled={isSavingDatos}>
                                        {isSavingDatos ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                        Guardar
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setDatosContext(null)}
                                        disabled={isSavingDatos}
                                    >
                                        Cancelar
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <Table>
                                <TableBody>
                                    {DATOS_PERIODO_FIELDS.map((field) => (
                                        <TableRow key={field.key}>
                                            <TableCell className="font-medium">
                                                {field.label}
                                                <span className="block text-xs font-normal text-slate-400">
                                                    {field.hint}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {formatCLP(data.datos[field.key])}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </section>

                    {activeTab === "tab1" && tab1 && (
                        <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                    Pre-Balance de Gestión · {data.anio}
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-slate-300">
                                    Activos, pasivos y patrimonio neto. El Capital Social se deriva
                                    (Activos − Pasivos − Utilidades), así que este tab siempre cuadra.
                                </p>
                            </div>
                            <div className="grid gap-0 lg:grid-cols-2">
                                <div className="p-5">
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                                        Activos
                                    </h3>
                                    <Table>
                                        <TableBody>
                                            <TableRow>
                                                <TableCell className="font-medium">Inventario (a costo)</TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.activos.inventario)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">
                                                    Otros activos corrientes
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.activos.otros)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">Total activo corriente</TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.activos.totalCorriente)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">
                                                    Activos fijos (valor libro)
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.activos.activosFijos)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">
                                                    Total activo no corriente
                                                </TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.activos.totalNoCorriente)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">Intangibles</TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.activos.intangibles)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">Total activos</TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.activos.total)}
                                                </TableCell>
                                            </TableRow>
                                        </TableBody>
                                    </Table>
                                </div>
                                <div className="border-t border-slate-200 p-5 dark:border-slate-700 lg:border-l lg:border-t-0">
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                                        Pasivos y patrimonio
                                    </h3>
                                    <Table>
                                        <TableBody>
                                            <TableRow>
                                                <TableCell className="font-medium">Cuentas por pagar</TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.pasivos.cuentasPorPagar)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">
                                                    Créditos bancarios (≤ 12 meses)
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.pasivos.creditosCortoPlazo)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">Total pasivo corriente</TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.pasivos.totalCorriente)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">
                                                    Créditos bancarios (&gt; 12 meses)
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.pasivos.creditosLargoPlazo)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">
                                                    Total pasivo no corriente
                                                </TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.pasivos.totalNoCorriente)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">Total pasivos</TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.pasivos.total)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">
                                                    Utilidades retenidas
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.patrimonio.utilidadesRetenidas)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">Reservas</TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.patrimonio.reservas)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-medium">
                                                    Capital Social (derivado)
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatCLP(tab1.patrimonio.capitalSocial)}
                                                </TableCell>
                                            </TableRow>
                                            <TableRow>
                                                <TableCell className="font-bold">Total patrimonio neto</TableCell>
                                                <TableCell className="text-right font-bold">
                                                    {formatCLP(tab1.patrimonio.total)}
                                                </TableCell>
                                            </TableRow>
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        </section>
                    )}

                    {activeTab === "tab2" && tab2 && (
                        <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                            <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                    Balance de Trabajo Estimado · {data.anio}
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-slate-300">
                                    Estimación para revisión con tu contador. Este balance no reemplaza la contabilidad
                                    formal ni los estados financieros auditados.
                                </p>
                            </div>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Cuenta</TableHead>
                                        <TableHead className="text-right">Inventario Activo</TableHead>
                                        <TableHead className="text-right">Inventario Pasivo</TableHead>
                                        <TableHead className="text-right">Resultado Pérdida</TableHead>
                                        <TableHead className="text-right">Resultado Ganancia</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {(
                                        [
                                            ["ACTIVO", tab2.activo, 0],
                                            ["PASIVO Y PATRIMONIO", tab2.pasivo, 1],
                                            ["RESULTADO PÉRDIDA", tab2.perdida, 2],
                                            ["RESULTADO GANANCIA", tab2.ganancia, 3],
                                        ] as const
                                    ).map(([title, rows, columna]) => (
                                        <>
                                            <TableRow key={title}>
                                                <TableCell colSpan={5} className="bg-slate-50 font-bold dark:bg-slate-900">
                                                    {title}
                                                </TableCell>
                                            </TableRow>
                                            {rows.map((row) => (
                                                <TableRow key={row.concepto}>
                                                    <TableCell className="font-medium">{row.concepto}</TableCell>
                                                    {[0, 1, 2, 3].map((index) => (
                                                        <TableCell key={index} className="text-right">
                                                            {index === columna ? formatCLP(row.monto) : "—"}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            ))}
                                        </>
                                    ))}
                                    <TableRow>
                                        <TableCell className="font-bold">Utilidad / Pérdida del ejercicio</TableCell>
                                        <TableCell className="text-right">—</TableCell>
                                        <TableCell className="text-right">—</TableCell>
                                        <TableCell className="text-right">—</TableCell>
                                        <TableCell className="text-right font-bold">
                                            {formatCLP(tab2.totales.utilidadEjercicio)}
                                        </TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-bold">SUMAS IGUALES</TableCell>
                                        <TableCell className="text-right font-bold">
                                            {formatCLP(tab2.sumasIguales.izquierda)}
                                        </TableCell>
                                        <TableCell className="text-right font-bold">
                                            {formatCLP(tab2.sumasIguales.derecha)}
                                        </TableCell>
                                        <TableCell className="text-right">—</TableCell>
                                        <TableCell className="text-right">—</TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                            {tab2.totales.gastosRechazados > 0 && (
                                <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
                                    Gastos rechazados del año (no deducibles, no entran en la pérdida):{" "}
                                    {formatCLP(tab2.totales.gastosRechazados)}
                                </p>
                            )}
                        </section>
                    )}

                    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 dark:border-slate-700 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">Activos fijos</h2>
                                <p className="text-sm text-slate-500 dark:text-slate-300">
                                    Depreciación lineal: dep. año = valor original × % anual; valor libro = valor
                                    original − dep. año.
                                </p>
                            </div>
                            <Button type="button" onClick={() => openAssetDialog()}>
                                <Plus className="mr-2 h-4 w-4" /> Agregar activo fijo
                            </Button>
                        </div>
                        {data.activosFijos.length === 0 ? (
                            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                                No hay activos fijos registrados para esta tienda.
                            </p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Descripción</TableHead>
                                        <TableHead className="text-right">Valor original</TableHead>
                                        <TableHead className="text-right">% Dep. anual</TableHead>
                                        <TableHead className="text-right">Dep. año</TableHead>
                                        <TableHead className="text-right">Valor libro</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.activosFijos.map((asset) => (
                                        <TableRow key={asset.id}>
                                            <TableCell className="font-medium">
                                                {asset.descripcion}
                                                {asset.vidaUtilMeses ? (
                                                    <span className="block text-xs font-normal text-slate-400">
                                                        Vida útil: {asset.vidaUtilMeses} meses
                                                    </span>
                                                ) : null}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {formatCLP(asset.valorOriginal)}
                                            </TableCell>
                                            <TableCell className="text-right">{asset.depAnual}%</TableCell>
                                            <TableCell className="text-right">{formatCLP(asset.depAnio)}</TableCell>
                                            <TableCell className="text-right font-bold">
                                                {formatCLP(asset.valorLibro)}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openAssetDialog(asset)}
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                    </Button>
                                                    {confirmingDeleteId === asset.id ? (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="destructive"
                                                                onClick={() => handleDeleteAsset(asset)}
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
                                                            onClick={() => setConfirmingDeleteId(asset.id)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </section>
                </div>
            ) : null}

            <Dialog
                open={isAssetDialogOpen}
                onOpenChange={(open) => {
                    setIsAssetDialogOpen(open)
                    if (!open) setEditingAsset(null)
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {editingAsset ? "Editar activo fijo" : "Agregar activo fijo"}
                        </DialogTitle>
                        <DialogDescription>
                            Depreciación lineal. El % sugerido es 20 (33 para 3 años, como en la maqueta).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-2">
                        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Descripción
                            <Input
                                value={assetForm.descripcion}
                                onChange={(event) =>
                                    setAssetForm((current) => ({ ...current, descripcion: event.target.value }))
                                }
                                placeholder="Estanterías y exhibidores"
                            />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Tienda
                            <Select
                                value={assetForm.storeId}
                                onValueChange={(value) =>
                                    setAssetForm((current) => ({ ...current, storeId: value }))
                                }
                                disabled={Boolean(editingAsset)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Elige la tienda" />
                                </SelectTrigger>
                                <SelectContent>
                                    {stores.map((store) => (
                                        <SelectItem key={store.storeID} value={store.storeID}>
                                            {store.name ?? store.storeID}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Valor original
                            <CurrencyInput
                                value={assetForm.valorOriginal}
                                onValueChange={(value) =>
                                    setAssetForm((current) => ({ ...current, valorOriginal: value }))
                                }
                                placeholder="0"
                            />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            % Dep. anual
                            <Input
                                type="number"
                                min={0}
                                max={100}
                                value={assetForm.depAnual}
                                onChange={(event) =>
                                    setAssetForm((current) => ({ ...current, depAnual: event.target.value }))
                                }
                            />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Vida útil en meses (opcional)
                            <Input
                                type="number"
                                min={1}
                                value={assetForm.vidaUtilMeses}
                                onChange={(event) =>
                                    setAssetForm((current) => ({ ...current, vidaUtilMeses: event.target.value }))
                                }
                                placeholder="60"
                            />
                        </label>
                    </div>
                    <div className="flex gap-2">
                        <Button type="button" onClick={handleSaveAsset} disabled={isSavingAsset}>
                            {isSavingAsset ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Guardar
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsAssetDialogOpen(false)}
                            disabled={isSavingAsset}
                        >
                            Cancelar
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}
