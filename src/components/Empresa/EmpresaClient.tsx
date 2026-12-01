"use client"

import { useEffect, useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { getStoreById } from "@/actions/stores/getStoreById"
import { updateStore } from "@/actions/stores/updateStore"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RutInput } from "@/components/ui/rut-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { IStore } from "@/interfaces/stores/IStore"
import useQueryParams from "@/hooks/useQueryParams"
import { getStoreTypeLabel } from "@/lib/storeTypes"
import { useTienda } from "@/stores/tienda.store"
import { Building, Loader2, Save } from "lucide-react"
import { toast } from "sonner"

interface EmpresaClientProps {
    stores: IStore[]
    initialStore: IStore | null
    loadError?: string
}

/**
 * El back acepta null para los campos opcionales de la tienda
 * (UpdateStoreDto/CreateStoreDto en desi-backend-nest: giro, acteco,
 * businessName y storeImg son opcionales y anulables; storeImg además
 * exige una URL válida). IStore los tipa como `string | undefined`,
 * por eso el payload de actualización se arma con este tipo y se
 * envía como Partial<IStore>: null borra el valor guardado. El Omit
 * es necesario porque la intersección directa con Partial<IStore>
 * no aceptaría null en esos campos.
 */
type EmpresaUpdatePayload = Omit<Partial<IStore>, "businessName" | "giro" | "acteco" | "storeImg"> & {
    businessName?: string | null
    giro?: string | null
    acteco?: string | null
    storeImg?: string | null
}

const isValidUrl = (value: string) => {
    try {
        const url = new URL(value)
        return url.protocol === "http:" || url.protocol === "https:"
    } catch {
        return false
    }
}

