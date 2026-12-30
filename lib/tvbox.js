/**
 * 幕间 MUJIAN · TVBox 风格「影视配置（多仓）」支持
 *
 * TVBox 配置是一份 JSON：sites 里列着一组资源站。常见两类：
 *  - type 1：CMS 采集站（苹果 CMS 接口，JSON），可直接用 ac=list / ac=videolist 查询并播放；
 *  - type 3：爬虫站（Java 的 csp_* jar、drpy 的 JS、Python 的 py_*），需要 TVBox 的爬虫内核，本插件不能直接运行。
 * 这里只解析配置、请求 CMS 接口、规范化片单/线路，并把 HLS 播放列表改写到同源代理。
 */
import fs from 'node:fs'
import path from 'node:path'
import { normalizeYear, normalizeRating } from './util.js'

const UA = 'okhttp/3.13.1'
const CONFIG_TTL = 6 * 60 * 60 * 1000
const PROBE_TTL = 10 * 60 * 1000

/** 去掉 JSON 里的 // 与 /* *\/ 注释（字符串内不动），再清理尾逗号。TVBox 配置几乎都带注释。 */
export function stripJsonComments(text) {
  let src = String(text ?? '').replace(/^\uFEFF/, '')
  let out = ''
  let i = 0
  const n = src.length
  let inStr = false
  let quote = ''
  while (i < n) {
    const c = src[i]
    const c2 = src[i + 1]
    if (inStr) {
      out += c
      if (c === '\\') { out += c2 ?? ''; i += 2; continue }
      if (c === quote) inStr = false
      i++
      continue
    }
    if (c === '"' || c === "'") { inStr = true; quote = c; out += c; i++; continue }
    if (c === '/' && c2 === '/') {
      while (i < n && src[i] !== '\n' && src[i] !== '\r') i++
      continue
    }
    if (c === '/' && c2 === '*') {
      i += 2
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++
      i += 2
      continue
    }
    out += c
    i++
  }
  // 清理尾逗号： } 或 ] 之前的逗号（简单逐字符处理，字符串内保持原样）
  let res = ''
  inStr = false
  quote = ''
  for (let k = 0; k < out.length; k++) {
    const c = out[k]
    if (inStr) {
      res += c
      if (c === '\\') { res += out[k + 1] ?? ''; k++; continue }
      if (c === quote) inStr = false
      continue
    }
    if (c === '"' || c === "'") { inStr = true; quote = c; res += c; continue }
    if (c === ',') {
      let j = k + 1
      while (j < out.length && /\s/.test(out[j])) j++
      if (out[j] === '}' || out[j] === ']') continue
    }
    res += c
  }
  return res
}

function safeStr(v, max = 400) {
  if (v === null || v === undefined) return ''
  return String(v).trim().slice(0, max)
}

/** 把一个 TVBox site 归类：cms=可直接播；spider=需要爬虫内核，暂不支持 */
export function classifySite(site) {
  const type = Number(site?.type)
  const api = safeStr(site?.api, 600)
  const hasHttp = /^https?:\/\//i.test(api)
  if (type === 1 && hasHttp) {
    return { kind: 'cms', playable: true, reason: '' }
  }
  if (type === 3) {
    const ext = safeStr(site?.ext, 200)
    const jar = safeStr(site?.jar, 200)
    if (jar || /^csp_/i.test(api) || api === 'csp_Demo' || /\.jar(\?|$)/i.test(ext)) {
      return { kind: 'spider', playable: false, reason: '需要 TVBox 爬虫内核（Java 爬虫 .jar），当前版本未内置，暂不能直接播放' }
    }
    if (/\.js(\?|$)/i.test(api) || /\.js(\?|$)/i.test(ext)) {
      return { kind: 'spider', playable: false, reason: '需要 TVBox 爬虫内核（drpy JS 爬虫），当前版本未内置，暂不能直接播放' }
    }
    return { kind: 'spider', playable: false, reason: '需要 TVBox 爬虫内核（type 3），当前版本未内置，暂不能直接播放' }
  }
  if (type === 4) return { kind: 'spider', playable: false, reason: '需要 TVBox 爬虫内核（type 4），当前版本未内置，暂不能直接播放' }
  if (type === 0) return { kind: 'unsupported', playable: false, reason: 'type 0 旧式 XML 资源站，暂不支持' }
  return { kind: 'unsupported', playable: false, reason: '不支持的资源站类型（type ' + (Number.isFinite(type) ? type : '?') + '）' }
}

