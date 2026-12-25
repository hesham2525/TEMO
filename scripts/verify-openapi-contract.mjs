import fs from 'node:fs'

const spec = JSON.parse(fs.readFileSync(new URL('../docs/openapi.json', import.meta.url)))
const schemas = spec.components.schemas
const expectedEnums = {
  PaymentMethod: ['Cash', 'ElectronicWallet', 'InstaPay', 'POS'],
  PurchasePaymentMode: ['Full', 'Partial', 'Credit'],
  InventoryEntryType: ['NewPurchase', 'ExistingStock'],
  ProductCondition: ['New', 'Used'],
  ProductStatus: ['Available', 'Sold'],
  CustomerRequestStatus: ['Active', 'Fulfilled', 'Cancelled'],
  SaleStatus: ['Completed', 'Cancelled'],
  CommissionStatus: ['Active', 'Cancelled'],
  ExpenseStatus: ['Active', 'Cancelled'],
}
const failures = []
for (const [name, values] of Object.entries(expectedEnums)) {
  const actual = schemas[name]?.enum || []
  if (JSON.stringify(actual) !== JSON.stringify(values)) failures.push(`${name}: ${JSON.stringify(actual)}`)
}
const requiredPaths = ['/api/auth/login', '/api/products', '/api/sales', '/api/commissions', '/api/expenses', '/api/customer-requests', '/api/financials/overview', '/api/employees', '/api/public/customer-requests']
for (const path of requiredPaths) if (!spec.paths[path]) failures.push(`missing path ${path}`)
if (!schemas.ProductWriteRequest?.properties?.acquisition) failures.push('ProductWriteRequest.acquisition missing')
if (!schemas.ProductWriteRequest?.properties?.entryType) failures.push('ProductWriteRequest.entryType missing')
if (!schemas.ProductWriteRequest?.properties?.operationId) failures.push('ProductWriteRequest.operationId missing')
if (!schemas.AcquisitionRequest?.properties?.paymentMode) failures.push('AcquisitionRequest.paymentMode missing')
if (!schemas.AcquisitionRequest?.properties?.paymentMethod) failures.push('AcquisitionRequest.paymentMethod missing')
if (!schemas.ProductResponse?.properties?.entryType) failures.push('ProductResponse.entryType missing')
if (!schemas.CreateSaleRequest?.properties?.payments) failures.push('CreateSaleRequest.payments missing')
if (!schemas.CreateCommissionRequest?.properties?.payments) failures.push('CreateCommissionRequest.payments missing')
console.log(JSON.stringify({ operations: Object.values(spec.paths).reduce((sum, path) => sum + Object.keys(path).length, 0), failures }, null, 2))
if (failures.length) process.exitCode = 1
