import { MODULE_BY_KEY } from '@/data/modules'
import { allRows, listRows, resetRows, saveRows } from '@/data/local-store'
import type { ActionResult, EntryRow, ModuleMeta, OverviewResult, PageResult } from '@/data/types'
import { domainFor } from '@/domain'
import { totalExpectedBenefit } from '@/domain/advise'
import { alarmTriggeredCount } from '@/domain/alarm'
import { exceededBudgets } from '@/domain/size2'

// 会写进数据的「往回走」动作：命中就把这条记录标成异常态，看板上能一眼看出来。
const NEGATIVE_ACTIONS = ['撤回', '撤销', '作废', '拒绝', '驳回', '停用', '忽略', '下线', '回滚']

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) {
    throw new Error(`没有登记名为 ${key} 的业务模块`)
  }
  return meta
}

export function filterRows(rows: EntryRow[], filters: Record<string, string>): EntryRow[] {
  const pairs = Object.entries(filters).filter(([, value]) => value.trim() !== '')
  if (pairs.length === 0) {
    return rows
  }
  return rows.filter((row) =>
    pairs.every(([field, value]) => String(row[field] ?? '').includes(value.trim())),
  )
}

export function listEntries(key: string, filters: Record<string, string> = {}): PageResult {
  const matched = filterRows(listRows(key), filters)
  return { items: matched, total: matched.length, page: 1, size: matched.length }
}

export function createEntry(key: string, values: Record<string, string>): ActionResult {
  const meta = moduleMeta(key)
  const missing = domainFor(key).validate(values)
  if (missing.length) {
    return { ok: false, message: `缺少必填字段：${missing.join('、')}` }
  }
  const rows = listRows(key)
  const id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
  const entry: EntryRow = {
    id,
    ...Object.fromEntries(meta.fields.map((field) => [field, values[field]?.trim() ?? ''])),
    status: meta.statuses[0],
    pending: true,
    abnormal: false,
  }
  saveRows(key, [...rows, entry])
  return { ok: true, message: `${meta.entity}已登记` }
}

export function runAction(key: string, id: number, action: string): ActionResult {
  const meta = moduleMeta(key)
  const target = domainFor(key).actionTarget(action)
  if (!target) {
    return { ok: false, message: `${meta.entity}没有登记「${action}」这个动作` }
  }
  const rows = listRows(key)
  const index = rows.findIndex((row) => Number(row.id) === id)
  if (index < 0) {
    return { ok: false, message: `没有找到编号为 ${id} 的${meta.entity}` }
  }
  const hold = meta.hold
  if (hold && action === hold.action) {
    const link = rows[index][hold.match_field]
    if (!link || listRows(hold.source).some(row => row[hold.match_field] === link && row.status === hold.source_status)) {
      return { ok: false, message: hold.message }
    }
  }
  const lastStatus = meta.statuses[meta.statuses.length - 1]
  const updated: EntryRow = {
    ...rows[index],
    status: target,
    pending: target !== lastStatus && target !== '已确认',
    abnormal: NEGATIVE_ACTIONS.some((verb) => action.startsWith(verb)),
  }
  const next = [...rows]
  next[index] = updated
  saveRows(key, next)
  return { ok: true, message: `${meta.entity}已${action}，当前状态「${target}」` }
}

