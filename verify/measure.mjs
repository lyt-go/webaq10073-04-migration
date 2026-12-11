import { createRequire } from 'node:module'
process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/s11-playwright-browsers'
const require = createRequire('/usr/local/lib/node_modules/')
const { chromium } = require('playwright')
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5180/stage/ops/audit-lab.html', { waitUntil: 'networkidle' })
await page.fill('#registration', 'MEASURE')
await page.check('#detail')
await page.click('[data-testid=capture-submit]')
await page.waitForFunction(() => (document.querySelector('[data-testid=capture-status]')?.textContent || '').includes('已保存'))
const rows = await page.evaluate(() => {
  const ev = window.auditLab.readLedger().evidence.at(-1)
  return ev.resources.map(r => ({ path: new URL(r.url).pathname, transfer: r.transferred, body: r.body, init: r.initiator }))
})
console.table(rows)
console.log('sum transfer', rows.reduce((s, r) => s + r.transfer, 0))
// Also raw fetch timing detail for manifest
const detail = await page.evaluate(async () => {
  const entries = performance.getEntriesByType('resource').filter(e => e.name.includes('audit-build-manifest'))
  return entries.map(e => ({ name: new URL(e.name).pathname, transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize, duration: Math.round(e.duration) }))
})
console.log(detail)
await browser.close()
