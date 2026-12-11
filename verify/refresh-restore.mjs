import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/s11-playwright-browsers'
const require = createRequire('/usr/local/lib/node_modules/')
const { chromium } = require('playwright')

const PORT = 5182
const BASE = `http://127.0.0.1:${PORT}`
const server = spawn(process.execPath, ['/workspace/frontend/scripts/serve-releases.mjs', '/workspace/frontend/dist', String(PORT)], { stdio: 'ignore' })
await new Promise(r => setTimeout(r, 1200))

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext()
const page = await context.newPage()
const errors = []
page.on('pageerror', e => errors.push(e.message))

try {
  // 1) 深链接打开并采集
  await page.goto(`${BASE}/stage/ops/audit-lab.html?reg=REFRESH-1&target=graph&detail=1`, { waitUntil: 'networkidle' })
  await page.click('[data-testid=capture-submit]')
  await page.waitForFunction(() => /已保存/.test(document.querySelector('[data-testid=capture-status]')?.textContent || ''), null, { timeout: 20000 })
  const evId = await page.evaluate(() => window.auditLab.readLedger().evidence.at(-1).id)
  console.log('captured', evId)

  // 2) 不带任何查询参数的“干净深链”刷新（模拟用户刷新后地址被规范化/直接重开）
  await page.goto(`${BASE}/stage/ops/audit-lab.html`, { waitUntil: 'networkidle' })
  await page.waitForFunction(id => document.querySelector('#evidence-select')?.value === id, evId, { timeout: 5000 })
  const reg = await page.inputValue('#registration')
  const detail = await page.isChecked('#detail')
  const resultText = await page.textContent('[data-testid=result]')
  console.log('clean reload restores reg =', reg, '| detail =', detail, '| has facts =', resultText.includes('同步 assets/'))
  if (reg !== 'REFRESH-1') throw new Error('表单登记号未从本机状态恢复')
  if (!detail) throw new Error('详情勾选未恢复')
  if (!resultText.includes('同步 assets/')) throw new Error('选中记录的图谱事实未恢复')

  // 3) 普通 reload（当前 URL 已被应用写入 evidence 参数）同样可用
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForFunction(id => document.querySelector('#evidence-select')?.value === id, evId, { timeout: 5000 })
  console.log('reload keeps selection OK')

  if (errors.length) throw new Error('page errors: ' + errors.join(' | '))
  console.log('REFRESH RESTORE OK')
} finally {
  await browser.close()
  server.kill()
}
process.exit(errors.length ? 1 : 0)
