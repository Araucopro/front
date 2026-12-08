// Run with: node --test scripts/check-markup-impuestos-reservas.mjs
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import Module from "node:module"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import React from "react"
import ts from "typescript"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const noOp = () => {}
let stores, selectedStore, saved, bulkPayload, productState
let hooks, cursor
const instances = new Map()
const mockReact = {
    ...React,
    useState(initial) {
        const instance = hooks
        const index = cursor++
        if (!(index in instance.values)) instance.values[index] = typeof initial === "function" ? initial() : initial
        return [instance.values[index], (value) => {
            instance.values[index] = typeof value === "function" ? value(instance.values[index]) : value
        }]
    },
    useEffect(callback, dependencies) {
        const index = cursor++
        if (!hooks.dependencies[index] || dependencies.some((value, i) => value !== hooks.dependencies[index][i])) {
            hooks.effects.push(callback)
        }
        hooks.dependencies[index] = dependencies
    },
    useMemo: (callback) => callback(),
    useTransition: () => [false, (callback) => callback()],
}
const setStoreSelected = noOp
const productStore = Object.assign(() => productState, { getState: () => productState })
const cache = new Map()
const load = (filename) => {
    if (cache.has(filename)) return cache.get(filename).exports
    const compiled = new Module(filename)
    compiled.filename = filename
    compiled.paths = Module._nodeModulePaths(path.dirname(filename))
    const requireModule = compiled.require.bind(compiled)
    compiled.require = (request) => {
        if (request === "react") return mockReact
        if (request === "next/navigation") return {
            useRouter: () => ({ push: noOp, replace: noOp }), usePathname: () => "/configuracion",
        }
        if (request === "sonner") return { toast: { success: noOp, error: noOp } }
        if (request === "@/stores/user.store") return { useAuth: () => ({ user: { role: "admin" } }) }
        if (request === "@/stores/tienda.store") return { useTienda: () => ({
            storeSelected: selectedStore, setStoreSelected, replaceStore: noOp,
        }) }
        if (request === "@/stores/product-form.store") return { useProductFormStore: productStore }
        if (request === "@/hooks/useQueryParams") return {
            __esModule: true, default: () => ({ createQueryParam: (_, id) => `storeID=${id}` }),
        }
        if (request === "@/actions/stores/updateStore") return { updateStore: async (id, payload) => {
            saved = { id, ...payload }
            return { ...stores.find((store) => store.storeID === id), ...payload }
        } }
        if (request === "@/actions/stores/getStoreById") return {
            getStoreById: async (id) => stores.find((store) => store.storeID === id),
        }
        if (request === "@/actions/stores/getAllStores") return { getMyStores: async () => stores }
        if (request === "@/actions/categories/getAllCategories") return { getAllCategories: async () => [] }
        if (request === "@/actions/auth/authActions") return { checkStatus: async () => ({ user: { role: "admin" } }) }
        if (request === "@/actions/products/upsertProductsBulk") return { upsertProductsBulk: async (payload) => {
            bulkPayload = payload
            return { success: true, productsCreatedOrUpdated: payload.items.length }
        } }
        if (request === "lucide-react" || request.startsWith("@/components/ui/") ||
            ["./ExcelImporter", "./CategorySelector", "../ProductPhotoField"].includes(request)) {
            return new Proxy({}, { get: () => noOp })
        }
        if (request.startsWith("@/") || request.startsWith(".")) {
            const base = request.startsWith("@/")
                ? path.join(root, "src", request.slice(2))
                : path.resolve(path.dirname(filename), request)
            const source = [`${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate))
            if (source) return load(source)
        }
        return requireModule(request)
    }
    cache.set(filename, compiled)
    compiled._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
            jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
        },
    }).outputText, filename)
    return compiled.exports
}
const Config = load(path.join(root, "src/components/Configuracion/MarkupImpuestosReservasClient.tsx")).default
const Page = load(path.join(root, "src/app/home/inventory/create/page.tsx")).default
const ProductCard = load(path.join(root, "src/components/Inventory/CreateProduct/ProductCard.tsx")).ProductCard
const SizeForm = load(path.join(root, "src/components/Inventory/CreateProduct/SizeForm.tsx")).SizeForm
const render = (Component, props) => {
    if (!instances.has(Component)) instances.set(Component, { values: [], dependencies: [], effects: [] })
    hooks = instances.get(Component)
    cursor = 0
    return Component(props)
}
const flush = () => {
    const callbacks = hooks.effects.splice(0)
    callbacks.forEach((callback) => callback())
}
const find = (element, predicate) => {
    if (!element || typeof element !== "object") return undefined
    if (predicate(element)) return element
    for (const child of [element.props?.children].flat(Infinity)) {
        const result = find(child, predicate)
        if (result) return result
    }
}
const textContent = (element) => typeof element === "string"
    ? element
    : [element?.props?.children].flat(Infinity).map((child) => child ? textContent(child) : "").join("")
const reset = (rateOverrides = {}) => {
    instances.clear()
    saved = undefined
    bulkPayload = undefined
    selectedStore = {
        storeID: "branch", name: "Sucursal", isCentralStore: false,
        markupGeneral: 1.5, ppmRate: 0.25, primeraCategoriaRate: 12.55, ...rateOverrides,
    }
    stores = [selectedStore]
    productState = {
        products: [{
            name: "Polera", categoryName: "Ropa", categoryID: "category", image: "", brand: "Otro", genre: "Unisex",
            sizes: [{ priceCost: 10000, priceList: 0, sizeNumber: "M", sku: "POL-M", stockQuantity: 1 }],
        }],
        errors: [{ sizes: [{}] }], uploadingPhotos: 0, validate: noOp,
        addProduct: noOp, setProducts: noOp, resetForm: noOp,
        handleProductChange: noOp, removeProduct: noOp, addSize: noOp, removeSize: noOp,
        handleSizeChange(productIndex, sizeIndex, field, value) {
            productState.products[productIndex].sizes[sizeIndex] = {
                ...productState.products[productIndex].sizes[sizeIndex], [field]: value,
            }
        },
    }
}
const configForm = () => {
    const props = { stores, initialStore: selectedStore }
    render(Config, props)
    flush()
    return { props, tree: render(Config, props) }
}

for (const [name, ppmRate, primeraCategoriaRate] of [
    ["two decimal places", 0.25, 12.55],
    ["zero rates", 0, 0],
    ["automatic calendar rate", 1.25, null],
]) {
    test(`editing only markup preserves fiscal configuration: ${name}`, async () => {
        reset({ ppmRate, primeraCategoriaRate })
        const { props, tree } = configForm()
        find(tree, (node) => node.props?.id === "markup-general").props.onChange({ target: { value: "2,7" } })
        const updated = render(Config, props)
        await find(updated, (node) => node.type === "form").props.onSubmit({ preventDefault: noOp })
        assert.equal(saved.markupGeneral, 2.7)
        assert.equal(saved.ppmRate, ppmRate)
        assert.equal(saved.primeraCategoriaRate, primeraCategoriaRate)
        assert.equal(saved.id, "branch")
    })
}

test("an explicit rate edit keeps two decimal places in the PATCH payload", async () => {
    reset()
    const { props, tree } = configForm()
    find(tree, (node) => node.props?.id === "primera-categoria-rate").props.onChange({ target: { value: "13,75" } })
    const updated = render(Config, props)
    await find(updated, (node) => node.type === "form").props.onSubmit({ preventDefault: noOp })
    assert.equal(saved.primeraCategoriaRate, 13.75)
    assert.equal(saved.ppmRate, 0.25)
})

for (const [name, markupGeneral, expectedPrice] of [
    ["configured central factor", 2.6, 26000],
    ["default central factor", null, 22000],
]) {
    test(`bulk creation uses ${name} while another store is selected`, async () => {
        reset()
        stores.push({ storeID: "central", name: "Casa matriz", isCentralStore: true, markupGeneral })
        const page = await Page({ searchParams: Promise.resolve({ storeID: "branch" }) })
        assert.equal(page.props.initialStoreID, "branch")
        assert.equal(page.props.priceSuggestion.storeName, "Casa matriz")
        let form = render(page.type, page.props)
        const card = find(form, (node) => node.type === ProductCard)
        const variant = find(render(card.type, card.props), (node) => node.type === SizeForm)
        const size = render(variant.type, variant.props)
        const apply = find(size, (node) => node.props?.children === "Usar precio sugerido")
        assert.ok(apply, "The suggestion must exist for configured and default factors")
        assert.equal(productState.products[0].sizes[0].priceList, 0, "Suggestion must require a click")
        apply.props.onClick()
        assert.equal(productState.products[0].sizes[0].priceList, expectedPrice)
        form = render(page.type, page.props)
        const submit = find(form, (node) => node.props?.onClick && textContent(node).includes("Procesar carga de inventario"))
        await submit.props.onClick({ preventDefault: noOp })
        assert.equal(bulkPayload.items[0].variations[0].priceList, expectedPrice)
        assert.equal(bulkPayload.items[0].variations[0].priceCost, 10000)
        assert.deepEqual(Object.keys(bulkPayload), ["items"])
    })
}

test("no central store means no suggestion from the unrelated selected store", async () => {
    reset()
    const page = await Page({ searchParams: Promise.resolve({ storeID: "branch" }) })
    assert.equal(page.props.priceSuggestion, undefined)
    const form = render(page.type, page.props)
    const card = find(form, (node) => node.type === ProductCard)
    const variant = find(render(card.type, card.props), (node) => node.type === SizeForm)
    const size = render(variant.type, variant.props)
    assert.equal(find(size, (node) => node.props?.children === "Usar precio sugerido"), undefined)
})
