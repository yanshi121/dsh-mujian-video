/**
 * 幕间 MUJIAN · 本地视频库
 *
 * 目录约定：
 *   视频库/<分类>/<作品文件夹>/<视频文件...>      ← 默认：一部作品一个文件夹
 *   视频库/<分类>/<视频文件>                        ← 散落在分类根目录的单片也认
 * 分类 = 视频库下的一层文件夹；内置五个分类只是初始名字，可改名、可删除（空文件夹才允许删）。
 * 元数据：NFO > 内嵌标签 > 文件名推断 > 文件名兜底；手动修改只存在 records.json。
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  isVideo, isImage, isSubtitle, isSubtitleFor, toPosix, naturalCompare, sanitizeName, uniquePath, safeJoin, isInside,
  mkdirp, statSafe, moveEntry, uid, DEFAULT_CATEGORIES,
} from './util.js'
import {
  parseNfo, parseWorkName, parseEpisodeName, tagsToMeta,
} from './metadata.js'
import { mergeManual } from './store.js'

const MAX_SCAN_DEPTH = 4

function normLang(raw) {
  const s = String(raw || '').trim().toLowerCase()
  if (!s) return ''
  if (/^(zh|zho|chi|chs|cht|chn|sc|tc|gb|big5|chinese)$/.test(s) || /中文|简体|繁体|中字|中英|双语/.test(s)) return 'zh'
  if (/^(en|eng|english)$/.test(s)) return 'en'
  if (/^(ja|jpn|jp|japanese)$/.test(s) || s === '日文' || s === '日语') return 'ja'
  if (/^(ko|kor|kr|korean)$/.test(s) || s === '韩文' || s === '韩语') return 'ko'
  return s.slice(0, 12)
}

function describeSubtitleSuffix(suffix) {
  const s = String(suffix || '').trim().replace(/^[._\-\s]+/, '')
  if (!s) return { language: '', label: '外挂字幕' }
  const low = s.toLowerCase()
  if (/chs|简/.test(low)) return { language: 'zh', label: '简体中文' }
  if (/cht|繁/.test(low)) return { language: 'zh', label: '繁体中文' }
  if (/^(zh|chi|zho|chinese|sc|tc|gb|big5)$/.test(low) || /中文|中字|中英|双语/.test(s)) return { language: 'zh', label: /双语|中英/.test(s) ? '中英双语' : '中文' }
  if (/^(en|eng|english)$/.test(low)) return { language: 'en', label: 'English' }
  if (/^(ja|jp|jpn|japanese)$/.test(low)) return { language: 'ja', label: '日本語' }
  if (/^(ko|kr|kor|korean)$/.test(low)) return { language: 'ko', label: '한국어' }
  return { language: normLang(s), label: s.slice(0, 24) }
}

function friendlyLang(lang) {
  const map = { zh: '中文', en: 'English', ja: '日本語', ko: '한국어' }
  return map[lang] || lang || ''
}

function readTextSafe(file, maxBytes = 2 * 1024 * 1024) {
  try {
    const st = fs.statSync(file)
    if (!st.isFile() || st.size > maxBytes) return ''
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

function listDirSafe(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

/** 递归收集目录下的视频（深度受限，跳过隐藏目录） */
function collectVideos(dir, base = dir, depth = 0, out = []) {
  if (depth > MAX_SCAN_DEPTH) return out
  for (const ent of listDirSafe(dir)) {
    if (ent.name.startsWith('.')) continue
    const abs = path.join(dir, ent.name)
    if (ent.isDirectory()) collectVideos(abs, base, depth + 1, out)
    else if (ent.isFile() && isVideo(ent.name)) out.push({ abs, rel: toPosix(path.relative(base, abs)), name: ent.name })
  }
  return out
}

export class Library {
  /**
   * @param {object} store createStore() 的返回值
   * @param {{ probe?: (abs: string, rel: string, stat: fs.Stats) => Promise<object|null>, log?: Function }} deps
   */
  constructor(store, deps = {}) {
    this.store = store
    this.deps = deps
    this.undoStack = []
    this.lastScan = null
  }

  get cfg() { return this.store.config }
  get rec() { return this.store.records }

  /** 视频库根目录（必须已配置且存在） */
  root() {
    const p = String(this.cfg.libraryPath || '').trim()
    if (!p) return ''
    return path.resolve(p)
  }

  // ---------------- 分类 ----------------
  categoryNames() {
    return this.cfg.categories.map((c) => c.name)
  }

  ensureCategoryFolders() {
    const root = this.root()
    if (!root) return
    mkdirp(root)
    for (const c of this.cfg.categories) {
      const dir = safeJoin(root, c.name)
      if (!fs.existsSync(dir)) mkdirp(dir)
    }
  }

  hasCategory(name) {
    return this.cfg.categories.some((c) => c.name === name)
  }

