// 产物取证台本地数据层。
//
// 存储键沿用迁移前的 'bundle-audit-desk:browser-evidence-v1'：
// 站点根发布与 /stage/ops/ 嵌套发布同源（同协议+主机+端口），共享同一份台账，
// 因此同一登记号在两处各签一份后，旧报告列表仍能同时查到两条报告。
// 迁移只做“合并式升级”，任何旧记录（包括迁移前已签发的报告）都不会被覆盖。

const KEY = 'bundle-audit-desk:browser-evidence-v1'
const CLERK_KEY = 'bundle-audit-desk:audit-clerk'
export const DEFAULT_CLERK = '预算经办'
export const DEFAULT_LIMIT = 20000
const SCHEMA_VERSION = 2

const TARGET_LABELS = { graph: '依赖图谱', compat: '补丁验证', catalogue: '资源目录' }
export function targetLabel(target) {
  return TARGET_LABELS[target] ?? target
}

function uuid() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
function nowISO() {
  return new Date().toISOString()
}
function shortId(id) {
  return typeof id === 'string' ? id.replace(/-/g, '').slice(0, 8) : String(id)
}

function emptyState() {
  return { schema: SCHEMA_VERSION, evidence: [], jobs: [], reviews: [], reports: [] }
}

// 读取并合并式迁移：容忍旧版形状、缺字段与未知记录。
export function readLedger() {
  let stored = null
  try {
    stored = localStorage.getItem(KEY)
  } catch {
    return emptyState()
  }
  if (!stored) return emptyState()
  let parsed
  try {
    parsed = JSON.parse(stored)
  } catch {
    // 台账损坏时不丢弃原始字符串之外的任何东西：另存一个备份键，返回空台账。
    try {
      localStorage.setItem(`${KEY}:corrupt-${Date.now()}`, stored)
    } catch {
      /* ignore */
    }
    return emptyState()
  }
  const state = { ...emptyState(), ...(parsed && typeof parsed === 'object' ? parsed : {}) }
  for (const kind of ['evidence', 'jobs', 'reviews', 'reports']) {
    if (!Array.isArray(state[kind])) state[kind] = []
  }
  // 迁移前的复核只有 approved 布尔、没有生命周期状态：按“已办结”归一，
  // 使其仍可在旧报告列表/签发下拉中正确展示与校验。
  for (const review of state.reviews) {
    if (!review.status) {
      review.status = 'completed'
      review.resolution = review.resolution ?? 'original'
      review.verdict = review.verdict ?? (review.approved ? '通过' : '超限')
      review.claimedBy = review.claimedBy ?? DEFAULT_CLERK
      review.claimedAt = review.claimedAt ?? review.createdAt ?? null
      review.resolvedAt = review.resolvedAt ?? review.createdAt ?? null
      review.claim = review.claim ?? { by: review.claimedBy, at: review.claimedAt, auto: true }
    }
  }
  // 旧报告可能没有发布/费用字段，保留原样，渲染层负责兜底展示。
  state.schema = SCHEMA_VERSION
  return state
}

function writeLedger(state) {
  localStorage.setItem(KEY, JSON.stringify(state))
}

// 每次变更都重新读取最新台账（兼容多标签页 / 根与嵌套页面同时打开）。
function mutate(fn) {
  const state = readLedger()
  const result = fn(state)
  writeLedger(state)
  return result
}

export function getClerkName() {
  try {
    return localStorage.getItem(CLERK_KEY)?.trim() || DEFAULT_CLERK
  } catch {
    return DEFAULT_CLERK
  }
}
export function setClerkName(name) {
  const value = String(name ?? '').trim() || DEFAULT_CLERK
  try {
    localStorage.setItem(CLERK_KEY, value)
  } catch {
    /* ignore */
  }
  return value
}

function snapshotRelease(release) {
  if (!release) return null
  return {
    consistent: release.consistent,
    mismatches: release.mismatches ?? [],
    prefix: release.prefix ?? null,
    location: release.location ?? null,
    pageEntryURL: release.pageEntryURL ?? null,
    pageEntryFile: release.pageEntryFile ?? null,
    targetEntryURL: release.targetEntryURL ?? null,
    targetEntryFile: release.targetEntryFile ?? null,
    manifestURL: release.manifestURL ?? null,
    manifestVersion: release.manifestVersion ?? null,
  }
}

function findReview(state, reviewId) {
  const review = state.reviews.find(item => item.id === reviewId)
  if (!review) throw new Error('请先选择一笔预算复核')
  return review
}

