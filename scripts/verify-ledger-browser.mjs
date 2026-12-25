import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
// Run against a local dev server and an isolated Chrome profile with remote debugging.
const browserUrl = process.env.LEDGER_BROWSER_URL || 'http://127.0.0.1:9333'
const appUrl = process.env.LEDGER_APP_URL || 'http://127.0.0.1:5175/'
const target = await (await fetch(`${browserUrl}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }))
let sequence = 0
const pending = new Map()
ws.addEventListener('message', ({ data }) => { const message = JSON.parse(data); if (message.id) { const task = pending.get(message.id); pending.delete(message.id); message.error ? task.reject(message.error) : task.resolve(message.result) } })
function send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })) }) }
async function evaluate(expression) { const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails)); return result.result.value }
async function wait(expression) { for (let i = 0; i < 100; i++) { if (await evaluate(`Boolean(${expression})`)) return; await new Promise(resolve => setTimeout(resolve, 100)) } throw Error(`Timed out: ${expression}`) }
const bootstrap = `
(()=>{
sessionStorage.setItem('icon_token', 'fixture-token'); sessionStorage.setItem('icon_user', JSON.stringify({name:'Test Owner',role:'Owner'})); localStorage.setItem('icon_lang','ar');
window.requests=[]; window.failLedger=false; window.emptyLedger=false;
const realFetch=window.fetch;
window.fetch=async (input, options)=>{
 const url=new URL(String(input),location.href); if(!url.pathname.startsWith('/backend'))return realFetch(input,options);
 window.requests.push(url.pathname+url.search);
 let data={items:[],totalCount:0};
 if(url.pathname.includes('/financials/overview') || url.pathname.includes('/financials/monthly')) data={purchasePayments:49000,netRecordedMovement:-49000,breakdownByPaymentMethod:[{paymentMethod:'Cash',purchasePayments:49000,netRecordedMovement:-49000}]};
 if(url.pathname.includes('/financials/transactions')) {
  if(window.failLedger)return new Response(JSON.stringify({message:'اختبار تعذر الاتصال'}),{status:500});
  const type=url.searchParams.get('TransactionType');
  const rows=type==='TransferOut'?[{transactionId:'transfer-out',transactionType:'TransferOut',sourceId:'shared-transfer',paymentMethod:'Cash',amount:500,transactionDateUtc:'2026-11-25T10:00:00Z'}]:[15500,33500].map((amount,i)=>({transactionId:'payment-'+i,transactionType:'PurchasePayment',sourceId:'acquisition-'+i,productId:'phone-'+i,deviceDescription:'Test phone '+i,paymentMethod:'Cash',amount,transactionDateUtc:'2026-11-25T10:00:00Z'}));
  data={items:window.emptyLedger?[]:rows,pagination:{totalCount:window.emptyLedger?0:22}};
 }
 if(url.pathname.endsWith('/acquisition'))data={id:'acquisition-0',productId:'phone-0',sellerName:'مورد الاختبار',purchasePrice:20000,paidAmount:15500,payments:[{amount:15500,paymentMethod:'Cash'}]};
 if(url.pathname.includes('/payment-transfers/'))data={id:'shared-transfer',fromMethod:'Cash',toMethod:'ElectronicWallet',amount:500};
 return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
};
})();`
try {
await send('Page.enable')
await send('Page.addScriptToEvaluateOnNewDocument', { source: bootstrap })
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
await send('Page.navigate', { url:appUrl })
await wait("document.querySelector('.nav-item')")
await evaluate("[...document.querySelectorAll('.nav-item')].find(b=>b.textContent.includes('التقارير المالية')).click()")
await wait("document.querySelector('.payment-method-detail .movement-link')")
// Preserve a selected reporting date in the drill-down.
await evaluate(`(()=>{const inputs=[...document.querySelectorAll('input[type=date]')]; for(const el of inputs){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'2026-11-25');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}})()`)
await wait("document.querySelector('.payment-method-detail .movement-link')")
await evaluate("document.querySelector('.payment-method-detail .movement-link').click()")
await wait("document.querySelectorAll('.ledger-card').length===2")
assert.match(await evaluate('document.body.innerText'), /−15,500/)
assert.match(await evaluate('document.body.innerText'), /−33,500/)
const request = await evaluate("window.requests.filter(r=>r.includes('/financials/transactions')).at(-1)")
for(const pair of ['StartDate=2026-11-25','EndDate=2026-11-25','PaymentMethod=Cash','TransactionType=PurchasePayment']) assert.ok(request.includes(pair),request)
await evaluate("document.querySelector('.ledger-card button').click()")
await wait("document.querySelector('[role=dialog]')?.textContent.includes('مورد الاختبار')")
assert.ok((await evaluate('window.requests.at(-1)')).endsWith('/products/phone-0/acquisition'))
await evaluate("document.querySelector('[role=dialog] .icon-button').click()")
await evaluate("document.querySelector('.pagination .next').click()")
await wait("window.requests.some(r=>r.includes('PageNumber=2')&&r.includes('/financials/transactions')) && document.querySelectorAll('.ledger-card').length===2")
await evaluate("document.querySelector('.ledger-return button').click()")
await wait("document.querySelector('.payment-method-detail .movement-link')")
assert.deepEqual(await evaluate("[...document.querySelectorAll('input[type=date]')].map(el=>el.value)"),['2026-11-25','2026-11-25'])
await send('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:true})
assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true)
await evaluate("document.querySelector('.payment-method-detail .movement-link').click()")
await wait("document.querySelectorAll('.ledger-card').length===2")
assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true)
writeFileSync('/tmp/icon-ledger-mobile.png',Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})).data,'base64'))
await evaluate(`(()=>{const el=document.querySelector('select[value]') || [...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='TransferOut'));el.value='TransferOut';el.dispatchEvent(new Event('change',{bubbles:true}));})()`)
await wait("document.querySelector('.ledger-card')?.textContent.includes('تحويلات صادرة')")
await evaluate("document.querySelector('.ledger-card button').click()")
await wait("document.querySelector('.ledger-transfer')")
assert.match(await evaluate("document.querySelector('.ledger-transfer').textContent"), /محفظة إلكترونية/)
await evaluate("document.querySelector('[role=dialog] .icon-button').click()")
await evaluate("window.failLedger=true; [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='تحديث').click()")
await wait("document.body.innerText.includes('اختبار تعذر الاتصال')")
await evaluate("window.failLedger=false; [...document.querySelectorAll('button')].find(b=>b.textContent.includes('إعادة المحاولة')).click()")
await wait("document.querySelector('.ledger-card')")
await evaluate("window.emptyLedger=true; [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='تحديث').click()")
await wait("document.body.innerText.includes('لا توجد نتائج مطابقة')")
console.log('Browser checks passed: purchases, method/date filters, original purchase and transfer, pagination, return, 375px overflow, error/retry, empty state.')
} finally { ws.close(); await fetch(`${browserUrl}/json/close/${target.id}`) }
