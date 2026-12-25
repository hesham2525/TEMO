import { cairoToday, fieldLabel, tr } from './ui'
import type { Lang, Row, View } from './ui'

export const modulePaths: Partial<Record<View, string>> = {
  inventory: '/api/products', requests: '/api/customer-requests', sales: '/api/sales', commissions: '/api/commissions', expenses: '/api/expenses', employees: '/api/employees', credit: '/api/credit', money: '/api/money/overview', transfers: '/api/payment-transfers', prices: '/api/price-references',
}
export const viewNames: Record<View, [string, string]> = {
  dashboard: ['نظرة عامة', 'Overview'], inventory: ['المخزون', 'Inventory'], requests: ['طلبات العملاء', 'Customer requests'], sales: ['المبيعات', 'Sales'], commissions: ['العمولات', 'Commissions'], expenses: ['المصروفات', 'Expenses'], financials: ['التقارير المالية', 'Financial reports'], employees: ['الموظفون', 'Employees'], customers: ['العملاء', 'Customers'], credit: ['آجل العملاء والموردين', 'Customer & supplier credit'], money: ['النقد والحسابات', 'Money'], transfers: ['التحويلات', 'Transfers'], prices: ['استعلام الأسعار', 'Price inquiry'], settings: ['الإعدادات', 'Settings'],
}
export const viewName = (view: View, lang: Lang) => viewNames[view][lang === 'ar' ? 0 : 1]
export const descriptions: Record<View, [string, string]> = {
  dashboard: ['كل ما تحتاجه لبدء يوم عمل منظّم.', 'A clear view of your store, ready for the day ahead.'],
  inventory: ['كل جهاز له سجل مستقل. تابع أجهزتك وتفاصيلها من مكان واحد.', 'Every phone, individually tracked. Manage your devices in one place.'],
  requests: ['اعرف ما يبحث عنه عملاؤك، ووصلهم بالجهاز المناسب.', 'Understand what your customers want. Find the right device for them.'],
  sales: ['سجلات البيع، بيانات المشترين، وتفاصيل الدفعات.', 'Your sales, buyer information, and payment allocations.'],
  commissions: ['إدارة العمولات المستقلة ودفعاتها بكل وضوح.', 'Keep independent commissions and their payments organized.'],
  expenses: ['سجّل مصروفات العمل وتابع وسائل الدفع والتصحيحات.', 'Keep track of business expenses, payments, and corrections.'],
  financials: ['أرقام واضحة من سجلاتك الفعلية، حسب توقيت القاهرة.', 'A clear picture of recorded finances, on Cairo business dates.'],
  employees: ['إدارة حسابات فريقك وحالة الوصول إلى مساحة العمل.', 'Manage your team’s accounts and workspace access.'],
  customers: ['قائمة تلقائية من العملاء الموجودين في الطلبات والمبيعات.', 'A combined list of customers from requests and sales.'],
  credit: ['تابع مديونيات العملاء والموردين وأقساطهم من مكان واحد.', 'Manage customer and supplier balances and installments in one place.'],
  money: ['إدارة الإضافات الرأسمالية ورؤية أرصدة الحسابات.', 'Manage funds additions and current account balances.'],
  transfers: ['سجّل التحويلات بين وسائل الدفع.', 'Record movements between payment methods.'],
  prices: ['مرجع أسعار مستقل عن المخزون والمبيعات والأرباح.', 'A reference price list, separate from stock and finances.'],
  settings: ['اضبط تفضيلات مساحة العمل وأمان حسابك.', 'Make the workspace yours and keep your account secure.'],
}
export const createNames: Partial<Record<View, [string, string]>> = {
  inventory: ['إضافة هاتف', 'Add phone'], requests: ['إضافة طلب', 'Add request'], sales: ['تسجيل بيع', 'Record sale'], commissions: ['إضافة عمولة', 'Add commission'], expenses: ['إضافة مصروف', 'Add expense'], employees: ['إضافة موظف', 'Add employee'], transfers: ['إضافة تحويل', 'Add transfer'], money: ['إضافة أموال', 'Add funds'],
}
export const createName = (view: View, lang: Lang) => (createNames[view] || ['إضافة', 'Add'])[lang === 'ar' ? 0 : 1]

