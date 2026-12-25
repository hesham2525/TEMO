import { MoneyInput } from './money-input'
import { productModels, productStorageOptions, responseRows, responseTotal } from './data'
import { PhotoManager, PhotoPicker, ProductPhoto, PublicMatchCard, readPhotos, sendPhoto } from './photos'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react'
import { ApiError, request } from './api'
import {
  Badge, ConditionChoice, CustomerContact, DetailView, EmptyState, Feedback, Field, Icon,
  Modal, PageHeading, PasswordInput, cairoToday, fieldLabel, formatValue, tr,
} from './ui'
import type { Lang, Role, Row, View } from './ui'
const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'
import { HistoricalCreditTools, RequestEditModal } from './handoff'
import { PickerField } from './PickerField'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { cents, productPayload } from './purchase-payments'
export { PickerField } from './PickerField'

type ModalCallbacks = { onClose: () => void; onSaved: () => void }
type Action = { kind: 'cancel' | 'status' | 'detail' | 'match' | 'edit' | 'delete' | 'reset' | 'installment'; row: Row }
type Payment = { paymentMethod: string; amount: number }

const createEndpoints: Partial<Record<View, string>> = {
  inventory: '/api/products',
  requests: '/api/public/customer-requests',
  sales: '/api/sales',
  commissions: '/api/commissions',
  expenses: '/api/expenses',
  employees: '/api/employees',
  transfers: '/api/payment-transfers',
  money: '/api/money/additions',
}

const value = (data: FormData, key: string) => String(data.get(key) ?? '')
const optionalNumber = (data: FormData, key: string) => value(data, key) ? Number(value(data, key)) : null

function failureMessage(error: unknown, lang: Lang): string {
  const fallback = tr(lang, 'تعذر إتمام العملية. حاول مرة أخرى.', 'Unable to complete the operation. Please try again.')
  if (!(error instanceof Error)) return fallback
  // Preserve the API's validation messages, including errors for individual fields.
  const details = 'details' in error ? error.details : null
  if (details && typeof details === 'object' && 'errors' in details) {
    const errors = details.errors
    if (errors && typeof errors === 'object') {
      const messages = Object.entries(errors).flatMap(([key, messages]) =>
        (Array.isArray(messages) ? messages : [messages])
          .filter((message): message is string => typeof message === 'string')
          .map(message => `${fieldLabel(key, lang)}: ${message}`),
      )
      if (messages.length) return messages.join('\n')
    }
  }
  return error.message || fallback
}

function useSubmission(lang: Lang) {
  const locked = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (operation: () => Promise<void>) => {
    // A ref also guards two submit events before React renders disabled controls.
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    try {
      await operation()
    } catch (cause) {
      setError(failureMessage(cause, lang))
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  return { busy, error, run }
}

function FormSection({ title, description, children }: {
  title: string; description?: string; children: ReactNode
}) {
  return <fieldset className="form-section">
    <legend>{title}</legend>
    {description && <p className="muted section-description">{description}</p>}
    <div className="form-grid">{children}</div>
  </fieldset>
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  name: string; ar: string; en: string; lang: Lang; hint?: string; wide?: boolean; onValueChange?: (value: string) => void
}

function TextField({ ar, en, lang, hint, wide, onValueChange, ...props }: TextFieldProps) {
  return <Field label={`${tr(lang, ar, en)}${props.required ? ' *' : ''}`} hint={hint} wide={wide}>
    {props.type === 'number' && /price|amount|budget|^(min|max)$/i.test(props.name) ? <MoneyInput {...props} value={props.value === undefined ? undefined : String(props.value)} onValueChange={onValueChange}/> : <input {...props} />}
  </Field>
}

function BarcodeScanner({ lang, targetName, onClose }: { lang: Lang; targetName: string; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let controls: { stop: () => void } | undefined
    const run = async () => {
      try {
        const reader = new BrowserMultiFormatReader()
        if (!videoRef.current || !active) return
        controls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }, videoRef.current, result => {
          if (!active || !result) return
          const raw = result.getText().trim().replace(/\D/g, '').slice(0, 15)
          if (!raw) return
          const input = document.querySelector<HTMLInputElement>(`input[name="${targetName}"]`)
          if (input) {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
            setter?.call(input, raw)
            input.dispatchEvent(new Event('input', { bubbles: true }))
            input.dispatchEvent(new Event('change', { bubbles: true }))
            input.focus()
          }
          onClose()
        })
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : tr(lang, 'تعذر تشغيل الكاميرا.', 'Unable to start the camera.')) }
    }
    void run()
    return () => { active = false; controls?.stop(); if (videoRef.current?.srcObject instanceof MediaStream) videoRef.current.srcObject.getTracks().forEach(track => track.stop()) }
  }, [lang, onClose, targetName])
  return <div className="barcode-scanner"><video ref={videoRef} muted playsInline /><p>{error || tr(lang, 'وجّه الكاميرا إلى الباركود.', 'Point the camera at the barcode.')}</p><button type="button" className="secondary" onClick={onClose}>{tr(lang, 'إلغاء', 'Cancel')}</button></div>
}

function ImeiField({ lang, name, label, onEnter, initial = '' }: { lang: Lang; name: 'imei1' | 'imei2'; label: string; onEnter?: () => void; initial?: string }) {
  const [scanning, setScanning] = useState(false)
  return <>
    <div className="imei-field"><TextField lang={lang} ar={`${label} (اختياري)`} en={`${label} (optional)`} name={name} type="text" inputMode="numeric" defaultValue={initial} maxLength={15} pattern="[0-9]{15}" dir="ltr" onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onEnter?.() } }} /><button type="button" className="secondary barcode-scan-button" onClick={() => setScanning(true)}>{tr(lang, 'مسح بالكاميرا', 'Scan with camera')}</button></div>
    {scanning && <Modal title={tr(lang, 'مسح الباركود', 'Scan barcode')} onClose={() => setScanning(false)}><BarcodeScanner lang={lang} targetName={name} onClose={() => setScanning(false)} /></Modal>}
  </>
}

function NotesField({ lang, name = 'notes', initial = '' }: { lang: Lang; name?: string; initial?: string }) {
  return <Field label={tr(lang, 'ملاحظات', 'Notes')} wide>
    <textarea name={name} rows={3} maxLength={2000} defaultValue={initial} />
  </Field>
}

function ProductFields({ lang, includePurchase = true, initial }: { lang: Lang; includePurchase?: boolean; initial?: Row }) {
  const [brand, setBrand] = useState(String(initial?.brand || ''))
  const [model, setModel] = useState(String(initial?.model || ''))
  const [storage, setStorage] = useState(String(initial?.storageGB ?? ''))
  const [operationId] = useState(() => crypto.randomUUID())
  const [purchaseCost, setPurchaseCost] = useState(String(initial?.purchasePrice ?? ''))
  const [entryType, setEntryType] = useState(String(initial?.entryType || 'NewPurchase'))
  const [paymentMode, setPaymentMode] = useState('Partial')
  const [splitFull, setSplitFull] = useState(false)
  const [paymentRows, setPaymentRows] = useState(1)
  const [payOne, setPayOne] = useState('')
  const [payTwo, setPayTwo] = useState('')
  const [payThree, setPayThree] = useState('')
  const [payFour, setPayFour] = useState('')
  const editing = Boolean(initial)
  // Switching the entry type or the payment decision unmounts its inputs; the amounts and
  // allocations are cleared too, so stale payment state never reaches the payload.
  const resetRows = () => { setSplitFull(false); setPaymentRows(1); setPayOne(''); setPayTwo(''); setPayThree(''); setPayFour('') }
  const switchEntryType = (next: string) => { setEntryType(next); setPaymentMode('Partial'); resetRows() }
  const switchPaymentMode = (next: string) => { setPaymentMode(next); resetRows() }
  const costCents = cents(purchaseCost)
  const paidCents = !includePurchase || editing || entryType === 'ExistingStock' || paymentMode === 'Credit' ? 0n
    : paymentMode === 'Full' ? costCents || 0n
      : (cents(payOne) || 0n) + (cents(payTwo) || 0n) + (cents(payThree) || 0n) + (cents(payFour) || 0n)
  const outstandingCents = costCents && costCents > paidCents ? costCents - paidCents : 0n
  const sellerRequired = includePurchase && !editing && entryType === 'NewPurchase' && (paymentMode === 'Partial' || paymentMode === 'Credit')
  const acquisitionSummary = (initial?.acquisition || {}) as Row
  const models = productModels[brand] || []
  const methodOptions = <><option value="Cash">{tr(lang, 'نقدي', 'Cash')}</option><option value="InstaPay">InstaPay</option><option value="POS">{tr(lang, 'فيزا / جهاز POS', 'Visa / POS terminal')}</option><option value="ElectronicWallet">{tr(lang, 'محفظة إلكترونية', 'Electronic wallet')}</option></>
  const extraRows = <>
    {paymentRows > 1 && <><TextField lang={lang} ar="قيمة الدفعة الثانية (اختياري)" en="Second payment amount (optional)" name="initialPaymentAmount2" type="number" min="0" step="0.01" onValueChange={setPayTwo} /><label className="field"><span className="field-label">{tr(lang, 'طريقة الدفعة الثانية', 'Second payment method')}</span><select name="initialPaymentMethod2" defaultValue="Cash">{methodOptions}</select></label><button type="button" className="remove-payment-row" onClick={() => setPaymentRows(1)}>− {tr(lang, 'حذف الدفعة الثانية', 'Remove the second payment')}</button></>}
    {paymentRows > 2 && <><TextField lang={lang} ar="قيمة الدفعة الثالثة (اختياري)" en="Third payment amount (optional)" name="initialPaymentAmount3" type="number" min="0" step="0.01" onValueChange={setPayThree} /><label className="field"><span className="field-label">{tr(lang, 'طريقة الدفعة الثالثة', 'Third payment method')}</span><select name="initialPaymentMethod3" defaultValue="Cash">{methodOptions}</select></label><button type="button" className="remove-payment-row" onClick={() => setPaymentRows(2)}>− {tr(lang, 'حذف الدفعة الثالثة', 'Remove the third payment')}</button></>}
    {paymentRows > 3 && <><TextField lang={lang} ar="قيمة الدفعة الرابعة (اختياري)" en="Fourth payment amount (optional)" name="initialPaymentAmount4" type="number" min="0" step="0.01" onValueChange={setPayFour} /><label className="field"><span className="field-label">{tr(lang, 'طريقة الدفعة الرابعة', 'Fourth payment method')}</span><select name="initialPaymentMethod4" defaultValue="Cash">{methodOptions}</select></label><button type="button" className="remove-payment-row" onClick={() => setPaymentRows(3)}>− {tr(lang, 'حذف الدفعة الرابعة', 'Remove the fourth payment')}</button></>}
    {paymentRows < 4 && <button type="button" className="add-payment-row" onClick={() => setPaymentRows(rows => Math.min(4, rows + 1))}>＋ {tr(lang, 'إضافة طريقة دفع أخرى', 'Add another payment method')}</button>}
  </>
  return <>
    <FormSection title={tr(lang, 'بيانات الهاتف', 'Phone details')} description={tr(lang,
      'كل سجل يمثل هاتفاً واحداً فعلياً.', 'Each record represents one physical phone.')}>
      <PickerField lang={lang} ar="العلامة التجارية" en="Brand" name="brand" value={brand} required placeholder={tr(lang, 'اختر العلامة التجارية', 'Choose a brand')} options={[{ value: 'Apple', label: 'iPhone' }, { value: 'Samsung', label: 'Samsung' }]} onChange={value => { setBrand(value); setModel('') }} />
      <PickerField lang={lang} ar="الموديل" en="Model" name="model" value={model} required placeholder={brand ? tr(lang, 'اختر الموديل', 'Choose a model') : tr(lang, 'اختر العلامة التجارية أولاً', 'Choose a brand first')} options={models.map(model => ({ value: model, label: model }))} onChange={setModel} />
      <PickerField lang={lang} ar="مساحة التخزين (جيجابايت)" en="Storage (GB)" name="storageGB" value={storage} required placeholder={tr(lang, 'اختر المساحة', 'Choose storage')} options={productStorageOptions} onChange={setStorage} />
      <TextField lang={lang} ar="صحة البطارية (%)" en="Battery health (%)" name="batteryHealth" type="number" min={0} max={100} step={1} defaultValue={initial?.batteryHealth == null ? '' : String(initial.batteryHealth)} />
      <div className="field-wide"><ConditionChoice lang={lang} initial={String(initial?.condition || '')} /></div>
      <TextField lang={lang} ar="اللون" en="Color" name="color" maxLength={50} defaultValue={String(initial?.color || '')} wide />
    </FormSection>
    {includePurchase && <FormSection title={tr(lang, 'التعريف', 'Identification')}>
      <ImeiField lang={lang} name="imei1" label="IMEI 1" initial={String(initial?.imei1 || '')} onEnter={() => document.querySelector<HTMLInputElement>('input[name="imei2"]')?.focus()} />
      <ImeiField lang={lang} name="imei2" label="IMEI 2" initial={String(initial?.imei2 || '')} />
      <p className="field-wide form-helper-text">{tr(lang, 'كود المنتج يتم توليده تلقائيًا بعد الحفظ.', 'The product code is generated automatically after saving.')}</p>
    </FormSection>}
    <FormSection title={tr(lang, 'بيانات الشراء', 'Purchase details')}>
      {includePurchase && <>
      <input type="hidden" name="operationId" value={operationId} />
      {!editing ? <label className="field"><span className="field-label">{tr(lang, 'مصدر الهاتف *', 'Phone source *')}</span><select name="entryType" value={entryType} onChange={event => switchEntryType(event.target.value)}><option value="NewPurchase">{tr(lang, 'مورد / شراء جديد', 'Supplier / new purchase')}</option><option value="ExistingStock">{tr(lang, 'مخزون سابق', 'Previous stock')}</option></select></label>
        : <div className="payment-summary field-wide" aria-live="polite" aria-atomic="true"><span>{tr(lang, 'سجل الشراء المسجَّل', 'Recorded purchase')}</span><strong>{initial?.entryType ? fieldLabel(String(initial.entryType), lang) : tr(lang, 'سجل قديم (قبل تسجيل مصدر الهاتف)', 'Legacy record (before entry types)')} · {tr(lang, 'التكلفة', 'Cost')}: {formatValue(initial?.purchasePrice, 'purchasePrice', lang)} · {tr(lang, 'المدفوع', 'Paid')}: {formatValue(initial?.paidAmount ?? acquisitionSummary.paidAmount, 'paidAmount', lang)} · {tr(lang, 'المتبقي للمورد', 'Supplier balance')}: {formatValue(initial?.outstandingAmount ?? acquisitionSummary.outstandingAmount, 'outstandingAmount', lang)}</strong><span className="muted">{tr(lang, 'تعديل بيانات الجهاز لا يسجّل دفعات ولا يعدّلها. لتسجيل قسط لاحق للمورد، استخدم صفحة آجل العملاء والموردين.', 'Editing device details does not record or change payments. For a later supplier installment, use the customer & supplier credit page.')}</span></div>}
      <TextField lang={lang} ar="سعر الشراء / التكلفة" en="Purchase cost" name="purchasePrice" type="number" min="0" step="0.01" defaultValue={initial?.purchasePrice == null ? '' : String(initial.purchasePrice)} required onValueChange={setPurchaseCost} />
      <TextField lang={lang} ar="سعر البيع المعروض" en="Catalog selling price" name="sellingPrice" type="number" min="0.01" step="0.01" defaultValue={initial?.sellingPrice == null ? '' : String(initial.sellingPrice)} required />
      <label className="field"><span className="field-label">{tr(lang, 'حالة الضريبة *', 'Tax status *')}</span><select name="isTaxExempt" defaultValue={initial?.isTaxExempt === false ? 'false' : 'true'}><option value="true">{tr(lang, 'معفي ضريبة', 'Tax exempt')}</option><option value="false">{tr(lang, 'غير معفي', 'Taxable')}</option></select></label>
      {!editing && entryType === 'ExistingStock' && <p className="muted field-wide form-helper-text">{tr(lang, 'مخزون سابق: يُحفظ سعر الشراء كتكلفة مخزون فقط — بدون أي دفعات أو مديونية للمورد أو حركة نقدية، ولا يمكن تسجيل دفعات لهذا الجهاز لاحقًا.', 'Previous stock: the purchase price is saved as inventory cost only — no payments, supplier debt, or cash movement; payments cannot be registered for this device later.')}</p>}
      {!editing && entryType === 'NewPurchase' && <div className="purchase-payment-block field-wide"><div className="purchase-payment-heading"><strong>{tr(lang, 'تفاصيل الدفع', 'Payment details')}</strong><span>{tr(lang, 'حدد قرار الدفع ثم أضف الدفعات الفعلية فقط.', 'Choose the payment decision, then add only the actual payments.')}</span></div><input type="hidden" name="initialPaymentSplit" value={splitFull ? '1' : '0'} /><label className="field payment-decision"><span className="field-label">{tr(lang, 'قرار الدفع', 'Payment decision')} *</span><select name="initialPaymentMode" value={paymentMode} onChange={event => switchPaymentMode(event.target.value)}><option value="Full">{tr(lang, 'دفع كامل', 'Full payment')}</option><option value="Partial">{tr(lang, 'دفع جزئي', 'Partial payment')}</option><option value="Credit">{tr(lang, 'بالكامل بالآجل', 'Fully on credit')}</option></select></label>
      {paymentMode === 'Credit' && <p className="muted field-wide">{tr(lang, 'لن تُسجَّل أي دفعة الآن؛ ستظهر قيمة الشراء كاملة كمستحق للمورد في صفحة آجل العملاء والموردين.', 'No payment is recorded now; the full purchase cost becomes supplier credit on the customer & supplier credit page.')}</p>}
      {paymentMode === 'Full' && !splitFull && <>
        <label className="field"><span className="field-label">{tr(lang, 'طريقة الدفع', 'Payment method')}</span><select name="initialPaymentMethod" defaultValue="Cash">{methodOptions}</select></label>
        <div className="payment-summary field-wide" aria-live="polite" aria-atomic="true"><span>{tr(lang, 'المدفوع الآن', 'Paid now')}</span><strong>{formatValue(Number(costCents || 0n) / 100, 'amount', lang)}</strong><span className="muted">{tr(lang, 'دفع كامل: يُسجَّل سعر الشراء بالكامل تلقائيًا دون كتابة المبلغ.', 'Full payment: the whole purchase cost is recorded automatically, without typing an amount.')}</span></div>
        <button type="button" className="add-payment-row" onClick={() => { setSplitFull(true); setPaymentRows(2) }}>{tr(lang, '＋ توزيع الدفع على أكثر من حساب', '＋ Split the payment across accounts')}</button>
      </>}
      {(paymentMode === 'Partial' || (paymentMode === 'Full' && splitFull)) && <>
        <TextField lang={lang} ar={paymentMode === 'Full' ? 'قيمة الدفعة الأولى' : 'المدفوع الآن'} en="First payment amount" name="initialPaymentAmount" type="number" min="0.01" step="0.01" required onValueChange={setPayOne} hint={paymentMode === 'Full' ? tr(lang, 'وزّع قيمة الشراء بالكامل على الحسابات؛ يجب أن يساوي المجموع سعر الشراء.', 'Allocate the full purchase cost; the allocations must add up to the cost.') : undefined} />
        <label className="field"><span className="field-label">{tr(lang, 'طريقة الدفعة الأولى', 'First payment method')}</span><select name="initialPaymentMethod" defaultValue="Cash">{methodOptions}</select></label>
        {extraRows}
        {paymentMode === 'Full' ? <button type="button" className="remove-payment-row" onClick={resetRows}>{tr(lang, '− دفع كامل عبر حساب واحد', '− Pay in full through one account')}</button>
          : <p className="muted field-wide">{tr(lang, 'يجب أن يزيد المجموع عن صفر ويقل عن سعر الشراء؛ الفرق يبقى مستحقًا للمورد.', 'The total must be above zero and below the purchase cost; the remainder stays owed to the supplier.')}</p>}
      </>}</div>}
      {!editing && <div className="payment-summary field-wide" aria-live="polite" aria-atomic="true"><span>{tr(lang, 'ملخص الشراء', 'Purchase preview')}</span><strong>{tr(lang, 'التكلفة', 'Cost')}: {formatValue(Number(costCents || 0n) / 100, 'amount', lang)} · {tr(lang, 'المدفوع الآن', 'Paid now')}: {formatValue(Number(paidCents) / 100, 'amount', lang)}{entryType === 'ExistingStock' ? ` · ${tr(lang, 'مخزون سابق: بدون حركة مالية', 'Previous stock: no financial movement')}` : ''} · {tr(lang, 'المتبقي للمورد', 'Supplier balance')}: {formatValue(Number(outstandingCents) / 100, 'amount', lang)}</strong></div>}
      </>}
      <NotesField lang={lang} initial={String(initial?.notes || '')} />
    </FormSection>
    <details className="seller-details" open={!!initial}>
      <summary><span>{tr(lang, 'بيانات البائع', 'Seller details')}</span><Icon name="chevron" size={17}/></summary>
      <div className="seller-details-grid">
        <TextField lang={lang} ar="اسم البائع" en="Seller name" name="sellerName" defaultValue={String(initial?.sellerName || '')} maxLength={150} required={sellerRequired} hint={sellerRequired ? tr(lang, 'مطلوب لأن جزءًا من المبلغ سيبقى مستحقًا للمورد.', 'Required because part of the amount will remain owed to the supplier.') : undefined} />
        <TextField lang={lang} ar="رقم هاتف البائع" en="Seller phone" name="sellerPhone" defaultValue={String(initial?.sellerPhone || '')} type="tel" dir="ltr" maxLength={40} required={sellerRequired} />
        <TextField lang={lang} ar="الرقم القومي للبائع" en="Seller national ID" name="sellerNationalId" defaultValue={String(initial?.sellerNationalId || '')} dir="ltr" maxLength={50} wide />
      </div>
    </details>
  </>
}

