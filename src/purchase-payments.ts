import { tr } from './ui'
import type { Lang, Row } from './ui'

export type PaymentRow = { paymentMethod: string; amount: number }
export type SellerDetails = { sellerName: string; sellerPhone: string; sellerNationalId: string }
export type AcquisitionPayload = Partial<SellerDetails> & {
  paymentMode?: 'Full' | 'Partial' | 'Credit'
  paymentMethod?: string
  payments?: PaymentRow[]
}

export const paymentMethods = ['Cash', 'InstaPay', 'POS', 'ElectronicWallet'] as const

const readValue = (data: FormData, key: string) => String(data.get(key) ?? '')
const readNumber = (data: FormData, key: string) => (readValue(data, key) ? Number(readValue(data, key)) : null)

// Compare exact decimal cents; do not round or allow under/overpayment.
export function cents(input: string): bigint | null {
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input)) return null
  const [whole, fraction = ''] = input.split('.')
  return BigInt(whole || '0') * 100n + BigInt(fraction.padEnd(2, '0'))
}

const hasSeller = (seller: SellerDetails) => Boolean(seller.sellerName.trim() || seller.sellerPhone.trim() || seller.sellerNationalId.trim())
const validMethod = (method: string) => (paymentMethods as readonly string[]).includes(method)

function paidRows(rows: { method: string; amountText: string }[], lang: Lang): { method: string; amount: bigint; text: string }[] {
  const parsed: { method: string; amount: bigint; text: string }[] = []
  for (const row of rows) {
    const text = row.amountText.trim()
    if (!text) continue
    const amount = cents(text)
    if (amount === null) throw new Error(tr(lang, 'أدخل مبالغ صحيحة بحد أقصى منزلتين عشريتين.', 'Enter valid amounts with at most two decimal places.'))
    if (amount <= 0n) throw new Error(tr(lang, 'لا يمكن تسجيل دفعة بصفر أو بمبلغ سالب.', 'Payments cannot be zero or negative.'))
    if (row.method && !validMethod(row.method)) throw new Error(tr(lang, 'اختر وسيلة دفع صحيحة.', 'Choose a valid payment method.'))
    parsed.push({ method: validMethod(row.method) ? row.method : 'Cash', amount, text })
  }
  return parsed
}

const toPayment = (row: { method: string; text: string }): PaymentRow => ({ paymentMethod: row.method, amount: Number(row.text) })

export type BuildAcquisitionInput = {
  lang: Lang
  entryType: string
  mode?: string
  split?: boolean
  cost: string
  rows: { method: string; amountText: string }[]
  seller: SellerDetails
}

/**
 * Build the acquisition payload for a product write, applying the purchase payment rules.
 *
 * - ExistingStock carries seller metadata only: no paymentMode, no paymentMethod, no payments —
 *   not even an empty payments array, which is a financial acquisition decision and is rejected.
 * - Full sends paymentMethod alone for a single account, or payments summing to the cost
 *   exactly when split; the paid amount itself is derived from the cost, never typed.
 * - Partial keeps 0 < total < cost and requires supplier contact details.
 * - Credit sends no payment rows and requires supplier contact details for a positive cost.
 */
