<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">打包审计台</h1>
      <nav class="nav-list">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
      </nav>
      <div class="side-actions">
        <button class="side-btn" data-testid="export-all-json" type="button" @click="handleExportAllJSON">
          全量导出JSON
        </button>
        <button class="side-btn" data-testid="export-all-csv" type="button" @click="handleExportAllCSV">
          全量导出CSV
        </button>
        <button class="side-btn danger" data-testid="reset-all" type="button" @click="handleResetAll">
          重置所有数据
        </button>
      </div>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">登记打包审计剖面，记录构建前后各模块的引入链与最终体积分布。</span>
        <span class="head-version">v1.0.0 | 前端工程与安全</span>
      </header>
      <RouterView :key="$route.path" />
    </main>

    <Transition name="toast">
      <div v-if="toastMessage" class="toast-bar">
        {{ toastMessage }}
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { downloadAllModulesJSON, downloadAllModulesCSV, resetAllData } from '@/api/local-service'

const navItems = [
  { label: "运营概览", path: "/" },
  { label: "扫描记录", path: "/scan" },
  { label: "依赖图谱", path: "/graph" },
  { label: "补丁模块", path: "/polyfill" },
  { label: "转译记录", path: "/transpite" },
  { label: "压缩记录", path: "/minify" },
  { label: "资源目录", path: "/assetdir" },
  { label: "类型文件", path: "/type_only" },
  { label: "桶文件", path: "/barrel" },
  { label: "外部依赖", path: "/external" },
  { label: "副作用模块", path: "/sidefx" },
  { label: "二进制资源", path: "/binary" },
  { label: "环境变量", path: "/environment" },
  { label: "产物体积", path: "/assetdir2" },
  { label: "体积预算", path: "/size2" },
  { label: "审计报告", path: "/report3" },
  { label: "趋势分析", path: "/trend" },
  { label: "优化建议", path: "/advise" },
  { label: "体积告警", path: "/alarm" },
]

const toastMessage = ref('')

function showToast(msg: string) {
  toastMessage.value = msg
  setTimeout(() => { toastMessage.value = '' }, 2500)
}

function handleExportAllJSON() {
  downloadAllModulesJSON()
  showToast('全量JSON导出成功')
}

function handleExportAllCSV() {
  downloadAllModulesCSV()
  showToast('全量CSV导出成功')
}

function handleResetAll() {
  if (!confirm('确定要重置所有数据吗？此操作不可恢复！')) return
  resetAllData()
  showToast('所有数据已重置为示例数据')
  window.location.reload()
}
</script>