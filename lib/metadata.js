/**
 * 幕间 MUJIAN · 元数据解析（NFO / 文件名 / ffprobe 内嵌标签）
 * 全部为纯函数，方便单测。解析结果只用于展示与推断，绝不回写视频或 nfo。
 */
import { normalizeYear, normalizeRating } from './util.js'

export function decodeEntities(s) {
  return String(s ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, '&')
    .trim()
}

function firstTag(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i')
  const m = xml.match(re)
  return m ? decodeEntities(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')) : ''
}

function allTags(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'gi')
  const out = []
  let m
  while ((m = re.exec(xml))) {
    const v = decodeEntities(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ''))
    if (v) out.push(v)
  }
  return out
}

/** 解析 Kodi / Emby / Jellyfin 风格的 .nfo */
export function parseNfo(xml) {
  const text = String(xml ?? '')
  if (!text.trim()) return {}
  const genre = allTags(text, 'genre').flatMap((g) => g.split(/\s*[/、,，]\s*/)).filter(Boolean)
  const country = allTags(text, 'country').flatMap((g) => g.split(/\s*[/、,，]\s*/)).filter(Boolean)
  const out = {}
  const title = firstTag(text, 'title')
  if (title) out.title = title
  const original = firstTag(text, 'originaltitle')
  if (original) out.originalTitle = original
  const year = normalizeYear(firstTag(text, 'year') || firstTag(text, 'premiered') || firstTag(text, 'releasedate'))
  if (year) out.year = year
  const rating = normalizeRating(firstTag(text, 'rating') || firstTag(text, 'userrating'))
  if (rating !== null) out.rating = rating
  const plot = firstTag(text, 'plot') || firstTag(text, 'outline')
  if (plot) out.overview = plot
  if (genre.length) out.genres = [...new Set(genre)]
  if (country.length) out.region = [...new Set(country)].join(' / ')
  const studio = firstTag(text, 'studio') || allTags(text, 'studio')[0] || ''
  if (studio) out.studio = studio
  const season = firstTag(text, 'season')
  if (season !== '' && Number.isFinite(Number(season))) out.season = Number(season)
  const episode = firstTag(text, 'episode')
  if (episode !== '' && Number.isFinite(Number(episode))) out.episode = Number(episode)
  const aired = firstTag(text, 'aired')
  if (aired) out.aired = aired
  const tagline = firstTag(text, 'tagline')
  if (tagline) out.tagline = tagline
  return out
}

const NOISE_WORDS = /^(1080p|2160p|720p|480p|4k|8k|hdr|hdr10|dv|dolby|vision|web-?dl|webrip|web|bluray|blu-ray|bdrip|hdrip|hdtv|dvdrip|x264|x265|h264|h265|hevc|avc|aac|ac3|dts|ddp?5\.?1|atmos|remux|10bit|8bit|proper|repack|internal|complete|multi|chs|cht|gb|big5|国语|中字|中文字幕|双语|内封|内嵌|高码|蓝光|超清|高清|修复版?)$/i

function cleanName(raw) {
  let s = String(raw ?? '').replace(/\.[a-z0-9]{2,4}$/i, '')
  s = s.replace(/[\[【(（]([^\]】)）]*)[\]】)）]/g, (whole, inner) => {
    // 保留非噪声的括号内容（例如别名），噪声标记直接丢弃
    const parts = String(inner).split(/[+&/,，、\s]+/).filter(Boolean)
    const kept = parts.filter((p) => p && !NOISE_WORDS.test(p) && !/^\d{3,4}p$/i.test(p) && !/^[xXhH]26[45]$/.test(p))
    return kept.length ? ' ' + kept.join(' ') + ' ' : ' '
  })
  s = s.replace(/[._]+/g, ' ')
  s = s.replace(/\s*-\s*/g, ' ')
  s = s.replace(/\s+/g, ' ').trim()
  const tokens = s.split(' ').filter((t) => t && !NOISE_WORDS.test(t))
  return tokens.join(' ').trim()
}

/** 从"标题 (2024)"或"标题.2024.1080p"这类名字里拆出标题和年份 */
export function parseWorkName(name) {
  const base = String(name ?? '').replace(/\.[a-z0-9]{2,4}$/i, '')
  let year = null
  let m = base.match(/[\(\[（【]\s*((?:19|20)\d{2})\s*[\)\]）】]/)
  if (m) year = Number(m[1])
  else {
    m = base.match(/[.\s_\-]((?:19|20)\d{2})(?:[.\s_\-]|$)/)
    if (m) year = Number(m[1])
  }
  let title = base
  if (year) {
    title = base
      .replace(new RegExp(`[\\(\\[（【]\\s*${year}\\s*[\\)\\]）】]`), ' ')
      .replace(new RegExp(`[.\\s_\\-]${year}(?=[.\\s_\\-]|$)`), ' ')
  }
  title = cleanName(title)
  if (!title) title = base.trim()
  return { title, year }
}

/**
 * 解析剧集文件名：S01E02、第02集、EP02、单独的数字序号等。
 * 返回 {season, episode, episodeTitle}
 */