function assertEvidenceUsable(evidence) {
  if (!evidence) throw new Error('该复核的浏览器采集记录已不可用')
  if (evidence.valid === false || evidence.release?.consistent === false) {
    throw new Error('入口分块与构建清单属于错版的 200 响应，不能合成有效证据，不能复核或签发')
  }
}

// 旧接口：保存一条已完成的采集证据。
export function saveEvidence(record) {
  return mutate(state => {
    const row = { id: uuid(), createdAt: nowISO(), ...record }
    state.evidence.push(row)
    return row
  })
}

// 点击“采集该入口”时立即建立采集任务与一笔待领取复核，
// 这样清单尚在等待（例如发布切换造成的延迟响应）期间，经办就可以领取这笔复核。
export function createCaptureJob({ registration, target, detail = false, limit = 12000, prefix = null }) {
  return mutate(state => {
    const jobId = uuid()
    const reviewId = uuid()
    const job = {
      id: jobId,
      createdAt: nowISO(),
      registration,
      target,
      detail: Boolean(detail),
      status: 'running',
      evidenceId: null,
      reviewId,
      error: null,
      releasePrefix: prefix,
      finishedAt: null,
    }
    const review = {
      id: reviewId,
      createdAt: nowISO(),
      kind: 'capture-todo',
      jobId,
      evidenceId: null,
      registration,
      target,
      limit: Number.isSafeInteger(Number(limit)) && Number(limit) >= 0 ? Number(limit) : DEFAULT_LIMIT,
      transferred: null,
      approved: null,
      verdict: null,
      // pending_claim -> claimed -> completed | handed_over
      status: 'pending_claim',
      claim: null,
      claimedBy: null,
      claimedAt: null,
      resolvedAt: null,
      resolution: null, // 'original' | 'handover'
      handoverToReviewId: null,
      sourceReviewId: null,
      supersededAt: null,
      release: null,
    }
    state.jobs.push(job)
    state.reviews.push(review)
    return { job, review }
  })
}

// 采集成功：落证据并回填任务/待办的计量与发布钉版信息。
export function completeCaptureJob(jobId, record) {
  return mutate(state => {
    const evidence = { id: uuid(), createdAt: nowISO(), ...record }
    state.evidence.push(evidence)

    const job = state.jobs.find(item => item.id === jobId)
    if (job) {
      job.status = 'done'
      job.evidenceId = evidence.id
      job.finishedAt = evidence.createdAt
      if (evidence.release?.prefix) job.releasePrefix = evidence.release.prefix
    }

    const review = state.reviews.find(item => item.jobId === jobId)
    if (review) {
      review.evidenceId = evidence.id
      review.transferred = evidence.transferred
      review.release = snapshotRelease(evidence.release)
    }
    return { evidence, review: review ?? null, job: job ?? null }
  })
}

export function failCaptureJob(jobId, error) {
  return mutate(state => {
    const job = state.jobs.find(item => item.id === jobId)
    if (job) {
      job.status = 'failed'
      job.error = String(error?.message ?? error ?? '采集失败')
      job.finishedAt = nowISO()
    }
    const review = state.reviews.find(item => item.jobId === jobId)
    if (review && review.status === 'pending_claim') review.status = 'failed'
    return { job, review: review ?? null }
  })
}

// 兼容旧的“复核所选采集”表单：直接按上限出具结论（与迁移前行为一致），
// 同时补齐领取/办结字段，使它也能出现在新的复核卡片与签发流程里。
export function reviewBudget(evidenceId, limit, clerk = getClerkName()) {
  if (!Number.isSafeInteger(Number(limit)) || Number(limit) < 0) {
    throw new Error('请输入非负整数字节上限')
  }
  return mutate(state => {
    const evidence = state.evidence.find(record => record.id === evidenceId)
    if (!evidence) throw new Error('请先选择一条浏览器采集记录')
    assertEvidenceUsable(evidence)
    const value = Number(limit)
    const approved = evidence.transferred <= value
    const review = {
      id: uuid(),
      createdAt: nowISO(),
      kind: 'form-review',
      jobId: evidence.jobId ?? null,
      evidenceId: evidence.id,
      registration: evidence.registration,
      target: evidence.target,
      limit: value,
      transferred: evidence.transferred,
      approved,
      verdict: approved ? '通过' : '超限',
      status: 'completed',
      claim: { by: clerk || DEFAULT_CLERK, at: nowISO(), auto: true },
      claimedBy: clerk || DEFAULT_CLERK,
      claimedAt: nowISO(),
      resolvedAt: nowISO(),
      resolution: 'original',
      handoverToReviewId: null,
      sourceReviewId: null,
      supersededAt: null,
      release: snapshotRelease(evidence.release),
    }
    state.reviews.push(review)
    return review
  })
}

