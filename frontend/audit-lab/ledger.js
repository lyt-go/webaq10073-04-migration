const KEY = 'bundle-audit-desk:browser-evidence-v1'

export function readLedger() {
  const stored = localStorage.getItem(KEY)
  return stored ? JSON.parse(stored) : { evidence: [], reviews: [], reports: [] }
}

function append(kind, row) {
  const state = readLedger()
  state[kind].push(row)
  localStorage.setItem(KEY, JSON.stringify(state))
  return row
}

export function saveEvidence(record) {
  return append('evidence', { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...record })
}

export function reviewBudget(evidenceId, limit) {
  const evidence = readLedger().evidence.find(record => record.id === evidenceId)
  if (!evidence) throw new Error('请先选择一条浏览器采集记录')
  if (!Number.isSafeInteger(limit) || limit < 0) throw new Error('请输入非负整数字节上限')
  return append('reviews', {
    id: crypto.randomUUID(),
    evidenceId,
    registration: evidence.registration,
    target: evidence.target,
    limit,
    transferred: evidence.transferred,
    approved: evidence.transferred <= limit,
  })
}

export function publishReport(reviewId) {
  const state = readLedger()
  const review = state.reviews.find(record => record.id === reviewId)
  if (!review?.approved) throw new Error('只能使用已通过的预算复核签发')
  const evidence = state.evidence.find(record => record.id === review.evidenceId)
  if (!evidence) throw new Error('该复核的浏览器采集记录已不可用')
  return append('reports', {
    id: crypto.randomUUID(),
    reviewId,
    evidenceId: evidence.id,
    registration: evidence.registration,
    target: evidence.target,
    transferred: review.transferred,
    buildEntry: evidence.buildEntry,
  })
}
