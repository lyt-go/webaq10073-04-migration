# 打包审计台

登记打包审计剖面，记录构建前后各模块的引入链与最终体积分布。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

`npm run build` 会连续产出两套同时在线的发布：

- `dist/`：站点根旧发布（`base=/`），入口 `http://<host>/audit-lab.html`；
- `dist/stage/ops/`：产物取证页迁移到 `/stage/ops/` 的嵌套新发布（`base=/stage/ops/`），
  入口 `http://<host>/stage/ops/audit-lab.html`。

两套构建的入口分块哈希不同；嵌套发布的 HTML 首屏标签、Vite 预加载 helper、
动态分块与 `audit-build-manifest.json` 全部带 `/stage/ops/` 前缀，
冷开与点击后的按需请求都不会落到站点根。清单地址在运行时按当前文档发布路径推导
（`audit-lab/release.js`），不依赖硬编码的站点根。

本地同时托管两套发布：

```bash
cd frontend
npm run serve:releases            # 默认 127.0.0.1:5180，根目录为 dist
# 或使用 Vite 预览（同样能访问 /stage/ops/ 子树，并对响应做 gzip）：
npm run preview -- --port 4173
```

也可以只构建其中一套：`npm run build:root`（根发布）或 `npm run build:stage`
（仅生成 `dist/stage/ops` 嵌套发布）。

### 产物取证与预算复核（双发布工作流）

`audit-lab.html`（Vue 之外的原生 ES 模块多页入口）围绕“发布版本钉版 + 预算复核领取/交接 + 报告签发”：

1. 在任一发布位置选择“依赖图谱”并勾选“同时打开详情”，采集时会读取**当前发布前缀**下的
   `audit-build-manifest.json`，并用实际加载的页面入口分块（`auditLab-*.js`）与
   图谱入口分块（`graph-*.js`）对齐清单中的同名映射，生成发布钉版
   （前缀、入口文件、清单内容指纹、一致性结论）。
2. 只要入口分块与清单版本错配（哪怕两个响应都是 200），该证据立即标记为无效，
   不能进入预算复核，也不能签发报告。
3. 点击“采集该入口”会立即生成采集任务与一笔“待领取”预算复核；清单等待期间
   预算经办即可点“领取这笔复核”。采集回填实测传输字节后，经办有两种办理方式：
   - **按原选择办理**：按该次采集的实测传输与上限出具结论，通过后即可签发；
   - **另立复核并交接原待办**：在“新一版实采”下拉中选择另一版完整采集，
     系统另立一笔复核并把原复核置为“已交接”，原领取被取代，之后不能再从原复核签发；
     原复核卡片与 `window.auditLab.getReviewDisposition(id)` 都能查到它是
     “继续办理（含签发编号）”还是“已交接给另一笔复核（含新复核 id）”。
4. 报告记录签发编号（UUID）、登记编号、发布前缀、页面/产物入口分块、清单指纹与费用
   （本次实采的浏览器传输字节）。台账仍使用迁移前的
   `bundle-audit-desk:browser-evidence-v1` 键并做合并式迁移：根发布与嵌套发布同源共享
   同一份台账，同一登记号在两处各签一份后，旧报告列表仍能同时查到两条报告，
   迁移前的旧报告不会被覆盖。
5. 表单状态（登记号、入口、详情、选中的采集/复核）同步到 URL 查询参数
   （`reg/target/detail/evidence/review`），深链接刷新后恢复；
   “再次打开按需详情”会从当前发布路径重新加载图谱详情分块与清单。

端到端核验脚本（Playwright，覆盖前缀隔离、清单竞态、领取/两条办理分支、
错版拒绝、深链接与双报告留存）位于 `verify/scenario.mjs`，它会自行启动
`frontend/scripts/serve-releases.mjs` 并在结束后关闭；也可用
`USE_EXTERNAL_SERVER=1 BASE=http://127.0.0.1:4173 node verify/scenario.mjs`
针对已运行的服务器执行。

生产预览运行 `npm run preview`。首页可前往路线图册、产物取证与预算复核或分包方案实测。

- 路线图册可分别打开三段剖面并核对浏览器加载记录。
- 产物取证与预算复核可读取当前构建资源和页面请求记录。
- 分包方案实测可运行依赖路径、产物差异、双语交接、分段报告和制品摘要五种场景。运行记录包含实际浏览器传输字节和业务结果，可选择一笔记录按预算签发并下载回执。

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 扫描记录 | `scan` | 扫描记录 | 扫描范围、入口文件、依赖深度 |
| 依赖图谱 | `graph` | 依赖图谱 | 根模块、直接依赖、传递依赖 |
| 补丁模块 | `polyfill` | 补丁模块 | 补丁名称、目标API、体积开销 |
| 转译记录 | `transpite` | 转译记录 | 源语法、目标语法、转换次数 |
| 压缩记录 | `minify` | 压缩记录 | 源文件、压缩算法、压缩比例 |
| 资源目录 | `assetdir` | 资源目录 | 目录路径、文件数量、总体积 |
| 类型文件 | `type_only` | 类型文件 | 声明路径、依赖声明、是否剥离 |
| 桶文件 | `barrel` | 桶文件 | 桶路径、重导出数、是否保留 |
| 外部依赖 | `external` | 外部依赖 | 包名、引入方式、打包结果 |
| 副作用模块 | `sidefx` | 副作用模块 | 模块路径、副作用类型、是否保留 |
| 二进制资源 | `binary` | 二进制资源 | 资源路径、原始体积、编码方式 |
| 环境变量 | `environment` | 环境变量 | 变量名、替换值、注入位置 |
| 产物体积 | `assetdir2` | 产物体积 | 产物路径、目标体积、是否通过 |
| 体积预算 | `size2` | 体积预算 | 预算项、设定上限、当前实际 |
| 审计报告 | `report3` | 审计报告 | 报告标题、审计范围、生成时刻 |
| 趋势分析 | `trend` | 趋势分析 | 分析对象、起始版本、终止版本 |
| 优化建议 | `advise` | 优化建议 | 建议对象、优化方向、预估收益 |
| 体积告警 | `alarm` | 体积告警 | 告警项、告警阈值、当前数值 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `bundle-audit-desk:entries` 这一项，或调用 `resetModule(模块)`。
