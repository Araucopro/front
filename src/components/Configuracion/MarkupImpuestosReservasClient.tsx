"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { getStoreById } from "@/actions/stores/getStoreById"
import { updateStore } from "@/actions/stores/updateStore"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import useQueryParams from "@/hooks/useQueryParams"
import type { IStore, MarkupMayoristaPreset, TaxRegime } from "@/interfaces/stores/IStore"
import {
    IVA_RATE,
    MARKUP_MAYORISTA_PRESETS,
    TAX_REGIMES,
    formatFactor,
    formatPercent,
    getMarkupMayoristaPreset,
    getSuggestedPrimeraCategoriaRate,
    getPricingConfigChanges,
    parseDecimalInput,
    resolvePricingConfig,
    toDecimalInput,
} from "@/lib/markup-impuestos-reservas"
import { Role } from "@/lib/userRoles"
import { useTienda } from "@/stores/tienda.store"
import { useAuth } from "@/stores/user.store"
import { toPrice } from "@/utils/priceFormat"
import { Landmark, Loader2, Percent, RotateCcw, Save, TrendingUp } from "lucide-react"
import { toast } from "sonner"

interface MarkupImpuestosReservasClientProps {
    stores: IStore[]
    initialStore: IStore | null
    loadError?: string
}

const EJEMPLO_COSTO_NETO = 10000

const isAdminRole = (role?: string | null) => {
    if (!role) return false
    const normalized = role.trim().toLowerCase().replace(/[\s-]+/g, "_")
    return normalized === Role.Admin || normalized === "tenant_admin"
}