export function parseEpisodeName(fileName) {
  const base = String(fileName ?? '').replace(/\.[a-z0-9]{2,4}$/i, '')
  let season = null
  let episode = null
  let rest = base
  let m = base.match(/[Ss](\d{1,2})[\s._-]*[Ee][Pp]?(\d{1,4})/)
  if (m) {
    season = Number(m[1]); episode = Number(m[2])
    rest = base.slice(0, m.index) + ' ' + base.slice(m.index + m[0].length)
  }
  if (episode === null) {
    m = base.match(/第\s*(\d{1,4})\s*[集话話回]/)
    if (m) { episode = Number(m[1]); rest = base.slice(0, m.index) + ' ' + base.slice(m.index + m[0].length) }
  }
  if (episode === null) {
    m = base.match(/(?:^|[\s._\-\[\(])[Ee][Pp]?(\d{1,4})(?=[\s._\-\]\)]|$)/)
    if (m) { episode = Number(m[1]); rest = base.slice(0, m.index) + ' ' + base.slice(m.index + m[0].length) }
  }
  if (episode === null) {
    m = base.match(/^\[?(\d{1,3})\]?[\s._\-]+/)
    if (m) { episode = Number(m[1]); rest = base.slice(m[0].length) }
  }
  if (episode === null) {
    m = base.match(/(\d{1,3})$/)
    if (m && m[1].length <= 3) { episode = Number(m[1]); rest = base.slice(0, m.index) }
  }
  let episodeTitle = cleanName(rest)
  if (episodeTitle && parseWorkName(episodeTitle).title === '') episodeTitle = ''
  return { season, episode, episodeTitle }
}

export const TEXT_SUBTITLE_CODECS = new Set([
  'subrip', 'srt', 'ass', 'ssa', 'mov_text', 'webvtt', 'text', 'microdvd', 'mpl2', 'jacosub', 'sami',
  'realtext', 'stl', 'subviewer', 'subviewer2', 'vplayer', 'subviewer3', 'pjs', 'aqtitle', 'lrc',
])

/** 把 ffprobe JSON 转成统一的信息结构 */
export function parseProbe(json) {
  const out = { duration: null, width: null, height: null, vcodec: '', acodec: '', container: '', size: null, bitrate: null, tags: {}, subtitles: [] }
  if (!json || typeof json !== 'object') return out
  const streams = Array.isArray(json.streams) ? json.streams : []
  const v = streams.find((s) => s?.codec_type === 'video' && s?.disposition?.attached_pic !== 1)
  const a = streams.find((s) => s?.codec_type === 'audio')
  const f = json.format || {}
  if (v) {
    out.vcodec = String(v.codec_name || '')
    out.width = Number(v.width) || null
    out.height = Number(v.height) || null
  }
  if (a) out.acodec = String(a.codec_name || '')
  if (f.format_name) out.container = String(f.format_name)
  const dur = Number(f.duration) || Number(v?.duration) || null
  if (dur && Number.isFinite(dur)) out.duration = Math.round(dur)
  const size = Number(f.size)
  if (Number.isFinite(size) && size > 0) out.size = size
  const br = Number(f.bit_rate)
  if (Number.isFinite(br) && br > 0) out.bitrate = Math.round(br)
  const rawTags = f.tags && typeof f.tags === 'object' ? f.tags : {}
  const tags = {}
  for (const [k, val] of Object.entries(rawTags)) {
    const key = k.toLowerCase()
    if (val === undefined || val === null || val === '') continue
    tags[key] = String(val)
  }
  out.subtitles = streams.filter((s) => s?.codec_type === 'subtitle').map((s) => {
    const codec = String(s.codec_name || '').toLowerCase()
    const raw = s.tags && typeof s.tags === 'object' ? s.tags : {}
    const tag = (key) => {
      for (const [k, val] of Object.entries(raw)) if (k.toLowerCase() === key && val !== undefined && val !== null) return String(val)
      return ''
    }
    return {
      index: Number.isFinite(Number(s.index)) ? Number(s.index) : 0,
      codec,
      title: tag('title').slice(0, 120),
      language: tag('language').slice(0, 24),
      default: s?.disposition?.default === 1,
      forced: s?.disposition?.forced === 1,
      text: TEXT_SUBTITLE_CODECS.has(codec),
    }
  })
  out.tags = tags
  return out
}

/** 从内嵌标签提取可展示的元数据（优先级低于 nfo，高于文件名推断） */
export function tagsToMeta(tags) {
  const t = tags || {}
  const out = {}
  if (t.title) out.title = t.title
  if (t.date) { const y = normalizeYear(t.date); if (y) out.year = y }
  if (t.genre) {
    const g = t.genre.split(/\s*[/、,，;]\s*/).filter(Boolean)
    if (g.length) out.genres = [...new Set(g)]
  }
  if (t.comment) out.overview = t.comment
  if (t.description) out.overview = t.description
  return out
}

export const BROWSER_CONTAINERS = ['mp4', 'm4v', 'mov', 'webm', 'ogv', 'ogg']
export const SAFE_VCODECS = new Set(['h264', 'vp8', 'vp9', 'av1'])
export const SAFE_ACODECS = new Set(['aac', 'mp3', 'opus', 'vorbis', '']);

/** 判断能否让浏览器直接播放（大致规则；失败时客户端可手动切到转码） */
export function canPlayRaw(ext, probe) {
  const e = String(ext || '').toLowerCase()
  const p = probe || {}
  if (e === '.mp4' || e === '.m4v') {
    if (!p.vcodec) return true
    return SAFE_VCODECS.has(p.vcodec) && SAFE_ACODECS.has(p.acodec)
  }
  if (e === '.webm' || e === '.ogv' || e === '.ogg') {
    if (!p.vcodec) return true
    return ['vp8', 'vp9', 'av1'].includes(p.vcodec) && SAFE_ACODECS.has(p.acodec)
  }
  if (e === '.mov') {
    if (!p.vcodec) return false
    return SAFE_VCODECS.has(p.vcodec) && SAFE_ACODECS.has(p.acodec)
  }
  return false
}

/** 能否只换封装（copy）成 MP4 交给浏览器 */
export function canRemux(probe) {
  const p = probe || {}
  return Boolean(p.vcodec) && ['h264', 'vp9', 'av1'].includes(p.vcodec) && ['aac', 'mp3', ''].includes(p.acodec || '')
}
