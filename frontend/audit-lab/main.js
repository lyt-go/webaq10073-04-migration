import './style.css'
import {
  claimReview,
  completeReview,
  getReviewDisposition,
  getClerkName,
  handoverReview,
  installDebugAPI,
  publishReport,
  readLedger,
  reviewBudget,
  setClerkName,
  createCaptureJob,
  completeCaptureJob,
  failCaptureJob,
  targetLabel,
  DEFAULT_LIMIT,
} from './ledger.js'
import { captureTarget } from './measurement.js'

installDebugAPI()

const TARGETS = {
  graph: () => import('./targets/graph.js'),
  compat: () => import('./targets/compat.js'),
  catalogue: () => import('./targets/catalogue.js'),
}

const captureForm = document.querySelector('#capture-form')
const registrationInput = document.querySelector('#registration')
const targetSelect = document.querySelector('#target')
const detailCheckbox = document.querySelector('#detail')
const captureButton = captureForm.querySelector('button')
const captureStatus = document.querySelector('#capture-status')
const resultBox = document.querySelector('#result')
const detailReopenBox = document.querySelector('#detail-reopen')
const evidenceSelect = document.querySelector('#evidence-select')
const resourcesBody = document.querySelector('#resources')

const reviewForm = document.querySelector('#review-form')
const limitInput = document.querySelector('#limit')
const clerkInput = document.querySelector('#clerk-name')
const reviewStatus = document.querySelector('#review-status')
const reviewsList = document.querySelector('#reviews')

const publishForm = document.querySelector('#publish-form')
const reviewSelect = document.querySelector('#review-select')
const publishStatus = document.querySelector('#publish-status')
const reportList = document.querySelector('#report-list')
const releaseBadge = document.querySelector('#release-badge')

const STATUS_LABEL = {
  pending_claim: '待领取',
  claimed: '已领取·待办理',
  completed: '已办结',
  handed_over: '已交接',
  failed: '采集失败',
  open: '待办理',
}

function setStatus(element, message, tone = '') {
  element.textContent = message
  element.dataset.tone = tone
}

function el(tag, options = {}, children = []) {
  const node = document.createElement(tag)
  if (options.className) node.className = options.className
  if (options.text !== undefined) node.textContent = options.text
  if (options.attrs) {
    for (const [name, value] of Object.entries(options.attrs)) {
      if (value === null || value === undefined || value === false) continue
      node.setAttribute(name, value === true ? '' : String(value))
    }
  }
  if (options.dataset) {
    for (const [name, value] of Object.entries(options.dataset)) node.dataset[name] = String(value)
  }
  for (const child of [].concat(children)) {
    if (child == null) continue
    node.append(child instanceof Node ? child : document.createTextNode(String(child)))
  }
  return node
}

function shortId(id) {
  return typeof id === 'string' ? id.replace(/-/g, '').slice(0, 8) : String(id)
}

function fmtTime(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-CN', { hour12: false })
}

function currentClerk() {
  return setClerkName(clerkInput.value || getClerkName())
}

// ---------- 深链接状态 ----------

const UI_STATE_KEY = 'bundle-audit-desk:audit-lab-ui-v1'