  addCategory(rawName) {
    const root = this.root()
    if (!root) throw new Error('请先在设置里配置视频库路径')
    const name = sanitizeName(rawName, '')
    if (!name) throw new Error('分类名称不能为空')
    if (name === '.' || name === '..') throw new Error('分类名称不合法')
    if (this.hasCategory(name)) throw new Error('同名分类已存在')
    const dir = safeJoin(root, name)
    if (fs.existsSync(dir)) throw new Error('视频库下已有同名文件夹，已作为分类收录')
    mkdirp(dir)
    this.cfg.categories.push({ id: uid('c'), name })
    this.store.saveConfig()
    return { name }
  }

  renameCategory(oldName, rawNewName) {
    const root = this.root()
    if (!root) throw new Error('请先在设置里配置视频库路径')
    const cat = this.cfg.categories.find((c) => c.name === oldName)
    if (!cat) throw new Error('分类不存在：' + oldName)
    const newName = sanitizeName(rawNewName, '')
    if (!newName) throw new Error('新分类名称不能为空')
    if (newName === oldName) return { name: newName }
    if (this.hasCategory(newName)) throw new Error('同名分类已存在')
    const from = safeJoin(root, oldName)
    const to = safeJoin(root, newName)
    if (fs.existsSync(to)) throw new Error('视频库下已有同名文件夹：' + newName)
    if (fs.existsSync(from)) fs.renameSync(from, to)
    this.migrateRecordPrefix(oldName, newName)
    cat.name = newName
    this.store.saveConfig()
    return { name: newName }
  }

  deleteCategory(name) {
    const root = this.root()
    if (!root) throw new Error('请先在设置里配置视频库路径')
    const idx = this.cfg.categories.findIndex((c) => c.name === name)
    if (idx < 0) throw new Error('分类不存在：' + name)
    const dir = safeJoin(root, name)
    if (fs.existsSync(dir)) {
      const entries = fs.readdirSync(dir)
      if (entries.length > 0) throw new Error('分类「' + name + '」里还有内容，先把作品移到其他分类再删除')
      fs.rmdirSync(dir)
    }
    this.cfg.categories.splice(idx, 1)
    this.store.saveConfig()
    return { name }
  }

  /** 记录库里以 旧分类名/ 开头的键整体迁移到 新分类名/ */
  migrateRecordPrefix(oldPrefix, newPrefix) {
    const r = this.rec
    const swap = (prefix) => (key) => key.startsWith(prefix) ? newPrefix + key.slice(prefix.length) : key
    const map = swap(oldPrefix + '/')
    for (const bucket of ['works', 'episodes', 'progress', 'probe', 'thumb']) {
      const src = r[bucket]
      const dst = {}
      let changed = false
      for (const [k, v] of Object.entries(src || {})) {
        const nk = map(k)
        if (nk !== k) changed = true
        dst[nk] = v
      }
      if (changed) r[bucket] = dst
    }
    if (r.progress) {
      const dst = {}
      let changed = false
      for (const [k, v] of Object.entries(r.progress)) {
        if (k.startsWith('dav:')) { dst[k] = v; continue }
        const nk = map(k)
        if (nk !== k) changed = true
        dst[nk] = v
      }
      if (changed) r.progress = dst
    }
    this.store.saveRecords()
  }

  // ---------------- 配置视频库 ----------------
  setLibraryPath(rawPath) {
    const p = String(rawPath || '').trim()
    if (!p) throw new Error('视频库路径不能为空')
    const abs = path.resolve(p)
    const st = statSafe(abs)
    if (st && !st.isDirectory()) throw new Error('该路径不是文件夹：' + abs)
    mkdirp(abs)
    this.cfg.libraryPath = abs
    this.cfg.initialized = true
    this.store.saveConfig()
    this.ensureCategoryFolders()
    return { libraryPath: abs }
  }

  // ---------------- 扫描 ----------------
  async scan() {
    const root = this.root()
    const lib = {
      libraryPath: root,
      categories: [],
      works: [],
      stats: { works: 0, videos: 0, categories: 0 },
    }
    if (!root) { this.lastScan = lib; return lib }
    if (!fs.existsSync(root)) {
      try { mkdirp(root) } catch { /* 无权限时交给设置页提示 */ }
    }
    if (!fs.existsSync(root)) { this.lastScan = lib; return lib }
    this.ensureCategoryFolders()

    // 库根目录里手工建的其他文件夹也收录为分类（放在已配置分类之后）
    const known = new Set(this.categoryNames())
    let cfgDirty = false
    for (const ent of listDirSafe(root)) {
      if (!ent.isDirectory() || ent.name.startsWith('.') || known.has(ent.name)) continue
      this.cfg.categories.push({ id: uid('c'), name: ent.name })
      known.add(ent.name)
      cfgDirty = true
    }
    if (cfgDirty) this.store.saveConfig()

    const works = []
    for (const cat of [...this.cfg.categories]) {
      const catDir = safeJoin(root, cat.name)
      if (!fs.existsSync(catDir)) continue
      const count = { works: 0, videos: 0 }
      const entries = listDirSafe(catDir).filter((e) => !e.name.startsWith('.')).sort((a, b) => naturalCompare(a.name, b.name))
      for (const ent of entries) {
        const abs = path.join(catDir, ent.name)
        let work = null
        if (ent.isDirectory()) work = await this.buildFolderWork(cat.name, ent.name, abs)
        else if (ent.isFile() && isVideo(ent.name)) work = await this.buildFileWork(cat.name, ent.name, abs)
        if (!work) continue
        works.push(work)
        count.works += 1
        count.videos += work.episodes.length
      }
      lib.categories.push({ name: cat.name, works: count.works, videos: count.videos })
    }
    lib.works = works
    lib.stats = {
      works: works.length,
      videos: works.reduce((n, w) => n + w.episodes.length, 0),
      categories: lib.categories.length,
    }
    this.lastScan = lib
    return lib
  }