/** 解析 TVBox 配置文本 → 规范化配置（sites 带可播标记与稳定索引） */
export function parseTvboxConfig(text) {
  const raw = stripJsonComments(text)
  let json
  try { json = JSON.parse(raw) } catch (e) {
    const snippet = String(e?.message || e).slice(0, 120)
    throw new Error('配置不是合法 JSON：' + snippet)
  }
  if (!json || typeof json !== 'object' || !Array.isArray(json.sites)) {
    throw new Error('配置里没有 sites 列表，可能不是 TVBox 风格配置')
  }
  const sites = []
  let cms = 0
  let spider = 0
  let unsupported = 0
  json.sites.slice(0, 5000).forEach((s, i) => {
    if (!s || typeof s !== 'object') return
    const cls = classifySite(s)
    if (cls.kind === 'cms') cms++
    else if (cls.kind === 'spider') spider++
    else unsupported++
    const key = safeStr(s.key, 80) || ('site_' + i)
    sites.push({
      index: sites.length,
      key,
      name: safeStr(s.name, 120) || key || ('资源站 ' + (i + 1)),
      type: Number(s.type),
      api: safeStr(s.api, 600),
      kind: cls.kind,
      playable: cls.playable,
      reason: cls.reason,
      jar: safeStr(s.jar, 200),
      ext: safeStr(s.ext, 200),
      searchable: Number(s.searchable) !== 0,
      quickSearch: Number(s.quickSearch) === 1,
    })
  })
  return {
    warningText: safeStr(json.warningText || json.warning_text, 300),
    spider: safeStr(json.spider, 200),
    counts: { sites: sites.length, cms, spider, unsupported, parses: Array.isArray(json.parses) ? json.parses.length : 0, lives: Array.isArray(json.lives) ? json.lives.length : 0 },
    sites,
  }
}