export default function EmpresaClient({ stores, initialStore, loadError }: EmpresaClientProps) {
    const router = useRouter()
    const pathname = usePathname()
    const { createQueryParam } = useQueryParams()
    const [isNavigating, startTransition] = useTransition()
    const { setStoreSelected, replaceStore } = useTienda()
    const [selectedStoreId, setSelectedStoreId] = useState(initialStore?.storeID ?? "")
    const [store, setStore] = useState<IStore | null>(initialStore)
    const [isLoadingStore, setIsLoadingStore] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [nombre, setNombre] = useState(initialStore?.name ?? "")
    const [businessName, setBusinessName] = useState(initialStore?.businessName ?? "")
    const [giro, setGiro] = useState(initialStore?.giro ?? "")
    const [acteco, setActeco] = useState(initialStore?.acteco ?? "")
    const [email, setEmail] = useState(initialStore?.email ?? "")
    const [telefono, setTelefono] = useState(initialStore?.phone ?? "")
    const [direccion, setDireccion] = useState(initialStore?.address ?? "")
    const [ciudad, setCiudad] = useState(initialStore?.city ?? "")
    const [location, setLocation] = useState(initialStore?.location ?? "")
    const [logoUrl, setLogoUrl] = useState(initialStore?.storeImg ?? "")

    const fillForm = (next: IStore) => {
        setNombre(next.name ?? "")
        setBusinessName(next.businessName ?? "")
        setGiro(next.giro ?? "")
        setActeco(next.acteco ?? "")
        setEmail(next.email ?? "")
        setTelefono(next.phone ?? "")
        setDireccion(next.address ?? "")
        setCiudad(next.city ?? "")
        setLocation(next.location ?? "")
        setLogoUrl(next.storeImg ?? "")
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

    const handleReset = () => {
        if (store) fillForm(store)
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault()
        if (!store) return

        if (
            !nombre.trim() ||
            !email.trim() ||
            !telefono.trim() ||
            !direccion.trim() ||
            !ciudad.trim() ||
            !location.trim()
        ) {
            toast.error("Por favor, completa todos los campos obligatorios.")
            return
        }

        const logo = logoUrl.trim()
        if (logo && (!isValidUrl(logo) || logo.length > 255)) {
            toast.error("El logo debe ser una URL válida (https://...) de máximo 255 caracteres.")
            return
        }

        setIsSaving(true)
        try {
            const payload: EmpresaUpdatePayload = {
                name: nombre.trim(),
                businessName: businessName.trim() || null,
                giro: giro.trim() || null,
                acteco: acteco.trim() || null,
                email: email.trim(),
                phone: telefono.trim(),
                address: direccion.trim(),
                city: ciudad.trim(),
                location: location.trim(),
                storeImg: logo || null,
            }
            const updated = await updateStore(store.storeID, payload as Partial<IStore>)
            setStore(updated)
            fillForm(updated)
            replaceStore(updated)
            setStoreSelected(updated)
            toast.success("Datos de la empresa actualizados correctamente")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "No se pudieron guardar los datos de la empresa")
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
                                Configuración
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                                <Building className="h-5 w-5 text-[#47738f]" />
                                <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Empresa</h1>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                                Datos de la tienda seleccionada. Los cambios se guardan en la tienda.
                            </p>
                        </div>

                        {stores.length > 1 && (
                            <div className="w-full lg:w-72">
                                <Label htmlFor="empresa-tienda" className="mb-2 block text-sm font-medium">
                                    Tienda
                                </Label>
                                <Select
                                    value={selectedStoreId}
                                    onValueChange={handleStoreChange}
                                    disabled={isLoadingStore || isNavigating || isSaving}
                                >
                                    <SelectTrigger id="empresa-tienda" className="w-full">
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

                {isLoadingStore || isNavigating ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="h-8 w-8 animate-spin text-[#47738f]" />
                        <span className="ml-2 text-slate-500">Cargando tienda...</span>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-6 p-5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                                Tipo: {getStoreTypeLabel(store.type ?? "")}
                            </span>
                            {store.isCentralStore && (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                                    Tienda central
                                </span>
                            )}
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                                RUT: {store.rut || "—"}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <Label htmlFor="empresa-nombre" className="mb-2 block text-sm font-medium">
                                    Nombre *
                                </Label>
                                <Input
                                    id="empresa-nombre"
                                    type="text"
                                    value={nombre}
                                    onChange={(event) => setNombre(event.target.value)}
                                    placeholder="Nombre de la tienda"
                                    required
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-rut" className="mb-2 block text-sm font-medium">
                                    RUT
                                </Label>
                                <RutInput
                                    id="empresa-rut"
                                    value={store.rut}
                                    placeholder="RUT de la tienda"
                                    disabled
                                    className="bg-slate-100 dark:bg-slate-800"
                                />
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                    El RUT no se puede cambiar desde aquí.
                                </p>
                            </div>
                            <div>
                                <Label htmlFor="empresa-business-name" className="mb-2 block text-sm font-medium">
                                    Razón social
                                </Label>
                                <Input
                                    id="empresa-business-name"
                                    type="text"
                                    value={businessName}
                                    onChange={(event) => setBusinessName(event.target.value)}
                                    placeholder="Razón social del emisor"
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-giro" className="mb-2 block text-sm font-medium">
                                    Giro
                                </Label>
                                <Input
                                    id="empresa-giro"
                                    type="text"
                                    value={giro}
                                    onChange={(event) => setGiro(event.target.value)}
                                    placeholder="Giro comercial"
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-acteco" className="mb-2 block text-sm font-medium">
                                    Código de actividad económica (Acteco)
                                </Label>
                                <Input
                                    id="empresa-acteco"
                                    type="text"
                                    value={acteco}
                                    onChange={(event) => setActeco(event.target.value)}
                                    placeholder="Ej: 477100"
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-email" className="mb-2 block text-sm font-medium">
                                    Email *
                                </Label>
                                <Input
                                    id="empresa-email"
                                    type="email"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="contacto@tienda.cl"
                                    required
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-telefono" className="mb-2 block text-sm font-medium">
                                    Teléfono *
                                </Label>
                                <Input
                                    id="empresa-telefono"
                                    type="tel"
                                    value={telefono}
                                    onChange={(event) => setTelefono(event.target.value)}
                                    placeholder="9 1234 5678"
                                    required
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-location" className="mb-2 block text-sm font-medium">
                                    Sucursal o sector *
                                </Label>
                                <Input
                                    id="empresa-location"
                                    type="text"
                                    value={location}
                                    onChange={(event) => setLocation(event.target.value)}
                                    placeholder="Mall Portal Temuco"
                                    required
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-direccion" className="mb-2 block text-sm font-medium">
                                    Dirección (calle y número) *
                                </Label>
                                <Input
                                    id="empresa-direccion"
                                    type="text"
                                    value={direccion}
                                    onChange={(event) => setDireccion(event.target.value)}
                                    placeholder="Ej: Calle Nombre 111"
                                    required
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-ciudad" className="mb-2 block text-sm font-medium">
                                    Ciudad *
                                </Label>
                                <Input
                                    id="empresa-ciudad"
                                    type="text"
                                    value={ciudad}
                                    onChange={(event) => setCiudad(event.target.value)}
                                    placeholder="Temuco"
                                    required
                                    disabled={isSaving}
                                />
                            </div>
                            <div>
                                <Label htmlFor="empresa-logo" className="mb-2 block text-sm font-medium">
                                    Logo (URL de imagen)
                                </Label>
                                <Input
                                    id="empresa-logo"
                                    type="url"
                                    value={logoUrl}
                                    onChange={(event) => setLogoUrl(event.target.value)}
                                    placeholder="https://..."
                                    disabled={isSaving}
                                />
                                {logoUrl.trim() && isValidUrl(logoUrl.trim()) && (
                                    <div className="mt-3 flex items-center gap-3">
                                        {/* img sin optimizar: la URL la pega el usuario y no está en los remotePatterns de next.config */}
                                        <img
                                            src={logoUrl.trim()}
                                            alt="Logo de la tienda"
                                            className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-contain dark:border-slate-700"
                                        />
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Vista previa del logo
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
                            <Button type="button" variant="outline" onClick={handleReset} disabled={isSaving}>
                                Restablecer
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSaving}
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
            </section>
        </div>
    )
}
