<template>
  <section class="page" :data-module="meta.key">
    <header class="page-head">
      <div>
        <h2>{{ meta.name }}</h2>
        <p class="page-desc">{{ meta.desc }}</p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-create" type="button" @click="openCreate">
          登记{{ meta.entity }}
        </button>
        <button class="btn" data-testid="export" type="button" @click="exportRows">
          导出{{ meta.name }}清单
        </button>
        <button class="btn" data-testid="batch-confirm" type="button" :disabled="!selectedIds.length" @click="batchConfirmAction">
          批量确认 ({{ selectedIds.length }})
        </button>
        <button class="btn ghost" data-testid="batch-revoke" type="button" :disabled="!selectedIds.length" @click="batchRevokeAction">
          批量撤回
        </button>
      </div>
    </header>

    <div class="stat-row">
      <article v-for="item in stats" :key="item.label" class="stat-card">
        <span class="stat-label">{{ item.label }}</span>
        <strong class="stat-value">{{ item.value }}</strong>
      </article>
    </div>

    <p class="status-legend">
      <span v-for="item in statusSummary" :key="item.status" class="legend-item">
        {{ item.status }}：{{ item.count }}
      </span>
    </p>

    <!-- 跨模块校验警告 -->
    <div v-if="crossWarnings.length" class="cross-warning-bar">
      <strong>跨模块校验警告：</strong>
      <ul>
        <li v-for="w in crossWarnings.slice(0, 3)" :key="w">{{ w }}</li>
      </ul>
      <span v-if="crossWarnings.length > 3">...还有 {{ crossWarnings.length - 3 }} 条警告</span>
    </div>

    <form class="filter-bar" @submit.prevent="reload">
      <label v-for="field in filterFields" :key="field" class="filter-item">
        <span>{{ field }}</span>
        <input v-model="filters[field]" :data-testid="`filter-${field}`" :placeholder="`按${field}检索`" />
      </label>
      <button class="btn" data-testid="query" type="submit">查询</button>
      <button class="btn ghost" data-testid="reset" type="button" @click="resetFilters">重置条件</button>
    </form>

    <div class="table-scroll"><table class="data-table">
      <thead>
        <tr>
          <th style="width:40px">
            <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" />
          </th>
          <th v-for="column in meta.fields" :key="column">{{ column }}</th>
          <th>当前状态</th>
          <th>可执行动作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="String(row.id)" :data-testid="`row-${row.id}`" :data-status="String(row.status)" :class="{ 'selected-row': selectedIds.includes(Number(row.id)) }">
          <td>
            <input type="checkbox" :checked="selectedIds.includes(Number(row.id))" @change="toggleRowSelect(Number(row.id))" />
          </td>
          <td v-for="column in meta.fields" :key="column">{{ row[column] ?? '—' }}</td>
          <td>{{ row.status }}</td>
          <td class="row-actions">
            <button
              v-for="action in meta.actions"
              :key="action"
              class="link"
              type="button"
              :data-testid="`action-${row.id}-${action}`"
              @click="runAction(action, row)"
            >
              {{ action }}
            </button>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="meta.fields.length + 3" class="empty-state">
            暂无{{ meta.name }}数据，可先登记{{ meta.entity }}
          </td>
        </tr>
      </tbody>
    </table></div>

    <!-- 跨模块关联数据展示 -->
    <div v-if="relatedModules.length" class="related-modules">
      <h3>关联模块数据</h3>
      <div class="related-grid">
        <div v-for="related in relatedModules" :key="related.key" class="related-card">
          <h4>{{ related.name }}</h4>
          <p>关联记录：{{ related.count }} 条</p>
          <p>异常记录：{{ related.abnormal }} 条</p>
        </div>
      </div>
    </div>

    <div v-if="showCreate" class="modal-backdrop" data-testid="create-modal">
      <form class="modal" @submit.prevent="submitCreate">
        <h3>登记{{ meta.entity }}</h3>
        <label v-for="field in meta.fields" :key="field" class="create-field">
          <span>{{ field }}</span>
          <input v-model="createValues[field]" :data-testid="`create-${field}`" :required="meta.fields.slice(0, 3).includes(field)" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="showCreate = false">取消</button>
          <button class="btn primary" data-testid="submit-create" type="submit" :disabled="creating">
            {{ creating ? '提交中…' : '确认登记' }}
          </button>
        </div>
      </form>
    </div>

    <footer class="page-foot">
      <span>共 {{ total }} 条{{ meta.name }}记录</span>
      <span v-if="errorMessage" class="error-text">{{ errorMessage }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import {
  createEntry,
  downloadEntries,
  listEntries,
  moduleMeta,
  runAction as applyAction,
  batchConfirm,
  batchRevoke,
  crossModuleValidationReport,
} from '@/api/local-service'
import { allRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

const props = defineProps<{ moduleKey: string }>()
const meta = moduleMeta(props.moduleKey)
const rows = ref<EntryRow[]>([])
const total = ref(0)
const errorMessage = ref('')
const filters = ref<Record<string, string>>({})
const filterFields = meta.fields.slice(0, 3)
const showCreate = ref(false)
const creating = ref(false)
const createValues = ref<Record<string, string>>({})
const selectedIds = ref<number[]>([])
const crossWarnings = ref<string[]>([])

const stats = computed(() => [
  { label: meta.metrics[0], value: total.value },
  { label: meta.metrics[1], value: rows.value.filter((row) => row.status === meta.statuses[1]).length },
  {
    label: meta.metrics[2],
    value: rows.value.filter((row) => row.status === (meta.statuses.includes('已确认') ? '已确认' : meta.statuses[meta.statuses.length - 1])).length,
  },
])

const statusSummary = computed(() =>
  meta.statuses.map((status) => ({
    status,
    count: rows.value.filter((row) => String(row.status) === status).length,
  })),
)

const allSelected = computed(() =>
  rows.value.length > 0 && selectedIds.value.length === rows.value.length,
)

// 跨模块关联数据
const relatedModules = computed(() => {
  const allData = allRows()
  const currentIds = new Set(rows.value.map(r => String(r['登记编号'] ?? '')))
  const related: { key: string; name: string; count: number; abnormal: number }[] = []
  for (const [modKey, modRows] of Object.entries(allData)) {
    if (modKey === meta.key) continue
    const matched = modRows.filter(r => currentIds.has(String(r['登记编号'] ?? '')))
    if (matched.length > 0) {
      const modMeta = moduleMeta(modKey)
      related.push({
        key: modKey,
        name: modMeta.name,
        count: matched.length,
        abnormal: matched.filter(r => r.abnormal).length,
      })
    }
  }
  return related
})

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = []
  } else {
    selectedIds.value = rows.value.map(r => Number(r.id))
  }
}

