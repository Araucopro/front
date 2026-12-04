import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer"
import type { IPreBalance, IPreBalanceFila } from "@/interfaces/reports/IPreBalance"
import { getChileYYYYMMDD } from "@/utils/chile-date"

const styles = StyleSheet.create({
    page: {
        padding: 28,
        fontSize: 10,
        fontFamily: "Helvetica",
        backgroundColor: "#ffffff",
        lineHeight: 1.4,
    },
    pageLandscape: {
        padding: 24,
        fontSize: 9,
        fontFamily: "Helvetica",
        backgroundColor: "#ffffff",
        lineHeight: 1.4,
    },
    header: {
        backgroundColor: "#6d28d9",
        color: "#ffffff",
        padding: 12,
        marginBottom: 16,
    },
    headerTitle: { fontSize: 16, fontWeight: "bold" },
    headerSubtitle: { fontSize: 9, marginTop: 2 },
    sectionTitle: {
        fontSize: 12,
        fontWeight: "bold",
        marginTop: 12,
        marginBottom: 6,
        color: "#1e293b",
    },
    tableHeader: {
        flexDirection: "row",
        backgroundColor: "#f1f5f9",
        borderBottom: "1 solid #cbd5e1",
        paddingVertical: 4,
        paddingHorizontal: 6,
        fontWeight: "bold",
    },
    tableRow: {
        flexDirection: "row",
        borderBottom: "1 solid #e2e8f0",
        paddingVertical: 4,
        paddingHorizontal: 6,
    },
    tableRowTotal: {
        flexDirection: "row",
        borderBottom: "1 solid #cbd5e1",
        paddingVertical: 4,
        paddingHorizontal: 6,
        fontWeight: "bold",
        backgroundColor: "#f8fafc",
    },
    colCuenta: { flex: 3 },
    colMonto: { flex: 1, textAlign: "right" },
    colCuenta5: { flex: 4 },
    colValor: { flex: 1, textAlign: "right" },
    sectionLabel: {
        fontSize: 10,
        fontWeight: "bold",
        marginTop: 10,
        marginBottom: 2,
        color: "#334155",
    },
    pill: { fontSize: 10, fontWeight: "bold", marginTop: 10 },
    pillOk: { color: "#15803d" },
    pillWarn: { color: "#b45309" },
    disclaimer: { fontSize: 8, color: "#64748b", marginTop: 12 },
    footer: { fontSize: 8, color: "#64748b", marginTop: 16, textAlign: "center" },
})

const formatMonto = (value: number) => `$${Math.round(value).toLocaleString("es-CL")}`

interface PreBalancePdfDocumentProps {
    data: IPreBalance
    storeName?: string
}

const Tab2Section = ({
    title,
    rows,
    columna,
}: {
    title: string
    rows: IPreBalanceFila[]
    /** Columna de valor donde va el monto: 0 Activo, 1 Pasivo, 2 Pérdida, 3 Ganancia. */
    columna: 0 | 1 | 2 | 3
}) => (
    <>
        <Text style={styles.sectionLabel}>{title}</Text>
        {rows.map((row) => (
            <View key={row.concepto} style={styles.tableRow}>
                <Text style={styles.colCuenta5}>{row.concepto}</Text>
                {[0, 1, 2, 3].map((index) => (
                    <Text key={index} style={styles.colValor}>
                        {index === columna ? formatMonto(row.monto) : "—"}
                    </Text>
                ))}
            </View>
        ))}
    </>
)

