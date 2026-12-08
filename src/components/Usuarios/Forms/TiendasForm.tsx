"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { IUser } from "@/interfaces/users/IUser"
import { useTienda } from "@/stores/tienda.store"
import { createStore } from "@/actions/stores/createStore"
import { Input } from "@/components/ui/input"
import { RutInput } from "@/components/ui/rut-input"
import { getAllStores } from "@/actions/stores/getAllStores"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { useAuth } from "@/stores/user.store"
import { STORE_TYPE_OPTIONS, StoreType } from "@/lib/storeTypes"
import { normalizeRutValue } from "@/utils/rut"
import { parseDecimalInput } from "@/lib/markup-impuestos-reservas"

export default function TiendasForm() {
    const { users } = useAuth()
    const { setStores } = useTienda()

    const [rut, setRut] = useState("")
    const [nombre, setNombre] = useState("")
    const [email, setEmail] = useState("")
    const [markup, setMarkup] = useState("")
    const [sucursal, setSucursal] = useState("")
    const [ciudad, setCiudad] = useState("")
    const [direccion, setDireccion] = useState("")
    const [telefono, setTelefono] = useState("")
    const [tipoTienda, setTipoTienda] = useState("")
    const [gestorTienda, setGestorTienda] = useState("")

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const gestor = users.find((u: IUser) => u.userID === gestorTienda)

        if (!gestor) {
            toast.error("Gestor no encontrado")
            return
        }

        // Mark-up general opcional: si se ingresa, se guarda como markupGeneral
        // de la tienda; si va vacío, el back aplica el default (2,2).
        const markupGeneral = markup.trim() ? parseDecimalInput(markup) : null
        if (markup.trim() && (markupGeneral === null || markupGeneral < 1 || markupGeneral > 20)) {
            toast.error("El mark-up general debe ser un factor entre 1 y 20 (ej: 2,2)")
            return
        }

        try {
            const isCentralStore = tipoTienda === StoreType.Central

            await createStore({
                name: nombre,
                location: sucursal,
                rut: normalizeRutValue(rut),
                phone: telefono,
                address: direccion,
                city: ciudad,
                email: email,
                type: tipoTienda,
                isCentralStore,
                ...(markupGeneral !== null ? { markupGeneral } : {}),
            })

            const allStores = await getAllStores()
            setStores(allStores)
            toast.success(`Tienda "${nombre}" creada exitosamente`)

            // Limpiar formulario
            setRut("")
            setNombre("")
            setEmail("")
            setMarkup("")
            setSucursal("")
            setCiudad("")
            setDireccion("")
            setTelefono("")
            setTipoTienda("")
            setGestorTienda("")
        } catch (error) {
            toast.error("Error al crear tienda")
            console.error(error)
        }
    }
    return (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-sm max-w-2xl mx-auto">
            <h2 className="text-xl font-semibold mb-6 dark:text-white text-gray-800 text-start">Crear nueva Tienda</h2>

            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Primera fila: RUT y Nombre */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="rut"
                        >
                            RUT
                        </label>
                        <RutInput
                            id="rut"
                            value={rut}
                            onValueChange={setRut}
                            placeholder="76.600.001-2"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>

                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="nombre"
                        >
                            Nombre
                        </label>
                        <input
                            id="nombre"
                            type="text"
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                            placeholder="La tiendita"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>
                </div>

                {/* Segunda fila: Email y Markup */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="email"
                        >
                            Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="tiendita@gmail.com"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>

                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="markup"
                        >
                            Mark-up general (opcional)
                        </label>
                        <input
                            id="markup"
                            type="text"
                            inputMode="decimal"
                            value={markup}
                            onChange={(e) => setMarkup(e.target.value)}
                            placeholder="Ej: 2,2 (default si va vacío)"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                </div>

                {/* Tercera fila: Sucursal y Ciudad */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="sucursal"
                        >
                            Sucursal o sector
                        </label>
                        <input
                            id="sucursal"
                            type="text"
                            value={sucursal}
                            onChange={(e) => setSucursal(e.target.value)}
                            placeholder="Mall Portal Temuco"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>

                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="ciudad"
                        >
                            Ciudad
                        </label>
                        <input
                            id="ciudad"
                            type="text"
                            value={ciudad}
                            onChange={(e) => setCiudad(e.target.value)}
                            placeholder="Temuco"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>
                </div>

                {/* Cuarta fila: Dirección y Teléfono */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="direccion"
                        >
                            Dirección (calle y número)
                        </label>
                        <input
                            id="direccion"
                            type="text"
                            value={direccion}
                            onChange={(e) => setDireccion(e.target.value)}
                            placeholder="Ej: Calle Nombre 111"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>

                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="telefono"
                        >
                            Teléfono
                        </label>
                        <input
                            id="telefono"
                            type="tel"
                            value={telefono}
                            onChange={(e) => setTelefono(e.target.value)}
                            placeholder="9 8484 8686"
                            className="w-full px-3 py-2 border bg-transparent border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            required
                        />
                    </div>
                </div>

                {/* Quinta fila: Tipo de tienda y Gestor */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="tipoTienda"
                        >
                            Tipo de tienda
                        </label>
                        <Select value={tipoTienda} onValueChange={(value) => setTipoTienda(value)} required>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Selecciona tipo" />
                            </SelectTrigger>
                            <SelectContent>
                                {STORE_TYPE_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div>
                        <label
                            className="block text-sm font-medium mb-1 dark:text-gray-500 text-gray-700"
                            htmlFor="gestorTienda"
                        >
                            Gestor de la tienda
                        </label>
                        <Select value={gestorTienda} onValueChange={(value) => setGestorTienda(value)} required>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Selecciona gestor" />
                            </SelectTrigger>
                            <SelectContent>
                                {users.map((u: IUser) => (
                                    <SelectItem key={u.userID} value={u.userID}>
                                        {u.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Botón de envío */}
                <div className="pt-4">
                    <Button
                        type="submit"
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-md transition-colors font-medium"
                    >
                        Crear Tienda
                    </Button>
                </div>
            </form>
        </div>
    )
}
