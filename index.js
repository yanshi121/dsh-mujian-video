/**
 * 幕间 MUJIAN · 宿主端
 *
 * 职责：
 *  - 数据：%DSH_HOME%/mujian/config.json（设置、分类、网络源）与 records.json（手动元数据、进度、探针缓存）
 *  - 视频库：本地文件夹扫描（分类 → 作品文件夹 → 剧集），导入/移动/撤销，分类增删改
 *  - 播放：/api/mujian/stream 按需直出 / 重封装 / 转码成浏览器可播的分片 MP4（全部依赖插件本地的 ffmpeg）
 *  - 网络源：直链、HLS(m3u8 直出)、WebDAV（PROPFIND 列表 + 代理拉流；账号密码明文存本机）
 *  - ffmpeg：首次启用自动下载到数据目录，不写 PATH；设置页可检查更新/重新下载
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { createStore } from './lib/store.js'
import { Library } from './lib/library.js'
import { FfmpegManager, remuxArgs, transcodeArgs, assetForPlatform } from './lib/ffmpeg.js'
import { WebDavClient } from './lib/webdav.js'
import { TvboxService, TVBOX_UA, rewritePlaylist } from './lib/tvbox.js'
import { getSubtitleVtt } from './lib/subtitles.js'
import { statSafe } from './lib/util.js'
import { canRemux, canPlayRaw } from './lib/metadata.js'

const API_PREFIX = '/api/mujian'
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))

function jsonResponse(payload, status = 200) {
  return Response.json(payload, { status, headers: { 'cache-control': 'no-store' } })
}

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase()
  return ({
    '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
    '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo', '.flv': 'video/x-flv', '.ts': 'video/mp2t',
    '.ogg': 'video/ogg', '.ogv': 'video/ogg', '.3gp': 'video/3gpp', '.wmv': 'video/x-ms-wmv',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
    '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif',
  })[ext] || 'application/octet-stream'
}

function parseRange(header, size) {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim())
  if (!m) return null
  let start = m[1] === '' ? null : Number(m[1])
  let end = m[2] === '' ? null : Number(m[2])
  if (start === null && end === null) return null
  if (start === null) { start = Math.max(0, size - end); end = size - 1 }
  else if (end === null || end >= size) end = size - 1
  if (start > end || start >= size) return { invalid: true }
  return { start, end }
}

function nodeToWeb(nodeStream) {
  return Readable.toWeb(nodeStream)
}

function safeJson(body) {
  return body && typeof body === 'object' ? body : {}
}

function cleanSettingsPatch(patch, current) {
  const next = { ...current }
  if (!patch || typeof patch !== 'object') return next
  for (const k of ['useNfo', 'parseFilename', 'autoNext', 'autoDownloadFfmpeg']) {
    if (typeof patch[k] === 'boolean') next[k] = patch[k]
  }
  if (typeof patch.defaultVolume === 'number' && Number.isFinite(patch.defaultVolume)) {
    next.defaultVolume = Math.max(0, Math.min(1, patch.defaultVolume))
  }
  if (typeof patch.subtitleAuto === 'boolean') next.subtitleAuto = patch.subtitleAuto
  if (['s', 'm', 'l', 'xl'].includes(patch.subtitleSize)) next.subtitleSize = patch.subtitleSize
  if (['white', 'yellow', 'cyan', 'green'].includes(patch.subtitleColor)) next.subtitleColor = patch.subtitleColor
  if (['dark', 'black', 'none'].includes(patch.subtitleBg)) next.subtitleBg = patch.subtitleBg
  return next
}

function normalizeSourceInput(input, existing, cfg) {
  const s = existing ? { ...existing } : {
    id: '', name: '', kind: 'direct', url: '', username: '', password: '',
    enabled: true, lastStatus: '', lastCheckedAt: 0, order: cfg.sources.length,
  }
  if (typeof input.name === 'string') s.name = input.name.trim().slice(0, 80)
  if (typeof input.kind === 'string' && ['direct', 'hls', 'webdav', 'tvbox'].includes(input.kind)) s.kind = input.kind
  if (typeof input.url === 'string') s.url = input.url.trim()
  if (!s.url) throw new Error('请填写地址')
  let u
  try { u = new URL(s.url) } catch { throw new Error('地址格式不正确') }
  if (!/^https?:$/.test(u.protocol)) throw new Error('只支持 http/https 地址')
  if (s.kind === 'webdav') {
    if (typeof input.username === 'string') s.username = input.username.trim()
    if (typeof input.password === 'string') s.password = input.password
  } else {
    s.username = ''; s.password = ''
  }
  if (typeof input.enabled === 'boolean') s.enabled = input.enabled
  if (!s.name) s.name = s.kind === 'webdav' ? (u.host + u.pathname.replace(/\/+$/, '') || u.host) : u.host
  const base = (s.kind === 'webdav' ? u.href.replace(/\/+$/, '') + '|' + s.username : s.kind + '|' + u.href)
  if (!s.id) s.id = 's_' + Buffer.from(base).toString('base64url').slice(0, 16)
  s.lastStatus = ''
  s.lastCheckedAt = 0
  return s
}

export function apply(ctx, config = {}) {
  const dataDir = (config && typeof config.dataDir === 'string' && config.dataDir.trim())
    ? path.resolve(config.dataDir.trim())
    : (process.env.MUJIAN_DATA_DIR ? path.resolve(process.env.MUJIAN_DATA_DIR) : path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'mujian'))
  const log = (level, ...args) => {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info
    fn('[mujian]', ...args)
  }
  const store = createStore(dataDir)
  const ffmpeg = new FfmpegManager({ dataDir, config: store.config, log })
  const tvbox = new TvboxService({ dataDir, log })
  const library = new Library(store, {
    probe: (abs, rel, stat) => ffmpeg.probeFile(abs),
    log,
  })
  let lastScanAt = 0

  // 首次启用：后台把 ffmpeg 拉下来（可在设置里关掉自动下载）
  try { ffmpeg.ensureInstalled() } catch (err) { log('warn', err?.message || err) }

  async function refresh() {
    const lib = await library.scan()
    lastScanAt = Date.now()
    return lib
  }

  async function snapshot() {
    if (!lastScanAt || Date.now() - lastScanAt > 1500) await refresh()
    return {
      config: {
        initialized: store.config.initialized,
        libraryPath: store.config.libraryPath,
        settings: store.config.settings,
        categories: store.config.categories,
        sources: store.config.sources,
      },
      library: library.lastScan || { libraryPath: '', categories: [], works: [], stats: { works: 0, videos: 0, categories: 0 } },
      ffmpeg: ffmpeg.status(),
      records: {
        progress: store.records.progress,
      },
      platform: { platform: process.platform, arch: process.arch },
      dataDir,
      defaultLibraryPath: path.join(os.homedir(), 'Videos', '幕间视频库'),
    }
  }

  /** 用 ffmpeg 从视频里截一帧当封面（返回 dataURL，不写文件） */
  function captureCover(relPath, timeSec) {
    return new Promise((resolve, reject) => {
      const bin = ffmpeg.ffmpegPath
      if (!bin) { reject(new Error('ffmpeg 未安装，无法截取封面')); return }
      let abs
      try { abs = library.resolveVideo(relPath) } catch (err) { reject(err); return }
      const t = Math.max(0, Number(timeSec) || 0)
      const args = ['-hide_banner', '-loglevel', 'error']
      if (t > 0) args.push('-ss', String(t))
      args.push('-i', abs, '-frames:v', '1', '-vf', "scale='min(720,iw)':-2", '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1')
      let child
      try { child = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }) } catch (err) { reject(err); return }
      const chunks = []
      let total = 0
      let errText = ''
      const timer = setTimeout(() => { try { child.kill('SIGKILL') } catch { /* ignore */ } reject(new Error('截取封面超时')) }, 20000)
      child.stdout.on('data', (d) => { total += d.length; if (total <= 4 * 1024 * 1024) chunks.push(d) })
      child.stderr.on('data', (d) => { if (errText.length < 2000) errText += d.toString('utf8') })
      child.on('error', (err) => { clearTimeout(timer); reject(err) })
      child.on('close', (code) => {
        clearTimeout(timer)
        const buf = Buffer.concat(chunks)
        if (code === 0 && buf.length > 0) resolve('data:image/jpeg;base64,' + buf.toString('base64'))
        else reject(new Error('截取封面失败：' + (errText.trim().split('\n').pop() || ('ffmpeg 退出码 ' + code))))
      })
    })
  }

  async function handleAction(body) {
    const action = String(body.action || '')
    const after = async (extra = {}) => {
      await refresh()
      return { ok: true, ...extra, snapshot: await snapshot() }
    }
    switch (action) {
      case 'scan':
        await refresh()
        return { ok: true, snapshot: await snapshot() }
      case 'setLibraryPath': {
        library.setLibraryPath(body.path)
        return after()
      }
      case 'browse':
        return { ok: true, ...library.browse(body.path || '') }
      case 'addCategory':
        return after(library.addCategory(body.name))
      case 'renameCategory':
        return after(library.renameCategory(body.oldName, body.newName))
      case 'deleteCategory':
        return after(library.deleteCategory(body.name))
      case 'saveWork':
        return after(library.saveWorkRecord(body.workId, body.patch))
      case 'resetWork':
        return after(library.resetWorkRecord(body.workId))
      case 'saveEpisode':
        return after(library.saveEpisodeRecord(body.relPath, body.patch))
      case 'resetEpisode':
        return after(library.resetEpisodeRecord(body.relPath))
      case 'import':
        return after(await library.importVideos(body))
      case 'undoImport':
        return after(library.undoImport(body.token))
      case 'moveWork':
        return after(await library.moveWork(body.workId, body.category))
      case 'saveProgress':
        return { ok: true, ...library.saveProgress(body.key, body.position, body.duration, body.extra || null) }
      case 'captureCover': {
        const cover = await captureCover(body.relPath, body.time)
        return { ok: true, cover }
      }
      case 'clearProgress':
        return { ok: true, ...library.clearProgress(body.key) }
      case 'saveSettings': {
        store.config.settings = cleanSettingsPatch(body.patch, store.config.settings)
        store.saveConfig()
        return after()
      }
      case 'saveSource': {
        const input = safeJson(body.source)
        const id = typeof input.id === 'string' ? input.id : ''
        const existing = id ? store.config.sources.find((s) => s.id === id) : null
        if (id && !existing) throw new Error('网络源不存在')
        const src = normalizeSourceInput(input, existing, store.config)
        if (existing) Object.assign(existing, src)
        else store.config.sources.push(src)
        store.saveConfig()
        return { ok: true, source: src, snapshot: await snapshot() }
      }
      case 'deleteSource': {
        const idx = store.config.sources.findIndex((s) => s.id === body.id)
        if (idx >= 0) store.config.sources.splice(idx, 1)
        store.saveConfig()
        return { ok: true, snapshot: await snapshot() }
      }
      case 'toggleSource': {
        const src = store.config.sources.find((s) => s.id === body.id)
        if (src) { src.enabled = Boolean(body.enabled); store.saveConfig() }
        return { ok: true, snapshot: await snapshot() }
      }
      case 'testSource': {
        let src = null
        if (body.id) src = store.config.sources.find((s) => s.id === body.id) || null
        else if (body.source) {
          const tmp = normalizeSourceInput(safeJson(body.source), null, store.config)
          src = tmp
        }
        if (!src) throw new Error('找不到网络源')
        let result
        if (src.kind === 'webdav') {
          try {
            const r = await new WebDavClient(src).propfind('/')
            const videos = r.items.filter((i) => !i.isDir && i.kind === 'video').length
            result = { ok: true, status: 'ok', message: `连接成功 · 根目录 ${r.items.length} 项（视频 ${videos} 个）` }
          } catch (err) { result = { ok: false, status: 'fail', message: String(err?.message || err) } }
        } else if (src.kind === 'tvbox') {
          try {
            const r = await tvbox.loadConfig(src, { force: true })
            const c = r.counts || {}
            result = { ok: true, status: 'ok', message: `配置可用 · 共 ${c.sites || 0} 个资源站，其中 ${c.cms || 0} 个 CMS 采集站（进入资源站列表逐个检测连通性），${c.spider || 0} 个需 TVBox 爬虫内核暂不支持` }
          } catch (err) { result = { ok: false, status: 'fail', message: String(err?.message || err) } }
        } else {
          result = await testHttpSource(src)
        }
        const real = store.config.sources.find((s) => s.url === src.url && s.kind === src.kind)
        if (real) {
          real.lastStatus = result.ok ? 'ok' : 'fail'
          real.lastMessage = result.message
          real.lastCheckedAt = Date.now()
          store.saveConfig()
        }
        return { ok: result.ok, result, snapshot: await snapshot() }
      }
      case 'davList': {
        const src = store.config.sources.find((s) => s.id === body.sourceId)
        if (!src || src.kind !== 'webdav') throw new Error('WebDAV 源不存在')
        const r = await new WebDavClient(src).propfind(body.path || '/')
        return { ok: true, ...r }
      }
      case 'tvboxConfig': {
        const src = store.config.sources.find((s) => s.id === body.sourceId)
        if (!src || src.kind !== 'tvbox') throw new Error('影视配置源不存在')
        const cfg = await tvbox.loadConfig(src, { force: Boolean(body.force) })
        return { ok: true, config: tvbox.publicConfig(cfg, src) }
      }
      case 'tvboxProbe': {
        const src = store.config.sources.find((s) => s.id === body.sourceId)
        if (!src || src.kind !== 'tvbox') throw new Error('影视配置源不存在')
        const r = await tvbox.probeSites(src, { force: Boolean(body.force) })
        return { ok: true, statuses: r.statuses }
      }
      case 'tvboxCatalog': {
        const src = store.config.sources.find((s) => s.id === body.sourceId)
        if (!src || src.kind !== 'tvbox') throw new Error('影视配置源不存在')
        return { ok: true, ...(await tvbox.catalog(src, body.siteKey)) }
      }
      case 'tvboxList': {
        const src = store.config.sources.find((s) => s.id === body.sourceId)
        if (!src || src.kind !== 'tvbox') throw new Error('影视配置源不存在')
        return { ok: true, ...(await tvbox.list(src, body.siteKey, { typeId: body.typeId, page: body.page, wd: body.wd })) }
      }
      case 'tvboxDetail': {
        const src = store.config.sources.find((s) => s.id === body.sourceId)
        if (!src || src.kind !== 'tvbox') throw new Error('影视配置源不存在')
        return { ok: true, ...(await tvbox.detail(src, body.siteKey, body.vodId)) }
      }
      case 'ffmpegInstall': {
        if (ffmpeg.download.active) return { ok: true, snapshot: await snapshot() }
        ffmpeg.startInstall().catch((err) => log('warn', err?.message || err))
        return { ok: true, snapshot: await snapshot() }
      }
      case 'reload':
        lastScanAt = 0
        return after()
      case 'resetAllRecords': {
        store.records = { ...store.records, works: {}, episodes: {}, progress: {} }
        store.saveRecords()
        return after()
      }
      default:
        throw new Error('未知操作：' + action)
    }
  }

  async function testHttpSource(src) {
    try {
      const res = await fetch(src.url, {
        method: 'GET',
        headers: { range: 'bytes=0-2047', 'user-agent': 'mujian-video-plugin' },
        redirect: 'follow',
        signal: AbortSignal.timeout(12000),
      })
      // 不消费大流，立刻取消
      try { await res.body?.cancel() } catch { /* ignore */ }
      if (res.status === 401 || res.status === 403) return { ok: false, status: 'fail', message: '需要登录或没有权限（HTTP ' + res.status + '）' }
      if (!res.ok && res.status !== 206) return { ok: false, status: 'fail', message: 'HTTP ' + res.status }
      const type = String(res.headers.get('content-type') || '')
      if (src.kind === 'hls' && !/mpegurl|octet-stream|text|xml|json/i.test(type) && res.status === 200 && !src.url.match(/\.m3u8(\?|$)/i)) {
        return { ok: true, status: 'ok', message: `可访问（HTTP ${res.status}，${type || '未知类型'}）` }
      }
      return { ok: true, status: 'ok', message: `可访问（HTTP ${res.status}，${type || '未知类型'}）` }
    } catch (err) {
      return { ok: false, status: 'fail', message: '连接失败：' + String(err?.message || err) }
    }
  }

  // ---------------- 媒体路由 ----------------
  function rawFileResponse(abs, req) {
    const st = statSafe(abs)
    if (!st || !st.isFile()) return jsonResponse({ ok: false, error: '文件不存在' }, 404)
    const size = st.size
    const type = mimeFor(abs)
    const range = parseRange(req.headers.get('range'), size)
    if (range && range.invalid) {
      return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}`, 'accept-ranges': 'bytes' } })
    }
    const start = range ? range.start : 0
    const end = range ? range.end : size - 1
    const headers = {
      'content-type': type,
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
      'content-length': String(end - start + 1),
    }
    if (range) headers['content-range'] = `bytes ${start}-${end}/${size}`
    const stream = fs.createReadStream(abs, { start, end })
    if (req.signal) {
      req.signal.addEventListener('abort', () => { try { stream.destroy() } catch { /* ignore */ } }, { once: true })
    }
    return new Response(nodeToWeb(stream), { status: range ? 206 : 200, headers })
  }

  function ffmpegPipeResponse(abs, { mode, startSec, req, headers: extraHeaders, inputArgs }) {
    const bin = ffmpeg.ffmpegPath
    if (!bin) return jsonResponse({ ok: false, error: 'ffmpeg 未安装，请到设置页安装/更新', code: 'FFMPEG_MISSING' }, 501)
    const args = mode === 'transcode' ? transcodeArgs(abs, startSec) : remuxArgs(abs, startSec)
    if (inputArgs && inputArgs.length) {
      const i = args.indexOf('-i')
      if (i >= 0) args.splice(i, 0, ...inputArgs)
    }
    let child
    try {
      child = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (err) {
      return jsonResponse({ ok: false, error: 'ffmpeg 启动失败：' + String(err?.message || err) }, 500)
    }
    let stderr = ''
    child.stderr.on('data', (d) => { if (stderr.length < 4000) stderr += d.toString('utf8') })
    const kill = () => { try { child.kill('SIGKILL') } catch { /* ignore */ } }
    if (req.signal) req.signal.addEventListener('abort', kill, { once: true })
    child.on('error', (err) => { stderr += '\n' + String(err?.message || err) })
    const stream = new ReadableStream({
      start(controller) {
        let closed = false
        const close = () => { if (!closed) { closed = true; try { controller.close() } catch { /* ignore */ } } }
        child.stdout.on('data', (chunk) => {
          if (closed) return
          try { controller.enqueue(new Uint8Array(chunk)) } catch { close() }
        })
        child.stdout.on('end', close)
        child.stdout.on('error', close)
        child.on('close', (code) => {
          close()
          if (code !== 0 && code !== null && stderr) log('warn', `ffmpeg(${mode}) 退出码 ${code}: ${stderr.trim().split('\n').slice(-2).join(' | ')}`)
        })
      },
      cancel() { kill() },
    })
    return new Response(stream, {
      status: 200,
      headers: {
        'content-type': 'video/mp4',
        'cache-control': 'no-store',
        'accept-ranges': 'none',
        ...(extraHeaders || {}),
      },
    })
  }

  async function streamLocal(req, url) {
    let rel
    try { rel = url.searchParams.get('path') || '' } catch { rel = '' }
    let abs
    try { abs = library.resolveVideo(rel) } catch (err) { return jsonResponse({ ok: false, error: String(err?.message || err) }, 404) }
    const mode = url.searchParams.get('mode') || 'auto'
    const startSec = Math.max(0, Number(url.searchParams.get('start')) || 0)
    const work = library.lastScan?.works.find((w) => w.episodes.some((e) => e.relPath === rel))
    const ep = work?.episodes.find((e) => e.relPath === rel)
    const probe = ep ? { vcodec: ep.vcodec, acodec: ep.acodec } : null
    const ext = path.extname(abs).toLowerCase()
    if (mode === 'raw') return rawFileResponse(abs, req)
    if (mode === 'remux' || mode === 'transcode') return ffmpegPipeResponse(abs, { mode, startSec, req })
    // auto
    const rawOk = canPlayRaw(ext, probe || null, ep?.container || '')
    if (rawOk) return rawFileResponse(abs, req)
    if (!ffmpeg.ffmpegPath) return jsonResponse({ ok: false, error: '这个格式需要 ffmpeg 重封装/转码，但 ffmpeg 尚未安装完成。请稍候或到设置页安装。', code: 'FFMPEG_MISSING' }, 501)
    return ffmpegPipeResponse(abs, { mode: canRemux(probe) ? 'remux' : 'transcode', startSec, req })
  }

  async function streamDav(req, url) {
    const src = store.config.sources.find((s) => s.id === url.searchParams.get('source'))
    if (!src || src.kind !== 'webdav') return jsonResponse({ ok: false, error: 'WebDAV 源不存在' }, 404)
    const rel = url.searchParams.get('path') || '/'
    const mode = url.searchParams.get('mode') || 'raw'
    const startSec = Math.max(0, Number(url.searchParams.get('start')) || 0)
    const client = new WebDavClient(src)
    if (mode === 'raw') {
      let res
      try {
        res = await fetch(client.join(rel), {
          headers: {
            ...(src.username ? { authorization: 'Basic ' + Buffer.from(`${src.username}:${src.password || ''}`).toString('base64') } : {}),
            ...(req.headers.get('range') ? { range: req.headers.get('range') } : {}),
          },
          signal: req.signal,
        })
      } catch (err) {
        return jsonResponse({ ok: false, error: 'WebDAV 连接失败：' + String(err?.message || err) }, 502)
      }
      if (!res.ok && res.status !== 206) return jsonResponse({ ok: false, error: 'WebDAV 返回 HTTP ' + res.status }, res.status === 404 ? 404 : 502)
      const headers = { 'cache-control': 'no-store', 'accept-ranges': 'bytes' }
      const ct = res.headers.get('content-type'); if (ct) headers['content-type'] = ct
      const cr = res.headers.get('content-range'); if (cr) headers['content-range'] = cr
      const cl = res.headers.get('content-length'); if (cl) headers['content-length'] = cl
      return new Response(res.body, { status: res.status, headers })
    }
    const bin = ffmpeg.ffmpegPath
    if (!bin) return jsonResponse({ ok: false, error: 'ffmpeg 未安装', code: 'FFMPEG_MISSING' }, 501)
    const inputArgs = src.username ? ['-headers', `Authorization: Basic ${Buffer.from(`${src.username}:${src.password || ''}`).toString('base64')}\r\n`] : []
    return ffmpegPipeResponse(client.join(rel), { mode, startSec, req, inputArgs })
  }

  async function davArt(url) {
    const src = store.config.sources.find((s) => s.id === url.searchParams.get('source'))
    if (!src || src.kind !== 'webdav') return jsonResponse({ ok: false, error: 'WebDAV 源不存在' }, 404)
    const rel = url.searchParams.get('path') || ''
    if (!rel) return jsonResponse({ ok: false, error: '缺少 path' }, 400)
    try {
      const res = await new WebDavClient(src).open(rel)
      if (!res.ok) return jsonResponse({ ok: false, error: 'HTTP ' + res.status }, 404)
      const headers = { 'cache-control': 'public, max-age=600' }
      const ct = res.headers.get('content-type'); headers['content-type'] = ct && ct.startsWith('image/') ? ct : 'image/jpeg'
      return new Response(res.body, { status: 200, headers })
    } catch (err) {
      return jsonResponse({ ok: false, error: String(err?.message || err) }, 502)
    }
  }

  function art(req, url) {
    const rel = url.searchParams.get('path') || ''
    const abs = library.resolveArt(rel)
    if (!abs) return jsonResponse({ ok: false, error: '图片不存在' }, 404)
    const st = statSafe(abs)
    if (!st) return jsonResponse({ ok: false, error: '图片不存在' }, 404)
    return rawFileResponse(abs, req)
  }

  // ---------------- 字幕：外挂与内嵌文字字幕，统一转成 WebVTT 交给 <track> ----------------
  async function subtitle(req, url) {
    const rel = url.searchParams.get('rel') || ''
    const ext = url.searchParams.get('ext') || ''
    const indexRaw = url.searchParams.get('index')
    let text
    try {
      if (ext) {
        const abs = library.resolveSubtitle(rel, ext)
        text = await getSubtitleVtt({ ffmpegPath: ffmpeg.ffmpegPath, absPath: abs })
      } else if (indexRaw !== null && indexRaw !== '') {
        const abs = library.resolveVideo(rel)
        const idx = Number(indexRaw)
        if (!Number.isInteger(idx) || idx < 0 || idx > 200) return jsonResponse({ ok: false, error: '字幕流编号不合法' }, 400)
        if (!ffmpeg.ffmpegPath) return jsonResponse({ ok: false, error: '读取内嵌字幕需要 ffmpeg，请到设置页安装', code: 'FFMPEG_MISSING' }, 501)
        text = await getSubtitleVtt({ ffmpegPath: ffmpeg.ffmpegPath, absPath: abs, streamIndex: idx })
      } else {
        return jsonResponse({ ok: false, error: '缺少字幕参数' }, 400)
      }
    } catch (err) {
      log('warn', '字幕读取失败：', err?.message || err)
      return jsonResponse({ ok: false, error: String(err?.message || err) }, 404)
    }
    return new Response(req.method === 'HEAD' ? null : text, {
      status: 200,
      headers: { 'content-type': 'text/vtt; charset=utf-8', 'cache-control': 'private, max-age=600' },
    })
  }

  // ---------------- TVBox 影视配置：图片 / HLS 重写 / 流代理 ----------------
  function tvboxSource(url) {
    const src = store.config.sources.find((s) => s.id === url.searchParams.get('source'))
    if (!src || src.kind !== 'tvbox') return null
    return src
  }
  function upstreamUrl(url) {
    const raw = url.searchParams.get('url') || ''
    let u
    try { u = new URL(raw) } catch { return null }
    if (!/^https?:$/.test(u.protocol)) return null
    return u.href
  }
  function upstreamHeaders(target, extra) {
    const h = { 'user-agent': TVBOX_UA, accept: '*/*' }
    try { h.referer = new URL(target).origin + '/' } catch { /* ignore */ }
    return Object.assign(h, extra || {})
  }
  async function tvboxArt(req, url) {
    const src = tvboxSource(url)
    if (!src) return jsonResponse({ ok: false, error: '影视配置源不存在' }, 404)
    const target = upstreamUrl(url)
    if (!target) return jsonResponse({ ok: false, error: '图片地址无效' }, 400)
    try {
      const res = await fetch(target, { headers: upstreamHeaders(target), redirect: 'follow', signal: AbortSignal.timeout(15000) })
      if (!res.ok) return jsonResponse({ ok: false, error: '图片返回 HTTP ' + res.status }, 404)
      const ct = String(res.headers.get('content-type') || '')
      const headers = { 'cache-control': 'public, max-age=3600' }
      headers['content-type'] = ct.startsWith('image/') ? ct : 'image/jpeg'
      return new Response(res.body, { status: 200, headers })
    } catch (err) {
      return jsonResponse({ ok: false, error: '图片加载失败：' + String(err?.message || err) }, 502)
    }
  }
  async function tvboxHls(req, url) {
    const src = tvboxSource(url)
    if (!src) return jsonResponse({ ok: false, error: '影视配置源不存在' }, 404)
    const target = upstreamUrl(url)
    if (!target) return jsonResponse({ ok: false, error: '播放地址无效' }, 400)
    let res
    try {
      res = await fetch(target, { headers: upstreamHeaders(target), redirect: 'follow', signal: AbortSignal.timeout(15000) })
    } catch (err) {
      return jsonResponse({ ok: false, error: '播放列表连接失败：' + String(err?.message || err) }, 502)
    }
    if (!res.ok) return jsonResponse({ ok: false, error: '播放列表返回 HTTP ' + res.status }, 502)
    const text = await res.text()
    if (!/^\s*#EXTM3U/.test(text)) {
      return jsonResponse({ ok: false, error: '这个地址不是 HLS 播放列表（可能是播放页），换一个线路试试' }, 502)
    }
    const base = res.url || target
    const out = rewritePlaylist(text, base, src.id)
    return new Response(out, {
      status: 200,
      headers: { 'content-type': 'application/vnd.apple.mpegurl; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
  async function tvboxStream(req, url) {
    const src = tvboxSource(url)
    if (!src) return jsonResponse({ ok: false, error: '影视配置源不存在' }, 404)
    const target = upstreamUrl(url)
    if (!target) return jsonResponse({ ok: false, error: '播放地址无效' }, 400)
    const mode = url.searchParams.get('mode') || ''
    const startSec = Math.max(0, Number(url.searchParams.get('start')) || 0)
    if (mode === 'remux' || mode === 'transcode') {
      return ffmpegPipeResponse(target, { mode, startSec, req, inputArgs: ['-headers', `User-Agent: ${TVBOX_UA}\r\nReferer: ${(() => { try { return new URL(target).origin + '/' } catch { return '' } })()}\r\n`] })
    }
    const range = req.headers.get('range')
    let res
    try {
      res = await fetch(target, {
        method: req.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: upstreamHeaders(target, range ? { range } : {}),
        redirect: 'follow',
        signal: req.signal,
      })
    } catch (err) {
      return jsonResponse({ ok: false, error: '视频流连接失败：' + String(err?.message || err) }, 502)
    }
    if (!res.ok && res.status !== 206) {
      try { await res.body?.cancel() } catch { /* ignore */ }
      return jsonResponse({ ok: false, error: '视频流返回 HTTP ' + res.status }, res.status === 404 ? 404 : 502)
    }
    const headers = { 'cache-control': 'no-store', 'accept-ranges': 'bytes' }
    const ct = res.headers.get('content-type'); if (ct) headers['content-type'] = ct
    const cr = res.headers.get('content-range'); if (cr) headers['content-range'] = cr
    const cl = res.headers.get('content-length'); if (cl) headers['content-length'] = cl
    return new Response(req.method === 'HEAD' ? null : res.body, { status: res.status, headers })
  }

  // ---------------- 路由注册 ----------------
  ctx.inject(['connection'], (connCtx) => {
    const conn = connCtx.get('connection')
    if (!conn?.fetch || typeof conn.fetch.register !== 'function') return
    const routes = [
      {
        path: `${API_PREFIX}/state`,
        methods: ['GET', 'POST'],
        requestBody: 'buffered',
        fetch: async () => {
          try { return jsonResponse({ ok: true, snapshot: await snapshot() }) } catch (err) {
            log('error', 'state 失败', err)
            return jsonResponse({ ok: false, error: String(err?.message || err) }, 500)
          }
        },
      },
      {
        path: `${API_PREFIX}/action`,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            let body = {}
            try { body = await req.json() } catch { body = {} }
            const result = await handleAction(safeJson(body))
            return jsonResponse(result, result.ok === false ? 400 : 200)
          } catch (err) {
            log('warn', 'action 失败：', err?.message || err)
            return jsonResponse({ ok: false, error: String(err?.message || err) }, 400)
          }
        },
      },
      {
        path: `${API_PREFIX}/stream`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await streamLocal(req, url)
          } catch (err) {
            log('error', 'stream 失败', err)
            return jsonResponse({ ok: false, error: String(err?.message || err) }, 500)
          }
        },
      },
      {
        path: `${API_PREFIX}/art`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return art(req, url)
          } catch (err) { return jsonResponse({ ok: false, error: String(err?.message || err) }, 400) }
        },
      },
      {
        path: `${API_PREFIX}/subtitle`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await subtitle(req, url)
          } catch (err) { return jsonResponse({ ok: false, error: String(err?.message || err) }, 400) }
        },
      },
      {
        path: `${API_PREFIX}/dav/stream`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await streamDav(req, url)
          } catch (err) {
            log('error', 'dav stream 失败', err)
            return jsonResponse({ ok: false, error: String(err?.message || err) }, 500)
          }
        },
      },
      {
        path: `${API_PREFIX}/dav/art`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await davArt(url)
          } catch (err) { return jsonResponse({ ok: false, error: String(err?.message || err) }, 400) }
        },
      },
      {
        path: `${API_PREFIX}/tvbox/hls.min.js`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const file = path.join(PLUGIN_DIR, 'lib', 'vendor', 'hls.light.min.js')
            if (!fs.existsSync(file)) return jsonResponse({ ok: false, error: 'hls.js 未随插件提供' }, 404)
            const buf = fs.readFileSync(file)
            return new Response(req.method === 'HEAD' ? null : buf, {
              status: 200,
              headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=86400' },
            })
          } catch (err) { return jsonResponse({ ok: false, error: String(err?.message || err) }, 500) }
        },
      },
      {
        path: `${API_PREFIX}/tvbox/art`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await tvboxArt(req, url)
          } catch (err) { return jsonResponse({ ok: false, error: String(err?.message || err) }, 400) }
        },
      },
      {
        path: `${API_PREFIX}/tvbox/hls`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await tvboxHls(req, url)
          } catch (err) {
            log('error', 'tvbox hls 失败', err)
            return jsonResponse({ ok: false, error: String(err?.message || err) }, 500)
          }
        },
      },
      {
        path: `${API_PREFIX}/tvbox/stream`,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (req) => {
          try {
            const url = new URL(req.url, 'http://dsh.internal')
            return await tvboxStream(req, url)
          } catch (err) {
            log('error', 'tvbox stream 失败', err)
            return jsonResponse({ ok: false, error: String(err?.message || err) }, 500)
          }
        },
      },
    ]
    const disposers = []
    for (const route of routes) {
      try { disposers.push(conn.fetch.register(route)) } catch (err) { log('error', '注册路由失败 ' + route.path, err) }
    }
    connCtx.effect(() => async () => {
      for (const dispose of disposers) {
        try { await dispose() } catch { /* 已释放 */ }
      }
    })
  })
}

export const inject = ['connection']
