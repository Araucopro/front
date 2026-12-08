// Run with: node --test scripts/check-pre-balance-fiscal.mjs
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import Module from "node:module"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ts from "typescript"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const modules = new Map()
const loadSource = (filename) => {
    if (modules.has(filename)) return modules.get(filename).exports
    const compiled = new Module(filename)
    compiled.filename = filename
    compiled.paths = Module._nodeModulePaths(path.dirname(filename))
    const requireModule = compiled.require.bind(compiled)
    compiled.require = (request) => {
        if (!request.startsWith("@/")) return requireModule(request)
        const base = path.join(root, "src", request.slice(2))
        const source = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate))
        assert.ok(source, `Missing source for ${request}`)
        return loadSource(source)
    }
    modules.set(filename, compiled)
    compiled._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
    }).outputText, filename)
    return compiled.exports
}
const Summary = loadSource(path.join(root, "src/components/PreBalance/PrimeraCategoriaSummary.tsx")).default
const render = (primeraCategoria) => renderToStaticMarkup(createElement(Summary, {
    primeraCategoria,
    storeName: (id) => ({ a: "Sucursal Norte", b: "Sucursal Sur" })[id] ?? id,
}))

test("mixed rates show each store's rate, attributed base and provision", () => {
    const html = render({
        tasa: null, base: 400000, provision: 64500,
        porTienda: [
            { storeId: "a", tasa: 12.5, base: 300000, provision: 37500 },
            { storeId: "b", tasa: 27, base: 100000, provision: 27000 },
        ],
    })
    assert.match(html, /Tasas distintas por tienda/)
    assert.match(html, /Base total \$400\.000/)
    assert.match(html, /Sucursal Norte: 12\.5% · Base \$300\.000 · Provisión \$37\.500/)
    assert.match(html, /Sucursal Sur: 27% · Base \$100\.000 · Provisión \$27\.000/)
    assert.doesNotMatch(html, /Tasa %|null|NaN/)
})

test("zero rates remain visible and a zero provision is displayed", () => {
    const html = render({ tasa: 0, base: 1000000, provision: 0, porTienda: [] })
    assert.match(html, /Tasa 0% sobre base \$1\.000\.000/)
    assert.match(html, />\$0</)
})

test("the previous published response still renders without porTienda", () => {
    const html = render({ tasa: 12.5, base: 300000, provision: 37500 })
    assert.match(html, /Tasa 12\.5% sobre base \$300\.000/)
    assert.match(html, />\$37\.500</)
    assert.doesNotMatch(html, /<ul|Tasa %|null|NaN/)
})
