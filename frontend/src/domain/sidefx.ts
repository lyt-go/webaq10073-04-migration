import type { EntryRow } from '@/data/types'

export const MODULE = 'sidefx'
export const ENTITY = '副作用模块'
export const NAME = '副作用模块'
export const OPERATION_TERM = "确认副作用"
export const FIELDS = ["模块路径", "副作用类型", "是否保留", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["模块路径", "副作用类型", "是否保留"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认副作用": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter((row) => row.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length])) }
}

export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const graphIds = new Set<string>((allModules['graph'] ?? []).map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    if (!graphIds.has(String(row['登记编号'] ?? ''))) {
      warnings.push(`副作用模块${row['登记编号']}未关联图谱记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function sideEffectTypeDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const type = String(row['副作用类型'] ?? '未知')
    dist[type] = (dist[type] ?? 0) + 1
  }
  return dist
}

export function retentionStats(rows: EntryRow[]): { kept: number; removed: number } {
  let kept = 0, removed = 0
  for (const row of rows) {
    if (String(row['是否保留']).includes('是')) kept++
    else removed++
  }
  return { kept, removed }
}

export function modulePathStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const path = String(row['模块路径'] ?? '未知')
    stats[path] = (stats[path] ?? 0) + 1
  }
  return stats
}

export function validateRegistrationId(id: string): boolean {
  return /^SIDE-\d{4}$/.test(id)
}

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

export function exportData(rows: EntryRow[]): object[] {
  return rows.map(row => ({
    id: row.id, modulePath: row['模块路径'], type: row['副作用类型'],
    retained: row['是否保留'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function duplicateModulePaths(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const path = String(row['模块路径'] ?? '')
    const count = (map.get(path) ?? 0) + 1
    map.set(path, count)
    if (count > 1) dups.push(path)
  }
  return dups
}