  /** 找作品文件夹里的海报等图片（不修改任何文件） */
  findFolderArt(dir, names) {
    const entries = listDirSafe(dir).filter((e) => e.isFile())
    for (const wanted of names) {
      for (const ent of entries) {
        if (ent.name.toLowerCase() === wanted.toLowerCase()) {
          const st = statSafe(path.join(dir, ent.name))
          if (st) return { file: ent.name, mtimeMs: st.mtimeMs }
        }
      }
    }
    return null
  }

  artUrl(catName, baseDir, file, mtimeMs) {
    const rel = toPosix(path.join(catName, baseDir, file))
    return `/api/mujian/art?path=${encodeURIComponent(rel)}&v=${Math.round(mtimeMs || 0)}`
  }

  /** 一部视频可用的外挂字幕（同目录同名字幕；目录里只有这一个视频时收录全部字幕）+ 内嵌文字字幕 */
  subtitleTracks(videoAbs, videoName, probe) {
    const embedded = (Array.isArray(probe?.subtitles) ? probe.subtitles : []).filter((s) => s.text !== false).map((s) => {
      const lang = normLang(s.language) || normLang(s.title)
      const label = String(s.title || '').trim() || friendlyLang(lang) || ((s.codec || '内嵌') + ' #' + s.index)
      return { id: 'emb:' + s.index, kind: 'embedded', index: s.index, label, language: lang || '', codec: s.codec || '' }
    })
    const dir = path.dirname(videoAbs)
    const entries = listDirSafe(dir).filter((e) => e.isFile())
    let subs = entries.filter((e) => isSubtitle(e.name)).sort((a, b) => naturalCompare(a.name, b.name))
    let matched = subs.filter((e) => isSubtitleFor(e.name, videoName))
    if (matched.length === 0 && subs.length > 0) {
      const vcount = entries.filter((e) => isVideo(e.name)).length
      if (vcount === 1) matched = subs
    }
    const stem = videoName.replace(/\.[^.]+$/, '').toLowerCase()
    const external = matched.map((e) => {
      const base = e.name.replace(/\.[^.]+$/, '')
      let suffix = ''
      if (base.toLowerCase().startsWith(stem)) suffix = base.slice(stem.length)
      const d = describeSubtitleSuffix(suffix)
      return { id: 'ext:' + e.name, kind: 'external', name: e.name, label: d.label || '外挂字幕', language: d.language || '', ext: path.extname(e.name).toLowerCase() }
    })
    return external.concat(embedded)
  }

  async probeCached(rel, abs, stat) {
    if (!this.deps.probe) return null
    const key = `${rel}|${stat.size}|${Math.round(stat.mtimeMs)}`
    const mem = this.rec.probe[key]
    // 旧版本探针缓存没有 subtitles 字段，遇到就重新探测一次
    if (mem && Array.isArray(mem.subtitles)) return mem
    try {
      const result = await this.deps.probe(abs, rel, stat)
      if (result && typeof result === 'object') {
        this.rec.probe[key] = result
        return result
      }
    } catch (err) {
      this.deps.log?.('warn', `探针失败 ${rel}: ${err?.message || err}`)
    }
    return null
  }

