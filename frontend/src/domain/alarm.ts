import type { EntryRow } from '@/data/types'

export const MODULE = 'alarm'
export const ENTITY = '体积告警'
export const NAME = '体积告警'
export const OPERATION_TERM = "确认告警"
export const FIELDS = ["告警项", "告警阈值", "当前数值", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["告警项", "告警阈值", "当前数值"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认告警": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
  const size2Ids = new Set<string>((allModules['size2'] ?? []).map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    if (!size2Ids.has(String(row['登记编号'] ?? ''))) {
      warnings.push(`体积告警${row['登记编号']}未关联体积预算记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function alarmTriggeredCount(rows: EntryRow[]): number {
  let triggered = 0
  for (const row of rows) {
    const threshold = parseFloat(String(row['告警阈值'] ?? '0'))
    const current = parseFloat(String(row['当前数值'] ?? '0'))
    if (!isNaN(threshold) && !isNaN(current) && current >= threshold) triggered++
  }
  return triggered
}

export function alertItemDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const item = String(row['告警项'] ?? '未知')
    dist[item] = (dist[item] ?? 0) + 1
  }
  return dist
}

export function severityAnalysis(rows: EntryRow[]): { item: string; severity: string; gap: number }[] {
  return rows.map(r => {
    const threshold = parseFloat(String(r['告警阈值'] ?? '0'))
    const current = parseFloat(String(r['当前数值'] ?? '0'))
    const gap = isNaN(threshold) || isNaN(current) ? 0 : current - threshold
    let severity = '正常'
    if (gap > 50) severity = '严重'
    else if (gap > 20) severity = '警告'
    else if (gap > 0) severity = '注意'
    return { item: String(r['告警项']), severity, gap: Math.round(gap * 100) / 100 }
  })
}

export function validateRegistrationId(id: string): boolean {
  return /^ALAR-\d{4}$/.test(id)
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
    id: row.id, item: row['告警项'], threshold: row['告警阈值'],
    currentValue: row['当前数值'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function triggeredAlarms(rows: EntryRow[]): EntryRow[] {
  return rows.filter(r => {
    const threshold = parseFloat(String(r['告警阈值'] ?? '0'))
    const current = parseFloat(String(r['当前数值'] ?? '0'))
    return !isNaN(threshold) && !isNaN(current) && current >= threshold
  })
}

export function duplicateAlertItems(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const item = String(row['告警项'] ?? '')
    const count = (map.get(item) ?? 0) + 1
    map.set(item, count)
    if (count > 1) dups.push(item)
  }
  return dups
}

export function totalOverThreshold(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const threshold = parseFloat(String(row['告警阈值'] ?? '0'))
    const current = parseFloat(String(row['当前数值'] ?? '0'))
    if (!isNaN(threshold) && !isNaN(current) && current > threshold) {
      total += current - threshold
    }
  }
  return Math.round(total * 100) / 100
}