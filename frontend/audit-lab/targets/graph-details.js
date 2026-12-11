import { readReleaseManifest } from '../release.js'

// 遍历清单中的取证入口依赖图，返回边文本与本次读取的清单信封（含版本指纹）。
export async function collectGraph() {
  const envelope = await readReleaseManifest()
  const manifest = envelope.manifest
  const root = manifest['audit-lab.html']
  if (!root) throw new Error('构建清单缺少取证入口')

  const seen = new Set()
  const result = []
  function visit(parent) {
    if (seen.has(parent.file)) return
    seen.add(parent.file)
    const edges = [
      ...(parent.imports ?? []).map(key => [key, '同步']),
      ...(parent.dynamicImports ?? []).map(key => [key, '按需']),
    ]
    for (const [key, label] of edges) {
      const child = manifest[key]
      if (!child) continue
      result.push(`${label} ${parent.file} → ${child.file}`)
      visit(child)
    }
  }
  visit(root)
  return { edges: result, envelope }
}

// 兼容旧调用：只取边文本。
export async function graphEdges() {
  const { edges } = await collectGraph()
  return edges
}
