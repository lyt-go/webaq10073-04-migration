import { buildReleasePin } from './release.js'

function simpleEntry(entry) {
  return {
    url: entry.name,
    initiator: entry.initiatorType,
    started: Math.round(entry.startTime * 10) / 10,
    ended: Math.round(entry.responseEnd * 10) / 10,
    transferred: entry.transferSize,
    body: entry.encodedBodySize,
  }
}

// load: () => 目标入口模块；options: { detail, registration, target, pageEntryURL }
// 采集窗口严格限定在本次操作内，资源请求表与传输费用都来自真实 Performance 记录。
export async function captureTarget(load, { detail, registration, target, pageEntryURL = null }) {
  const started = performance.now()
  const feature = await load()
  const result = await feature.inspect(detail, { pageEntryURL })
  // Request entries are observed on the same page and within this actual operation.
  const finished = performance.now()
  const resources = performance.getEntriesByType('resource')
    .filter(entry => entry.startTime >= started && entry.responseEnd <= finished)
    .map(simpleEntry)
  const transferred = resources.reduce((total, entry) => total + entry.transferred, 0)
  // 勾选详情时目标模块会带回“入口分块 vs 清单”的完整钉版；
  // 未读清单时也至少钉住当前发布前缀与实际加载的入口分块（entry-only pin）。
  const release = result.release
    ?? buildReleasePin({
      target,
      targetEntryURL: feature.entryURL ?? null,
      pageEntryURL: pageEntryURL ?? null,
      manifestEnvelope: null,
    })
  // 一旦读到清单，consistent=false 的记录永远不能成为有效证据；
  // 未读清单的 entry-only 钉版视为可采集。
  const valid = release ? release.consistent !== false : true
  return {
    registration,
    target,
    detail,
    label: result.label,
    facts: result.facts,
    buildEntry: feature.entryURL ?? pageEntryURL ?? null,
    release,
    valid,
    // 费用按本次实采的浏览器传输字节计（预算复核口径）。
    fee: transferred,
    transferred,
    resources,
  }
}
