import type { EntryRow } from '@/data/types'

export const MODULE = 'binary'
export const ENTITY = '二进制资源'
export const NAME = '二进制资源'
export const OPERATION_TERM = "确认二进制"
export const FIELDS = ["资源路径", "原始体积", "编码方式", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["资源路径", "原始体积", "编码方式"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认二进制": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`二进制资源${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function encodingDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const enc = String(row['编码方式'] ?? '未知')
    dist[enc] = (dist[enc] ?? 0) + 1
  }
  return dist
}

export function totalOriginalSize(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const size = parseFloat(String(row['原始体积'] ?? '0'))
    if (!isNaN(size)) total += size
  }
  return Math.round(total * 100) / 100
}

export function validateRegistrationId(id: string): boolean {
  return /^BINA-\d{4}$/.test(id)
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
    id: row.id, path: row['资源路径'], originalSize: row['原始体积'],
    encoding: row['编码方式'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function largestBinaryResources(rows: EntryRow[], topN: number = 5): { path: string; size: number }[] {
  return [...rows]
    .map(r => ({ path: String(r['资源路径']), size: parseFloat(String(r['原始体积'] ?? '0')) }))
    .filter(r => !isNaN(r.size))
    .sort((a, b) => b.size - a.size)
    .slice(0, topN)
}

export function duplicatePaths(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const path = String(row['资源路径'] ?? '')
    const count = (map.get(path) ?? 0) + 1
    map.set(path, count)
    if (count > 1) dups.push(path)
  }
  return dups
}