/** 一组线路：from 与 url 都用 $$$ 分隔线路，线路内 # 分隔剧集，剧集「名称$地址」 */
export function parsePlayLines(from, url) {
  const flags = String(from ?? '').split('$$$')
  const groups = String(url ?? '').split('$$$')
  const total = Math.max(flags.length, groups.length)
  const lines = []
  for (let i = 0; i < total; i++) {
    const flag = safeStr(flags[i], 80) || ('线路 ' + (i + 1))
    const group = groups[i] || ''
    const episodes = []
    for (const seg of group.split('#')) {
      const s = seg.trim()
      if (!s) continue
      const p = s.indexOf('$')
      if (p < 0) continue
      const name = s.slice(0, p).trim()
      const u = s.slice(p + 1).trim()
      if (!/^https?:\/\//i.test(u)) continue
      episodes.push({ name: name || ('第 ' + (episodes.length + 1) + ' 集'), url: u })
    }
    if (episodes.length) lines.push({ index: i, flag, episodes })
  }
  return lines
}

/** 判断一条地址能不能直接当媒体流播；返回 'hls' | 'http' | '' */
export function mediaKind(url) {
  const u = String(url || '')
  if (/\.m3u8(\?|#|$)/i.test(u)) return 'hls'
  if (/\.(mp4|m4v|webm|flv|mov|mkv)(\?|#|$)/i.test(u)) return 'http'
  return ''
}

/**
 * 从线路里选可直连的：优先 m3u8（HLS，任何浏览器都能放），其次直链文件；
 * 播放页/iframe 页面（没有媒体后缀）会被丢弃。
 */
export function pickPlayableLines(lines) {
  const playable = []
  for (const line of lines || []) {
    const eps = []
    for (const e of line.episodes) {
      const kind = mediaKind(e.url)
      if (!kind) continue
      eps.push({ name: e.name, url: e.url, kind })
    }
    if (!eps.length) continue
    const hasHls = eps.some((e) => e.kind === 'hls')
    const flagHint = /hls|m3u8/i.test(line.flag || '')
    const score = hasHls || flagHint ? 0 : 1
    playable.push({ index: line.index, flag: line.flag, score, episodes: eps })
  }
  playable.sort((a, b) => a.score - b.score || b.episodes.length - a.episodes.length)
  return playable
}

/** 代理地址（同源，前端与 HLS 重写共用） */
export function proxiedUrl(kind, sourceId, absUrl) {
  const p = kind === 'hls' ? '/api/mujian/tvbox/hls' : '/api/mujian/tvbox/stream'
  return p + '?source=' + encodeURIComponent(sourceId) + '&url=' + encodeURIComponent(absUrl)
}

/**
 * 把 m3u8 文本里的分片 / 密钥 / 子播放列表地址改成走同源代理。
 * master playlist：变体流与 URI 属性都指向 hls 代理；media playlist：分片与 KEY/MAP 指向 stream 代理。
 */
export function rewritePlaylist(text, baseUrl, sourceId) {
  const src = String(text ?? '')
  const isMaster = /#EXT-X-STREAM-INF/i.test(src) || /#EXT-X-MEDIA:/i.test(src)
  const abs = (u) => {
    try { return new URL(u, baseUrl).href } catch { return '' }
  }
  const lines = src.split(/\r?\n/)
  const out = []
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) { out.push(raw); continue }
    if (line.startsWith('#')) {
      out.push(raw.replace(/URI="([^"]+)"/g, (m, u) => {
        if (/^data:/i.test(u)) return m
        const a = abs(u)
        if (!a) return m
        return 'URI="' + proxiedUrl(isMaster ? 'hls' : 'stream', sourceId, a) + '"'
      }))
      continue
    }
    const a = abs(line)
    if (!a) { out.push(raw); continue }
    out.push(proxiedUrl(isMaster ? 'hls' : 'stream', sourceId, a))
  }
  return out.join('\n')
}

function stripHtml(v) {
  return String(v ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 3000)
}

function toInt(v, fallback = 0) {
  const n = Number.parseInt(String(v ?? ''), 10)
  return Number.isFinite(n) ? n : fallback
}

/** 规范化片单条目（列表用）；pic 走同源图片代理 */
export function normalizeBrief(site, it) {
  return {
    vodId: String(it?.vod_id ?? ''),
    name: safeStr(it?.vod_name, 200) || '未命名',
    remarks: safeStr(it?.vod_remarks || it?.vod_version, 80),
    year: normalizeYear(it?.vod_year),
    typeName: safeStr(it?.type_name, 120),
    score: normalizeRating(it?.vod_score ?? it?.vod_douban_score),
    pic: it?.vod_pic ? ('/api/mujian/tvbox/art?source=' + encodeURIComponent(site.sourceId) + '&url=' + encodeURIComponent(String(it.vod_pic))) : '',
  }
}

