/**
 * 幕间 MUJIAN · 通用工具（Host 端）
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export const VIDEO_EXTS = new Set([
  '.mp4', '.m4v', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm', '.ts', '.m2ts', '.mts',
  '.mpg', '.mpeg', '.rmvb', '.rm', '.3gp', '.ogv', '.vob', '.divx', '.f4v', '.asf', '.dat',
])
export const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'])
export const SUBTITLE_EXTS = new Set(['.srt', '.vtt', '.ass', '.ssa', '.sub', '.smi'])

export const DEFAULT_CATEGORIES = ['电视剧', '动漫', '电影', '纪录片', '综艺']

export function isVideo(name) {
  return VIDEO_EXTS.has(path.extname(String(name || '')).toLowerCase())
}

export function isImage(name) {
  return IMAGE_EXTS.has(path.extname(String(name || '')).toLowerCase())
}

export function isSubtitle(name) {
  return SUBTITLE_EXTS.has(path.extname(String(name || '')).toLowerCase())
}

/** 是否是某部视频的同名字幕：video.zh.srt / video.srt / video_en.ass */
export function isSubtitleFor(subName, videoName) {
  if (!isSubtitle(subName)) return false
  const stem = (name) => String(name || '').replace(/\.[^.]+$/, '').toLowerCase()
  const s = stem(subName)
  const v = stem(videoName)
  if (!s || !v) return false
  if (s === v) return true
  return (s.startsWith(v + '.') || s.startsWith(v + '_') || s.startsWith(v + '-') || s.startsWith(v + ' ')) && !isVideo(subName)
}

export function toPosix(p) {
  return String(p).replace(/\\/g, '/')
}

export function naturalCompare(a, b) {
  return String(a).localeCompare(String(b), 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
}

/** 清洗文件名/文件夹名：去掉 Windows 非法字符与首尾空格点号 */
export function sanitizeName(name, fallback = '未命名') {
  let s = String(name ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()
  s = s.replace(/^[. ]+|[. ]+$/g, '')
  if (s.length > 120) s = s.slice(0, 120).trim()
  return s || fallback
}

/** 在目录下找一个不冲突的名字：base、base (2)、base (3)… */
export function uniquePath(dir, base) {
  let candidate = path.join(dir, base)
  if (!fs.existsSync(candidate)) return candidate
  for (let i = 2; i < 1000; i++) {
    candidate = path.join(dir, `${base} (${i})`)
    if (!fs.existsSync(candidate)) return candidate
  }
  throw new Error('无法找到可用的文件名：' + base)
}

/** 把相对路径安全地拼到根目录下，拒绝越界 */
export function safeJoin(root, rel) {
  const resolvedRoot = path.resolve(root)
  const cleaned = toPosix(String(rel || '')).replace(/^\/+/, '')
  if (!cleaned) throw new Error('路径为空')
  if (cleaned.split('/').includes('..') || /^[a-zA-Z]:/.test(cleaned)) throw new Error('路径越界')
  const target = path.resolve(resolvedRoot, cleaned)
  const relCheck = path.relative(resolvedRoot, target)
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) throw new Error('路径越界')
  return target
}

export function isInside(root, target) {
  const rel = path.relative(path.resolve(root), path.resolve(target))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

export function mkdirp(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

export function exists(p) {
  try { fs.accessSync(p); return true } catch { return false }
}

export function statSafe(p) {
  try { return fs.statSync(p) } catch { return null }
}

export function shortHash(text, len = 10) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, len)
}

/** 移动文件或目录；跨盘时先复制、校验、再删源 */
export function moveEntry(src, dst) {
  mkdirp(path.dirname(dst))
  if (fs.existsSync(dst)) {
    const e = new Error('目标已存在：' + dst)
    e.code = 'EEXIST'
    throw e
  }
  try {
    fs.renameSync(src, dst)
    return
  } catch (err) {
    if (err?.code !== 'EXDEV') throw err
  }
  copyEntry(src, dst)
  removeEntry(src)
}

function copyEntry(src, dst) {
  const st = fs.statSync(src)
  if (st.isDirectory()) {
    mkdirp(dst)
    for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
      copyEntry(path.join(src, ent.name), path.join(dst, ent.name))
    }
    return
  }
  fs.copyFileSync(src, dst)
  const a = fs.statSync(src).size
  const b = fs.statSync(dst).size
  if (a !== b) throw new Error('复制校验失败：' + path.basename(src))
}

function removeEntry(p) {
  const st = fs.lstatSync(p)
  if (st.isDirectory()) {
    for (const ent of fs.readdirSync(p, { withFileTypes: true })) removeEntry(path.join(p, ent.name))
    fs.rmdirSync(p)
  } else {
    fs.unlinkSync(p)
  }
}

export function readJsonSafe(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

/** 原子写：先写临时文件再替换，避免半截 JSON */
export function writeJsonAtomic(file, data) {
  mkdirp(path.dirname(file))
  const tmp = file + '.' + process.pid + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
  fs.renameSync(tmp, file)
}

export function uid(prefix = '') {
  return prefix + crypto.randomBytes(6).toString('hex')
}

export function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n))
}

/** 秒 → mm:ss / h:mm:ss */
export function fmtClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return (h > 0 ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0')
}

export function normalizeYear(v) {
  const m = String(v ?? '').match(/(19|20)\d{2}/)
  return m ? Number(m[0]) : null
}

export function normalizeRating(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  return Math.round(clamp(n, 0, 10) * 10) / 10
}
