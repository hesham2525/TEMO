import { useEffect, useState } from 'react'
import { request } from './api'
import { Feedback, Icon, Modal, fieldLabel, formatValue, tr } from './ui'
import type { Lang, Row } from './ui'
const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'

function whatsappNumber(phone: unknown): string {
  if (typeof phone !== 'string') return ''
  const text = phone.replace(/[٠-٩۰-۹]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.includes(digit) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(digit) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).trim()
  if (!/^[+\d\s().-]+$/.test(text)) return ''
  const digits = text.replace(/\D/g, '')
  if (/^01[0125]\d{8}$/.test(digits)) return `20${digits.slice(1)}`
  if (digits.startsWith('00') && digits.length >= 9 && digits.length <= 17) return digits.slice(2)
  if ((text.startsWith('+') || digits.startsWith('20')) && digits.length >= 7 && digits.length <= 15) return digits
  return ''
}
async function makeInvoice(sale: Row, product: Row | null, lang: Lang): Promise<HTMLCanvasElement> {
  const payments = Array.isArray(sale.payments) ? sale.payments as Row[] : []
  const height = Math.max(1180, 980 + payments.length * 55)
  const canvas = document.createElement('canvas'); canvas.width = 760; canvas.height = height
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas unavailable')
  const rtl = lang === 'ar'; const left = 48; const right = 712; const center = 380
  ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 760, height)
  const rule = (y: number, thick = 2) => { ctx.fillStyle = '#111'; ctx.fillRect(left, y, right - left, thick) }
  const centered = (text: string, y: number, font: string, color = '#111') => { ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.font = font; ctx.fillText(text, center, y) }
  const pair = (y: number, label: string, value: string) => { ctx.textAlign = rtl ? 'right' : 'left'; ctx.fillStyle = '#111'; ctx.font = 'bold 18px Arial'; ctx.fillText(label, rtl ? right : left, y); ctx.textAlign = rtl ? 'left' : 'right'; ctx.font = 'bold 18px Arial'; ctx.fillText(value || '—', rtl ? left : right, y) }
  const logoImage = new Image(); logoImage.src = logo
  await new Promise<void>(resolve => { logoImage.onload = () => resolve(); logoImage.onerror = () => resolve() })
  if (logoImage.complete && logoImage.naturalWidth) { const width = 220; const heightLogo = width * (logoImage.naturalHeight / logoImage.naturalWidth); ctx.drawImage(logoImage, center - width / 2, 28, width, heightLogo) } else centered('ICON', 78, 'bold 72px Arial')
  centered('icon', 165, 'bold 26px Arial'); centered('01012750953 - 01064740558', 198, 'bold 19px Arial'); centered('آيكون - لخدمات الهواتف المحمولة', 228, '18px Arial', '#333'); rule(252, 4)
  pair(292, tr(lang, 'التاريخ', 'Date'), formatValue(sale.soldAtUtc, 'soldAtUtc', lang)); pair(326, tr(lang, 'رقم الفاتورة', 'Invoice'), String(sale.code || sale.id || '—')); if (sale.buyerName) pair(360, tr(lang, 'العميل', 'Customer'), formatValue(sale.buyerName, 'buyerName', lang)); rule(382, 3)
  const itemName = product ? [product.brand, product.model].filter(Boolean).join(' ') : formatValue(sale.productId, 'productId', lang)
  ctx.fillStyle = '#111'; ctx.fillRect(left, 398, right - left, 42); ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Arial'; ctx.textAlign = 'right'; ctx.fillText(tr(lang, 'الصنف', 'Item'), right - 14, 425); ctx.textAlign = 'center'; ctx.fillText(tr(lang, 'الكمية', 'Qty'), center, 425); ctx.textAlign = 'left'; ctx.fillText(tr(lang, 'السعر', 'Price'), left + 14, 425)
  ctx.fillStyle = '#111'; ctx.font = 'bold 19px Arial'; ctx.textAlign = 'right'; ctx.fillText(itemName || '—', right - 14, 470); ctx.textAlign = 'center'; ctx.fillText('1', center, 470); ctx.textAlign = 'left'; ctx.fillText(formatValue(sale.actualSalePrice, 'actualSalePrice', lang), left + 14, 470); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(left, 398, right - left, 92); rule(505, 3)
  if (product) { centered([formatValue(product.storageGB, 'storageGB', lang), formatValue(product.condition, 'condition', lang), formatValue(product.color, 'color', lang)].filter(value => value !== '—').join(' · '), 540, '17px Arial', '#333') }
  let y = 590; pair(y, tr(lang, 'الإجمالي', 'Subtotal'), formatValue(sale.actualSalePrice, 'actualSalePrice', lang)); y += 40; pair(y, tr(lang, 'الخصم', 'Discount'), formatValue(0, 'amount', lang)); y += 38; rule(y, 3); y += 48; centered(tr(lang, 'الإجمالي النهائي', 'Total'), y, '20px Arial'); centered(formatValue(sale.actualSalePrice, 'actualSalePrice', lang), y + 48, 'bold 38px Arial'); y += 92; rule(y, 3); y += 42; centered(payments.length ? payments.map(payment => `${fieldLabel(String(payment.paymentMethod || ''), lang)}: ${formatValue(payment.amount, 'amount', lang)}`).join(' · ') : tr(lang, 'لم يتم تسجيل دفعة', 'No payment recorded'), y, '19px Arial'); y += 48; rule(y, 2); y += 42; centered('شكراً لاختياركم ICON', y, 'bold 22px Arial'); centered('نتمنى لكم تجربة مميزة', y + 34, '18px Arial', '#333')
  return canvas
}
export function InvoiceModal({ row, lang, onClose }: { row: Row; lang: Lang; onClose: () => void }) {
  const [sale, setSale] = useState<Row | null>(null)
  const [image, setImage] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const record = await request<Row>(`/api/sales/${encodeURIComponent(String(row.id || ''))}`)
        const product = record.productId ? await request<Row>(`/api/products/${encodeURIComponent(String(record.productId))}`).catch(() => null) : null
        const canvas = await makeInvoice(record, product, lang)
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Image unavailable')), 'image/png'))
        if (active) { setSale(record); setImage(URL.createObjectURL(blob)); setFile(new File([blob], `invoice-${String(record.code || record.id || 'sale').replace(/[^a-zA-Z0-9_-]/g, '')}.png`, { type: 'image/png' })) }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : tr(lang, 'تعذر تجهيز الفاتورة.', 'Could not prepare the receipt.')) }
    }
    void load()
    return () => { active = false }
  }, [row.id, lang])
  useEffect(() => () => { if (image) URL.revokeObjectURL(image) }, [image])
  const phone = whatsappNumber(sale?.buyerPhone)
  const canShare = Boolean(file && 'share' in navigator && 'canShare' in navigator && navigator.canShare({ files: [file] }))
  const downloadAndOpenWhatsApp = () => {
    if (!file || !image || !phone) return
    const download = document.createElement('a')
    download.href = image; download.download = file.name; download.click()
    const opened = window.open(`https://wa.me/${phone}`, '_blank', 'noopener,noreferrer')
    setMessage(tr(lang, 'تم طلب تنزيل الفاتورة. أرفق الصورة في محادثة واتساب قبل إرسالها.', 'The receipt download has started. Attach the image in the WhatsApp chat before sending.'))
    if (opened) opened.opener = null
  }
  const share = async () => { if (!file) return; setMessage(''); try { await navigator.share({ files: [file], title: tr(lang, 'فاتورة البيع', 'Sales receipt') }) } catch (err) { if (!(err instanceof DOMException && err.name === 'AbortError')) setMessage(tr(lang, 'تعذرت المشاركة. نزّل الصورة وأرفقها في واتساب.', 'Sharing failed. Download the image and attach it in WhatsApp.')) } }
  return <Modal variant="detail" title={tr(lang, 'إرسال الفاتورة', 'Send receipt')} onClose={onClose}><div className="invoice-preview">{error ? <Feedback tone="error" message={error}/> : !file ? <p role="status">{tr(lang, 'جارٍ تجهيز صورة الفاتورة…', 'Preparing receipt image…')}</p> : <><img src={image} alt={tr(lang, 'معاينة فاتورة البيع', 'Sales receipt preview')}/>{sale?.status === 'Cancelled' && <p className="invoice-note">{tr(lang, 'هذه العملية ملغاة، وتظهر حالتها على الفاتورة.', 'This sale is cancelled; its status appears on the receipt.')}</p>}<div className="invoice-actions">{canShare && <button type="button" className="primary" onClick={() => void share()}><Icon name="whatsapp" size={16}/>{tr(lang, 'مشاركة الصورة عبر واتساب', 'Share image via WhatsApp')}</button>}<a className="secondary" href={image} download={file.name}>{tr(lang, 'تنزيل الصورة', 'Download image')}</a>{phone && <button type="button" className="secondary" onClick={downloadAndOpenWhatsApp}><Icon name="whatsapp" size={16}/>{tr(lang, 'تنزيل وفتح واتساب العميل', 'Download and open customer WhatsApp')}</button>}</div><p className="invoice-note">{canShare ? tr(lang, 'اختار واتساب والعميل من قائمة المشاركة. أو نزّل الصورة وافتح المحادثة وأرفقها يدويًا.', 'Choose WhatsApp and the customer in the share menu, or download and attach the image manually.') : tr(lang, 'نزّل الصورة ثم افتح واتساب وأرفقها في محادثة العميل.', 'Download the image, then open WhatsApp and attach it to the customer’s chat.')}</p>{!phone && <p className="invoice-note">{tr(lang, 'رقم العميل غير متاح أو لا يتضمن رمز الدولة؛ اختر المحادثة يدويًا.', 'The customer phone is unavailable or lacks a country code; choose the chat manually.')}</p>}{message && <Feedback message={message}/>} </>}</div></Modal>
}