// 预算经办领取一笔等待中的复核。
export function claimReview(reviewId, clerk = getClerkName()) {
  return mutate(state => {
    const review = findReview(state, reviewId)
    if (review.status === 'handed_over') throw new Error('该复核已交接给另一笔，原领取已被取代')
    if (review.status === 'completed') return review
    if (review.status === 'failed') throw new Error('该采集任务已失败，不能领取复核')
    if (review.status === 'pending_claim') {
      review.status = 'claimed'
      review.claimedBy = clerk || DEFAULT_CLERK
      review.claimedAt = nowISO()
      review.claim = { by: review.claimedBy, at: review.claimedAt }
    }
    return review
  })
}

// 分支一：经办收完后“按原选择办理”，按原登记图谱的实测传输与上限出具结论。
export function completeReview(reviewId, options = {}) {
  return mutate(state => {
    const review = findReview(state, reviewId)
    if (review.status === 'handed_over') {
      throw new Error(`原复核已交接至另一笔复核 ${review.handoverToReviewId ?? ''}，被取代的领取不能再办理或签发`)
    }
    if (review.status === 'completed') return review
    if (review.status !== 'claimed') throw new Error('请先领取该复核，再按原选择办理')
    const evidence = state.evidence.find(item => item.id === review.evidenceId)
    assertEvidenceUsable(evidence)

    if (options.limit !== undefined && options.limit !== null && options.limit !== '') {
      const value = Number(options.limit)
      if (!Number.isSafeInteger(value) || value < 0) throw new Error('请输入非负整数字节上限')
      review.limit = value
    }
    review.transferred = evidence.transferred
    review.release = snapshotRelease(evidence.release)
    review.approved = evidence.transferred <= review.limit
    review.verdict = review.approved ? '通过' : '超限'
    review.status = 'completed'
    review.resolution = 'original'
    review.resolvedAt = nowISO()
    return review
  })
}

// 分支二：把新一版完整实采另立一笔复核，并把原待办交接过去。
// 交接后原复核进入 handed_over，其领取被取代，永远不能再据此签发。
export function handoverReview(reviewId, newEvidenceId, clerk = getClerkName()) {
  return mutate(state => {
    const original = findReview(state, reviewId)
    if (original.status === 'handed_over') throw new Error('该复核已经交接，不能重复交接')
    if (original.status === 'completed') throw new Error('原复核已按原选择办理完成，无需交接')
    if (original.status !== 'claimed') throw new Error('请先领取原复核，再办理交接')
    const nextEvidence = state.evidence.find(item => item.id === newEvidenceId)
    assertEvidenceUsable(nextEvidence)
    if (nextEvidence.id === original.evidenceId) {
      throw new Error('请选择新一版发布的完整采集记录作为交接去向')
    }

    const handler = clerk || original.claimedBy || DEFAULT_CLERK
    const handoverAt = nowISO()
    const next = {
      id: uuid(),
      createdAt: handoverAt,
      kind: 'handover-new',
      jobId: nextEvidence.jobId ?? null,
      evidenceId: nextEvidence.id,
      registration: nextEvidence.registration,
      target: nextEvidence.target,
      limit: original.limit,
      transferred: nextEvidence.transferred,
      approved: null,
      verdict: null,
      // 交接即由同一经办接下新案，可直接办理；仍保留完整领取记录与来源链。
      status: 'claimed',
      claim: { by: handler, at: handoverAt, fromHandover: original.id },
      claimedBy: handler,
      claimedAt: handoverAt,
      resolvedAt: null,
      resolution: null,
      handoverToReviewId: null,
      sourceReviewId: original.id,
      handoverEvidenceId: nextEvidence.id,
      release: snapshotRelease(nextEvidence.release),
      handoverNote: `由原复核 ${original.id} 交接另立`,
    }
    state.reviews.push(next)

    original.status = 'handed_over'
    original.resolution = 'handover'
    original.handoverToReviewId = next.id
    original.supersededAt = handoverAt
    if (original.claim) original.claim.superseded = true
    original.claimSupersededBy = next.id

    return { original, handover: next }
  })
}

