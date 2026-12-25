import { MoneyInput } from './money-input'
import { FinancialTransactions } from './financial-transactions'
import { movementEvents, reportRange } from './financial-events'
import { MovementBreakdown } from './financial-movement'
import { InvoiceModal } from './invoice'
import { ProductPhoto } from './photos'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, request } from './api'
import { ActionModal, CreateModal, CreditTools, PickerField, ProductRowModal } from './forms'
import { RequestEditModal } from './handoff'
import { Badge, cairoToday, CustomerContact, DetailView, EmptyState, Feedback, fieldLabel, formatValue, Icon, PageHeading, tr } from './ui'
import type { Lang, Role, Row, View } from './ui'
import { createName, descriptions, initialFilters, listUrl, modulePaths, productModels, productStorageOptions, reports, responseRows, responseTotal, statusOptions, viewName } from './data'
import type { Filters, ReportKey } from './data'
import { QrModal } from './qr'

function InventoryValuation({ lang, revision }: { lang: Lang; revision: number }) {
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { let active = true; request<Row>('/api/products/valuation').then(value => { if (active) { setData(value); setError('') } }).catch(err => { if (active) { setData(null); setError(err instanceof Error ? err.message : 'تعذر تحميل تقييم المخزون') } }); return () => { active = false } }, [revision])
  if (error) return <section className="panel inventory-valuation"><Feedback message={error}/></section>
  if (!data) return <section className="panel inventory-valuation">جارٍ تحميل تقييم المخزون…</section>
  const incomplete = Number(data.unknownPurchasePriceCount || 0) > 0
  return <section className="panel report-totals inventory-valuation"><div className="panel-title"><div><h2>{tr(lang, 'قيمة الموبايلات المتاحة حاليًا', 'Current available inventory value')}</h2><p className="muted">{tr(lang, 'قيمة المخزون الحالي، بغض النظر عن فترة التقرير. فرق القيمة تقديري وليس ربحًا محققًا.', 'Current inventory value, regardless of the report period. The difference is indicative, not realized profit.')}</p></div></div><div className="stats"><Metric icon="expenses" label={incomplete ? tr(lang, 'تكلفة الشراء المعروفة', 'Known recorded purchase costs') : tr(lang, 'إجمالي أسعار الشراء', 'Total purchase value')} value={formatValue(data.knownPurchaseValue, 'knownPurchaseValue', lang)} note={incomplete ? `${data.unknownPurchasePriceCount} ${tr(lang, 'تكلفة شراء غير معروفة', 'missing purchase costs')}` : tr(lang, 'تكلفة الموبايلات المتاحة', 'Cost of available phones')}/><Metric icon="inventory" label={tr(lang, 'إجمالي أسعار العرض', 'Total asking prices')} value={formatValue(data.sellingValue, 'sellingValue', lang)} note={tr(lang, 'الأسعار المعروضة للموبايلات المتاحة', 'Asking prices of available phones')}/><Metric icon="financials" label={tr(lang, 'فرق القيمة المتوقع', 'Potential value difference')} value={incomplete ? '—' : formatValue(data.potentialValueDifference, 'potentialValueDifference', lang)}/></div></section>
}

type Action = { kind: 'detail' | 'match' | 'status' | 'reset' | 'cancel' | 'edit' | 'delete' | 'invoice' | 'installment' | 'editRequest' | 'qr'; row: Row }
type Column = { key: string; title?: string; render?: (row: Row) => ReactNode }