function RequestFields({ lang, publicForm = false, onTypeChange }: { lang: Lang; publicForm?: boolean; onTypeChange?: (type: string) => void }) {
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [requestType, setRequestType] = useState('Buy')
  const selling = requestType === 'Sell'
  return <>
    <FormSection title={tr(lang, 'بيانات التواصل', 'Contact information')}>
      <label className="field"><span className="field-label">{tr(lang, 'نوع الطلب *', 'Request type *')}</span><select name="requestType" value={requestType} onChange={event => { const type = event.target.value; setRequestType(type); onTypeChange?.(type) }}><option value="Buy">{tr(lang, 'شراء هاتف', 'Buy a phone')}</option><option value="Sell">{tr(lang, 'بيع هاتف', 'Sell a phone')}</option></select></label>
      <TextField lang={lang} ar={selling ? 'اسم البائع' : 'اسم العميل'} en={selling ? 'Seller name' : 'Customer name'} name={publicForm ? 'name' : 'customerName'} autoComplete="name" maxLength={150} required />
      <TextField lang={lang} ar="رقم الهاتف" en="Phone number" name={publicForm ? 'phone' : 'customerPhone'} type="tel" dir="ltr" autoComplete="tel" maxLength={40} required />
    </FormSection>
    <FormSection title={selling ? tr(lang, 'بيانات الهاتف المراد بيعه', 'Phone details to sell') : tr(lang, 'مواصفات الهاتف المطلوب', 'Phone preferences')}>
      {publicForm ? <>
        <PickerField lang={lang} ar="العلامة التجارية" en="Brand" name="brand" value={brand} required={false} placeholder={tr(lang, 'اختر العلامة التجارية', 'Choose a brand')} options={[{ value: 'Apple', label: 'iPhone' }, { value: 'Samsung', label: 'Samsung' }]} onChange={value => { setBrand(value); setModel('') }} />
        <PickerField lang={lang} ar={selling ? 'الموديل' : 'الموديلات المقبولة'} en={selling ? 'Model' : 'Acceptable models'} name="models" value={model} required={false} placeholder={brand ? tr(lang, 'اختر الموديل', 'Choose a model') : tr(lang, 'اختر العلامة التجارية أولاً', 'Choose a brand first')} options={(productModels[brand] || []).map(model => ({ value: model, label: model }))} onChange={setModel} />
      </> : <>
      <TextField lang={lang} ar="العلامة التجارية" en="Brand" name="brand" maxLength={100} />
      <TextField lang={lang} ar="الموديلات المقبولة" en="Acceptable models" name="models" hint={tr(lang,
        'افصل الموديلات بفاصلة، مثل: iPhone 16, iPhone 17',
        'Separate model names with commas, e.g. iPhone 16, iPhone 17.')} />
      </>}
      {publicForm && <div className="field-wide"><ConditionChoice any lang={lang} /></div>}
      <label className="field"><span className="field-label">{tr(lang, 'حالة الضريبة على البيع', 'Sale tax status')}</span><select name="isTaxExempt" defaultValue="true"><option value="true">{tr(lang, 'معفي من الضريبة', 'Tax exempt')}</option><option value="false">{tr(lang, 'خاضع للضريبة', 'Taxable')}</option></select></label>
      <TextField lang={lang} ar={selling ? 'السعر المطلوب للهاتف' : 'أقصى ميزانية'} en={selling ? 'Asking price' : 'Maximum budget'} name={publicForm ? 'max' : 'maximumBudget'} type="number" min="0.01" step="0.01" />
      <TextField lang={lang} ar={selling ? 'لون الهاتف' : 'اللون المفضل'} en={selling ? 'Phone color' : 'Preferred color'} name="color" maxLength={50} />
      {!publicForm && <NotesField lang={lang} />}
    </FormSection>
  </>
}

function requestPayload(data: FormData, publicForm = false): Row {
  // Keep the original optional payload fields, including those without visible inputs.
  return {
    customerName: value(data, publicForm ? 'name' : 'customerName'),
    customerPhone: value(data, publicForm ? 'phone' : 'customerPhone'),
    requestType: value(data, 'requestType') || 'Buy',
    isTaxExempt: value(data, 'requestType') === 'Sell' ? value(data, 'isTaxExempt') === 'true' : null,
    brand: publicForm ? value(data, 'brand') || null : value(data, 'brand'),
    models: value(data, 'models').split(',').map(model => model.trim()).filter(Boolean),
    preferredCondition: value(data, 'condition') || null,
    preferredStorageGB: optionalNumber(data, publicForm ? 'storage' : 'storageGB'),
    minimumBatteryHealth: optionalNumber(data, publicForm ? 'battery' : 'batteryHealth'),
    minimumBudget: optionalNumber(data, publicForm ? 'min' : 'minimumBudget'),
    maximumBudget: optionalNumber(data, publicForm ? 'max' : 'maximumBudget'),
    preferredColor: value(data, 'color') || null,
    notes: value(data, 'notes') || null,
  }
}

function PaymentSelect({ lang, name = 'paymentMethod', second = false }: {
  lang: Lang; name?: string; second?: boolean
}) {
  return <Field label={second ? tr(lang, 'طريقة الدفعة الثانية', 'Second payment method') : tr(lang, 'طريقة الدفع', 'Payment method')}>
    <select name={name} defaultValue="Cash">
      <option value="Cash">{tr(lang, 'نقداً', 'Cash')}</option>
      <option value="ElectronicWallet">{tr(lang, 'محفظة إلكترونية', 'Electronic wallet')}</option>
      <option value="InstaPay">{tr(lang, 'إنستاباي', 'InstaPay')}</option>
      <option value="POS">{tr(lang, 'فيزا / جهاز POS', 'Visa / POS terminal')}</option>
    </select>
  </Field>
}

// Compare exact decimal cents; do not round or allow under/overpayment. See purchase-payments.ts.

