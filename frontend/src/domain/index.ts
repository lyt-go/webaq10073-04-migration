import * as scan from './scan'
import * as graph from './graph'
import * as polyfill from './polyfill'
import * as transpite from './transpite'
import * as minify from './minify'
import * as assetdir from './assetdir'
import * as type_only from './type_only'
import * as barrel from './barrel'
import * as external from './external'
import * as sidefx from './sidefx'
import * as binary from './binary'
import * as environment from './environment'
import * as assetdir2 from './assetdir2'
import * as size2 from './size2'
import * as report3 from './report3'
import * as trend from './trend'
import * as advise from './advise'
import * as alarm from './alarm'

const DOMAINS = {
  scan,
  graph,
  polyfill,
  transpite,
  minify,
  assetdir,
  type_only,
  barrel,
  external,
  sidefx,
  binary,
  environment,
  assetdir2,
  size2,
  report3,
  trend,
  advise,
  alarm,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