function loadUIState() {
  try {
    return JSON.parse(localStorage.getItem(UI_STATE_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function saveUIState(patch) {
  try {
    const next = { ...loadUIState(), ...patch }
    localStorage.setItem(UI_STATE_KEY, JSON.stringify(next))
  } catch {
    /* 存储不可用时深链接参数仍可恢复 */
  }
}

function syncURL(patch = {}) {
  try {
    const url = new URL(location.href)
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === '') url.searchParams.delete(key)
      else url.searchParams.set(key, String(value))
    }
    history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  } catch {
    /* 某些受限环境下 history 不可用，忽略即可 */
  }
}

function applyURLState() {
  const params = new URLSearchParams(location.search)
  const reg = params.get('reg')
  if (reg) registrationInput.value = reg
  const target = params.get('target')
  if (['graph', 'compat', 'catalogue'].includes(target)) targetSelect.value = target
  const detail = params.get('detail')
  detailCheckbox.checked = detail === '1' || detail === 'true' || detail === 'yes'
  return { evidence: params.get('evidence'), review: params.get('review') }
}

// ---------- 发布路径徽标 ----------

function renderReleaseBadge() {
  const prefix = location.pathname.slice(0, location.pathname.lastIndexOf('/') + 1) || '/'
  const nested = prefix !== '/'
  releaseBadge.dataset.prefix = prefix
  releaseBadge.dataset.release = nested ? 'stage-ops' : 'root'
  releaseBadge.textContent = nested
    ? `当前发布路径：${prefix}（/stage/ops/ 嵌套发布，首屏与按需资源均从此路径加载）`
    : '当前发布路径：/（站点根旧发布，保留在线）'
}

// ---------- 采集记录与资源表 ----------

function currentEvidence() {
  return readLedger().evidence.find(item => item.id === evidenceSelect.value) ?? null
}

function renderResourceTable(record) {
  resourcesBody.replaceChildren()
  if (!record) return
  for (const resource of record.resources ?? []) {
    const path = new URL(resource.url, location.href).pathname
    const values = [path, resource.initiator, resource.started, resource.ended, resource.transferred, resource.body]
    const row = resourcesBody.insertRow()
    row.dataset.resourcePath = path
    for (const value of values) row.insertCell().textContent = value
  }
}

function renderEvidenceDetail() {
  const record = currentEvidence()
  resultBox.replaceChildren()
  detailReopenBox.replaceChildren()
  renderResourceTable(record)
  if (!record) return

  const title = el('strong', { text: `${record.registration} · ${record.label} · 实测传输 ${record.transferred} B` })
  resultBox.append(title)

  const pin = record.release
  if (pin) {
    const pinLine = el('p', {
      className: 'pin-line',
      dataset: { testid: 'release-pin' },
      text: `发布入口 ${pin.location ?? pin.prefix ?? '—'}｜页面分块 ${pin.pageEntryFile ?? '—'}｜产物分块 ${pin.targetEntryFile ?? '—'}｜清单指纹 ${pin.manifestVersion ?? '未读取'}`,
    })
    resultBox.append(pinLine)
  }

  if (record.valid === false || pin?.consistent === false) {
    const banner = el('div', {
      className: 'invalid-banner',
      dataset: { testid: 'invalid-evidence' },
      text: `版本错配：${(pin?.mismatches ?? ['入口分块与构建清单不一致']).join('；')}。两份 200 响应不能合成有效证据，该记录不可复核、不可签发。`,
    })
    resultBox.append(banner)
  }

  const facts = el('ul', { className: 'fact-list' })
  for (const fact of record.facts ?? []) facts.append(el('li', { text: fact }))
  resultBox.append(facts)

  const reopen = el('button', {
    type: 'button',
    className: 'btn-secondary',
    text: '再次打开按需详情',
    attrs: { 'data-testid': 'reopen-details', 'data-action': 'reopen-details' },
  })
  resultBox.append(reopen)
}

// ---------- 下拉选择 ----------

function evidenceOptionLabel(item) {
  const pinTag = item.release?.manifestVersion ? item.release.manifestVersion.slice(0, 14) : '无清单钉版'
  const invalid = item.valid === false || item.release?.consistent === false
  return `${item.registration} · ${targetLabel(item.target)} · ${pinTag} · ${item.transferred} B${invalid ? ' · [错版无效]' : ''}`
}

function renderSelects({ evidenceId = evidenceSelect.value, reviewId = reviewSelect.value } = {}) {
  const state = readLedger()

  evidenceSelect.replaceChildren(...state.evidence.map(item => {
    const option = new Option(evidenceOptionLabel(item), item.id)
    const invalid = item.valid === false || item.release?.consistent === false
    if (invalid) {
      option.disabled = true
      option.dataset.invalid = 'true'
    }
    return option
  }))
  if (evidenceId && state.evidence.some(item => item.id === evidenceId)) evidenceSelect.value = evidenceId
  else if (evidenceSelect.options.length) evidenceSelect.selectedIndex = 0

  reviewSelect.replaceChildren(...state.reviews.map(item => {
    const verdict = item.status === 'completed'
      ? (item.approved ? '已通过' : '超限')
      : STATUS_LABEL[item.status] ?? item.status
    return new Option(`${item.registration} · ${targetLabel(item.target)} · ${verdict}`, item.id)
  }))
  if (reviewId && state.reviews.some(item => item.id === reviewId)) reviewSelect.value = reviewId
  else if (reviewSelect.options.length) reviewSelect.selectedIndex = 0
}

// ---------- 复核卡片（领取 / 按原选择办理 / 另立复核并交接 / 签发 / 查看去向） ----------

function buildReviewCard(review) {
  const state = readLedger()
  const card = el('li', {
    className: `review-card status-${review.status}`,
    attrs: { 'data-review-id': review.id },
    dataset: { testid: 'review-card', reviewId: review.id, status: review.status },
  })

  const head = el('div', { className: 'card-head' })
  head.append(el('strong', { text: `${review.registration} · ${targetLabel(review.target)}` }))
  head.append(el('span', {
    className: `status-pill pill-${review.status}`,
    dataset: { testid: 'review-status-pill' },
    text: STATUS_LABEL[review.status] ?? review.status,
  }))
  card.append(head)

  const meta = []
  if (review.evidenceId) {
    const evidence = state.evidence.find(item => item.id === review.evidenceId)
    meta.push(`采集 ${shortId(review.evidenceId)}${evidence ? `（实测 ${evidence.transferred} B）` : '（记录缺失）'}`)
  } else if (review.jobId) {
    meta.push('采集任务进行中，清单返回后回填实测传输')
  }
  meta.push(`传输上限 ${review.limit ?? '—'} B`)
  if (review.transferred != null) meta.push(`实测 ${review.transferred} B`)
  if (review.claimedBy) meta.push(`经办：${review.claimedBy}${review.claimedAt ? `（${fmtTime(review.claimedAt)} 领取）` : ''}`)
  if (review.verdict) meta.push(`结论：${review.verdict}`)
  if (review.release?.location) meta.push(`发布入口：${review.release.location}${review.release.pageEntryFile ? ` · ${review.release.pageEntryFile}` : ''}`)
  card.append(el('p', { className: 'card-meta', text: meta.join('｜') }))

  // 预算上限可在办理前调整。
  if (review.status === 'pending_claim' || review.status === 'claimed') {
    const limitLabel = el('label', { className: 'inline-field', text: '上限 B ' })
    const limit = document.createElement('input')
    limit.type = 'number'
    limit.min = '0'
    limit.step = '1'
    limit.value = review.limit ?? DEFAULT_LIMIT
    limit.dataset.limitInput = review.id
    limit.setAttribute('data-testid', 'review-limit-input')
    limitLabel.append(limit)
    card.append(limitLabel)
  }

  const actions = el('div', { className: 'card-actions' })

  if (review.status === 'pending_claim') {
    actions.append(el('button', {
      type: 'button', className: 'btn-primary', text: '领取这笔复核',
      attrs: { 'data-action': 'claim', 'data-review-id': review.id, 'data-testid': 'claim-review' },
    }))
    actions.append(el('span', { className: 'hint', text: '清单等待期间即可领取' }))
  }

  if (review.status === 'claimed') {
    actions.append(el('button', {
      type: 'button', className: 'btn-primary', text: '按原选择办理',
      attrs: { 'data-action': 'complete', 'data-review-id': review.id, 'data-testid': 'complete-original' },
    }))

    // 交接去向：选择新一版完整采集（必须是有效且与本复核不同的证据）。
    const candidates = state.evidence.filter(item =>
      item.id !== review.evidenceId
      && item.valid !== false
      && item.release?.consistent !== false)
    const handoverLabel = el('label', { className: 'inline-field handover-field', text: '新一版实采 ' })
    const handoverSelect = document.createElement('select')
    handoverSelect.dataset.handoverEvidence = review.id
    handoverSelect.setAttribute('data-testid', 'handover-evidence')
    handoverSelect.append(new Option('选择新一版完整采集…', ''))
    for (const item of candidates) {
      handoverSelect.append(new Option(evidenceOptionLabel(item), item.id))
    }
    handoverLabel.append(handoverSelect)
    actions.append(handoverLabel)
    actions.append(el('button', {
      type: 'button', className: 'btn-warn', text: '另立复核并交接原待办',
      attrs: { 'data-action': 'handover', 'data-review-id': review.id, 'data-testid': 'handover-review' },
    }))
  }

  if (review.status === 'completed') {
    const sign = el('button', {
      type: 'button',
      className: 'btn-primary',
      text: review.approved ? '签发审计报告' : '超限，不能签发',
      attrs: { 'data-action': 'sign', 'data-review-id': review.id, 'data-testid': 'sign-review', disabled: review.approved ? null : true },
    })
    actions.append(sign)
    const reports = state.reports.filter(item => item.reviewId === review.id)
    if (reports.length) {
      actions.append(el('span', {
        className: 'hint',
        dataset: { testid: 'continued-report' },
        text: `原复核已继续办理，已签发编号 ${reports.map(r => r.id).join('、')}`,
      }))
    }
  }

  if (review.status === 'handed_over') {
    actions.append(el('span', {
      className: 'handover-note',
      dataset: { testid: 'handed-over-note' },
      text: `原复核已交接给另一笔复核：${review.handoverToReviewId ?? '—'}（被取代的领取不能再签发）`,
    }))
    actions.append(el('button', {
      type: 'button', className: 'btn-secondary', text: '查看转交的另一笔复核',
      attrs: { 'data-action': 'goto-handover', 'data-review-id': review.id, 'data-testid': 'goto-handover' },
    }))
  }

  if (review.status === 'failed') {
    actions.append(el('span', { className: 'invalid-banner', text: `采集失败：${review.error ?? '见采集状态'}` }))
  }

  card.append(actions)
  return card
}

function renderReviews() {
  const state = readLedger()
  reviewsList.replaceChildren(...state.reviews.map(buildReviewCard))
}

// ---------- 报告列表（旧列表同时容纳根/嵌套两份报告与迁移前旧报告） ----------

function buildReportCard(report) {
  const card = el('li', {
    className: 'report-card',
    attrs: {
      'data-report-id': report.id,
      'data-registration': report.registration ?? '',
      'data-release-prefix': report.releasePrefix ?? report.release?.prefix ?? '',
      'data-entry': report.entryBuild ?? report.targetEntryBuild ?? report.buildEntry ?? '',
      'data-fee': String(report.fee ?? report.transferred ?? ''),
    },
    dataset: { testid: 'report-card', reportId: report.id },
  })
  const head = el('div', { className: 'card-head' })
  head.append(el('strong', { text: `签发编号：${report.id}` }))
  if (report.serial) head.append(el('span', { className: 'status-pill pill-completed', text: report.serial }))
  card.append(head)

  const prefix = report.releasePrefix ?? report.release?.prefix ?? ''
  const location = report.releaseLocation ?? report.release?.location ?? (prefix ? (prefix === '/' ? '/' : prefix.replace(/\/$/, '')) : '未知发布')
  const entry = report.entryBuild ?? report.targetEntryBuild ?? (typeof report.buildEntry === 'string' && report.buildEntry.startsWith('http') ? new URL(report.buildEntry).pathname : report.buildEntry) ?? '旧发布入口'
  const fee = report.fee ?? report.transferred ?? '—'
  const lines = [
    `登记编号：${report.registration ?? '—'}`,
    `产物入口：${report.targetLabel ?? targetLabel(report.target)}`,
    `发布入口：${location}${entry ? ` · ${entry}` : ''}`,
    `构建清单：${report.manifestVersion ?? report.release?.manifestVersion ?? '迁移前报告（无钉版）'}`,
    `费用：${fee} B${report.limit != null ? `（预算上限 ${report.limit} B）` : ''}`,
    `签发时刻：${fmtTime(report.createdAt)}`,
  ]
  card.append(el('p', { className: 'card-meta report-lines' }, lines.map(line => el('span', { className: 'report-line', text: line }))))
  return card
}

function renderReports() {
  const state = readLedger()
  reportList.replaceChildren(...state.reports.map(buildReportCard))
}

function renderAll({ evidenceId, reviewId } = {}) {
  renderSelects({ evidenceId, reviewId })
  renderEvidenceDetail()
  renderReviews()
  renderReports()
  saveUIState({ evidenceId: evidenceSelect.value || null, reviewId: reviewSelect.value || null })
}

// ---------- 事件：采集 ----------

function persistFormState() {
  saveUIState({
    reg: registrationInput.value.trim(),
    target: targetSelect.value,
    detail: detailCheckbox.checked,
  })
}

captureForm.addEventListener('input', () => {
  persistFormState()
  syncURL({ reg: registrationInput.value.trim(), target: targetSelect.value, detail: detailCheckbox.checked ? 1 : 0 })
})
captureForm.addEventListener('change', () => {
  persistFormState()
  syncURL({ reg: registrationInput.value.trim(), target: targetSelect.value, detail: detailCheckbox.checked ? 1 : 0 })
})

captureForm.addEventListener('submit', async event => {
  event.preventDefault()
  const registration = registrationInput.value.trim()
  if (!registration) {
    setStatus(captureStatus, '登记编号不能为空', 'error')
    return
  }
  const target = targetSelect.value
  const detail = detailCheckbox.checked
  const limit = Number(limitInput.value)
  persistFormState()
  captureButton.disabled = true
  setStatus(captureStatus, '正在从当前发布路径采集所选入口…')

  const { job, review: todo } = createCaptureJob({
    registration,
    target,
    detail,
    limit: Number.isSafeInteger(limit) && limit >= 0 ? limit : DEFAULT_LIMIT,
    prefix: location.pathname.slice(0, location.pathname.lastIndexOf('/') + 1),
  })
  syncURL({ reg: registration, target, detail: detail ? 1 : 0 })
  renderSelects({ reviewId: todo.id })
  renderReviews()

  try {
    const record = await captureTarget(TARGETS[target], {
      detail,
      registration,
      target,
      pageEntryURL: import.meta.url,
    })
    const { evidence, review } = completeCaptureJob(job.id, record)
    renderAll({ evidenceId: evidence.id, reviewId: review?.id ?? todo.id })
    syncURL({ evidence: evidence.id, review: review?.id ?? todo.id })
    saveUIState({ evidenceId: evidence.id, reviewId: review?.id ?? todo.id })
    if (record.valid === false) {
      setStatus(captureStatus, `采集已完成但版本错配，证据被标记为无效：${record.release?.mismatches?.join('；') ?? '入口与清单不一致'}`, 'error')
    } else {
      setStatus(captureStatus, `已保存 ${record.resources.length} 条资源请求；发布 ${record.release?.location ?? '当前路径'}，清单指纹 ${record.release?.manifestVersion ?? '未读取'}，可在预算复核区领取并办理`, 'success')
    }
  } catch (error) {
    failCaptureJob(job.id, error)
    renderReviews()
    setStatus(captureStatus, `采集失败：${error.message}`, 'error')
  } finally {
    captureButton.disabled = false
  }
})

// ---------- 事件：旧版复核表单 ----------

reviewForm.addEventListener('submit', event => {
  event.preventDefault()
  try {
    const review = reviewBudget(evidenceSelect.value, Number(limitInput.value), currentClerk())
    renderAll({ evidenceId: review.evidenceId, reviewId: review.id })
    syncURL({ evidence: review.evidenceId, review: review.id })
    setStatus(reviewStatus, review.approved
      ? `预算复核通过（${review.transferred} / ${review.limit} B），已按原选择办结，可直接签发`
      : `超过传输上限（${review.transferred} / ${review.limit} B），不能签发`, review.approved ? 'success' : 'error')
  } catch (error) {
    setStatus(reviewStatus, error.message, 'error')
  }
})

clerkInput.addEventListener('change', () => setClerkName(clerkInput.value))

// ---------- 事件：复核卡片动作（事件委托） ----------

reviewsList.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]')
  if (!button || !reviewsList.contains(button)) return
  const action = button.dataset.action
  const id = button.dataset.reviewId
  try {
    if (action === 'claim') {
      claimReview(id, currentClerk())
      renderAll({ reviewId: id })
      setStatus(reviewStatus, '已领取这笔复核；可按原选择办理，或把新一版完整实采另立复核并交接', 'success')
    } else if (action === 'complete') {
      const card = reviewsList.querySelector(`[data-review-id="${CSS.escape(id)}"]`)
      const limitValue = card?.querySelector('[data-limit-input]')?.value
      const review = completeReview(id, { limit: limitValue })
      renderAll({ reviewId: id })
      setStatus(reviewStatus, review.approved
        ? `已按原选择办理：预算复核通过（${review.transferred} / ${review.limit} B），可签发审计报告`
        : `已按原选择办理：超过上限（${review.transferred} / ${review.limit} B），不予签发`, review.approved ? 'success' : 'error')
    } else if (action === 'handover') {
      const card = reviewsList.querySelector(`[data-review-id="${CSS.escape(id)}"]`)
      const nextEvidenceId = card?.querySelector('[data-handover-evidence]')?.value
      if (!nextEvidenceId) throw new Error('请先在“新一版实采”下拉中选择另一次完整采集')
      const { original, handover } = handoverReview(id, nextEvidenceId, currentClerk())
      renderAll({ reviewId: handover.id })
      syncURL({ review: handover.id })
      setStatus(reviewStatus, `原复核 ${shortId(original.id)} 已交接给另一笔复核 ${shortId(handover.id)}；原领取已被取代，不能再从原复核签发`, 'success')
    } else if (action === 'sign') {
      reviewSelect.value = id
      signSelected()
    } else if (action === 'goto-handover') {
      const disposition = getReviewDisposition(id)
      if (disposition.handoverTo) {
        renderAll({ reviewId: disposition.handoverTo.id })
        syncURL({ review: disposition.handoverTo.id })
        const targetCard = reviewsList.querySelector(`[data-review-id="${CSS.escape(disposition.handoverTo.id)}"]`)
        targetCard?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        targetCard?.classList.add('highlight')
        setTimeout(() => targetCard?.classList.remove('highlight'), 2400)
      }
    }
  } catch (error) {
    setStatus(reviewStatus, error.message, 'error')
  }
})