export function buildAcquisition(input: BuildAcquisitionInput): AcquisitionPayload | undefined {
  const { lang, seller } = input
  const sellerFields: Partial<SellerDetails> = hasSeller(seller) ? { ...seller } : {}
  if (input.entryType === 'ExistingStock') return hasSeller(seller) ? { ...seller } : undefined
  const cost = cents((input.cost || '').trim())
  if (cost === null) throw new Error(tr(lang, 'أدخل سعر شراء صحيحًا بحد أقصى منزلتين عشريتين.', 'Enter a valid purchase cost with at most two decimal places.'))
  const mode = input.mode === 'Full' || input.mode === 'Credit' ? input.mode : 'Partial'
  if (mode === 'Credit') {
    if (cost > 0n && (!seller.sellerName.trim() || !seller.sellerPhone.trim())) throw new Error(tr(lang, 'اسم المورد ورقم هاتفه مطلوبان عند وجود مبلغ آجل.', 'Supplier name and phone are required when a purchase balance remains.'))
    return { ...sellerFields, paymentMode: 'Credit', payments: [] }
  }
  // A zero-cost full purchase records no payment rows and no cash transaction.
  if (mode === 'Full' && cost === 0n) return { ...sellerFields, paymentMode: 'Full' }
  if (mode === 'Full' && !input.split) {
    const method = input.rows[0]?.method || 'Cash'
    if (!validMethod(method)) throw new Error(tr(lang, 'اختر وسيلة دفع صحيحة.', 'Choose a valid payment method.'))
    return { ...sellerFields, paymentMode: 'Full', paymentMethod: method }
  }
  const rows = paidRows(input.rows, lang)
  const total = rows.reduce((sum, row) => sum + row.amount, 0n)
  if (mode === 'Full') {
    if (!rows.length || total !== cost) throw new Error(tr(lang, 'يجب أن يساوي مجموع توزيع الدفع سعر الشراء بالكامل.', 'Split payment allocations must add up to the full purchase cost.'))
    return { ...sellerFields, paymentMode: 'Full', payments: rows.map(toPayment) }
  }
  if (!rows.length || total <= 0n) throw new Error(tr(lang, 'الدفع الجزئي يحتاج إلى دفعة موجبة واحدة على الأقل.', 'Partial payment must include at least one positive payment.'))
  if (total >= cost) throw new Error(total === cost
    ? tr(lang, 'الدفع الجزئي يساوي سعر الشراء؛ اختر دفع كامل.', 'The partial payment equals the purchase cost; choose full payment.')
    : tr(lang, 'إجمالي الدفعات لا يمكن أن يتجاوز سعر الشراء.', 'Initial payments cannot exceed the purchase cost.'))
  if (!seller.sellerName.trim() || !seller.sellerPhone.trim()) throw new Error(tr(lang, 'اسم المورد ورقم هاتفه مطلوبان عند وجود مبلغ آجل.', 'Supplier name and phone are required when a purchase balance remains.'))
  return { ...sellerFields, paymentMode: 'Partial', payments: rows.map(toPayment) }
}

/**
 * Build the ProductWriteRequest body. Creation (includePurchase) sends entryType and a stable
 * operationId once per physical phone; identical retries resolve to the same phone. Updates
 * carry seller metadata only and never touch recorded acquisition payments.
 */
export function productPayload(data: FormData, includePurchase = true, lang: Lang = 'ar'): Row {
  const entryType = readValue(data, 'entryType') || 'NewPurchase'
  const imei1 = readValue(data, 'imei1').trim()
  const imei2 = readValue(data, 'imei2').trim()
  if (includePurchase && imei1 && imei2 && imei1 === imei2) throw new Error(tr(lang, 'IMEI 1 وIMEI 2 يجب أن يكونا مختلفين.', 'IMEI 1 and IMEI 2 must be different.'))
  const seller: SellerDetails = { sellerName: readValue(data, 'sellerName'), sellerPhone: readValue(data, 'sellerPhone'), sellerNationalId: readValue(data, 'sellerNationalId') }
  const acquisition = includePurchase
    ? buildAcquisition({
        lang,
        entryType,
        mode: readValue(data, 'initialPaymentMode'),
        split: readValue(data, 'initialPaymentSplit') === '1',
        cost: readValue(data, 'purchasePrice'),
        rows: [1, 2, 3, 4].map(index => ({
          method: readValue(data, index === 1 ? 'initialPaymentMethod' : `initialPaymentMethod${index}`),
          amountText: readValue(data, index === 1 ? 'initialPaymentAmount' : `initialPaymentAmount${index}`),
        })),
        seller,
      })
    : { ...seller }
  const shared = {
    brand: readValue(data, 'brand'), model: readValue(data, 'model'), condition: readValue(data, 'condition'),
    storageGB: Number(readValue(data, 'storageGB')), sellingPrice: Number(readValue(data, 'sellingPrice')),
    batteryHealth: readNumber(data, 'batteryHealth'), color: readValue(data, 'color'), notes: readValue(data, 'notes'),
  }
  if (!includePurchase) {
    const purchase = readValue(data, 'purchasePrice')
    return {
      ...shared,
      ...(purchase ? { purchasePrice: Number(purchase), isTaxExempt: readValue(data, 'isTaxExempt') === '' ? null : readValue(data, 'isTaxExempt') === 'true', imei1: readValue(data, 'imei1') || null, imei2: readValue(data, 'imei2') || null } : {}),
      acquisition,
    }
  }
  return {
    ...shared,
    purchasePrice: Number(readValue(data, 'purchasePrice')),
    isTaxExempt: readValue(data, 'isTaxExempt') === 'true',
    imei1: readValue(data, 'imei1') || null,
    imei2: readValue(data, 'imei2') || null,
    entryType,
    operationId: readValue(data, 'operationId') || crypto.randomUUID(),
    ...(acquisition ? { acquisition } : {}),
  }
}
