import type { EntryRow } from '@/data/types'

export const MODULE = 'assetdir2'
export const ENTITY = '产物体积'
export const NAME = '产物体积'
export const OPERATION_TERM = "确认体积"
export const FIELDS = ["产物路径", "目标体积", "是否通过", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["产物路径", "目标体积", "是否通过"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认体积": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`产物体积${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

export function passRateStats(rows: EntryRow[]): { pass: number; fail: number; passRate: number } {
  let pass = 0, fail = 0
  for (const row of rows) {
    if (String(row['是否通过']).includes('是') || String(row['是否通过']).includes('通过')) pass++
    else fail++
  }
  return { pass, fail, passRate: pass + fail > 0 ? Math.round((pass / (pass + fail)) * 100) : 0 }
}

export function totalTargetSize(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const size = parseFloat(String(row['目标体积'] ?? '0'))
    if (!isNaN(size)) total += size
  }
  return Math.round(total * 100) / 100
}

export function productPathStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const path = String(row['产物路径'] ?? '未知')
    stats[path] = (stats[path] ?? 0) + 1
  }
  return stats
}

export function validateRegistrationId(id: string): boolean {
  return /^ASSE-\d{4}$/.test(id)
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
    id: row.id, productPath: row['产物路径'], targetSize: row['目标体积'],
    passed: row['是否通过'], regId: row['登记编号'], owner: row['负责人'], status: row.status,
  }))
}

export function oversizedProducts(rows: EntryRow[], threshold: number = 500): EntryRow[] {
  return rows.filter(r => {
    const size = parseFloat(String(r['目标体积'] ?? '0'))
    return !isNaN(size) && size > threshold
  })
}

export function duplicateProductPaths(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const path = String(row['产物路径'] ?? '')
    const count = (map.get(path) ?? 0) + 1
    map.set(path, count)
    if (count > 1) dups.push(path)
  }
  return dups
}