// Deployment gate: inspect the LIVE production OpenAPI document and confirm the
// purchase-payment contract before the updated frontend ships.
// - AcquisitionRequest must expose paymentMode and paymentMethod.
// - PurchasePaymentMode must contain Full, Partial, Credit.
// - InventoryEntryType must contain NewPurchase, ExistingStock, and ProductResponse.entryType
//   must be exposed (the observable signal that the PersistInventoryEntryType migration is live).
// - Later supplier installments must go through POST /api/acquisitions/{id}/payments (SettlementRequest).
const specUrl = process.env.LIVE_SWAGGER_URL || 'https://temo.runasp.net/swagger/v1/swagger.json'
try {
  const response = await fetch(specUrl)
  if (!response.ok) { console.error(`Live swagger unreachable (HTTP ${response.status})`); process.exit(1) }
  const spec = await response.json()
  const schemas = spec.components?.schemas || {}
  const failures = []
  const expectEnum = (name, values) => {
    const actual = schemas[name]?.enum
    if (JSON.stringify(actual) !== JSON.stringify(values)) failures.push(`${name}: expected ${JSON.stringify(values)}, got ${JSON.stringify(actual)}`)
  }
  expectEnum('PurchasePaymentMode', ['Full', 'Partial', 'Credit'])
  expectEnum('InventoryEntryType', ['NewPurchase', 'ExistingStock'])
  const methods = schemas.PaymentMethod?.enum || []
  for (const method of ['Cash', 'InstaPay', 'POS', 'ElectronicWallet']) if (!methods.includes(method)) failures.push(`PaymentMethod is missing ${method}`)
  const acquisition = schemas.AcquisitionRequest?.properties || {}
  for (const key of ['paymentMode', 'paymentMethod']) if (!acquisition[key]) failures.push(`AcquisitionRequest.${key} is missing`)
  if (acquisition.paymentMode && acquisition.paymentMode.$ref !== '#/components/schemas/PurchasePaymentMode') failures.push(`AcquisitionRequest.paymentMode has an unexpected type: ${JSON.stringify(acquisition.paymentMode)}`)
  if (!schemas.ProductResponse?.properties?.entryType) failures.push('ProductResponse.entryType is missing (entry-type migration not observable)')
  const write = schemas.ProductWriteRequest?.properties || {}
  for (const key of ['entryType', 'operationId', 'acquisition', 'purchasePrice']) if (!write[key]) failures.push(`ProductWriteRequest.${key} is missing`)
  const settlement = schemas.SettlementRequest?.properties || {}
  for (const key of ['paymentId', 'paymentMethod', 'amount']) if (!settlement[key]) failures.push(`SettlementRequest.${key} is missing`)
  for (const path of ['/api/products', '/api/products/{id}/acquisition', '/api/acquisitions/{id}/payments', '/api/money/overview', '/api/credit']) if (!spec.paths[path]) failures.push(`missing path ${path}`)
  if (!spec.paths['/api/acquisitions/{id}/payments']?.post) failures.push('POST /api/acquisitions/{id}/payments is missing')
  if (!spec.paths['/api/products/{id}/acquisition']?.put) failures.push('PUT /api/products/{id}/acquisition is missing')
  console.log(JSON.stringify({ url: response.url, operations: Object.values(spec.paths).reduce((sum, path) => sum + Object.keys(path).length, 0), failures }, null, 2))
  if (failures.length) process.exitCode = 1
  else console.log('Live API contract matches the purchase-payment integration requirements.')
} catch (error) {
  console.error('Live swagger could not be inspected:', error instanceof Error ? error.message : error)
  process.exit(1)
}
