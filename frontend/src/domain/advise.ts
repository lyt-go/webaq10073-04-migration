import type { EntryRow } from '@/data/types'

export const MODULE = 'advise'
export const ENTITY = '优化建议'
export const NAME = '优化建议'
export const OPERATION_TERM = "登记建议"
export const FIELDS = ["建议对象", "优化方向", "预估收益", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["建议对象", "优化方向", "预估收益"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"登记建议": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
  const allIds = new Set<string>()
  for (const key of Object.keys(allModules)) {
    for (const r of (allModules[key] ?? [])) allIds.add(String(r['登记编号'] ?? ''))
  }
  for (const row of rows) {
    if (!allIds.has(String(row['登记编号'] ?? ''))) {
      warnings.push(`优化建议${row['登记编号']}未关联任何记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function optimizationDirectionStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const dir = String(row['优化方向'] ?? '未知')
    stats[dir] = (stats[dir] ?? 0) + 1
  }
  return stats
}

export function totalExpectedBenefit(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const benefit = parseFloat(String(row['预估收益'] ?? '0').replace(/[^0-9.]/g, ''))
    if (!isNaN(benefit)) total += benefit
  }
  return Math.round(total * 100) / 100
}

export function validateRegistrationId(id: string): boolean {
  return /^ADVI-\d{4}$/.test(id)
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
    id: row.id, target: row['建议对象'], direction: row['优化方向'],
    benefit: row['预估收益'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function topBenefitSuggestions(rows: EntryRow[], topN: number = 5): { target: string; direction: string; benefit: number }[] {
  return [...rows]
    .map(r => ({
      target: String(r['建议对象']), direction: String(r['优化方向']),
      benefit: parseFloat(String(r['预估收益'] ?? '0').replace(/[^0-9.]/g, '')),
    }))
    .filter(r => !isNaN(r.benefit))
    .sort((a, b) => b.benefit - a.benefit)
    .slice(0, topN)
}

export function duplicateTargetObjects(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const target = String(row['建议对象'] ?? '')
    const count = (map.get(target) ?? 0) + 1
    map.set(target, count)
    if (count > 1) dups.push(target)
  }
  return dups
}

export function groupByDirection(rows: EntryRow[]): Record<string, { target: string; benefit: number }[]> {
  const groups: Record<string, { target: string; benefit: number }[]> = {}
  for (const row of rows) {
    const dir = String(row['优化方向'] ?? '其他')
    const benefit = parseFloat(String(row['预估收益'] ?? '0').replace(/[^0-9.]/g, ''))
    if (!groups[dir]) groups[dir] = []
    groups[dir].push({ target: String(row['建议对象']), benefit: isNaN(benefit) ? 0 : benefit })
  }
  return groups
}