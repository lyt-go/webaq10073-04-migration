// 产物取证页 /stage/ops/ 迁移与双发布业务场景的端到端核验。
// 自启动 scripts/serve-releases.mjs（dist 同时含根发布与 dist/stage/ops 嵌套发布），
// 用 Playwright 路由模拟“同一嵌套前缀先后返回两版构建清单”的发布切换竞态。
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'

process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/s11-playwright-browsers'
const require = createRequire('/usr/local/lib/node_modules/')
const { chromium } = require('playwright')

const PORT = Number(process.env.PORT ?? 5181)
const BASE = process.env.BASE ?? `http://127.0.0.1:${PORT}`
const ROOT_PAGE = `${BASE}/audit-lab.html`
const STAGE_PAGE = `${BASE}/stage/ops/audit-lab.html`
const DIST = '/workspace/frontend/dist'

let server = null
if (!process.env.USE_EXTERNAL_SERVER) {
  server = spawn(process.execPath, ['/workspace/frontend/scripts/serve-releases.mjs', DIST, String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  server.stdout.on('data', () => {})
  server.stderr.on('data', chunk => process.stderr.write(`[server] ${chunk}`))
}

async function waitForServer(deadline = Date.now() + 15000) {
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/audit-lab.html`)
      if (res.ok) return
    } catch { /* retry */ }
    await new Promise(r => setTimeout(r, 200))
  }
  throw new Error('release server did not start')
}
await waitForServer()

const rootManifest = JSON.parse(await readFile(`${DIST}/audit-build-manifest.json`, 'utf8'))
const stageManifestText = await readFile(`${DIST}/stage/ops/audit-build-manifest.json`, 'utf8')
const stageManifest = JSON.parse(stageManifestText)

const browser = await chromium.launch({ headless: true })
const results = []
async function scenario(name, fn) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', err => pageErrors.push(err.message))
  const requests = []
  page.on('request', req => requests.push({ url: req.url(), method: req.method(), ts: Date.now() }))
  try {
    await fn({ context, page, requests, pageErrors })
    if (pageErrors.length) throw new Error(`页面未捕获异常: ${pageErrors.join(' | ')}`)
    results.push([name, true, ''])
    console.log(`\n✅ ${name}`)
  } catch (error) {
    results.push([name, false, error.message])
    console.log(`\n❌ ${name}\n   ${error.message}`)
  } finally {
    await context.close()
  }
}

function assert(cond, message) {
  if (!cond) throw new Error(message)
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function ledger(page) {
  return page.evaluate(() => window.auditLab.readLedger())
}
async function waitStatus(page, pattern, timeout = 20000) {
  await page.waitForFunction(re => {
    const text = document.querySelector('[data-testid=capture-status]')?.textContent ?? ''
    return new RegExp(re).test(text)
  }, pattern, { timeout })
}
async function waitReviewStatus(page, pattern, timeout = 10000) {
  await page.waitForFunction(re => {
    const text = document.querySelector('[data-testid=review-status]')?.textContent ?? ''
    return new RegExp(re).test(text)
  }, pattern, { timeout })
}
async function waitPublishStatus(page, pattern, timeout = 10000) {
  await page.waitForFunction(re => {
    const text = document.querySelector('[data-testid=publish-status]')?.textContent ?? ''
    return new RegExp(re).test(text)
  }, pattern, { timeout })
}
async function configureCapture(page, { reg, target = 'graph', detail = true } = {}) {
  if (reg) await page.fill('#registration', reg)
  if (target) await page.selectOption('#target', target)
  const checked = await page.isChecked('#detail')
  if (detail && !checked) await page.check('#detail')
  if (!detail && checked) await page.uncheck('#detail')
}
async function runCapture(page, opts) {
  await configureCapture(page, opts)
  await page.click('[data-testid=capture-submit]')
}
function sameOriginPath(url) {
  const u = new URL(url)
  return u.origin === BASE ? u.pathname : null
}
function requestsOutsidePrefix(requests, prefix) {
  return requests
    .map(r => sameOriginPath(r.url))
    .filter(p => p !== null && !p.startsWith(prefix))
}

// ---------------------------------------------------------------------------
// 场景 1：两个发布位置冷开，首屏与点击后资源都只走各自前缀，互不请求站点根。
// ---------------------------------------------------------------------------
await scenario('S1 嵌套冷开全部资源走 /stage/ops/，零根目录请求；根发布同理', async ({ page, requests }) => {
  await page.goto(STAGE_PAGE, { waitUntil: 'networkidle' })
  const badge = await page.textContent('[data-testid=release-badge]')
  assert(badge.includes('/stage/ops/'), `徽标应显示嵌套前缀，实际：${badge}`)
  await runCapture(page, { reg: 'NET-STAGE', target: 'graph', detail: true })
  await waitStatus(page, /已保存|版本错配/)
  await sleep(300) // 等资源条目落齐
  const outside = requestsOutsidePrefix(requests, '/stage/ops/')
  assert(outside.length === 0, `嵌套页出现前缀外请求：${outside.join(', ')}`)
  const stagePaths = requests.map(r => sameOriginPath(r.url)).filter(Boolean)
  assert(stagePaths.some(p => p.startsWith('/stage/ops/assets/auditLab-')), '首屏入口分块未从 /stage/ops/assets 加载')
  assert(stagePaths.includes('/stage/ops/audit-build-manifest.json'), '清单未从嵌套前缀读取')
  const state = await ledger(page)
  const ev = state.evidence.at(-1)
  assert(ev.valid === true && ev.release?.consistent === true, `嵌套证据应钉版一致：${JSON.stringify(ev.release?.mismatches)}`)
  assert(ev.release.prefix === '/stage/ops/', `前缀应为 /stage/ops/，实际 ${ev.release.prefix}`)
  assert(ev.release.pageEntryFile.includes('auditLab-'), '应记录页面入口分块')
  assert(ev.release.targetEntryFile.includes('graph-'), '应记录图谱入口分块')

  // 根发布冷开 + 采集
  const rootRequests = []
  page.on('request', req => rootRequests.push(req.url()))
  await page.goto(ROOT_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'NET-ROOT', target: 'graph', detail: true })
  await waitStatus(page, /已保存|版本错配/)
  await sleep(300)
  const rootOutside = rootRequests.map(u => sameOriginPath(u)).filter(p => p !== null && !p.startsWith('/'))
  assert(rootOutside.length === 0, `根发布出现非根路径请求：${rootOutside.join(', ')}`)
  assert(rootRequests.map(u => sameOriginPath(u)).includes('/audit-build-manifest.json'), '根发布应读取根清单')
  const rootState = await ledger(page)
  const rootEv = rootState.evidence.at(-1)
  assert(rootEv.release?.prefix === '/', `根发布前缀应为 /，实际 ${rootEv.release?.prefix}`)
  assert(rootEv.release.consistent === true, '根证据应一致')
  assert(rootEv.release.pageEntryFile !== ev.release.pageEntryFile, '两处入口构建哈希应不同')
})

// ---------------------------------------------------------------------------
// 场景 2：同一登记号在两处各签一份；旧报告（含迁移前种子）不被覆盖，列表信息完整。
// ---------------------------------------------------------------------------
await scenario('S2 同登记号两处各签一份，旧报告保留且含签发编号/发布入口/费用', async ({ context, page }) => {
  const KEY = 'bundle-audit-desk:browser-evidence-v1'
  await context.addInitScript((key) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({
        schema: 1,
        evidence: [], reviews: [],
        reports: [{
          id: 'OLD-REPORT-LEGACY-0001', createdAt: '2026-11-01T08:00:00.000Z',
          reviewId: 'old-review', evidenceId: 'old-ev', registration: 'SCAN-OLD-SEED',
          target: 'graph', transferred: 4096, buildEntry: '/assets/graph-legacy.js',
        }],
      }))
    }
  }, KEY)

  async function signAt(url, reg) {
    await page.goto(url, { waitUntil: 'networkidle' })
    await runCapture(page, { reg, target: 'graph', detail: true })
    await waitStatus(page, /已保存/)
    await page.fill('#limit', '100000')
    await page.click('[data-testid=review-submit]')
    await waitReviewStatus(page, /通过/)
    await page.click('[data-testid=publish-submit]')
    await waitPublishStatus(page, /已签发/)
  }

  await signAt(ROOT_PAGE, 'SCAN-DUAL-9')
  const rootReport = (await ledger(page)).reports.at(-1)
  assert(rootReport.releasePrefix === '/', '根报告发布前缀应为 /')
  assert(typeof rootReport.fee === 'number' && rootReport.fee > 0, '根报告应有费用')

  await signAt(STAGE_PAGE, 'SCAN-DUAL-9')
  const stageReport = (await ledger(page)).reports.at(-1)
  assert(stageReport.releasePrefix === '/stage/ops/', '嵌套报告发布前缀应为 /stage/ops/')
  assert(stageReport.id !== rootReport.id, '两份报告签发编号必须不同')
  assert(stageReport.entryBuild !== rootReport.entryBuild, '两份报告的发布入口构建应不同')

  await page.goto(ROOT_PAGE, { waitUntil: 'networkidle' })
  const state = await ledger(page)
  const old = state.reports.find(r => r.id === 'OLD-REPORT-LEGACY-0001')
  assert(old, '迁移前旧报告必须仍在台账中（不得覆盖）')
  assert(old.registration === 'SCAN-OLD-SEED' && old.transferred === 4096, '旧报告字段必须原样保留')
  const dual = state.reports.filter(r => r.registration === 'SCAN-DUAL-9')
  assert(dual.length === 2, `同一登记号应有两份报告，实际 ${dual.length}`)
  const prefixes = dual.map(r => r.releasePrefix).sort()
  assert(JSON.stringify(prefixes) === JSON.stringify(['/', '/stage/ops/']), `两处发布前缀齐全：${prefixes}`)

  const listText = await page.textContent('[data-testid=report-list]')
  assert(listText.includes('OLD-REPORT-LEGACY-0001'), '旧报告应出现在旧报告列表')
  assert(listText.includes(rootReport.id) && listText.includes(stageReport.id), '列表应能查到两份新签发编号')
  assert(listText.includes('发布入口') && listText.includes('费用'), '列表应展示发布入口与费用')
  for (const r of [rootReport, stageReport, old]) {
    const card = page.locator(`[data-testid=report-card][data-report-id="${r.id}"]`)
    assert(await card.count() === 1, `报告卡片应存在：${r.id}`)
  }
  const stageCard = page.locator(`[data-report-id="${stageReport.id}"]`)
  assert((await stageCard.getAttribute('data-release-prefix')) === '/stage/ops/')
  assert(Number(await stageCard.getAttribute('data-fee')) === stageReport.fee)
})

// ---------------------------------------------------------------------------
// 场景 3：清单等待期间经办领取；原版清单迟到且与已加载旧入口一致 -> 按原选择办结签发。
// ---------------------------------------------------------------------------
await scenario('S3 竞态分支一：领取后按原选择办理，原复核继续并签发', async ({ page }) => {
  let resolveHeld
  const held = new Promise(resolve => { resolveHeld = resolve })
  let firstHit = true
  let manifestEntered
  const entered = new Promise(resolve => { manifestEntered = resolve })
  await page.route('**/audit-build-manifest.json', async route => {
    if (route.request().url().includes('/stage/ops/') && firstHit) {
      firstHit = false
      manifestEntered()
      await held
      await route.fulfill({ status: 200, contentType: 'application/json', body: stageManifestText })
    } else {
      await route.continue()
    }
  })

  await page.goto(STAGE_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'SCAN-RACE-A', target: 'graph', detail: true })
  await Promise.race([entered, sleep(8000).then(() => { throw new Error('等待中的清单请求未发出') })])

  const claimBtn = page.locator('[data-testid=claim-review]').first()
  await claimBtn.waitFor({ state: 'visible', timeout: 5000 })
  const aId = await claimBtn.getAttribute('data-review-id')
  assert(aId, '领取按钮应携带复核 id')
  await claimBtn.click()
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'claimed', aId, { timeout: 5000 })

  // 发布切换窗口结束：原版（与已加载入口同版）清单此刻才返回。
  resolveHeld()
  await waitStatus(page, /已保存/)
  const stateAfterA = await ledger(page)
  const evA = stateAfterA.evidence.find(e => e.registration === 'SCAN-RACE-A')
  assert(evA?.release?.consistent === true, '迟到的原版清单应与已加载入口分块同版一致')
  const reviewA = stateAfterA.reviews.find(r => r.id === aId)
  assert(reviewA.status === 'claimed' && reviewA.evidenceId === evA.id, '领取的待办应回填原采集证据')

  // 经办按原选择办理（放宽上限确保通过）。
  await page.fill(`[data-review-id="${aId}"] [data-testid="review-limit-input"]`, '100000')
  await page.click(`[data-review-id="${aId}"] [data-testid="complete-original"]`)
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'completed', aId, { timeout: 5000 })
  await waitReviewStatus(page, /通过/)

  await page.click(`[data-review-id="${aId}"] [data-testid="sign-review"]`)
  await waitPublishStatus(page, /已签发/)

  const state = await ledger(page)
  const doneA = state.reviews.find(r => r.id === aId)
  assert(doneA.status === 'completed' && doneA.resolution === 'original' && doneA.approved === true, 'A 应按原选择办结且通过')
  const report = state.reports.find(r => r.reviewId === aId)
  assert(report, 'A 办结后应签发报告')
  assert(report.releasePrefix === '/stage/ops/' && report.entryBuild === evA.release.pageEntryFile, '报告必须绑定同一发布入口与清单')
  const disposition = await page.evaluate(id => window.auditLab.getReviewDisposition(id), aId)
  assert(disposition.disposition === 'continued' && disposition.reports.length === 1, '经办应查到原复核实际继续')
  const cardText = await page.textContent(`[data-review-id="${aId}"]`)
  assert(cardText.includes('原复核已继续办理') && cardText.includes(report.id), '卡片应显示继续去向与签发编号')
})

// ---------------------------------------------------------------------------
// 场景 4：分支二——新一版完整实采另立复核并交接；原领取被取代、不能再签；
// 新复核办结签发；两种去向都可查询。
// ---------------------------------------------------------------------------
await scenario('S4 竞态分支二：另立复核并交接，原复核不可再签，新复核签发', async ({ page }) => {
  let resolveHeld
  const held = new Promise(resolve => { resolveHeld = resolve })
  let call = 0
  let firstEntered
  const entered = new Promise(resolve => { firstEntered = resolve })
  // 第二份清单模拟“新一版发布”：文件映射不变（分块仍是当前构建），但清单内容版本不同。
  const v2Manifest = JSON.stringify({ ...stageManifest, __releaseVersion: 'race-v2-new-release' })
  await page.route('**/audit-build-manifest.json', async route => {
    if (!route.request().url().includes('/stage/ops/')) return route.continue()
    call += 1
    if (call === 1) {
      firstEntered()
      await held
      return route.fulfill({ status: 200, contentType: 'application/json', body: stageManifestText })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: v2Manifest })
  })

  await page.goto(STAGE_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'SCAN-RACE-B', target: 'graph', detail: true })
  await Promise.race([entered, sleep(8000).then(() => { throw new Error('A 清单请求未发出') })])
  const aId = await page.locator('[data-testid=claim-review]').first().getAttribute('data-review-id')
  await page.click(`[data-review-id="${aId}"] [data-testid="claim-review"]`)
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'claimed', aId)
  resolveHeld()
  await waitStatus(page, /已保存/)

  // 同一前缀上的新一版完整实采（第二次采集，清单返回新版本）。
  await runCapture(page, { reg: 'SCAN-RACE-B', target: 'graph', detail: true })
  await page.waitForFunction(() => window.auditLab.readLedger().evidence.filter(e => e.registration === 'SCAN-RACE-B').length === 2, null, { timeout: 15000 })
  await waitStatus(page, /已保存/)
  const stateB = await ledger(page)
  const [evA, evB] = stateB.evidence.filter(e => e.registration === 'SCAN-RACE-B').sort((x, y) => x.createdAt.localeCompare(y.createdAt))
  assert(evA.release.manifestVersion !== evB.release.manifestVersion, '两次采集应遇到两份不同指纹的清单')
  assert(evB.release.consistent === true && evB.valid === true, '新一版完整实采应自洽有效')

  // 在原复核 A 卡片上选择新一版证据并交接。
  await page.selectOption(`[data-review-id="${aId}"] [data-testid="handover-evidence"]`, evB.id)
  await page.click(`[data-review-id="${aId}"] [data-testid="handover-review"]`)
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'handed_over', aId, { timeout: 5000 })

  const afterHandover = await ledger(page)
  const reviewA = afterHandover.reviews.find(r => r.id === aId)
  assert(reviewA.status === 'handed_over' && reviewA.resolution === 'handover', 'A 应为已交接')
  const bReviewId = reviewA.handoverToReviewId
  assert(bReviewId, 'A 应指向另一笔复核')
  const reviewB2 = afterHandover.reviews.find(r => r.id === bReviewId)
  assert(reviewB2.evidenceId === evB.id && reviewB2.sourceReviewId === aId, '新复核应绑定新一版证据并记录来源')
  assert(reviewA.claim?.superseded === true, '原领取应被标记取代')

  const aCardText = await page.textContent(`[data-review-id="${aId}"]`)
  assert(aCardText.includes('已交接给另一笔复核') && aCardText.includes(bReviewId), 'A 卡片应可查到交接去向')

  // 被取代的领取不能再签：在签发下拉里选 A 并提交。
  await page.selectOption('[data-testid=review-select]', aId)
  await page.click('[data-testid=publish-submit]')
  await waitPublishStatus(page, /交接|取代/)
  const blockedState = await ledger(page)
  assert(!blockedState.reports.some(r => r.reviewId === aId), '原复核 A 不得产生报告')

  // 经办在新复核 B' 上完成预算办理并签发。
  await page.fill(`[data-review-id="${bReviewId}"] [data-testid="review-limit-input"]`, '100000')
  await page.click(`[data-review-id="${bReviewId}"] [data-testid="complete-original"]`)
  await page.waitForFunction(id => document.querySelector(`[data-review-id="${id}"]`)?.dataset.status === 'completed', bReviewId, { timeout: 5000 })
  await page.click(`[data-review-id="${bReviewId}"] [data-testid="sign-review"]`)
  await waitPublishStatus(page, /已签发/)

  const finalState = await ledger(page)
  const reportB = finalState.reports.find(r => r.reviewId === bReviewId)
  assert(reportB, '交接后的新复核应能签发报告')
  assert(reportB.evidenceId === evB.id, '新报告只能采用新一版证据')
  assert(reportB.entryBuild === evB.release.pageEntryFile && reportB.manifestVersion === evB.release.manifestVersion, '新报告入口分块与清单必须同版')
  assert(!finalState.reports.some(r => r.reviewId === aId), 'A 始终没有报告')

  const dispositionA = await page.evaluate(id => window.auditLab.getReviewDisposition(id), aId)
  assert(dispositionA.disposition === 'handed_over' && dispositionA.handoverTo?.id === bReviewId, '接口应回报 A 已交给另一笔')
  // “查看转交的另一笔复核”应把签发选择跳到 B'。
  await page.click(`[data-review-id="${aId}"] [data-testid="goto-handover"]`)
  await sleep(200)
  assert(await page.inputValue('[data-testid=review-select]') === bReviewId, '查看去向应选中新复核')
})

// ---------------------------------------------------------------------------
// 场景 5：两份错版的 200 响应（入口哈希对不上清单）永远不能合成有效证据。
// ---------------------------------------------------------------------------
await scenario('S5 错版 200 清单被判定无效，禁止复核与签发', async ({ page }) => {
  const badManifest = JSON.parse(JSON.stringify(stageManifest))
  badManifest['audit-lab.html'].file = 'assets/auditLab-WRONGVERSION.js'
  badManifest['audit-lab/targets/graph.js'].file = 'assets/graph-WRONGVERSION.js'
  const badBody = JSON.stringify(badManifest)
  await page.route('**/audit-build-manifest.json', route => {
    if (route.request().url().includes('/stage/ops/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: badBody })
    }
    return route.continue()
  })
  await page.goto(STAGE_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'SCAN-BAD-MIX', target: 'graph', detail: true })
  await waitStatus(page, /错配|无效/)
  const state = await ledger(page)
  const ev = state.evidence.at(-1)
  assert(ev.valid === false, '错版证据 valid 必须为 false')
  assert(ev.release?.consistent === false, 'pin 必须不一致')
  assert((ev.release.mismatches ?? []).length >= 2, `应报告至少两项错配，实际 ${JSON.stringify(ev.release.mismatches)}`)
  const optionDisabled = await page.evaluate(id => {
    const opt = [...document.querySelector('#evidence-select').options].find(o => o.value === id)
    return opt ? opt.disabled : 'missing'
  }, ev.id)
  assert(optionDisabled === true, '无效证据不应能在复核下拉中被选中')
  const reviewError = await page.evaluate(id => {
    try { window.auditLab.reviewBudget(id, 100000); return null } catch (e) { return e.message }
  }, ev.id)
  assert(reviewError && /错版|不一致|有效证据/.test(reviewError), `数据层也必须拒绝错版复核，实际：${reviewError}`)
  const after = await ledger(page)
  assert(after.reports.length === 0, '错版证据不得产生任何报告')
  const banner = await page.textContent('[data-testid=invalid-evidence]')
  assert(banner.includes('不能合成有效证据'), '界面应明确提示错版不能合成有效证据')
})

// ---------------------------------------------------------------------------
// 场景 6：深链接刷新恢复选择；再次打开按需详情仍只走当前发布路径。
// ---------------------------------------------------------------------------
await scenario('S6 深链接刷新恢复表单/记录，按需详情重开资源仍在嵌套前缀', async ({ page, requests }) => {
  const deep = `${STAGE_PAGE}?reg=SCAN-DEEP-1&target=graph&detail=1`
  await page.goto(deep, { waitUntil: 'networkidle' })
  assert(await page.inputValue('#registration') === 'SCAN-DEEP-1', '深链接应恢复登记编号')
  assert(await page.inputValue('#target') === 'graph', '深链接应恢复产物入口')
  assert(await page.isChecked('#detail') === true, '深链接应恢复详情勾选')

  await page.click('[data-testid=capture-submit]')
  await waitStatus(page, /已保存/)
  const evId = (await ledger(page)).evidence.at(-1).id
  const urlBeforeReload = page.url()
  assert(urlBeforeReload.includes('evidence='), '采集后 URL 应写入 evidence 深链参数')

  await page.reload({ waitUntil: 'networkidle' })
  assert(await page.inputValue('#registration') === 'SCAN-DEEP-1', '刷新后登记编号仍在')
  assert(await page.isChecked('#detail') === true, '刷新后详情勾选仍在')
  await page.waitForFunction(id => document.querySelector('#evidence-select')?.value === id, evId, { timeout: 5000 })
  const resultText = await page.textContent('[data-testid=result]')
  assert(resultText.includes('同步 assets/') || resultText.includes('按需'), '刷新后应恢复该记录的图谱详情事实')

  const reopenReqs = []
  page.on('request', req => reopenReqs.push(req.url()))
  await page.click('[data-testid=reopen-details]')
  await page.waitForFunction(() => (document.querySelector('[data-testid=detail-reopen]')?.textContent ?? '').includes('按需详情再次打开'), null, { timeout: 15000 })
  await sleep(300)
  const paths = reopenReqs.map(u => sameOriginPath(u)).filter(Boolean)
  assert(paths.some(p => p.includes('audit-build-manifest.json')), '重开详情应重新读取清单')
  const outside = paths.filter(p => !p.startsWith('/stage/ops/'))
  assert(outside.length === 0, `重开详情出现前缀外请求：${outside.join(', ')}`)

  // 带 hash 的深链接也能正常打开。
  await page.goto(`${STAGE_PAGE}?reg=SCAN-HASH-9#reports`, { waitUntil: 'networkidle' })
  assert(await page.inputValue('#registration') === 'SCAN-HASH-9', 'hash 深链参数仍应解析')
  assert(await page.locator('#report-list').count() === 1)
})

// ---------------------------------------------------------------------------
// 场景 7：根发布页面的旧报告列表在嵌套签发后通过 storage/同台账可见（同上下文已在 S2 覆盖）。
// 这里额外验证根页与嵌套页在同一上下文交替导航时台账连续、无覆盖写。
// ---------------------------------------------------------------------------
await scenario('S7 根/嵌套交替导航后台账追加而非覆盖', async ({ page }) => {
  await page.goto(ROOT_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'SCAN-TOGGLE', detail: false })
  await waitStatus(page, /已保存/)
  const countRoot = (await ledger(page)).evidence.length
  await page.goto(STAGE_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'SCAN-TOGGLE', detail: true })
  await waitStatus(page, /已保存/)
  const state = await ledger(page)
  assert(state.evidence.length === countRoot + 1, '嵌套采集应追加证据而不是覆盖根台账')
  assert(state.evidence.some(e => e.registration === 'SCAN-TOGGLE' && e.release?.prefix === '/'), '根证据仍在')
  assert(state.evidence.some(e => e.registration === 'SCAN-TOGGLE' && e.release?.prefix === '/stage/ops/'), '嵌套证据已追加')
})

