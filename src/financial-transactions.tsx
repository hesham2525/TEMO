import { useEffect, useState } from 'react'
import { request } from './api'
import { eventAmount, movementEvents, sourceUrl } from './financial-events'
import { DetailView, Feedback, Modal, fieldLabel, formatValue, tr } from './ui'
import type { Lang, Row } from './ui'

function OriginalTransaction({ row, lang, onClose }: { row: Row; lang: Lang; onClose: () => void }) {
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const url = sourceUrl(row)
  useEffect(() => {
    let active = true
    if (url) request<Row>(url).then(result => { if (active) setData(result) }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : tr(lang, 'تعذر تحميل العملية', 'Could not load the transaction')) })
    return () => { active = false }
  }, [url, revision, lang])
  const transfer = row.transactionType === 'TransferIn' || row.transactionType === 'TransferOut'
  return <Modal title={tr(lang, 'العملية الأصلية', 'Original transaction')} onClose={onClose} wide variant="detail">
    <p className="muted">{tr(lang, 'مرجع العملية', 'Source reference')}: <bdi>{String(row.sourceId || '—')}</bdi></p>
    {error ? <><Feedback message={error}/><button type="button" className="secondary" onClick={() => { setError(''); setRevision(value => value + 1) }}>{tr(lang, 'إعادة المحاولة', 'Try again')}</button></> : !data ? <p role="status">{tr(lang, 'جارٍ تحميل العملية…', 'Loading transaction…')}</p> : <>
      {transfer && <div className="ledger-transfer"><strong>{tr(lang, 'من', 'From')}: {formatValue(data.fromMethod, 'paymentMethod', lang)}</strong><span aria-hidden="true">←</span><strong>{tr(lang, 'إلى', 'To')}: {formatValue(data.toMethod, 'paymentMethod', lang)}</strong><p>{tr(lang, 'حركتا الخروج والدخول مرتبطتان بنفس مرجع التحويل وتتساويان في القيمة.', 'The outgoing and incoming movements share this transfer reference and have equal amounts.')}</p></div>}
      <DetailView data={data} lang={lang}/>
    </>}
  </Modal>
}

export function FinancialTransactions({ rows, lang }: { rows: Row[]; lang: Lang }) {
  const [selected, setSelected] = useState<Row | null>(null)
  return <div className="movement-ledger">
    <p className="muted">{tr(lang, 'حركات الأموال الفعلية خلال الفترة، وليست أرباحًا أو أرصدة. افتح العملية الأصلية لعرض بيانات الطرف وسجل الدفعات. مرجع التحويل يربط حركة الخروج بحركة الدخول.', 'Actual money movements during the period, not profit or balances. Open the original transaction for party details and payment history. A transfer reference links its outgoing and incoming movements.')}</p>
    <div className="ledger-cards">{rows.map((row, index) => {
      const event = movementEvents.find(event => event.type === row.transactionType)
      const value = eventAmount(row)
      const outgoing = value !== null && value < 0
      return <article className="ledger-card" key={String(row.transactionId || index)}>
        <div className="ledger-card-heading"><h3>{fieldLabel(event?.key || String(row.transactionType || 'transactionType'), lang)}</h3><strong className={`numeric ${value === null || value === 0 ? '' : outgoing ? 'movement-outgoing' : 'movement-incoming'}`}><bdi dir="ltr">{value === null ? formatValue(row.amount, 'amount', lang) : `${outgoing ? '−' : value > 0 ? '+' : ''}${new Intl.NumberFormat('en-EG', { maximumFractionDigits: 2 }).format(Math.abs(value))}`} {value !== null && <bdi dir={lang === 'ar' ? 'rtl' : 'ltr'}>{tr(lang, 'ج.م.', 'EGP')}</bdi>}</bdi></strong></div>
        <dl>
          <div><dt>{tr(lang, 'تاريخ الحركة الفعلي', 'Actual movement date')}</dt><dd>{formatValue(row.transactionDateUtc, 'transactionDateUtc', lang)}</dd></div>
          <div><dt>{fieldLabel('paymentMethod', lang)}</dt><dd>{formatValue(row.paymentMethod, 'paymentMethod', lang)}</dd></div>
          <div><dt>{tr(lang, 'الجهاز / الوصف', 'Device / description')}</dt><dd>{String(row.deviceDescription || row.description || '—')}</dd></div>
          <div><dt>{tr(lang, 'مرجع العملية', 'Source reference')}</dt><dd><bdi>{String(row.sourceId || '—')}</bdi></dd></div>
          <div><dt>{tr(lang, 'رقم الحركة', 'Movement ID')}</dt><dd><bdi>{String(row.transactionId || '—')}</bdi></dd></div>
        </dl>
        {sourceUrl(row) ? <button type="button" className="secondary" onClick={() => setSelected(row)}>{tr(lang, 'فتح العملية الأصلية', 'Open original transaction')}</button> : <p className="muted">{tr(lang, 'مرجع العملية الأصلية غير متاح.', 'The original transaction reference is unavailable.')}</p>}
      </article>
    })}</div>
    {selected && <OriginalTransaction key={String(selected.transactionId)} row={selected} lang={lang} onClose={() => setSelected(null)}/>}
  </div>
}
