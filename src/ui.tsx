/* eslint-disable react-refresh/only-export-components */
import { cloneElement, isValidElement, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { InputHTMLAttributes, ReactElement, ReactNode } from 'react'

export type Lang = 'ar' | 'en'
export type Role = 'Owner' | 'Employee'
export type View = 'dashboard' | 'inventory' | 'requests' | 'sales' | 'commissions' | 'expenses' | 'financials' | 'employees' | 'customers' | 'credit' | 'money' | 'transfers' | 'prices' | 'settings'
export type Row = Record<string, unknown>
export const tr = (lang: Lang, ar: string, en: string) => lang === 'ar' ? ar : en

export function cairoToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)?.value).join('-')
}

const fields: Record<string, [string, string]> = {
  fromMethod: ['من وسيلة دفع', 'From payment method'], toMethod: ['إلى وسيلة دفع', 'To payment method'], source: ['المصدر', 'Source'], paidAmount: ['المدفوع', 'Paid'], outstandingAmount: ['المتبقي', 'Outstanding'], isFullyPaid: ['مدفوع بالكامل', 'Fully paid'], paymentId: ['رقم الدفعة', 'Payment ID'], paidAtUtc: ['تاريخ الدفع', 'Payment date'], counterpartyName: ['اسم الطرف', 'Counterparty'], counterpartyPhone: ['هاتف الطرف', 'Counterparty phone'],
  id: ['رقم السجل', 'Record ID'], productId: ['رقم الجهاز', 'Device ID'], customerRequestId: ['رقم الطلب', 'Request ID'], transactionId: ['رقم المعاملة', 'Transaction ID'],
  brand: ['العلامة التجارية', 'Brand'], model: ['الموديل', 'Model'], models: ['الموديلات المطلوبة', 'Requested models'], requestedModels: ['الموديلات المطلوبة', 'Requested models'],
  condition: ['الحالة', 'Condition'], storageGB: ['التخزين', 'Storage'], batteryHealth: ['صحة البطارية', 'Battery health'], color: ['اللون', 'Color'], sellingPrice: ['سعر البيع', 'Selling price'], status: ['الحالة', 'Status'],
  purchasePrice: ['سعر الشراء / التكلفة', 'Purchase cost'], entryType: ['مصدر الهاتف', 'Phone source'], paymentMode: ['قرار الدفع', 'Payment decision'], operationId: ['رقم العملية', 'Operation ID'],
  customerName: ['اسم العميل', 'Customer'], customerPhone: ['رقم الهاتف', 'Phone'], requestType: ['نوع الطلب', 'Request type'], preferredCondition: ['الحالة المفضلة', 'Preferred condition'], preferredStorageGB: ['التخزين المفضل', 'Preferred storage'], minimumBatteryHealth: ['أقل صحة بطارية', 'Minimum battery health'], minimumBudget: ['أقل ميزانية', 'Minimum budget'], maximumBudget: ['أقصى ميزانية', 'Maximum budget'], preferredColor: ['اللون المفضل', 'Preferred color'],
  buyerName: ['اسم المشتري', 'Buyer'], buyerPhone: ['هاتف المشتري', 'Buyer phone'], buyerNationalId: ['الرقم القومي', 'National ID'], actualSalePrice: ['قيمة البيع', 'Sale amount'],
  deviceDescription: ['وصف الجهاز', 'Device description'], personName: ['الاسم', 'Contact'], personPhone: ['رقم الهاتف', 'Phone'], amount: ['المبلغ', 'Amount'], description: ['الوصف', 'Description'], notes: ['ملاحظات', 'Notes'],
  paymentMethod: ['وسيلة الدفع', 'Payment method'], payments: ['الدفعات', 'Payments'], reversals: ['المبالغ المستردة', 'Refund records'], reversal: ['التصحيح', 'Correction'], cancellationReason: ['سبب الإلغاء', 'Cancellation reason'], cancellationId: ['رقم الإلغاء', 'Cancellation ID'],
  createdAtUtc: ['تاريخ الإنشاء', 'Created'], updatedAtUtc: ['آخر تحديث', 'Updated'], soldAtUtc: ['تاريخ البيع', 'Sold'], cancelledAtUtc: ['تاريخ الإلغاء', 'Cancelled'], expenseDate: ['تاريخ المصروف', 'Expense date'], acquiredAtUtc: ['تاريخ الاقتناء', 'Acquired'], transactionDateUtc: ['تاريخ المعاملة', 'Transaction date'],
  sellerName: ['اسم البائع', 'Seller'], sellerPhone: ['هاتف البائع', 'Seller phone'], sellerNationalId: ['الرقم القومي للبائع', 'Seller national ID'], acquisition: ['بيانات الاقتناء', 'Acquisition'],
  userName: ['اسم المستخدم', 'Username'], isEnabled: ['حالة الحساب', 'Account status'], startDate: ['من تاريخ', 'Start date'], endDate: ['إلى تاريخ', 'End date'], date: ['التاريخ', 'Date'],
  purchasePayments: ['مدفوعات شراء الهواتف', 'Phone purchase payments'], initialCapital: ['رأس المال الأولي', 'Initial capital'], additionalCapital: ['إضافات رأس المال', 'Additional capital'], externalFunds: ['أموال خارجية', 'External funds'], transfersIn: ['تحويلات واردة', 'Transfers in'], transfersOut: ['تحويلات صادرة', 'Transfers out'],
  salesIncome: ['إيرادات المبيعات', 'Sales income'], commissionIncome: ['إيرادات العمولات', 'Commission income'], expensesTotal: ['إجمالي المصروفات', 'Total expenses'], salesRefunds: ['مرتجعات المبيعات', 'Sales refunds'], commissionRefunds: ['مرتجعات العمولات', 'Commission refunds'], expenseReversals: ['تصحيحات المصروفات', 'Expense corrections'], grossIncome: ['إجمالي الإيرادات', 'Gross income'], netRecordedMovement: ['صافي الحركة المسجلة', 'Net recorded movement'], breakdownByPaymentMethod: ['التوزيع حسب وسيلة الدفع', 'Payment method breakdown'],
  cashTotal: ['النقدي', 'Cash'], electronicWalletTotal: ['المحفظة الإلكترونية', 'Electronic wallet'], instaPayTotal: ['إنستاباي', 'InstaPay'], grandTotal: ['صافي التحصيلات', 'Net collections'], cashAmount: ['النقدي', 'Cash'], instaPayAmount: ['إنستاباي', 'InstaPay'], posAmount: ['نقاط البيع', 'POS'], electronicWalletAmount: ['المحفظة الإلكترونية', 'Electronic wallet'], totalAmount: ['الإجمالي', 'Total'],
  transactionType: ['نوع الحركة', 'Event type'], sourceType: ['المصدر', 'Source'], sourceId: ['رقم المصدر', 'Source ID'], productBrand: ['العلامة التجارية', 'Brand'], productModel: ['الموديل', 'Model'], expenseId: ['رقم المصروف', 'Expense ID'], matchScore: ['نتيجة المطابقة من النظام', 'System match score'], refundConfirmed: ['تم تأكيد الاسترداد', 'Refund confirmed'], reversalConfirmed: ['تم تأكيد التصحيح', 'Correction confirmed'], items: ['السجلات', 'Records'], totalCount: ['عدد السجلات', 'Record count'], pageNumber: ['الصفحة', 'Page'], pageSize: ['حجم الصفحة', 'Page size'], pagination: ['الصفحات', 'Pagination'], totals: ['الإجماليات', 'Totals'], confirmation: ['التأكيد', 'Confirmation'], requestId: ['رقم الطلب', 'Request ID'], matches: ['الأجهزة المطابقة', 'Matching devices'],
  historicalReceivablePayments: ['تحصيلات الآجل القديم من العملاء', 'Historical customer debt payments'], historicalPayablePayments: ['مدفوعات الآجل القديم للموردين', 'Historical supplier debt payments'],
  cash: ['النقدي', 'Cash'], instaPay: ['إنستاباي', 'InstaPay'], electronicWallet: ['المحفظة الإلكترونية', 'Electronic wallet'], POS: ['فيزا / جهاز POS', 'Visa / POS terminal'], total: ['الإجمالي', 'Total'], cashExpenses: ['المصروفات النقدية', 'Cash expenses'], electronicWalletExpenses: ['مصروفات المحفظة', 'Wallet expenses'], instaPayExpenses: ['مصروفات إنستاباي', 'InstaPay expenses'], totalExpenses: ['إجمالي المصروفات', 'Total expenses'], reversalTotals: ['إجمالي التصحيحات', 'Correction totals'], netExpenses: ['صافي المصروفات', 'Net expenses'],
}
const enums: Record<string, [string, string]> = {
  TransferIn: ['تحويل وارد', 'Transfer in'], TransferOut: ['تحويل صادر', 'Transfer out'], PurchasePayment: ['دفعة شراء هاتف', 'Phone purchase payment'], InitialCapital: ['رأس المال الأولي', 'Initial capital'], AdditionalCapital: ['إضافة رأس مال', 'Additional capital'], ExternalFunds: ['أموال خارجية', 'External funds'],
  HistoricalReceivablePayment: ['تحصيل آجل قديم من عميل', 'Historical customer debt payment'], HistoricalPayablePayment: ['سداد آجل قديم لمورد', 'Historical supplier debt payment'], Receivable: ['مستحق من عميل', 'Customer receivable'], Payable: ['مستحق لمورد', 'Supplier payable'],
  Available: ['متاح', 'Available'], Sold: ['مباع', 'Sold'], New: ['جديد', 'New'], Used: ['مستعمل', 'Used'], Active: ['نشط', 'Active'], Fulfilled: ['مكتمل', 'Fulfilled'], Cancelled: ['ملغي', 'Cancelled'], Completed: ['مكتمل', 'Completed'], Enabled: ['مفعّل', 'Enabled'], Disabled: ['معطّل', 'Disabled'], Cash: ['نقدي', 'Cash'], ElectronicWallet: ['محفظة إلكترونية', 'Electronic wallet'], InstaPay: ['إنستاباي', 'InstaPay'], POS: ['فيزا / جهاز POS', 'Visa / POS terminal'], Owner: ['المالك', 'Owner'], Employee: ['موظف', 'Employee'], Buy: ['شراء', 'Buy'], Sell: ['بيع', 'Sell'], SaleIncome: ['إيراد بيع', 'Sale income'], CommissionIncome: ['إيراد عمولة', 'Commission income'], Expense: ['مصروف', 'Expense'], SaleRefund: ['استرداد بيع', 'Sale refund'], CommissionRefund: ['استرداد عمولة', 'Commission refund'], ExpenseReversal: ['تصحيح مصروف', 'Expense correction'], Sale: ['بيع', 'Sale'], Commission: ['عمولة', 'Commission'],
  NewPurchase: ['شراء جديد', 'New purchase'], ExistingStock: ['مخزون سابق', 'Existing stock'], Full: ['دفع كامل', 'Full payment'], Partial: ['دفع جزئي', 'Partial payment'], Credit: ['بالكامل بالآجل', 'Fully on credit'],
}
export function fieldLabel(key: string, lang: Lang) {
  const entry = fields[key] || enums[key]
  return entry ? entry[lang === 'ar' ? 0 : 1] : key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase())
}
const moneyKey = /amount|price|income|refund|budget|gross|netRecordedMovement|expensesTotal|expenseReversals|cashTotal|WalletTotal|PayTotal|grandTotal|Expenses$|funds|outstanding|capital|purchaseValue|sellingValue|valueDifference|historicalReceivablePayments|historicalPayablePayments|^(cash|instaPay|electronicWallet|total)$/i
export function formatValue(value: unknown, key: string, lang: Lang): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return tr(lang, value ? 'نعم' : 'لا', value ? 'Yes' : 'No')
  if (typeof value === 'number') {
    if (moneyKey.test(key)) return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)
    if (/storage/i.test(key)) return `${value} GB`
    if (/battery/i.test(key)) return `${value}%`
    return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { maximumFractionDigits: 2 }).format(value)
  }
  if (Array.isArray(value)) return value.map(v => typeof v === 'object' ? '…' : String(v)).join('، ') || '—'
  if (typeof value === 'object') return '—'
  if (/date|AtUtc$/i.test(key) && /^\d{4}-\d{2}-\d{2}/.test(String(value))) {
    const raw = String(value)
    const date = new Date(raw.length === 10 ? `${raw}T12:00:00Z` : /Utc$/i.test(key) && !/(?:Z|[+-]\d\d:\d\d)$/i.test(raw) ? `${raw}Z` : raw)
    const timestamp = String(value).length > 10
    if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', year: 'numeric', ...(timestamp ? { hour: '2-digit', minute: '2-digit', second: '2-digit' } as const : {}) }).format(date)
  }
  return enums[String(value)] ? fieldLabel(String(value), lang) : String(value)
}

