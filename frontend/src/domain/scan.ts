import type { EntryRow } from '@/data/types'

export const MODULE = 'scan'
export const ENTITY = '扫描记录'
export const NAME = '扫描记录'
export const OPERATION_TERM = "启动扫描"
export const FIELDS = ["扫描范围", "入口文件", "依赖深度", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["扫描范围", "入口文件", "依赖深度"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"启动扫描": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

/** 跨模块校验：检查扫描记录是否被其他模块引用 */
export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const scanIds = new Set(rows.map(row => row['登记编号']))
  const downstreamModules = ['graph', 'minify', 'trend', 'report3']
  for (const mod of downstreamModules) {
    const modRows = allModules[mod] ?? []
    const orphaned = modRows.filter(row => {
      const ref = String(row['登记编号'] ?? '')
      return ref && !scanIds.has(ref)
    })
    if (orphaned.length > 0) {
      warnings.push(`${mod}中有${orphaned.length}条记录引用了不存在的扫描编号`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

/** 统计各依赖深度的分布 */
export function depthDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const depth = String(row['依赖深度'] ?? '未知')
    dist[depth] = (dist[depth] ?? 0) + 1
  }
  return dist
}

/** 按生效版本聚合扫描数量 */
export function versionAggregation(rows: EntryRow[]): Record<string, number> {
  const agg: Record<string, number> = {}
  for (const row of rows) {
    const ver = String(row['生效版本'] ?? '未知')
    agg[ver] = (agg[ver] ?? 0) + 1
  }
  return agg
}

/** 登记编号校验：格式必须为 SCAN-NNNN */
export function validateRegistrationId(id: string): boolean {
  return /^SCAN-\d{4}$/.test(id)
}

/** 批量校验扫描记录的完整性与一致性 */
export function batchIntegrityCheck(rows: EntryRow[]): { total: number; invalidIds: number; duplicateIds: string[] } {
  const idSet = new Set<string>()
  const duplicateIds: string[] = []
  let invalidIds = 0
  for (const row of rows) {
    const rid = String(row['登记编号'] ?? '')
    if (!validateRegistrationId(rid)) {
      invalidIds++
    }
    if (idSet.has(rid)) {
      duplicateIds.push(rid)
    }
    idSet.add(rid)
  }
  return { total: rows.length, invalidIds, duplicateIds }
}

/** 计算已确认扫描的平均依赖深度 */
export function averageDepth(rows: EntryRow[]): number {
  const confirmed = rows.filter(row => row.status === '已确认')
  if (confirmed.length === 0) return 0
  let total = 0
  let count = 0
  for (const row of confirmed) {
    const depth = parseInt(String(row['依赖深度'] ?? '0'), 10)
    if (!isNaN(depth)) {
      total += depth
      count++
    }
  }
  return count > 0 ? Math.round((total / count) * 100) / 100 : 0
}

/** 生成扫描记录的JSON导出结构 */
export function exportData(rows: EntryRow[]): object[] {
  return rows.map(row => ({
    id: row.id,
    scope: row['扫描范围'],
    entry: row['入口文件'],
    depth: row['依赖深度'],
    regId: row['登记编号'],
    owner: row['负责人'],
    version: row['生效版本'],
    note: row['附注'],
    status: row.status,
    abnormal: row.abnormal,
  }))
}

/** 跨模块性能影响评估：计算扫描对下游模块的覆盖率 */
export function downstreamCoverage(scanRows: EntryRow[], allModules: Record<string, EntryRow[]>): { module: string; coverage: number }[] {
  const results: { module: string; coverage: number }[] = []
  const scanIds = new Set(scanRows.filter(r => r.status === '已确认').map(r => r['登记编号']))
  const targetModules = ['graph', 'minify', 'transpite']
  for (const mod of targetModules) {
    const modRows = allModules[mod] ?? []
    if (modRows.length === 0) {
      results.push({ module: mod, coverage: 0 })
      continue
    }
    const matched = modRows.filter(row => scanIds.has(String(row['登记编号'] ?? '')))
    results.push({ module: mod, coverage: Math.round((matched.length / modRows.length) * 100) })
  }
  return results
}