/** 规范化详情（含可用线路，默认选最优线路） */
export function normalizeDetail(site, item) {
  const lines = parsePlayLines(item?.vod_play_from, item?.vod_play_url)
  const playable = pickPlayableLines(lines)
  const base = {
    vodId: String(item?.vod_id ?? ''),
    siteKey: site.key,
    siteName: site.name,
    title: safeStr(item?.vod_name, 200) || '未命名',
    year: normalizeYear(item?.vod_year),
    score: normalizeRating(item?.vod_score ?? item?.vod_douban_score),
    remarks: safeStr(item?.vod_remarks || item?.vod_version, 80),
    overview: stripHtml(item?.vod_content || item?.vod_blurb || ''),
    actors: safeStr(item?.vod_actor, 300),
    director: safeStr(item?.vod_director, 200),
    area: safeStr(item?.vod_area, 80),
    typeName: safeStr(item?.type_name, 120),
    pic: item?.vod_pic ? ('/api/mujian/tvbox/art?source=' + encodeURIComponent(site.sourceId) + '&url=' + encodeURIComponent(String(item.vod_pic))) : '',
    lineSummary: lines.map((l) => ({ flag: l.flag, count: l.episodes.length })),
    playableLineCount: playable.length,
  }
  if (!playable.length) {
    return { ...base, ok: false, episodes: [], playable: false, reason: '这个资源站只提供了播放页或爬虫线路，当前版本还不能直接播放（换一部或换一个资源站试试）' }
  }
  const best = playable[0]
  return {
    ...base,
    ok: true,
    playable: true,
    playFrom: best.flag,
    episodes: best.episodes.map((e, i) => ({ index: i, name: e.name, url: e.url, kind: e.kind })),
  }
}

/** 服务：拉配置（缓存到 dataDir/tvbox）、查 CMS、选片 */
export class TvboxService {
  constructor({ dataDir, log }) {
    this.dir = path.join(dataDir, 'tvbox')
    this.log = log || (() => {})
    this.mem = new Map()
    this.probe = new Map()
  }

  cacheFile(source) {
    return path.join(this.dir, String(source.id || 'source').replace(/[^a-zA-Z0-9_-]/g, '_') + '.json')
  }

