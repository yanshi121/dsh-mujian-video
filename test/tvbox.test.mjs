import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  stripJsonComments, classifySite, parseTvboxConfig, parsePlayLines, mediaKind,
  pickPlayableLines, proxiedUrl, rewritePlaylist, normalizeBrief, normalizeDetail, TvboxService,
} from '../lib/tvbox.js'
import { normalizeSource } from '../lib/store.js'

test('tvbox：normalizeSource 保留 tvbox 类型，不被回退成直链', () => {
  const s = normalizeSource({ name: '影视配置', kind: 'tvbox', url: 'https://cfg.example/m.json', enabled: true })
  assert.equal(s.kind, 'tvbox')
  assert.equal(s.url, 'https://cfg.example/m.json')
  assert.equal(normalizeSource({ name: '未知', kind: 'weird', url: 'https://x.example' }).kind, 'direct')
})

test('tvbox：stripJsonComments 去掉行注释、块注释和尾随逗号，不伤字符串里的 //', () => {
  const text = `// 头部注释
{
  "url": "https://a.example/x.json", // 行尾注释
  /* 块注释
     跨行 */
  "sites": [
    { "key": "a", "name": "站 \\"A\\" // 不是注释", "type": 1, "api": "https://a.example/api.php/provide/vod/", },
  ],
}`
  const out = stripJsonComments(text)
  const json = JSON.parse(out)
  assert.equal(json.url, 'https://a.example/x.json')
  assert.equal(json.sites[0].name, '站 "A" // 不是注释')
  assert.equal(json.sites.length, 1)
})

test('tvbox：classifySite 区分 CMS 可播与需要爬虫内核的站点', () => {
  assert.deepEqual(classifySite({ type: 1, api: 'https://x/api.php/provide/vod/' }), { kind: 'cms', playable: true, reason: '' })
  const java = classifySite({ type: 3, api: 'csp_Foo', jar: './libs/Foo.jar' })
  assert.equal(java.kind, 'spider'); assert.equal(java.playable, false); assert.match(java.reason, /Java 爬虫/)
  const js = classifySite({ type: 3, api: './libs/js/drpy2.min.js', ext: './libs/js/a.js' })
  assert.equal(js.kind, 'spider'); assert.match(js.reason, /JS 爬虫/)
  assert.equal(classifySite({ type: 0, api: 'https://x/rss.xml' }).kind, 'unsupported')
  assert.equal(classifySite({ type: 1, api: 'not-http' }).playable, false)
})

test('tvbox：parseTvboxConfig 统计并规范化站点', () => {
  const cfg = parseTvboxConfig(`// test
  {"warningText":"仅演示","spider":"./fty.jar;md5;abc","parses":[{}],
   "sites":[
     {"key":"火狐","name":"火狐资源","type":1,"api":"https://hhzyapi.com/api.php/provide/vod/"},
     {"key":"drpy","name":"JS 站","type":3,"api":"./libs/js/drpy2.min.js","ext":"./libs/js/a.js"},
     {"key":"csp","name":"Java 站","type":3,"api":"csp_X","jar":"./libs/X.jar"},
     {"key":"old","name":"旧站","type":0,"api":"https://old/api"}
   ]}`)
  assert.equal(cfg.warningText, '仅演示')
  assert.deepEqual(cfg.counts, { sites: 4, cms: 1, spider: 2, unsupported: 1, parses: 1, lives: 0 })
  assert.equal(cfg.sites[0].playable, true)
  assert.equal(cfg.sites[0].index, 0)
  assert.equal(cfg.sites[1].playable, false)
  assert.equal(cfg.sites[2].reason.includes('Java'), true)
  assert.throws(() => parseTvboxConfig('{"foo":1}'), /没有 sites 列表/)
  assert.throws(() => parseTvboxConfig('not json'), /不是合法 JSON/)
})

test('tvbox：线路解析、媒体类型判定与优先选 HLS 线路', () => {
  const lines = parsePlayLines('zzm3u8$$$iframe$$$mp4', [
    '第1集$https://a.example/1.m3u8#第2集$https://a.example/2.m3u8',
    '第1集$https://a.example/play/123.html',
    '正片$https://a.example/movie.mp4',
  ].join('$$$'))
  assert.equal(lines.length, 3)
  assert.equal(lines[0].episodes.length, 2)
  assert.equal(mediaKind('https://a/x.m3u8?t=1'), 'hls')
  assert.equal(mediaKind('https://a/x.MP4'), 'http')
  assert.equal(mediaKind('https://a/play/1.html'), '')
  const pick = pickPlayableLines(lines)
  assert.equal(pick.length, 2)
  assert.equal(pick[0].flag, 'zzm3u8')
  assert.equal(pick[0].episodes[0].kind, 'hls')
  assert.equal(pick[1].flag, 'mp4')
})

