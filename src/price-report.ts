const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'
import { formatValue, tr } from './ui'
import type { Lang, Row } from './ui'

export async function printPriceReport(rows: Row[], lang: Lang, brand: string, search: string) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;width:1px;height:1px;inset:0;opacity:0;pointer-events:none;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument, printWindow = frame.contentWindow
  if (!doc || !printWindow) { frame.remove(); throw new Error(tr(lang, 'تعذر تجهيز الطباعة.', 'Could not prepare the report.')) }
  doc.title = tr(lang, 'تقرير الأسعار المرجعية - TEMO', 'Reference prices - TEMO')
  doc.documentElement.lang = lang
  doc.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  const style = doc.createElement('style')
  style.textContent = `
    @page { size: A4; margin: 16mm 13mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #20314b; font: 12px/1.55 Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .header { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:0 0 16px; border-bottom:2px solid #213e68; }
    .brand { display:flex; align-items:center; gap:12px; }
    .logo { width:76px; height:58px; object-fit:contain; }
    .brand-name { color:#183861; font-size:18px; font-weight:800; letter-spacing:.04em; }
    .brand-subtitle, .muted { color:#6b7b90; font-size:10px; }
    .report-meta { text-align:end; color:#6b7b90; font-size:10px; }
    .report-meta strong { display:block; color:#203b60; font-size:12px; }
    h1 { margin:22px 0 3px; color:#172e50; font-size:22px; }
    .intro { margin:0 0 16px; color:#697b91; font-size:11px; }
    .filters { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 18px; }
    .chip { padding:5px 10px; border:1px solid #dce5f0; border-radius:6px; background:#f5f8fc; color:#405874; font-size:10px; }
    table { width:100%; border-collapse:collapse; table-layout:fixed; }
    thead { display:table-header-group; }
    tr { break-inside:avoid; page-break-inside:avoid; }
    th { padding:10px 7px; background:#edf3fa; color:#344c6b; font-size:10px; text-align:start; border-bottom:1px solid #d5e1ee; }
    td { padding:9px 7px; border-bottom:1px solid #e5ebf2; vertical-align:top; overflow-wrap:anywhere; }
    tbody tr:nth-child(even) { background:#fafcff; }
    th:nth-child(1) { width:13%; } th:nth-child(2) { width:23%; } th:nth-child(3) { width:12%; } th:nth-child(4) { width:12%; } th:nth-child(5) { width:17%; } th:nth-child(6) { width:23%; }
    td:nth-child(5) { color:#174c8d; font-weight:bold; }
    .empty { padding:24px; text-align:center; color:#7a899b; }
    .footer { margin-top:24px; padding-top:10px; border-top:1px solid #dce5ef; color:#8593a5; font-size:10px; }
  `
  doc.head.appendChild(style)
  const element = (tag: string, className: string, text?: string) => { const node = doc.createElement(tag); node.className = className; if (text !== undefined) node.textContent = text; return node }
  const header = element('header', 'header'), identity = element('div', 'brand'), identityText = element('div', '')
  const image = doc.createElement('img'); image.className = 'logo'; image.alt = 'TEMO'; image.src = new URL(logo, window.location.href).href
  identityText.append(element('div', 'brand-name', 'TEMO'), element('div', 'brand-subtitle', tr(lang, 'خدمات الهواتف المحمولة', 'Mobile services')))
  identity.append(image, identityText)
  const meta = element('div', 'report-meta')
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'long', timeStyle: 'short' }).format(new Date())
  meta.append(element('span', '', tr(lang, 'تاريخ التقرير', 'Report date')), element('strong', '', date))
  header.append(identity, meta)
  doc.body.append(header, element('h1', '', tr(lang, 'تقرير الأسعار المرجعية', 'Reference price report')), element('p', 'intro', tr(lang, 'قائمة الأسعار المسجلة للاستعلام والمراجعة.', 'Recorded prices for reference and review.')))
  const filters = element('div', 'filters')
  filters.append(element('span', 'chip', `${tr(lang, 'عدد السجلات', 'Records')}: ${rows.length}`), element('span', 'chip', `${tr(lang, 'العلامة', 'Brand')}: ${brand || tr(lang, 'الكل', 'All')}`), element('span', 'chip', `${tr(lang, 'الموديل', 'Model')}: ${search || tr(lang, 'الكل', 'All')}`))
  doc.body.appendChild(filters)
  const table = doc.createElement('table'), head = table.createTHead().insertRow()
  const fields = ['brand', 'model', 'storageGB', 'batteryHealth', 'referencePrice', 'notes']
  const labels = [tr(lang, 'العلامة', 'Brand'), tr(lang, 'الموديل', 'Model'), tr(lang, 'المساحة', 'Storage'), tr(lang, 'البطارية', 'Battery'), tr(lang, 'السعر المرجعي', 'Reference price'), tr(lang, 'ملاحظات', 'Notes')]
  labels.forEach(label => { const cell = doc.createElement('th'); cell.scope = 'col'; cell.textContent = label; head.appendChild(cell) })
  const body = table.createTBody()
  if (!rows.length) { const cell = body.insertRow().insertCell(); cell.colSpan = fields.length; cell.className = 'empty'; cell.textContent = tr(lang, 'لا توجد أسعار مطابقة للفلاتر المحددة.', 'No prices match the selected filters.') }
  rows.forEach(row => { const line = body.insertRow(); fields.forEach(key => { const cell = line.insertCell(); cell.textContent = formatValue(row[key], key, lang) }) })
  doc.body.append(table, element('footer', 'footer', tr(lang, 'الأسعار للرجوع إليها فقط، وقد تتغير حسب حالة الجهاز.', 'Prices are for reference and may vary with device condition.')))
  await new Promise<void>(resolve => { if (image.complete) resolve(); else { image.onload = () => resolve(); image.onerror = () => resolve() } })
  printWindow.addEventListener('afterprint', () => frame.remove(), { once: true })
  printWindow.focus(); printWindow.print()
  window.setTimeout(() => frame.remove(), 120000)
}