  async buildFolderWork(catName, folderName, dirAbs) {
    const vids = collectVideos(dirAbs)
    if (vids.length === 0) return null
    vids.sort((a, b) => naturalCompare(a.rel, b.rel))
    const relId = catName + '/' + folderName
    const manualWork = this.rec.works[relId] || {}
    const autoName = parseWorkName(folderName)
    let autoMeta = { title: autoName.title, year: autoName.year }

    // 作品级 nfo：<folder>.nfo / movie.nfo / tvshow.nfo / 唯一的 .nfo
    const entries = listDirSafe(dirAbs).filter((e) => e.isFile())
    let nfoFile = null
    if (this.cfg.settings.useNfo) {
      const lower = entries.map((e) => e.name.toLowerCase())
      const candidates = [`${folderName.toLowerCase()}.nfo`, 'tvshow.nfo', 'movie.nfo']
      for (const c of candidates) {
        const i = lower.indexOf(c)
        if (i >= 0) { nfoFile = entries[i].name; break }
      }
      if (!nfoFile) {
        const any = entries.find((e) => e.name.toLowerCase().endsWith('.nfo') && !vids.some((v) => v.name.toLowerCase() === e.name.replace(/\.nfo$/i, '').toLowerCase()))
        if (any) nfoFile = any.name
      }
    }
    let nfoMeta = {}
    if (nfoFile) nfoMeta = parseNfo(readTextSafe(path.join(dirAbs, nfoFile)))
    if (!this.cfg.settings.useNfo) nfoMeta = {}

    // 作品级图片
    const art = this.findFolderArt(dirAbs, ['poster.jpg', 'poster.png', 'poster.webp', 'folder.jpg', 'folder.png', 'cover.jpg', 'cover.png', `${folderName}.jpg`, `${folderName}.png`, `${folderName}.webp`, 'fanart.jpg', 'fanart.png', 'backdrop.jpg'])
    const artUrl = art ? this.artUrl(catName, folderName, art.file, art.mtimeMs) : null

    const episodes = []
    let embeddedMeta = {}
    for (const v of vids) {
      const st = statSafe(v.abs)
      if (!st) continue
      const relPath = catName + '/' + folderName + '/' + v.rel
      const probe = await this.probeCached(relPath, v.abs, st)
      const parsedEp = this.cfg.settings.parseFilename ? parseEpisodeName(v.name) : { season: null, episode: null, episodeTitle: '' }
      let epNfo = {}
      if (this.cfg.settings.useNfo) {
        const nfoPath = path.join(path.dirname(v.abs), v.name.replace(/\.[^.]+$/, '.nfo'))
        if (fs.existsSync(nfoPath)) epNfo = parseNfo(readTextSafe(nfoPath))
      }
      if (!embeddedMeta && probe?.tags) embeddedMeta = tagsToMeta(probe.tags)
      const manualEp = this.rec.episodes[relPath] || {}
      let epAutoTitle = epNfo.title || parsedEp.episodeTitle || v.name.replace(/\.[^.]+$/, '')
      // 集标题与作品同名时不再重复展示（界面上会显示「第 N 集 · 标题」）
      if (epAutoTitle === folderName || epAutoTitle === autoName.title) epAutoTitle = ''
      // 剧集自带图片：同名 jpg/png/webp 或 -thumb
      let epArt = null
      if (!manualEp.cover) {
        const baseNoExt = v.name.replace(/\.[^.]+$/, '')
        const dirOfEp = path.dirname(v.abs)
        const relDir = toPosix(path.relative(dirAbs, dirOfEp))
        for (const ext of ['.jpg', '.png', '.webp']) {
          for (const cand of [baseNoExt + ext, baseNoExt + '-thumb' + ext]) {
            const p = path.join(dirOfEp, cand)
            const s = statSafe(p)
            if (s) { epArt = this.artUrl(catName, relDir ? folderName + '/' + relDir : folderName, cand, s.mtimeMs); break }
          }
          if (epArt) break
        }
      }
      const ep = {
        relPath,
        name: v.name,
        ext: path.extname(v.name).toLowerCase(),
        size: st.size,
        mtimeMs: st.mtimeMs,
        rel: toPosix(v.rel),
        season: epNfo.season ?? parsedEp.season ?? null,
        episode: epNfo.episode ?? parsedEp.episode ?? null,
        duration: probe?.duration ?? null,
        width: probe?.width ?? null,
        height: probe?.height ?? null,
        vcodec: probe?.vcodec || '',
        acodec: probe?.acodec || '',
        container: probe?.container || '',
        auto: {
          title: epAutoTitle,
          year: epNfo.year ?? null,
          rating: epNfo.rating ?? null,
          region: epNfo.region ?? '',
          genres: epNfo.genres ?? [],
          overview: epNfo.overview || '',
          cover: epArt || '',
        },
        manual: manualEp,
        title: manualEp.title || epAutoTitle,
        year: manualEp.year ?? epNfo.year ?? null,
        rating: manualEp.rating ?? epNfo.rating ?? null,
        region: manualEp.region ?? epNfo.region ?? '',
        genres: manualEp.genres ?? epNfo.genres ?? [],
        overview: manualEp.overview ?? epNfo.overview ?? '',
        cover: manualEp.cover || epArt || '',
        hasManual: Object.keys(manualEp).length > 0,
        subtitles: this.subtitleTracks(v.abs, v.name, probe),
      }
      episodes.push(ep)
    }
    if (episodes.length === 0) return null

    // 作品级自动元数据优先级：nfo > 内嵌标签 > 文件夹名推断
    const base = { title: autoMeta.title || folderName, year: autoMeta.year ?? null, rating: null, region: '', genres: [], overview: '' }
    const picked = { ...base }
    const take = (src) => {
      if (!src) return
      if (src.title && !picked._titleSet) { picked.title = src.title; picked._titleSet = true }
      if (src.year && picked.year === null) picked.year = src.year
      if (src.rating !== undefined && src.rating !== null) picked.rating = src.rating
      if (src.region) picked.region = src.region
      if (src.genres?.length) picked.genres = src.genres
      if (src.overview) picked.overview = src.overview
    }
    // 文件夹名优先于一般内嵌标题（内嵌 title 常常是单集标题）
    picked._titleSet = true
    if (nfoMeta.title) { picked.title = nfoMeta.title }
    if (nfoMeta.year && picked.year === null) picked.year = nfoMeta.year
    if (nfoMeta.rating !== undefined) picked.rating = nfoMeta.rating
    if (nfoMeta.region) picked.region = nfoMeta.region
    if (nfoMeta.genres?.length) picked.genres = nfoMeta.genres
    if (nfoMeta.overview) picked.overview = nfoMeta.overview
    if (!nfoMeta.year && !picked.year && embeddedMeta.year) picked.year = embeddedMeta.year
    if (!nfoMeta.rating && embeddedMeta.rating !== undefined && picked.rating === null) picked.rating = embeddedMeta.rating
    if (!nfoMeta.region && embeddedMeta.region) picked.region = embeddedMeta.region
    if (!nfoMeta.genres?.length && embeddedMeta.genres?.length) picked.genres = embeddedMeta.genres
    if (!nfoMeta.overview && embeddedMeta.overview) picked.overview = embeddedMeta.overview
    delete picked._titleSet

    const stat = statSafe(dirAbs)
    const newest = episodes.reduce((m, e) => Math.max(m, e.mtimeMs || 0), 0)
    const effective = { ...picked, ...manualWork }
    return {
      id: relId,
      kind: 'folder',
      category: catName,
      folder: folderName,
      relPath: relId,
      title: effective.title || folderName,
      originalTitle: '',
      year: effective.year ?? null,
      rating: effective.rating ?? null,
      region: effective.region || '',
      genres: Array.isArray(effective.genres) ? effective.genres : [],
      overview: effective.overview || '',
      cover: manualWork.cover || artUrl || '',
      artUrl,
      folderArt: art ? this.artUrl(catName, folderName, art.file, art.mtimeMs) : '',
      auto: picked,
      manual: manualWork,
      hasManual: Object.keys(manualWork).length > 0,
      nfoFile: nfoFile || '',
      series: episodes.length > 1,
      episodes,
      addedAt: stat?.mtimeMs || newest,
      updatedAt: newest,
    }
  }