function paymentsPayload(data: FormData, totalKey: string, lang: Lang, allowPartial = false): Payment[] {
  const expected = cents(value(data, totalKey))
  const amounts = [1, 2, 3, 4].map(index => value(data, index === 1 ? 'paymentAmount' : `paymentAmount${index}`))
  const parsed = amounts.map(text => text ? cents(text) : 0n)
  const first = amounts[0] ? parsed[0] : allowPartial ? 0n : null
  if (expected === null || expected <= 0n || first === null || (allowPartial ? first < 0n : first <= 0n) || parsed.some(item => item === null || item < 0n)) {
    throw new Error(tr(lang, 'أدخل مبالغ صحيحة بحد أقصى منزلتين عشريتين؛ يجب أن تكون الدفعة الأولى موجبة.',
      'Enter valid amounts with at most two decimal places; the first payment must be positive.'))
  }
  const total = parsed.reduce<bigint>((sum, item) => sum + (item ?? 0n), 0n)
  if (allowPartial ? total > expected : total !== expected) {
    throw new Error(tr(lang, 'يجب أن يساوي مجموع الدفعات قيمة العملية بالكامل.',
      'Payment total must equal the full transaction amount.'))
  }
  return [1, 2, 3, 4].map(index => ({ paymentMethod: value(data, index === 1 ? 'paymentMethod' : `paymentMethod${index}`), amount: Number(amounts[index - 1]) })).filter(payment => payment.amount > 0)
}

function SplitPayments({ lang, partial = false }: { lang: Lang; partial?: boolean }) {
  const [paymentRows, setPaymentRows] = useState(1)
  return <FormSection title={tr(lang, 'توزيع الدفعات', 'Payment allocation')} description={tr(lang,
    partial ? 'يمكن تسجيل بيع كامل أو آجل؛ الدفعات الجزئية اختيارية.' : 'يجب استلام القيمة بالكامل. يمكن استخدام نفس طريقة الدفع مرتين، والدفعة الثانية اختيارية.',
    partial ? 'A sale may be fully paid or on credit; payments are optional.' : 'The full amount must be received. Methods may repeat; the second payment is optional.')}>
    <PaymentSelect lang={lang} />
    <TextField lang={lang} ar="قيمة الدفعة الأولى" en="First payment amount" name="paymentAmount" type="number" min={partial ? 0 : '0.01'} step="0.01" required={!partial} />
    {paymentRows > 1 && <><PaymentSelect lang={lang} name="paymentMethod2" second /><TextField lang={lang} ar="قيمة الدفعة الثانية (اختياري)" en="Second payment amount (optional)" name="paymentAmount2" type="number" min={0} step="0.01" /><button type="button" className="remove-payment-row" onClick={() => setPaymentRows(1)}>− حذف الدفعة الثانية</button></>}
    {paymentRows > 2 && <><PaymentSelect lang={lang} name="paymentMethod3" second /><TextField lang={lang} ar="قيمة الدفعة الثالثة (اختياري)" en="Third payment amount (optional)" name="paymentAmount3" type="number" min={0} step="0.01" /><button type="button" className="remove-payment-row" onClick={() => setPaymentRows(2)}>− حذف الدفعة الثالثة</button></>}
    {paymentRows > 3 && <><PaymentSelect lang={lang} name="paymentMethod4" second /><TextField lang={lang} ar="قيمة الدفعة الرابعة (اختياري)" en="Fourth payment amount (optional)" name="paymentAmount4" type="number" min={0} step="0.01" /><button type="button" className="remove-payment-row" onClick={() => setPaymentRows(3)}>− حذف الدفعة الرابعة</button></>}
    {paymentRows < 4 && <button type="button" className="add-payment-row" onClick={() => setPaymentRows(rows => Math.min(4, rows + 1))}>＋ إضافة طريقة دفع أخرى</button>}
  </FormSection>
}

function PaymentReview({ data, totalKey, lang, partial = false }: { data: FormData | null; totalKey: string; lang: Lang; partial?: boolean }) {
  const expected = data ? cents(value(data, totalKey)) : null
  const first = data ? cents(value(data, 'paymentAmount')) : null
  const total = data && first !== null ? [1, 2, 3, 4].reduce((sum, index) => sum + (cents(value(data, index === 1 ? 'paymentAmount' : `paymentAmount${index}`) || '0') || 0n), 0n) : null
  return <div className="payment-summary" aria-live="polite" aria-atomic="true">
    <span>{tr(lang, 'إجمالي الدفعات', 'Payment total')}</span>
    <strong>{total === null ? '—' : formatValue(Number(total) / 100, 'amount', lang)}</strong>
      {expected !== null && total !== null && <span className="muted">
      {partial ? total <= expected ? tr(lang, 'يمكن استكمال الباقي كرصيد آجل.', 'The remaining balance can stay on credit.') : tr(lang, 'الدفعات تتجاوز قيمة العملية.', 'Payments exceed the transaction amount.') : expected > 0n && total === expected
        ? tr(lang, 'الدفعات تطابق قيمة العملية.', 'Payments match the transaction amount.')
        : tr(lang, 'يجب أن تطابق الدفعات قيمة العملية بالكامل.', 'Payments must match the full transaction amount.')}
    </span>}
  </div>
}

function SaleProductPicker({ lang, onSelect, onClose }: { lang: Lang; onSelect: (product: Row) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<unknown>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ Status: 'Available', PageNumber: String(page), PageSize: '10' })
      if (search.trim()) params.set('Model', search.trim())
      request(`/api/products?${params}`).then(result => { if (active) { setData(result); setError('') } }).catch(err => { if (active) { setError(failureMessage(err, lang)); setData(null) } })
    }, search ? 300 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [search, page, lang, retry])
  const rows = responseRows(data)
  const total = responseTotal(data)
  const hasNext = total !== null ? page * 10 < total : rows.length === 10
  return <Modal variant="detail" title={tr(lang, 'اختر الجهاز للبيع', 'Choose a device to sell')} wide onClose={onClose}>
    <div className="sale-picker"><p>{tr(lang, 'اختر جهازًا متاحًا من المخزون للمتابعة.', 'Select an available device from inventory to continue.')}</p><label className="sale-picker-search"><Icon name="search" size={17}/><input value={search} onChange={event => { setData(null); setError(''); setSearch(event.target.value); setPage(1) }} aria-label={tr(lang, 'البحث بالموديل', 'Search by model')} placeholder={tr(lang, 'ابحث بالموديل…', 'Search by model…')}/></label>
      {error ? <div className="sale-picker-state"><Feedback tone="error" message={error}/><button type="button" className="secondary" onClick={() => { setError(''); setRetry(n => n + 1) }}>{tr(lang, 'إعادة المحاولة', 'Try again')}</button></div> : !data ? <div className="sale-picker-state" role="status">{tr(lang, 'جارٍ تحميل الأجهزة…', 'Loading devices…')}</div> : !rows.length ? <div className="sale-picker-state">{tr(lang, 'لا توجد أجهزة متاحة مطابقة.', 'No available devices found.')}</div> : <div className="sale-picker-table-wrap"><table className="sale-picker-table"><thead><tr><th>{tr(lang, 'الجهاز', 'Device')}</th><th>{tr(lang, 'الحالة', 'Condition')}</th><th>{tr(lang, 'المساحة', 'Storage')}</th><th>{tr(lang, 'السعر المعروض', 'Catalog price')}</th><th></th></tr></thead><tbody>{rows.map((product, index) => <tr key={String(product.id || index)}><td data-label={tr(lang, 'الجهاز', 'Device')}><strong>{[product.brand, product.model].filter(Boolean).join(' ') || '—'}</strong><small>{formatValue(product.color, 'color', lang)}</small></td><td data-label={tr(lang, 'الحالة', 'Condition')}>{formatValue(product.condition, 'condition', lang)}</td><td data-label={tr(lang, 'المساحة', 'Storage')}>{formatValue(product.storageGB, 'storageGB', lang)}</td><td data-label={tr(lang, 'السعر المعروض', 'Catalog price')}>{formatValue(product.sellingPrice, 'sellingPrice', lang)}</td><td><button type="button" className="secondary" disabled={!product.id || product.status !== 'Available'} onClick={() => onSelect(product)}>{tr(lang, 'اختيار', 'Select')}</button></td></tr>)}</tbody></table></div>}
      {Boolean(data) && (page > 1 || hasNext) && <nav className="request-pagination" aria-label={tr(lang, 'صفحات الأجهزة', 'Device pages')}><button type="button" disabled={page === 1} onClick={() => { setData(null); setPage(n => n - 1) }}>{tr(lang, 'السابق', 'Previous')}</button><span>{tr(lang, 'صفحة', 'Page')} {page}</span><button type="button" disabled={!hasNext} onClick={() => { setData(null); setPage(n => n + 1) }}>{tr(lang, 'التالي', 'Next')}</button></nav>}
    </div>
  </Modal>
}