  async fetchConfig(source, timeoutMs = 20000) {
    const res = await fetch(source.url, {
      headers: { 'user-agent': UA, accept: '*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    if (!res.ok) throw new Error('配置地址返回 HTTP ' + res.status)
    return text
  }

  parseAndStore(source, text) {
    const parsed = parseTvboxConfig(text)
    const data = { url: source.url, fetchedAt: Date.now(), ...parsed }
    try {
      fs.mkdirSync(this.dir, { recursive: true })
      const file = this.cacheFile(source)
      const tmp = file + '.' + process.pid + '.tmp'
      fs.writeFileSync(tmp, JSON.stringify(data), 'utf8')
      fs.renameSync(tmp, file)
    } catch (err) { this.log('warn', 'TVBox 配置缓存写入失败：' + String(err?.message || err)) }
    this.mem.set(source.id, data)
    return data
  }

  readCache(source) {
    if (source.url && this.mem.has(source.id) && this.mem.get(source.id).url === source.url) return this.mem.get(source.id)
    try {
      const file = this.cacheFile(source)
      if (!fs.existsSync(file)) return null
      const data = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (data && data.url === source.url) { this.mem.set(source.id, data); return data }
    } catch { /* ignore */ }
    return null
  }

  async loadConfig(source, { force = false } = {}) {
    const cached = this.readCache(source)
    if (!force && cached && Date.now() - (cached.fetchedAt || 0) < CONFIG_TTL) return { ...cached, stale: false }
    try {
      const text = await this.fetchConfig(source)
      return this.parseAndStore(source, text)
    } catch (err) {
      if (cached) return { ...cached, stale: true, warning: '刷新配置失败，正在使用上次缓存：' + String(err?.message || err) }
      throw err
    }
  }

  publicConfig(cfg, source) {
    const sites = (cfg.sites || []).map((s) => {
      if (!source || s.kind !== 'cms' || !s.playable) return s
      const probe = this.probe.get(this.probeKey(source, s)) || null
      return probe ? { ...s, probe } : s
    })
    return {
      url: cfg.url,
      fetchedAt: cfg.fetchedAt,
      stale: Boolean(cfg.stale),
      warning: cfg.warning || '',
      warningText: cfg.warningText || '',
      counts: cfg.counts,
      sites,
    }
  }

  probeKey(source, site) {
    return String(source.id || '') + '|' + String(source.url || '') + '|' + String(site.key || '')
  }

  setProbe(source, site, result) {
    const rec = {
      ok: Boolean(result.ok),
      error: result.error ? String(result.error) : '',
      ms: Number(result.ms) || 0,
      checkedAt: Date.now(),
    }
    this.probe.set(this.probeKey(source, site), rec)
    return rec
  }

  /** 真实探测单个 CMS 站点是否可连通；爬虫站直接返回 skipped，不参与“可播放”。 */
  async probeSite(source, site, { timeoutMs = 8000 } = {}) {
    if (!site || site.kind !== 'cms' || !site.playable) {
      return { ok: false, skipped: true, error: (site && site.reason) || '不是可直接播放的 CMS 资源站', ms: 0, checkedAt: Date.now() }
    }
    const t0 = Date.now()
    try {
      const j = await this.cmsRequest(site.api, { ac: 'list' }, timeoutMs)
      if (!Array.isArray(j.class) && !Array.isArray(j.list)) throw new Error('接口没有返回分类或片单')
      return this.setProbe(source, site, { ok: true, ms: Date.now() - t0 })
    } catch (err) {
      this.log('warn', `TVBox 资源站「${site.name || site.key}」连通性检测失败：` + String(err?.message || err))
      return this.setProbe(source, site, { ok: false, error: String(err?.message || err), ms: Date.now() - t0 })
    }
  }

  /** 并发探测配置里的全部 CMS 站点（带 10 分钟内存缓存）；成功/失败都会带错误原因返回。 */
  async probeSites(source, { force = false, timeoutMs = 8000 } = {}) {
    const cfg = await this.loadConfig(source)
    const targets = (cfg.sites || []).filter((s) => s.kind === 'cms' && s.playable)
    const now = Date.now()
    const statuses = {}
    const todo = []
    for (const site of targets) {
      const cached = this.probe.get(this.probeKey(source, site))
      if (!force && cached && now - cached.checkedAt < PROBE_TTL) statuses[site.key] = cached
      else todo.push(site)
    }
    let next = 0
    const worker = async () => {
      while (next < todo.length) {
        const site = todo[next++]
        statuses[site.key] = await this.probeSite(source, site, { timeoutMs })
      }
    }
    await Promise.all(Array.from({ length: Math.min(6, todo.length) }, () => worker()))
    return { statuses }
  }

  /** 记录真实请求（片单/详情等）的成败，供资源站列表实时纠正“可播放”标签。 */
  async cmsForSite(source, site, params, timeoutMs = 15000) {
    const t0 = Date.now()
    try {
      const j = await this.cmsRequest(site.api, params, timeoutMs)
      this.setProbe(source, site, { ok: true, ms: Date.now() - t0 })
      return j
    } catch (err) {
      this.setProbe(source, site, { ok: false, error: String(err?.message || err), ms: Date.now() - t0 })
      throw err
    }
  }

  async resolveSite(source, siteKey) {
    const cfg = await this.loadConfig(source)
    const site = cfg.sites.find((s) => String(s.key) === String(siteKey))
    if (!site) throw new Error('资源站不存在或配置已更新，请刷新配置')
    if (site.kind === 'cms' && site.playable) return { cfg, site }
    throw new Error(site.reason || '这个资源站需要 TVBox 爬虫内核，当前版本暂不能直接播放')
  }

  siteInfo(site, source) {
    return { key: site.key, name: site.name, sourceId: source.id }
  }

  async cmsRequest(api, params, timeoutMs = 15000) {
    let u
    try { u = new URL(api) } catch { throw new Error('资源站接口地址无效') }
    // 配置里的接口可能自带 ?ac=list 等参数：统一由我们覆盖
    u.searchParams.delete('t'); u.searchParams.delete('pg'); u.searchParams.delete('wd'); u.searchParams.delete('ids')
    for (const [k, v] of Object.entries(params || {})) {
      if (v === undefined || v === null || v === '') u.searchParams.delete(k)
      else u.searchParams.set(k, String(v))
    }
    let res
    try {
      res = await fetch(u.href, {
        headers: { 'user-agent': UA, accept: 'application/json, text/plain, */*' },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      throw new Error('资源站连接失败：' + String(err?.name === 'TimeoutError' ? '超时' : (err?.message || err)))
    }
    const text = await res.text()
    if (!res.ok) throw new Error('资源站返回 HTTP ' + res.status)
    const first = text.trim().slice(0, 1)
    if (first === '<') throw new Error('这个资源站返回的不是 JSON 接口（可能是 XML 或播放页），暂不支持')
    let data
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')) } catch { throw new Error('资源站返回的数据无法解析') }
    if (!data || typeof data !== 'object') throw new Error('资源站返回了空数据')
    return data
  }

  /** 目录：分类列表 + 最新片单（ac=list） */
  async catalog(source, siteKey) {
    const { site } = await this.resolveSite(source, siteKey)
    const j = await this.cmsForSite(source, site, { ac: 'list' })
    const classes = []
    for (const c of Array.isArray(j.class) ? j.class : []) {
      const name = safeStr(c?.type_name, 80)
      const id = safeStr(c?.type_id, 40)
      if (!name || !id) continue
      classes.push({ id, name, pid: safeStr(c?.type_pid, 40) || '0', parent: Number(c?.type_pid) === 0 })
    }
    const latest = (Array.isArray(j.list) ? j.list : []).map((it) => normalizeBrief(site, it)).filter((x) => x.vodId)
    return { site: this.siteInfo(site, source), classes, latest, pageCount: toInt(j.pagecount, 1) || 1, total: toInt(j.total, latest.length) }
  }

  /** 片单：按分类 / 关键词 / 页码（ac=videolist&pg=&t=&wd=） */
  async list(source, siteKey, { typeId, page, wd } = {}) {
    const { site } = await this.resolveSite(source, siteKey)
    const pg = Math.max(1, toInt(page, 1))
    const keyword = safeStr(wd, 60)
    const params = { ac: 'videolist', pg }
    if (keyword) params.wd = keyword
    else if (typeId) params.t = safeStr(typeId, 40)
    const j = await this.cmsForSite(source, site, params)
    const raw = Array.isArray(j.list) ? j.list : []
    const items = raw.map((it) => normalizeBrief(site, it)).filter((x) => x.vodId)
    const pageCount = Math.max(1, toInt(j.pagecount, 1))
    const total = toInt(j.total ?? j.recordcount, 0)
    return { site: this.siteInfo(site, source), items, page: Math.min(pg, Math.max(1, pageCount)), pageCount, total, keyword, typeId: keyword ? '' : safeStr(typeId, 40) }
  }

  /** 详情：按 vod_id 取单条，规范化线路与剧集 */
  async detail(source, siteKey, vodId) {
    const { site } = await this.resolveSite(source, siteKey)
    const id = safeStr(vodId, 60)
    if (!id) throw new Error('缺少视频 ID')
    let j = await this.cmsForSite(source, site, { ac: 'videolist', ids: id })
    let item = Array.isArray(j.list) ? j.list.find((x) => String(x?.vod_id) === id) || j.list[0] : null
    if (!item) {
      // 有的资源站 ids 查询不生效，退回按关键词搜一次，再找同名 id
      j = await this.cmsForSite(source, site, { ac: 'videolist', wd: id })
      item = Array.isArray(j.list) ? j.list.find((x) => String(x?.vod_id) === id) || null : null
    }
    if (!item) throw new Error('资源站里找不到这条视频（可能已下架）')
    const detail = normalizeDetail(site, item)
    return { site: this.siteInfo(site, source), detail }
  }
}

export const TVBOX_UA = UA
