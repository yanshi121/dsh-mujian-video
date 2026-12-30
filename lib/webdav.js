/**
 * 幕间 MUJIAN · WebDAV 目录源
 * 只读：PROPFIND 列目录 + GET 取元数据/拉流，不写回服务器。
 * 账号密码按用户要求明文存本机 config.json。
 */
import { isVideo, isImage, shortHash } from './util.js'

function authHeader(source) {
  if (!source.username) return ''
  return 'Basic ' + Buffer.from(`${source.username}:${source.password || ''}`).toString('base64')
}

function xmlDecode(s) {
  return String(s || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
}

function tag(block, name) {
  const re = new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[a-zA-Z0-9_-]+:)?${name}>`, 'i')
  const m = re.exec(block)
  return m ? xmlDecode(m[1].trim()) : ''
}

function normalizeBase(url) {
  const u = new URL(String(url || '').trim())
  if (!/^https?:$/.test(u.protocol)) throw new Error('WebDAV 地址只支持 http/https')
  return u.toString().replace(/\/+$/, '')
}

/** 把服务端返回的 href 解析成绝对 URL，再算成相对 base 的路径（以 / 开头） */
function hrefToPath(base, href) {
  const baseUrl = new URL(base.endsWith('/') ? base : base + '/')
  if (/^https?:\/\//i.test(href)) {
    const abs = new URL(href)
    const basePath = baseUrl.pathname.endsWith('/') ? baseUrl.pathname : baseUrl.pathname + '/'
    if (abs.pathname.startsWith(basePath)) return '/' + abs.pathname.slice(basePath.length)
    return '/' + abs.pathname.replace(/^\/+/, '')
  }
  let p = href
  try { p = decodeURIComponent(href) } catch { /* 保留原样 */ }
  const baseSegs = baseUrl.pathname.split('/').filter(Boolean)
  const rel = p.replace(/^\/+/, '')
  // 服务端若返回完整路径（以 base 路径开头），去掉 base 前缀
  const basePathNoSlash = baseUrl.pathname.replace(/\/+$/, '')
  if (basePathNoSlash && (p === basePathNoSlash || p === basePathNoSlash + '/')) return '/'
  if (basePathNoSlash && p.startsWith(basePathNoSlash + '/')) return '/' + p.slice(basePathNoSlash.length + 1)
  void baseSegs; void rel
  return '/' + p
}

export function parseMultistatus(xml, base, selfPath = '/') {
  const items = []
  const blocks = String(xml || '').split(/<(?:[a-zA-Z0-9_-]+:)?response[\s>]/i).slice(1)
  for (const b of blocks) {
    const href = tag(b, 'href')
    if (!href) continue
    const rel = hrefToPath(base, href)
    const isCollection = /<(?:[a-zA-Z0-9_-]+:)?collection\s*\/?>/i.test(b) || /<(?:[a-zA-Z0-9_-]+:)?resourcetype[^>]*>\s*<(?:[a-zA-Z0-9_-]+:)?collection/i.test(b)
    let name = tag(b, 'displayname')
    if (!name) {
      const clean = rel.replace(/\/+$/, '')
      name = clean.slice(clean.lastIndexOf('/') + 1)
      try { name = decodeURIComponent(name) } catch { /* ignore */ }
    }
    let size = Number(tag(b, 'getcontentlength')) || 0
    if (!size) size = Number(tag(b, 'getcontentlength') || 0)
    const mtime = tag(b, 'getlastmodified') || tag(b, 'creationdate') || ''
    const self = rel.replace(/\/+$/, '') === selfPath.replace(/\/+$/, '') || rel === '/'
    if (self) continue
    if (isCollection) {
      items.push({ path: rel.endsWith('/') ? rel.slice(0, -1) || '/' : rel, name, isDir: true, size: 0, mtime })
    } else {
      const kind = isVideo(name) ? 'video' : (isImage(name) ? 'image' : 'other')
      items.push({ path: rel.replace(/^\/+/, '/'), name, isDir: false, size, mtime, kind })
    }
  }
  items.sort((a, b) => (Number(b.isDir) - Number(a.isDir)) || a.name.localeCompare(b.name, 'zh-Hans-CN', { numeric: true }))
  return items
}

export class WebDavClient {
  /** @param {{ kind?: string, url: string, username?: string, password?: string }} source */
  constructor(source) {
    this.source = source
    this.base = normalizeBase(source.url)
  }

  join(relPath) {
    const clean = String(relPath || '/').replace(/^\/+/, '')
    return this.base + '/' + clean.split('/').map(encodeURIComponent).join('/')
  }

  async propfind(relPath) {
    const url = this.join(relPath)
    let res
    try {
      res = await fetch(url, {
        method: 'PROPFIND',
        headers: { Depth: '1', 'content-type': 'application/xml; charset=utf-8', ...(authHeader(this.source) ? { authorization: authHeader(this.source) } : {}) },
        body: '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:displayname/><D:resourcetype/><D:getcontentlength/><D:getlastmodified/></D:prop></D:propfind>',
        signal: AbortSignal.timeout(15000),
      })
    } catch (err) {
      throw new Error('连接失败：' + (err?.message || err))
    }
    if (res.status === 401 || res.status === 403) throw new Error('需要登录或没有权限（HTTP ' + res.status + '）')
    if (!res.ok) throw new Error('WebDAV 返回 HTTP ' + res.status)
    const xml = await res.text()
    const items = parseMultistatus(xml, this.base, relPath)
    return { path: relPath || '/', items }
  }

  /** 取单文件元数据/拉流（供服务端代理转发 Range） */
  async open(relPath, { method = 'GET', range = '', timeoutMs = 30000 } = {}) {
    const url = this.join(relPath)
    return fetch(url, {
      method,
      headers: {
        ...(authHeader(this.source) ? { authorization: authHeader(this.source) } : {}),
        ...(range ? { range } : {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
  }

  /** 读取一个小文件（nfo 等） */
  async getText(relPath, maxBytes = 512 * 1024) {
    try {
      const res = await this.open(relPath, { timeoutMs: 15000 })
      if (!res.ok) return ''
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length > maxBytes) return ''
      return buf.toString('utf8')
    } catch { return '' }
  }
}

export function webdavTest(source) {
  return new WebDavClient(source).propfind('/')
}

export function sourceIdFor(source) {
  return 'src:' + shortHash(source.kind + '|' + source.url + '|' + (source.username || ''))
}

export { isVideo, isImage }
