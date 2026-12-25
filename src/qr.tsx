import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Badge, DetailView, Icon, Modal, tr } from './ui'
import { request } from './api'
import type { Lang, Row } from './ui'
import './qr.css'

export function deviceQrUrl(row: Row) { return `${location.origin}${location.pathname}?device=${encodeURIComponent(String(row.id))}` }

export function QrModal({ row, lang, onClose }: { row: Row; lang: Lang; onClose: () => void }) {
  const [src, setSrc] = useState('')
  const url = deviceQrUrl(row)
  useEffect(() => { QRCode.toDataURL(url, { width: 220, margin: 1, errorCorrectionLevel: 'L', color: { dark: '#14263d', light: '#ffffff' } }).then(setSrc) }, [url])
  const print = () => { const win = window.open('', '_blank', 'width=420,height=300'); if (!win || !src) return; win.document.write(`<html dir="rtl"><head><title>QR - ${row.code || row.model || ''}</title><style>@page{size:50mm 30mm;margin:0}*{box-sizing:border-box}body{font-family:Arial,sans-serif;text-align:center;margin:0;width:50mm;height:30mm;color:#14263d}.label{width:50mm;height:30mm;padding:1.5mm 3mm;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}.logo{width:22mm;height:4.5mm;object-fit:contain;margin-bottom:.5mm}img.qr{width:15mm;height:15mm}h2{margin:0;font-size:8pt;line-height:1;max-width:44mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}p{margin:0;font-size:5.5pt}</style></head><body><div class="label"><img class="logo" src="/icon-logo.png" /><h2>${row.brand || ''} ${row.model || ''}</h2><p>${row.code || ''}</p><img class="qr" src="${src}" /></div><script>window.onload=()=>{window.print();window.onafterprint=()=>window.close()}</script></body></html>`); win.document.close() }
  return <Modal variant="detail" title={tr(lang, 'طباعة QR للجهاز', 'Print device QR')} description={tr(lang, 'الصق الاستيكر على الجهاز وامسحه لعرض بياناته.', 'Print the label and scan it to show the device details.')} onClose={onClose}><div className="qr-preview">{src ? <img src={src} alt="QR"/> : <p>{tr(lang, 'جارٍ تجهيز الكود…', 'Generating code…')}</p>}<h3>{String(row.brand || '')} {String(row.model || '')}</h3><p className="muted">{String(row.code || row.id || '')}</p><button className="primary" onClick={print} disabled={!src}><Icon name="print"/>{tr(lang, 'طباعة الاستيكر', 'Print label')}</button></div></Modal>
}

export function PublicDevicePage({ lang, setLang }: { lang: Lang; setLang: (lang: Lang) => void }) {
  const [device, setDevice] = useState<Row | null>(null)
  const id = new URLSearchParams(location.search).get('device') || ''
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')
  useEffect(() => { if (!id) return; request<Row>(`/api/products/${encodeURIComponent(id)}`).then(setDevice).catch(() => setError(tr(lang, 'تعذر تحميل بيانات الجهاز. تأكد أن الرابط يستخدم عنوان الشبكة وليس localhost.', 'Could not load this device. Make sure the link uses your network address, not localhost.'))).finally(() => setLoading(false)) }, [id, lang])
  if (loading) return <main className="public-device"><h1>{tr(lang, 'جارٍ تحميل بيانات الجهاز…', 'Loading device…')}</h1></main>
  if (!device || error) return <main className="public-device"><h1>{tr(lang, 'تعذر عرض الجهاز', 'Unable to show device')}</h1><p>{error || tr(lang, 'رابط QR غير صالح.', 'Invalid QR code.')}</p></main>
  return <main className="public-device"><header><strong>ICON.EG</strong><button className="language-button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'EN' : 'عربي'}</button></header><section className="public-device-card"><span className="public-device-icon"><Icon name="inventory" size={30}/></span><p className="eyebrow">{tr(lang, 'بيانات الجهاز', 'DEVICE DETAILS')}</p><h1>{String(device.brand || '')} {String(device.model || '')}</h1><p className="public-device-code">{String(device.code || device.id || '')}</p><div className="public-device-status"><Badge value={device.status} lang={lang}/></div><DetailView data={device} lang={lang}/></section></main>
}