  async buildFileWork(catName, fileName, fileAbs) {
    const st = statSafe(fileAbs)
    if (!st) return null
    const relId = catName + '/' + fileName
    const manualWork = this.rec.works[relId] || {}
    const parsed = this.cfg.settings.parseFilename ? parseWorkName(fileName) : { title: fileName.replace(/\.[^.]+$/, ''), year: null }
    const probe = await this.probeCached(relId, fileAbs, st)
    let nfo = {}
    if (this.cfg.settings.useNfo) {
      const nfoPath = fileAbs.replace(/\.[^.]+$/, '.nfo')
      if (fs.existsSync(nfoPath)) nfo = parseNfo(readTextSafe(nfoPath))
    }
    const emb = tagsToMeta(probe?.tags || {})
    const picked = { title: parsed.title || fileName, year: parsed.year ?? null, rating: null, region: '', genres: [], overview: '' }
    if (nfo.title) picked.title = nfo.title
    if (picked.year === null && nfo.year) picked.year = nfo.year
    if (picked.year === null && emb.year) picked.year = emb.year
    if (nfo.rating !== undefined) picked.rating = nfo.rating
    if (nfo.region) picked.region = nfo.region
    if (nfo.genres?.length) picked.genres = nfo.genres
    if (!picked.genres.length && emb.genres?.length) picked.genres = emb.genres
    picked.overview = nfo.overview || emb.overview || ''
    let art = null
    const baseNoExt = fileName.replace(/\.[^.]+$/, '')
    for (const ext of ['.jpg', '.png', '.webp']) {
      const s = statSafe(path.join(path.dirname(fileAbs), baseNoExt + ext))
      if (s) { art = this.artUrl(catName, '', baseNoExt + ext, s.mtimeMs); break }
    }
    const effective = { ...picked, ...manualWork }
    const ep = {
      relPath: relId,
      name: fileName,
      ext: path.extname(fileName).toLowerCase(),
      size: st.size,
      mtimeMs: st.mtimeMs,
      rel: fileName,
      season: null,
      episode: null,
      duration: probe?.duration ?? null,
      width: probe?.width ?? null,
      height: probe?.height ?? null,
      vcodec: probe?.vcodec || '',
      acodec: probe?.acodec || '',
      container: probe?.container || '',
      auto: { title: parsed.title || baseNoExt, year: null, rating: null, region: '', genres: [], overview: '', cover: art || '' },
      manual: {},
      title: parsed.title || baseNoExt,
      year: null, rating: null, region: '', genres: [], overview: '',
      cover: art || '',
      hasManual: false,
      subtitles: this.subtitleTracks(fileAbs, fileName, probe),
    }
    return {
      id: relId,
      kind: 'file',
      category: catName,
      folder: '',
      relPath: relId,
      title: effective.title || baseNoExt,
      originalTitle: '',
      year: effective.year ?? null,
      rating: effective.rating ?? null,
      region: effective.region || '',
      genres: Array.isArray(effective.genres) ? effective.genres : [],
      overview: effective.overview || '',
      cover: manualWork.cover || art || '',
      artUrl: art || '',
      folderArt: art || '',
      auto: picked,
      manual: manualWork,
      hasManual: Object.keys(manualWork).length > 0,
      nfoFile: '',
      series: false,
      episodes: [ep],
      addedAt: st.mtimeMs,
      updatedAt: st.mtimeMs,
    }
  }