export function CreateModal({ path, title, lang, onClose, onSaved, initialProductId = '' }: {
  path: View; title: string; lang: Lang; initialProductId?: string
} & ModalCallbacks) {
  const { busy, error, run } = useSubmission(lang)
  const [paymentData, setPaymentData] = useState<FormData | null>(null)
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [createdProduct, setCreatedProduct] = useState<{ id: string; message: string } | null>(null)
  const [photosSaved, setPhotosSaved] = useState(false)
  const [moneyOperationId] = useState(() => crypto.randomUUID())
  const [moneyPaymentRows, setMoneyPaymentRows] = useState(1)
  const [saleProduct, setSaleProduct] = useState<Row | null>(() => initialProductId ? { id: initialProductId } : null)
  const [selectingProduct, setSelectingProduct] = useState(path === 'sales' && !initialProductId)
  useEffect(() => {
    if (path !== 'sales' || !initialProductId) return
    let active = true
    request<Row>(`/api/products/${encodeURIComponent(initialProductId)}`).then(product => { if (active) setSaleProduct(product) }).catch(() => undefined)
    return () => { active = false }
  }, [path, initialProductId])
  const endpoint = createEndpoints[path]
  const split = path === 'sales' || path === 'commissions'

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    void run(async () => {
      if (!endpoint) throw new Error(tr(lang, 'هذا القسم لا يدعم إضافة سجلات.', 'This section does not support creating records.'))
      let body: Row
      if (path === 'inventory') body = productPayload(data, true, lang)
      else if (path === 'requests') body = requestPayload(data)
      else if (path === 'sales') {
        if (!saleProduct?.id) throw new Error(tr(lang, 'اختر جهازًا متاحًا للبيع أولاً.', 'Select an available device first.'))
        const salePrice = cents(value(data, 'actualSalePrice'))
        const paidTotal = (cents(value(data, 'paymentAmount')) || 0n) + (cents(value(data, 'paymentAmount2')) || 0n)
        if (salePrice !== null && salePrice > paidTotal && (!value(data, 'personName').trim() || !value(data, 'phone').trim())) {
          throw new Error(tr(lang, 'اسم العميل ورقم هاتفه مطلوبان عند وجود مبلغ آجل.', 'Buyer name and phone are required when a sale balance remains.'))
        }
        // Fix: actual price and payment allocations previously shared name="amount".
        body = {
          productId: value(data, 'productId'), actualSalePrice: Number(value(data, 'actualSalePrice')),
          buyerName: value(data, 'personName'), buyerPhone: value(data, 'phone'), buyerNationalId: value(data, 'nationalId'),
          payments: paymentsPayload(data, 'actualSalePrice', lang, true),
        }
      } else if (path === 'commissions') {
        body = {
          deviceDescription: value(data, 'description'), amount: Number(value(data, 'amount')),
          personName: value(data, 'personName'), personPhone: value(data, 'phone'), notes: value(data, 'notes'),
          payments: paymentsPayload(data, 'amount', lang),
        }
      } else if (path === 'expenses') {
        body = {
          amount: Number(value(data, 'amount')), description: value(data, 'description'),
          paymentMethod: value(data, 'paymentMethod'), expenseDate: value(data, 'date'), notes: value(data, 'notes'),
        }
      } else if (path === 'transfers') {
        if (value(data, 'fromMethod') === value(data, 'toMethod')) throw new Error(tr(lang, 'يجب أن تختلف وسيلة المصدر عن الوجهة.', 'Source and destination methods must differ.'))
        body = { fromMethod: value(data, 'fromMethod'), toMethod: value(data, 'toMethod'), amount: Number(value(data, 'amount')), notes: value(data, 'notes') }
      } else if (path === 'money') {
        body = { operationId: moneyOperationId, source: value(data, 'source'), reason: value(data, 'reason'), notes: value(data, 'notes'), payments: [1, 2, 3, 4].map(index => ({ paymentMethod: value(data, index === 1 ? 'paymentMethod' : `paymentMethod${index}`), amount: Number(value(data, index === 1 ? 'amount' : `amount${index}`)) })).filter(payment => payment.amount > 0) }
      } else body = { userName: value(data, 'username'), password: value(data, 'password') }
      let created: Row
      try {
        created = await request<Row>(endpoint, { method: 'POST', body: JSON.stringify(body) })
      } catch (cause) {
        if (path === 'sales' && cause instanceof ApiError && (cause.status === 0 || cause.status === 408)) {
          const productId = value(data, 'productId')
          if (productId) { try { await request(`/api/products/${encodeURIComponent(productId)}`); await request(`/api/sales?productId=${encodeURIComponent(productId)}&PageNumber=1&PageSize=10`); throw new Error(tr(lang, 'تحقق من سجل البيع والجهاز قبل إعادة المحاولة.', 'Reconcile the sale and product history before retrying.'), { cause }) } catch (reconciled) { if (reconciled instanceof Error && reconciled.message !== cause.message) throw reconciled } }
        }
        if (path === 'inventory' && cause instanceof ApiError && (cause.status === 0 || cause.status === 408)) {
          const operationId = value(data, 'operationId')
          if (operationId) { let reconciled = false; try { await request(`/api/products/${encodeURIComponent(operationId)}`); reconciled = true } catch { /* the original timeout remains authoritative */ } if (reconciled) throw new Error(tr(lang, 'تم حفظ الجهاز؛ حدّث المخزون لمراجعة النتيجة قبل إعادة المحاولة.', 'The device may have been saved; refresh inventory before retrying.'), { cause }) }
        }
        throw cause
      }
      if (path === 'inventory' && photoFiles.length) {
        const productId = String(created?.id || created?.productId || '')
        if (!productId) { setCreatedProduct({ id: '', message: tr(lang, 'تم حفظ الجهاز، لكن لم يُرجع الخادم رقمه. افتح الجهاز من المخزون لإضافة الصور.', 'The device was saved, but the server did not return its ID. Add photos from inventory.') }); return }
        try {
          for (const file of photoFiles) { await sendPhoto(productId, file); await readPhotos(productId) }
          setPhotosSaved(true); return
        } catch {
          setCreatedProduct({ id: productId, message: tr(lang, 'تم حفظ الجهاز، لكن تعذر تأكيد رفع الصور. راجع الصور من الخادم قبل المحاولة مجددًا.', 'The device was saved, but photo upload could not be confirmed. Review server photos before trying again.') }); return
        }
      }
      onSaved()
    })
  }

  if (photosSaved) return <Modal title={tr(lang, 'تم الحفظ بنجاح', 'Saved successfully')} onClose={onSaved}><Feedback tone="success" message={tr(lang, 'تم حفظ الجهاز ورفع الصور بنجاح.', 'The device and photos were saved successfully.')}/><div className="modal-footer"><button className="primary" onClick={onSaved}>{tr(lang, 'تم', 'Done')}</button></div></Modal>
  if (createdProduct) return createdProduct.id ? <PhotoManager id={createdProduct.id} lang={lang} onClose={onSaved} initialMessage={createdProduct.message}/> : <Modal title={tr(lang, 'تم حفظ الجهاز', 'Device saved')} onClose={onSaved}><Feedback tone="error" message={createdProduct.message}/><button className="secondary" onClick={onSaved}>{tr(lang, 'إغلاق', 'Close')}</button></Modal>

  return <><Modal variant="form" title={title} onClose={onClose} busy={busy} wide={path !== 'employees'} description={tr(lang,
    'أكمل البيانات ثم احفظ. الحقول المعلّمة بنجمة مطلوبة.', 'Complete the details and save. Fields marked with an asterisk are required.')}>
    {!endpoint ? <EmptyState lang={lang} title={tr(lang, 'لا تتوفر عملية إضافة هنا', 'No create action available')} />
      : <form onSubmit={submit} aria-busy={busy} onInvalid={event => { if (path !== 'inventory') return; const field = event.target as HTMLInputElement; if (field.validity.valueMissing) field.setCustomValidity(tr(lang, 'هذا الحقل مطلوب.', 'This field is required.')); else if (field.validity.patternMismatch) field.setCustomValidity(tr(lang, 'أدخل قيمة صحيحة.', 'Enter a valid value.')) }} onInput={event => { (event.target as HTMLInputElement).setCustomValidity('') }} onChange={event => {
        if (split) setPaymentData(new FormData(event.currentTarget))
      }}>
        <fieldset className="form-fields" disabled={busy}>
          {path === 'inventory' && <><ProductFields lang={lang} includePurchase /><FormSection title={tr(lang, 'صور الهاتف', 'Phone photos')}><div className="field-wide"><PhotoPicker files={photoFiles} setFiles={setPhotoFiles} lang={lang}/></div></FormSection></>}
          {path === 'requests' && <RequestFields lang={lang} />}
          {path === 'sales' && <>
            <FormSection title={tr(lang, 'الجهاز وقيمة البيع', 'Device and selling price')}>
              <div className="sale-selected-device field-wide">{saleProduct?.id ? <ProductPhoto key={String(saleProduct.id)} id={String(saleProduct.id)} lang={lang}/> : <span className="sale-device-icon"><Icon name="inventory" size={23}/></span>}<div className="sale-device-info"><span className="sale-device-label">{tr(lang, 'الجهاز المحدد للبيع', 'Device selected for sale')}</span><strong>{saleProduct ? [saleProduct.brand, saleProduct.model].filter(Boolean).join(' ') || tr(lang, 'جهاز محدد من المخزون', 'Device selected from inventory') : tr(lang, 'لم تختر جهازًا بعد', 'No device selected')}</strong>{saleProduct && [saleProduct.storageGB, saleProduct.condition, saleProduct.color].some(v => v !== null && v !== undefined && v !== '') && <div className="sale-device-specs">{(['storageGB', 'condition', 'color'] as const).filter(key => saleProduct[key] !== null && saleProduct[key] !== undefined && saleProduct[key] !== '').map(key => <span key={key}><bdi>{formatValue(saleProduct[key], key, lang)}</bdi></span>)}</div>}{saleProduct?.id != null && <small className="sale-device-id">{tr(lang, 'رقم الجهاز', 'Device ID')}: <bdi dir="ltr">{String(saleProduct.id)}</bdi></small>}</div><input type="hidden" name="productId" value={String(saleProduct?.id || '')}/>{!initialProductId && <button type="button" className="secondary" onClick={() => setSelectingProduct(true)}>{saleProduct ? tr(lang, 'تغيير الجهاز', 'Change device') : tr(lang, 'اختيار جهاز', 'Choose device')}</button>}</div>
              <TextField lang={lang} ar="سعر البيع الفعلي" en="Actual sale price" name="actualSalePrice" type="number" min="0.01" step="0.01" required />
            </FormSection>
            <FormSection title={tr(lang, 'بيانات المشتري', 'Buyer information')}>
              <TextField lang={lang} ar="اسم المشتري" en="Buyer name" name="personName" maxLength={150} />
              <TextField lang={lang} ar="هاتف المشتري" en="Buyer phone" name="phone" type="tel" dir="ltr" maxLength={40} />
              <TextField lang={lang} ar="الرقم القومي للمشتري" en="Buyer national ID" name="nationalId" dir="ltr" maxLength={50} />
            </FormSection>
          </>}
          {path === 'commissions' && <FormSection title={tr(lang, 'بيانات العمولة', 'Commission details')} description={tr(lang,
            'عمولة مستقلة تم استلامها بالكامل.', 'An independent commission received in full.')}>
            <TextField lang={lang} ar="وصف الجهاز" en="Device description" name="description" required />
            <TextField lang={lang} ar="قيمة العمولة" en="Commission amount" name="amount" type="number" min="0.01" step="0.01" required />
            <TextField lang={lang} ar="اسم الشخص" en="Contact name" name="personName" maxLength={150} />
            <TextField lang={lang} ar="رقم الهاتف" en="Contact phone" name="phone" type="tel" dir="ltr" maxLength={40} />
            <NotesField lang={lang} />
          </FormSection>}
          {split && <>
            <SplitPayments lang={lang} partial={path === 'sales'} />
            <PaymentReview data={paymentData} totalKey={path === 'sales' ? 'actualSalePrice' : 'amount'} lang={lang} partial={path === 'sales'} />
          </>}
          {path === 'expenses' && <FormSection title={tr(lang, 'بيانات المصروف', 'Expense details')} description={tr(lang,
            'يُسجّل كل مصروف بطريقة دفع واحدة.', 'Each expense uses one payment method.')}>
            <TextField lang={lang} ar="قيمة المصروف" en="Expense amount" name="amount" type="number" min="0.01" step="0.01" required />
            <TextField lang={lang} ar="وصف المصروف" en="Description" name="description" maxLength={500} required />
            <TextField lang={lang} ar="تاريخ المصروف (القاهرة)" en="Expense date (Cairo)" name="date" type="date" defaultValue={cairoToday()} required />
            <PaymentSelect lang={lang} />
            <NotesField lang={lang} />
          </FormSection>}
          {path === 'transfers' && <FormSection title={tr(lang, 'تحويل بين الحسابات', 'Payment transfer')} description={tr(lang, 'التحويل لا يغير إجمالي المال؛ يصحح بتحويل عكسي.', 'Transfers keep total money unchanged; correct with an opposite transfer.')}>
            <label className="field"><span className="field-label">{tr(lang, 'من', 'From')} *</span><select name="fromMethod" defaultValue="Cash"><option value="Cash">Cash</option><option value="InstaPay">InstaPay</option><option value="POS">{tr(lang, 'فيزا / جهاز POS', 'Visa / POS terminal')}</option><option value="ElectronicWallet">{tr(lang, 'محفظة إلكترونية', 'Electronic wallet')}</option></select></label>
            <label className="field"><span className="field-label">{tr(lang, 'إلى', 'To')} *</span><select name="toMethod" defaultValue="InstaPay"><option value="Cash">Cash</option><option value="InstaPay">InstaPay</option><option value="POS">{tr(lang, 'فيزا / جهاز POS', 'Visa / POS terminal')}</option><option value="ElectronicWallet">{tr(lang, 'محفظة إلكترونية', 'Electronic wallet')}</option></select></label>
            <TextField lang={lang} ar="المبلغ" en="Amount" name="amount" type="number" min="0.01" step="0.01" required /><NotesField lang={lang}/>
          </FormSection>}
          {path === 'money' && <FormSection title={tr(lang, 'إضافة أموال', 'Add funds')}><label className="field"><span className="field-label">{tr(lang, 'المصدر', 'Source')} *</span><select name="source" defaultValue="AdditionalCapital"><option value="InitialCapital">{tr(lang, 'رأس مال ابتدائي', 'Initial capital')}</option><option value="AdditionalCapital">{tr(lang, 'إضافة رأس مال', 'Additional capital')}</option><option value="ExternalFunds">{tr(lang, 'أموال خارجية', 'External funds')}</option></select></label><TextField lang={lang} ar="السبب" en="Reason" name="reason" maxLength={300} required/><TextField lang={lang} ar="المبلغ الأول" en="First amount" name="amount" type="number" min="0.01" step="0.01" required/><PaymentSelect lang={lang}/>{moneyPaymentRows > 1 && <><TextField lang={lang} ar="المبلغ الثاني (اختياري)" en="Second amount (optional)" name="amount2" type="number" min="0" step="0.01"/><PaymentSelect lang={lang} name="paymentMethod2" second/><button type="button" className="remove-payment-row" onClick={() => setMoneyPaymentRows(1)}>− حذف المبلغ الثاني</button></>}{moneyPaymentRows > 2 && <><TextField lang={lang} ar="المبلغ الثالث (اختياري)" en="Third amount (optional)" name="amount3" type="number" min="0" step="0.01"/><PaymentSelect lang={lang} name="paymentMethod3" second/><button type="button" className="remove-payment-row" onClick={() => setMoneyPaymentRows(2)}>− حذف المبلغ الثالث</button></>}{moneyPaymentRows > 3 && <><TextField lang={lang} ar="المبلغ الرابع (اختياري)" en="Fourth amount (optional)" name="amount4" type="number" min="0" step="0.01"/><PaymentSelect lang={lang} name="paymentMethod4" second/><button type="button" className="remove-payment-row" onClick={() => setMoneyPaymentRows(3)}>− حذف المبلغ الرابع</button></>}{moneyPaymentRows < 4 && <button type="button" className="add-payment-row" onClick={() => setMoneyPaymentRows(rows => Math.min(4, rows + 1))}>＋ إضافة طريقة دفع أخرى</button>}<NotesField lang={lang}/></FormSection>}
          {path === 'employees' && <FormSection title={tr(lang, 'حساب الموظف', 'Employee account')}>
            <TextField lang={lang} ar="اسم المستخدم" en="Username" name="username" autoComplete="off" required />
            <Field label={tr(lang, 'كلمة المرور *', 'Password *')}>
              <PasswordInput name="password" autoComplete="new-password" minLength={12} maxLength={256} required />
            </Field>
          </FormSection>}
        </fieldset>
        {error && <Feedback message={error} tone="error" />}
        <div className="modal-footer">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>{tr(lang, 'رجوع', 'Back')}</button>
          <button type="submit" className="primary" disabled={busy}>
            <Icon name="check" size={16} />{busy ? tr(lang, 'جارٍ الحفظ…', 'Saving…') : path === 'inventory' && photoFiles.length ? tr(lang, 'حفظ الهاتف والصور', 'Save phone and photos') : tr(lang, 'حفظ', 'Save')}
          </button>
        </div>
      </form>}
  </Modal>{path === 'sales' && selectingProduct && <SaleProductPicker lang={lang} onClose={() => setSelectingProduct(false)} onSelect={product => { setSaleProduct(product); setSelectingProduct(false) }}/>}</>
}

export function ProductRowModal({ row, mode, lang, onClose, onSaved }: { row: Row; mode: 'edit' | 'delete'; lang: Lang } & ModalCallbacks) {
  const { busy, error, run } = useSubmission(lang)
  const [product, setProduct] = useState<Row | null>(null)
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [loadError, setLoadError] = useState('')
  useEffect(() => {
    if (mode !== 'edit' || !row.id) return
    const id = encodeURIComponent(String(row.id))
    let active = true
    const acquisition = request<Row>(`/api/products/${id}/acquisition`).catch(cause => { if (cause instanceof ApiError && cause.status === 404) return {}; throw cause })
    Promise.all([request<Row>(`/api/products/${id}`), acquisition]).then(([details, seller]) => { if (active) setProduct({ ...details, ...seller }) }).catch(cause => { if (active) setLoadError(failureMessage(cause, lang)) })
    return () => { active = false }
  }, [mode, row.id, lang])
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    void run(async () => {
      const id = encodeURIComponent(String(row.id || ''))
      if (mode === 'delete') await request(`/api/products/${id}`, { method: 'DELETE' })
      else {
        const body = productPayload(data, false, lang)
        const acquisition = { sellerName: value(data, 'sellerName'), sellerPhone: value(data, 'sellerPhone'), sellerNationalId: value(data, 'sellerNationalId') }
        await request(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify({ ...body, acquisition }) })
        for (const file of photoFiles) { await sendPhoto(String(row.id), file); await readPhotos(String(row.id)) }
      }
      onSaved()
    })
  }
  if (mode === 'delete') return <Modal title={tr(lang, 'حذف الجهاز', 'Delete device')} onClose={onClose} busy={busy}><form onSubmit={submit}><p className="modal-confirm-text">{tr(lang, 'هل أنت متأكد من حذف هذا الجهاز من المخزون؟', 'Are you sure you want to delete this device from inventory?')}</p>{error && <Feedback message={error} tone="error"/>}<div className="modal-footer"><button type="button" className="secondary" onClick={onClose}>{tr(lang, 'رجوع', 'Back')}</button><button type="submit" className="danger" disabled={busy}><Icon name="trash" size={16}/>{tr(lang, 'حذف الجهاز', 'Delete device')}</button></div></form></Modal>
  if (!product) return <Modal variant="form" title={tr(lang, 'تعديل بيانات الجهاز', 'Edit device')} onClose={onClose}>{loadError ? <Feedback message={loadError}/> : <p role="status">{tr(lang, 'جارٍ تحميل بيانات الجهاز…', 'Loading device details…')}</p>}</Modal>
  return <Modal variant="form" title={tr(lang, 'تعديل بيانات الجهاز', 'Edit device')} onClose={onClose} busy={busy} wide description={tr(lang, 'عدّل البيانات ثم احفظ. الحقول المعلّمة بنجمة مطلوبة.', 'Complete the details and save. Fields marked with an asterisk are required.')}><form onSubmit={submit} aria-busy={busy} onInvalid={event => { const field = event.target as HTMLInputElement; if (field.validity.valueMissing) field.setCustomValidity(tr(lang, 'هذا الحقل مطلوب.', 'This field is required.')); else if (field.validity.patternMismatch) field.setCustomValidity(tr(lang, 'أدخل قيمة صحيحة.', 'Enter a valid value.')) }} onInput={event => { (event.target as HTMLInputElement).setCustomValidity('') }}><fieldset className="form-fields" disabled={busy}><ProductFields lang={lang} initial={product}/><FormSection title={tr(lang, 'صور الهاتف', 'Phone photos')}><div className="field-wide"><PhotoPicker files={photoFiles} setFiles={setPhotoFiles} lang={lang}/></div></FormSection></fieldset>{error && <Feedback message={error} tone="error"/>}<div className="modal-footer"><button type="button" className="secondary" onClick={onClose}>{tr(lang, 'رجوع', 'Back')}</button><button type="submit" className="primary" disabled={busy}><Icon name="check" size={16}/>{busy ? tr(lang, 'جارٍ الحفظ…', 'Saving…') : tr(lang, 'حفظ التعديلات', 'Save changes')}</button></div></form></Modal>
}

