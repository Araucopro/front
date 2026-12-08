import { formatCLP } from "@/components/Expenses/expenses.utils"
import type { IPreBalancePrimeraCategoria } from "@/interfaces/reports/IPreBalance"

interface PrimeraCategoriaSummaryProps {
    primeraCategoria: IPreBalancePrimeraCategoria
    storeName: (storeId: string) => string
}

export default function PrimeraCategoriaSummary({ primeraCategoria, storeName }: PrimeraCategoriaSummaryProps) {
    const porTienda = primeraCategoria.porTienda ?? []

    return (
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Provisión Primera Categoría
            </p>
            <p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                {formatCLP(primeraCategoria.provision)}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {primeraCategoria.tasa !== null
                    ? `Tasa ${primeraCategoria.tasa}% sobre base ${formatCLP(primeraCategoria.base)}`
                    : `Tasas distintas por tienda · Base total ${formatCLP(primeraCategoria.base)}`}
            </p>
            {porTienda.length > 1 && (
                <>
                    <ul className="mt-2 space-y-1 text-sm text-slate-500 dark:text-slate-400">
                        {porTienda.map((item) => (
                            <li key={item.storeId}>
                                {storeName(item.storeId)}: {item.tasa}% · Base {formatCLP(item.base)} · Provisión{" "}
                                {formatCLP(item.provision)}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2 text-xs text-slate-400">
                        Las sucursales del mismo RUT compensan resultados. La base y provisión se atribuyen a las
                        tiendas con utilidad dentro del alcance consultado.
                    </p>
                </>
            )}
        </div>
    )
}