export type ReportKey = 'overview' | 'daily' | 'dailyCollections' | 'monthly' | 'collections' | 'transactions' | 'expenses'
export const reports: { key: ReportKey; ar: string; en: string; endpoint: string; mode: 'range' | 'date' | 'month'; paginated?: boolean }[] = [
  { key: 'overview', ar: 'نظرة عامة', en: 'Overview', endpoint: '/api/financials/overview', mode: 'range' },
  { key: 'daily', ar: 'الأداء اليومي', en: 'Daily performance', endpoint: '/api/financials/daily', mode: 'date' },
  { key: 'monthly', ar: 'الأداء الشهري', en: 'Monthly performance', endpoint: '/api/financials/monthly', mode: 'month' },
  { key: 'dailyCollections', ar: 'التحصيلات اليومية', en: 'Daily collections', endpoint: '/api/financials/daily-collections', mode: 'date' },
  { key: 'collections', ar: 'تفاصيل التحصيلات', en: 'Collections', endpoint: '/api/financials/collections-breakdown', mode: 'range', paginated: true },
  { key: 'transactions', ar: 'كشف الحركة', en: 'Movement ledger', endpoint: '/api/financials/transactions', mode: 'range', paginated: true },
  { key: 'expenses', ar: 'تفاصيل المصروفات', en: 'Expense breakdown', endpoint: '/api/financials/expenses-breakdown', mode: 'range', paginated: true },
]
export type Filters = { paymentMethod: string; transactionType: string; query: string; status: string; requestType: string; model: string; condition: string; storage: string; minPrice: string; maxPrice: string; startDate: string; endDate: string; date: string; month: string }
export function initialFilters(): Filters {
  const today = cairoToday()
  return { paymentMethod: '', transactionType: '', query: '', status: '', requestType: '', model: '', condition: '', storage: '', minPrice: '', maxPrice: '', startDate: today, endDate: today, date: today, month: today.slice(0, 7) }
}
export function listUrl(view: View, page: number, filters: Filters, reportKey: ReportKey = 'overview'): string {
  const params = new URLSearchParams()
  let endpoint = modulePaths[view] || ''
  if (view === 'financials') {
    const report = reports.find(r => r.key === reportKey) || reports[0]
    endpoint = report.endpoint
    if (report.mode === 'date') params.set('date', filters.date)
    else if (report.mode === 'month') {
      const [year, month] = filters.month.split('-')
      params.set('year', year); params.set('month', String(Number(month)))
    } else {
      params.set(report.key === 'overview' ? 'startDate' : 'StartDate', filters.startDate)
      params.set(report.key === 'overview' ? 'endDate' : 'EndDate', filters.endDate)
    }
    if (reportKey === 'transactions') {
      if (filters.paymentMethod) params.set('PaymentMethod', filters.paymentMethod)
      if (filters.transactionType) params.set('TransactionType', filters.transactionType)
    }
    if (report.paginated) { params.set('PageNumber', String(page)); params.set('PageSize', '20') }
  } else if (view !== 'employees') {
    params.set('PageNumber', String(page)); params.set('PageSize', '20')
    if ((view === 'inventory' || view === 'requests') && filters.query) params.set('Brand', filters.query)
    if (view === 'inventory' || view === 'requests') {
      if (filters.model) params.set('Model', filters.model)
      if (filters.condition) params.set('Condition', filters.condition)
    }
    if (view === 'requests' && filters.requestType) params.set('RequestType', filters.requestType)
    if (view === 'inventory') {
      if (filters.storage) params.set('StorageGB', filters.storage)
      if (filters.minPrice) params.set('MinSellingPrice', filters.minPrice)
      if (filters.maxPrice) params.set('MaxSellingPrice', filters.maxPrice)
    }
    if (filters.status) params.set('Status', filters.status)
    if (view === 'transfers') {
      if (filters.startDate) params.set('StartDate', filters.startDate)
      if (filters.endDate) params.set('EndDate', filters.endDate)
    }
    if (view === 'credit') params.set('direction', filters.status === 'Payable' ? 'Payable' : 'Receivable')
  }
  return `${endpoint}${params.size ? `?${params}` : ''}`
}
export function responseRows(data: unknown): Row[] {
  if (Array.isArray(data)) return data.filter(v => v !== null && typeof v === 'object') as Row[]
  if (!data || typeof data !== 'object') return []
  const row = data as Row
  return Array.isArray(row.items) ? row.items as Row[] : []
}
export function responseTotal(data: unknown): number | null {
  if (Array.isArray(data)) return data.length
  if (!data || typeof data !== 'object') return null
  const row = data as Row
  if (typeof row.totalCount === 'number') return row.totalCount
  if (row.pagination && typeof row.pagination === 'object' && typeof (row.pagination as Row).totalCount === 'number') return (row.pagination as Row).totalCount as number
  return null
}
export function statusOptions(view: View): string[] {
  return view === 'inventory' ? ['Available', 'Sold'] : view === 'requests' ? ['Active', 'Fulfilled', 'Cancelled'] : view === 'sales' ? ['Completed', 'Cancelled'] : ['Active', 'Cancelled']
}
export function filterHint(view: View, lang: Lang) {
  return view === 'inventory' || view === 'requests' ? tr(lang, 'بحث بالعلامة التجارية…', 'Filter by brand…') : fieldLabel('status', lang)
}

