import { createRequire } from 'node:module'
process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/s11-playwright-browsers'
const require = createRequire('/usr/local/lib/node_modules/')
const { chromium } = require('playwright')

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5180'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const errors = []
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

const requests = []
page.on('request', r => requests.push(r.url()))

await page.goto(`${BASE}/stage/ops/audit-lab.html`, { waitUntil: 'networkidle' })
console.log('badge:', await page.textContent('[data-testid=release-badge]'))
await page.fill('#registration', 'SMOKE-1')
await page.check('#detail')
await page.click('[data-testid=capture-submit]')
await page.waitForFunction(() => {
  const s = document.querySelector('[data-testid=capture-status]')?.textContent || ''
  return s.includes('已保存') || s.includes('失败') || s.includes('错配')
}, { timeout: 15000 })
console.log('status:', await page.textContent('[data-testid=capture-status]'))
const ledger = await page.evaluate(() => window.auditLab.readLedger())
console.log('evidence count:', ledger.evidence.length)
const ev = ledger.evidence.at(-1)
console.log('valid:', ev.valid, 'consistent:', ev.release?.consistent)
console.log('pin:', JSON.stringify({ prefix: ev.release?.prefix, page: ev.release?.pageEntryFile, target: ev.release?.targetEntryFile, mv: ev.release?.manifestVersion, mm: ev.release?.mismatches }, null, 0))
console.log('transferred:', ev.transferred, 'resources:', ev.resources.length)
console.log('resource paths:', ev.resources.map(r => new URL(r.url).pathname))
const rootReqs = requests.filter(u => { const p = new URL(u).pathname; return !p.startsWith('/stage/ops/') && new URL(u).origin === BASE })
console.log('SAME-ORIGIN NON-STAGE REQUESTS:', rootReqs)
console.log('errors:', errors)
await browser.close()
