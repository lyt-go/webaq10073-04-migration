import type { EntryRow } from '@/data/types'

export const MODULE = 'graph'
export const ENTITY = '依赖图谱'
export const NAME = '依赖图谱'
export const OPERATION_TERM = "生成图谱"
export const FIELDS = ["根模块", "直接依赖", "传递依赖", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["根模块", "直接依赖", "传递依赖"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"生成图谱": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

/** 跨模块校验：检查图谱是否关联到已确认的扫描记录 */
export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const scanRows = allModules['scan'] ?? []
  const confirmedScanIds = new Set(scanRows.filter(r => r.status === '已确认').map(r => r['登记编号']))
  for (const row of rows) {
    const scanRef = String(row['登记编号'] ?? '')
    if (scanRef && !confirmedScanIds.has(scanRef)) {
      warnings.push(`图谱登记编号${scanRef}未关联到已确认的扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

/** 分析依赖传递深度分布 */
export function transitiveDependencyDepth(rows: EntryRow[]): { depth: string; count: number }[] {
  const map = new Map<string, number>()
  for (const row of rows) {
    const td = String(row['传递依赖'] ?? '未知')
    map.set(td, (map.get(td) ?? 0) + 1)
  }
  return Array.from(map.entries()).map(([depth, count]) => ({ depth, count }))
}

/** 按根模块聚合图谱数量 */
export function rootModuleDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const rm = String(row['根模块'] ?? '未知')
    dist[rm] = (dist[rm] ?? 0) + 1
  }
  return dist
}

/** 登记编号校验：GRAP-NNNN */
export function validateRegistrationId(id: string): boolean {
  return /^GRAP-\d{4}$/.test(id)
}

/** 批量校验图谱完整性与一致性 */
export function batchIntegrityCheck(rows: EntryRow[]): { total: number; invalidIds: number; duplicateIds: string[] } {
  const idSet = new Set<string>()
  const duplicateIds: string[] = []
  let invalidIds = 0
  for (const row of rows) {
    const rid = String(row['登记编号'] ?? '')
    if (!validateRegistrationId(rid)) invalidIds++
    if (idSet.has(rid)) duplicateIds.push(rid)
    idSet.add(rid)
  }
  return { total: rows.length, invalidIds, duplicateIds }
}

/** 计算图谱中直接依赖的平均数量 */
export function averageDirectDependencies(rows: EntryRow[]): number {
  const confirmed = rows.filter(row => row.status === '已确认')
  if (confirmed.length === 0) return 0
  let total = 0
  let count = 0
  for (const row of confirmed) {
    const deps = parseInt(String(row['直接依赖'] ?? '0'), 10)
    if (!isNaN(deps)) { total += deps; count++ }
  }
  return count > 0 ? Math.round((total / count) * 100) / 100 : 0
}

/** 导出图谱JSON数据 */
export function exportData(rows: EntryRow[]): object[] {
  return rows.map(row => ({
    id: row.id,
    rootModule: row['根模块'],
    directDeps: row['直接依赖'],
    transitiveDeps: row['传递依赖'],
    regId: row['登记编号'],
    owner: row['负责人'],
    version: row['生效版本'],
    note: row['附注'],
    status: row.status,
    abnormal: row.abnormal,
  }))
}

/** 检测环路依赖风险 */
export function dependencyCycleRisk(rows: EntryRow[]): { riskLevel: string; affectedCount: number } {
  let riskCount = 0
  for (const row of rows) {
    const root = String(row['根模块'] ?? '')
    const transitive = String(row['传递依赖'] ?? '')
    if (transitive.includes(root) || root.includes(transitive)) {
      riskCount++
    }
  }
  return {
    riskLevel: riskCount > Math.ceil(rows.length * 0.3) ? '高风险' : riskCount > 0 ? '中风险' : '低风险',
    affectedCount: riskCount,
  }
}

/** 跨模块图谱覆盖率分析 */
export function graphCoverage(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { module: string; covered: number; total: number }[] {
  const results: { module: string; covered: number; total: number }[] = []
  const graphIds = new Set(rows.filter(r => r.status === '已确认').map(r => r['登记编号']))
  for (const key of ['polyfill', 'sidefx', 'barrel']) {
    const modRows = allModules[key] ?? []
    const covered = modRows.filter(r => graphIds.has(String(r['登记编号'] ?? ''))).length
    results.push({ module: key, covered, total: modRows.length })
  }
  return results
}