// ---------- 事件：签发 ----------

function signSelected() {
  try {
    const report = publishReport(reviewSelect.value)
    renderAll({ reviewId: reviewSelect.value })
    syncURL({ review: reviewSelect.value })
    setStatus(publishStatus,
      `已签发审计报告 ${report.id}｜发布入口 ${report.releaseLocation ?? report.releasePrefix ?? '—'} ${report.entryBuild ?? ''}｜费用 ${report.fee} B`,
      'success')
  } catch (error) {
    setStatus(publishStatus, error.message, 'error')
  }
}

publishForm.addEventListener('submit', event => {
  event.preventDefault()
  signSelected()
})

// ---------- 事件：采集记录选择与按需详情重开 ----------

evidenceSelect.addEventListener('change', () => {
  renderEvidenceDetail()
  syncURL({ evidence: evidenceSelect.value || null })
  saveUIState({ evidenceId: evidenceSelect.value || null })
})

reviewSelect.addEventListener('change', () => {
  syncURL({ review: reviewSelect.value || null })
  saveUIState({ reviewId: reviewSelect.value || null })
})

resultBox.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action="reopen-details"]')
  if (!button) return
  const record = currentEvidence()
  if (!record) return
  detailReopenBox.replaceChildren(el('p', { className: 'hint', text: '正在从当前发布路径重新打开按需详情…' }))
  button.disabled = true
  try {
    const feature = await TARGETS[record.target]()
    const result = await feature.inspect(true, { pageEntryURL: import.meta.url })
    detailReopenBox.replaceChildren()
    detailReopenBox.append(el('p', {
      className: 'reopen-title',
      text: `按需详情再次打开：${record.registration} · ${result.label}`,
    }))
    const list = el('ul', { className: 'fact-list' })
    for (const fact of result.facts ?? []) list.append(el('li', { text: fact }))
    detailReopenBox.append(list)
    setStatus(captureStatus, '按需详情已重新打开；详情分块与清单仍从当前发布路径加载', 'success')
  } catch (error) {
    detailReopenBox.replaceChildren(el('p', { className: 'invalid-banner', text: `按需详情打开失败：${error.message}` }))
  } finally {
    button.disabled = false
  }
})

// 根发布与嵌套发布可能在两个标签页同时打开：台账变化时合并刷新视图。
window.addEventListener('storage', event => {
  if (event.key === 'bundle-audit-desk:browser-evidence-v1') renderAll()
})

// ---------- 启动：URL 深链优先，其次恢复本机上次状态，最后首次渲染 ----------

clerkInput.value = getClerkName()
renderReleaseBadge()
const savedUI = loadUIState()
const urlParams = new URLSearchParams(location.search)
const restored = applyURLState()
if (!urlParams.get('reg') && savedUI.reg) registrationInput.value = savedUI.reg
if (!urlParams.get('target') && ['graph', 'compat', 'catalogue'].includes(savedUI.target)) targetSelect.value = savedUI.target
if (!urlParams.has('detail') && typeof savedUI.detail === 'boolean') detailCheckbox.checked = savedUI.detail
renderAll({
  evidenceId: restored.evidence ?? savedUI.evidenceId ?? null,
  reviewId: restored.review ?? savedUI.reviewId ?? null,
})
