import type { EntryRow } from './types'

// 示例数据：首次打开时播种，之后浏览器里的改动优先，重置才会回到这份。
// 每个模块 5 条记录，数据之间有关联关系：登记编号跨模块相互引用
export const SEED_ROWS: Record<string, EntryRow[]> = {
  "scan": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "扫描范围": "全量入口文件扫描", "入口文件": "src/index.ts",
      "依赖深度": "3", "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "初次全量扫描"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "扫描范围": "核心模块深度扫描", "入口文件": "src/main.ts",
      "依赖深度": "5", "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "核心业务模块专项扫描"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "扫描范围": "第三方依赖扫描", "入口文件": "src/vendor.ts",
      "依赖深度": "2", "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "已通过审计确认"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "扫描范围": "动态导入模块扫描", "入口文件": "src/lazy.ts",
      "依赖深度": "4", "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "动态加载路径分析"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "扫描范围": "公共组件库扫描", "入口文件": "src/shared/index.ts",
      "依赖深度": "3", "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "公共组件依赖梳理"
    }
  ],
  "graph": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "根模块": "App", "直接依赖": "15", "传递依赖": "48",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "基于SCAN-0001生成"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "根模块": "Router", "直接依赖": "8", "传递依赖": "32",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "路由模块依赖链"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "根模块": "Store", "直接依赖": "12", "传递依赖": "56",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "状态管理依赖图谱"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "根模块": "Dashboard", "直接依赖": "20", "传递依赖": "78",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "仪表盘依赖全景"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "根模块": "SharedLib", "直接依赖": "6", "传递依赖": "25",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "共享库依赖关系"
    }
  ],
  "polyfill": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "补丁名称": "core-js/es/promise", "目标API": "Promise",
      "体积开销": "12.5", "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "Promise polyfill"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "补丁名称": "core-js/es/array/find", "目标API": "Array.prototype.find",
      "体积开销": "3.2", "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "Array方法补丁"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "补丁名称": "regenerator-runtime", "目标API": "async/await",
      "体积开销": "28.7", "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "异步运行时补丁"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "补丁名称": "whatwg-fetch", "目标API": "fetch",
      "体积开销": "8.9", "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "Fetch API补丁"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "补丁名称": "intersection-observer", "目标API": "IntersectionObserver",
      "体积开销": "15.3", "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "懒加载观察器补丁"
    }
  ],
  "transpite": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "源语法": "ES2020", "目标语法": "ES5", "转换次数": "128",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "ES2020→ES5降级转译"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "源语法": "TypeScript 5.0", "目标语法": "ES2018", "转换次数": "256",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "TS→ES2018转译"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "源语法": "JSX", "目标语法": "createElement", "转换次数": "512",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "JSX转换确认"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "源语法": "ES2022", "目标语法": "ES2020", "转换次数": "64",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "轻微降级转译"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "源语法": "SCSS", "目标语法": "CSS", "转换次数": "96",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "样式预处理转译"
    }
  ],
  "minify": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "源文件": "bundle.js", "压缩算法": "terser", "压缩比例": "45",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "Terser压缩55%"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "源文件": "vendor.bundle.js", "压缩算法": "esbuild", "压缩比例": "62",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "Esbuild快速压缩"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "源文件": "styles.css", "压缩算法": "cssnano", "压缩比例": "38",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "CSS压缩确认"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "源文件": "chunk-2a3b.js", "压缩算法": "swc", "压缩比例": "55",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "SWC压缩chunk"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "源文件": "shared.css", "压缩算法": "lightningcss", "压缩比例": "72",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "LightningCSS高性能压缩"
    }
  ],
  "assetdir": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "目录路径": "assets/images", "文件数量": 45, "总体积": "2.3MB",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "图片资源目录"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "目录路径": "assets/fonts", "文件数量": 12, "总体积": "1.8MB",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "字体资源目录"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "目录路径": "assets/icons", "文件数量": 68, "总体积": "0.9MB",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "图标资源目录"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "目录路径": "assets/audio", "文件数量": 8, "总体积": "5.2MB",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "音频资源目录"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "目录路径": "assets/video", "文件数量": 3, "总体积": "12.5MB",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "视频资源目录"
    }
  ],
  "type_only": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "声明路径": "types/api.d.ts", "依赖声明": "@types/node", "是否剥离": "是",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "API类型声明剥离"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "声明路径": "types/global.d.ts", "依赖声明": "@types/jest", "是否剥离": "否",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "全局类型声明保留"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "声明路径": "types/models.d.ts", "依赖声明": "none", "是否剥离": "是",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "模型类型纯声明"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "声明路径": "types/env.d.ts", "依赖声明": "vite/client", "是否剥离": "否",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "环境变量类型保留"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "声明路径": "types/vendor.d.ts", "依赖声明": "@types/lodash", "是否剥离": "是",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "第三方类型剥离"
    }
  ],
  "barrel": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "桶路径": "src/components/index.ts", "重导出数": "15", "是否保留": "是",
      "登记编号": "GRAP-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "组件桶保留"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "桶路径": "src/utils/index.ts", "重导出数": "8", "是否保留": "否",
      "登记编号": "GRAP-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "工具桶移除优化"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "桶路径": "src/hooks/index.ts", "重导出数": "12", "是否保留": "是",
      "登记编号": "GRAP-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "Hooks桶保留"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "桶路径": "src/services/index.ts", "重导出数": "6", "是否保留": "否",
      "登记编号": "GRAP-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "服务桶拆分"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "桶路径": "src/store/index.ts", "重导出数": "20", "是否保留": "是",
      "登记编号": "GRAP-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "Store桶大重导出"
    }
  ],
  "external": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "包名": "lodash", "引入方式": "tree-shaking", "打包结果": "按需打入",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "Lodash按需"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "包名": "moment", "引入方式": "全量引入", "打包结果": "整体打入",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "Moment整体打进"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "包名": "dayjs", "引入方式": "exclude", "打包结果": "外部排除",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "Dayjs外部CDN"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "包名": "echarts", "引入方式": "dynamic import", "打包结果": "异步chunk",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "ECharts异步加载"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "包名": "axios", "引入方式": "tree-shaking", "打包结果": "按需打入",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "Axios按需引入"
    }
  ],
  "sidefx": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "模块路径": "src/init/i18n.ts", "副作用类型": "全局注册", "是否保留": "是",
      "登记编号": "GRAP-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "国际化初始化"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "模块路径": "src/init/css-vars.js", "副作用类型": "CSS变量注入", "是否保留": "否",
      "登记编号": "GRAP-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "CSS变量疑似可移除"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "模块路径": "src/init/analytics.ts", "副作用类型": "全局监听", "是否保留": "是",
      "登记编号": "GRAP-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "埋点初始化必需"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "模块路径": "src/init/service-worker.ts", "副作用类型": "Worker注册", "是否保留": "是",
      "登记编号": "GRAP-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "SW注册副作用"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "模块路径": "src/init/polyfill-auto.ts", "副作用类型": "polyfill注入", "是否保留": "否",
      "登记编号": "GRAP-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "自动polyfill可移"
    }
  ],
  "binary": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "资源路径": "assets/img/logo.png", "原始体积": "128KB", "编码方式": "base64内联",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "Logo内联base64"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "资源路径": "assets/font/roboto.woff2", "原始体积": "256KB", "编码方式": "直接引用",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "字体直接引用"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "资源路径": "assets/data/config.json", "原始体积": "64KB", "编码方式": "JSON内联",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "配置文件内联"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "资源路径": "assets/img/banner.jpg", "原始体积": "512KB", "编码方式": "CDN外链",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "Banner外链CDN"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "资源路径": "assets/wasm/parser.wasm", "原始体积": "1.2MB", "编码方式": "streaming",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "WASM流式加载"
    }
  ],
  "environment": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "变量名": "VITE_API_BASE", "替换值": "https://api.example.com", "注入位置": "vite.config.ts",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "API基准地址"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "变量名": "VITE_APP_TITLE", "替换值": "打包审计台", "注入位置": "index.html",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "应用标题注入"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "变量名": "VITE_BUILD_TIME", "替换值": "__BUILD_TIME__", "注入位置": "define",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "构建时间标记"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "变量名": "VITE_CDN_PREFIX", "替换值": "https://cdn.example.com", "注入位置": "vite.config.ts",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "CDN前缀配置"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "变量名": "VITE_FEATURE_FLAGS", "替换值": "{\"newUI\":true}", "注入位置": "define",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "功能开关注入"
    }
  ],
  "assetdir2": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "产物路径": "dist/index.html", "目标体积": "5KB", "是否通过": "是",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "入口HTML通过检查"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "产物路径": "dist/assets/bundle-abc123.js", "目标体积": "350KB", "是否通过": "否",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "主bundle超预算"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "产物路径": "dist/assets/vendor-def456.js", "目标体积": "200KB", "是否通过": "是",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "Vendor包正常"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "产物路径": "dist/assets/styles-ghi789.css", "目标体积": "50KB", "是否通过": "是",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "样式产物正常"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "产物路径": "dist/assets/chart-jkl012.js", "目标体积": "180KB", "是否通过": "是",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "图表chunk正常"
    }
  ],
  "size2": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "预算项": "主bundle", "设定上限": "300KB", "当前实际": "285KB",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "主bundle未超预算"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "预算项": "Vendor包", "设定上限": "200KB", "当前实际": "215KB",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "Vendor包超预算15KB"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "预算项": "CSS总量", "设定上限": "80KB", "当前实际": "62KB",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "CSS在预算内"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "预算项": "图片资源", "设定上限": "3MB", "当前实际": "2.1MB",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "图片资源在预算内"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "预算项": "字体资源", "设定上限": "1MB", "当前实际": "0.8MB",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "字体在预算内"
    }
  ],
  "report3": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "报告标题": "v2.1.0打包审计报告", "审计范围": "全量扫描", "生成时刻": "2024-01-15 10:30:00",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "全量审计报告草稿"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "报告标题": "v2.1.1核心模块审计", "审计范围": "核心模块", "生成时刻": "2024-01-18 14:20:00",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "核心模块专项审计"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "报告标题": "v2.0.5安全审计报告", "审计范围": "第三方依赖", "生成时刻": "2024-01-10 09:00:00",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "第三方依赖安全审计"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "报告标题": "v2.2.0性能审计报告", "审计范围": "动态导入", "生成时刻": "2024-02-01 16:45:00",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "动态导入性能审计"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "报告标题": "v2.1.2公共组件审计", "审计范围": "公共组件", "生成时刻": "2024-01-22 11:00:00",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "公共组件审计初稿"
    }
  ],
  "trend": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "分析对象": "主bundle体积", "起始版本": "v2.0.0", "终止版本": "v2.1.0",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "主bundle增长趋势"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "分析对象": "Vendor包体积", "起始版本": "v2.0.0", "终止版本": "v2.1.1",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "Vendor包增长分析"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "分析对象": "CSS体积", "起始版本": "v2.0.0", "终止版本": "v2.0.5",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "CSS体积变化趋势"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "分析对象": "chunk数量", "起始版本": "v2.1.0", "终止版本": "v2.2.0",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "chunk数量趋势"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "分析对象": "首屏加载时间", "起始版本": "v2.0.0", "终止版本": "v2.1.2",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "首屏加载趋势分析"
    }
  ],
  "advise": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "建议对象": "moment.js", "优化方向": "替换为dayjs", "预估收益": "45KB",
      "登记编号": "SCAN-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "Moment→Dayjs可节省45KB"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "建议对象": "lodash全量", "优化方向": "按需引入", "预估收益": "120KB",
      "登记编号": "SCAN-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "Lodash按需可省120KB"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "建议对象": "echarts", "优化方向": "异步加载", "预估收益": "680KB",
      "登记编号": "SCAN-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "ECharts异步节省680KB"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "建议对象": "base64图片", "优化方向": "转CDN外链", "预估收益": "384KB",
      "登记编号": "SCAN-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "Base64内联转外链"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "建议对象": "重复样式", "优化方向": "CSS去重", "预估收益": "28KB",
      "登记编号": "SCAN-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "CSS重复样式清理"
    }
  ],
  "alarm": [
    {
      "id": 1, "status": "草稿", "pending": true, "abnormal": false,
      "告警项": "主bundle超限", "告警阈值": "300KB", "当前数值": "285KB",
      "登记编号": "SIZE-0001", "负责人": "张三",
      "生效版本": "v2.1.0", "附注": "接近阈值但未触发"
    },
    {
      "id": 2, "status": "待确认", "pending": true, "abnormal": true,
      "告警项": "Vendor包超限", "告警阈值": "200KB", "当前数值": "215KB",
      "登记编号": "SIZE-0002", "负责人": "李四",
      "生效版本": "v2.1.1", "附注": "已触发告警"
    },
    {
      "id": 3, "status": "已确认", "pending": false, "abnormal": false,
      "告警项": "CSS超限", "告警阈值": "80KB", "当前数值": "62KB",
      "登记编号": "SIZE-0003", "负责人": "王五",
      "生效版本": "v2.0.5", "附注": "CSS正常未触发"
    },
    {
      "id": 4, "status": "已确认", "pending": false, "abnormal": false,
      "告警项": "图片超限", "告警阈值": "3MB", "当前数值": "2.1MB",
      "登记编号": "SIZE-0004", "负责人": "赵六",
      "生效版本": "v2.2.0", "附注": "图片正常"
    },
    {
      "id": 5, "status": "草稿", "pending": true, "abnormal": false,
      "告警项": "首屏JS超限", "告警阈值": "150KB", "当前数值": "142KB",
      "登记编号": "SIZE-0005", "负责人": "张三",
      "生效版本": "v2.1.2", "附注": "首屏JS接近阈值"
    }
  ],
}