export const PreBalancePdfDocument = ({ data, storeName }: PreBalancePdfDocumentProps) => {
    const fecha = getChileYYYYMMDD(new Date())
    const tab1 = data.tab1
    const tab2 = data.tab2
    const totales = tab2.totales

    return (
        <Document>
            {/* Tab 1: vertical (portrait), como la maqueta */}
            <Page size="A4" style={styles.page}>
                <View style={styles.header}>
                    <Text style={styles.headerTitle}>AraucoPro · Sistema ERP / POS</Text>
                    <Text style={styles.headerSubtitle}>
                        Pre-Balance General · Año {data.anio}
                        {storeName ? ` · ${storeName}` : ""} · Emitido: {fecha}
                    </Text>
                </View>

                <Text style={styles.sectionTitle}>Activos</Text>
                <View style={styles.tableHeader}>
                    <Text style={styles.colCuenta}>Cuenta</Text>
                    <Text style={styles.colMonto}>Monto</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Inventario (a costo)</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.inventario)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Otros activos corrientes</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.otros)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total activo corriente</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.totalCorriente)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Activos fijos (valor libro)</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.activosFijos)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total activo no corriente</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.totalNoCorriente)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Intangibles</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.intangibles)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total activos</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.activos.total)}</Text>
                </View>

                <Text style={styles.sectionTitle}>Pasivos</Text>
                <View style={styles.tableHeader}>
                    <Text style={styles.colCuenta}>Cuenta</Text>
                    <Text style={styles.colMonto}>Monto</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Cuentas por pagar</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.pasivos.cuentasPorPagar)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Créditos bancarios (≤ 12 meses)</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.pasivos.creditosCortoPlazo)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total pasivo corriente</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.pasivos.totalCorriente)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Créditos bancarios (&gt; 12 meses)</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.pasivos.creditosLargoPlazo)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total pasivo no corriente</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.pasivos.totalNoCorriente)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total pasivos</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.pasivos.total)}</Text>
                </View>

                <Text style={styles.sectionTitle}>Patrimonio</Text>
                <View style={styles.tableHeader}>
                    <Text style={styles.colCuenta}>Cuenta</Text>
                    <Text style={styles.colMonto}>Monto</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Utilidades retenidas</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.patrimonio.utilidadesRetenidas)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Reservas</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.patrimonio.reservas)}</Text>
                </View>
                <View style={styles.tableRow}>
                    <Text style={styles.colCuenta}>Capital Social (derivado)</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.patrimonio.capitalSocial)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta}>Total patrimonio neto</Text>
                    <Text style={styles.colMonto}>{formatMonto(tab1.patrimonio.total)}</Text>
                </View>

                <Text style={[styles.pill, tab1.cuadrado ? styles.pillOk : styles.pillWarn]}>
                    {tab1.cuadrado
                        ? "✓ Balance cuadrado"
                        : `⚠ Descuadre: ${formatMonto(tab1.descuadre)}`}
                </Text>
                <Text style={styles.footer}>Generado por AraucoPro · araucopro.cl</Text>
            </Page>

            {/* Tab 2: apaisado (landscape), como la maqueta */}
            <Page size="A4" orientation="landscape" style={styles.pageLandscape}>
                <Text style={styles.sectionTitle}>Balance de Trabajo Estimado · Año {data.anio}</Text>
                <Text style={{ fontSize: 9, color: "#64748b", marginBottom: 8 }}>
                    Generado por AraucoPro · Estimación para revisión con contador
                    {storeName ? ` · ${storeName}` : ""}
                </Text>
                <View style={styles.tableHeader}>
                    <Text style={styles.colCuenta5}>Cuenta</Text>
                    <Text style={styles.colValor}>Inventario Activo</Text>
                    <Text style={styles.colValor}>Inventario Pasivo</Text>
                    <Text style={styles.colValor}>Resultado Pérdida</Text>
                    <Text style={styles.colValor}>Resultado Ganancia</Text>
                </View>
                <Tab2Section title="ACTIVO" rows={tab2.activo} columna={0} />
                <Tab2Section title="PASIVO Y PATRIMONIO" rows={tab2.pasivo} columna={1} />
                <Tab2Section title="RESULTADO PÉRDIDA" rows={tab2.perdida} columna={2} />
                <Tab2Section title="RESULTADO GANANCIA" rows={tab2.ganancia} columna={3} />
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta5}>Utilidad / Pérdida del ejercicio</Text>
                    <Text style={styles.colValor}>—</Text>
                    <Text style={styles.colValor}>—</Text>
                    <Text style={styles.colValor}>—</Text>
                    <Text style={styles.colValor}>{formatMonto(totales.utilidadEjercicio)}</Text>
                </View>
                <View style={styles.tableRowTotal}>
                    <Text style={styles.colCuenta5}>SUMAS IGUALES</Text>
                    <Text style={styles.colValor}>{formatMonto(totales.activo + totales.perdida)}</Text>
                    <Text style={styles.colValor}>{formatMonto(totales.pasivo + totales.ganancia)}</Text>
                    <Text style={styles.colValor}>—</Text>
                    <Text style={styles.colValor}>—</Text>
                </View>
                <Text style={[styles.pill, tab2.cuadrado ? styles.pillOk : styles.pillWarn]}>
                    {tab2.cuadrado
                        ? "✓ Balance cuadrado"
                        : `⚠ Descuadre estimado: ${formatMonto(tab2.descuadre)} — normal en estimación`}
                </Text>
                <Text style={styles.disclaimer}>
                    Estimación para revisión con tu contador. Este balance no reemplaza la contabilidad formal ni los
                    estados financieros auditados.
                </Text>
            </Page>
        </Document>
    )
}
