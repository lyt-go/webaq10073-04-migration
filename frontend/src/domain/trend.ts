import type { EntryRow } from '@/data/types'

export const MODULE = 'trend'
export const ENTITY = '趋势分析'
export const NAME = '趋势分析'
export const OPERATION_TERM = "生成趋势"
export const FIELDS = ["分析对象", "起始版本", "终止版本", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["分析对象", "起始版本", "终止版本"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"生成趋势": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`趋势分析${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function targetDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const target = String(row['分析对象'] ?? '未知')
    dist[target] = (dist[target] ?? 0) + 1
  }
  return dist
}

export function versionRangeCoverage(rows: EntryRow[]): { minVersion: string; maxVersion: string } {
  if (rows.length === 0) return { minVersion: 'N/A', maxVersion: 'N/A' }
  const starts = rows.map(r => String(r['起始版本'] ?? '')).sort()
  const ends = rows.map(r => String(r['终止版本'] ?? '')).sort()
  return { minVersion: starts[0], maxVersion: ends[ends.length - 1] }
}

export function validateRegistrationId(id: string): boolean {
  return /^TREN-\d{4}$/.test(id)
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
    id: row.id, target: row['分析对象'], startVersion: row['起始版本'],
    endVersion: row['终止版本'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function duplicateTargets(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const target = String(row['分析对象'] ?? '')
    const count = (map.get(target) ?? 0) + 1
    map.set(target, count)
    if (count > 1) dups.push(target)
  }
  return dups
}

export function targetOverlapAnalysis(rows: EntryRow[]): { target: string; ranges: string[] }[] {
  const map = new Map<string, string[]>()
  for (const row of rows) {
    const target = String(row['分析对象'] ?? '')
    const range = `${row['起始版本']}~${row['终止版本']}`
    if (!map.has(target)) map.set(target, [])
    map.get(target)!.push(range)
  }
  return Array.from(map.entries()).map(([target, ranges]) => ({ target, ranges }))
}