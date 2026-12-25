import type { Row } from './ui'

// Transaction types verified against the server's published OpenAPI schema.
export const movementEvents = [
  { key: 'salesIncome', type: 'SaleIncome', direction: 1 },
  { key: 'commissionIncome', type: 'CommissionIncome', direction: 1 },
  { key: 'purchasePayments', type: 'PurchasePayment', direction: -1 },
  { key: 'expensesTotal', type: 'Expense', direction: -1 },
  { key: 'salesRefunds', type: 'SaleRefund', direction: -1 },
  { key: 'commissionRefunds', type: 'CommissionRefund', direction: -1 },
  { key: 'expenseReversals', type: 'ExpenseReversal', direction: 1 },
  { key: 'historicalReceivablePayments', type: 'HistoricalReceivablePayment', direction: 1 },
  { key: 'historicalPayablePayments', type: 'HistoricalPayablePayment', direction: -1 },
  { key: 'initialCapital', type: 'InitialCapital', direction: 1 },
  { key: 'additionalCapital', type: 'AdditionalCapital', direction: 1 },
  { key: 'externalFunds', type: 'ExternalFunds', direction: 1 },
  { key: 'transfersIn', type: 'TransferIn', direction: 1 },
  { key: 'transfersOut', type: 'TransferOut', direction: -1 },
] as const

export function eventAmount(row: Row): number | null {
  const event = movementEvents.find(event => event.type === row.transactionType)
  return event && typeof row.amount === 'number' && Number.isFinite(row.amount) ? row.amount * event.direction : null
}

export function sourceUrl(row: Row): string | null {
  const id = typeof row.sourceId === 'string' && row.sourceId ? encodeURIComponent(row.sourceId) : null
  const type = row.transactionType
  // Purchase source IDs refer to acquisitions; the acquisition endpoint takes a product ID.
  if (type === 'PurchasePayment') return typeof row.productId === 'string' && row.productId ? `/api/products/${encodeURIComponent(row.productId)}/acquisition` : null
  if (!id) return null
  if (type === 'SaleIncome' || type === 'SaleRefund') return `/api/sales/${id}`
  if (type === 'CommissionIncome' || type === 'CommissionRefund') return `/api/commissions/${id}`
  if (type === 'Expense' || type === 'ExpenseReversal') return `/api/expenses/${id}`
  if (type === 'TransferIn' || type === 'TransferOut') return `/api/payment-transfers/${id}`
  if (type === 'InitialCapital' || type === 'AdditionalCapital' || type === 'ExternalFunds') return `/api/money/additions/${id}`
  if (type === 'HistoricalReceivablePayment' || type === 'HistoricalPayablePayment') return `/api/historical-debts/${id}`
  return null
}

export function reportRange(mode: 'range' | 'date' | 'month', filters: { startDate: string; endDate: string; date: string; month: string }) {
  if (mode === 'date') return { startDate: filters.date, endDate: filters.date }
  if (mode === 'month') {
    const [year, month] = filters.month.split('-').map(Number)
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
    return { startDate: `${filters.month}-01`, endDate: `${filters.month}-${lastDay}` }
  }
  return { startDate: filters.startDate, endDate: filters.endDate }
}
