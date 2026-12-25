const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'
import { cairoToday, formatValue, tr } from './ui'
import type { Lang, Row } from './ui'

export async function createPricePdf(rows: Row[], lang: Lang, brand: string, search: string): Promise<File> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const image = new Image()
  image.src = logo
  await new Promise<void>(resolve => { if (image.complete) resolve(); else { image.onload = () => resolve(); image.onerror = () => resolve() } })
  const width = 1240, height = 1754, margin = 60, bottom = height - 90
  const cols = [140, 240, 120, 120, 190, 310]
  const keys = ['brand', 'model', 'storageGB', 'batteryHealth', 'referencePrice', 'notes']
  const labels = [tr(lang, 'الماركة', 'Brand'), tr(lang, 'الموديل', 'Model'), tr(lang, 'المساحة', 'Storage'), tr(lang, 'البطارية', 'Battery'), tr(lang, 'السعر المرجعي', 'Reference price'), tr(lang, 'ملاحظات', 'Notes')]
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error(tr(lang, 'تعذر تجهيز التقرير.', 'Could not prepare the report.'))
  const rtl = lang === 'ar'; ctx.direction = rtl ? 'rtl' : 'ltr'
  let page = 0, y = 0
  const cellX = (index: number) => rtl ? width - margin - cols.slice(0, index).reduce((a, b) => a + b, 0) : margin + cols.slice(0, index).reduce((a, b) => a + b, 0)
  const write = (value: string, x: number, position: number, font: string, color = '#20314b', align: CanvasTextAlign = rtl ? 'right' : 'left') => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(value, x, position) }
  const wrap = (value: string, max: number): string[] => {
    ctx.font = '22px Arial'
    const words = value.split(/\s+/).filter(Boolean), lines: string[] = []; let line = ''
    for (const word of words) {
      if (line && ctx.measureText(`${line} ${word}`).width > max) { lines.push(line); line = '' }
      let part = ''
      for (const character of word) { if (part && ctx.measureText(part + character).width > max) { lines.push(part); part = '' } part += character }
      line = line ? `${line} ${part}` : part
    }
    if (line) lines.push(line)
    return lines.length ? lines : ['—']
  }
  const header = () => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height)
    if (image.naturalWidth) ctx.drawImage(image, rtl ? width - margin - 125 : margin, 45, 125, 80)
    write('TEMO', rtl ? width - margin - 145 : margin + 145, 83, 'bold 30px Arial', '#183861')
    write(tr(lang, 'خدمات الهواتف المحمولة', 'Mobile services'), rtl ? width - margin - 145 : margin + 145, 115, '20px Arial', '#6b7b90')
    write(new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium' }).format(new Date()), rtl ? margin : width - margin, 85, '20px Arial', '#6b7b90', rtl ? 'left' : 'right')
    ctx.fillStyle = '#213e68'; ctx.fillRect(margin, 145, width - margin * 2, 3)
    write(tr(lang, 'تقرير الأسعار المرجعية', 'Reference price report'), rtl ? width - margin : margin, 205, 'bold 36px Arial', '#172e50')
    const details = `${tr(lang, 'العلامة', 'Brand')}: ${brand || tr(lang, 'الكل', 'All')}   |   ${tr(lang, 'الموديل', 'Model')}: ${search || tr(lang, 'الكل', 'All')}   |   ${tr(lang, 'السجلات', 'Records')}: ${rows.length}`
    write(details, rtl ? width - margin : margin, 247, '20px Arial', '#6b7b90')
    y = 280; ctx.fillStyle = '#edf3fa'; ctx.fillRect(margin, y, width - margin * 2, 50)
    labels.forEach((label, i) => write(label, cellX(i) + (rtl ? -10 : 10), y + 32, 'bold 20px Arial', '#344c6b'))
    y += 50
  }
  const finishPage = () => {
    ctx.fillStyle = '#dce5ef'; ctx.fillRect(margin, height - 65, width - margin * 2, 1)
    write(tr(lang, 'الأسعار للرجوع إليها فقط وقد تتغير حسب حالة الجهاز.', 'Prices are indicative and may vary by device condition.'), rtl ? width - margin : margin, height - 35, '17px Arial', '#8593a5')
    write(String(page + 1), rtl ? margin : width - margin, height - 35, '17px Arial', '#8593a5', rtl ? 'left' : 'right')
    if (page > 0) pdf.addPage()
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST'); page++
  }
  header()
  if (!rows.length) { write(tr(lang, 'لا توجد أسعار مطابقة.', 'No matching prices.'), rtl ? width - margin : margin, y + 45, '22px Arial', '#6b7b90'); y += 70 }
  for (const row of rows) {
    const lines = keys.map((key, i) => wrap(formatValue(row[key], key, lang), cols[i] - 20))
    let offset = 0; const lineCount = Math.max(...lines.map(items => items.length))
    while (offset < lineCount) {
      const available = Math.floor((bottom - y - 20) / 30)
      if (available < 1) { finishPage(); header(); continue }
      const count = Math.min(available, lineCount - offset), rowHeight = count * 30 + 20
      ctx.fillStyle = '#f9fbfe'; if (rows.indexOf(row) % 2 === 1) ctx.fillRect(margin, y, width - margin * 2, rowHeight)
      lines.forEach((items, i) => items.slice(offset, offset + count).forEach((item, line) => write(item, cellX(i) + (rtl ? -10 : 10), y + 28 + line * 30, i === 4 ? 'bold 22px Arial' : '22px Arial', i === 4 ? '#174c8d' : '#20314b')))
      y += rowHeight; ctx.fillStyle = '#e5ebf2'; ctx.fillRect(margin, y, width - margin * 2, 1); offset += count
    }
  }
  finishPage()
  return new File([pdf.output('blob')], `TEMO-price-report-${cairoToday()}.pdf`, { type: 'application/pdf' })
}