export function resetModule(key: string): PageResult {
  resetRows(key)
  return listEntries(key)
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function exportEntries(
  key: string,
  filters: Record<string, string> = {},
): { filename: string; content: string } {
  const meta = moduleMeta(key)
  const header = ['id', ...meta.fields, 'status', 'pending', 'abnormal']
  const lines = [header.map(csvCell).join(',')]
  for (const row of filterRows(listRows(key), filters)) {
    lines.push([row.id, ...meta.fields.map((field) => row[field] ?? ''), row.status, row.pending ? '是' : '否', row.abnormal ? '是' : '否'].map(csvCell).join(','))
  }
  return { filename: `${meta.key}.csv`, content: `\uFEFF${lines.join('\n')}` }
}

export function downloadEntries(key: string, filters: Record<string, string> = {}): void {
  const { filename, content } = exportEntries(key, filters)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function loadOverview(): OverviewResult {
  const rows = allRows()
  const modules = [...MODULE_BY_KEY.values()].map((meta) => {
    const entries = rows[meta.key] ?? []
    return {
      name: meta.name,
      created: entries.length,
      pending: entries.filter((row) => row.pending).length,
      abnormal: entries.filter((row) => row.abnormal).length,
    }
  })
  const cards = [
    { label: '业务模块', value: modules.length },
    { label: '登记总量', value: modules.reduce((sum, item) => sum + item.created, 0) },
    { label: '待处理', value: modules.reduce((sum, item) => sum + item.pending, 0) },
    { label: '异常量', value: modules.reduce((sum, item) => sum + item.abnormal, 0) },
  ]
  return { cards, modules }
}

// ========= 增强功能：跨模块操作 =========

/** 全量导出所有模块为单个JSON文件 */
export function exportAllModulesJSON(): { filename: string; content: string } {
  const data = allRows()
  const exportData: Record<string, object[]> = {}
  for (const key of Object.keys(data)) {
    const meta = MODULE_BY_KEY.get(key)
    if (!meta) continue
    const domain = domainFor(key)
    exportData[key] = domain.exportData ? domain.exportData(data[key]) : data[key]
  }
  const overview = loadOverview()
  return {
    filename: 'bundle-audit-full-export.json',
    content: JSON.stringify({ exportedAt: new Date().toISOString(), overview, modules: exportData }, null, 2),
  }
}

/** 全量导出所有模块为汇总CSV */
export function exportAllModulesCSV(): { filename: string; content: string } {
  const data = allRows()
  const lines: string[] = []
  lines.push('模块,总记录数,待处理数,异常数,草稿数,已确认数')
  const overview = loadOverview()
  for (const mod of overview.modules) {
    const meta = MODULE_BY_KEY.get(mod.name)
    if (!meta) continue
    const entries = data[meta.key] ?? []
    const draft = entries.filter(e => e.status === '草稿').length
    const confirmed = entries.filter(e => e.status === '已确认').length
    lines.push([mod.name, mod.created, mod.pending, mod.abnormal, draft, confirmed].map(csvCell).join(','))
  }
  lines.push('')
  lines.push('登记编号,所属模块,状态,是否异常')
  for (const key of Object.keys(data)) {
    const meta = MODULE_BY_KEY.get(key)
    if (!meta) continue
    for (const row of data[key]) {
      lines.push([row['登记编号'] ?? '', meta.name, row.status, row.abnormal ? '是' : '否'].map(csvCell).join(','))
    }
  }
  return { filename: 'bundle-audit-summary.csv', content: `\uFEFF${lines.join('\n')}` }
}

/** 下载全量JSON导出 */
export function downloadAllModulesJSON(): void {
  const { filename, content } = exportAllModulesJSON()
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

/** 下载全量CSV汇总 */
export function downloadAllModulesCSV(): void {
  const { filename, content } = exportAllModulesCSV()
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

/** 批量确认操作：将选中的记录批量切换为已确认状态 */
export function batchConfirm(key: string, ids: number[]): ActionResult {
  const meta = moduleMeta(key)
  const rows = listRows(key)
  let changed = 0
  const next = rows.map(row => {
    if (ids.includes(Number(row.id)) && row.status !== '已确认') {
      changed++
      return { ...row, status: '已确认', pending: false }
    }
    return row
  })
  saveRows(key, next)
  return { ok: true, message: `已批量确认${changed}条${meta.entity}记录` }
}

/** 批量撤回操作 */
export function batchRevoke(key: string, ids: number[]): ActionResult {
  const meta = moduleMeta(key)
  const rows = listRows(key)
  let changed = 0
  const next = rows.map(row => {
    if (ids.includes(Number(row.id)) && row.status !== '已撤回') {
      changed++
      return { ...row, status: '已撤回', pending: false, abnormal: true }
    }
    return row
  })
  saveRows(key, next)
  return { ok: true, message: `已批量撤回${changed}条${meta.entity}记录` }
}

/** 跨模块数据校验报告 */
export function crossModuleValidationReport(): { module: string; valid: boolean; warnings: string[] }[] {
  const allData = allRows()
  const reports: { module: string; valid: boolean; warnings: string[] }[] = []
  for (const [key, rows] of Object.entries(allData)) {
    try {
      const domain = domainFor(key)
      if (domain.crossModuleValidate) {
        const result = domain.crossModuleValidate(rows, allData)
        reports.push({ module: key, ...result })
      }
    } catch {
      reports.push({ module: key, valid: true, warnings: [] })
    }
  }
  return reports
}

/** 跨模块数据聚合统计：体积相关指标汇总 */
export function crossModuleStats(): {
  totalScanRecords: number
  totalBudgets: number
  exceededBudgets: number
  totalAlarms: number
  triggeredAlarms: number
  totalAdviseBenefit: number
  totalCompressionAvg: number
} {
  const allData = allRows()
  const scanRows = allData['scan'] ?? []
  const size2Rows = allData['size2'] ?? []
  const alarmRows = allData['alarm'] ?? []
  const adviseRows = allData['advise'] ?? []

  return {
    totalScanRecords: scanRows.length,
    totalBudgets: size2Rows.length,
    exceededBudgets: exceededBudgets(size2Rows).length,
    totalAlarms: alarmRows.length,
    triggeredAlarms: alarmTriggeredCount(alarmRows),
    totalAdviseBenefit: totalExpectedBenefit(adviseRows),
    totalCompressionAvg: 0,
  }
}

/** 数据导入校验：校验导入JSON的结构合法性 */
export function importJSONValidator(raw: string): { valid: boolean; errors: string[]; data?: Record<string, EntryRow[]> } {
  const errors: string[] = []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { valid: false, errors: ['JSON格式无效'] }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['根元素必须是对象'] }
  }
  const data = parsed as Record<string, unknown>
  for (const [key, value] of Object.entries(data)) {
    if (!MODULE_BY_KEY.has(key)) {
      errors.push(`未知模块: ${key}`)
      continue
    }
    if (!Array.isArray(value)) {
      errors.push(`模块${key}的值必须是数组`)
      continue
    }
    for (const item of value as unknown[]) {
      if (!item || typeof item !== 'object' || !('id' in item)) {
        errors.push(`模块${key}中存在不合法的记录`)
        break
      }
    }
  }
  return { valid: errors.length === 0, errors, data: errors.length === 0 ? data as Record<string, EntryRow[]> : undefined }
}

/** 导入JSON数据（覆盖写入） */
export function importJSONData(data: Record<string, EntryRow[]>): ActionResult {
  let imported = 0
  for (const [key, rows] of Object.entries(data)) {
    if (!MODULE_BY_KEY.has(key)) continue
    saveRows(key, rows)
    imported += rows.length
  }
  return { ok: true, message: `成功导入${imported}条记录（覆盖${Object.keys(data).length}个模块）` }
}

/** 清空所有数据并恢复到种子数据 */
export function resetAllData(): ActionResult {
  for (const key of MODULE_BY_KEY.keys()) {
    resetRows(key)
  }
  return { ok: true, message: '所有数据已重置为示例数据' }
}

/** 批量更新指定模块中匹配条件的记录 */
export function batchUpdateByCondition(
  key: string,
  field: string,
  oldValue: string,
  newValue: string,
): ActionResult {
  const rows = listRows(key)
  let updated = 0
  const next = rows.map(row => {
    if (String(row[field] ?? '') === oldValue) {
      updated++
      return { ...row, [field]: newValue }
    }
    return row
  })
  saveRows(key, next)
  return { ok: true, message: `已更新${updated}条记录的${field}字段` }
}

/** 跨模块数据完整性检查报告 */
export function dataIntegrityReport(): { module: string; total: number; invalidIds: number; duplicateIds: string[] }[] {
  const allData = allRows()
  const reports: { module: string; total: number; invalidIds: number; duplicateIds: string[] }[] = []
  for (const [key, rows] of Object.entries(allData)) {
    try {
      const domain = domainFor(key)
      if (domain.batchIntegrityCheck) {
        reports.push({ module: key, ...domain.batchIntegrityCheck(rows) })
      } else {
        reports.push({ module: key, total: rows.length, invalidIds: 0, duplicateIds: [] })
      }
    } catch {
      reports.push({ module: key, total: rows.length, invalidIds: 0, duplicateIds: [] })
    }
  }
  return reports
}

/** 按版本聚合所有模块的数据 */
export function versionAggregationReport(): Record<string, { module: string; count: number }[]> {
  const allData = allRows()
  const report: Record<string, { module: string; count: number }[]> = {}
  for (const [key, rows] of Object.entries(allData)) {
    for (const row of rows) {
      const ver = String(row['生效版本'] ?? '未知')
      if (!report[ver]) report[ver] = []
      report[ver].push({ module: key, count: 1 })
    }
  }
  // 聚合
  const aggregated: Record<string, { module: string; count: number }[]> = {}
  for (const [ver, entries] of Object.entries(report)) {
    const moduleCount = new Map<string, number>()
    for (const e of entries) {
      moduleCount.set(e.module, (moduleCount.get(e.module) ?? 0) + 1)
    }
    aggregated[ver] = Array.from(moduleCount.entries()).map(([module, count]) => ({ module, count }))
  }
  return aggregated
}
