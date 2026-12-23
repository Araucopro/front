import type { ISaleResponse } from "@/interfaces/sales/ISale"
import { toPrice } from "@/utils/priceFormat"
import { UserRound } from "lucide-react"

export default function SaleCustomerInfo({ receiver, commerce }: Pick<ISaleResponse, "receiver" | "commerce">) {
    const customer = commerce?.customerDetails
    const shipping = customer?.shipping
    const shippingLabel = shipping
        ? shipping.cost == null
            ? "Por coordinar, pago aparte"
            : `$${toPrice(shipping.cost)} · ${shipping.serviceName || shipping.carrier || "Incluido en el pago"}`
        : undefined
    const fields = [
        { label: "Nombre", value: receiver?.name },
        { label: "RUT", value: receiver?.rut },
        { label: "Correo", value: receiver?.email },
        { label: "Teléfono", value: customer?.phone },
        { label: "Dirección", value: shipping?.street || receiver?.address },
        { label: "Comuna / ciudad", value: shipping?.comuna || receiver?.city },
        { label: "Región", value: shipping?.region },
        { label: "Despacho", value: shippingLabel },
        { label: "Comentarios para el despacho", value: customer?.notes },
    ].filter(({ value }) => value)

    return (
        <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-slate-800">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
                <UserRound className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                Datos del cliente
            </h3>
            {fields.length > 0 ? (
                <dl className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {fields.map(({ label, value }) => (
                        <div key={label} className="min-w-0">
                            <dt className="text-sm text-gray-600 dark:text-gray-400">{label}</dt>
                            <dd className="break-words font-medium">{value}</dd>
                        </div>
                    ))}
                </dl>
            ) : <p className="text-sm text-slate-500">Sin datos del cliente registrados.</p>}
        </section>
    )
}
