import type { EntryRow } from '@/data/types'

export const MODULE = 'size2'
export const ENTITY = '体积预算'
export const NAME = '体积预算'
export const OPERATION_TERM = "确认预算"
export const FIELDS = ["预算项", "设定上限", "当前实际", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["预算项", "设定上限", "当前实际"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认预算": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`体积预算${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function budgetExceedanceCheck(rows: EntryRow[]): { item: string; limit: number; actual: number; exceeded: boolean }[] {
  return rows.map(r => {
    const limit = parseFloat(String(r['设定上限'] ?? '0'))
    const actual = parseFloat(String(r['当前实际'] ?? '0'))
    return { item: String(r['预算项']), limit: isNaN(limit) ? 0 : limit, actual: isNaN(actual) ? 0 : actual, exceeded: !isNaN(limit) && !isNaN(actual) && actual > limit }
  })
}

export function totalBudgetLimit(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const limit = parseFloat(String(row['设定上限'] ?? '0'))
    if (!isNaN(limit)) total += limit
  }
  return Math.round(total * 100) / 100
}

export function totalActualUsage(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const actual = parseFloat(String(row['当前实际'] ?? '0'))
    if (!isNaN(actual)) total += actual
  }
  return Math.round(total * 100) / 100
}

export function validateRegistrationId(id: string): boolean {
  return /^SIZE-\d{4}$/.test(id)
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
    id: row.id, budgetItem: row['预算项'], limit: row['设定上限'],
    actual: row['当前实际'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function exceededBudgets(rows: EntryRow[]): EntryRow[] {
  return rows.filter(r => {
    const limit = parseFloat(String(r['设定上限'] ?? '0'))
    const actual = parseFloat(String(r['当前实际'] ?? '0'))
    return !isNaN(limit) && !isNaN(actual) && actual > limit
  })
}

export function budgetItemDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const item = String(row['预算项'] ?? '未知')
    dist[item] = (dist[item] ?? 0) + 1
  }
  return dist
}