const paths: Record<string, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  inventory: <><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 6h4m-3 12h2"/></>,
  requests: <><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2v-9.5A8.5 8.5 0 1 1 21 11.5Z"/><path d="M7 9h9m-9 5h6"/></>,
  sales: <><path d="m3 4 2 0 2.4 11h11.4L21 7H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
  commissions: <><path d="m4 15 5-5 4 3 7-9m-6 0h6v6"/><path d="M4 21h16"/></>,
  expenses: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-6 5h3M6 5V3h12"/></>,
  financials: <><path d="M4 3v18h17M9 16V9m5 7V5m5 11v-5"/></>,
  employees: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/></>,
  settings: <><path d="m9 3-1 3-3 1 0 3-2 2 2 2 0 3 3 1 1 3h6l1-3 3-1v-3l2-2-2-2V7l-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, close: <path d="m6 6 12 12M6 18 18 6"/>, menu: <path d="M4 6h16M4 12h16M4 18h16"/>, arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>, chevron: <path d="m9 5 7 7-7 7"/>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2"/></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>, eyeOff: <><path d="m3 3 18 18M10 5h2c6 0 10 7 10 7a18 18 0 0 1-3 4M6 6c-3 2-4 6-4 6s4 7 10 7c2 0 4-1 5-2"/></>,
  phone: <path d="M5 3h3l2 5-2 2c1.4 2.8 3.2 4.6 6 6l2-2 5 2v3c0 1.1-.9 2-2 2C10.2 20.4 3.6 13.8 3 5c0-1.1.9-2 2-2Z"/>, whatsapp: <><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.3-4.7a8.5 8.5 0 1 1 16.2-4.1Z"/><path d="M8.5 8.3c.5 2.8 2.5 4.9 5.3 5.5l1.2-1.1 1.8.9c.2.2-.1 1.5-.9 1.7-3.3.4-7.8-3.3-8.5-6.6 0-.8 1-1.5 1.3-1.3l.9 1.6Z"/></>,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></>,
  facebook: <path d="M14 21v-8h2.7l.4-3H14V8.1c0-.9.3-1.5 1.6-1.5h1.7V4a22 22 0 0 0-2.5-.1c-2.5 0-4.2 1.5-4.2 4.3V10H8v3h2.6v8"/>,
  tiktok: <path d="M15 4c.4 2.2 1.7 3.6 4 3.8v3a8 8 0 0 1-4-1.2v5.2a5.2 5.2 0 1 1-4-5.1v3.1a2.2 2.2 0 1 0 1.3 2V4Z"/>,
  check: <path d="m5 12 4 4L19 6"/>, shield: <><path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z"/><path d="m8 12 3 3 5-6"/></>, lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/></>,
  globe: <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>, logout: <><path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/></>,
  filter: <><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/></>, refresh: <><path d="M20 7V3l-3 3a8 8 0 1 0 3 9m-4-8h4"/></>,
  match: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/></>, empty: <><path d="m3 8 3-5h12l3 5v12H3Z"/><path d="M3 12h5l2 3h4l2-3h5"/></>, alert: <><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v1"/></>,
  edit: <><path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14Z"/></>, trash: <><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></>, clock: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
}
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.empty}</svg>
}
export function CustomerContact({ phone, lang }: { phone: unknown; lang: Lang }) {
  if (typeof phone !== 'string') return null
  const normalized = phone.replace(/[٠-٩۰-۹]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.includes(digit) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(digit) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).trim()
  if (!/^[+\d\s().-]+$/.test(normalized)) return null
  const digits = normalized.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return null
  const dial = normalized.startsWith('+') ? `+${digits}` : digits.startsWith('00') ? `+${digits.slice(2)}` : digits
  const international = digits.startsWith('00') ? digits.slice(2) : /^01[0125]\d{8}$/.test(digits) ? `20${digits.slice(1)}` : normalized.startsWith('+') || digits.startsWith('20') ? digits : ''
  return <span className="customer-contact" onClick={event => event.stopPropagation()}><a className="customer-contact-call" href={`tel:${dial}`} aria-label={tr(lang, 'اتصال بالعميل', 'Call customer')} title={tr(lang, 'اتصال', 'Call')}><Icon name="phone" size={16}/></a>{international && <a className="customer-contact-whatsapp" href={`https://wa.me/${international}`} target="_blank" rel="noopener noreferrer" aria-label={tr(lang, 'فتح واتساب العميل', 'Open customer WhatsApp')} title={tr(lang, 'واتساب', 'WhatsApp')}><Icon name="whatsapp" size={16}/></a>}</span>
}
export function Badge({ value, lang }: { value: unknown; lang: Lang }) {
  const key = typeof value === 'boolean' ? value ? 'Enabled' : 'Disabled' : String(value ?? '')
  const tone = ['Available', 'Active', 'Completed', 'Enabled', 'Fulfilled'].includes(key) ? 'green' : ['Cancelled', 'Disabled'].includes(key) ? 'red' : ['Used', 'Sold'].includes(key) ? 'neutral' : 'blue'
  return <span className={`badge badge-${tone}`}><span className="badge-dot"/>{formatValue(key, 'status', lang)}</span>
}
export function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  const id = useId()
  const child = isValidElement(children) ? children as ReactElement<Record<string, unknown>> : null
  const inputId = child?.props.id as string || id
  return <div className={`field${wide ? ' field-wide' : ''}`}><label htmlFor={inputId} className="field-label">{label}</label>{child ? cloneElement(child, { id: inputId, ...(hint ? { 'aria-describedby': `${id}-hint` } : {}) }) : children}{hint && <span id={`${id}-hint`} className="field-hint">{hint}</span>}</div>
}
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false)
  const ar = document.documentElement.lang === 'ar'
  return <span className="pw-wrap"><input {...props} type={show ? 'text' : 'password'}/><button className="pw-toggle" type="button" onClick={() => setShow(!show)} aria-label={show ? ar ? 'إخفاء كلمة المرور' : 'Hide password' : ar ? 'إظهار كلمة المرور' : 'Show password'} aria-pressed={show}><Icon name={show ? 'eyeOff' : 'eye'}/></button></span>
}
export function ConditionChoice({ any = false, lang, initial }: { any?: boolean; lang: Lang; initial?: string }) {
  const [value, setValue] = useState(initial ?? (any ? '' : 'Used'))
  return <div className="field"><span className="field-label">{fieldLabel('condition', lang)}</span><div className="segmented" role="group" aria-label={fieldLabel('condition', lang)}>{['New', 'Used', ...(any ? [''] : [])].map(key => <button key={key} type="button" className={value === key ? 'selected' : ''} aria-pressed={value === key} onClick={() => setValue(key)}>{key ? fieldLabel(key, lang) : tr(lang, 'الكل', 'Any')}</button>)}</div><input type="hidden" name="condition" value={value}/></div>
}
export function Feedback({ message, tone = 'error' }: { message: string; tone?: 'error' | 'success' | 'info' }) {
  if (!message) return null
  return <div className={`feedback ${tone}`} role={tone === 'error' ? 'alert' : 'status'}><Icon name={tone === 'success' ? 'check' : 'alert'}/><span>{message}</span></div>
}
export function EmptyState({ lang, title, description, icon = 'empty', children }: { lang: Lang; title?: string; description?: string; icon?: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={25}/></span><h3>{title || tr(lang, 'لا توجد سجلات حتى الآن', 'No records yet')}</h3><p>{description || tr(lang, 'ستظهر السجلات هنا عند إضافتها.', 'Your records will appear here once added.')}</p>{children}</div>
}
export function PageHeading({ title, description, eyebrow, children }: { title: string; description?: string; eyebrow?: string; children?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{children && <div className="page-actions">{children}</div>}</div>
}
export function Modal({ title, description, onClose, children, wide = false, busy = false, variant }: { title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean; busy?: boolean; variant?: 'form' | 'results' | 'request-match' | 'detail' }) {
  const titleId = useId()
  const ref = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  const busyRef = useRef(busy)
  useEffect(() => { closeRef.current = onClose; busyRef.current = busy }, [onClose, busy])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const keydown = (event: KeyboardEvent) => {
      if (document.querySelectorAll('[role="dialog"]')[document.querySelectorAll('[role="dialog"]').length - 1] !== ref.current) return
      if (event.key === 'Escape' && !busyRef.current) closeRef.current()
      if (event.key !== 'Tab') return
      const elements = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]')
      const focusable = [...(elements || [])].filter(el => el.getClientRects().length)
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (!first) { event.preventDefault(); return }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); previous?.focus() }
  }, [])
  return createPortal(<div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }}><section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`modal${wide ? ' modal-wide' : ''}${variant === 'form' ? ' modal-form' : ''}${variant === 'results' ? ' modal-results' : ''}${variant === 'request-match' ? ' modal-request-match' : ''}${variant === 'detail' ? ' modal-detail' : ''}`}><div className="modal-head"><div className="modal-title-wrap"><span className="modal-title-icon"><Icon name={variant === 'results' ? 'match' : 'inventory'} size={24}/></span><div><h2 id={titleId}>{title}</h2>{description && <p className="muted">{description}</p>}</div></div><button className="icon-button" type="button" disabled={busy} onClick={onClose} aria-label={document.documentElement.lang === 'ar' ? 'إغلاق' : 'Close'}><Icon name="close"/></button></div><div className="modal-body">{children}</div></section></div>, document.body)
}

