import type { EntryRow } from '@/data/types'

export const MODULE = 'polyfill'
export const ENTITY = '补丁模块'
export const NAME = '补丁模块'
export const OPERATION_TERM = "确认补丁"
export const FIELDS = ["补丁名称", "目标API", "体积开销", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["补丁名称", "目标API", "体积开销"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认补丁": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

/** 跨模块校验：补丁必须关联到确认的扫描或图谱 */
export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const scanRows = allModules['scan'] ?? []
  const graphRows = allModules['graph'] ?? []
  const validRefs = new Set<string>()
  for (const r of [...scanRows, ...graphRows]) {
    validRefs.add(String(r['登记编号'] ?? ''))
  }
  for (const row of rows) {
    const ref = String(row['登记编号'] ?? '')
    if (ref && !validRefs.has(ref)) {
      warnings.push(`补丁${ref}未关联到有效扫描或图谱记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

/** 按目标API聚合补丁名称 */
export function groupByTargetApi(rows: EntryRow[]): Record<string, string[]> {
  const groups: Record<string, string[]> = {}
  for (const row of rows) {
    const api = String(row['目标API'] ?? '其他')
    const name = String(row['补丁名称'] ?? '')
    if (!groups[api]) groups[api] = []
    groups[api].push(name)
  }
  return groups
}

/** 计算所有补丁的总体积开销 */
export function totalSizeOverhead(rows: EntryRow[]): number {
  let total = 0
  for (const row of rows) {
    const size = parseFloat(String(row['体积开销'] ?? '0'))
    if (!isNaN(size)) total += size
  }
  return Math.round(total * 100) / 100
}

/** 登记编号校验：POLY-NNNN */
export function validateRegistrationId(id: string): boolean {
  return /^POLY-\d{4}$/.test(id)
}

/** 批量校验完整性与一致性 */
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

/** 导出补丁JSON数据 */
export function exportData(rows: EntryRow[]): object[] {
  return rows.map(row => ({
    id: row.id,
    name: row['补丁名称'],
    targetApi: row['目标API'],
    sizeOverhead: row['体积开销'],
    regId: row['登记编号'],
    owner: row['负责人'],
    version: row['生效版本'],
    note: row['附注'],
    status: row.status,
    abnormal: row.abnormal,
  }))
}

/** 按体积开销分级统计 */
export function sizeClassification(rows: EntryRow[]): { small: number; medium: number; large: number } {
  let small = 0, medium = 0, large = 0
  for (const row of rows) {
    const size = parseFloat(String(row['体积开销'] ?? '0'))
    if (isNaN(size)) continue
    if (size <= 5) small++
    else if (size <= 20) medium++
    else large++
  }
  return { small, medium, large }
}

/** 检测API重复补丁 */
export function apiDuplicationCheck(rows: EntryRow[]): string[] {
  const apiSet = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const api = String(row['目标API'] ?? '')
    const count = (apiSet.get(api) ?? 0) + 1
    apiSet.set(api, count)
  }
  for (const [api, count] of apiSet) {
    if (count > 1) dups.push(api)
  }
  return dups
}