  // ---------------- 导入 / 移动 ----------------
  async findWork(workId) {
    const lib = this.lastScan || await this.scan()
    return lib.works.find((w) => w.id === workId) || null
  }

  /**
   * 把外部视频（文件或文件夹）移动进视频库的某个分类。
   * mode = 'single'：一部作品一个文件夹（文件夹整体搬入；单文件则新建同名文件夹）
   * mode = 'series'：并入已有系列文件夹，或在分类下新建文件夹作为系列文件夹
   */
  async importVideos({ sourcePath, category, mode = 'single', targetWorkId = '', newFolderName = '' }) {
    const root = this.root()
    if (!root) throw new Error('请先在设置里配置视频库路径')
    if (!this.hasCategory(category)) throw new Error('目标分类不存在：' + category)
    const src = path.resolve(String(sourcePath || '').trim())
    if (!sourcePath) throw new Error('请填写要导入的视频文件或文件夹路径')
    const st = statSafe(src)
    if (!st) throw new Error('源路径不存在：' + src)
    if (isInside(root, src)) throw new Error('这个路径已经在视频库里了；库内作品请用「移动到分类」')
    const catDir = safeJoin(root, category)
    mkdirp(catDir)
    const moves = []

    if (mode === 'single') {
      if (st.isDirectory()) {
        const vids = collectVideos(src)
        if (vids.length === 0) throw new Error('这个文件夹里没有可识别的视频文件')
        const baseName = sanitizeName(newFolderName || parseWorkName(path.basename(src)).title || path.basename(src))
        const target = uniquePath(catDir, baseName)
        moveEntry(src, target)
        moves.push({ from: src, to: target })
        return this.finishImport(moves, category + '/' + path.basename(target))
      }
      if (!st.isFile() || !isVideo(src)) throw new Error('只支持视频文件（含常见格式）或包含视频的文件夹')
      const baseName = sanitizeName(newFolderName || parseWorkName(path.basename(src)).title || path.basename(src))
      const folder = uniquePath(catDir, baseName)
      mkdirp(folder)
      const dst = path.join(folder, path.basename(src))
      moveEntry(src, dst)
      moves.push({ from: src, to: dst })
      // 同名 .nfo 一起搬走，元数据不丢
      const srcBase = path.basename(src).replace(/\.[^.]+$/, '')
      const srcDir = path.dirname(src)
      for (const ent of listDirSafe(srcDir)) {
        if (!ent.isFile()) continue
        const lower = ent.name.toLowerCase()
        if (lower === srcBase.toLowerCase() + '.nfo' || isSubtitleFor(ent.name, path.basename(src))) {
          const sideDst = path.join(folder, ent.name)
          if (!fs.existsSync(sideDst)) {
            moveEntry(path.join(srcDir, ent.name), sideDst)
            moves.push({ from: path.join(srcDir, ent.name), to: sideDst })
          }
        }
      }
      return this.finishImport(moves, category + '/' + path.basename(folder))
    }

    if (mode === 'series') {
      let folderAbs
      if (targetWorkId) {
        const work = await this.findWork(targetWorkId)
        if (!work) throw new Error('目标系列不存在：' + targetWorkId)
        if (work.kind !== 'folder') throw new Error('只能并入文件夹形式的作品')
        if (work.category !== category) throw new Error('并入系列时分类要与目标作品所在分类一致')
        folderAbs = safeJoin(root, targetWorkId)
      } else {
        const name = sanitizeName(newFolderName || (st.isDirectory() ? parseWorkName(path.basename(src)).title : parseWorkName(path.basename(src)).title) || '新系列')
        folderAbs = path.join(catDir, name)
      }
      const files = st.isDirectory() ? collectVideos(src) : (isVideo(src) ? [{ abs: src, rel: path.basename(src), name: path.basename(src) }] : [])
      if (files.length === 0) throw new Error('没有可并入系列的视频文件')
      // 先检查冲突，全部通过再移动，失败时回滚已移动的部分
      for (const f of files) {
        if (fs.existsSync(path.join(folderAbs, path.basename(f.abs)))) throw new Error('系列文件夹里已有同名文件：' + path.basename(f.abs))
      }
      mkdirp(folderAbs)
      try {
        for (const f of files) {
          const dst = path.join(folderAbs, path.basename(f.abs))
          moveEntry(f.abs, dst)
          moves.push({ from: f.abs, to: dst })
          // 同名字幕跟着视频一起入库，播放时自动识别
          const fDir = path.dirname(f.abs)
          const fBase = path.basename(f.abs)
          for (const ent of listDirSafe(fDir)) {
            if (!ent.isFile() || !isSubtitleFor(ent.name, fBase)) continue
            const sFrom = path.join(fDir, ent.name)
            const sDst = path.join(folderAbs, ent.name)
            if (moves.some((m) => path.resolve(m.from) === path.resolve(sFrom))) continue
            if (fs.existsSync(sDst)) continue
            try {
              moveEntry(sFrom, sDst)
              moves.push({ from: sFrom, to: sDst })
            } catch { /* 字幕搬运失败不影响视频导入 */ }
          }
        }
      } catch (err) {
        // 回滚
        for (const m of moves.reverse()) {
          try { if (fs.existsSync(m.to) && !fs.existsSync(m.from)) moveEntry(m.to, m.from) } catch { /* 尽力回滚 */ }
        }
        throw err
      }
      // 文件夹导入时，顺带搬入根目录的海报图片与 nfo（同名冲突则保留目标里的）
      if (st.isDirectory()) {
        const movedFrom = new Set(moves.map((m) => path.resolve(m.from)))
        for (const ent of listDirSafe(src)) {
          if (!ent.isFile()) continue
          const lower = ent.name.toLowerCase()
          if (!(isImage(ent.name) || lower.endsWith('.nfo') || isSubtitle(ent.name))) continue
          const from = path.join(src, ent.name)
          if (movedFrom.has(path.resolve(from))) continue
          const dst = path.join(folderAbs, ent.name)
          if (fs.existsSync(dst)) continue
          try {
            moveEntry(from, dst)
            moves.push({ from, to: dst })
          } catch { /* 附属文件搬运失败不影响视频导入 */ }
        }
      }
      // 源目录已空则清掉（只在源目录是文件夹、且为空时）
      return this.finishImport(moves, category + '/' + path.basename(folderAbs))
    }
    throw new Error('未知的导入方式：' + mode)
  }