export const productModels: Record<string, string[]> = {
  Apple: [
    'iPhone (original)', 'iPhone 3G', 'iPhone 3GS', 'iPhone 4', 'iPhone 4S', 'iPhone 5', 'iPhone 5c', 'iPhone 5s', 'iPhone 6', 'iPhone 6 Plus', 'iPhone 6s', 'iPhone 6s Plus', 'iPhone SE (2016)', 'iPhone 7', 'iPhone 7 Plus', 'iPhone 8', 'iPhone 8 Plus', 'iPhone X', 'iPhone XR', 'iPhone XS', 'iPhone XS Max', 'iPhone 11', 'iPhone 11 Pro', 'iPhone 11 Pro Max', 'iPhone SE (2020)', 'iPhone 12', 'iPhone 12 mini', 'iPhone 12 Pro', 'iPhone 12 Pro Max', 'iPhone 13', 'iPhone 13 mini', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone SE (2022)', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max', 'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'iPhone 17', 'iPhone 17 Air', 'iPhone 17 Pro', 'iPhone 17 Pro Max',
    'iPad (original)', 'iPad 2', 'iPad (3rd generation)', 'iPad (4th generation)', 'iPad (5th generation)', 'iPad (6th generation)', 'iPad (7th generation)', 'iPad (8th generation)', 'iPad (9th generation)', 'iPad (10th generation)', 'iPad (A16)', 'iPad mini', 'iPad mini 2', 'iPad mini 3', 'iPad mini 4', 'iPad mini (5th generation)', 'iPad mini (6th generation)', 'iPad mini (A17 Pro)', 'iPad Air', 'iPad Air 2', 'iPad Air (3rd generation)', 'iPad Air (4th generation)', 'iPad Air (5th generation)', 'iPad Air (M2)', 'iPad Air (M3)', 'iPad Pro 9.7-inch', 'iPad Pro 10.5-inch', 'iPad Pro 11-inch (1st generation)', 'iPad Pro 11-inch (2nd generation)', 'iPad Pro 11-inch (3rd generation)', 'iPad Pro 11-inch (4th generation)', 'iPad Pro 11-inch (M4)', 'iPad Pro 12.9-inch (1st generation)', 'iPad Pro 12.9-inch (2nd generation)', 'iPad Pro 12.9-inch (3rd generation)', 'iPad Pro 12.9-inch (4th generation)', 'iPad Pro 12.9-inch (5th generation)', 'iPad Pro 12.9-inch (6th generation)', 'iPad Pro 13-inch (M4)'
  ],
  Samsung: [
    'Galaxy S', 'Galaxy S II', 'Galaxy S III', 'Galaxy S4', 'Galaxy S5', 'Galaxy S6', 'Galaxy S6 edge', 'Galaxy S7', 'Galaxy S7 edge', 'Galaxy S8', 'Galaxy S8+', 'Galaxy S9', 'Galaxy S9+', 'Galaxy S10e', 'Galaxy S10', 'Galaxy S10+', 'Galaxy S20', 'Galaxy S20+', 'Galaxy S20 Ultra', 'Galaxy S21', 'Galaxy S21+', 'Galaxy S21 Ultra', 'Galaxy S22', 'Galaxy S22+', 'Galaxy S22 Ultra', 'Galaxy S23', 'Galaxy S23+', 'Galaxy S23 Ultra', 'Galaxy S24', 'Galaxy S24+', 'Galaxy S24 Ultra', 'Galaxy S25', 'Galaxy S25+', 'Galaxy S25 Ultra', 'Galaxy Note 8', 'Galaxy Note 9', 'Galaxy Note 10', 'Galaxy Note 10+', 'Galaxy Note 20', 'Galaxy Note 20 Ultra', 'Galaxy A01', 'Galaxy A02', 'Galaxy A03', 'Galaxy A04', 'Galaxy A05', 'Galaxy A10', 'Galaxy A11', 'Galaxy A12', 'Galaxy A13', 'Galaxy A14', 'Galaxy A15', 'Galaxy A16', 'Galaxy A20', 'Galaxy A21s', 'Galaxy A22', 'Galaxy A23', 'Galaxy A24', 'Galaxy A25', 'Galaxy A30', 'Galaxy A31', 'Galaxy A32', 'Galaxy A33', 'Galaxy A34', 'Galaxy A35', 'Galaxy A50', 'Galaxy A51', 'Galaxy A52', 'Galaxy A53', 'Galaxy A54', 'Galaxy A55', 'Galaxy A56', 'Galaxy M12', 'Galaxy M13', 'Galaxy M14', 'Galaxy M21', 'Galaxy M31', 'Galaxy M32', 'Galaxy M33', 'Galaxy M34', 'Galaxy M51', 'Galaxy M52', 'Galaxy F12', 'Galaxy F13', 'Galaxy F23', 'Galaxy Z Flip', 'Galaxy Z Flip 3', 'Galaxy Z Flip 4', 'Galaxy Z Flip 5', 'Galaxy Z Flip 6', 'Galaxy Z Fold', 'Galaxy Z Fold 2', 'Galaxy Z Fold 3', 'Galaxy Z Fold 4', 'Galaxy Z Fold 5', 'Galaxy Z Fold 6', 'Galaxy Tab A7', 'Galaxy Tab A8', 'Galaxy Tab A9', 'Galaxy Tab S6 Lite', 'Galaxy Tab S7', 'Galaxy Tab S7+', 'Galaxy Tab S8', 'Galaxy Tab S8+', 'Galaxy Tab S8 Ultra', 'Galaxy Tab S9', 'Galaxy Tab S9+', 'Galaxy Tab S9 Ultra', 'Galaxy Tab S10+', 'Galaxy Tab S10 Ultra'
  ]
}
export const productStorageOptions = ['64', '128', '256', '512', '1024', '2048'].map(value => ({ value, label: value === '1024' ? '1 TB (1024 GB)' : value === '2048' ? '2 TB (2048 GB)' : `${value} GB` }))
