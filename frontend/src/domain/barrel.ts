import type { EntryRow } from '@/data/types'

export const MODULE = 'barrel'
export const ENTITY = '桶文件'
export const NAME = '桶文件'
export const OPERATION_TERM = "确认桶"
export const FIELDS = ["桶路径", "重导出数", "是否保留", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["桶路径", "重导出数", "是否保留"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认桶": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`桶文件${row['登记编号']}未关联图谱记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function retentionStats(rows: EntryRow[]): { kept: number; removed: number } {
  let kept = 0, removed = 0
  for (const row of rows) {
    if (String(row['是否保留']).includes('是')) kept++
    else removed++
  }
  return { kept, removed }
}

export function totalReExports(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const count = parseInt(String(row['重导出数'] ?? '0'), 10)
    if (!isNaN(count)) total += count
  }
  return total
}

export function barrelPathStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const path = String(row['桶路径'] ?? '未知')
    stats[path] = (stats[path] ?? 0) + 1
  }
  return stats
}

export function validateRegistrationId(id: string): boolean {
  return /^BARR-\d{4}$/.test(id)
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
    id: row.id, path: row['桶路径'], reExports: row['重导出数'],
    retained: row['是否保留'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function highReExportBarrels(rows: EntryRow[], threshold: number = 10): EntryRow[] {
  return rows.filter(r => {
    const count = parseInt(String(r['重导出数'] ?? '0'), 10)
    return !isNaN(count) && count >= threshold
  })
}