export function DetailView({ data, lang }: { data: unknown; lang: Lang }) {
  if (data === null || data === undefined) return <EmptyState lang={lang}/>
  if (Array.isArray(data)) return data.length ? <div className="detail-records">{data.map((item, index) => <section className="detail-section" key={index}><DetailView data={item} lang={lang}/></section>)}</div> : <p className="muted">{tr(lang, 'لا توجد سجلات', 'No records')}</p>
  if (typeof data !== 'object') return <p className="detail-text">{String(data)}</p>
  const entries = Object.entries(data as Row)
  const sections: [string, string[]][] = [
    [tr(lang, 'البيانات الأساسية', 'Identity & contact'), ['id', 'productId', 'customerRequestId', 'brand', 'model', 'models', 'requestedModels', 'customerName', 'customerPhone', 'buyerName', 'buyerPhone', 'buyerNationalId', 'deviceDescription', 'personName', 'personPhone', 'userName', 'sellerName', 'sellerPhone', 'sellerNationalId', 'description']],
    [tr(lang, 'المواصفات والتفضيلات', 'Specifications & preferences'), ['condition', 'storageGB', 'batteryHealth', 'color', 'preferredCondition', 'preferredStorageGB', 'minimumBatteryHealth', 'preferredColor', 'minimumBudget', 'maximumBudget', 'matchScore']],
    [tr(lang, 'الحالة والقيمة', 'Status & value'), ['status', 'isEnabled', 'sellingPrice', 'actualSalePrice', 'amount', 'paymentMethod', 'cancellationReason', 'notes']],
  ]
  const displayed = new Set(sections.flatMap(([, keys]) => keys))
  sections.push([tr(lang, 'معلومات إضافية', 'Additional information'), entries.filter(([key, value]) => !displayed.has(key) && (!(typeof value === 'object' && value !== null) || (Array.isArray(value) && value.every(item => typeof item !== 'object')))).map(([key]) => key)])
  return <div className="detail-content">{sections.map(([title, keys]) => {
    const group = entries.filter(([key, value]) => keys.includes(key) && value !== undefined)
    return group.length ? <section className="detail-section" key={title}><h3>{title}</h3><dl className="detail-grid">{group.map(([key, value]) => <div className="detail-item" key={key}><dt>{fieldLabel(key, lang)}</dt><dd>{key === 'status' || key === 'isEnabled' ? <Badge value={value} lang={lang}/> : formatValue(value, key, lang)}</dd></div>)}</dl></section> : null
  })}{entries.filter(([, value]) => value !== null && typeof value === 'object' && (!Array.isArray(value) || value.some(v => typeof v === 'object'))).map(([key, value]) => <section className="detail-section" key={key}><h3>{fieldLabel(key, lang)}</h3><DetailView data={value} lang={lang}/></section>)}</div>
}
