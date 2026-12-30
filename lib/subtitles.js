/**
 * 幕间 MUJIAN · 字幕转换为 WebVTT
 * - .srt / .vtt 用纯 JS 解码转换（自动识别 UTF-8 / UTF-16 / GB18030），不依赖 ffmpeg
 * - .ass / .ssa / .sub / .smi 与内嵌字幕流交给本地 ffmpeg 转成 WebVTT
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

export function decodeSubtitleBuffer(buf) {
  if (!buf || buf.length === 0) return ''
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2))
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder('utf-16be').decode(buf.subarray(2))
  const body = (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) ? buf.subarray(3) : buf
  try { return new TextDecoder('utf-8', { fatal: true }).decode(body) } catch { /* 不是 UTF-8，继续试中文编码 */ }
  try { return new TextDecoder('gb18030').decode(body) } catch { /* 环境不支持 GB18030 */ }
  return buf.toString('latin1')
}

export function isVttText(text) {
  return /^WEBVTT/.test(String(text || '').replace(/^\uFEFF/, '').trimStart())
}

export function srtToVtt(text) {
  let s = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  s = s.replace(/^(\d{1,2}:\d{2}:\d{2}),(\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}),(\d{3})(.*)$/gm, '$1.$2 --> $3.$4$5')
  return 'WEBVTT\n\n' + s.trim() + '\n'
}

/** 纯 JS 转 VTT（仅 .srt / .vtt）；其他格式返回 null 由 ffmpeg 处理 */
export function convertPlainSubtitle(absPath) {
  const ext = path.extname(absPath).toLowerCase()
  if (ext !== '.srt' && ext !== '.vtt') return null
  const text = decodeSubtitleBuffer(fs.readFileSync(absPath))
  if (isVttText(text)) return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  return srtToVtt(text)
}

/** 调 ffmpeg 把字幕文件或内嵌字幕流转成 WebVTT 文本 */
export function ffmpegToVtt(ffmpegPath, { inputPath, streamIndex = null, timeoutMs = 45000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) { reject(new Error('ffmpeg 未安装')); return }
    const args = ['-hide_banner', '-loglevel', 'error', '-i', inputPath]
    if (streamIndex !== null && streamIndex !== undefined) args.push('-map', `0:${streamIndex}`)
    args.push('-vn', '-an', '-f', 'webvtt', 'pipe:1')
    let child
    try { child = spawn(ffmpegPath, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }) } catch (err) { reject(err); return }
    const chunks = []
    let total = 0
    let errText = ''
    let done = false
    const finish = (err, buf) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (err) reject(err); else resolve(buf)
    }
    const timer = setTimeout(() => { try { child.kill('SIGKILL') } catch { /* ignore */ } finish(new Error('字幕转换超时')) }, timeoutMs)
    child.stdout.on('data', (d) => {
      total += d.length
      if (total > 24 * 1024 * 1024) { try { child.kill('SIGKILL') } catch { /* ignore */ } finish(new Error('字幕文件过大')); return }
      chunks.push(d)
    })
    child.stderr.on('data', (d) => { if (errText.length < 4000) errText += d.toString('utf8') })
    child.on('error', (err) => finish(new Error('ffmpeg 启动失败：' + String(err?.message || err))))
    child.on('close', (code) => {
      const buf = Buffer.concat(chunks)
      if (code === 0 && buf.length > 0) finish(null, buf)
      else finish(new Error('字幕转换失败：' + (errText.trim().split('\n').pop() || ('ffmpeg 退出码 ' + code))))
    })
  })
}

/** 统一的 VTT 获取入口：返回 UTF-8 文本 */
export async function getSubtitleVtt({ ffmpegPath, absPath, streamIndex = null } = {}) {
  if (streamIndex === null || streamIndex === undefined) {
    const plain = convertPlainSubtitle(absPath)
    if (plain !== null) return plain
  }
  const buf = await ffmpegToVtt(ffmpegPath, { inputPath: absPath, streamIndex })
  let text = decodeSubtitleBuffer(buf)
  if (!isVttText(text)) text = srtToVtt(text)
  return text.replace(/^\uFEFF/, '')
}