  finishImport(moves, workId) {
    const token = uid('u')
    this.undoStack.push({ token, at: Date.now(), moves })
    this.undoStack = this.undoStack.filter((x) => Date.now() - x.at < 5 * 60 * 1000)
    return { ok: true, workId, moves, undoToken: token }
  }

  undoImport(token) {
    const idx = this.undoStack.findIndex((x) => x.token === token)
    if (idx < 0) throw new Error('撤销已过期或找不到对应的导入记录')
    const entry = this.undoStack[idx]
    if (Date.now() - entry.at > 5 * 60 * 1000) { this.undoStack.splice(idx, 1); throw new Error('超过 5 分钟，已不能撤销') }
    for (const m of [...entry.moves].reverse()) {
      if (!fs.existsSync(m.to)) throw new Error('无法撤销：文件已不在导入后的位置 ' + m.to)
      if (fs.existsSync(m.from)) throw new Error('无法撤销：原位置已出现同名文件 ' + m.from)
      moveEntry(m.to, m.from)
    }
    this.undoStack.splice(idx, 1)
    // 清掉导入时新建的空作品文件夹
    return { ok: true, restored: entry.moves.length }
  }

  /** 已入库作品移动到另一个分类 */
  async moveWork(workId, toCategory) {
    const root = this.root()
    if (!root) throw new Error('请先在设置里配置视频库路径')
    if (!this.hasCategory(toCategory)) throw new Error('目标分类不存在：' + toCategory)
    const work = await this.findWork(workId)
    if (!work) throw new Error('作品不存在：' + workId)
    if (work.category === toCategory) return { workId }
    const src = safeJoin(root, workId)
    const targetDir = safeJoin(root, toCategory)
    const dst = path.join(targetDir, path.basename(src))
    if (fs.existsSync(dst)) throw new Error('目标分类里已有同名作品：' + path.basename(src))
    mkdirp(targetDir)
    moveEntry(src, dst)
    const newId = toCategory + '/' + path.basename(src)
    // 记录键前缀迁移
    const map = (key) => key === workId ? newId : (key.startsWith(workId + '/') ? newId + key.slice(workId.length) : key)
    for (const bucket of ['works', 'episodes', 'probe', 'thumb']) {
      const dstBucket = {}
      let changed = false
      for (const [k, v] of Object.entries(this.rec[bucket] || {})) {
        const nk = map(k); if (nk !== k) changed = true; dstBucket[nk] = v
      }
      if (changed) this.rec[bucket] = dstBucket
    }
    const dstProg = {}
    let pChanged = false
    for (const [k, v] of Object.entries(this.rec.progress || {})) {
      const nk = map(k); if (nk !== k) pChanged = true; dstProg[nk] = v
    }
    if (pChanged) this.rec.progress = dstProg
    this.store.saveRecords()
    return { workId: newId }
  }