function SellerEditModal({ id, lang, onClose, onSaved }: { id: string; lang: Lang } & ModalCallbacks) {
  const { busy, error, run } = useSubmission(lang)
  const [seller, setSeller] = useState<Row | null>(null)
  const [loadError, setLoadError] = useState('')
  useEffect(() => {
    let active = true
    request<Row>(`/api/products/${encodeURIComponent(id)}/acquisition`).then(value => { if (active) setSeller(value) }).catch(cause => { if (active) { if (cause instanceof ApiError && cause.status === 404) setSeller({}); else setLoadError(failureMessage(cause, lang)) } })
    return () => { active = false }
  }, [id, lang])
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    void run(async () => {
      await request(`/api/products/${encodeURIComponent(id)}/acquisition`, { method: 'PUT', body: JSON.stringify({ sellerName: value(data, 'sellerName').trim() || null, sellerPhone: value(data, 'sellerPhone').trim() || null, sellerNationalId: value(data, 'sellerNationalId').trim() || null }) })
      onSaved()
    })
  }
  return <Modal variant="form" title={tr(lang, 'تعديل بيانات البائع', 'Edit seller details')} onClose={onClose} busy={busy}>{loadError ? <Feedback message={loadError}/> : !seller ? <p role="status">{tr(lang, 'جارٍ تحميل بيانات البائع…', 'Loading seller details…')}</p> : <form onSubmit={submit}><fieldset className="form-fields" disabled={busy}><FormSection title={tr(lang, 'بيانات البائع', 'Seller details')}><TextField lang={lang} ar="اسم البائع" en="Seller name" name="sellerName" defaultValue={String(seller.sellerName || '')} maxLength={150}/><TextField lang={lang} ar="رقم هاتف البائع" en="Seller phone" name="sellerPhone" type="tel" defaultValue={String(seller.sellerPhone || '')} maxLength={40}/><TextField lang={lang} ar="الرقم القومي" en="National ID" name="sellerNationalId" defaultValue={String(seller.sellerNationalId || '')} maxLength={50} wide/></FormSection></fieldset>{error && <Feedback message={error}/>}<div className="modal-footer"><button type="button" className="secondary" onClick={onClose} disabled={busy}>{tr(lang, 'رجوع', 'Back')}</button><button type="submit" className="primary" disabled={busy}>{tr(lang, 'حفظ التعديلات', 'Save changes')}</button></div></form>}</Modal>
}

function MatchRequestDetails({ item, lang }: { item: Row; lang: Lang }) {
  const groups: [string, string[]][] = [
    [tr(lang, 'بيانات العميل', 'Customer details'), ['customerName', 'customerPhone', 'customerRequestId', 'id']],
    [tr(lang, 'الهاتف المطلوب', 'Requested phone'), ['brand', 'requestedModels', 'models', 'preferredCondition', 'preferredStorageGB', 'minimumBatteryHealth', 'preferredColor']],
    [tr(lang, 'الميزانية والمطابقة', 'Budget and match'), ['minimumBudget', 'maximumBudget', 'matchScore']],
  ]
  const known = new Set(groups.flatMap(([, keys]) => keys))
  const rest = Object.keys(item).filter(key => !known.has(key))
  if (rest.length) groups.push([tr(lang, 'تفاصيل أخرى', 'Other details'), rest])
  return <div className="match-expanded-content">{groups.map(([title, keys]) => {
    const fields = keys.filter(key => item[key] !== null && item[key] !== undefined && item[key] !== '')
    return fields.length ? <section className="match-expanded-group" key={title}><h3>{title}</h3><dl>{fields.map(key => <div className="match-expanded-field" key={key}><dt>{fieldLabel(key, lang)}</dt><dd>{typeof item[key] === 'object' && !Array.isArray(item[key]) ? <DetailView data={item[key]} lang={lang}/> : <bdi>{formatValue(item[key], key, lang)}</bdi>}</dd></div>)}</dl></section> : null
  })}</div>
}

function MatchProductId({ id, lang }: { id: unknown; lang: Lang }) {
  const [message, setMessage] = useState('')
  if (typeof id !== 'string' || !id) return null
  return <div className="match-product-id"><span>{tr(lang, 'رقم الجهاز', 'Device ID')}</span><bdi dir="ltr">{id}</bdi><button type="button" onClick={event => { event.stopPropagation(); if (!navigator.clipboard) { setMessage(tr(lang, 'حدد الرقم لنسخه', 'Select the ID to copy')); return } void navigator.clipboard.writeText(id).then(() => setMessage(tr(lang, 'تم النسخ', 'Copied'))).catch(() => setMessage(tr(lang, 'حدد الرقم لنسخه', 'Select the ID to copy'))) }}>{tr(lang, 'نسخ', 'Copy')}</button>{message && <small role="status">{message}</small>}</div>
}

function MatchingTable({ items, lang }: { items: Row[]; lang: Lang }) {
  const isProduct = items.some(item => item.productId != null && item.customerRequestId == null)
  const [selected, setSelected] = useState<Row | null>(null)
  return <><div className="matching-table-wrap"><table className="matching-table"><thead><tr><th>{isProduct ? tr(lang, 'الجهاز', 'Device') : tr(lang, 'العميل', 'Customer')}</th><th>{isProduct ? tr(lang, 'المساحة', 'Storage') : tr(lang, 'رقم الهاتف', 'Phone')}</th><th>{isProduct ? tr(lang, 'السعر', 'Price') : tr(lang, 'الموديلات المطلوبة', 'Requested models')}</th><th>{tr(lang, 'المطابقة', 'Score')}</th><th><span className="visually-hidden">{tr(lang, 'التفاصيل', 'Details')}</span></th></tr></thead><tbody>{items.map((item, index) => <tr key={String(item.customerRequestId || item.productId || index)} className="matching-table-row" onClick={() => setSelected(item)}><td data-label={isProduct ? tr(lang, 'الجهاز', 'Device') : tr(lang, 'العميل', 'Customer')}><strong>{isProduct ? [item.brand, item.model].filter(Boolean).join(' ') : formatValue(item.customerName, 'customerName', lang)}</strong>{isProduct && <MatchProductId id={item.productId} lang={lang}/>}</td><td data-label={isProduct ? tr(lang, 'المساحة', 'Storage') : tr(lang, 'رقم الهاتف', 'Phone')}><bdi>{isProduct ? formatValue(item.storageGB, 'storageGB', lang) : formatValue(item.customerPhone, 'customerPhone', lang)}</bdi>{!isProduct && <CustomerContact phone={item.customerPhone} lang={lang}/>}</td><td data-label={isProduct ? tr(lang, 'السعر', 'Price') : tr(lang, 'الموديلات المطلوبة', 'Requested models')}>{isProduct ? formatValue(item.sellingPrice, 'sellingPrice', lang) : formatValue(item.requestedModels ?? item.models, 'requestedModels', lang)}</td><td data-label={tr(lang, 'المطابقة', 'Score')}><bdi>{formatValue(item.matchScore, 'matchScore', lang)}</bdi></td><td className="matching-table-action"><button type="button" aria-haspopup="dialog" onClick={event => { event.stopPropagation(); setSelected(item) }}>{tr(lang, 'عرض التفاصيل', 'View details')} <Icon name="chevron" size={14}/></button></td></tr>)}</tbody></table></div>{selected && <Modal variant={isProduct ? 'detail' : undefined} title={isProduct ? tr(lang, 'تفاصيل الجهاز المطابق', 'Matching device details') : tr(lang, 'تفاصيل الطلب المطابق', 'Matching request details')} onClose={() => setSelected(null)}>{isProduct ? <DetailView data={selected} lang={lang}/> : <MatchRequestDetails item={selected} lang={lang}/>}<div className="modal-footer"><button type="button" className="secondary" onClick={() => setSelected(null)}>{tr(lang, 'إغلاق', 'Close')}</button></div></Modal>}</>
}

function RecordDetails({ endpoint, row, lang, matching }: {
  endpoint: string | null; row: Row; lang: Lang; matching: boolean
}) {
  const [response, setResponse] = useState<{ data: unknown; error: string } | null>(null)
  const [matchPage, setMatchPage] = useState(1)
  useEffect(() => {
    if (!endpoint) return
    let active = true
    const url = matching ? `${endpoint}?PageNumber=${matchPage}&PageSize=5` : endpoint
    request(url).then(
      data => { if (active) setResponse({ data, error: '' }) },
      error => { if (active) setResponse({ data: null, error: failureMessage(error, lang) }) },
    )
    return () => { active = false }
  }, [endpoint, lang, matching, matchPage])

  if (!endpoint) return <DetailView data={row} lang={lang} />
  if (!response) return <div className="loading-state" role="status">{tr(lang, 'جارٍ التحميل…', 'Loading…')}</div>
  if (response.error) return <Feedback message={response.error} tone="error" />
  const data = response.data
  const empty = data === null || (Array.isArray(data) && !data.length)
    || (data && typeof data === 'object' && 'items' in data && Array.isArray(data.items) && !data.items.length)
  if (empty) return <EmptyState lang={lang} title={matching ? tr(lang, 'لا توجد نتائج مطابقة', 'No matching results') : undefined} />
  if (matching && data && typeof data === 'object' && 'items' in data && Array.isArray(data.items)) {
    const total = 'totalCount' in data && typeof data.totalCount === 'number' ? data.totalCount : data.items.length
    const pageSize = 'pageSize' in data && typeof data.pageSize === 'number' && data.pageSize > 0 ? data.pageSize : 5
    const pages = Math.max(1, Math.ceil(total / pageSize))
    return <><p className="match-record-count">{tr(lang, 'عدد السجلات', 'Record count')}: <bdi>{formatValue(total, 'totalCount', lang)}</bdi></p><MatchingTable items={data.items as Row[]} lang={lang} />{pages > 1 && <nav className="request-pagination" aria-label={tr(lang, 'صفحات المطابقة', 'Match pages')}><button disabled={matchPage <= 1} onClick={() => { setResponse(null); setMatchPage(page => page - 1) }}>{tr(lang, 'السابق', 'Previous')}</button><span>{tr(lang, 'صفحة', 'Page')} {matchPage} / {pages}</span><button disabled={matchPage >= pages} onClick={() => { setResponse(null); setMatchPage(page => page + 1) }}>{tr(lang, 'التالي', 'Next')}</button></nav>}</>
  }
  return <DetailView data={data} lang={lang} />
}

