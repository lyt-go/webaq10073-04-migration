import type { EntryRow } from '@/data/types'

export const MODULE = 'report3'
export const ENTITY = '审计报告'
export const NAME = '审计报告'
export const OPERATION_TERM = "发布报告"
export const FIELDS = ["报告标题", "审计范围", "生成时刻", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["报告标题", "审计范围", "生成时刻"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"发布报告": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`审计报告${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function auditScopeDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const scope = String(row['审计范围'] ?? '未知')
    dist[scope] = (dist[scope] ?? 0) + 1
  }
  return dist
}

export function reportsByTimeRange(rows: EntryRow[], start: string, end: string): EntryRow[] {
  return rows.filter(r => {
    const time = String(r['生成时刻'] ?? '')
    return time >= start && time <= end
  })
}

export function validateRegistrationId(id: string): boolean {
  return /^REPO-\d{4}$/.test(id)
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
    id: row.id, title: row['报告标题'], auditScope: row['审计范围'],
    generatedAt: row['生成时刻'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function reportTitleStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const title = String(row['报告标题'] ?? '未知')
    stats[title] = (stats[title] ?? 0) + 1
  }
  return stats
}

export function duplicateReportTitles(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const title = String(row['报告标题'] ?? '')
    const count = (map.get(title) ?? 0) + 1
    map.set(title, count)
    if (count > 1) dups.push(title)
  }
  return dups
}