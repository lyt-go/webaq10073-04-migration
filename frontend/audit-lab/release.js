// 发布路径与构建清单身份核验：
// 同一“发布” = 当前发布前缀 + 实际执行的入口分块 + 同前缀返回的构建清单版本。
// 入口分块与清单哈希对不上时，consistent=false，错版的 200 响应不得合成证据。

export const MANIFEST_NAME = 'audit-build-manifest.json'
const TARGET_KEY = { graph: 'audit-lab/targets/graph.js', compat: 'audit-lab/targets/compat.js', catalogue: 'audit-lab/targets/catalogue.js' }
const loc = () => globalThis.location

export function documentReleasePrefix(pathname = loc()?.pathname ?? '/') {
  const i = pathname.lastIndexOf('/')
  return i >= 0 ? pathname.slice(0, i + 1) : '/'
}

export function basename(value) {
  if (!value) return null
  let path = String(value)
  try { path = new URL(value, loc()?.href ?? 'http://localhost/').pathname } catch { /* 相对路径原样使用 */ }
  return path.split('/').pop()?.split('?')[0] || null
}

// 稳定 53 位内容指纹，区分同前缀先后返回的两版清单。
export function fingerprint(text) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = (Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)) >>> 0
  h2 = (Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)) >>> 0
  return `cyrb53-${(4294967296 * (2097151 & h2) + h1).toString(16).padStart(14, '0')}`
}

export async function readReleaseManifest(options = {}) {
  const prefix = options.prefix ?? documentReleasePrefix()
  const url = options.url ?? new URL(MANIFEST_NAME, new URL(prefix, loc()?.origin ?? 'http://localhost')).href
  const response = await fetch(url, { cache: 'no-cache', ...(options.fetchOptions ?? {}) })
  if (!response.ok) throw new Error('未找到生产构建清单，请从生产预览进入当前发布路径')
  const text = await response.text()
  let manifest
  try { manifest = JSON.parse(text) } catch { throw new Error('构建清单响应不是有效 JSON，无法核验发布版本') }
  return { manifest, url: new URL(url).pathname, prefix, version: fingerprint(text), bytes: text.length, fetchedAt: new Date().toISOString() }
}

export function buildReleasePin({ target, targetEntryURL = null, pageEntryURL = null, manifestEnvelope = null, docPathname = loc()?.pathname ?? '/' } = {}) {
  const prefix = documentReleasePrefix(docPathname)
  const manifest = manifestEnvelope?.manifest ?? null
  const manifestURL = manifestEnvelope?.url ?? null
  const targetKey = TARGET_KEY[target] ?? `audit-lab/targets/${target}.js`
  const pageEntry = manifest?.['audit-lab.html'] ?? null
  const targetEntry = manifest?.[targetKey] ?? null
  const actualPage = basename(pageEntryURL)
  const actualTarget = basename(targetEntryURL)
  const manifestPage = pageEntry?.file ? basename(pageEntry.file) : null
  const manifestTarget = targetEntry?.file ? basename(targetEntry.file) : null
  const underPrefix = value => {
    if (!value) return true
    try { return new URL(value, loc()?.href).pathname.startsWith(prefix) } catch { return false }
  }

  const checks = {
    manifestAtCurrentPrefix: manifestURL ? manifestURL.startsWith(prefix) : false,
    pageChunkUnderPrefix: pageEntryURL ? underPrefix(pageEntryURL) : true,
    targetChunkUnderPrefix: targetEntryURL ? underPrefix(targetEntryURL) : true,
    manifestHasPageEntry: Boolean(pageEntry?.file),
    manifestHasTargetEntry: Boolean(targetEntry?.file),
    pageEntryMatches: Boolean(actualPage && manifestPage && actualPage === manifestPage),
    targetEntryMatches: Boolean(actualTarget && manifestTarget && actualTarget === manifestTarget),
  }
  const mismatches = []
  if (manifestEnvelope && !checks.manifestAtCurrentPrefix) mismatches.push(`清单来自其他前缀 ${manifestURL}（当前 ${prefix}）`)
  if (!checks.pageChunkUnderPrefix) mismatches.push('页面入口分块不在当前发布路径下')
  if (!checks.targetChunkUnderPrefix) mismatches.push('产物入口分块不在当前发布路径下')
  if (manifestEnvelope && !checks.manifestHasPageEntry) mismatches.push('清单缺少 audit-lab.html 入口映射')
  if (manifestEnvelope && !checks.manifestHasTargetEntry) mismatches.push(`清单缺少 ${targetKey} 映射`)
  if (manifestEnvelope && !checks.pageEntryMatches) mismatches.push(`页面入口分块与清单错版：实际 ${actualPage ?? '未知'} / 清单 ${manifestPage ?? '缺失'}`)
  if (manifestEnvelope && !checks.targetEntryMatches) mismatches.push(`产物入口分块与清单错版：实际 ${actualTarget ?? '未知'} / 清单 ${manifestTarget ?? '缺失'}`)

  return {
    consistent: mismatches.length === 0, mismatches, prefix,
    location: prefix.replace(/\/$/, '') || '/', docPathname,
    pageEntryURL: pageEntryURL || null, pageEntryFile: actualPage ? `assets/${actualPage}` : null,
    targetEntryURL: targetEntryURL || null, targetEntryFile: actualTarget ? `assets/${actualTarget}` : null,
    manifestURL, manifestVersion: manifestEnvelope?.version ?? null,
    manifestBytes: manifestEnvelope?.bytes ?? null, manifestFetchedAt: manifestEnvelope?.fetchedAt ?? null,
    manifestPageEntryFile: manifestPage ? `assets/${manifestPage}` : null,
    manifestTargetEntryFile: manifestTarget ? `assets/${manifestTarget}` : null, checks,
  }
}

// 供自动化直接核验“两份 200 响应是否构成同一发布证据”。
export function validateReleasePair({ target = 'graph', entryChunkURL, pageEntryURL, manifest, manifestURL }) {
  const envelope = manifest ? { manifest, url: manifestURL ?? null, version: fingerprint(JSON.stringify(manifest)) } : null
  return buildReleasePin({ target, targetEntryURL: entryChunkURL, pageEntryURL, manifestEnvelope: envelope })
}