function SaleDetailModal({ row, lang, onClose, onChanged }: { row: Row; lang: Lang; onClose: () => void; onChanged: () => void }) {
  const id = String(row.id || '')
  const [sale, setSale] = useState<Row | null>(null)
  const [loadError, setLoadError] = useState('')
  const [revision, setRevision] = useState(0)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  useEffect(() => {
    let active = true
    request<Row>(`/api/sales/${encodeURIComponent(id)}`).then(data => { if (active) { setSale(data); setLoadError('') } }).catch(err => { if (active) setLoadError(failureMessage(err, lang)) })
    return () => { active = false }
  }, [id, lang, revision])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !reason.trim() || !confirmed || sale?.status !== 'Completed') return
    setBusy(true); setError('')
    try {
      await request(`/api/sales/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: JSON.stringify({ cancellationReason: reason.trim(), refundConfirmed: true }) })
      setCancelOpen(false); setSuccess(true); setSale(null); setRevision(n => n + 1); onChanged()
    } catch (err) {
      setError(failureMessage(err, lang))
      if (err instanceof ApiError && err.status === 409) { setSale(null); setRevision(n => n + 1); onChanged() }
    } finally { setBusy(false) }
  }
  const payments = (key: 'payments' | 'reversals', title: string) => {
    const records = Array.isArray(sale?.[key]) ? sale[key] as Row[] : []
    return <section className="sale-detail-section"><h3>{title}</h3>{records.length ? <div className="sale-payment-list">{records.map((payment, index) => <div className="sale-payment" key={String(payment.id || index)}><div><strong>{formatValue(payment.paymentMethod, 'paymentMethod', lang)}</strong><small>{formatValue(payment.createdAtUtc, 'createdAtUtc', lang)}</small></div><bdi>{formatValue(payment.amount, 'amount', lang)}</bdi></div>)}</div> : <p className="sale-detail-muted">{tr(lang, 'لا توجد سجلات', 'No records')}</p>}</section>
  }
  const keys = ['code', 'id', 'productId', 'buyerName', 'buyerPhone', 'buyerNationalId', 'actualSalePrice', 'paidAmount', 'outstandingAmount', 'isFullyPaid', 'status', 'soldAtUtc', 'cancelledAtUtc', 'cancellationReason']
  return <Modal variant="detail" title={tr(lang, 'تفاصيل البيع', 'Sale details')} onClose={onClose} busy={busy}>
    <div className="sale-detail">{success && <Feedback tone="success" message={tr(lang, 'تم تسجيل الإلغاء.', 'Cancellation recorded.')}/>} {loadError ? <div><Feedback tone="error" message={loadError}/><button type="button" className="secondary" onClick={() => { setLoadError(''); setRevision(n => n + 1) }}>{tr(lang, 'إعادة المحاولة', 'Try again')}</button></div> : !sale ? <div className="loading-state" role="status">{tr(lang, 'جارٍ تحميل تفاصيل البيع…', 'Loading sale details…')}</div> : <>
      <section className="sale-detail-section"><h3>{tr(lang, 'بيانات العملية', 'Sale information')}</h3><dl className="sale-detail-grid">{keys.filter(key => sale[key] !== null && sale[key] !== undefined && sale[key] !== '').map(key => <div key={key}><dt>{key === 'code' ? tr(lang, 'المرجع', 'Reference') : fieldLabel(key, lang)}</dt><dd>{key === 'status' ? <Badge value={sale[key]} lang={lang}/> : <bdi>{formatValue(sale[key], key, lang)}</bdi>}</dd></div>)}</dl></section>
      {payments('payments', tr(lang, 'الدفعات الأصلية', 'Original payments'))}
      {payments('reversals', tr(lang, 'المبالغ المستردة', 'Refunds'))}
      {sale.status === 'Completed' && !cancelOpen && <button type="button" className="secondary sale-cancel-trigger" onClick={() => { setError(''); setCancelOpen(true) }}>{tr(lang, 'إلغاء هذا السجل', 'Cancel this record')}</button>}
      {cancelOpen && sale.status === 'Completed' && <form className="sale-cancel-form" onSubmit={submit}><h3>{tr(lang, 'تسجيل إلغاء البيع', 'Record sale cancellation')}</h3><p>{tr(lang, 'تأكد من رد المبلغ للعميل قبل تسجيل الإلغاء. لا يحوّل النظام الأموال.', 'Refund the customer before recording cancellation. The system does not transfer money.')}</p><label>{tr(lang, 'سبب الإلغاء', 'Cancellation reason')}<textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} rows={3} required disabled={busy}/></label><label className="confirmation-check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={busy}/><span>{tr(lang, 'أؤكد أن العميل استرد المال بالفعل.', 'I confirm the customer has already received the refund.')}</span></label>{error && <Feedback tone="error" message={error}/>}<div className="sale-cancel-actions"><button type="button" className="secondary" disabled={busy} onClick={() => setCancelOpen(false)}>{tr(lang, 'رجوع', 'Back')}</button><button type="submit" className="danger" disabled={busy || !reason.trim() || !confirmed}>{busy ? tr(lang, 'جارٍ التسجيل…', 'Recording…') : tr(lang, 'تسجيل الإلغاء', 'Record cancellation')}</button></div></form>}
      {error && sale.status !== 'Completed' && <Feedback tone="error" message={error}/>}
    </>}</div><div className="modal-footer"><button type="button" className="secondary" disabled={busy} onClick={onClose}>{tr(lang, 'إغلاق', 'Close')}</button></div>
  </Modal>
}

export function ActionModal({ path, action, lang, role, onClose, onSaved, onChanged }: {
  path: View; action: Action; lang: Lang; role: Role; onChanged?: () => void
} & ModalCallbacks) {
  const { busy, error, run } = useSubmission(lang)
  const [confirmed, setConfirmed] = useState(false)
  const [generatedPassword, setGeneratedPassword] = useState('')
  const [passwordCopied, setPasswordCopied] = useState(false)
  const [managePhotos, setManagePhotos] = useState(false)
  const [editRequest, setEditRequest] = useState(false)
  const [editSeller, setEditSeller] = useState(false)
  const employee = path === 'employees'
  const [status, setStatus] = useState(() => employee
    ? action.row.isEnabled === false ? 'Disabled' : 'Enabled'
    : String(action.row.status || 'Active'))
  const id = String(action.row.id ?? '')
  const readOnly = action.kind === 'detail' || action.kind === 'match'
  const matching = action.kind === 'match'
  const expense = path === 'expenses'
  const cancelSupported = path === 'sales' || path === 'commissions' || expense
  const statusSupported = path === 'requests' || employee
  const restricted = role !== 'Owner' && (!readOnly || !['inventory', 'requests'].includes(path))
  const supported = readOnly ? !matching || path === 'inventory' || path === 'requests'
    : action.kind === 'cancel' ? cancelSupported : statusSupported
  const title = matching ? tr(lang, 'نتائج المطابقة', 'Matching results')
    : action.kind === 'detail' ? tr(lang, 'تفاصيل السجل', 'Record details')
      : action.kind === 'cancel' ? tr(lang, 'تأكيد إلغاء العملية', 'Confirm cancellation')
        : employee ? tr(lang, 'تحديث حالة الموظف', 'Update employee status') : tr(lang, 'تحديث حالة الطلب', 'Update request status')

  let endpoint: string | null = null
  if (id && !restricted && supported) {
    const encodedId = encodeURIComponent(id)
    if (matching) endpoint = path === 'requests'
      ? `/api/customer-requests/${encodedId}/matches` : `/api/products/${encodedId}/matching-requests`
    else if (action.kind === 'detail') {
      const base = path === 'inventory' ? 'products' : path === 'requests' ? 'customer-requests'
        : ['sales', 'commissions', 'expenses'].includes(path) ? path : path === 'transfers' ? 'payment-transfers' : path === 'money' ? 'money/additions' : null
      if (path === 'credit') endpoint = `/api/credit/${action.row.direction === 'Payable' ? 'Payable' : 'Receivable'}/${encodedId}`
      else if (base) endpoint = `/api/${base}/${encodedId}`
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run(async () => {
      if (employee && action.kind === 'reset') {
        const result = await request<Row>(`/api/users/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: '{}' })
        setGeneratedPassword(String(result.generatedPassword || '')); setPasswordCopied(false)
        return
      }
      const data = new FormData(event.currentTarget)
      if (restricted || !supported || readOnly || !id) throw new Error(tr(lang, 'هذا الإجراء غير متاح لهذا السجل.', 'This action is unavailable for this record.'))
      const encodedId = encodeURIComponent(id)
      if (action.kind === 'status') {
        if (!employee && status === 'Cancelled' && !confirmed) throw new Error(tr(lang, 'يرجى تأكيد إلغاء الطلب.', 'Please confirm request cancellation.'))
        await request(employee ? `/api/employees/${encodedId}/status` : `/api/customer-requests/${encodedId}/status`, {
          method: 'PATCH', body: JSON.stringify(employee ? { isEnabled: status === 'Enabled' } : { status }),
        })
      } else {
        const reason = value(data, 'reason').trim()
        if (!reason || !confirmed) throw new Error(tr(lang, 'أدخل السبب وأكّد الاسترداد أو التصحيح أولاً.', 'Enter a reason and confirm the refund or correction first.'))
        // The original sent both booleans; strict schemas accept only the relevant one.
        const body = expense ? { cancellationReason: reason, reversalConfirmed: true }
          : { cancellationReason: reason, refundConfirmed: true }
        await request(`/api/${path}/${encodedId}/cancel`, { method: 'POST', body: JSON.stringify(body) })
      }
      onSaved()
    })
  }

  if (path === 'sales' && action.kind === 'detail' && role === 'Owner' && id) return <SaleDetailModal row={action.row} lang={lang} onClose={onClose} onChanged={onChanged || (() => undefined)}/>

  if (managePhotos) return <PhotoManager id={id} lang={lang} onClose={onSaved}/>
  if (editRequest) return <RequestEditModal row={action.row} lang={lang} onClose={() => setEditRequest(false)} onSaved={onSaved}/>
  if (editSeller) return <SellerEditModal id={id} lang={lang} onClose={() => setEditSeller(false)} onSaved={onSaved}/>

  return <Modal variant={matching ? 'results' : action.kind === 'detail' ? 'detail' : undefined} title={title} onClose={onClose} busy={busy} wide={matching}>
    {action.kind === 'reset' ? <><Feedback tone="info" message={generatedPassword ? tr(lang, 'تم توليد كلمة مرور جديدة. انسخها وأرسلها للموظف بأمان.', 'A new password was generated. Copy it and share it securely.') : tr(lang, 'اضغط الزر لتوليد كلمة مرور جديدة للموظف.', 'Generate a new password for this employee.')} />{generatedPassword && <div className="generated-password"><input value={generatedPassword} readOnly aria-label={tr(lang, 'كلمة المرور الجديدة', 'New password')} dir="ltr"/><button type="button" className="secondary" onClick={() => { void navigator.clipboard?.writeText(generatedPassword).then(() => setPasswordCopied(true)) }}>{passwordCopied ? tr(lang, 'تم النسخ ✓', 'Copied ✓') : tr(lang, 'نسخ', 'Copy')}</button></div>}<div className="modal-footer"><button type="button" className="secondary" onClick={onClose}>{tr(lang, 'إلغاء', 'Cancel')}</button><button type="button" className="primary" disabled={busy} onClick={() => submit(new Event('submit') as unknown as FormEvent<HTMLFormElement>)}>{generatedPassword ? tr(lang, 'توليد مرة أخرى', 'Generate again') : tr(lang, 'توليد كلمة المرور', 'Generate password')}</button></div></>
    : restricted || !supported ? <Feedback tone="error" message={tr(lang, 'هذا الإجراء غير متاح لحسابك أو لهذا السجل.', 'This action is unavailable for your account or this record.')} />
      : readOnly ? <>
        {path === 'inventory' && !matching && id && <div className="product-detail-photos"><ProductPhoto id={id} lang={lang}/>{role === 'Owner' && action.row.status === 'Available' && <button className="secondary" onClick={() => setManagePhotos(true)}>{tr(lang, 'إدارة الصور', 'Manage photos')}</button>}</div>}
        <RecordDetails key={`${endpoint ?? path}:${id}`} endpoint={endpoint} row={action.row} lang={lang} matching={matching} />
        {path === 'inventory' && !matching && role === 'Owner' && id && <button className="secondary" onClick={() => setEditSeller(true)}>{tr(lang, 'تعديل بيانات البائع', 'Edit seller details')}</button>}
        {path === 'requests' && !matching && role === 'Owner' && <button className="secondary" onClick={() => setEditRequest(true)}>{tr(lang, 'تعديل بيانات الطلب', 'Edit request')}</button>}
        <div className="modal-footer"><button type="button" className="secondary" onClick={onClose}>{tr(lang, 'إغلاق', 'Close')}</button></div>
      </> : <form onSubmit={submit} aria-busy={busy}>
        <fieldset className="form-fields" disabled={busy}>
          <FormSection title={tr(lang, 'السجل المحدد', 'Selected record')}>
            <div className="field-wide record-summary"><span>{fieldLabel('id', lang)}</span> <bdi>{id || '—'}</bdi>
              {action.row.status != null && <Badge value={action.row.status} lang={lang} />}
            </div>
            {action.kind === 'cancel' && <div className="field-wide"><DetailView data={action.row} lang={lang} /></div>}
          </FormSection>
          {action.kind === 'status' ? <FormSection title={tr(lang, 'الحالة الجديدة', 'New status')}>
            <Field label={employee ? tr(lang, 'حالة الحساب', 'Account status') : tr(lang, 'حالة الطلب', 'Request status')}>
              <select name="status" value={status} onChange={event => { setStatus(event.target.value); setConfirmed(false) }}>
                {employee ? <>
                  <option value="Enabled">{tr(lang, 'مفعّل', 'Enabled')}</option>
                  <option value="Disabled">{tr(lang, 'موقوف', 'Disabled')}</option>
                </> : <>
                  <option value="Active">{tr(lang, 'نشط', 'Active')}</option>
                  <option value="Fulfilled">{tr(lang, 'تم تنفيذه', 'Fulfilled')}</option>
                  <option value="Cancelled">{tr(lang, 'ملغي', 'Cancelled')}</option>
                </>}
              </select>
            </Field>
            {employee && status === 'Disabled' && <p className="muted field-wide">{tr(lang,
              'سيؤدي التأكيد إلى إيقاف دخول الموظف وإبطال جلساته الحالية.', 'Confirming disables employee access and revokes existing sessions.')}</p>}
            {!employee && status === 'Cancelled' && <label className="confirmation-check field-wide">
              <input type="checkbox" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
              <span>{tr(lang, 'أؤكد إلغاء طلب العميل.', 'I confirm cancellation of this customer request.')}</span>
            </label>}
          </FormSection> : <FormSection title={tr(lang, 'السبب والتأكيد', 'Reason and confirmation')}>
            <Field label={tr(lang, 'سبب الإلغاء *', 'Cancellation reason *')} wide>
              <textarea name="reason" rows={3} maxLength={1000} required />
            </Field>
            <p className="muted field-wide">{expense
              ? tr(lang, 'يُحفظ المصروف الأصلي ويُسجّل تصحيح مساوٍ له. هذا الإجراء لا يحوّل أموالاً.', 'The original expense is retained and an equal correction is recorded. This action does not transfer money.')
              : tr(lang, 'تظل الدفعات الأصلية محفوظة وتُسجّل مبالغ الاسترداد بنفس طرق الدفع. هذا الإجراء لا يعيد الأموال تلقائياً.', 'Original payments are retained and refunds are recorded using the same methods. This action does not transfer money.')}</p>
            {path === 'sales' && <p className="muted field-wide">{tr(lang, 'سيعود الجهاز إلى حالة متاح للبيع.', 'The phone will become available for sale again.')}</p>}
            <label className="confirmation-check field-wide">
              <input name="confirmed" type="checkbox" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
              <span>{expense ? tr(lang, 'أؤكد إتمام التصحيح أو استعادة المبلغ بالفعل.', 'I confirm the correction or return of funds has already happened.')
                : tr(lang, 'أؤكد إعادة جميع المبالغ بالفعل عبر طرق الدفع الأصلية.', 'I confirm all payments have already been refunded through their original methods.')}</span>
            </label>
          </FormSection>}
        </fieldset>
        {error && <Feedback message={error} tone="error" />}
        <div className="modal-footer">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>{tr(lang, 'رجوع', 'Back')}</button>
          <button type="submit" className={action.kind === 'cancel' ? 'danger' : 'primary'} disabled={busy || !id || ((action.kind === 'cancel' || (!employee && status === 'Cancelled')) && !confirmed)}>
            {busy ? tr(lang, 'جارٍ الحفظ…', 'Saving…') : action.kind === 'cancel' ? tr(lang, 'تأكيد الإلغاء', 'Confirm cancellation')
              : employee ? tr(lang, 'تأكيد حالة الحساب', 'Confirm account status') : tr(lang, 'حفظ الحالة', 'Save status')}
          </button>
        </div>
      </form>}
  </Modal>
}

