import type { EntryRow } from '@/data/types'

export const MODULE = 'external'
export const ENTITY = '外部依赖'
export const NAME = '外部依赖'
export const OPERATION_TERM = "确认外部"
export const FIELDS = ["包名", "引入方式", "打包结果", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["包名", "引入方式", "打包结果"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认外部": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
  const scanIds = new Set<string>((allModules['scan'] ?? []).map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    if (!scanIds.has(String(row['登记编号'] ?? ''))) {
      warnings.push(`外部依赖${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function importMethodDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const method = String(row['引入方式'] ?? '未知')
    dist[method] = (dist[method] ?? 0) + 1
  }
  return dist
}

export function bundlingResultStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const result = String(row['打包结果'] ?? '未知')
    stats[result] = (stats[result] ?? 0) + 1
  }
  return stats
}

export function validateRegistrationId(id: string): boolean {
  return /^EXTE-\d{4}$/.test(id)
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
    id: row.id, package: row['包名'], importMethod: row['引入方式'],
    bundleResult: row['打包结果'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function duplicatePackages(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const pkg = String(row['包名'] ?? '')
    const count = (map.get(pkg) ?? 0) + 1
    map.set(pkg, count)
    if (count > 1) dups.push(pkg)
  }
  return dups
}

export function externalDependencyCount(rows: EntryRow[]): number {
  return new Set(rows.map(r => String(r['包名'] ?? ''))).size
}