test('tvbox：rewritePlaylist 把分片/密钥改成同源 stream 代理，master 子列表走 hls 代理', () => {
  const media = '#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXTINF:5,\nseg-1.ts\n#EXTINF:5,\nhttps://cdn.example/seg-2.ts\n#EXT-X-ENDLIST'
  const out = rewritePlaylist(media, 'https://v.example/path/index.m3u8', 'src1')
  assert.match(out, /URI="\/api\/mujian\/tvbox\/stream\?source=src1&url=https%3A%2F%2Fv\.example%2Fpath%2Fkey\.bin"/)
  assert.match(out, /\/api\/mujian\/tvbox\/stream\?source=src1&url=https%3A%2F%2Fv\.example%2Fpath%2Fseg-1\.ts/)
  assert.match(out, /stream\?source=src1&url=https%3A%2F%2Fcdn\.example%2Fseg-2\.ts/)
  assert.match(out, /#EXT-X-ENDLIST/)

  const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000\nlow/index.m3u8\n#EXT-X-MEDIA:TYPE=AUDIO,URI="audio.m3u8"'
  const out2 = rewritePlaylist(master, 'https://v.example/master.m3u8', 'src1')
  assert.match(out2, /\/api\/mujian\/tvbox\/hls\?source=src1&url=https%3A%2F%2Fv\.example%2Flow%2Findex\.m3u8/)
  assert.match(out2, /URI="\/api\/mujian\/tvbox\/hls\?source=src1&url=https%3A%2F%2Fv\.example%2Faudio\.m3u8"/)
  assert.equal(proxiedUrl('art', 's', 'https://x/y.jpg').includes('/tvbox/stream'), true)
  assert.equal(proxiedUrl('hls', 's', 'https://x/y.m3u8').startsWith('/api/mujian/tvbox/hls?source=s&url='), true)
})

test('tvbox：normalizeDetail 选择可播线路并保留其它线路摘要；只有播放页时 ok=false', () => {
  const site = { sourceId: 's1', key: 'k', name: '站' }
  const item = {
    vod_id: 7, vod_name: '测试片', vod_year: '2024', vod_score: '8.1', type_name: '电影',
    vod_pic: 'https://img.example/p.jpg', vod_content: '<p>第一段<br>第二段 &amp; 更多</p>',
    vod_play_from: '在线播放$$$hh', vod_play_url: '第1集$https://x.example/1.m3u8#第2集$https://x.example/2.m3u8$$$第1集$https://x.example/1.m3u8',
  }
  const d = normalizeDetail(site, item)
  assert.equal(d.ok, true)
  assert.equal(d.playFrom, '在线播放')
  assert.equal(d.episodes.length, 2)
  assert.equal(d.episodes[0].kind, 'hls')
  assert.equal(d.lineSummary.length, 2)
  assert.equal(d.overview, '第一段\n第二段 & 更多')
  assert.equal(d.pic, '/api/mujian/tvbox/art?source=s1&url=https%3A%2F%2Fimg.example%2Fp.jpg')
  const b = normalizeBrief(site, { vod_id: 9, vod_name: '片', vod_score: '0.0', vod_pic: 'https://img.example/q.jpg' })
  assert.equal(b.score, 0)
  assert.equal(b.vodId, '9')
  const bad = normalizeDetail(site, { vod_id: 8, vod_name: '只有播放页', vod_play_from: 'iframe', vod_play_url: '第1集$https://x.example/play/1.html' })
  assert.equal(bad.ok, false)
  assert.equal(bad.playable, false)
  assert.equal(bad.episodes.length, 0)
})

test('tvbox：TvboxService 拉配置、缓存、按 CMS 接口取分类/片单/详情', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mujian-tvbox-'))
  let hits = 0
  const realFetch = globalThis.fetch
  const json = (obj) => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } })
  const cfgText = `// c
  {"sites":[{"key":"demo","name":"演示站","type":1,"api":"https://cms.example/api.php/provide/vod/?ac=list"},
            {"key":"spider","name":"爬虫站","type":3,"api":"csp_X","jar":"./libs/X.jar"}]}`
  globalThis.fetch = async (url) => {
    hits++
    const u = String(url)
    if (u === 'https://cfg.example/m.json') return new Response(cfgText, { status: 200 })
    if (u.startsWith('https://cms.example/')) {
      const q = new URL(u).searchParams
      if (q.get('ac') === 'list') return json({ class: [{ type_id: 1, type_name: '电影', type_pid: 0 }, { type_id: 2, type_name: '连续剧', type_pid: 0 }], list: [], pagecount: 1, total: 0 })
      if (q.get('ids') === '7') return json({ list: [{ vod_id: 7, vod_name: '演示片', vod_play_from: 'hh', vod_play_url: '第1集$https://v.example/1.m3u8' }] })
      return json({ list: [{ vod_id: 7, vod_name: '演示片', vod_remark: '', vod_pic: '', vod_year: '2024', type_name: '电影', vod_score: '7.5' }], pagecount: 3, total: 42 })
    }
    throw new Error('unexpected ' + u)
  }
  try {
    const svc = new TvboxService({ dataDir: dir })
    const src = { id: 's1', url: 'https://cfg.example/m.json', kind: 'tvbox' }
    const cfg = await svc.loadConfig(src, { force: true })
    assert.equal(cfg.counts.sites, 2)
    assert.equal(cfg.counts.cms, 1)
    const again = await svc.loadConfig(src)
    assert.equal(again.stale, false)
    assert.equal(hits, 1) // 缓存命中，不重复拉配置
    // 内存未命中时读磁盘缓存
    const svc2 = new TvboxService({ dataDir: dir })
    const fromDisk = await svc2.loadConfig(src)
    assert.equal(fromDisk.counts.cms, 1)
    assert.equal(hits, 1)

    const cat = await svc.catalog(src, 'demo')
    assert.deepEqual(cat.classes.map((c) => c.name), ['电影', '连续剧'])
    const list = await svc.list(src, 'demo', { typeId: '1', page: 2 })
    assert.equal(list.items.length, 1)
    assert.equal(list.page, 2)
    assert.equal(list.pageCount, 3)
    assert.equal(list.total, 42)
    assert.equal(list.items[0].name, '演示片')
    const det = await svc.detail(src, 'demo', '7')
    assert.equal(det.detail.ok, true)
    assert.equal(det.detail.episodes[0].url, 'https://v.example/1.m3u8')
    await assert.rejects(() => svc.resolveSite(src, 'spider'), /Java 爬虫/)
    await assert.rejects(() => svc.resolveSite(src, 'nope'), /不存在/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('tvbox：配置拉取失败时回退旧缓存并给出 stale 警告', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mujian-tvbox-'))
  const realFetch = globalThis.fetch
  const src = { id: 's2', url: 'https://cfg.example/m.json', kind: 'tvbox' }
  globalThis.fetch = async () => new Response('{"sites":[{"key":"a","name":"A","type":1,"api":"https://a/api.php/provide/vod/"}]}', { status: 200 })
  const svc = new TvboxService({ dataDir: dir })
  await svc.loadConfig(src, { force: true })
  globalThis.fetch = async () => { throw new Error('boom') }
  try {
    const stale = await svc.loadConfig(src, { force: true })
    assert.equal(stale.stale, true)
    assert.match(stale.warning, /使用上次缓存/)
    assert.equal(stale.counts.sites, 1)
    await assert.rejects(() => svc.loadConfig({ id: 's3', url: 'https://cfg.example/none.json' }), /boom/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('tvbox：probeSites 真实检测连通性，失败站点不计入可播放且带错误原因', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mujian-tvbox-'))
  const realFetch = globalThis.fetch
  const src = { id: 's4', url: 'https://cfg.example/m.json', kind: 'tvbox' }
  const cfgText = JSON.stringify({ sites: [
    { key: 'good', name: '能连的站', type: 1, api: 'https://a.example/api.php/provide/vod/' },
    { key: 'bad', name: '连不上的站', type: 1, api: 'https://b.example/api.php/provide/vod/' },
    { key: 'spider', name: '爬虫站', type: 3, api: 'csp_X', jar: './libs/X.jar' },
  ] })
  let aHits = 0
  globalThis.fetch = async (url) => {
    const u = String(url)
    if (u === 'https://cfg.example/m.json') return new Response(cfgText, { status: 200 })
    if (u.startsWith('https://a.example/')) { aHits++; return new Response(JSON.stringify({ class: [], list: [], pagecount: 1, total: 0 }), { status: 200 }) }
    if (u.startsWith('https://b.example/')) throw new Error('fetch failed')
    throw new Error('unexpected ' + u)
  }
  try {
    const svc = new TvboxService({ dataDir: dir })
    await svc.loadConfig(src, { force: true })
    const r = await svc.probeSites(src, { force: true })
    assert.equal(r.statuses.good.ok, true)
    assert.equal(r.statuses.bad.ok, false)
    assert.match(r.statuses.bad.error, /资源站连接失败：fetch failed/)
    assert.equal(r.statuses.spider, undefined)
    const pub = svc.publicConfig(await svc.loadConfig(src), src)
    assert.equal(pub.sites.find((s) => s.key === 'good').probe.ok, true)
    assert.equal(pub.sites.find((s) => s.key === 'bad').probe.ok, false)
    assert.equal(pub.sites.find((s) => s.key === 'spider').probe, undefined)
    // 10 分钟缓存：再次探测不重新发请求
    const hitsBefore = aHits
    await svc.probeSites(src)
    assert.equal(aHits, hitsBefore)
    // 运行时请求失败也会即时把站点标成失败
    await assert.rejects(() => svc.list(src, 'bad'), /资源站连接失败/)
    assert.equal(svc.publicConfig(await svc.loadConfig(src), src).sites.find((s) => s.key === 'bad').probe.ok, false)
    // 运行时请求成功也会即时标成在线
    const list = await svc.catalog(src, 'good')
    assert.deepEqual(list.classes, [])
    assert.equal(svc.publicConfig(await svc.loadConfig(src), src).sites.find((s) => s.key === 'good').probe.ok, true)
  } finally {
    globalThis.fetch = realFetch
  }
})
