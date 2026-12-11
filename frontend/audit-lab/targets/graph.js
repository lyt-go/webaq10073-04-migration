import { buildReleasePin } from '../release.js'

// 本模块被 Vite 拆成独立的图谱入口分块，import.meta.url 即实际加载的分块地址。
export const entryURL = import.meta.url

export async function inspect(detail, context = {}) {
  const shared = await import('./placement.js')
  const facts = [`入口模块 ${shared.entryNames.graph}`, '发现共享依赖：资源归属判断']
  let release = null
  if (detail) {
    const { collectGraph } = await import('./graph-details.js')
    const { edges, envelope } = await collectGraph()
    facts.push(...edges)
    // 用“实际执行的图谱入口分块”对齐“同一前缀返回的清单”，钉住发布版本。
    release = buildReleasePin({
      target: 'graph',
      targetEntryURL: entryURL,
      pageEntryURL: context.pageEntryURL ?? null,
      manifestEnvelope: envelope,
    })
  }
  return { label: '依赖图谱', facts, release }
}
