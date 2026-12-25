// Browser regression checks use synthetic API fixtures only inside this test.
// The application continues to use the real API; no fixtures ship in src/.
// Set PLAYWRIGHT_MODULE to an installed Playwright module if it is not local.
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright')
const base = process.env.REVIEW_BASE_URL || 'http://127.0.0.1:5174'
const artifacts = process.env.REVIEW_ARTIFACTS || '/tmp/icon-redesign-review'
await fs.mkdir(artifacts, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox'] })
const failures = [], checks = [], requests = []
const id = '3a4ba5e6-4d2f-4565-b4e0-5e1a5994e2c8'
const timestamp = '2026-11-10T10:00:00Z'
const products = [
  { id, brand: 'Apple', model: 'iPhone 16 Pro', condition: 'Used', storageGB: 256, batteryHealth: 96, color: 'Desert Titanium', sellingPrice: 49500, status: 'Available', createdAtUtc: timestamp },
  { id: 'second-device', brand: 'Samsung', model: 'Galaxy S25 Ultra', condition: 'New', storageGB: 512, batteryHealth: null, color: 'Titanium Gray', sellingPrice: 61000, status: 'Available', createdAtUtc: timestamp },
  { id: 'third-device', brand: 'Apple', model: 'iPhone 15', condition: 'Used', storageGB: 128, batteryHealth: 91, color: 'Blue', sellingPrice: 29500, status: 'Sold', createdAtUtc: timestamp },
]
const customerRequests = [{ id, customerName: 'عميل تجريبي', customerPhone: '01000000000', brand: 'Apple', models: ['iPhone 16 Pro'], preferredCondition: 'Used', preferredStorageGB: 256, minimumBudget: 35000, maximumBudget: 50000, status: 'Active', createdAtUtc: timestamp }]
const payments = [{ id: 'payment-one', paymentMethod: 'Cash', amount: 20000, createdAtUtc: timestamp }, { id: 'payment-two', paymentMethod: 'InstaPay', amount: 29500, createdAtUtc: timestamp }]
const sales = [{ id, productId: id, buyerName: 'عميل تجريبي', buyerPhone: '01000000000', actualSalePrice: 49500, status: 'Completed', soldAtUtc: timestamp, payments }]
const commissions = [{ id, deviceDescription: 'iPhone 16 Pro referral', personName: 'Test customer', amount: 1500, status: 'Active', createdAtUtc: timestamp, payments: [{ ...payments[0], amount: 1500 }] }]
const expenses = [{ id, description: 'مستلزمات المتجر', amount: 450, paymentMethod: 'Cash', expenseDate: '2026-11-10', status: 'Active', createdAtUtc: timestamp }]
const employees = [{ id, userName: 'team.member', isEnabled: true }, { id: 'other', userName: 'second.member', isEnabled: false }]
const summary = { startDate: '2026-11-10', endDate: '2026-11-10', salesIncome: 49500, commissionIncome: 1500, expensesTotal: 450, salesRefunds: 0, commissionRefunds: 0, expenseReversals: 0, grossIncome: 51000, netRecordedMovement: 50550, breakdownByPaymentMethod: [{ paymentMethod: 'Cash', netRecordedMovement: 21050 }, { paymentMethod: 'InstaPay', netRecordedMovement: 29500 }] }
const pageData = items => ({ items, totalCount: items.length, pageNumber: 1, pageSize: 20 })
let rejectLogin = false, forceListError = false, emptyList = false
const jwt = `header.${Buffer.from(JSON.stringify({ role: 'Owner' })).toString('base64url')}.signature`

async function setup({ lang = 'ar', role = 'Owner', authenticated = true, mobile = false } = {}) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 } })
  await context.addInitScript(({ lang, role, authenticated }) => {
    localStorage.setItem('icon_lang', lang)
    if (authenticated) { sessionStorage.setItem('icon_token', 'browser-test-token'); sessionStorage.setItem('icon_user', JSON.stringify({ name: 'Review User', role })) }
  }, { lang, role, authenticated })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => failures.push(`Runtime: ${error.message}`))
  await page.route('**/backend/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), endpoint = url.pathname.replace('/backend', '')
    const body = req.postDataJSON()
    requests.push({ endpoint, method: req.method(), params: Object.fromEntries(url.searchParams), body })
    const fulfill = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })
    if (endpoint === '/api/auth/login') return rejectLogin ? fulfill({ title: 'Unauthorized' }, 401) : fulfill({ accessToken: jwt, tokenType: 'Bearer' })
    if (req.method() !== 'GET') return fulfill({ id, confirmation: 'Request received' })
    if (forceListError && endpoint === '/api/products') return fulfill({ detail: 'Test service unavailable' }, 503)
    if (endpoint === '/api/products') return fulfill(pageData(emptyList ? [] : products))
    if (endpoint === '/api/customer-requests') return fulfill(pageData(customerRequests))
    if (endpoint === '/api/employees') return fulfill(employees)
    if (endpoint === '/api/sales') return fulfill(pageData(sales))
    if (endpoint === '/api/commissions') return fulfill(pageData(commissions))
    if (endpoint === '/api/expenses') return fulfill(pageData(expenses))
    if (endpoint.includes('daily-collections')) return fulfill({ date: '2026-11-10', cashTotal: 21050, instaPayTotal: 29500, electronicWalletTotal: 0, grandTotal: 50550 })
    if (endpoint.includes('collections-breakdown')) return fulfill({ ...pageData([{ sourceType: 'Sale', sourceId: id, productBrand: 'Apple', productModel: 'iPhone 16 Pro', totalAmount: 49500, cashAmount: 20000, instaPayAmount: 29500, electronicWalletAmount: 0, transactionDateUtc: timestamp }]), totals: { cash: 20000, instaPay: 29500, electronicWallet: 0, total: 49500 } })
    if (endpoint.includes('expenses-breakdown')) return fulfill({ ...pageData(expenses.map(item => ({ ...item, transactionId: id, transactionType: 'Expense', transactionDateUtc: timestamp }))), totalExpenses: 450 })
    if (endpoint.includes('transactions')) return fulfill(pageData([{ transactionId: id, transactionType: 'SaleIncome', sourceId: id, paymentMethod: 'Cash', amount: 20000, transactionDateUtc: timestamp }]))
    if (endpoint.startsWith('/api/financials/')) {
      if (endpoint.endsWith('overview')) { assert.ok(url.searchParams.has('startDate')); assert.ok(url.searchParams.has('endDate')); assert.ok(!url.searchParams.has('PageNumber')) }
      if (endpoint.endsWith('monthly')) { assert.ok(url.searchParams.has('year')); assert.ok(url.searchParams.has('month')) }
      return fulfill(summary)
    }
    if (endpoint.endsWith('/matches')) return fulfill(pageData(products.map(p => ({ ...p, productId: p.id, matchScore: 9 }))))
    if (endpoint.endsWith('/matching-requests')) return fulfill(pageData(customerRequests.map(r => ({ ...r, customerRequestId: r.id, matchScore: 9 }))))
    for (const [key, records] of [['products', products], ['customer-requests', customerRequests], ['sales', sales], ['commissions', commissions], ['expenses', expenses]]) if (endpoint.startsWith(`/api/${key}/`)) return fulfill(records[0])
    failures.push(`Unexpected API route: ${endpoint}`)
    return fulfill({ detail: 'Unexpected test route' }, 404)
  })
  return { context, page }
}
async function checkLayout(page, label) {
  await page.locator('.skeleton-row').first().waitFor({ state: 'hidden' })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
  assert.equal(overflow, false, `Body overflow: ${label}`)
  assert.ok(await page.locator('h1, .auth-card h2').first().isVisible(), `Heading: ${label}`)
  checks.push(label)
  console.log(`PASS ${label}`)
}
async function navigate(page, label, mobile) {
  if (mobile) await page.getByRole('button', { name: /فتح القائمة|Open navigation/ }).click()
  await page.locator('.nav-item').filter({ hasText: label }).click()
  await page.locator('.skeleton-row').first().waitFor({ state: 'hidden' })
}
const labels = {
  ar: ['نظرة عامة', 'المخزون', 'طلبات العملاء', 'المبيعات', 'العمولات', 'المصروفات', 'التقارير المالية', 'الموظفون', 'الإعدادات'],
  en: ['Overview', 'Inventory', 'Customer requests', 'Sales', 'Commissions', 'Expenses', 'Financial reports', 'Employees', 'Settings'],
}
try {
  for (const lang of ['ar', 'en']) for (const mobile of [false, true]) {
    const { context, page } = await setup({ lang, mobile })
    await page.goto(base)
    await checkLayout(page, `${lang}/${mobile ? 'mobile' : 'desktop'}/dashboard`)
    if (!mobile) await page.screenshot({ path: path.join(artifacts, `dashboard-${lang}.png`), fullPage: true })
    for (const [i, label] of labels[lang].entries()) {
      if (!i) continue
      await navigate(page, label, mobile)
      await checkLayout(page, `${lang}/${mobile ? 'mobile' : 'desktop'}/${i}`)
      if (i === 6) {
        for (const tab of await page.getByRole('tab').all()) {
          await tab.click()
          await page.locator('.skeleton-row').first().waitFor({ state: 'hidden' })
          await checkLayout(page, `${lang}/${mobile ? 'mobile' : 'desktop'}/report/${await tab.innerText()}`)
          if (['tab-overview', 'tab-daily', 'tab-monthly', 'tab-dailyCollections'].includes(await tab.getAttribute('id'))) assert.equal(await page.locator('.report-metrics .stat').count(), 4)
          if (!mobile && (await tab.getAttribute('id')) === 'tab-overview') await page.screenshot({ path: path.join(artifacts, `financials-${lang}.png`), fullPage: true })
        }
      }
      if (i !== 6 && i !== 8) {
        await page.locator('.page-actions .primary').click()
        await page.getByRole('dialog').waitFor()
        const modalOverflow = await page.getByRole('dialog').evaluate(el => el.scrollWidth > el.clientWidth + 1)
        assert.equal(modalOverflow, false, `Modal overflow ${lang}/${mobile}/${label}`)
        if (i === 3 && !mobile) await page.screenshot({ path: path.join(artifacts, `sale-form-${lang}.png`), fullPage: true })
        await page.keyboard.press('Escape')
        await page.getByRole('dialog').waitFor({ state: 'hidden' })
      }
      if (i === 1) await page.screenshot({ path: path.join(artifacts, `inventory-${lang}-${mobile ? 'mobile' : 'desktop'}.png`), fullPage: true })
    }
    await context.close()
  }
  // Verify actual form payloads, detail route mapping, matching, and validation behavior.
  const { context, page } = await setup({ lang: 'en' })
  await page.goto(base)
  await navigate(page, 'Inventory', false)
  await page.locator('.row-actions .ghost').first().click()
  await page.getByRole('dialog').getByText('iPhone 16 Pro', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await navigate(page, 'Customer requests', false)
  await page.locator('.row-actions .ghost').first().click()
  await page.getByRole('dialog').getByText('عميل تجريبي', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.row-actions .ghost').nth(1).click()
  await page.getByRole('dialog').getByText('iPhone 16 Pro', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await navigate(page, 'Sales', false)
  await page.locator('.page-actions .primary').click()
  await page.locator('[name=productId]').fill(id)
  await page.locator('[name=actualSalePrice]').fill('100.25')
  await page.locator('[name=paymentAmount]').fill('60.10')
  await page.locator('[name=paymentAmount2]').fill('40.15')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const sale = requests.findLast(r => r.endpoint === '/api/sales' && r.method === 'POST')
  assert.equal(sale.body.actualSalePrice, 100.25)
  assert.deepEqual(sale.body.payments.map(p => p.amount), [60.1, 40.15])
  await page.locator('.text-danger').first().click()
  assert.equal(await page.getByRole('button', { name: 'Confirm cancellation', exact: true }).isDisabled(), true)
  await page.locator('[name=reason]').fill('Test confirmed refund')
  await page.locator('[name=confirmed]').check()
  await page.getByRole('button', { name: 'Confirm cancellation', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const cancellation = requests.findLast(r => r.endpoint.endsWith('/cancel'))
  assert.equal(cancellation.body.refundConfirmed, true)
  assert.equal('reversalConfirmed' in cancellation.body, false)
  checks.push('sale exact-cent allocation + explicit refund confirmation + strict payload')
  await context.close()
  // Employee navigation and dashboard must not request owner finance endpoints.
  const start = requests.length
  const employee = await setup({ role: 'Employee', lang: 'en', mobile: true })
  await employee.page.goto(base)
  await checkLayout(employee.page, 'employee dashboard')
  assert.equal(requests.slice(start).some(r => r.endpoint.startsWith('/api/financials')), false)
  await employee.page.getByRole('button', { name: 'Open navigation' }).click()
  assert.equal(await employee.page.locator('.nav-item').count(), 4)
  await employee.page.keyboard.press('Escape')
  await navigate(employee.page, 'Inventory', true)
  assert.equal(await employee.page.locator('.page-actions .primary').count(), 0)
  await navigate(employee.page, 'Settings', true)
  assert.equal(await employee.page.locator('[name=currentPassword]').count(), 0)
  checks.push('employee permissions and no finance fetch')
  await employee.context.close()
  // Login failure stays visible; successful login reads accessToken.
  const login = await setup({ authenticated: false, lang: 'en' })
  await login.page.goto(base)
  await login.page.screenshot({ path: path.join(artifacts, 'login-en.png'), fullPage: true })
  await login.page.getByLabel('Username', { exact: true }).fill('test.owner')
  await login.page.getByLabel('Password', { exact: true }).fill('test-password')
  rejectLogin = true
  await login.page.getByRole('button', { name: 'Enter workspace' }).click()
  await login.page.getByRole('alert').waitFor()
  rejectLogin = false
  await login.page.getByRole('button', { name: 'Enter workspace' }).click()
  await login.page.locator('.sidebar').waitFor()
  checks.push('login 401 feedback and accessToken session')
  await login.context.close()
  for (const lang of ['ar', 'en']) {
    const publicView = await setup({ authenticated: false, lang, mobile: true })
    await publicView.page.goto(`${base}/?public=1`)
    await checkLayout(publicView.page, `public ${lang} mobile`)
    await publicView.page.screenshot({ path: path.join(artifacts, `public-${lang}-mobile.png`), fullPage: true })
    assert.equal(await publicView.page.locator('.sidebar').count(), 0)
    await publicView.page.locator('[name=name]').fill('Test customer')
    await publicView.page.locator('[name=phone]').fill('01000000000')
    await publicView.page.locator('[type=submit]').click()
    await publicView.page.locator('.public-confirmation').waitFor()
    checks.push(`public ${lang} submission`)
    await publicView.context.close()
  }
  // Errors must stay distinct from an empty list.
  const states = await setup({ lang: 'en' })
  await states.page.goto(base)
  forceListError = true
  await navigate(states.page, 'Inventory', false)
  await states.page.getByRole('alert').waitFor()
  assert.ok((await states.page.getByRole('alert').innerText()).includes('Test service unavailable'))
  forceListError = false; emptyList = true
  await states.page.getByRole('button', { name: 'Try again', exact: true }).click()
  await states.page.getByText('No inventory yet', { exact: true }).waitFor()
  checks.push('separate error, retry, and empty states')
  await states.context.close()
  emptyList = false
  // Real app layouts at small-phone and tablet breakpoints, in both directions.
  for (const lang of ['ar', 'en']) {
    const responsive = await setup({ lang })
    await responsive.page.goto(base)
    for (const width of [320, 768, 1024]) {
      await responsive.page.setViewportSize({ width, height: 1000 })
      for (const label of labels[lang]) {
        await navigate(responsive.page, label, width <= 760)
        await checkLayout(responsive.page, `${lang}/${width}px/${label}`)
        if (label === labels[lang][1]) {
          await responsive.page.locator('.product-tools summary').click()
          await checkLayout(responsive.page, `${lang}/${width}px/device-management`)
          await responsive.page.locator('.product-tools summary').click()
        }
      }
    }
    await responsive.context.close()
  }
} catch (error) {
  failures.push(error.stack || String(error))
} finally {
  await browser.close()
}
const result = { checks: checks.length, passed: checks, failures, apiCalls: requests.length, artifacts, note: 'Synthetic browser fixtures; no live authenticated API writes.' }
await fs.writeFile(path.join(artifacts, 'results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
if (failures.length) process.exitCode = 1
