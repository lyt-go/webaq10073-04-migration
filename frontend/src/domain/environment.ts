import type { EntryRow } from '@/data/types'

export const MODULE = 'environment'
export const ENTITY = '环境变量'
export const NAME = '环境变量'
export const OPERATION_TERM = "确认环境"
export const FIELDS = ["变量名", "替换值", "注入位置", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["变量名", "替换值", "注入位置"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认环境": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`环境变量${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function injectionSiteDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const site = String(row['注入位置'] ?? '未知')
    dist[site] = (dist[site] ?? 0) + 1
  }
  return dist
}

export function variableNameStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const name = String(row['变量名'] ?? '未知')
    stats[name] = (stats[name] ?? 0) + 1
  }
  return stats
}

export function validateRegistrationId(id: string): boolean {
  return /^ENVI-\d{4}$/.test(id)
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
    id: row.id, variableName: row['变量名'], replacementValue: row['替换值'],
    injectionSite: row['注入位置'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function duplicateVariableNames(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const name = String(row['变量名'] ?? '')
    const count = (map.get(name) ?? 0) + 1
    map.set(name, count)
    if (count > 1) dups.push(name)
  }
  return dups
}

export function sensitiveValueCheck(rows: EntryRow[]): { variable: string; isEncrypted: boolean }[] {
  const sensitive = ['token', 'key', 'secret', 'password', 'credential']
  return rows
    .filter(r => sensitive.some(s => String(r['变量名'] ?? '').toLowerCase().includes(s)))
    .map(r => ({ variable: String(r['变量名']), isEncrypted: String(r['替换值']).startsWith('***') }))
}