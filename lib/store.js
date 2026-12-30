/**
 * 幕间 MUJIAN · 插件自己的配置与记录库
 * 位置：%DSH_HOME%/mujian/（config.json + records.json）
 * 视频库目录只用来存放分类/作品文件夹与视频文件；用户的元数据修改只写入 records.json。
 */
import path from 'node:path'
import { DEFAULT_CATEGORIES, readJsonSafe, writeJsonAtomic, uid } from './util.js'

export function defaultConfig() {
  return {
    version: 1,
    initialized: false,
    libraryPath: '',
    settings: {
      useNfo: true,
      parseFilename: true,
      autoNext: true,
      autoDownloadFfmpeg: true,
      defaultVolume: 1,
      subtitleAuto: true,
      subtitleSize: 'm',
      subtitleColor: 'white',
      subtitleBg: 'dark',
    },
    categories: DEFAULT_CATEGORIES.map((name) => ({ id: uid('c'), name })),
    sources: [],
  }
}

export function defaultRecords() {
  return {
    version: 1,
    works: {},
    episodes: {},
    progress: {},
    probe: {},
    thumb: {},
  }
}

export function normalizeConfig(raw) {
  const base = defaultConfig()
  const cfg = raw && typeof raw === 'object' ? raw : {}
  const out = {
    ...base,
    ...cfg,
    settings: { ...base.settings, ...(cfg.settings && typeof cfg.settings === 'object' ? cfg.settings : {}) },
  }
  out.initialized = Boolean(cfg.initialized)
  out.libraryPath = typeof cfg.libraryPath === 'string' ? cfg.libraryPath : ''
  if (!Array.isArray(cfg.categories)) out.categories = base.categories
  else {
    out.categories = []
    const seen = new Set()
    for (const c of cfg.categories) {
      if (!c) continue
      const name = typeof c === 'string' ? c : String(c.name ?? '')
      if (!name || seen.has(name)) continue
      seen.add(name)
      out.categories.push({ id: typeof c === 'object' && c.id ? String(c.id) : uid('c'), name })
    }
  }
  if (!Array.isArray(cfg.sources)) out.sources = []
  else {
    out.sources = []
    for (const s of cfg.sources) {
      if (!s || typeof s !== 'object' || !s.url) continue
      out.sources.push(normalizeSource(s))
    }
  }
  return out
}

export function normalizeSource(s) {
  const kind = ['direct', 'hls', 'webdav', 'tvbox'].includes(s.kind) ? s.kind : 'direct'
  return {
    id: typeof s.id === 'string' && s.id ? s.id : uid('s'),
    name: String(s.name || '未命名源').slice(0, 80),
    kind,
    url: String(s.url || '').trim(),
    username: String(s.username || ''),
    password: String(s.password || ''),
    enabled: s.enabled !== false,
    lastStatus: typeof s.lastStatus === 'string' ? s.lastStatus : '',
    lastMessage: typeof s.lastMessage === 'string' ? s.lastMessage : '',
    lastCheckedAt: Number.isFinite(Number(s.lastCheckedAt)) ? Number(s.lastCheckedAt) : 0,
  }
}

export function normalizeRecords(raw) {
  const base = defaultRecords()
  const r = raw && typeof raw === 'object' ? raw : {}
  return {
    version: 1,
    works: r.works && typeof r.works === 'object' ? r.works : base.works,
    episodes: r.episodes && typeof r.episodes === 'object' ? r.episodes : base.episodes,
    progress: r.progress && typeof r.progress === 'object' ? r.progress : base.progress,
    probe: r.probe && typeof r.probe === 'object' ? r.probe : base.probe,
    thumb: r.thumb && typeof r.thumb === 'object' ? r.thumb : base.thumb,
  }
}

export function createStore(dataDir) {
  const configFile = path.join(dataDir, 'config.json')
  const recordsFile = path.join(dataDir, 'records.json')
  const store = {
    dir: dataDir,
    configFile,
    recordsFile,
    config: normalizeConfig(readJsonSafe(configFile, null)),
    records: normalizeRecords(readJsonSafe(recordsFile, null)),
    saveConfig() {
      writeJsonAtomic(configFile, store.config)
    },
    saveRecords() {
      writeJsonAtomic(recordsFile, store.records)
    },
  }
  return store
}

/** 手动字段白名单（作品级与剧集级共用） */
export const MANUAL_FIELDS = ['title', 'year', 'rating', 'region', 'genres', 'overview', 'cover']

export function cleanManualPatch(patch) {
  const out = {}
  if (!patch || typeof patch !== 'object') return out
  for (const k of MANUAL_FIELDS) {
    if (!(k in patch)) continue
    const v = patch[k]
    if (k === 'year') {
      out[k] = v === null || v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null)
    } else if (k === 'rating') {
      out[k] = v === null || v === '' ? null : (Number.isFinite(Number(v)) ? Math.round(Math.min(10, Math.max(0, Number(v))) * 10) / 10 : null)
    } else if (k === 'genres') {
      const arr = Array.isArray(v) ? v : String(v ?? '').split(/\s*[/、,，]\s*/)
      out[k] = arr.map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
    } else {
      out[k] = v === null || v === undefined ? '' : String(v).slice(0, (k === 'cover' || k === 'overview') ? 4_000_000 : 4000)
    }
  }
  return out
}

/** 只保留非空/已覆盖字段，避免把默认值固化进记录库 */
export function mergeManual(existing, patch) {
  const base = existing && typeof existing === 'object' ? { ...existing } : {}
  const p = cleanManualPatch(patch)
  for (const k of Object.keys(p)) {
    const v = p[k]
    if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) delete base[k]
    else base[k] = v
  }
  return base
}
