import type { EntryRow } from '@/data/types'

export const MODULE = 'type_only'
export const ENTITY = '类型文件'
export const NAME = '类型文件'
export const OPERATION_TERM = "确认类型"
export const FIELDS = ["声明路径", "依赖声明", "是否剥离", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["声明路径", "依赖声明", "是否剥离"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认类型": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const scanIds = new Set<string>((allModules['scan'] ?? []).map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    if (!scanIds.has(String(row['登记编号'] ?? ''))) {
      warnings.push(`类型文件${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function stripDistribution(rows: EntryRow[]): { stripped: number; kept: number } {
  let stripped = 0, kept = 0
  for (const row of rows) {
    if (String(row['是否剥离']).includes('是')) stripped++
    else kept++
  }
  return { stripped, kept }
}

export function declarationDependencyStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const dep = String(row['依赖声明'] ?? '未知')
    stats[dep] = (stats[dep] ?? 0) + 1
  }
  return stats
}

export function validateRegistrationId(id: string): boolean {
  return /^TYPE-\d{4}$/.test(id)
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
    id: row.id,
    declPath: row['声明路径'],
    depDecl: row['依赖声明'],
    stripped: row['是否剥离'],
    regId: row['登记编号'],
    owner: row['负责人'],
    status: row.status,
  }))
}

export function duplicateDeclPaths(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const path = String(row['声明路径'] ?? '')
    const count = (map.get(path) ?? 0) + 1
    map.set(path, count)
    if (count > 1) dups.push(path)
  }
  return dups
}