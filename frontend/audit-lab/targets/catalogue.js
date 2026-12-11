import { readReleaseManifest, buildReleasePin } from '../release.js'

export const entryURL = import.meta.url

export async function inspect(detail, context = {}) {
  const { entryNames } = await import('./placement.js')
  const facts = [`资源入口 ${entryNames.catalogue}`]
  let release = null
  if (detail) {
    const envelope = await readReleaseManifest()
    const manifest = envelope.manifest
    const artifacts = new Set(Object.values(manifest).flatMap(entry => [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]))
    facts.push(`构建清单记录 ${artifacts.size} 份发布资源`, ...Array.from(artifacts).slice(0, 4))
    release = buildReleasePin({
      target: 'catalogue',
      targetEntryURL: entryURL,
      pageEntryURL: context.pageEntryURL ?? null,
      manifestEnvelope: envelope,
    })
  }
  return { label: '资源目录', facts, release }
}
