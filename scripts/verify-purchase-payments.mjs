import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Unit checks for the purchase payment rules: existing stock isolation, Full/Partial/Credit
// payload shapes, split allocations, zero cost, operationId stability, and edit safety.
const temp = mkdtempSync(new URL('../node_modules/.purchase-test-', import.meta.url).pathname)
try {
  for (const [name, ext] of [['ui', 'tsx'], ['purchase-payments', 'ts']]) {
    const source = readFileSync(new URL(`../src/${name}.${ext}`, import.meta.url), 'utf8').replaceAll("from './ui'", "from './ui.mjs'")
    writeFileSync(`${temp}/${name}.mjs`, ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText)
  }
  const { buildAcquisition, productPayload, cents } = await import(pathToFileURL(`${temp}/purchase-payments.mjs`))

  const seller = { sellerName: 'Supplier', sellerPhone: '01012345678', sellerNationalId: '' }
  const noSeller = { sellerName: '', sellerPhone: '', sellerNationalId: '' }
  const rows = list => list.map(([method, amountText]) => ({ method, amountText }))
  const build = over => buildAcquisition({ lang: 'ar', entryType: 'NewPurchase', cost: '20000', rows: rows([]), seller, ...over })
  const fill = (form, entries) => entries.forEach(([key, value]) => form.append(key, value))

  // 1 — مخزون سابق: inventory cost only, no financial fields even with stale payment input.
  const stock = build({ entryType: 'ExistingStock', mode: 'Full', split: true, rows: rows([['Cash', '5000']]) })
  assert.deepEqual(stock, seller)
  assert.equal('paymentMode' in stock, false)
  assert.equal('paymentMethod' in stock, false)
  assert.equal('payments' in stock, false)
  assert.equal(build({ entryType: 'ExistingStock', seller: noSeller, rows: rows([['Cash', '5000']]) }), undefined)
  const stockForm = new FormData()
  fill(stockForm, [['brand', 'Apple'], ['model', 'iPhone 16'], ['condition', 'Used'], ['storageGB', '128'], ['sellingPrice', '23000'], ['purchasePrice', '20000'], ['isTaxExempt', 'true'], ['entryType', 'ExistingStock'], ['operationId', '9e7a4b52-1c33-4a4e-9a5e-2f6d8b0c7a11'], ['initialPaymentMode', 'Full'], ['initialPaymentAmount', '5000'], ['sellerName', 'مخزن'], ['sellerPhone', '01000000000']])
  const stockPayload = productPayload(stockForm, true, 'ar')
  assert.equal(stockPayload.entryType, 'ExistingStock')
  assert.equal(stockPayload.purchasePrice, 20000)
  assert.equal(stockPayload.operationId, '9e7a4b52-1c33-4a4e-9a5e-2f6d8b0c7a11')
  assert.deepEqual(stockPayload.acquisition, { sellerName: 'مخزن', sellerPhone: '01000000000', sellerNationalId: '' })
  assert.equal('paymentMode' in stockPayload.acquisition, false)
  assert.equal('paymentMethod' in stockPayload.acquisition, false)
  assert.equal('payments' in stockPayload.acquisition, false)

  // 2 — Full with any method needs no typed amount and sends the selected mode/method.
  for (const method of ['Cash', 'InstaPay', 'POS', 'ElectronicWallet']) {
    const full = build({ mode: 'Full', rows: rows([[method, '']]) })
    assert.deepEqual(full, { ...seller, paymentMode: 'Full', paymentMethod: method })
    assert.equal('payments' in full, false)
  }
  assert.throws(() => build({ mode: 'Full', rows: rows([['Bitcoin', '']]) }))

  // 3 — Full derives the paid amount from the cost: no amount ever travels in the payload.
  const fullSingle = build({ mode: 'Full', rows: rows([['Cash', '']]) })
  assert.ok(!('amount' in fullSingle) && !('payments' in fullSingle))

  // 4 — Partial 5000 of 20000: only 5000 leaves cash, 15000 stays owed to the supplier.
  const partial = build({ mode: 'Partial', rows: rows([['Cash', '5000']]) })
  assert.deepEqual(partial, { ...seller, paymentMode: 'Partial', payments: [{ paymentMethod: 'Cash', amount: 5000 }] })
  for (const bad of [['Cash', '0'], ['Cash', '-1'], ['Cash', '20000'], ['Cash', '25000'], ['Cash', '5000.123'], ['Bitcoin', '5000']])
    assert.throws(() => build({ mode: 'Partial', rows: rows([bad]) }), bad[1])
  assert.throws(() => build({ mode: 'Partial', rows: rows([['Cash', '5000']]), seller: noSeller }))
  assert.throws(() => build({ mode: 'Partial', rows: rows([]) }))

  // 5 — Credit: no payment rows, supplier details mandatory for a positive cost.
  const credit = build({ mode: 'Credit', rows: rows([['Cash', '']]) })
  assert.deepEqual(credit, { ...seller, paymentMode: 'Credit', payments: [] })
  assert.equal('paymentMethod' in credit, false)
  assert.throws(() => build({ mode: 'Credit', seller: noSeller }))
  assert.deepEqual(build({ mode: 'Credit', cost: '0', seller: noSeller }), { paymentMode: 'Credit', payments: [] })

  // 6 — Split Full allocations must equal the cost exactly and affect each chosen account once.
  const split = build({ mode: 'Full', split: true, rows: rows([['Cash', '12000'], ['InstaPay', '8000']]) })
  assert.deepEqual(split, { ...seller, paymentMode: 'Full', payments: [{ paymentMethod: 'Cash', amount: 12000 }, { paymentMethod: 'InstaPay', amount: 8000 }] })
  assert.equal('paymentMethod' in split, false)
  assert.throws(() => build({ mode: 'Full', split: true, rows: rows([['Cash', '12000'], ['InstaPay', '7000']]) }))
  assert.throws(() => build({ mode: 'Full', split: true, rows: rows([]) }))
  assert.throws(() => build({ mode: 'Partial', rows: rows([['Cash', '15000'], ['InstaPay', '6000']]) }))
  const partialSplit = build({ mode: 'Partial', rows: rows([['Cash', '3000'], ['InstaPay', '2000']]) })
  assert.deepEqual(partialSplit.payments, [{ paymentMethod: 'Cash', amount: 3000 }, { paymentMethod: 'InstaPay', amount: 2000 }])

  // 7 — A zero-cost full purchase creates no payment rows or method.
  assert.deepEqual(build({ mode: 'Full', cost: '0', rows: rows([['Cash', '']]) }), { ...seller, paymentMode: 'Full' })
  assert.deepEqual(build({ mode: 'Full', cost: '0', split: true, rows: rows([]) }), { ...seller, paymentMode: 'Full' })
  assert.deepEqual(build({ mode: 'Full', cost: '0', seller: noSeller, split: true, rows: rows([]) }), { paymentMode: 'Full' })
  assert.throws(() => build({ mode: 'Partial', cost: '0', rows: rows([['Cash', '1']]) }))

  // 8 — Retries keep the same operationId: identical FormData resolves to identical payloads.
  const retryForm = new FormData()
  fill(retryForm, [['brand', 'Apple'], ['model', 'iPhone 16'], ['condition', 'Used'], ['storageGB', '128'], ['sellingPrice', '23000'], ['purchasePrice', '20000'], ['isTaxExempt', 'true'], ['entryType', 'NewPurchase'], ['initialPaymentMode', 'Full'], ['initialPaymentSplit', '1'], ['initialPaymentMethod', 'Cash'], ['initialPaymentAmount', '12000'], ['initialPaymentMethod2', 'InstaPay'], ['initialPaymentAmount2', '8000'], ['operationId', '5f0c1d2e-3a4b-4c5d-8e9f-0a1b2c3d4e5f']])
  const first = productPayload(retryForm, true, 'ar')
  const second = productPayload(retryForm, true, 'ar')
  assert.equal(first.operationId, second.operationId)
  assert.deepEqual(first, second)
  const noIdForm = new FormData()
  fill(noIdForm, [['brand', 'Apple'], ['model', 'iPhone 16'], ['condition', 'Used'], ['storageGB', '128'], ['sellingPrice', '23000'], ['purchasePrice', '20000'], ['isTaxExempt', 'true'], ['entryType', 'NewPurchase'], ['initialPaymentMode', 'Credit'], ['sellerName', 'Supplier'], ['sellerPhone', '01012345678']])
  assert.match(productPayload(noIdForm, true, 'ar').operationId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  const creditPayload = productPayload(noIdForm, true, 'ar')
  assert.deepEqual(creditPayload.acquisition, { ...seller, paymentMode: 'Credit', payments: [] })

  // 9 — Edits and photo flows never create payments: update payloads carry seller metadata only.
  const editForm = new FormData()
  fill(editForm, [['brand', 'Apple'], ['model', 'iPhone 16'], ['condition', 'Used'], ['storageGB', '128'], ['sellingPrice', '23000'], ['purchasePrice', '20000'], ['isTaxExempt', 'false'], ['sellerName', 'Supplier'], ['sellerPhone', '01012345678'], ['sellerNationalId', '29801010101111'], ['initialPaymentAmount', '9999'], ['initialPaymentMethod', 'Cash']])
  const editPayload = productPayload(editForm, false, 'ar')
  assert.equal('entryType' in editPayload, false)
  assert.equal('operationId' in editPayload, false)
  assert.deepEqual(editPayload.acquisition, { sellerName: 'Supplier', sellerPhone: '01012345678', sellerNationalId: '29801010101111' })
  assert.equal('payments' in editPayload.acquisition, false)
  assert.equal('paymentMode' in editPayload.acquisition, false)

  // 10 — Installment precision helpers: exact decimal cents, no rounding.
  assert.equal(cents('20000'), 2000000n)
  assert.equal(cents('0.5'), 50n)
  assert.equal(cents('0.05'), 5n)
  assert.equal(cents('1.234'), null)
  assert.equal(cents('12,000'), null)
  assert.equal(cents(''), null)
  assert.equal(cents('-1'), null)

  console.log('Purchase payments checks passed (existing stock isolation, Full/Partial/Credit payloads, split allocations, zero cost, operationId stability, edit safety, precision).')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
