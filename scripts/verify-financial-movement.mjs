import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const temp = mkdtempSync(new URL('../node_modules/.financial-test-', import.meta.url).pathname)
try {
  for (const name of ['ui', 'financial-events', 'financial-movement', 'data']) {
    const source = readFileSync(new URL(`../src/${name}.${['financial-events', 'data'].includes(name) ? 'ts' : 'tsx'}`, import.meta.url), 'utf8').replaceAll("from './ui'", "from './ui.mjs'").replaceAll("from './financial-events'", "from './financial-events.mjs'")
    writeFileSync(`${temp}/${name}.mjs`, ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText)
  }
  const { MovementBreakdown } = await import(pathToFileURL(`${temp}/financial-movement.mjs`))
  const render = (data, compact = false, lang = 'ar') => renderToStaticMarkup(createElement(MovementBreakdown, { data, compact, lang }))
  const data = Object.freeze({ purchasePayments: 49000, netRecordedMovement: -49000 })
  for (const compact of [false, true]) {
    const html = render(data, compact)
    assert.match(html, /مدفوعات شراء الهواتف/)
    assert.equal((html.match(/−49,000/g) || []).length, 2)
    assert.match(html, /movement-outgoing/)
    assert.match(html, /dir="ltr"/)
  }
  const html = render({ initialCapital: 100, additionalCapital: 200, externalFunds: 300, transfersIn: 400, transfersOut: 50, salesRefunds: 60, commissionRefunds: 70, historicalPayablePayments: 80, expenseReversals: 90, netRecordedMovement: -123 })
  for (const value of ['+100', '+200', '+300', '+400', '−50', '−60', '−70', '−80', '+90', '−123']) assert.ok(html.includes(value), value)
  assert.match(html, /movement-incoming/)
  assert.doesNotMatch(render({ purchasePayments: null, expensesTotal: NaN }), /NaN|undefined|−0/)
  assert.match(render({ netRecordedMovement: 0 }, true), />0 /)
  assert.match(render(data, true, 'en'), /Phone purchase payments/)
  assert.equal(data.purchasePayments, 49000)
  const { movementEvents, eventAmount, sourceUrl, reportRange } = await import(pathToFileURL(`${temp}/financial-events.mjs`))
  const { listUrl, initialFilters } = await import(pathToFileURL(`${temp}/data.mjs`))
  assert.equal(movementEvents.length, 14)
  for (const event of movementEvents) assert.equal(eventAmount({ transactionType: event.type, amount: 100 }), event.direction * 100)
  assert.equal(eventAmount({ transactionType: 'Unknown', amount: 100 }), null)
  assert.equal(sourceUrl({ transactionType: 'PurchasePayment', sourceId: 'acquisition', productId: 'phone' }), '/api/products/phone/acquisition')
  assert.equal(sourceUrl({ transactionType: 'PurchasePayment', sourceId: 'acquisition' }), null)
  for (const type of ['TransferIn', 'TransferOut']) assert.equal(sourceUrl({ transactionType: type, sourceId: 'shared' }), '/api/payment-transfers/shared')
  const dates = { startDate: '2026-11-25', endDate: '2026-11-25', date: '2026-10-12', month: '2024-02' }
  assert.deepEqual(reportRange('range', dates), { startDate: '2026-11-25', endDate: '2026-11-25' })
  assert.deepEqual(reportRange('date', dates), { startDate: '2026-10-12', endDate: '2026-10-12' })
  assert.deepEqual(reportRange('month', dates), { startDate: '2024-02-01', endDate: '2024-02-29' })
  const url = new URL(listUrl('financials', 2, { ...initialFilters(), ...dates, paymentMethod: 'Cash', transactionType: 'PurchasePayment' }, 'transactions'), 'https://test.invalid')
  for (const [key, value] of Object.entries({ StartDate: '2026-11-25', EndDate: '2026-11-25', PaymentMethod: 'Cash', TransactionType: 'PurchasePayment', PageNumber: '2', PageSize: '20' })) assert.equal(url.searchParams.get(key), value)
  assert.match(renderToStaticMarkup(createElement(MovementBreakdown, { data, lang: 'ar', onSelect: () => {} })), /عرض معاملات مدفوعات شراء الهواتف/)
  console.log('Financial movement rendering checks passed (Arabic/English, purchases, transfers, refunds, backend net, missing/zero fields).')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