export function CustomersPage({ lang }: { lang: Lang }) {
  const [rows, setRows] = useState<Row[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([request<unknown>('/api/customer-requests?PageNumber=1&PageSize=100'), request<unknown>('/api/sales?PageNumber=1&PageSize=100')]).then(([requests, sales]) => {
      const source = [...responseRows(requests), ...responseRows(sales)]
      const unique = new Map<string, Row>()
      source.forEach(row => {
        const name = String(row.customerName || row.buyerName || '').trim()
        const phone = String(row.customerPhone || row.buyerPhone || '').trim()
        if (!name && !phone) return
        const key = phone.replace(/\D/g, '') || name.toLocaleLowerCase()
        if (!unique.has(key)) unique.set(key, { name: name || '—', phone: phone || '—' })
      })
      if (active) { setRows([...unique.values()]); setLoading(false) }
    }).catch(err => { if (active) { setError(err instanceof Error ? err.message : tr(lang, 'تعذر تحميل العملاء.', 'Unable to load customers.')); setLoading(false) } })
    return () => { active = false }
  }, [lang])
  const filtered = rows.filter(row => `${row.name} ${row.phone}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  return <><PageHeading title={tr(lang, 'العملاء', 'Customers')} description={tr(lang, 'العملاء المسجلون تلقائيًا من الطلبات والمبيعات.', 'Customers collected automatically from requests and sales.')} eyebrow={tr(lang, 'مساحة العمل', 'WORKSPACE')} /><section className="panel module-panel"><div className="toolbar"><label className="search-field employee-search"><Icon name="search"/><input value={query} onChange={event => setQuery(event.target.value)} placeholder={tr(lang, 'ابحث باسم العميل أو رقم الهاتف…', 'Search by name or phone…')} aria-label={tr(lang, 'بحث العملاء', 'Search customers')}/></label></div>{error ? <div className="panel-feedback"><Feedback message={error}/></div> : loading ? <LoadingTable lang={lang}/> : filtered.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>{tr(lang, 'اسم العميل', 'Customer name')}</th><th>{tr(lang, 'رقم الهاتف', 'Phone')}</th></tr></thead><tbody>{filtered.map((row, index) => <tr key={`${row.phone}-${index}`}><td>{String(row.name)}</td><td dir="ltr">{String(row.phone)}</td></tr>)}</tbody></table></div> : <EmptyState lang={lang} title={tr(lang, 'لا يوجد عملاء', 'No customers yet')} description={tr(lang, 'سيظهر العملاء تلقائيًا بعد تسجيل طلب أو عملية بيع.', 'Customers will appear after a request or sale is recorded.')} />}</section></>
}

function RecordIdentity({ title, subtitle, icon }: { title: unknown; subtitle?: unknown; icon?: string }) {
  return <div className="record-identity">{icon && <span className="record-icon"><Icon name={icon}/></span>}<div><span className="record-title">{String(title || '—')}</span>{subtitle !== null && subtitle !== undefined && subtitle !== '' && <span className="record-subtitle" dir="auto">{String(subtitle)}</span>}</div></div>
}
function RequestStatus({ value, lang }: { value: unknown; lang: Lang }) {
  const label = value === 'Active' ? tr(lang, 'جديد', 'New') : fieldLabel(String(value || ''), lang)
  return value === 'Fulfilled' ? <span className="request-fulfilled-badge"><Icon name="check" size={13}/>{label}</span> : <span className={`badge badge-${String(value || '').toLowerCase()}`}><span className="badge-dot"/>{label}</span>
}
function tableColumns(view: View, lang: Lang, reportKey?: ReportKey): Column[] {
  if (view === 'inventory') return [
    { key: 'model', title: tr(lang, 'الجهاز', 'Device'), render: row => <div className="inventory-with-photo"><ProductPhoto id={String(row.id || '')} lang={lang}/><RecordIdentity title={`${row.brand || ''} ${row.model || ''}`} subtitle={row.color}/></div> },
    { key: 'code', title: tr(lang, 'الكود', 'Code'), render: row => <span className="mono">{String(row.code || '—')}</span> },
    { key: 'condition', render: row => <Badge value={row.condition} lang={lang}/> },
    { key: 'storageGB' }, { key: 'batteryHealth' }, { key: 'sellingPrice' }, { key: 'status', render: row => row.status === 'Sold' ? <span className="inventory-sold-badge"><Icon name="check" size={13}/>{tr(lang, 'تم البيع', 'Sold')}</span> : <Badge value={row.status} lang={lang}/> },
  ]
  if (view === 'requests') return [
    { key: 'code', title: tr(lang, 'الكود', 'Code'), render: row => <span className="mono">{String(row.code || '—')}</span> },
    { key: 'requestType', render: row => <Badge value={row.requestType} lang={lang}/> },
    { key: 'customerName', render: row => <RecordIdentity title={row.customerName} subtitle={row.customerPhone}/> },
    { key: 'models', title: tr(lang, 'الجهاز المطلوب', 'Requested device'), render: row => <RecordIdentity title={row.brand} subtitle={formatValue(row.models, 'models', lang)}/> },
    { key: 'maximumBudget' }, { key: 'preferredCondition' }, { key: 'createdAtUtc' }, { key: 'status', render: row => <RequestStatus value={row.status} lang={lang}/> },
  ]
  if (view === 'sales') return [
    { key: 'code', title: tr(lang, 'الكود', 'Code'), render: row => <span className="mono">{String(row.code || '—')}</span> },
    { key: 'buyerName', render: row => <RecordIdentity title={row.buyerName || tr(lang, 'عملية بيع', 'Sale')} subtitle={row.buyerPhone}/> },
    { key: 'productId', render: row => <span className="mono" title={String(row.productId)}>{String(row.productId || '').slice(0, 8)}</span> },
    { key: 'actualSalePrice' }, { key: 'soldAtUtc' }, { key: 'status', render: row => <Badge value={row.status} lang={lang}/> },
  ]
  if (view === 'commissions') return [
    { key: 'deviceDescription', render: row => <RecordIdentity title={row.deviceDescription} subtitle={row.personName}/> },
    { key: 'amount' }, { key: 'createdAtUtc' }, { key: 'status', render: row => <Badge value={row.status} lang={lang}/> },
  ]
  if (view === 'expenses') return [
    { key: 'description', render: row => <RecordIdentity icon="expenses" title={row.description}/> },
    { key: 'amount' }, { key: 'paymentMethod' }, { key: 'expenseDate' }, { key: 'status', render: row => <Badge value={row.status} lang={lang}/> },
  ]
  if (view === 'employees') return [
    { key: 'userName', render: row => <RecordIdentity icon="employees" title={row.userName} subtitle={tr(lang, 'موظف', 'Employee')}/> },
    { key: 'isEnabled', render: row => <Badge value={row.isEnabled} lang={lang}/> },
  ]
  if (view === 'financials' && reportKey === 'collections') return [{ key: 'sourceType' }, { key: 'deviceDescription', render: row => <RecordIdentity title={row.deviceDescription || `${row.productBrand || ''} ${row.productModel || ''}`}/> }, { key: 'cashAmount' }, { key: 'instaPayAmount' }, { key: 'posAmount' }, { key: 'electronicWalletAmount' }, { key: 'totalAmount' }, { key: 'transactionDateUtc' }]
  if (view === 'credit') return [{ key: 'transactionCode' }, { key: 'productCode' }, { key: 'counterpartyName' }, { key: 'counterpartyPhone' }, { key: 'totalAmount' }, { key: 'paidAmount' }, { key: 'outstandingAmount' }]
  if (view === 'transfers') return [
    { key: 'fromMethod', title: tr(lang, 'من حساب', 'From account'), render: row => <span className="transfer-method">{formatValue(row.fromMethod, 'POS', lang)}</span> },
    { key: 'toMethod', title: tr(lang, 'إلى حساب', 'To account'), render: row => <span className="transfer-method">{formatValue(row.toMethod, 'POS', lang)}</span> },
    { key: 'amount', title: tr(lang, 'قيمة التحويل', 'Transfer amount') },
    { key: 'notes', title: tr(lang, 'ملاحظات', 'Notes'), render: row => <span>{String(row.notes || '—')}</span> },
    { key: 'createdAtUtc', title: tr(lang, 'تاريخ التحويل', 'Transfer date'), render: row => formatValue(row.date || row.createdAtUtc || row.transferDateUtc, 'createdAtUtc', lang) },
  ]
  return [...(view === 'financials' && reportKey === 'expenses' ? [{ key: 'description' }] : []), { key: 'transactionType' }, { key: 'amount' }, { key: 'paymentMethod' }, { key: 'transactionDateUtc' }]
}

function DataTable({ view, rows, lang, role, onAction, onSell, reportKey }: { view: View; rows: Row[]; lang: Lang; role: Role; onAction?: (action: Action) => void; onSell?: (id: string) => void; reportKey?: ReportKey }) {
  const columns = tableColumns(view, lang, reportKey)
  return <div className="table-wrap"><table className="data-table"><thead><tr>{columns.map(col => <th key={col.key} scope="col">{col.title || fieldLabel(col.key, lang)}</th>)}{onAction && <th scope="col" className="actions-heading">{tr(lang, 'الإجراءات', 'Actions')}</th>}</tr></thead><tbody>{rows.map((row, i) => <tr key={String(row.id || row.transactionId || i)}>{columns.map(col => <td key={col.key} className={/amount|price|budget/i.test(col.key) ? 'numeric' : undefined}>{col.render ? col.render(row) : formatValue(row[col.key], col.key, lang)}</td>)}{onAction && <td><div className="row-actions">{view === 'inventory' && role === 'Owner' && row.status === 'Available' && <><button className="icon-button" title={tr(lang, 'تعديل الجهاز', 'Edit device')} aria-label={tr(lang, 'تعديل الجهاز', 'Edit device')} onClick={() => onAction({ kind: 'edit', row })}><Icon name="edit"/></button><button className="icon-button text-danger" title={tr(lang, 'حذف الجهاز', 'Delete device')} aria-label={tr(lang, 'حذف الجهاز', 'Delete device')} onClick={() => onAction({ kind: 'delete', row })}><Icon name="trash"/></button></>}{view === 'inventory' && role === 'Owner' && row.status === 'Available' && !!row.id && onSell && <button className="ghost" onClick={() => onSell(String(row.id))}><Icon name="sales"/>{tr(lang, 'بيع الجهاز', 'Sell device')}</button>}{view !== 'employees' && <button className="ghost" onClick={() => onAction({ kind: 'detail', row })}><Icon name="eye"/>{tr(lang, 'التفاصيل', 'Details')}</button>}{view === 'requests' && role === 'Owner' && <button className="ghost" onClick={() => onAction({ kind: 'editRequest', row })}><Icon name="edit"/>{tr(lang, 'تعديل الطلب', 'Edit request')}</button>}{view === 'sales' && role === 'Owner' && <button className="ghost" onClick={() => onAction({ kind: 'invoice', row })}><Icon name="whatsapp"/>{tr(lang, 'إرسال الفاتورة', 'Send receipt')}</button>}{(view === 'inventory' || view === 'requests') && <button className="ghost" onClick={() => onAction({ kind: 'match', row })}><Icon name="match"/>{tr(lang, 'مطابقة', 'Match')}</button>}{view === 'employees' && role === 'Owner' && <button className="icon-button" title={tr(lang, 'إعادة تعيين كلمة المرور', 'Reset password')} aria-label={tr(lang, 'إعادة تعيين كلمة المرور', 'Reset password')} onClick={() => onAction({ kind: 'reset', row })}><Icon name="lock"/></button>}{(view === 'requests' || view === 'employees') && role === 'Owner' && <button className="icon-button" title={tr(lang, 'تعديل الحالة', 'Update status')} aria-label={tr(lang, 'تعديل الحالة', 'Update status')} onClick={() => onAction({ kind: 'status', row })}><Icon name="edit"/></button>}{['commissions', 'expenses'].includes(view) && role === 'Owner' && row.status !== 'Cancelled' && <button className="ghost text-danger" onClick={() => onAction({ kind: 'cancel', row })}>{tr(lang, 'إلغاء', 'Cancel')}</button>}{view === 'inventory' && <button className="icon-button" title={tr(lang, 'طباعة QR', 'Print QR')} aria-label={tr(lang, 'طباعة QR', 'Print QR')} onClick={() => onAction({ kind: 'qr', row })}><Icon name="print" size={15} /></button>}</div>{view === 'requests' && <div className="request-contact-actions"><CustomerContact phone={row.customerPhone} lang={lang}/></div>}</td>}</tr>)}</tbody></table></div>
}

function InventoryBrandFilter({ value, onChange, lang }: { value: string; onChange: (value: string) => void; lang: Lang }) {
  const [open, setOpen] = useState(false)
  const choices = [{ value: '', label: tr(lang, 'كل الماركات', 'All brands') }, { value: 'Apple', label: 'iPhone' }, { value: 'Samsung', label: 'Samsung' }]
  return <div className="inventory-brand-filter"><span id="inventory-brand-label">{tr(lang, 'العلامة التجارية', 'Brand')}</span><div className="inventory-brand-picker"><button type="button" className="inventory-brand-trigger" aria-labelledby="inventory-brand-label inventory-brand-value" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)}><span id="inventory-brand-value">{choices.find(option => option.value === value)?.label || tr(lang, 'اختر العلامة التجارية', 'Choose a brand')}</span><Icon name="chevron" size={17}/></button>{open && <div className="inventory-brand-menu" role="listbox" aria-labelledby="inventory-brand-label">{choices.map(option => <button type="button" role="option" aria-selected={value === option.value} key={option.value} onClick={() => { onChange(option.value); setOpen(false) }}>{option.label}{value === option.value && <Icon name="check" size={16}/>}</button>)}</div>}</div></div>
}

function InventoryCards({ rows, lang, role, onAction, onSell }: { rows: Row[]; lang: Lang; role: Role; onAction: (action: Action) => void; onSell: (id: string) => void }) {
    return <><div className="inventory-card-grid">{rows.map((row, index) => <article className={`inventory-card${row.status === 'Sold' ? ' inventory-card-sold' : ''}`} key={String(row.id || index)}>
    <div className="inventory-card-top"><ProductPhoto id={String(row.id || '')} lang={lang}/><div className="inventory-card-name"><strong>{[row.brand, row.model].filter(Boolean).join(' ') || '—'}</strong><span>{formatValue(row.color, 'color', lang)}</span></div>{row.status === 'Sold' ? <span className="inventory-sold-badge"><Icon name="check" size={13}/>{tr(lang, 'تم البيع', 'Sold')}</span> : <Badge value={row.status} lang={lang}/>}</div>
    <dl className="inventory-card-specs">{['condition', 'storageGB', 'batteryHealth'].map(key => <div key={key}><dt>{fieldLabel(key, lang)}</dt><dd>{formatValue(row[key], key, lang)}</dd></div>)}</dl>
    <div className="inventory-card-price"><span>{fieldLabel('sellingPrice', lang)}</span><strong>{formatValue(row.sellingPrice, 'sellingPrice', lang)}</strong></div>
    <div className="inventory-card-actions"><button type="button" onClick={() => onAction({ kind: 'detail', row })}><Icon name="eye" size={16}/>{tr(lang, 'التفاصيل', 'Details')}</button><button type="button" onClick={() => onAction({ kind: 'match', row })}><Icon name="match" size={16}/>{tr(lang, 'مطابقة', 'Match')}</button>{role === 'Owner' && row.status === 'Available' && !!row.id && <button type="button" className="inventory-card-sell" onClick={() => onSell(String(row.id))}><Icon name="sales" size={16}/>{tr(lang, 'بيع الجهاز', 'Sell device')}</button>}{role === 'Owner' && row.status === 'Available' && <><button type="button" aria-label={tr(lang, 'تعديل الجهاز', 'Edit device')} title={tr(lang, 'تعديل الجهاز', 'Edit device')} onClick={() => onAction({ kind: 'edit', row })}><Icon name="edit" size={16}/></button><button type="button" className="text-danger" aria-label={tr(lang, 'حذف الجهاز', 'Delete device')} title={tr(lang, 'حذف الجهاز', 'Delete device')} onClick={() => onAction({ kind: 'delete', row })}><Icon name="trash" size={16}/></button></>}<button type="button" className="icon-button" title={tr(lang, 'طباعة QR', 'Print QR')} aria-label={tr(lang, 'طباعة QR', 'Print QR')} onClick={() => onAction({ kind: 'qr', row })}><Icon name="print" size={15}/></button></div>
  </article>)}</div></>
}

function RequestCards({ rows, lang, role, onAction }: { rows: Row[]; lang: Lang; role: Role; onAction: (action: Action) => void }) {
  return <div className="inventory-card-grid">{rows.map((row, index) => <article className={`inventory-card request-card${row.status === 'Fulfilled' ? ' request-card-fulfilled' : ''}`} key={String(row.id || index)}>
    <div className="inventory-card-top"><span className="request-card-icon"><Icon name="requests" size={20}/></span><div className="inventory-card-name"><strong>{formatValue(row.customerName, 'customerName', lang)}</strong><span><bdi>{formatValue(row.customerPhone, 'customerPhone', lang)}</bdi></span></div><div><Badge value={row.requestType} lang={lang}/><RequestStatus value={row.status} lang={lang}/></div></div>
    <div className="request-card-model"><span>{tr(lang, 'الجهاز المطلوب', 'Requested device')}</span><strong>{[row.brand, formatValue(row.models ?? row.requestedModels, 'models', lang)].filter(value => value && value !== '—').join(' · ') || '—'}</strong></div>
    <dl className="inventory-card-specs">{['preferredCondition', 'maximumBudget', 'createdAtUtc'].map(key => <div key={key}><dt>{fieldLabel(key, lang)}</dt><dd><bdi>{formatValue(row[key], key, lang)}</bdi></dd></div>)}</dl>
    <div className="inventory-card-actions"><button type="button" onClick={() => onAction({ kind: 'detail', row })}><Icon name="eye" size={16}/>{tr(lang, 'التفاصيل', 'Details')}</button><button type="button" className="icon-button" title={tr(lang, 'طباعة QR', 'Print QR')} aria-label={tr(lang, 'طباعة QR', 'Print QR')} onClick={() => onAction({ kind: 'qr', row })}><Icon name="print" size={15}/></button><button type="button" onClick={() => onAction({ kind: 'match', row })}><Icon name="match" size={16}/>{tr(lang, 'مطابقة', 'Match')}</button>{role === 'Owner' && <><button type="button" onClick={() => onAction({ kind: 'editRequest', row })}><Icon name="edit" size={16}/>{tr(lang, 'تعديل الطلب', 'Edit request')}</button><button type="button" aria-label={tr(lang, 'تعديل الحالة', 'Update status')} title={tr(lang, 'تعديل الحالة', 'Update status')} onClick={() => onAction({ kind: 'status', row })}><Icon name="edit" size={16}/></button></>}</div>
    <div className="request-contact-actions"><CustomerContact phone={row.customerPhone} lang={lang}/></div>
  </article>)}</div>
}

function LoadingTable({ lang }: { lang: Lang }) {
  return <div className="table-loading" role="status" aria-label={tr(lang, 'جارٍ تحميل السجلات', 'Loading records')}>{Array.from({ length: 5 }, (_, i) => <div className="skeleton-row" key={i}><span className="skeleton"/><span className="skeleton"/><span className="skeleton"/><span className="skeleton"/></div>)}</div>
}

function AvailableProducts({ lang, onSell }: { lang: Lang; onSell: (id: string) => void }) {
  const [data, setData] = useState<unknown>(null)
  const [error, setError] = useState(false)
  useEffect(() => { let active = true; request('/api/products?Status=Available&PageNumber=1&PageSize=50').then(value => { if (active) setData(value) }).catch(() => { if (active) { setError(true); setData([]) } }); return () => { active = false } }, [])
  const products = responseRows(data)
  if (!data) return <div className="available-products panel"><div className="panel-title"><h2>{tr(lang, 'الأجهزة المتاحة للبيع', 'Available devices')}</h2></div><LoadingTable lang={lang}/></div>
  if (!products.length) return <section className="available-products panel"><div className="panel-title"><h2>{tr(lang, 'الأجهزة المتاحة للبيع', 'Available devices')}</h2></div><p className="muted">{error ? tr(lang, 'تعذر تحميل الأجهزة المتاحة.', 'Could not load available devices.') : tr(lang, 'لا توجد أجهزة متاحة للبيع حاليًا.', 'No devices are currently available for sale.')}</p></section>
  return <section className="available-products panel"><div className="panel-title"><div><h2>{tr(lang, 'الأجهزة المتاحة للبيع', 'Available devices')}</h2><p className="muted">{tr(lang, 'اختر الجهاز لبدء عملية البيع.', 'Choose a device to start a sale.')}</p></div><Icon name="inventory"/></div><div className="available-product-grid">{products.map(product => <article className="available-product" key={String(product.id)}><div className="available-product-top"><span className="quick-icon"><Icon name="inventory"/></span><Badge value={product.condition} lang={lang}/></div><strong>{`${product.brand || ''} ${product.model || ''}`.trim() || '—'}</strong><span>{formatValue(product.storageGB, 'storageGB', lang)} · {product.color ? String(product.color) : tr(lang, 'بدون لون محدد', 'No color')}</span><b>{formatValue(product.sellingPrice, 'sellingPrice', lang)}</b><button className="primary" onClick={() => onSell(String(product.id))}><Icon name="plus" size={15}/>{tr(lang, 'بيع الجهاز', 'Sell device')}</button></article>)}</div></section>
}

export function Metric({ label, value, icon, tone = 'blue', note }: { label: string; value: string; icon: string; tone?: string; note?: string }) {
  return <article className="stat"><div className="stat-top"><span className="stat-label">{label}</span><span className={`stat-icon ${tone}`}><Icon name={icon}/></span></div><strong className={value === '—' ? 'stat-value is-empty' : 'stat-value'}>{value}</strong>{note && <span className="stat-foot">{note}</span>}</article>
}

function FinancialContent({ data, lang, reportKey, onMovement }: { data: Row; lang: Lang; reportKey: ReportKey; onMovement: (key: string, method?: string) => void }) {
  const collection = reportKey === 'dailyCollections'
  const primary = collection ? ['grandTotal', 'cashTotal', 'instaPayTotal', 'electronicWalletTotal'] : ['grossIncome', 'netRecordedMovement', 'salesIncome', 'expensesTotal']
  return <div className="financial-content"><div className="report-metrics">{primary.map((key, index) => <Metric key={key} label={fieldLabel(key, lang)} value={formatValue(data[key], key, lang)} icon={index === 3 ? 'expenses' : 'financials'} tone={index === 1 ? 'green' : 'blue'} note={tr(lang, 'للفترة المحددة', 'For the selected period')}/>)}</div>{!collection && <div className="report-grid"><section className="panel"><div className="panel-title"><div><h2>{tr(lang, 'تفاصيل الحركة المالية', 'Movement breakdown')}</h2><p className="muted">{tr(lang, 'الإيرادات والمدفوعات والتحويلات والتصحيحات المسجّلة', 'Recorded income, payments, transfers, and corrections')}</p></div><Icon name="financials"/></div><MovementBreakdown data={data} lang={lang} onSelect={key => onMovement(key)}/><p className="movement-note muted">{tr(lang, 'الصافي يعبّر عن حركة الأموال المسجّلة خلال الفترة المحددة، وليس ربحًا أو رصيد حساب. مدفوعات شراء الهواتف هي ما دُفع فعليًا خلال الفترة، وليست كامل أسعار الأجهزة المضافة خلالها.', 'The net records money movement during the selected period, not profit or an account balance. Phone purchase payments are amounts actually paid during the period, not the full price of phones added during it.')}</p></section><section className="panel"><div className="panel-title"><div><h2>{fieldLabel('breakdownByPaymentMethod', lang)}</h2><p className="muted">{tr(lang, 'تفاصيل الحركة لكل وسيلة دفع؛ التحويلات بين الوسائل تتعادل في الصافي الإجمالي.', 'Movement by payment method; transfers between methods cancel out in the overall net.')}</p></div><Icon name="expenses"/></div>{Array.isArray(data.breakdownByPaymentMethod) && data.breakdownByPaymentMethod.length ? <div className="payment-breakdown">{(data.breakdownByPaymentMethod as Row[]).filter(item => item && typeof item === 'object').map((item, i) => <section className="payment-method-detail" key={i}><h3>{formatValue(item.paymentMethod, 'paymentMethod', lang)}</h3><MovementBreakdown data={item} lang={lang} compact onSelect={key => onMovement(key, typeof item.paymentMethod === 'string' ? item.paymentMethod : undefined)}/></section>)}</div> : <EmptyState lang={lang} title={tr(lang, 'لا توجد تفاصيل دفع', 'No payment breakdown')} description={tr(lang, 'لم تُرجع الفترة المحددة تفاصيل لوسائل الدفع.', 'No payment-method details were returned for this period.')}/>}</section></div>}</div>
}

function MoneyAdditionsTable({ rows, lang }: { rows: Row[]; lang: Lang }) {
  const sourceLabel = (source: unknown) => ({ InitialCapital: 'رأس مال ابتدائي', AdditionalCapital: 'إضافة رأس مال', ExternalFunds: 'أموال خارجية' }[String(source)] || String(source || '—'))
  return <div className="money-additions-table"><div className="table-wrap"><table className="data-table"><thead><tr><th>المصدر</th><th>السبب</th><th>التوزيع</th><th>الإجمالي</th><th>التاريخ</th></tr></thead><tbody>{rows.map((row, index) => { const payments = Array.isArray(row.payments) ? row.payments as Row[] : []; return <tr key={String(row.id || row.operationId || index)}><td><span className="money-source">{sourceLabel(row.source)}</span></td><td>{String(row.reason || '—')}</td><td><div className="money-allocation-list">{payments.length ? payments.map((payment, paymentIndex) => <span key={paymentIndex}>{formatValue(payment.paymentMethod, 'paymentMethod', lang)}: {formatValue(payment.amount, 'amount', lang)}</span>) : '—'}</div></td><td className="numeric money-total">{formatValue(row.totalAmount, 'totalAmount', lang)}</td><td>{formatValue(row.createdAtUtc || row.date || row.addedAtUtc, 'createdAtUtc', lang)}</td></tr>})}</tbody></table></div><div className="money-additions-cards">{rows.map((row, index) => { const payments = Array.isArray(row.payments) ? row.payments as Row[] : []; return <article className="money-addition-card" key={String(row.id || row.operationId || index)}><div><span className="money-source">{sourceLabel(row.source)}</span><strong>{formatValue(row.totalAmount, 'totalAmount', lang)}</strong></div><p>{String(row.reason || '—')}</p><div className="money-allocation-list">{payments.length ? payments.map((payment, paymentIndex) => <span key={paymentIndex}>{formatValue(payment.paymentMethod, 'paymentMethod', lang)}: {formatValue(payment.amount, 'amount', lang)}</span>) : '—'}</div><small>{formatValue(row.createdAtUtc || row.date || row.addedAtUtc, 'createdAtUtc', lang)}</small></article>})}</div></div>
}

function MoneyOverview({ lang, refreshKey = 0 }: { lang: Lang; refreshKey?: number }) {
  const [data, setData] = useState<Row | null>(null)
  const [additions, setAdditions] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => { let active = true; Promise.all([request<Row>('/api/money/overview'), request<{ items?: Row[] }>('/api/money/additions?PageNumber=1&PageSize=20')]).then(([overview, history]) => { if (active) { setData(overview); setAdditions(Array.isArray(history?.items) ? history.items : []) ; setError('') } }).catch(err => { if (active) setError(err instanceof Error ? err.message : tr(lang, 'تعذر تحميل بيانات المال.', 'Could not load money data.')) }); return () => { active = false } }, [lang, refreshKey, revision])
  const balances = Array.isArray(data?.balances) ? data.balances as Row[] : []
  return <div className="money-overview">{error && <div className="panel-feedback"><Feedback message={error}/><button className="secondary" onClick={() => setRevision(n => n + 1)}>{tr(lang, 'إعادة المحاولة', 'Try again')}</button></div>}{!data ? <LoadingTable lang={lang}/> : <><div className="stats"><Metric label={tr(lang, 'إجمالي المال المتاح', 'Total available funds')} value={formatValue(data.totalAvailableFunds, 'totalAvailableFunds', lang)} icon="financials" tone="green"/><Metric label={tr(lang, 'مديونية العملاء', 'Customer outstanding')} value={formatValue(data.customerOutstanding, 'customerOutstanding', lang)} icon="sales"/><Metric label={tr(lang, 'مديونية الموردين', 'Supplier outstanding')} value={formatValue(data.supplierOutstanding, 'supplierOutstanding', lang)} icon="expenses" tone="amber"/><Metric label={tr(lang, 'إجمالي رأس المال المضاف', 'Total capital added')} value={formatValue(data.totalCapitalAdded, 'totalCapitalAdded', lang)} icon="financials"/></div><section className="panel money-balances-panel"><div className="panel-title"><div><h2>{tr(lang, 'أرصدة وسائل الدفع', 'Payment-method balances')}</h2><p className="muted">{tr(lang, 'الرصيد الحالي في كل مكان أموال مسجل.', 'Current balance at each recorded money location.')}</p></div></div><dl className="metric-list">{balances.map((balance, index) => <div key={String(balance.paymentMethod || index)}><dt>{formatValue(balance.paymentMethod, 'paymentMethod', lang)}</dt><dd className="numeric">{formatValue(balance.amount, 'amount', lang)}</dd></div>)}</dl></section><section className="panel money-additions-panel"><div className="panel-title"><div><h2>{tr(lang, 'سجل الإضافات الرأسمالية والأموال', 'Capital and funds additions')}</h2><p className="muted">{tr(lang, 'سجل مستقل للإضافات، بدون خلطها بإيرادات المبيعات.', 'A separate history, kept distinct from sales income.')}</p></div><Icon name="financials"/></div>{additions.length ? <MoneyAdditionsTable rows={additions} lang={lang}/> : <EmptyState lang={lang} title={tr(lang, 'لا توجد إضافات مسجلة', 'No additions recorded yet')} description={tr(lang, 'ستظهر هنا الإضافات الرأسمالية والأموال الخارجية بعد تسجيلها.', 'Capital and external funds will appear here after they are recorded.')}/>}</section></>}</div>
}

export function ModulePage({ path, lang, role }: { path: View; lang: Lang; role: Role }) {
  const [filters, setFilters] = useState(() => ({ ...initialFilters(), status: path === 'requests' ? 'Active' : '' }))
  const [page, setPage] = useState(1)
  const [reportKey, setReportKey] = useState<ReportKey>('overview')
  const [returnReport, setReturnReport] = useState<{ key: ReportKey; filters: Filters } | null>(null)
  const [data, setData] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [open, setOpen] = useState(false)
  const [saleProductId, setSaleProductId] = useState('')
  const [inventoryView, setInventoryView] = useState<'table' | 'cards'>('cards')
  const [requestView, setRequestView] = useState<'table' | 'cards'>('cards')
  const [showInventoryFilters, setShowInventoryFilters] = useState(false)
  const [showRequestFilters, setShowRequestFilters] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const financial = path === 'financials'
  const report = reports.find(r => r.key === reportKey) || reports[0]
  const deviceIdSearch = path === 'inventory' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filters.model.trim())
  const url = deviceIdSearch ? `/api/products/${encodeURIComponent(filters.model.trim())}` : listUrl(path, page, filters, reportKey)
  const invalidRange = financial && report.mode === 'range' && filters.startDate > filters.endDate
  const invalidPrice = path === 'inventory' && filters.minPrice !== '' && filters.maxPrice !== '' && Number(filters.minPrice) > Number(filters.maxPrice)
  const inventoryFilterCount = [filters.model, filters.condition, filters.storage, filters.status, filters.minPrice, filters.maxPrice].filter(Boolean).length
  const requestFilterCount = [filters.requestType, filters.model, filters.condition, filters.status].filter(Boolean).length
  const hasFilters = Boolean((financial && reportKey === 'transactions' && (filters.paymentMethod || filters.transactionType)) || filters.query || filters.status || (path === 'inventory' && inventoryFilterCount) || (path === 'requests' && requestFilterCount))
  const invalidDates = financial && (report.mode === 'month' ? !filters.month : report.mode === 'date' ? !filters.date : !filters.startDate || !filters.endDate)

  useEffect(() => {
    let active = true
    if (invalidRange || invalidDates || invalidPrice) return
    const timer = window.setTimeout(() => {
      setLoading(true); setError('')
      request(url).then(result => { if (active) setData(deviceIdSearch ? { items: result ? [result] : [], totalCount: result ? 1 : 0 } : result) }).catch(err => { if (active) { if (deviceIdSearch && err instanceof ApiError && err.status === 404) setData({ items: [], totalCount: 0 }); else setError(err instanceof Error ? err.message : tr(lang, 'تعذر تحميل البيانات', 'Unable to load records')) } }).finally(() => { if (active) setLoading(false) })
    }, filters.query || filters.model || (path === 'inventory' && (filters.minPrice || filters.maxPrice)) ? 300 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [url, revision, invalidRange, invalidDates, invalidPrice, deviceIdSearch, filters.query, filters.model, filters.minPrice, filters.maxPrice, path, lang])

  const rows = responseRows(data)
  const total = responseTotal(data)
  const summary = financial && !report.paginated
  const hasNext = total !== null ? page * 20 < total : rows.length === 20
  const refresh = () => { setLoading(true); setRevision(n => n + 1) }
  const refreshAuthoritative = () => {
    const endpoints = path === 'inventory' ? ['/api/products', '/api/products/valuation', '/api/money/overview', '/api/credit?direction=Payable'] : path === 'sales' ? ['/api/products', '/api/products/valuation', '/api/sales', '/api/credit?direction=Receivable', '/api/money/overview', '/api/financials/daily-collections'] : path === 'expenses' ? ['/api/expenses', '/api/money/overview'] : path === 'commissions' ? ['/api/commissions', '/api/money/overview'] : path === 'transfers' || path === 'money' ? [modulePaths[path] || '/api/money/overview', '/api/money/overview'] : [url]
    void Promise.allSettled(endpoints.map(endpoint => request(endpoint)))
    refresh()
  }
  const update = (key: keyof Filters, value: string) => { setLoading(true); setFilters(f => ({ ...f, ...(deviceIdSearch && key !== 'model' ? { model: '' } : {}), [key]: value })); setPage(1) }
  const openMovement = (key: string, method = '') => {
    setReturnReport({ key: reportKey, filters: { ...filters } })
    setFilters(current => ({ ...current, ...reportRange(report.mode, current), paymentMethod: method, transactionType: movementEvents.find(event => event.key === key)?.type || '' }))
    setReportKey('transactions'); setPage(1); setData(null); setError(''); setLoading(true)
    window.requestAnimationFrame(() => document.getElementById('tab-transactions')?.focus())
  }
  const canCreate = !financial && path !== 'credit' && (role === 'Owner' || path === 'requests')
  const title = viewName(path, lang)

  return <>
    <PageHeading title={title} description={descriptions[path][lang === 'ar' ? 0 : 1]} eyebrow={financial ? tr(lang, 'الشؤون المالية', 'FINANCE') : tr(lang, 'مساحة العمل', 'WORKSPACE')}>
      <button className="secondary" disabled={loading} onClick={refresh}><Icon name="refresh"/>{tr(lang, 'تحديث', 'Refresh')}</button>{canCreate && <button className="primary" onClick={() => setOpen(true)}><Icon name="plus"/>{createName(path, lang)}</button>}
    </PageHeading>
    {financial && <div className="tabs" role="tablist" aria-label={title}>{reports.map(r => <button key={r.key} role="tab" aria-selected={r.key === reportKey} aria-controls="financial-panel" id={`tab-${r.key}`} className={r.key === reportKey ? 'selected' : ''} onClick={() => { if (r.key === reportKey) return; setLoading(true); setReportKey(r.key); setReturnReport(null); setPage(1); setData(null); setError('') }}>{tr(lang, r.ar, r.en)}</button>)}</div>}
    {path !== 'money' && path !== 'credit' && <section className={`panel module-panel${financial ? ' financial-panel' : ''}`} id={financial ? 'financial-panel' : undefined} role={financial ? 'tabpanel' : undefined} aria-labelledby={financial ? `tab-${reportKey}` : undefined}>
      {financial && reportKey === 'transactions' && returnReport && <div className="ledger-return"><button type="button" className="secondary" onClick={() => { setFilters(returnReport.filters); setReportKey(returnReport.key); setReturnReport(null); setPage(1); setData(null); setError(''); setLoading(true) }}>{tr(lang, 'العودة إلى التقرير', 'Back to report')}</button></div>}
      <div className={`toolbar ${path}-toolbar`}>
        {financial ? <><span className="toolbar-label"><Icon name="calendar"/>{tr(lang, 'الفترة', 'Period')}</span>{report.mode === 'range' ? <><label className="filter-field"><span>{fieldLabel('startDate', lang)}</span><input type="date" value={filters.startDate} onChange={e => update('startDate', e.target.value)} required min="1900-01-01" max="9998-12-31"/></label><label className="filter-field"><span>{fieldLabel('endDate', lang)}</span><input type="date" value={filters.endDate} onChange={e => update('endDate', e.target.value)} required min="1900-01-01" max="9998-12-31"/></label></> : report.mode === 'month' ? <label className="filter-field"><span>{tr(lang, 'الشهر', 'Month')}</span><input type="month" value={filters.month} onChange={e => update('month', e.target.value)} min="1900-01" max="9998-12" required/></label> : <label className="filter-field"><span>{fieldLabel('date', lang)}</span><input type="date" value={filters.date} onChange={e => update('date', e.target.value)} min="1900-01-01" max="9998-12-31" required/></label>}<span className="toolbar-meta"><span className="status-dot"/>{tr(lang, 'توقيت القاهرة', 'Cairo time')}</span></> : path === 'inventory' ? <><label className="search-field inventory-model-search"><Icon name="search"/><input aria-label={tr(lang, 'بحث بالموديل أو رقم الجهاز', 'Search by model or device ID')} placeholder={tr(lang, 'ابحث بالموديل أو رقم الجهاز…', 'Search by model or device ID…')} value={filters.model} onChange={event => { const value = event.target.value; if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())) { setLoading(true); setFilters({ ...initialFilters(), model: value }); setPage(1) } else update('model', value) }}/>{filters.model && <button type="button" className="icon-button" aria-label={tr(lang, 'مسح البحث', 'Clear search')} onClick={() => update('model', '')}><Icon name="close" size={14}/></button>}</label><InventoryBrandFilter value={filters.query} onChange={value => { setLoading(true); setFilters(current => ({ ...current, query: value, model: '' })); setPage(1) }} lang={lang}/></> : path === 'requests' ? <InventoryBrandFilter value={filters.query} onChange={value => update('query', value)} lang={lang}/> : path === 'sales' ? <div className="sales-status-filter"><span className="sales-filter-icon"><Icon name="filter" size={18}/></span><label><span>{tr(lang, 'حالة البيع', 'Sale status')}</span><select value={filters.status} onChange={e => update('status', e.target.value)}><option value="">{tr(lang, 'كل الحالات', 'All statuses')}</option>{statusOptions('sales').map(status => <option key={status} value={status}>{fieldLabel(status, lang)}</option>)}</select></label></div> : path === 'transfers' ? <><span className="toolbar-label"><Icon name="calendar"/>{tr(lang, 'فترة التحويلات', 'Transfer period')}</span><label className="filter-field"><span>{fieldLabel('startDate', lang)}</span><input type="date" value={filters.startDate} onChange={e => update('startDate', e.target.value)} min="1900-01-01" max="9998-12-31"/></label><label className="filter-field"><span>{fieldLabel('endDate', lang)}</span><input type="date" value={filters.endDate} onChange={e => update('endDate', e.target.value)} min="1900-01-01" max="9998-12-31"/></label></> : path !== 'employees' ? <><Icon name="filter"/><label className="filter-field"><span>{fieldLabel('status', lang)}</span><select value={filters.status} onChange={e => update('status', e.target.value)}><option value="">{tr(lang, 'كل الحالات', 'All statuses')}</option>{statusOptions(path).map(status => <option key={status} value={status}>{fieldLabel(status, lang)}</option>)}</select></label><span className="toolbar-meta">{tr(lang, 'سجلات العمل', 'Business records')}</span></> : <><span className="toolbar-label"><Icon name="employees"/>{tr(lang, 'فريق العمل', 'Workspace members')}</span><span className="toolbar-meta">{tr(lang, 'حسابات الموظفين', 'Employee accounts')}</span></>}
        {financial && reportKey === 'transactions' && <>
          <label className="filter-field ledger-filter"><span>{fieldLabel('paymentMethod', lang)}</span><select value={filters.paymentMethod} onChange={e => update('paymentMethod', e.target.value)}><option value="">{tr(lang, 'كل وسائل الدفع', 'All payment methods')}</option>{['Cash', 'ElectronicWallet', 'InstaPay', 'POS'].map(method => <option key={method} value={method}>{fieldLabel(method, lang)}</option>)}</select></label>
          <label className="filter-field ledger-filter"><span>{tr(lang, 'نوع الحركة', 'Movement type')}</span><select value={filters.transactionType} onChange={e => update('transactionType', e.target.value)}><option value="">{tr(lang, 'كل الحركات', 'All movements')}</option>{movementEvents.map(event => <option key={event.type} value={event.type}>{fieldLabel(event.key, lang)}</option>)}</select></label>
          {(filters.paymentMethod || filters.transactionType) && <button type="button" className="secondary" onClick={() => { setFilters(current => ({ ...current, paymentMethod: '', transactionType: '' })); setPage(1); setLoading(true) }}>{tr(lang, 'كل حركات الفترة', 'All movements in period')}</button>}
        </>}
        {path === 'inventory' && <button type="button" className="inventory-filter-toggle" aria-expanded={showInventoryFilters} aria-controls="inventory-filters" onClick={() => setShowInventoryFilters(open => !open)}><Icon name="filter" size={16}/>{tr(lang, 'الفلاتر', 'Filters')}{inventoryFilterCount > 0 && <span>{inventoryFilterCount}</span>}</button>}
        {path === 'requests' && <button type="button" className="inventory-filter-toggle" aria-expanded={showRequestFilters} aria-controls="request-filters" onClick={() => setShowRequestFilters(open => !open)}><Icon name="filter" size={16}/>{tr(lang, 'الفلاتر', 'Filters')}{requestFilterCount > 0 && <span>{requestFilterCount}</span>}</button>}
        {path === 'inventory' && <div className="inventory-view-toggle" role="group" aria-label={tr(lang, 'طريقة عرض المخزون', 'Inventory view')}><button type="button" aria-pressed={inventoryView === 'table'} onClick={() => setInventoryView('table')}>{tr(lang, 'جدول', 'Table')}</button><button type="button" aria-pressed={inventoryView === 'cards'} onClick={() => setInventoryView('cards')}>{tr(lang, 'كروت', 'Cards')}</button></div>}
        {path === 'requests' && <div className="inventory-view-toggle" role="group" aria-label={tr(lang, 'نوع الطلب', 'Request type')}><button type="button" aria-pressed={!filters.requestType} onClick={() => update('requestType', '')}>{tr(lang, 'الكل', 'All')}</button><button type="button" aria-pressed={filters.requestType === 'Buy'} onClick={() => update('requestType', 'Buy')}>{tr(lang, 'شراء', 'Buy')}</button><button type="button" aria-pressed={filters.requestType === 'Sell'} onClick={() => update('requestType', 'Sell')}>{tr(lang, 'بيع', 'Sell')}</button></div>}
        {path === 'requests' && <div className="inventory-view-toggle" role="group" aria-label={tr(lang, 'طريقة عرض الطلبات', 'Requests view')}><button type="button" aria-pressed={requestView === 'table'} onClick={() => setRequestView('table')}>{tr(lang, 'جدول', 'Table')}</button><button type="button" aria-pressed={requestView === 'cards'} onClick={() => setRequestView('cards')}>{tr(lang, 'كروت', 'Cards')}</button></div>}
      </div>
      {path === 'inventory' && showInventoryFilters && <div className="inventory-filters" id="inventory-filters">
        <div className="inventory-filters-heading"><div><strong>{tr(lang, 'تصفية الأجهزة', 'Filter devices')}</strong><p>{tr(lang, 'حدد المواصفات المناسبة للبحث في المخزون', 'Choose specifications to search inventory')}</p></div>{hasFilters && <button type="button" onClick={() => { setFilters(initialFilters()); setPage(1) }}>{tr(lang, 'مسح الكل', 'Clear all')}</button>}</div>
        <div className="inventory-filters-grid">
          <PickerField lang={lang} ar="الموديل" en="Model" name="inventoryModel" value={filters.model} required={false} options={(productModels[filters.query] || []).map(model => ({ value: model, label: model }))} placeholder={filters.query ? tr(lang, 'اختر الموديل', 'Choose a model') : tr(lang, 'اختر العلامة التجارية أولاً', 'Choose a brand first')} onChange={value => update('model', value)}/>
          <label><span>{tr(lang, 'حالة الجهاز', 'Condition')}</span><select value={filters.condition} onChange={e => update('condition', e.target.value)}><option value="">{tr(lang, 'كل الحالات', 'All conditions')}</option><option value="New">{fieldLabel('New', lang)}</option><option value="Used">{fieldLabel('Used', lang)}</option></select></label>
          <PickerField lang={lang} ar="المساحة (GB)" en="Storage (GB)" name="inventoryStorage" value={filters.storage} required={false} options={productStorageOptions} placeholder={tr(lang, 'اختر المساحة', 'Choose storage')} onChange={value => update('storage', value)}/>
          <label><span>{tr(lang, 'التوفر', 'Availability')}</span><select value={filters.status} onChange={e => update('status', e.target.value)}><option value="">{tr(lang, 'كل الأجهزة', 'All devices')}</option>{statusOptions('inventory').map(status => <option key={status} value={status}>{fieldLabel(status, lang)}</option>)}</select></label>
          <label><span>{tr(lang, 'السعر من', 'Minimum price')}</span><MoneyInput min="0" step="any" value={filters.minPrice} onValueChange={value => update('minPrice', value)} placeholder="0"/></label>
          <label><span>{tr(lang, 'السعر إلى', 'Maximum price')}</span><MoneyInput min="0" step="any" value={filters.maxPrice} onValueChange={value => update('maxPrice', value)} placeholder="—"/></label>
        </div>
      </div>}
      {path === 'requests' && showRequestFilters && <div className="inventory-filters" id="request-filters"><div className="inventory-filters-heading"><div><strong>{tr(lang, 'تصفية الطلبات', 'Filter requests')}</strong><p>{tr(lang, 'اختر بيانات الطلب للبحث في جميع النتائج', 'Choose request details to filter all results')}</p></div>{hasFilters && <button type="button" onClick={() => { setFilters(initialFilters()); setPage(1) }}>{tr(lang, 'مسح الكل', 'Clear all')}</button>}</div><div className="inventory-filters-grid">
        <label><span>{tr(lang, 'الموديل المطلوب', 'Requested model')}</span><input value={filters.model} onChange={e => update('model', e.target.value)} placeholder={tr(lang, 'ابحث بالموديل', 'Filter by model')}/></label>
        <label><span>{fieldLabel('requestType', lang)}</span><select value={filters.requestType} onChange={e => update('requestType', e.target.value)}><option value="">{tr(lang, 'كل الأنواع', 'All types')}</option><option value="Buy">{fieldLabel('Buy', lang)}</option><option value="Sell">{fieldLabel('Sell', lang)}</option></select></label>
        <label><span>{tr(lang, 'الحالة المفضلة', 'Preferred condition')}</span><select value={filters.condition} onChange={e => update('condition', e.target.value)}><option value="">{tr(lang, 'كل الحالات', 'All conditions')}</option><option value="New">{fieldLabel('New', lang)}</option><option value="Used">{fieldLabel('Used', lang)}</option></select></label>
        <label><span>{tr(lang, 'حالة الطلب', 'Request status')}</span><select value={filters.status} onChange={e => update('status', e.target.value)}><option value="">{tr(lang, 'كل الطلبات', 'All requests')}</option>{statusOptions('requests').map(status => <option key={status} value={status}>{status === 'Active' ? tr(lang, 'جديد', 'New') : fieldLabel(status, lang)}</option>)}</select></label>
      </div></div>}
      {invalidPrice ? <div className="panel-feedback"><Feedback message={tr(lang, 'السعر الأدنى يجب ألا يتجاوز السعر الأقصى.', 'Minimum price cannot exceed maximum price.')}/></div> : invalidRange || invalidDates ? <div className="panel-feedback"><Feedback message={tr(lang, 'اختر فترة صحيحة، ويجب ألا يسبق تاريخ النهاية تاريخ البداية.', 'Select a valid period. End date must be on or after start date.')}/></div> : error ? <div className="panel-feedback"><Feedback message={error}/><button className="secondary" onClick={refresh}><Icon name="refresh"/>{tr(lang, 'إعادة المحاولة', 'Try again')}</button></div> : loading ? <LoadingTable lang={lang}/> : summary && data && typeof data === 'object' ? <FinancialContent data={data as Row} lang={lang} reportKey={reportKey} onMovement={openMovement}/> : rows.length ? financial && reportKey === 'transactions' ? <FinancialTransactions key={url} rows={rows} lang={lang}/> : path === 'requests' && requestView === 'cards' ? <RequestCards rows={rows} lang={lang} role={role} onAction={setAction}/> : path === 'inventory' && inventoryView === 'cards' ? <InventoryCards rows={rows} lang={lang} role={role} onAction={setAction} onSell={setSaleProductId}/> : <DataTable view={path} rows={rows} lang={lang} role={role} reportKey={reportKey} onAction={setAction} onSell={setSaleProductId}/> : <EmptyState lang={lang} icon={path} title={hasFilters ? tr(lang, 'لا توجد نتائج مطابقة', 'No matching records') : tr(lang, `لا توجد سجلات في ${title}`, `No ${title.toLowerCase()} yet`)} description={hasFilters ? tr(lang, 'جرّب تغيير الفلاتر أو مسح البحث.', 'Try another filter or clear your search.') : financial ? tr(lang, 'لا توجد حركات مسجلة في الفترة المحددة.', 'No movements were recorded in the selected period.') : tr(lang, 'ابدأ بإضافة أول سجل، وستظهر بياناته هنا.', 'Add your first record to get started.')}>
        {hasFilters && <button className="secondary" onClick={() => { setFilters(current => financial && reportKey === 'transactions' ? { ...current, paymentMethod: '', transactionType: '' } : initialFilters()); setPage(1); setLoading(true) }}>{tr(lang, 'مسح الفلاتر', 'Clear filters')}</button>}
        {!hasFilters && canCreate && <button className="primary" onClick={() => setOpen(true)}><Icon name="plus"/>{createName(path, lang)}</button>}
      </EmptyState>}
      {!summary && <div className="pagination"><span>{total !== null ? tr(lang, `${total} سجل`, `${total} records`) : tr(lang, 'السجلات', 'Records')}<span className="pagination-separator">·</span>{tr(lang, '٢٠ في الصفحة', '20 per page')}</span><div><span>{tr(lang, `الصفحة ${page}`, `Page ${page}`)}</span><button className="icon-button previous" disabled={page === 1 || loading} aria-label={tr(lang, 'الصفحة السابقة', 'Previous page')} onClick={() => { setLoading(true); setPage(p => Math.max(1, p - 1)) }}><Icon name="chevron" size={16}/></button><button className="icon-button next" disabled={!hasNext || loading} aria-label={tr(lang, 'الصفحة التالية', 'Next page')} onClick={() => { setLoading(true); setPage(p => p + 1) }}><Icon name="chevron" size={16}/></button></div></div>}
    </section>}
    {path === 'sales' && <AvailableProducts key={revision} lang={lang} onSell={id => { setSaleProductId(id); setOpen(true) }}/>}
    {(path === 'inventory' || financial) && role === 'Owner' && <InventoryValuation lang={lang} revision={revision}/>} 
    {path === 'credit' && <CreditTools lang={lang} onChanged={refresh}/>}
    {path === 'money' && <MoneyOverview lang={lang} refreshKey={revision}/>}
    {financial && report.paginated && data && !loading && !error && typeof data === 'object' && Object.keys(data as Row).some(key => !['items', 'pagination', 'startDate', 'endDate'].includes(key)) ? <section className="panel report-totals"><div className="panel-title"><h2>{tr(lang, 'إجماليات الفترة', 'Period totals')}</h2></div><div className="setting-body"><DetailView data={Object.fromEntries(Object.entries(data as Row).filter(([key]) => !['items', 'pagination', 'startDate', 'endDate'].includes(key)))} lang={lang}/></div></section> : null}
    {path === 'inventory' && saleProductId && <CreateModal path="sales" title={createName('sales', lang)} lang={lang} initialProductId={saleProductId} onClose={() => setSaleProductId('')} onSaved={() => { setSaleProductId(''); refreshAuthoritative() }}/>}
    {open && <CreateModal path={path} title={createName(path, lang)} lang={lang} initialProductId={path === 'sales' ? saleProductId : ''} onClose={() => { setOpen(false); setSaleProductId('') }} onSaved={() => { setOpen(false); setSaleProductId(''); refreshAuthoritative() }}/>}
    {action?.kind === 'invoice' && <InvoiceModal row={action.row} lang={lang} onClose={() => setAction(null)}/>} 
    {action?.kind === 'qr' && <QrModal row={action.row} lang={lang} onClose={() => setAction(null)}/>} 
    {action?.kind === 'editRequest' && path === 'requests' && role === 'Owner' ? <RequestEditModal row={action.row} lang={lang} onClose={() => setAction(null)} onSaved={() => { setAction(null); refreshAuthoritative() }}/> : action && !['invoice', 'qr'].includes(action.kind) && (action.kind === 'edit' || action.kind === 'delete') ? <ProductRowModal row={action.row} mode={action.kind} lang={lang} onClose={() => setAction(null)} onSaved={() => { setAction(null); refreshAuthoritative() }}/> : action && !['invoice', 'qr', 'editRequest'].includes(action.kind) && <ActionModal path={path} action={{ ...action, kind: action.kind as Exclude<Action["kind"], "invoice" | "editRequest" | "qr"> }} role={role} lang={lang} onChanged={refreshAuthoritative} onClose={() => setAction(null)} onSaved={() => { setAction(null); refreshAuthoritative() }}/>} 
  </>
}

export function Dashboard({ lang, role, setView }: { lang: Lang; role: Role; setView: (view: View) => void }) {
  const [products, setProducts] = useState<unknown>(null)
  const [requests, setRequests] = useState<unknown>(null)
  const [finance, setFinance] = useState<Row | null>(null)
  const [money, setMoney] = useState<Row | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    const today = cairoToday()
    Promise.allSettled([
      request('/api/products?Status=Available&PageNumber=1&PageSize=5'),
      request('/api/customer-requests?Status=Active&PageNumber=1&PageSize=5'),
      ...(role === 'Owner' ? [request<Row>(`/api/financials/overview?startDate=${today}&endDate=${today}`)] : []),
      ...(role === 'Owner' ? [request<Row>('/api/money/overview')] : []),
    ]).then(results => {
      if (!active) return
      if (results[0].status === 'fulfilled') setProducts(results[0].value)
      if (results[1].status === 'fulfilled') setRequests(results[1].value)
      if (results[2]?.status === 'fulfilled') setFinance(results[2].value as Row)
      if (results[3]?.status === 'fulfilled') setMoney(results[3].value as Row)
      const failure = results.find(r => r.status === 'rejected')
      setError(failure?.status === 'rejected' ? failure.reason instanceof Error ? failure.reason.message : tr(lang, 'تعذر تحميل بعض البيانات', 'Some data could not be loaded') : '')
      setLoading(false)
    })
    return () => { active = false }
  }, [role, lang, revision])
  const deviceCount = responseTotal(products), requestCount = responseTotal(requests)
  const productRows = responseRows(products), requestRows = responseRows(requests)
  const shortcuts: View[] = role === 'Owner' ? ['inventory', 'requests', 'sales', 'expenses'] : ['inventory', 'requests']
  return <>
    <PageHeading title={tr(lang, 'يوم جديد، رؤية أوضح.', 'A new day. A clearer view.')} eyebrow={tr(lang, 'نظرة على متجرك', 'YOUR STORE, AT A GLANCE')} description={descriptions.dashboard[lang === 'ar' ? 0 : 1]}><span className="date-chip"><Icon name="calendar"/>{formatValue(cairoToday(), 'date', lang)}</span><button className="primary" onClick={() => setView('inventory')}><Icon name="inventory"/>{tr(lang, 'إدارة المخزون', 'Manage inventory')}</button></PageHeading>
    {error && <div className="dashboard-error"><Feedback message={error}/><button className="secondary" onClick={() => { setLoading(true); setRevision(n => n + 1) }}>{tr(lang, 'إعادة المحاولة', 'Try again')}</button></div>}
    <div className={`stats ${role === 'Employee' ? 'stats-two' : ''}`}>
      <Metric label={tr(lang, 'الأجهزة المتاحة', 'Available devices')} icon="inventory" value={loading ? '…' : deviceCount === null ? '—' : formatValue(deviceCount, 'count', lang)} note={tr(lang, 'أجهزة فعلية جاهزة للبيع', 'Individual devices ready for sale')}/>
      <Metric label={tr(lang, 'طلبات العملاء النشطة', 'Active customer requests')} icon="requests" tone="amber" value={loading ? '…' : requestCount === null ? '—' : formatValue(requestCount, 'count', lang)} note={tr(lang, 'فرص لتوصيل العميل بالجهاز المناسب', 'Opportunities to find the right phone')}/>
      {role === 'Owner' && <><Metric label={tr(lang, 'إيرادات المبيعات اليوم', 'Sales income today')} icon="sales" tone="green" value={loading ? '…' : formatValue(finance?.salesIncome, 'salesIncome', lang)} note={tr(lang, 'حسب سجلات اليوم بتوقيت القاهرة', 'Recorded today, Cairo time')}/><Metric label={tr(lang, 'صافي الحركة اليوم', 'Net movement today')} icon="financials" value={loading ? '…' : formatValue(finance?.netRecordedMovement, 'netRecordedMovement', lang)} note={tr(lang, 'بعد المصروفات والاستردادات والتصحيحات', 'After expenses, refunds, and corrections')}/><Metric label={tr(lang, 'النقد المتاح حالياً', 'Available money now')} icon="financials" tone="green" value={loading ? '…' : formatValue(money?.totalAvailableFunds, 'totalAvailableFunds', lang)} note={tr(lang, 'من كل الحسابات المسجلة', 'Across all recorded accounts')}/><Metric label={tr(lang, 'مديونية الموردين', 'Supplier debt')} icon="expenses" tone="amber" value={loading ? '…' : formatValue(money?.supplierOutstanding, 'supplierOutstanding', lang)} note={tr(lang, 'المبالغ المستحقة للموردين', 'Outstanding supplier balances')}/></>}
    </div>
    {role === 'Owner' && <InventoryValuation lang={lang} revision={revision}/>}
    <section className="panel quick-panel"><div className="panel-title"><div><h2>{tr(lang, 'من هنا تبدأ الخطوة التالية', 'Your next move starts here')}</h2><p className="muted">{tr(lang, 'اختصارات لما تحتاجه خلال يومك', 'A few shortcuts for your working day')}</p></div><Icon name="match"/></div><div className="quick-grid">{shortcuts.map(view => <button className="quick-action" key={view} onClick={() => setView(view)}><span className="quick-icon"><Icon name={view} size={21}/></span><span className="quick-copy"><strong>{viewName(view, lang)}</strong><small>{view === 'inventory' ? tr(lang, 'تابع كل جهاز', 'Track every device') : view === 'requests' ? tr(lang, 'اعثر على المطابقة', 'Find the right match') : view === 'sales' ? tr(lang, 'راجع معاملات البيع', 'Review transactions') : tr(lang, 'تابع مصروفات العمل', 'Track business spending')}</small></span><span className="directional"><Icon name="arrow" size={16}/></span></button>)}</div></section>
    <div className="dashboard-grid"><section className="panel"><div className="panel-title"><div><h2>{tr(lang, 'جاهز للبيع', 'Ready for the next owner')}</h2><p className="muted">{tr(lang, 'نظرة سريعة على الأجهزة المتاحة', 'A quick look at available inventory')}</p></div><button className="ghost" onClick={() => setView('inventory')}>{tr(lang, 'عرض الكل', 'View all')}<span className="directional"><Icon name="arrow" size={16}/></span></button></div>{loading ? <LoadingTable lang={lang}/> : productRows.length ? <div className="activity-list">{productRows.map((row, i) => <div className="activity-row" key={String(row.id || i)}><RecordIdentity icon="inventory" title={`${row.brand || ''} ${row.model || ''}`} subtitle={`${formatValue(row.storageGB, 'storageGB', lang)} · ${formatValue(row.condition, 'condition', lang)}`}/><div className="activity-end"><strong className="numeric">{formatValue(row.sellingPrice, 'sellingPrice', lang)}</strong><Badge value={row.status} lang={lang}/></div></div>)}</div> : <EmptyState lang={lang} icon="inventory" title={tr(lang, 'المخزون يبدأ بأول جهاز', 'Your inventory starts with one device')} description={tr(lang, 'ستظهر الأجهزة المتاحة هنا.', 'Available devices will appear here.')}/>}</section>
      <section className="panel"><div className="panel-title"><div><h2>{tr(lang, 'عملاء يبحثون عن جهاز', 'Looking for their next phone')}</h2><p className="muted">{tr(lang, 'طلبات نشطة تستحق المتابعة', 'Active requests worth following up')}</p></div><button className="ghost" onClick={() => setView('requests')}>{tr(lang, 'عرض الكل', 'View all')}<span className="directional"><Icon name="arrow" size={16}/></span></button></div>{loading ? <LoadingTable lang={lang}/> : requestRows.length ? <div className="activity-list">{requestRows.map((row, i) => <div className="activity-row" key={String(row.id || i)}><RecordIdentity title={row.customerName} subtitle={`${row.brand || ''} · ${formatValue(row.models, 'models', lang)}`}/><Badge value={row.status} lang={lang}/></div>)}</div> : <EmptyState lang={lang} icon="requests" title={tr(lang, 'كل طلب فرصة جديدة', 'Every request is an opportunity')} description={tr(lang, 'ستظهر طلبات العملاء النشطة هنا.', 'Active customer requests will appear here.')}/>}</section></div>
    <div className="workspace-footnote"><Icon name="shield" size={15}/><span>{tr(lang, 'كل جهاز في المخزون يمثل هاتفًا فعليًا واحدًا.', 'One inventory record. One physical phone.')}</span><span className="footnote-brand">TEMO</span></div>
  </>
}
