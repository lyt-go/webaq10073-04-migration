import type { EntryRow } from '@/data/types'

export const MODULE = 'minify'
export const ENTITY = '压缩记录'
export const NAME = '压缩记录'
export const OPERATION_TERM = "确认压缩"
export const FIELDS = ["源文件", "压缩算法", "压缩比例", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["源文件", "压缩算法", "压缩比例"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认压缩": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

/** 跨模块校验 */
export function crossModuleValidate(rows: EntryRow[], allModules: Record<string, EntryRow[]>): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []
  const scanIds = new Set<string>((allModules['scan'] ?? []).map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    if (!scanIds.has(String(row['登记编号'] ?? ''))) {
      warnings.push(`压缩记录${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

/** 按压缩算法分别统计 */
export function algorithmDistribution(rows: EntryRow[]): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const row of rows) {
    const algo = String(row['压缩算法'] ?? '未知')
    dist[algo] = (dist[algo] ?? 0) + 1
  }
  return dist
}

/** 计算平均压缩比例 */
export function averageCompressionRatio(rows: EntryRow[]): number {
  let total = 0, count = 0
  for (const row of rows) {
    const ratio = parseFloat(String(row['压缩比例'] ?? '0'))
    if (!isNaN(ratio)) { total += ratio; count++ }
  }
  return count > 0 ? Math.round((total / count) * 100) / 100 : 0
}

/** 登记编号校验 */
export function validateRegistrationId(id: string): boolean {
  return /^MINI-\d{4}$/.test(id)
}

/** 批量校验 */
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

/** 导出JSON数据 */
export function exportData(rows: EntryRow[]): object[] {
  return rows.map(row => ({
    id: row.id,
    sourceFile: row['源文件'],
    algorithm: row['压缩算法'],
    ratio: row['压缩比例'],
    regId: row['登记编号'],
    owner: row['负责人'],
    version: row['生效版本'],
    status: row.status,
  }))
}

/** 找到压缩比例最优的记录 */
export function bestCompressionRecords(rows: EntryRow[], topN: number = 3): EntryRow[] {
  return [...rows]
    .filter(r => !isNaN(parseFloat(String(r['压缩比例'] ?? 'NaN'))))
    .sort((a, b) => parseFloat(String(b['压缩比例'])) - parseFloat(String(a['压缩比例'])))
    .slice(0, topN)
}

/** 源文件重复检查 */
export function duplicateSourceFiles(rows: EntryRow[]): string[] {
  const map = new Map<string, number>()
  const dups: string[] = []
  for (const row of rows) {
    const file = String(row['源文件'] ?? '')
    const count = (map.get(file) ?? 0) + 1
    map.set(file, count)
    if (count > 1) dups.push(file)
  }
  return dups
}