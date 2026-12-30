import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { isSubtitle, isSubtitleFor } from '../lib/util.js'
import { parseProbe } from '../lib/metadata.js'
import { srtToVtt, decodeSubtitleBuffer, isVttText, convertPlainSubtitle } from '../lib/subtitles.js'
import { createStore, defaultConfig } from '../lib/store.js'
import { Library } from '../lib/library.js'

function tmp(prefix) { return fs.mkdtempSync(path.join(os.tmpdir(), prefix)) }
function touch(file, text = 'x') { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text) }

test('字幕：扩展名与同名匹配规则', () => {
  assert.equal(isSubtitle('a.srt'), true)
  assert.equal(isSubtitle('a.ass'), true)
  assert.equal(isSubtitle('a.vtt'), true)
  assert.equal(isSubtitle('a.mp4'), false)
  assert.equal(isSubtitleFor('双城记.zh.srt', '双城记.mp4'), true)
  assert.equal(isSubtitleFor('双城记.S01E01.chs.srt', '双城记.S01E01.mkv'), true)
  assert.equal(isSubtitleFor('别的片.srt', '双城记.mp4'), false)
  assert.equal(isSubtitleFor('双城记2.srt', '双城记.mp4'), false)
})

test('字幕：普通 SRT 转 VTT，UTF-16 自动识别', () => {
  const srt = '1\r\n00:00:01,000 --> 00:00:03,500\r\n你好\r\n\r\n2\r\n00:01:00,250 --> 00:01:02,000\r\n世界\r\n'
  const vtt = srtToVtt(srt)
  assert.ok(vtt.startsWith('WEBVTT'))
  assert.ok(vtt.includes('00:00:01.000 --> 00:00:03.500'))
  assert.ok(vtt.includes('00:01:00.250 --> 00:01:02.000'))
  assert.equal(isVttText(vtt), true)
  const text = '1\n00:00:01,000 --> 00:00:02,000\n你好\n'
  const buf = Buffer.alloc(2 + text.length * 2)
  buf.writeUInt16LE(0xfeff, 0)
  buf.write(text, 2, 'utf16le')
  assert.ok(decodeSubtitleBuffer(buf).includes('你好'))
})

test('字幕：convertPlainSubtitle 直接处理 srt/vtt，其他格式交给 ffmpeg', async () => {
  const dir = tmp('mujian-sub-')
  const srt = path.join(dir, 'a.srt')
  touch(srt, '1\n00:00:00,500 --> 00:00:01,500\nhi\n')
  const vtt = await convertPlainSubtitle(srt)
  assert.ok(vtt.startsWith('WEBVTT'))
  const ass = path.join(dir, 'a.ass')
  touch(ass, '[Script Info]')
  assert.equal(await convertPlainSubtitle(ass), null)
})

test('字幕：ffprobe 内嵌字幕流只保留文字字幕，并带出语言/标题', () => {
  const p = parseProbe({
    format: { duration: '120', format_name: 'matroska,webm' },
    streams: [
      { index: 0, codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080 },
      { index: 1, codec_type: 'audio', codec_name: 'aac' },
      { index: 2, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'chi', title: '简体中文' }, disposition: { default: 1 } },
      { index: 3, codec_type: 'subtitle', codec_name: 'hdmv_pgs_subtitle', tags: { language: 'eng' } },
    ],
  })
  assert.equal(p.subtitles.length, 2)
  assert.equal(p.subtitles[0].index, 2)
  assert.equal(p.subtitles[0].text, true)
  assert.equal(p.subtitles[0].language, 'chi')
  assert.equal(p.subtitles[0].title, '简体中文')
  assert.equal(p.subtitles[1].text, false)
})

test('字幕：扫描时识别外挂与内嵌字幕；单视频目录兜底；路径受保护', async () => {
  const store = createStore(tmp('mujian-substore-'))
  const probe = async () => ({
    duration: 120, width: 1920, height: 1080, vcodec: 'h264', acodec: 'aac', container: 'matroska', tags: {},
    subtitles: [
      { index: 2, codec: 'subrip', title: '简体中文', language: 'chi', default: true, forced: false, text: true },
      { index: 3, codec: 'hdmv_pgs_subtitle', title: '图形字幕', language: 'eng', default: false, forced: false, text: false },
    ],
  })
  const lib = new Library(store, { probe })
  const root = path.join(tmp('mujian-sublib-'), 'lib')
  lib.setLibraryPath(root)
  const dir = path.join(root, '电影', '双城记')
  touch(path.join(dir, '双城记.mp4'))
  touch(path.join(dir, '双城记.chs.srt'), '1\n00:00:01,000 --> 00:00:02,000\n你好\n')
  touch(path.join(dir, '双城记.en.ass'), '[Script Info]')
  touch(path.join(dir, 'other.srt'), 'x')
  let snap = await lib.scan()
  const ep = snap.works.find((w) => w.id === '电影/双城记').episodes[0]
  const ext = ep.subtitles.filter((t) => t.kind === 'external')
  const emb = ep.subtitles.filter((t) => t.kind === 'embedded')
  assert.deepEqual(ext.map((t) => t.name).sort(), ['双城记.chs.srt', '双城记.en.ass'])
  assert.equal(emb.length, 1)
  assert.equal(emb[0].index, 2)
  assert.equal(emb[0].label, '简体中文')
  assert.ok(ext.some((t) => t.label === '简体中文' && t.language === 'zh'))
  // 路径保护
  const abs = lib.resolveSubtitle('电影/双城记/双城记.mp4', '双城记.chs.srt')
  assert.ok(fs.existsSync(abs))
  assert.throws(() => lib.resolveSubtitle('电影/双城记/双城记.mp4', '..\\..\\config.json'), /不合法/)
  // 同目录下的合法字幕文件可以按名读取（与视频的匹配由 subtitleTracks 决定）
  assert.ok(fs.existsSync(lib.resolveSubtitle('电影/双城记/双城记.mp4', 'other.srt')))
  assert.throws(() => lib.resolveSubtitle('电影/双城记/双城记.mp4', 'missing.srt'), /不存在/)
})

test('字幕：单片导入时同名字幕跟着移动；设置默认值齐备', async () => {
  const store = createStore(tmp('mujian-subimp-'))
  const lib = new Library(store, { probe: async () => ({ duration: 60, tags: {}, subtitles: [] }) })
  const root = path.join(tmp('mujian-subimp-lib-'), 'lib')
  lib.setLibraryPath(root)
  const outside = tmp('mujian-subimp-src-')
  const src = path.join(outside, '秋日回声.mp4')
  touch(src, 'video')
  touch(path.join(outside, '秋日回声.zh.srt'), '1\n00:00:01,000 --> 00:00:02,000\n字幕\n')
  touch(path.join(outside, '无关.srt'), 'x')
  const r = await lib.importVideos({ sourcePath: src, category: '电影', mode: 'single' })
  const dest = path.join(root, '电影', '秋日回声')
  assert.ok(fs.existsSync(path.join(dest, '秋日回声.mp4')))
  assert.ok(fs.existsSync(path.join(dest, '秋日回声.zh.srt')))
  assert.ok(fs.existsSync(path.join(outside, '无关.srt')))
  assert.equal(r.workId, '电影/秋日回声')
  const s = defaultConfig().settings
  assert.equal(s.subtitleAuto, true)
  assert.equal(s.subtitleSize, 'm')
  assert.equal(s.subtitleColor, 'white')
  assert.equal(s.subtitleBg, 'dark')
})