function toggleRowSelect(id: number) {
  const idx = selectedIds.value.indexOf(id)
  if (idx >= 0) {
    selectedIds.value.splice(idx, 1)
  } else {
    selectedIds.value.push(id)
  }
}

function resetFilters() {
  filters.value = {}
  void reload()
}

async function exportRows() {
  errorMessage.value = ''
  try {
    await downloadEntries(meta.key, filters.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导出失败'
  }
}

function openCreate() {
  createValues.value = Object.fromEntries(meta.fields.map((field) => [field, '']))
  errorMessage.value = ''
  showCreate.value = true
}

async function submitCreate() {
  creating.value = true
  errorMessage.value = ''
  try {
    const result = await createEntry(meta.key, createValues.value)
    if (!result.ok) throw new Error(result.message)
    showCreate.value = false
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登记失败'
  } finally {
    creating.value = false
  }
}

async function runAction(action: string, row: EntryRow) {
  errorMessage.value = ''
  try {
    const result = await applyAction(meta.key, Number(row.id), action)
    if (!result.ok) throw new Error(result.message)
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '操作失败'
  }
}

async function batchConfirmAction() {
  errorMessage.value = ''
  try {
    const result = await batchConfirm(meta.key, selectedIds.value)
    if (!result.ok) throw new Error(result.message)
    selectedIds.value = []
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '批量确认失败'
  }
}

async function batchRevokeAction() {
  errorMessage.value = ''
  try {
    const result = await batchRevoke(meta.key, selectedIds.value)
    if (!result.ok) throw new Error(result.message)
    selectedIds.value = []
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '批量撤回失败'
  }
}

function updateCrossWarnings() {
  const report = crossModuleValidationReport()
  const current = report.find(r => r.module === meta.key)
  crossWarnings.value = current?.warnings ?? []
}

let requestNumber = 0
async function reload() {
  const current = ++requestNumber
  errorMessage.value = ''
  try {
    const payload = await listEntries(meta.key, filters.value)
    if (current !== requestNumber) return
    rows.value = payload.items
    total.value = payload.total
    updateCrossWarnings()
  } catch (error) {
    if (current === requestNumber) errorMessage.value = error instanceof Error ? error.message : '业务列表读取失败'
  }
}

watch(() => props.moduleKey, () => {
  selectedIds.value = []
  reload()
})

onMounted(reload)
</script>