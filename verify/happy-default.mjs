import { createRequire } from 'node:module'
process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/s11-playwright-browsers'
const require = createRequire('/usr/local/lib/node_modules/')
const { chromium } = require('playwright')
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5181'
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext()
const page = await context.newPage()
const errs = []
page.on('pageerror', e => errs.push(e.message))

for (const [name, url, reg] of [['stage', `${BASE}/stage/ops/audit-lab.html`, 'HAPPY-STAGE'], ['root', `${BASE}/audit-lab.html`, 'HAPPY-ROOT']]) {
  await page.goto(url, { waitUntil: 'networkidle' })
  // 完全使用页面默认值（上限 20000），只填登记号
  await page.fill('#registration', reg)
  await page.check('#detail')
  await page.click('[data-testid=capture-submit]')
  await page.waitForFunction(() => /已保存|失败|错配/.test(document.querySelector('[data-testid=capture-status]')?.textContent || ''), null, { timeout: 20000 })
  const cap = await page.textContent('[data-testid=capture-status]')
  console.log(`[${name}] capture:`, cap.slice(0, 120))
  // 领取自动生成的待办
  const claim = page.locator('[data-testid=claim-review]').first()
  await claim.waitFor({ timeout: 5000 })
  const rid = await claim.getAttribute('data-review-id')
  await claim.click()
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'claimed', rid)
  // 不修改卡片上限（默认 20000），直接按原选择办理
  await page.click(`[data-review-id="${rid}"] [data-testid=complete-original]`)
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'completed', rid)
  const rs = await page.textContent('[data-testid=review-status]')
  console.log(`[${name}] review:`, rs)
  if (!rs.includes('通过')) throw new Error(`${name} 默认预算下应通过`)
  // 用主签发表单按钮（reviewSelect 已自动选中该复核）
  await page.click('[data-testid=publish-submit]')
  await page.waitForFunction(() => /已签发/.test(document.querySelector('[data-testid=publish-status]')?.textContent || ''), null, { timeout: 5000 })
  const ps = await page.textContent('[data-testid=publish-status]')
  console.log(`[${name}] publish:`, ps)
  const rep = await page.evaluate(() => window.auditLab.readLedger().reports.at(-1))
  console.log(`[${name}] report prefix=${rep.releasePrefix} entry=${rep.entryBuild} fee=${rep.fee} id=${rep.id}`)
}
console.log('pageerrors:', errs)
if (errs.length) process.exit(1)
await browser.close()
console.log('DEFAULT HAPPY PATH OK')