  // ---------------- 记录编辑 / 恢复 ----------------
  saveWorkRecord(workId, patch) {
    const cur = this.rec.works[workId] || {}
    const next = mergeManual(cur, patch)
    if (Object.keys(next).length === 0) delete this.rec.works[workId]
    else this.rec.works[workId] = next
    this.store.saveRecords()
    return { id: workId, manual: next }
  }

  resetWorkRecord(workId) {
    delete this.rec.works[workId]
    this.store.saveRecords()
    return { id: workId }
  }

  saveEpisodeRecord(relPath, patch) {
    const cur = this.rec.episodes[relPath] || {}
    const next = mergeManual(cur, patch)
    if (Object.keys(next).length === 0) delete this.rec.episodes[relPath]
    else this.rec.episodes[relPath] = next
    this.store.saveRecords()
    return { id: relPath, manual: next }
  }

  resetEpisodeRecord(relPath) {
    delete this.rec.episodes[relPath]
    this.store.saveRecords()
    return { id: relPath }
  }

  saveProgress(key, position, duration, extra = null) {
    const pos = Math.max(0, Number(position) || 0)
    const dur = Math.max(0, Number(duration) || 0)
    if (!key || dur <= 0) return { key }
    if (pos < 3) { delete this.rec.progress[key]; this.store.saveRecords(); return { key } }
    const prev = this.rec.progress[key] || {}
    const next = { position: Math.round(pos * 10) / 10, duration: Math.round(dur * 10) / 10, updatedAt: Date.now() }
    // 网络流的标题/播放描述随进度一起记，首页才能直接“继续观看”
    const extraSrc = extra && typeof extra === 'object' ? extra : prev
    if (extraSrc.title) next.title = String(extraSrc.title).slice(0, 120)
    if (extraSrc.stream && typeof extraSrc.stream === 'object') next.stream = extraSrc.stream
    this.rec.progress[key] = next
    this.store.saveRecords()
    return { key }
  }

  clearProgress(key) {
    delete this.rec.progress[key]
    this.store.saveRecords()
    return { key }
  }

  // ---------------- 浏览目录（选择视频库 / 导入源） ----------------
  browse(rawPath) {
    const home = process.env.USERPROFILE || process.env.HOME || 'C:\\'
    const target = rawPath ? path.resolve(String(rawPath)) : home
    const st = statSafe(target)
    if (!st || !st.isDirectory()) throw new Error('文件夹不存在：' + target)
    const dirs = []
    const files = []
    for (const ent of listDirSafe(target)) {
      if (ent.name.startsWith('.') || ent.name.startsWith('$')) continue
      const abs = path.join(target, ent.name)
      let s
      try { s = fs.lstatSync(abs) } catch { continue }
      if (s.isDirectory()) dirs.push({ name: ent.name, path: abs })
      else if (s.isFile() && isVideo(ent.name)) files.push({ name: ent.name, path: abs, size: s.size })
    }
    dirs.sort((a, b) => naturalCompare(a.name, b.name))
    files.sort((a, b) => naturalCompare(a.name, b.name))
    const parent = path.dirname(target)
    const roots = []
    if (process.platform === 'win32') {
      for (let c = 65; c <= 90; c++) {
        const d = String.fromCharCode(c) + ':\\'
        if (fs.existsSync(d)) roots.push(d)
      }
    } else roots.push('/')
    return { path: target, parent: parent === target ? '' : parent, roots, dirs, files }
  }

  // ---------------- 媒体文件 ----------------
  resolveVideo(rel) {
    const root = this.root()
    if (!root) throw new Error('尚未配置视频库')
    const abs = safeJoin(root, rel)
    const st = statSafe(abs)
    if (!st || !st.isFile()) throw new Error('视频文件不存在：' + rel)
    return abs
  }

  /** 找到某部视频旁边的外挂字幕文件（只允许同目录、字幕扩展名） */
  resolveSubtitle(rel, name) {
    const absVideo = this.resolveVideo(rel)
    const base = String(name || '')
    if (!base || base !== path.basename(base) || !isSubtitle(base)) throw new Error('字幕文件名不合法')
    const abs = path.join(path.dirname(absVideo), base)
    const st = statSafe(abs)
    if (!st || !st.isFile()) throw new Error('字幕文件不存在：' + base)
    return abs
  }

  resolveArt(rel) {
    const root = this.root()
    if (!root) return null
    let abs
    try { abs = safeJoin(root, rel) } catch { return null }
    const st = statSafe(abs)
    if (!st || !st.isFile() || !isImage(abs)) return null
    return abs
  }
}

export { DEFAULT_CATEGORIES }