export default function MarkupImpuestosReservasClient({
    stores,
    initialStore,
    loadError,
}: MarkupImpuestosReservasClientProps) {
    const router = useRouter()
    const pathname = usePathname()
    const { createQueryParam } = useQueryParams()
    const [isNavigating, startTransition] = useTransition()
    const { setStoreSelected, replaceStore } = useTienda()
    const { user } = useAuth()
    const [selectedStoreId, setSelectedStoreId] = useState(initialStore?.storeID ?? "")
    const [store, setStore] = useState<IStore | null>(initialStore)
    const [isLoadingStore, setIsLoadingStore] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)
    const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

    const [markupGeneral, setMarkupGeneral] = useState("")
    const [preset, setPreset] = useState<MarkupMayoristaPreset>("supermercado")
    const [piso, setPiso] = useState("")
    const [techo, setTecho] = useState("")
    const [ppmRate, setPpmRate] = useState("")
    const [taxRegime, setTaxRegime] = useState<TaxRegime>("pro_pyme_general")
    const [primeraCategoriaRate, setPrimeraCategoriaRate] = useState("")
    const [primeraEsPersonalizada, setPrimeraEsPersonalizada] = useState(false)

    const currentYear = new Date().getFullYear()
    const suggestedPrimeraRate = getSuggestedPrimeraCategoriaRate(taxRegime, currentYear)
    const presetConfig = getMarkupMayoristaPreset(preset)

    // Solo Admin edita (maqueta §5.11). Si el rol aún no cargó, el back autoriza igual.
    const canEdit = !user || isAdminRole(user.role) || isAdminRole(store?.role)
    const inputsDisabled = !canEdit || isSaving

    const fillForm = (next: IStore) => {
        const config = resolvePricingConfig(next)
        setMarkupGeneral(toDecimalInput(config.markupGeneral))
        setPreset(config.markupMayoristaPreset)
        setPiso(toDecimalInput(config.markupMayoristaMin))
        setTecho(toDecimalInput(config.markupMayoristaMax))
        setPpmRate(toDecimalInput(config.ppmRate, 2))
        setTaxRegime(config.taxRegime)
        setPrimeraCategoriaRate(toDecimalInput(config.primeraCategoriaRate, 2))
        setPrimeraEsPersonalizada(config.primeraCategoriaEsPersonalizada)
        setFormError(null)
        setSaveSuccess(null)
    }

    useEffect(() => {
        setStore(initialStore)
        setSelectedStoreId(initialStore?.storeID ?? "")
        if (initialStore) {
            fillForm(initialStore)
            setStoreSelected(initialStore)
        }
    }, [initialStore, setStoreSelected])

    const handleStoreChange = async (storeID: string) => {
        const next = stores.find((item) => item.storeID === storeID) ?? null
        if (!next) return
        setSelectedStoreId(storeID)
        setIsLoadingStore(true)
        try {
            const fresh = await getStoreById(storeID)
            setStore(fresh)
            fillForm(fresh)
            setStoreSelected(fresh)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "No se pudo cargar la tienda seleccionada")
            setStore(next)
            fillForm(next)
            setStoreSelected(next)
        } finally {
            startTransition(() => {
                router.replace(`${pathname}?${createQueryParam("storeID", storeID)}`, { scroll: false })
            })
            setIsLoadingStore(false)
        }
    }

    const handlePresetChange = (value: string) => {
        const nextPreset = value as MarkupMayoristaPreset
        const config = getMarkupMayoristaPreset(nextPreset)
        setPreset(nextPreset)
        setPiso(toDecimalInput(config.piso))
        setTecho(toDecimalInput(config.techo))
        setSaveSuccess(null)
    }

    const handleResetPreset = () => {
        setPiso(toDecimalInput(presetConfig.piso))
        setTecho(toDecimalInput(presetConfig.techo))
        setSaveSuccess(null)
    }

    const handleRegimeChange = (value: string) => {
        const nextRegime = value as TaxRegime
        setTaxRegime(nextRegime)
        // Al cambiar de régimen vuelve la tasa sugerida de ese régimen.
        setPrimeraEsPersonalizada(false)
        setPrimeraCategoriaRate(toDecimalInput(getSuggestedPrimeraCategoriaRate(nextRegime, currentYear), 1))
        setSaveSuccess(null)
    }

    const handlePrimeraChange = (value: string) => {
        setPrimeraCategoriaRate(value)
        setPrimeraEsPersonalizada(true)
        setSaveSuccess(null)
    }

    const handleUseSuggestedPrimera = () => {
        setPrimeraEsPersonalizada(false)
        setPrimeraCategoriaRate(toDecimalInput(suggestedPrimeraRate, 1))
        setSaveSuccess(null)
    }

    const ejemplo = useMemo(() => {
        const factor = parseDecimalInput(markupGeneral)
        const pisoValue = parseDecimalInput(piso)
        const techoValue = parseDecimalInput(techo)
        if (!factor || factor <= 0) return null

        const precioPlaza = Math.round(EJEMPLO_COSTO_NETO * factor)
        const precioNeto = precioPlaza / (1 + IVA_RATE / 100)
        const margenFactor = ((factor - 1) / factor) * 100
        const margenContable = ((precioNeto - EJEMPLO_COSTO_NETO) / precioNeto) * 100

        let mayorista: { oculto: boolean; precioBruto?: number; markup?: number } | null = null
        if (pisoValue !== null && techoValue !== null && pisoValue > 0 && techoValue > 0) {
            // Fórmula de la maqueta: k = √(Precio Plaza × 1,19 ÷ Costo Neto)
            const k = Math.sqrt((precioPlaza * (1 + IVA_RATE / 100)) / EJEMPLO_COSTO_NETO)
            if (k < pisoValue) {
                mayorista = { oculto: true }
            } else {
                const markupMayorista = Math.min(k, techoValue)
                const precioMayoristaNeto = precioPlaza / markupMayorista
                mayorista = {
                    oculto: false,
                    markup: markupMayorista,
                    precioBruto: Math.round(precioMayoristaNeto * (1 + IVA_RATE / 100)),
                }
            }
        }

        return { precioPlaza, precioNeto, margenFactor, margenContable, mayorista }
    }, [markupGeneral, piso, techo])

    const validate = (currentStore: IStore) => {
        const factor = parseDecimalInput(markupGeneral)
        if (factor === null || factor < 1 || factor > 20) {
            return { error: "El mark-up general debe ser un factor entre 1 y 20 (ej: 2,2)." }
        }
        const pisoValue = parseDecimalInput(piso)
        if (pisoValue === null || pisoValue < 0.1 || pisoValue > 9.999) {
            return { error: "El piso mayorista debe estar entre 0,1 y 9,999." }
        }
        const techoValue = parseDecimalInput(techo)
        if (techoValue === null || techoValue < 0.1 || techoValue > 9.999) {
            return { error: "El techo mayorista debe estar entre 0,1 y 9,999." }
        }
        if (pisoValue > techoValue) {
            return { error: "El piso mayorista no puede ser mayor que el techo." }
        }
        const ppmValue = parseDecimalInput(ppmRate)
        if (ppmValue === null || ppmValue < 0 || ppmValue > 10) {
            return { error: "El PPM debe estar entre 0% y 10%." }
        }
        let primeraValue: number | null = null
        if (primeraEsPersonalizada) {
            primeraValue = parseDecimalInput(primeraCategoriaRate)
            if (primeraValue === null || primeraValue < 0 || primeraValue > 40) {
                return { error: "La tasa de Primera Categoría debe estar entre 0% y 40%." }
            }
        }
        return {
            payload: getPricingConfigChanges(currentStore, {
                markupGeneral: factor,
                markupMayoristaPreset: preset,
                markupMayoristaMin: pisoValue,
                markupMayoristaMax: techoValue,
                ppmRate: ppmValue,
                taxRegime,
                // null = vuelve a la tasa sugerida según régimen y año.
                primeraCategoriaRate: primeraValue,
            }),
        }
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault()
        if (!store || !canEdit) return

        const { payload, error } = validate(store)
        if (error || !payload) {
            setFormError(error ?? "Revisa los valores ingresados.")
            setSaveSuccess(null)
            toast.error(error ?? "Revisa los valores ingresados.")
            return
        }

        if (Object.keys(payload).length === 0) {
            setFormError(null)
            setSaveSuccess("No hay cambios para guardar.")
            return
        }

        setIsSaving(true)
        setFormError(null)
        setSaveSuccess(null)
        try {
            const updated = await updateStore(store.storeID, payload)
            setStore(updated)
            fillForm(updated)
            replaceStore(updated)
            setStoreSelected(updated)
            setSaveSuccess(`Configuración actualizada para ${updated.name}.`)
            toast.success("Cambios guardados correctamente")
        } catch (saveError) {
            const message =
                saveError instanceof Error
                    ? saveError.message
                    : "No se pudieron guardar el mark-up, los impuestos y las reservas"
            const feedback = /property (markupGeneral|markupMayoristaPreset|markupMayoristaMin|markupMayoristaMax|taxRegime|primeraCategoriaRate) should not exist/.test(message)
                ? "El servidor conectado aún no admite estos ajustes de mark-up e impuestos. No se guardaron los cambios. Contacta al administrador para actualizar el servidor."
                : message
            setFormError(feedback)
            toast.error(feedback)
        } finally {
            setIsSaving(false)
        }
    }

    if (!store) {
        return (
            <div className="mx-auto mt-12 max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-6 py-8 text-center text-amber-950 shadow-sm">
                <h2 className="text-lg font-bold">No hay una tienda disponible</h2>
                <p className="mt-2 text-sm text-amber-800">
                    {loadError ??
                        "La sesión está activa, pero no fue posible encontrar información para la tienda seleccionada. Verifica que el tenant tenga una tienda configurada."}
                </p>
            </div>
        )
    }

    const sectionClassName =
        "rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
    const hintClassName = "mt-1 text-xs text-slate-500 dark:text-slate-400"

    return (
        <div className="space-y-5">
            {loadError && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                    {loadError}
                </div>
            )}

            <section className={sectionClassName}>
                <div className="p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                                Configuración
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                                <Percent className="h-5 w-5 text-[#e07a5f]" />
                                <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
                                    Mark-up, Impuestos &amp; Reservas
                                </h1>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Política de precios y provisiones fiscales de la tienda seleccionada.
                            </p>
                        </div>

                        {stores.length > 1 && (
                            <div className="w-full lg:w-72">
                                <Label htmlFor="markup-tienda" className="mb-2 block text-sm font-medium">
                                    Tienda
                                </Label>
                                <Select
                                    value={selectedStoreId}
                                    onValueChange={handleStoreChange}
                                    disabled={isLoadingStore || isNavigating || isSaving}
                                >
                                    <SelectTrigger id="markup-tienda" className="w-full">
                                        <SelectValue placeholder="Selecciona una tienda" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {stores.map((item) => (
                                            <SelectItem key={item.storeID} value={item.storeID}>
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {!canEdit && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                    Solo un administrador puede editar esta configuración. Puedes ver los valores vigentes de{" "}
                    {store.name}.
                </div>
            )}
            {formError && (
                <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-100"
                >
                    {formError}
                </div>
            )}
            {saveSuccess && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
                    {saveSuccess}
                </div>
            )}

            {isLoadingStore || isNavigating ? (
                <div className="flex items-center justify-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-[#e07a5f]" />
                    <span className="ml-2 text-slate-500">Cargando tienda...</span>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                    <section className={sectionClassName}>
                        <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                            <div className="flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-[#e07a5f]" />
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                    Mark-up general del negocio
                                </h2>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Factor multiplicador sobre el costo neto: Precio Plaza = Costo Neto × Factor (incluye
                                IVA). Es el factor por defecto de la tienda.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
                            <div>
                                <Label htmlFor="markup-general" className="mb-2 block text-sm font-medium">
                                    Factor general (1 a 20)
                                </Label>
                                <Input
                                    id="markup-general"
                                    type="text"
                                    inputMode="decimal"
                                    value={markupGeneral}
                                    onChange={(event) => {
                                        setMarkupGeneral(event.target.value)
                                        setSaveSuccess(null)
                                    }}
                                    placeholder="Ej: 2,2"
                                    disabled={inputsDisabled}
                                />
                                <p className={hintClassName}>
                                    {parseDecimalInput(markupGeneral)
                                        ? `Factor vigente en el formulario: ${formatFactor(parseDecimalInput(markupGeneral)!)}`
                                        : "Usa coma decimal, ej: 2,2."}
                                </p>
                            </div>
                            <div className="rounded-md bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                <p className="font-semibold">Ejemplo</p>
                                {ejemplo ? (
                                    <ul className="mt-2 space-y-1">
                                        <li>Costo neto: ${toPrice(EJEMPLO_COSTO_NETO)}</li>
                                        <li>
                                            Precio Plaza (con IVA):{" "}
                                            <strong>${toPrice(ejemplo.precioPlaza)}</strong>
                                        </li>
                                        <li>Precio neto sin IVA: ${toPrice(Math.round(ejemplo.precioNeto))}</li>
                                        <li>Margen real del factor: {formatPercent(ejemplo.margenFactor)}</li>
                                        <li>
                                            Margen contable real (descontando IVA):{" "}
                                            {formatPercent(ejemplo.margenContable)}
                                        </li>
                                    </ul>
                                ) : (
                                    <p className="mt-2">Ingresa un factor válido para ver el ejemplo.</p>
                                )}
                            </div>
                        </div>
                    </section>

                    <section className={sectionClassName}>
                        <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                            <div className="flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-[#e07a5f]" />
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">Mark-up mayorista</h2>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Piso y techo del factor mayorista según el rubro. Se aceptan valores bajo 1,000 para
                                liquidar stock o dar precio bajo costo en un canal estratégico.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
                            <div>
                                <Label htmlFor="markup-preset" className="mb-2 block text-sm font-medium">
                                    Rubro (preset)
                                </Label>
                                <Select value={preset} onValueChange={handlePresetChange} disabled={inputsDisabled}>
                                    <SelectTrigger id="markup-preset" className="w-full">
                                        <SelectValue placeholder="Selecciona un rubro" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {MARKUP_MAYORISTA_PRESETS.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label} ({formatFactor(item.piso)} – {formatFactor(item.techo)})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className={hintClassName}>Al cambiar el rubro se aplican su piso y techo.</p>
                            </div>
                            <div>
                                <Label htmlFor="markup-piso" className="mb-2 block text-sm font-medium">
                                    Piso mínimo viable (0,1 a 9,999)
                                </Label>
                                <Input
                                    id="markup-piso"
                                    type="text"
                                    inputMode="decimal"
                                    value={piso}
                                    onChange={(event) => {
                                        setPiso(event.target.value)
                                        setSaveSuccess(null)
                                    }}
                                    placeholder="Ej: 1,200"
                                    disabled={inputsDisabled}
                                />
                            </div>
                            <div>
                                <Label htmlFor="markup-techo" className="mb-2 block text-sm font-medium">
                                    Techo máximo (0,1 a 9,999)
                                </Label>
                                <Input
                                    id="markup-techo"
                                    type="text"
                                    inputMode="decimal"
                                    value={techo}
                                    onChange={(event) => {
                                        setTecho(event.target.value)
                                        setSaveSuccess(null)
                                    }}
                                    placeholder="Ej: 1,999"
                                    disabled={inputsDisabled}
                                />
                            </div>
                        </div>
                        <div className="flex flex-col gap-3 px-5 pb-5 md:flex-row md:items-center md:justify-between">
                            <p className="text-sm text-slate-500 dark:text-slate-300">
                                {ejemplo?.mayorista
                                    ? ejemplo.mayorista.oculto
                                        ? `Con el ejemplo, el producto quedaría fuera del catálogo mayorista (su factor mayorista no alcanza el piso ${formatFactor(parseDecimalInput(piso) ?? presetConfig.piso)}).`
                                        : `Con el ejemplo: mark-up mayorista ${formatFactor(ejemplo.mayorista.markup ?? 0)}, precio mayorista $${toPrice(ejemplo.mayorista.precioBruto ?? 0)} con IVA.`
                                    : "El precio mayorista se deriva del Precio Plaza y el costo neto, limitado por piso y techo."}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleResetPreset}
                                disabled={inputsDisabled}
                            >
                                <RotateCcw className="h-4 w-4" />
                                <span>Restablecer preset del rubro</span>
                            </Button>
                        </div>
                    </section>

                    <section className={sectionClassName}>
                        <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                            <div className="flex items-center gap-2">
                                <Landmark className="h-5 w-5 text-[#e07a5f]" />
                                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                                    Impuestos y reservas
                                </h2>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Las reservas son las provisiones fiscales: PPM y provisión de Primera Categoría.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
                            <div>
                                <Label htmlFor="ppm-rate" className="mb-2 block text-sm font-medium">
                                    PPM — Pago Provisional Mensual % (0 a 10)
                                </Label>
                                <Input
                                    id="ppm-rate"
                                    type="text"
                                    inputMode="decimal"
                                    value={ppmRate}
                                    onChange={(event) => {
                                        setPpmRate(event.target.value)
                                        setSaveSuccess(null)
                                    }}
                                    placeholder="Ej: 1,0"
                                    disabled={inputsDisabled}
                                />
                                <p className={hintClassName}>
                                    Se calcula sobre las ventas brutas del mes y se paga el día 20 de cada mes junto
                                    con el IVA. En abril, al hacer la declaración anual (F22), los PPM pagados durante
                                    el año se descuentan del impuesto final. El rango habitual es 1% a 5% según el
                                    historial tributario; el SII lo fija anualmente.
                                </p>
                            </div>
                            <div>
                                <Label htmlFor="iva-rate" className="mb-2 block text-sm font-medium">
                                    IVA
                                </Label>
                                <Input id="iva-rate" type="text" value={formatPercent(IVA_RATE)} disabled readOnly />
                                <p className={hintClassName}>
                                    Tasa fija establecida por el SII, no configurable. Aplica sobre todas las ventas
                                    afectas a IVA.
                                </p>
                            </div>
                            <div>
                                <Label htmlFor="tax-regime" className="mb-2 block text-sm font-medium">
                                    Régimen tributario
                                </Label>
                                <Select value={taxRegime} onValueChange={handleRegimeChange} disabled={inputsDisabled}>
                                    <SelectTrigger id="tax-regime" className="w-full">
                                        <SelectValue placeholder="Selecciona un régimen" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {TAX_REGIMES.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className={hintClassName}>
                                    {TAX_REGIMES.find((item) => item.value === taxRegime)?.description}
                                </p>
                            </div>
                            <div>
                                <Label htmlFor="primera-categoria-rate" className="mb-2 block text-sm font-medium">
                                    Provisión Primera Categoría % (0 a 40)
                                </Label>
                                <Input
                                    id="primera-categoria-rate"
                                    type="text"
                                    inputMode="decimal"
                                    value={primeraCategoriaRate}
                                    onChange={(event) => handlePrimeraChange(event.target.value)}
                                    placeholder="Ej: 12,5"
                                    disabled={inputsDisabled}
                                />
                                <p className={hintClassName}>
                                    {primeraEsPersonalizada
                                        ? `Tasa personalizada. La sugerida para este régimen en ${currentYear} es ${formatPercent(suggestedPrimeraRate)}.`
                                        : `Tasa sugerida automática según régimen y año (${currentYear}): ${formatPercent(suggestedPrimeraRate)}. Edítala solo si tu contador indica otra.`}
                                </p>
                                {primeraEsPersonalizada && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="mt-2"
                                        onClick={handleUseSuggestedPrimera}
                                        disabled={inputsDisabled}
                                    >
                                        <RotateCcw className="h-4 w-4" />
                                        <span>Volver a la tasa sugerida ({formatPercent(suggestedPrimeraRate)})</span>
                                    </Button>
                                )}
                            </div>
                        </div>
                        <div className="px-5 pb-5 text-sm text-slate-500 dark:text-slate-300">
                            <p>
                                <strong>¿No es lo mismo que el PPM?</strong> No. El PPM se calcula sobre las ventas
                                brutas mes a mes. La Primera Categoría se calcula sobre la utilidad neta anual, base
                                que solo se conoce al cierre del ejercicio. Este porcentaje permite que el Estado de
                                Resultados muestre mensualmente cuánto de la utilidad ya está comprometida con ese
                                impuesto: es una provisión contable interna, no un pago adicional.
                            </p>
                        </div>
                    </section>

                    <div className="flex justify-end gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => fillForm(store)}
                            disabled={inputsDisabled}
                        >
                            Restablecer
                        </Button>
                        <Button
                            type="submit"
                            disabled={inputsDisabled}
                            className="bg-blue-600 text-white hover:bg-blue-700"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    <span>Guardando...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="h-4 w-4" />
                                    <span>Guardar cambios</span>
                                </>
                            )}
                        </Button>
                    </div>
                </form>
            )}
        </div>
    )
}
