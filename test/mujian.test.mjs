import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createStore, normalizeConfig, mergeManual, cleanManualPatch, defaultConfig } from '../lib/store.js'
import { parseNfo, parseWorkName, parseEpisodeName, parseProbe, canPlayRaw, canRemux } from '../lib/metadata.js'
import { Library } from '../lib/library.js'
import { remuxArgs, transcodeArgs, assetForPlatform } from '../lib/ffmpeg.js'
import { parseMultistatus, WebDavClient } from '../lib/webdav.js'

function tmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}
const fakeProbe = async () => ({ duration: 120, width: 1920, height: 1080, vcodec: 'h264', acodec: 'aac', container: 'matroska,webm', tags: {} })
function mkStore() {
  const dir = tmp('mujian-store-')
  return createStore(dir)
}
function touch(file, text = 'x') {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

test('store：默认 5 个内置分类，配置与记录分文件保存', () => {
  const store = mkStore()
  assert.deepEqual(store.config.categories.map((c) => c.name), ['电视剧', '动漫', '电影', '纪录片', '综艺'])
  assert.equal(store.config.initialized, false)
  assert.equal(store.config.libraryPath, '')
  store.config.settings.autoNext = false
  store.saveConfig()
  const again = createStore(store.dir)
  assert.equal(again.config.settings.autoNext, false)
  assert.deepEqual(again.records.works, {})
})

test('store：normalizeConfig 清洗脏数据，保留网络源状态', () => {
  const cfg = normalizeConfig({ categories: ['电影', '电影', '', { name: '动漫' }], sources: [{ url: 'http://a/b', kind: 'webdav', username: 'u', password: 'p', lastStatus: 'ok', lastMessage: '好' }, { url: '' }] })
  assert.deepEqual(cfg.categories.map((c) => c.name), ['电影', '动漫'])
  assert.equal(cfg.sources.length, 1)
  assert.equal(cfg.sources[0].password, 'p')
  assert.equal(cfg.sources[0].lastStatus, 'ok')
  assert.equal(cfg.sources[0].lastMessage, '好')
  const base = defaultConfig()
  assert.equal(base.settings.useNfo, true)
})

test('store：手动字段白名单与合并（空值删除而不是固化）', () => {
  assert.deepEqual(cleanManualPatch({ title: ' 新标题 ', year: '2024', rating: '99', genres: '科幻 / 悬疑', hack: 1 }), { title: ' 新标题 ', year: 2024, rating: 10, genres: ['科幻', '悬疑'] })
  let m = mergeManual({}, { title: 'A', year: '2020', rating: 8.5, overview: '简介' })
  assert.deepEqual(m, { title: 'A', year: 2020, rating: 8.5, overview: '简介' })
  m = mergeManual(m, { title: 'B', overview: '' })
  assert.equal(m.title, 'B')
  assert.equal('overview' in m, false)
  assert.equal(m.year, 2020)
})

test('metadata：NFO 解析（标题/年份/评分/类型/简介/季集）', () => {
  const nfo = `<?xml version="1.0"?><movie><title>雾起长街 &amp; 旧案</title><year>2024</year><rating>8.6</rating><plot><![CDATA[一座临江小城。]]></plot><genre>悬疑</genre><genre>犯罪 / 剧情</genre><country>中国大陆</country><season>1</season><episode>2</episode></movie>`
  const m = parseNfo(nfo)
  assert.equal(m.title, '雾起长街 & 旧案')
  assert.equal(m.year, 2024)
  assert.equal(m.rating, 8.6)
  assert.equal(m.overview, '一座临江小城。')
  assert.deepEqual(m.genres, ['悬疑', '犯罪', '剧情'])
  assert.equal(m.region, '中国大陆')
  assert.equal(m.season, 1)
  assert.equal(m.episode, 2)
  assert.deepEqual(parseNfo(''), {})
})

test('metadata：文件名推断标题、年份与季集', () => {
  const w = parseWorkName('雾起长街 (2024)')
  assert.equal(w.title, '雾起长街')
  assert.equal(w.year, 2024)
  const w2 = parseWorkName('星际穿越.2014.1080p.BluRay.x264.mkv')
  assert.equal(w2.title, '星际穿越')
  assert.equal(w2.year, 2014)
  const e = parseEpisodeName('Show.S01E02.1080p.mkv')
  assert.equal(e.season, 1)
  assert.equal(e.episode, 2)
  const e2 = parseEpisodeName('雾起长街 第03集.mp4')
  assert.equal(e2.episode, 3)
  const e3 = parseEpisodeName('04.mp4')
  assert.equal(e3.episode, 4)
})

test('metadata：ffprobe 结果归一化与直出/重封装判断', () => {
  const p = parseProbe({
    streams: [{ codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080 }, { codec_type: 'audio', codec_name: 'aac' }],
    format: { duration: '125.4', size: '1000', format_name: 'mov,mp4', tags: { Title: '示例', date: '2023-01-01' } },
  })
  assert.equal(p.duration, 125)
  assert.equal(p.vcodec, 'h264')
  assert.equal(p.acodec, 'aac')
  assert.equal(p.tags.title, '示例')
  assert.equal(canPlayRaw('.mp4', p), true)
  assert.equal(canPlayRaw('.mkv', p), false)
  assert.equal(canPlayRaw('.mov', p), true)
  assert.equal(canRemux(p), true)
  assert.equal(canRemux({ vcodec: 'hevc', acodec: 'aac' }), false)
})

test('library：设置视频库路径时只创建 5 个空分类文件夹', () => {
  const store = mkStore()
  const lib = new Library(store, { probe: fakeProbe })
  const root = path.join(tmp('mujian-lib-'), '视频库')
  lib.setLibraryPath(root)
  const dirs = fs.readdirSync(root).sort()
  assert.deepEqual(dirs, ['动漫', '电影', '纪录片', '综艺', '电视剧'].sort())
  for (const d of dirs) assert.equal(fs.readdirSync(path.join(root, d)).length, 0)
  assert.equal(store.config.initialized, true)
})

test('library：分类可新增/改名/删除；有内容时禁止删除', async () => {
  const store = mkStore()
  const lib = new Library(store, { probe: fakeProbe })
  const root = path.join(tmp('mujian-cat-'), 'lib')
  lib.setLibraryPath(root)
  lib.addCategory('科幻')
  assert.ok(fs.existsSync(path.join(root, '科幻')))
  assert.throws(() => lib.addCategory('科幻'), /同名分类已存在/)
  assert.throws(() => lib.addCategory('  '), /不能为空/)
  lib.renameCategory('电视剧', '剧集')
  assert.equal(fs.existsSync(path.join(root, '电视剧')), false)
  assert.ok(fs.existsSync(path.join(root, '剧集')))
  lib.deleteCategory('综艺')
  assert.equal(fs.existsSync(path.join(root, '综艺')), false)
  // 放个文件进去再删
  touch(path.join(root, '电影', 'x.mp4'))
  assert.throws(() => lib.deleteCategory('电影'), /还有内容/)
  assert.ok(fs.existsSync(path.join(root, '电影')))
  const snap = await lib.scan()
  assert.equal(snap.categories.some((c) => c.name === '电影'), true)
  assert.equal(lib.lastScan.stats.categories, 5)
})

test('library：单片导入（一个视频默认一个文件夹）并可撤销', async () => {
  const store = mkStore()
  const lib = new Library(store, { probe: fakeProbe })
  const root = path.join(tmp('mujian-imp-'), 'lib')
  lib.setLibraryPath(root)
  const outside = tmp('mujian-src-')
  const src = path.join(outside, '秋日回声.mp4')
  touch(src, 'video')
  touch(path.join(outside, '秋日回声.nfo'), '<movie><title>秋日回声 NFO</title><year>2024</year></movie>')
  const r = await lib.importVideos({ sourcePath: src, category: '电影', mode: 'single' })
  assert.equal(r.workId, '电影/秋日回声')
  assert.ok(fs.existsSync(path.join(root, '电影', '秋日回声', '秋日回声.mp4')))
  assert.ok(fs.existsSync(path.join(root, '电影', '秋日回声', '秋日回声.nfo')))
  assert.equal(fs.existsSync(src), false)
  const snap = await lib.scan()
  assert.equal(snap.stats.works, 1)
  assert.equal(snap.works[0].title, '秋日回声 NFO')
  // 撤销
  lib.undoImport(r.undoToken)
  assert.ok(fs.existsSync(src))
  assert.equal(fs.existsSync(path.join(root, '电影', '秋日回声', '秋日回声.mp4')), false)
})

test('library：系列导入同一文件夹、自然排序、逐集元数据与作品元数据修改不碰文件', async () => {
  const store = mkStore()
  const lib = new Library(store, { probe: fakeProbe })
  const root = path.join(tmp('mujian-ser-'), 'lib')
  lib.setLibraryPath(root)
  const outside = tmp('mujian-src2-')
  const srcDir = path.join(outside, '雾起长街')
  touch(path.join(srcDir, '雾起长街.S01E02.mp4'))
  touch(path.join(srcDir, '雾起长街.S01E10.mp4'))
  touch(path.join(srcDir, '雾起长街.S01E01.mp4'))
  touch(path.join(srcDir, 'poster.jpg'), 'img')
  const r = await lib.importVideos({ sourcePath: srcDir, category: '电视剧', mode: 'series', newFolderName: '雾起长街' })
  assert.equal(r.workId, '电视剧/雾起长街')
  assert.equal(fs.readdirSync(path.join(root, '电视剧', '雾起长街')).filter((f) => f.endsWith('.mp4')).length, 3)
  let snap = await lib.scan()
  let work = snap.works.find((w) => w.id === '电视剧/雾起长街')
  assert.equal(work.series, true)
  assert.deepEqual(work.episodes.map((e) => e.episode), [1, 2, 10])
  assert.ok(work.cover.includes('poster.jpg'))
  // 手动改作品标题
  lib.saveWorkRecord(work.id, { title: '雾起长街（手动）', year: '2024', genres: '悬疑 / 犯罪' })
  // 手动改第二集标题
  const ep2 = work.episodes[1].relPath
  lib.saveEpisodeRecord(ep2, { title: '旧照片', overview: '这一集的简介' })
  snap = await lib.scan()
  work = snap.works.find((w) => w.id === '电视剧/雾起长街')
  assert.equal(work.title, '雾起长街（手动）')
  assert.equal(work.year, 2024)
  assert.deepEqual(work.genres, ['悬疑', '犯罪'])
  assert.equal(work.episodes[1].title, '旧照片')
  assert.equal(work.episodes[1].hasManual, true)
  assert.equal(work.episodes[0].title, '') // 未改的集仍用自动识别（与作品同名时不重复）
  // 文件本身未被修改
  assert.equal(fs.readFileSync(path.join(root, '电视剧', '雾起长街', '雾起长街.S01E02.mp4'), 'utf8'), 'x')
  // 恢复自动识别
  lib.resetEpisodeRecord(ep2)
  snap = await lib.scan()
  work = snap.works.find((w) => w.id === '电视剧/雾起长街')
  assert.equal(work.episodes[1].hasManual, false)
  // 追加并入已有系列
  const more = path.join(outside, 'more')
  touch(path.join(more, '雾起长街.S01E03.mp4'))
  await lib.importVideos({ sourcePath: more, category: '电视剧', mode: 'series', targetWorkId: '电视剧/雾起长街' })
  snap = await lib.scan()
  assert.equal(snap.works.find((w) => w.id === '电视剧/雾起长街').episodes.length, 4)
})

test('library：作品移动到其他分类时进度与记录跟着迁移', async () => {
  const store = mkStore()
  const lib = new Library(store, { probe: fakeProbe })
  const root = path.join(tmp('mujian-mv-'), 'lib')
  lib.setLibraryPath(root)
  const other = path.join(root, '电影', '远山')
  touch(path.join(other, '远山.mp4'))
  let snap = await lib.scan()
  assert.equal(snap.works.length, 1)
  lib.saveProgress('电影/远山/远山.mp4', 60, 600)
  lib.saveWorkRecord('电影/远山', { title: '远山（改）' })
  await assert.rejects(() => lib.moveWork('电影/远山', '不存在'), /目标分类不存在/)
  const r = await lib.moveWork('电影/远山', '纪录片')
  assert.equal(r.workId, '纪录片/远山')
  assert.ok(fs.existsSync(path.join(root, '纪录片', '远山', '远山.mp4')))
  assert.equal(fs.existsSync(path.join(root, '电影', '远山')), false)
  assert.ok(lib.rec.works['纪录片/远山'])
  assert.ok(lib.rec.progress['纪录片/远山/远山.mp4'])
  assert.equal(lib.rec.progress['纪录片/远山/远山.mp4'].position, 60)
  snap = await lib.scan()
  assert.equal(snap.works[0].title, '远山（改）')
})

test('library：路径越界被拒绝；browse 列出目录', () => {
  const store = mkStore()
  const lib = new Library(store, { probe: fakeProbe })
  const root = path.join(tmp('mujian-safe-'), 'lib')
  lib.setLibraryPath(root)
  assert.throws(() => lib.resolveVideo('../outside.mp4'), /路径越界/)
  assert.equal(lib.resolveArt('..\\x.jpg'), null)
  assert.equal(lib.resolveArt('电影/不存在.jpg'), null)
  const b = lib.browse(tmp('mujian-browse-'))
  assert.ok(Array.isArray(b.dirs))
  assert.ok(b.parent)
})

test('webdav：PROPFIND 多状态 XML 解析', () => {
  const xml = `<?xml version="1.0"?><D:multistatus xmlns:D="DAV:">
<D:response><D:href>/video/</D:href><D:propstat><D:prop><D:displayname>video</D:displayname><D:resourcetype><D:collection/></D:resourcetype></D:propstat></D:response>
<D:response><D:href>/video/movies/</D:href><D:propstat><D:prop><D:displayname>电影</D:displayname><D:resourcetype><D:collection/></D:resourcetype></D:prop></D:propstat></D:response>
<D:response><D:href>/video/demo%20clip.mp4</D:href><D:propstat><D:prop><D:resourcetype/><D:getcontentlength>12345</D:getcontentlength></D:prop></D:propstat></D:response>
<D:response><D:href>/video/readme.txt</D:href><D:propstat><D:prop><D:resourcetype/><D:getcontentlength>10</D:getcontentlength></D:prop></D:propstat></D:response>
</D:multistatus>`
  const items = parseMultistatus(xml, 'http://nas.local:5005/video', '/')
  assert.equal(items.find((i) => i.name === '电影').isDir, true)
  const v = items.find((i) => i.name === 'demo clip.mp4')
  assert.equal(v.kind, 'video')
  assert.equal(v.size, 12345)
  assert.equal(v.path, '/demo clip.mp4')
  assert.equal(items.find((i) => i.name === 'readme.txt').kind, 'other')
  const c = new WebDavClient({ url: 'http://nas.local:5005/video/' })
  assert.equal(c.join('/movies/a b.mp4'), 'http://nas.local:5005/video/movies/a%20b.mp4')
})

test('ffmpeg：参数模板含分片 MP4 标记与转码兜底；平台资源选择', () => {
  const r = remuxArgs('C:\\a.mkv', 30)
  assert.ok(r.includes('-c') && r[r.indexOf('-c') + 1] === 'copy')
  assert.ok(r.includes('frag_keyframe+empty_moov+default_base_moof'))
  assert.ok(r.includes('pipe:1'))
  assert.deepEqual(r.slice(0, 6), ['-hide_banner', '-loglevel', 'error', '-ss', '30', '-i'])
  const t = transcodeArgs('C:\\a.rmvb', 0)
  assert.ok(t.includes('libx264'))
  assert.ok(t.includes('aac'))
  assert.equal(t.includes('-ss'), false)
  assert.equal(assetForPlatform('win32', 'x64').asset, 'ffmpeg-master-latest-win64-gpl.zip')
  assert.equal(assetForPlatform('linux', 'x64').kind, 'tar.xz')
  assert.equal(assetForPlatform('darwin', 'arm64'), null)
})
