#!/usr/bin/env node
// 产物取证双发布静态服务器：
//   dist/                 站点根旧发布（base=/）
//   dist/stage/ops/       /stage/ops/ 嵌套迁移发布（base=/stage/ops/）
// 用法：node scripts/serve-releases.mjs [rootDir] [port]
// 环境变量：RELEASE_ROOT、PORT、HOST 也可覆盖。
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(
  process.env.RELEASE_ROOT ?? process.argv[2] ?? path.join(here, '..', 'dist'),
)
const PORT = Number(process.env.PORT ?? process.argv[3] ?? 5180)
const HOST = process.env.HOST ?? '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers)
  res.end(body)
}

async function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0])
  const safe = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '')
  let target = path.join(ROOT, safe)
  if (!target.startsWith(ROOT)) return null
  try {
    const info = await stat(target)
    if (info.isDirectory()) {
      const index = path.join(target, 'index.html')
      if (existsSync(index)) return index
      return null
    }
    return target
  } catch {
    // 干净的目录式深链接兜底到该目录的 index.html（多页应用不做 SPA 回退）。
    if (decoded.endsWith('/')) {
      const index = path.join(target, 'index.html')
      if (existsSync(index)) return index
    }
    return null
  }
}

const server = createServer(async (req, res) => {
  const started = Date.now()
  const url = new URL(req.url, `http://${req.headers.host ?? HOST}`)
  try {
    const file = await resolveFile(url.pathname)
    if (!file) {
      send(res, 404, `Not found: ${url.pathname}`, { 'content-type': 'text/plain; charset=utf-8' })
      console.log(`${req.method} ${url.pathname} -> 404`)
      return
    }
    const ext = path.extname(file).toLowerCase()
    const type = MIME[ext] ?? 'application/octet-stream'
    const body = await readFile(file)
    const noStore = ext === '.html' || ext === '.json'
    send(res, 200, body, {
      'content-type': type,
      'cache-control': noStore ? 'no-store' : 'public, max-age=0',
      'content-length': body.length,
    })
    console.log(`${req.method} ${url.pathname} -> 200 ${body.length}B ${Date.now() - started}ms`)
  } catch (error) {
    send(res, 500, `Server error: ${error.message}`, { 'content-type': 'text/plain; charset=utf-8' })
    console.error(`${req.method} ${url.pathname} -> 500`, error)
  }
})

server.listen(PORT, HOST, () => {
  console.log(`release server serving ${ROOT}`)
  console.log(`  root release : http://${HOST}:${PORT}/audit-lab.html`)
  console.log(`  stage release: http://${HOST}:${PORT}/stage/ops/audit-lab.html`)
})
