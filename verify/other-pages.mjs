import { createRequire } from 'node:module'
process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/s11-playwright-browsers'
const require = createRequire('/usr/local/lib/node_modules/')
const { chromium } = require('playwright')
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4180'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const errors = []
page.on('pageerror', e => errors.push(e.message))
for (const url of [`${BASE}/stage/ops/`, `${BASE}/stage/ops/chunk-trials.html`, `${BASE}/stage/ops/desk.html`, `${BASE}/`]) {
  errors.length = 0
  const resp = await page.goto(url, { waitUntil: 'networkidle' })
  await new Promise(r => setTimeout(r, 400))
  const title = await page.title()
  const appChildren = await page.evaluate(() => document.body.children.length)
  console.log(url, '->', resp.status(), '| title:', title, '| body children:', appChildren, '| errors:', errors.slice(0, 3))
}
await browser.close()