await scenario('S8 完整旧版台账（v1 形状）合并迁移，旧复核归一且旧数据不丢', async ({ context, page }) => {
  const KEY = 'bundle-audit-desk:browser-evidence-v1'
  await context.addInitScript((key) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({
        evidence: [{
          id: 'legacy-ev-1', createdAt: '2026-10-01T00:00:00.000Z',
          registration: 'SCAN-LEGACY-FULL', target: 'graph', detail: true, label: '依赖图谱',
          facts: ['旧事实'], buildEntry: '/assets/graph-legacy.js', transferred: 5200, resources: [],
        }],
        reviews: [{
          id: 'legacy-rv-1', evidenceId: 'legacy-ev-1', registration: 'SCAN-LEGACY-FULL',
          target: 'graph', limit: 12000, transferred: 5200, approved: true,
        }],
        reports: [{
          id: 'legacy-rp-1', reviewId: 'legacy-rv-1', evidenceId: 'legacy-ev-1',
          registration: 'SCAN-LEGACY-FULL', target: 'graph', transferred: 5200,
          buildEntry: '/assets/graph-legacy.js',
        }],
      }))
    }
  }, KEY)
  await page.goto(ROOT_PAGE, { waitUntil: 'networkidle' })
  const state = await ledger(page)
  assert(state.reports.some(r => r.id === 'legacy-rp-1'), '旧报告保留')
  assert(state.evidence.some(e => e.id === 'legacy-ev-1'), '旧证据保留')
  const legacyReview = state.reviews.find(r => r.id === 'legacy-rv-1')
  assert(legacyReview.status === 'completed' && legacyReview.approved === true, '旧复核应归一为已办结')
  const reviewOption = await page.evaluate(id => [...document.querySelector('#review-select').options].find(o => o.value === id)?.textContent, 'legacy-rv-1')
  assert(reviewOption && reviewOption.includes('已通过') && !reviewOption.includes('undefined'), `旧复核下拉文案异常：${reviewOption}`)
  const listText = await page.textContent('[data-testid=report-list]')
  assert(listText.includes('legacy-rp-1') && listText.includes('SCAN-LEGACY-FULL'), '旧报告应渲染')
  assert(listText.includes('费用：5200 B'), '旧报告费用应由 transferred 兜底展示')

  // 新的嵌套签发仍可追加，且旧三条记录都在。
  await page.goto(STAGE_PAGE, { waitUntil: 'networkidle' })
  await runCapture(page, { reg: 'SCAN-LEGACY-FULL', target: 'graph', detail: true })
  await waitStatus(page, /已保存/)
  await page.fill('#limit', '100000')
  await page.click('[data-testid=review-submit]')
  await waitReviewStatus(page, /通过/)
  await page.click('[data-testid=publish-submit]')
  await waitPublishStatus(page, /已签发/)
  const finalState = await ledger(page)
  assert(finalState.reports.some(r => r.id === 'legacy-rp-1'), '迁移后旧报告仍在')
  assert(finalState.reviews.some(r => r.id === 'legacy-rv-1'), '旧复核仍在')
  assert(finalState.evidence.some(e => e.id === 'legacy-ev-1'), '旧证据仍在')
  assert(finalState.reports.filter(r => r.registration === 'SCAN-LEGACY-FULL').length === 2, '同一登记号应有旧报告+新嵌套报告')
})

await browser.close()
server?.kill()

const passed = results.filter(r => r[1]).length
const failed = results.filter(r => !r[1])
console.log(`\n================ 汇总：${passed} 通过 / ${failed.length} 失败 ================`)
for (const [name, ok, msg] of results) {
  if (!ok) console.log(`FAILED: ${name}\n  ${msg}`)
}
process.exit(failed.length ? 1 : 0)
