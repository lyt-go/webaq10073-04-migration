import type { EntryRow } from '@/data/types'

export const MODULE = 'transpite'
export const ENTITY = '转译记录'
export const NAME = '转译记录'
export const OPERATION_TERM = "确认转译"
export const FIELDS = ["源语法", "目标语法", "转换次数", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["源语法", "目标语法", "转换次数"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认转译": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

/** 跨模块校验：转译记录关联扫描状态 */
export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const scanIds = new Set<string>()
  for (const r of (allModules['scan'] ?? [])) {
    if (r.status === '已确认') scanIds.add(String(r['登记编号'] ?? ''))
  }
  for (const row of rows) {
    const ref = String(row['登记编号'] ?? '')
    if (ref && !scanIds.has(ref)) {
      warnings.push(`转译记录${ref}缺少已确认的扫描支持`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

/** 源语法到目标语法的映射分布 */
export function grammarMappingDistribution(rows: EntryRow[]): { source: string; target: string; count: number }[] {
  const map = new Map<string, number>()
  for (const row of rows) {
    const key = `${row['源语法']}→${row['目标语法']}`
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return Array.from(map.entries()).map(([pair, count]) => {
    const [source, target] = pair.split('→')
    return { source, target, count }
  })
}

/** 计算总转换次数 */
export function totalTransformCount(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const count = parseInt(String(row['转换次数'] ?? '0'), 10)
    if (!isNaN(count)) total += count
  }
  return total
}

/** 登记编号校验 */
export function validateRegistrationId(id: string): boolean {
  return /^TRAN-\d{4}$/.test(id)
}

/** 批量校验 */
export function batchIntegrityCheck(rows: EntryRow[]): { total: number; invalidIds: number; duplicateIds: string[] } {
  const idSet = new Set<string>()
  const dups: string[] = []
  let invalid = 0
  for (const row of rows) {
    const rid = String(row['登记编号'] ?? '')
    if (!validateRegistrationId(rid)) invalid++
    if (idSet.has(rid)) dups.push(rid)
    idSet.add(rid)
  }
  return { total: rows.length, invalidIds: invalid, duplicateIds: dups }
}

/** 导出JSON数据 */
export function exportData(rows: EntryRow[]): object[] {
  return rows.map(row => ({
    id: row.id,
    sourceGrammar: row['源语法'],
    targetGrammar: row['目标语法'],
    transformCount: row['转换次数'],
    regId: row['登记编号'],
    owner: row['负责人'],
    version: row['生效版本'],
    status: row.status,
  }))
}

/** 按语法分类统计 */
export function sourceGrammarStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const grammar = String(row['源语法'] ?? '未知')
    stats[grammar] = (stats[grammar] ?? 0) + 1
  }
  return stats
}

/** 检测同源同目标的重复转译 */
export function duplicateTransformCheck(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const key = `${row['源语法']}|${row['目标语法']}`
    const count = (map.get(key) ?? 0) + 1
    map.set(key, count)
    if (count > 1) dups.push(key)
  }
  return dups
}