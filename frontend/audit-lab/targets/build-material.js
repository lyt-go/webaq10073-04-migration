import { readReleaseManifest } from './release.js'

// 保留原有导出：返回构建清单对象。清单地址按当前发布路径推导，
// 嵌套部署时请求 /stage/ops/audit-build-manifest.json，而不是站点根。
export function readBuildManifest() {
  return readReleaseManifest().then(envelope => envelope.manifest)
}