export function ProductTools({ lang }: { lang: Lang }) {
  const [id, setId] = useState('')
  const [message, setMessage] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteConfirmed, setDeleteConfirmed] = useState(false)
  const { busy, error, run } = useSubmission(lang)

  const productPath = (target: string) => {
    if (!target.trim()) throw new Error(tr(lang, 'أدخل رقم الجهاز في النظام.', 'Enter a product ID.'))
    return `/api/products/${encodeURIComponent(target.trim())}`
  }
  const save = (event: FormEvent<HTMLFormElement>, acquisition: boolean) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const target = id
    void run(async () => {
      setMessage('')
      const body = acquisition ? {
        sellerName: value(data, 'sellerName'), sellerPhone: value(data, 'sellerPhone'), sellerNationalId: value(data, 'sellerNationalId'),
      } : productPayload(data, false, lang)
      await request(`${productPath(target)}${acquisition ? '/acquisition' : ''}`, { method: 'PUT', body: JSON.stringify(body) })
      setMessage(acquisition ? tr(lang, 'تم حفظ بيانات البائع.', 'Seller details saved.') : tr(lang, 'تم تحديث بيانات الجهاز.', 'Device details updated.'))
    })
  }
  const remove = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const target = deleteId
    void run(async () => {
      if (!target || !deleteConfirmed) return
      setMessage('')
      await request(productPath(target), { method: 'DELETE' })
      setMessage(tr(lang, 'تم حذف الجهاز من المخزون النشط.', 'Device removed from active inventory.'))
      setDeleteId(null)
      setDeleteConfirmed(false)
    })
  }

  return <>
    <details className="panel product-tools">
      <summary className="panel-title"><Icon name="settings" size={18} />{tr(lang, 'إدارة بيانات جهاز', 'Manage a device')}</summary>
      <div className="setting-body">
        <p className="muted">{tr(lang, 'أدخل رقم الجهاز لتعديل بياناته أو بيانات البائع. أدخل جميع البيانات التي تريد الاحتفاظ بها.',
          'Enter the product ID to edit device or seller details. Enter all values you want to retain.')}</p>
        <Field label={tr(lang, 'رقم الجهاز في النظام', 'Product ID')}>
          <input value={id} dir="ltr" onChange={event => { setId(event.target.value); setMessage('') }} disabled={busy} required />
        </Field>
        <div className="tools-grid">
          <form onSubmit={event => save(event, false)} aria-busy={busy}>
            <fieldset className="form-fields" disabled={busy}>
              <ProductFields lang={lang} includePurchase={false} />
            </fieldset>
            <div className="modal-footer"><button type="submit" className="primary" disabled={busy || !id.trim()}>
              {busy ? tr(lang, 'جارٍ الحفظ…', 'Saving…') : tr(lang, 'حفظ تعديلات الجهاز', 'Save device changes')}
            </button></div>
          </form>
          <form onSubmit={event => save(event, true)} aria-busy={busy}>
            <fieldset className="form-fields" disabled={busy}>
              <FormSection title={tr(lang, 'بيانات البائع', 'Seller details')} description={tr(lang,
              'حفظ هذه البيانات يستبدل بيانات البائع السابقة؛ الحقول الفارغة تمسح قيمها. لتسجيل قسط لاحق للمورد، استخدم صفحة آجل العملاء والموردين.', 'Saving replaces previous seller details; empty fields clear their values. For a later supplier installment, use the customer & supplier credit page.')}>
                <TextField lang={lang} ar="اسم البائع" en="Seller name" name="sellerName" maxLength={150} />
                <TextField lang={lang} ar="هاتف البائع" en="Seller phone" name="sellerPhone" type="tel" dir="ltr" maxLength={40} />
                <TextField lang={lang} ar="الرقم القومي للبائع" en="Seller national ID" name="sellerNationalId" dir="ltr" maxLength={50} />
              </FormSection>
            </fieldset>
            <div className="modal-footer"><button type="submit" className="primary" disabled={busy || !id.trim()}>
              {busy ? tr(lang, 'جارٍ الحفظ…', 'Saving…') : tr(lang, 'حفظ بيانات البائع', 'Save seller details')}
            </button></div>
          </form>
        </div>
        <section className="danger-zone">
          <h4>{tr(lang, 'حذف الجهاز', 'Delete device')}</h4>
          <p className="muted">{tr(lang, 'يمكن حذف الأجهزة المتاحة فقط. راجع رقم الجهاز قبل التأكيد.', 'Only available devices can be deleted. Review the product ID before confirming.')}</p>
          <button type="button" className="danger" disabled={busy || !id.trim()} onClick={() => { setDeleteId(id.trim()); setDeleteConfirmed(false) }}>
            <Icon name="trash" size={16} />{tr(lang, 'حذف الجهاز…', 'Delete device…')}
          </button>
        </section>
        {message && <Feedback message={message} tone="success" />}
        {error && !deleteId && <Feedback message={error} tone="error" />}
      </div>
    </details>
    {deleteId && <Modal title={tr(lang, 'تأكيد حذف الجهاز', 'Confirm device deletion')} busy={busy} onClose={() => setDeleteId(null)}>
      <form onSubmit={remove} aria-busy={busy}>
        <fieldset className="form-fields" disabled={busy}>
          <FormSection title={tr(lang, 'راجع الجهاز المحدد', 'Review the selected device')}>
            <p className="field-wide">{tr(lang, 'رقم الجهاز:', 'Product ID:')} <bdi>{deleteId}</bdi></p>
            <p className="muted field-wide">{tr(lang, 'سيُزال الجهاز من المخزون النشط. لن تُحذف السجلات المالية السابقة.', 'The device will be removed from active inventory. Financial history is retained.')}</p>
            <label className="confirmation-check field-wide">
              <input type="checkbox" required checked={deleteConfirmed} onChange={event => setDeleteConfirmed(event.target.checked)} />
              <span>{tr(lang, 'راجعت رقم الجهاز وأؤكد حذفه.', 'I have reviewed the product ID and confirm deletion.')}</span>
            </label>
          </FormSection>
        </fieldset>
        {error && <Feedback message={error} tone="error" />}
        <div className="modal-footer">
          <button type="button" className="secondary" disabled={busy} onClick={() => setDeleteId(null)}>{tr(lang, 'رجوع', 'Back')}</button>
          <button type="submit" className="danger" disabled={busy || !deleteConfirmed}>{busy ? tr(lang, 'جارٍ الحذف…', 'Deleting…') : tr(lang, 'تأكيد الحذف', 'Confirm deletion')}</button>
        </div>
      </form>
    </Modal>}
  </>
}

export function Settings({ lang, setLang }: { lang: Lang; setLang: (lang: Lang) => void; role?: Role }) {
  const { busy, error, run } = useSubmission(lang)
  const [changed, setChanged] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (changed) return
    const data = new FormData(event.currentTarget)
    const form = event.currentTarget
    void run(async () => {
      await request('/api/auth/change-password', {
        method: 'POST', body: JSON.stringify({ currentPassword: value(data, 'currentPassword'), newPassword: value(data, 'newPassword') }),
      })
      form.reset()
      setChanged(true)
      // Password changes revoke the current token; retain the original sign-in redirect.
      sessionStorage.clear()
      setTimeout(() => location.reload(), 900)
    })
  }

  return <div className="settings-stack">
    <PageHeading title={tr(lang, 'الإعدادات', 'Settings')} description={tr(lang, 'تفضيلات مساحة العمل وأمان الحساب.', 'Workspace preferences and account security.')} />
    <section className="panel setting-card">
      <div className="panel-title"><h3>{tr(lang, 'لغة العرض', 'Display language')}</h3></div>
      <div className="setting-body">
        <p className="muted">{tr(lang, 'اختر اللغة واتجاه العرض المناسبين لك.', 'Choose your preferred language and layout direction.')}</p>
        <div className="segmented-control" role="group" aria-label={tr(lang, 'لغة العرض', 'Display language')}>
          <button type="button" className={lang === 'ar' ? 'primary' : 'secondary'} aria-pressed={lang === 'ar'} onClick={() => setLang('ar')} lang="ar">العربية</button>
          <button type="button" className={lang === 'en' ? 'primary' : 'secondary'} aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en">English</button>
        </div>
      </div>
    </section>
    <section className="panel setting-card">
      <div className="panel-title"><h3>{tr(lang, 'تغيير كلمة المرور', 'Change password')}</h3></div>
      <form className="setting-body" onSubmit={submit} aria-busy={busy}>
        <fieldset className="form-fields" disabled={busy || changed}>
          <FormSection title={tr(lang, 'أمان الحساب', 'Account security')} description={tr(lang,
            'بعد تغيير كلمة المرور ستحتاج إلى تسجيل الدخول مجدداً.', 'You will need to sign in again after changing your password.')}>
            <Field label={tr(lang, 'كلمة المرور الحالية *', 'Current password *')}>
              <PasswordInput name="currentPassword" autoComplete="current-password" required />
            </Field>
            <Field label={tr(lang, 'كلمة المرور الجديدة *', 'New password *')} hint={tr(lang,
              'من 12 إلى 256 حرفاً، وتشمل حرفاً كبيراً وصغيراً ورقماً ورمزاً.', 'Use 12–256 characters, including uppercase, lowercase, a number and a symbol.')}>
              <PasswordInput name="newPassword" autoComplete="new-password" minLength={12} maxLength={256} required />
            </Field>
          </FormSection>
        </fieldset>
        {changed && <Feedback tone="success" message={tr(lang, 'تم تغيير كلمة المرور. جارٍ العودة لتسجيل الدخول…', 'Password changed. Returning to sign in…')} />}
        {error && <Feedback tone="error" message={error} />}
        <div className="modal-footer"><button type="submit" className="primary" disabled={busy || changed}>
          {busy ? tr(lang, 'جارٍ الحفظ…', 'Saving…') : tr(lang, 'تغيير كلمة المرور', 'Change password')}
        </button></div>
      </form>
    </section>
  </div>
}

function CreditMoney({ value, strong = false }: { value: unknown; strong?: boolean }) {
  return <span className={strong ? 'credit-remaining' : 'credit-money'}>{formatValue(value, 'amount', 'ar')}</span>
}

