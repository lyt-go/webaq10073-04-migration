import type { EntryRow } from '@/data/types'

export const MODULE = 'assetdir'
export const ENTITY = '资源目录'
export const NAME = '资源目录'
export const OPERATION_TERM = "确认目录"
export const FIELDS = ["目录路径", "文件数量", "总体积", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["目录路径", "文件数量", "总体积"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认目录": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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
      warnings.push(`资源目录${row['登记编号']}未关联扫描记录`)
    }
  }
  return { valid: warnings.length === 0, warnings }
}

/** 计算总文件数量和总容量 */
export function totalStorage(rows: EntryRow[]): { totalFiles: number; totalSize: string } {
  let totalFiles = 0
  let totalSizeValue = 0
  for (const row of rows) {
    const files = parseInt(String(row['文件数量'] ?? '0'), 10)
    if (!isNaN(files)) totalFiles += files
    const sizeStr = String(row['总体积'] ?? '0')
    const size = parseFloat(sizeStr.replace(/[^0-9.]/g, ''))
    if (!isNaN(size)) totalSizeValue += size
  }
  return { totalFiles, totalSize: `${Math.round(totalSizeValue * 100) / 100} KB` }
}

/** 按目录路径去重统计 */
export function directoryPathStats(rows: EntryRow[]): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const row of rows) {
    const path = String(row['目录路径'] ?? '未知')
    stats[path] = (stats[path] ?? 0) + 1
  }
  return stats
}

/** 登记编号校验 */
export function validateRegistrationId(id: string): boolean {
  return /^ASSE-\d{4}$/.test(id)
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
    path: row['目录路径'],
    fileCount: row['文件数量'],
    totalSize: row['总体积'],
    regId: row['登记编号'],
    owner: row['负责人'],
    status: row.status,
  }))
}

/** 找出文件数量最多的目录 */
export function largestDirectories(rows: EntryRow[], topN: number = 5): { path: string; fileCount: number }[] {
  return [...rows]
    .map(r => ({ path: String(r['目录路径']), fileCount: parseInt(String(r['文件数量'] ?? '0'), 10) }))
    .filter(r => !isNaN(r.fileCount))
    .sort((a, b) => b.fileCount - a.fileCount)
    .slice(0, topN)
}