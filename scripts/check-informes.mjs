// Run with: node --test scripts/check-informes.mjs
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import Module from "node:module"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))

const loadUtility = (relativePath) => {
    const filename = path.resolve(scriptDirectory, "..", relativePath)
    const compiled = new Module(filename)
    compiled.filename = filename
    compiled.paths = Module._nodeModulePaths(path.dirname(filename))
    compiled._compile(
        ts.transpileModule(readFileSync(filename, "utf8"), {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
        }).outputText,
        filename,
    )
    return compiled.exports
}

const { buildComparativePeriods, getAnnualMetrics, formatVariation } = loadUtility(
    "src/components/Informes/informes.utils.ts",
)
const { getGrossIncome, getNetMargin, getMonthsWithMovement } = loadUtility(
    "src/components/incomeStatement/incomeStatement.utils.ts",
)

// These scenarios use the current DTO fields, including purchases as inventory.
// There is deliberately no legacy purchaseOrdersIncome field.
const emptyTotals = {
    salesIncome: 0,
    salesTax: 0,
    cogs: 0,
    grossProfit: 0,
    expenses: 0,
    rejectedExpenses: 0,
    purchases: 0,
    creditTax: 0,
    net: 0,
}
const makeStatement = (year, monthlyValues, totals) => ({
    year,
    storeId: "store-1",
    months: Array.from({ length: 12 }, (_, index) => ({
        ...emptyTotals,
        month: index + 1,
        year,
        label: String(index + 1),
        expenseDetail: [],
        ...monthlyValues[index + 1],
    })),
    totals: { ...emptyTotals, ...totals },
})
const actual = makeStatement(
    2026,
    {
        1: {
            salesIncome: 125000, salesTax: 23750, cogs: 70000, grossProfit: 55000,
            expenses: 35000, rejectedExpenses: 5000, purchases: 900000, creditTax: 171000, net: 20000,
            expenseDetail: [{ type: "administrative", accepted: 35000, rejected: 5000 }],
        },
        3: { salesIncome: -25000, cogs: -14000, grossProfit: -11000, net: -11000 },
        4: { salesIncome: 200000, cogs: 120000, grossProfit: 80000, expenses: 10000, net: 70000 },
        7: { salesIncome: 300000, cogs: 180000, grossProfit: 120000, expenses: 20000, net: 100000 },
        10: { salesIncome: 400000, cogs: 240000, grossProfit: 160000, expenses: 30000, net: 130000 },
    },
    {
        salesIncome: 1000000, salesTax: 23750, cogs: 596000, grossProfit: 404000,
        expenses: 95000, rejectedExpenses: 5000, purchases: 900000, creditTax: 171000, net: 309000,
    },
)
const previous = makeStatement(
    2025,
    {
        1: { salesIncome: 50000, cogs: 30000, grossProfit: 20000, expenses: 10000, net: 10000 },
        4: { salesIncome: 100000, cogs: 60000, grossProfit: 40000, expenses: 10000, net: 30000 },
        7: { salesIncome: 150000, cogs: 90000, grossProfit: 60000, expenses: 10000, net: 50000 },
        10: { salesIncome: 200000, cogs: 120000, grossProfit: 80000, expenses: 10000, net: 70000 },
    },
    { salesIncome: 500000, cogs: 300000, grossProfit: 200000, expenses: 40000, net: 160000 },
)

test("annual income uses net sales and excludes purchases, VAT and rejected expenses", () => {
    assert.deepEqual(getAnnualMetrics(actual), { ingresos: 1000000, gastos: 95000, resultado: 309000 })
    assert.deepEqual(getAnnualMetrics(previous), { ingresos: 500000, gastos: 40000, resultado: 160000 })
    assert.equal(formatVariation(getAnnualMetrics(actual).ingresos, getAnnualMetrics(previous).ingresos), "+100,0%")
})

test("quarters retain credit notes and the backend result for each year", () => {
    const periods = buildComparativePeriods(actual, previous, "trimestres")
    assert.deepEqual(periods.map((period) => period.actual), [
        { ingresos: 100000, gastos: 35000, resultado: 9000 },
        { ingresos: 200000, gastos: 10000, resultado: 70000 },
        { ingresos: 300000, gastos: 20000, resultado: 100000 },
        { ingresos: 400000, gastos: 30000, resultado: 130000 },
    ])
    assert.deepEqual(periods.map((period) => period.anterior), [
        { ingresos: 50000, gastos: 10000, resultado: 10000 },
        { ingresos: 100000, gastos: 10000, resultado: 30000 },
        { ingresos: 150000, gastos: 10000, resultado: 50000 },
        { ingresos: 200000, gastos: 10000, resultado: 70000 },
    ])
})

test("semesters group the correct months without counting purchases as income", () => {
    const periods = buildComparativePeriods(actual, previous, "semestres")
    assert.deepEqual(periods.map((period) => period.actual), [
        { ingresos: 300000, gastos: 45000, resultado: 79000 },
        { ingresos: 700000, gastos: 50000, resultado: 230000 },
    ])
    assert.deepEqual(periods.map((period) => period.anterior), [
        { ingresos: 150000, gastos: 20000, resultado: 40000 },
        { ingresos: 350000, gastos: 20000, resultado: 120000 },
    ])
})

test("empty periods keep finite zero totals", () => {
    const empty = makeStatement(2026, {}, {})
    assert.deepEqual(getAnnualMetrics(empty), { ingresos: 0, gastos: 0, resultado: 0 })
    for (const mode of ["trimestres", "semestres"]) {
        for (const period of buildComparativePeriods(empty, empty, mode)) {
            assert.deepEqual(period.actual, { ingresos: 0, gastos: 0, resultado: 0 })
            assert.deepEqual(period.anterior, { ingresos: 0, gastos: 0, resultado: 0 })
        }
    }
    assert.equal(formatVariation(0, 0), "0,0%")
})

test("the existing income statement also excludes purchases from income and margin", () => {
    assert.equal(getGrossIncome(actual.totals), 1000000)
    assert.equal(getNetMargin(actual.totals), 30.9)
    const empty = makeStatement(2026, {}, {})
    assert.deepEqual(getMonthsWithMovement(empty.months), [])
    const purchasesOnly = makeStatement(2026, { 2: { purchases: 42000 } }, { purchases: 42000 })
    assert.deepEqual(getMonthsWithMovement(purchasesOnly.months).map((month) => month.month), [2])
    assert.equal(getGrossIncome(purchasesOnly.totals), 0)
    assert.equal(getNetMargin(purchasesOnly.totals), 0)
})