// 查询一笔原复核的最终去向：继续办理（含签发的报告）还是已交给另一笔。
export function getReviewDisposition(reviewId) {
  const state = readLedger()
  const review = state.reviews.find(item => item.id === reviewId) ?? null
  if (!review) return { review: null, disposition: 'missing', reports: [], handoverTo: null }
  const reports = state.reports.filter(report => report.reviewId === review.id)
  const handoverTo = review.handoverToReviewId
    ? state.reviews.find(item => item.id === review.handoverToReviewId) ?? null
    : null
  let disposition = 'open'
  if (review.status === 'completed' && review.resolution === 'original') disposition = 'continued'
  else if (review.status === 'handed_over') disposition = 'handed_over'
  else if (review.status === 'failed') disposition = 'failed'
  return { review, disposition, reports, handoverTo }
}

function makeIssuanceSerial() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `QZ${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
}

// 签发：多重闸门——复核必须办结且通过、证据必须有效、
// 报告绑定的入口分块与清单必须来自同一发布。错版 200 永远无法合成报告。
export function publishReport(reviewId) {
  return mutate(state => {
    const review = findReview(state, reviewId)
    if (review.status === 'handed_over') {
      throw new Error(`原复核已交接至另一笔复核 ${review.handoverToReviewId ? shortId(review.handoverToReviewId) : ''}，被取代的领取不能再签发`)
    }
    if (review.status !== 'completed' || review.approved !== true) {
      throw new Error('只能使用已通过预算复核（按原选择办理完成）的复核签发')
    }
    const evidence = state.evidence.find(record => record.id === review.evidenceId)
    assertEvidenceUsable(evidence)

    const pin = evidence.release ?? null
    if (pin && pin.consistent === false) {
      throw new Error('证据的入口分块与构建清单不是同一发布版本，不能签发')
    }
    if (review.release && pin) {
      if (review.release.manifestVersion && pin.manifestVersion && review.release.manifestVersion !== pin.manifestVersion) {
        throw new Error('复核快照与采集证据的清单版本不一致，不能签发')
      }
      if (review.release.targetEntryFile && pin.targetEntryFile && review.release.targetEntryFile !== pin.targetEntryFile) {
        throw new Error('复核快照与采集证据的入口分块不一致，不能签发')
      }
    }

    const fee = evidence.transferred ?? review.transferred ?? 0
    const report = {
      id: uuid(), // 签发编号（与迁移前列表一致，使用 UUID）
      serial: makeIssuanceSerial(),
      createdAt: nowISO(),
      reviewId: review.id,
      evidenceId: evidence.id,
      registration: evidence.registration,
      target: evidence.target,
      targetLabel: TARGET_LABELS[evidence.target] ?? evidence.target,
      transferred: evidence.transferred,
      fee,
      feeUnit: 'B',
      limit: review.limit ?? null,
      approved: true,
      clerk: review.claimedBy ?? null,
      // 迁移前报告只有 buildEntry；新报告同时给出完整发布入口钉版。
      buildEntry: evidence.buildEntry ?? pin?.targetEntryURL ?? null,
      releasePrefix: pin?.prefix ?? null,
      releaseLocation: pin?.location ?? null,
      entryBuild: pin?.pageEntryFile ?? null,
      targetEntryBuild: pin?.targetEntryFile ?? null,
      manifestVersion: pin?.manifestVersion ?? null,
      manifestURL: pin?.manifestURL ?? null,
      release: snapshotRelease(pin),
    }
    state.reports.push(report)
    return report
  })
}

// 测试 / 自动化可直接读取的汇总视图。
export function getLedgerSnapshot() {
  return readLedger()
}

// 仅供核验脚本重置本地台账（页面 UI 不暴露）。
export function resetLedger() {
  writeLedger(emptyState())
}

// 挂到 window，方便浏览器内自动化与排障调用同一套业务规则。
export function installDebugAPI() {
  if (typeof globalThis !== 'undefined') {
    globalThis.auditLab = {
      KEY,
      readLedger,
      saveEvidence,
      createCaptureJob,
      completeCaptureJob,
      failCaptureJob,
      reviewBudget,
      claimReview,
      completeReview,
      handoverReview,
      publishReport,
      getReviewDisposition,
      getLedgerSnapshot,
      resetLedger,
      getClerkName,
      setClerkName,
    }
  }
}