export function CreditTools({ lang, onChanged }: { lang: Lang; onChanged: () => void }) {
  const { busy, error: submitError, run } = useSubmission(lang)
  const [direction, setDirection] = useState<'Receivable' | 'Payable'>('Receivable')
  const [settled, setSettled] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Row | null>(null)
  const [detail, setDetail] = useState<Row | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [amount, setAmount] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [success, setSuccess] = useState('')
  const [paymentId, setPaymentId] = useState(() => crypto.randomUUID())
  const load = useCallback(() => {
    setLoading(true); setError('')
    const params = new URLSearchParams({ direction, outstandingOnly: String(!settled), PageNumber: String(page), PageSize: '20' })
    request<unknown>(`/api/credit?${params}`).then(data => { setRows(responseRows(data)); setTotal(responseTotal(data)); setLoading(false) }).catch(err => { setRows([]); setTotal(null); setError(err instanceof Error ? err.message : tr(lang, 'تعذر تحميل المديونيات.', 'Could not load credit records.')); setLoading(false) })
  }, [direction, settled, page, lang])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  const open = (row: Row) => {
    setSelected(row); setDetail(null); setSuccess(''); setAmount(''); setConfirmed(false); setPaymentId(crypto.randomUUID()); setDetailLoading(true)
    const id = String(row.transactionId || '')
    request<Row>(`/api/credit/${direction}/${encodeURIComponent(id)}`).then(value => setDetail(value)).catch(() => setDetail(row)).finally(() => setDetailLoading(false))
  }
  const current = detail || selected
  const outstanding = Number(current?.outstandingAmount || 0)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run(async () => {
      if (!current?.transactionId || !confirmed) throw new Error(tr(lang, 'أكد أن الدفعة تخص هذا الهاتف.', 'Confirm that this payment belongs to this phone.'))
      const valueAmount = Number(amount)
      if (!Number.isFinite(valueAmount) || valueAmount <= 0 || valueAmount > outstanding) throw new Error(tr(lang, 'أدخل مبلغًا صحيحًا لا يتجاوز المتبقي.', 'Enter a positive amount no greater than the remaining balance.'))
      const endpoint = direction === 'Receivable' ? `/api/sales/${encodeURIComponent(String(current.transactionId))}/payments` : `/api/acquisitions/${encodeURIComponent(String(current.transactionId))}/payments`
      try {
        const result = await request<Row>(endpoint, { method: 'POST', body: JSON.stringify({ paymentId, paymentMethod, amount: valueAmount }) })
        const remaining = result.outstandingAmount ?? Math.max(0, outstanding - valueAmount)
        setSuccess(`${tr(lang, 'تم تسجيل الدفعة', 'Payment recorded')}: ${formatValue(valueAmount, 'amount', lang)} · ${tr(lang, 'الطريقة', 'Method')}: ${formatValue(paymentMethod, 'paymentMethod', lang)} · ${tr(lang, 'المتبقي', 'Remaining')}: ${formatValue(remaining, 'amount', lang)}`)
        setSelected(null); setDetail(null); onChanged(); load()
      } catch (cause) {
        if (cause instanceof ApiError && (cause.status === 0 || cause.status === 408)) throw new Error(tr(lang, 'تعذر التأكد من نتيجة الدفع. راجع سجل الدفعات قبل إعادة المحاولة.', 'Payment result is uncertain. Review payment history before retrying.'), { cause })
        throw cause
      }
    })
  }
  const pages = total === null ? null : Math.max(1, Math.ceil(total / 20))
  return <section className="credit-page" dir="rtl"><div className="credit-records-panel"><div className="panel-title credit-section-title"><div className="credit-section-heading"><span className="credit-section-icon"><Icon name="clock"/></span><div><h2>{tr(lang, 'آجل عمليات الهواتف', 'Phone transaction credit')}</h2><p className="muted">{tr(lang, 'تابع الدفعات والمتبقي على عمليات البيع والشراء.', 'Track payments and balances for phone sales and purchases.')}</p></div></div></div>
    <div className="credit-toolbar"><div className="credit-direction" role="group" aria-label="نوع الآجل"><button type="button" className={direction === 'Receivable' ? 'selected' : ''} onClick={() => { setDirection('Receivable'); setPage(1) }}>مستحقات لدى العملاء</button><button type="button" className={direction === 'Payable' ? 'selected' : ''} onClick={() => { setDirection('Payable'); setPage(1) }}>مستحقات للموردين</button></div><label className="credit-settled"><input type="checkbox" checked={settled} onChange={event => { setSettled(event.target.checked); setPage(1) }}/><span>إظهار المسدد</span></label></div>
    {success && <div className="credit-success" role="status">{success}</div>}
    {loading ? <div className="credit-state"><span className="spinner"/>جارٍ تحميل المديونيات…</div> : error ? <div className="credit-state"><Feedback message={error}/><button type="button" className="secondary" onClick={load}>إعادة المحاولة</button></div> : !rows.length ? <div className="credit-state"><Icon name="check" size={30}/><strong>{settled ? 'لا توجد معاملات مسددة' : 'لا توجد مديونيات مستحقة'}</strong><span>{settled ? 'ستظهر المعاملات المغلقة هنا عند اختيار إظهار المسدد.' : 'لا توجد أرصدة تحتاج إلى متابعة حاليًا.'}</span></div> : <>
      <div className="credit-table-wrap"><table className="credit-table"><thead><tr><th>الطرف</th><th>الهاتف</th><th>بيانات الهاتف</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>الإجراءات</th></tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.transactionId || row.id || index)}><td><button type="button" className="credit-person" onClick={() => open(row)}><strong>{String(row.counterpartyName || row.customerName || row.sellerName || '—')}</strong><span>{String(row.counterpartyPhone || row.customerPhone || row.sellerPhone || '—')}</span></button></td><td dir="ltr">{String(row.counterpartyPhone || row.customerPhone || row.sellerPhone || '—')}</td><td><span>{[row.brand, row.model].filter(Boolean).join(' ') || '—'}</span><small>{String(row.productCode || row.transactionCode || '—')} · IMEI: {String(row.imei1 || row.imei || '—')}</small></td><td><CreditMoney value={row.totalAmount}/></td><td><CreditMoney value={row.paidAmount}/></td><td><CreditMoney value={row.outstandingAmount} strong/></td><td><button type="button" className="primary credit-action" onClick={() => open(row)}>{direction === 'Receivable' ? 'تحصيل المتبقي من العميل' : 'سداد المبلغ المتبقي للمورد'}</button></td></tr>)}</tbody></table></div>
      <div className="credit-cards">{rows.map((row, index) => <article className="credit-card" key={String(row.transactionId || row.id || index)}><button type="button" className="credit-person" onClick={() => open(row)}><strong>{String(row.counterpartyName || row.customerName || row.sellerName || '—')}</strong><span dir="ltr">{String(row.counterpartyPhone || row.customerPhone || row.sellerPhone || '—')}</span></button><div className="credit-device"><strong>{[row.brand, row.model].filter(Boolean).join(' ') || '—'}</strong><span>{String(row.productCode || row.transactionCode || '—')} · IMEI: {String(row.imei1 || row.imei || '—')}</span></div><dl><div><dt>الإجمالي</dt><dd><CreditMoney value={row.totalAmount}/></dd></div><div><dt>المدفوع</dt><dd><CreditMoney value={row.paidAmount}/></dd></div><div><dt>المتبقي</dt><dd><CreditMoney value={row.outstandingAmount} strong/></dd></div></dl><button type="button" className="primary" onClick={() => open(row)}>{direction === 'Receivable' ? 'تحصيل المتبقي من العميل' : 'سداد المبلغ المتبقي للمورد'}</button></article>)}</div>
      <div className="pagination"><span>{total === null ? `${rows.length} سجل` : `${total} سجل`}</span><div><span>الصفحة {page}{pages ? ` من ${pages}` : ''}</span><button type="button" className="icon-button previous" disabled={page === 1 || loading} onClick={() => setPage(value => value - 1)} aria-label="الصفحة السابقة"><Icon name="chevron" size={16}/></button><button type="button" className="icon-button next" disabled={loading || (pages !== null && page >= pages) || rows.length < 20} onClick={() => setPage(value => value + 1)} aria-label="الصفحة التالية"><Icon name="chevron" size={16}/></button></div></div>
    </>}</div>
    {current && <Modal variant="detail" wide title={direction === 'Receivable' ? 'تحصيل من العميل' : 'سداد للمورد'} onClose={() => { setSelected(null); setDetail(null) }}><div className="credit-modal-content">{detailLoading ? <div className="credit-state">جارٍ تحميل التفاصيل…</div> : <><div className="credit-modal-heading"><div><h3>{String(current.counterpartyName || current.customerName || current.sellerName || '—')}</h3><span dir="ltr">{String(current.counterpartyPhone || current.customerPhone || current.sellerPhone || '—')}</span></div><div className="credit-modal-device"><strong>{[current.brand, current.model].filter(Boolean).join(' ') || '—'}</strong><span>{String(current.productCode || current.transactionCode || '—')} · IMEI: {String(current.imei1 || current.imei || '—')}</span></div></div><div className="credit-summary"><div><span>الإجمالي</span><strong><CreditMoney value={current.totalAmount}/></strong></div><div><span>المدفوع</span><strong><CreditMoney value={current.paidAmount}/></strong></div><div><span>المتبقي</span><strong><CreditMoney value={current.outstandingAmount} strong/></strong></div></div><section className="credit-history"><h3>سجل الدفعات السابقة</h3>{Array.isArray(current.payments) && current.payments.length ? <div>{(current.payments as Row[]).map((payment, index) => <div key={String(payment.paymentId || index)}><span>{formatValue(payment.paymentMethod, 'paymentMethod', lang)}</span><strong>{formatValue(payment.amount, 'amount', lang)}</strong></div>)}</div> : <p>لا توجد دفعات سابقة.</p>}</section><form onSubmit={submit} className="credit-payment-form"><label>مبلغ الدفعة<MoneyInput min="0.01" max={String(outstanding)} step="0.01" value={amount} onValueChange={setAmount} required/></label><button type="button" className="secondary" onClick={() => setAmount(outstanding > 0 ? outstanding.toFixed(2) : '')}>تعبئة كامل المبلغ المتبقي</button><label>طريقة الدفع<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="Cash">كاش</option><option value="InstaPay">تحويل / InstaPay</option><option value="POS">بطاقة / POS</option><option value="ElectronicWallet">محفظة إلكترونية</option></select></label><label className="credit-confirm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required/><span>أؤكد أن هذه الدفعة تخص هذا الهاتف تحديدًا.</span></label>{submitError && <Feedback message={submitError}/>}<div className="modal-footer"><button type="submit" className="primary" disabled={busy || !confirmed || Number(amount) <= 0 || Number(amount) > outstanding}>{busy ? 'جارٍ الحفظ…' : direction === 'Receivable' ? 'تحصيل من العميل' : 'سداد للمورد'}</button></div></form></>}</div></Modal>}
    <HistoricalCreditTools lang={lang} onChanged={onChanged}/>
  </section>
}

export function StaffTools({ lang }: { lang: Lang }) {
  const { busy, error, run } = useSubmission(lang)
  const [staff, setStaff] = useState<Row[]>([]); const [password, setPassword] = useState(''); const [loadError, setLoadError] = useState('')
  const load = useCallback(() => request<unknown>('/api/employees').then(data => {
    if (Array.isArray(data)) setStaff(data as Row[])
    else if (data && typeof data === 'object' && Array.isArray((data as Row).items)) setStaff((data as Row).items as Row[])
    else setStaff([])
  }).catch(err => { setStaff([]); setLoadError(err instanceof Error ? err.message : tr(lang, 'تعذر تحميل الموظفين.', 'Unable to load employees.')) }), [lang])
  useEffect(() => { void load() }, [load])
  const reset = (id: string) => void run(async () => { const result = await request<Row>(`/api/users/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: '{}' }); setPassword(String(result.generatedPassword || '')); await load() })
  return <section className="panel setting-card"><div className="panel-title"><h3>{tr(lang, 'إعادة تعيين كلمات مرور الموظفين', 'Reset staff passwords')}</h3></div><div className="setting-body">{error && <Feedback message={error}/>}<div className="detail-records">{loadError ? <Feedback message={loadError}/> : staff.length ? staff.map((member, index) => <div className="activity-row" key={String(member.id || index)}><strong>{String(member.userName || member.username || '—')}</strong><button type="button" className="secondary" disabled={busy || !member.id} onClick={() => reset(String(member.id))}>{tr(lang, 'توليد كلمة مرور', 'Generate password')}</button></div>) : <p className="muted">{tr(lang, 'لا يوجد موظفون متاحون لإعادة تعيين كلمة المرور.', 'No employees are available to reset.')}</p>}</div>{password && <Feedback tone="success" message={`${tr(lang, 'كلمة المرور الجديدة (انسخها الآن):', 'New password (copy it now):')} ${password}`}/>}</div></section>
}

export function PublicRequest({ lang, setLang }: { lang: Lang; setLang: (lang: Lang) => void }) {
  const { busy, error, run } = useSubmission(lang)
  const [done, setDone] = useState(false)
  const [publicMatches, setPublicMatches] = useState<Row[]>([])
  const [submittedType, setSubmittedType] = useState('Buy')
  const [requestType, setRequestType] = useState('Buy')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (done) return
    const data = new FormData(event.currentTarget)
    void run(async () => {
      const result = await request<Row>('/api/public/customer-requests', { method: 'POST', body: JSON.stringify(requestPayload(data, true)) })
      setPublicMatches(Array.isArray(result?.matches) ? result.matches as Row[] : [])
      setSubmittedType(value(data, 'requestType') || 'Buy')
      setDone(true)
    })
  }

  return <main className="public-page auth-page" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
    <div className="public-shell">
      <header className="public-header">
        <a href="/?public" aria-label={tr(lang, 'صفحة الطلب — آيكون', 'ICON request page')}><img className="brand-logo" src={logo} alt="ICON mobile services" /></a>
        <button type="button" className="secondary language" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} lang={lang === 'ar' ? 'en' : 'ar'}>
          <Icon name="globe" size={16} />{lang === 'ar' ? 'English' : 'العربية'}
        </button>
      </header>
      <section className="public-card panel">
          <PageHeading eyebrow="ICON.EG" title={done ? submittedType === 'Sell' ? tr(lang, 'تم استلام طلب البيع', 'Sell enquiry received') : tr(lang, 'تم استلام طلب الشراء', 'Buy request received') : requestType === 'Sell' ? tr(lang, 'اعرض هاتفك للبيع', 'Offer your phone for sale') : tr(lang, 'اطلب هاتفك القادم', 'Request your next phone')}
          description={done ? submittedType === 'Sell' ? tr(lang, 'سنتواصل معك بخصوص جهازك.', 'We will contact you about your device.') : tr(lang, 'سنتواصل معك عند توفر الأجهزة المطابقة.', 'We will contact you when matching devices are available.')
            : requestType === 'Sell' ? tr(lang, 'أرسل بيانات هاتفك وسنتواصل معك لتقييمه.', 'Share your phone details and we will contact you about it.') : tr(lang, 'أخبرنا بمواصفات الهاتف الذي تبحث عنه وسنتواصل معك.', 'Tell us what phone you are looking for and we will contact you.')} />
        {done ? <div className="public-confirmation" role="status">
          <Icon name="check" size={40} />
          <Feedback tone="success" message={tr(lang, 'تم إرسال طلبك بنجاح. شكراً لاختيارك آيكون.', 'Your request was submitted successfully. Thank you for choosing ICON.')} />
          {publicMatches.length > 0 && <section className="public-matches"><h2>{tr(lang, 'الهواتف المطابقة', 'Matching phones')}</h2><div>{publicMatches.map((match, i) => <PublicMatchCard key={String(match.productId || i)} match={match} lang={lang}/>)}</div></section>}
          <button type="button" className="primary public-link" onClick={() => { setPublicMatches([]); setRequestType('Buy'); setDone(false) }}>{tr(lang, 'تسجيل طلب جديد', 'Submit another request')}</button>
        </div> : <form className="public-request-form" onSubmit={submit} aria-busy={busy}>
          <fieldset className="form-fields" disabled={busy}>
            <RequestFields lang={lang} publicForm onTypeChange={setRequestType} />
          </fieldset>
          {error && <Feedback tone="error" message={error} />}
          <div className="modal-footer"><button type="submit" className="primary" disabled={busy}>
            {busy ? tr(lang, 'جارٍ الإرسال…', 'Sending…') : requestType === 'Sell' ? tr(lang, 'إرسال طلب البيع', 'Submit sell request') : tr(lang, 'إرسال طلب الشراء', 'Submit buy request')}
          </button></div>
        </form>}
      </section>
      <nav className="public-social" aria-label={tr(lang, 'صفحات آيكون على مواقع التواصل الاجتماعي', 'ICON social media pages')}>
        <p>{tr(lang, 'تابع آيكون', 'Follow ICON')}</p>
        <div className="public-social-links">
          <a className="public-social-link public-social-link--whatsapp" href="https://wa.me/201012750953" target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={20}/><span>{tr(lang, 'واتساب', 'WhatsApp')}</span></a>
          <a className="public-social-link public-social-link--instagram" href="https://www.instagram.com/icon.eg.1?srtk=MXhseXA3Znl4dnh1OA%3D%3D&utm_source=qr" target="_blank" rel="noopener noreferrer"><Icon name="instagram" size={20}/><span>Instagram</span></a>
          <a className="public-social-link public-social-link--facebook" href="https://www.facebook.com/share/1Bho8UzU52/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer"><Icon name="facebook" size={20}/><span>Facebook</span></a>
          <a className="public-social-link public-social-link--tiktok" href="https://www.tiktok.com/@icon.eg_?_r=1&_t=ZS-9BO4JCYwme7" target="_blank" rel="noopener noreferrer"><Icon name="tiktok" size={20}/><span>TikTok</span></a>
        </div>
      </nav>
      <p className="public-footer muted">{tr(lang, 'آيكون · لخدمات الهواتف المحمولة', 'ICON · Mobile services')}</p>
    </div>
  </main>
}
