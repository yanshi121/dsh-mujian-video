/**
 * 幕间 MUJIAN · 插件本地 ffmpeg 管理
 * - 不写入系统环境变量，不改 PATH；只使用插件数据目录里的可执行文件
 * - 安装/更新：从 BtbN/FFmpeg-Builds 下载最新静态包（win64 zip / linux64 tar.xz），解出 ffmpeg + ffprobe
 * - 首次启用自动后台下载（可关），设置页随时可手动重装/更新
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn, execFile } from 'node:child_process'
import http from 'node:http'
import https from 'node:https'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { mkdirp, statSafe, readJsonSafe, writeJsonAtomic } from './util.js'
import { parseProbe } from './metadata.js'

const RELEASE_BASE = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/'

export function assetForPlatform(platform = process.platform, arch = process.arch) {
  if (platform === 'win32' && (arch === 'x64' || arch === 'arm64')) return { asset: 'ffmpeg-master-latest-win64-gpl.zip', kind: 'zip' }
  if (platform === 'linux' && arch === 'x64') return { asset: 'ffmpeg-master-latest-linux64-gpl.tar.xz', kind: 'tar.xz' }
  if (platform === 'linux' && arch === 'arm64') return { asset: 'ffmpeg-master-latest-linuxarm64-gpl.tar.xz', kind: 'tar.xz' }
  return null
}

export class FfmpegManager {
  constructor({ dataDir, config, log }) {
    this.dataDir = dataDir
    this.config = config
    this.log = log || (() => {})
    this.download = {
      active: false, phase: 'idle', received: 0, total: 0, percent: 0,
      error: '', startedAt: 0, finishedAt: 0,
    }
    this._job = null
  }

  get rootDir() { return path.join(this.dataDir, 'ffmpeg') }
  get binDir() { return path.join(this.rootDir, 'bin') }
  get exeSuffix() { return process.platform === 'win32' ? '.exe' : '' }
  get ffmpegPath() {
    const p = path.join(this.binDir, 'ffmpeg' + this.exeSuffix)
    return statSafe(p)?.isFile() ? p : ''
  }
  get ffprobePath() {
    const p = path.join(this.binDir, 'ffprobe' + this.exeSuffix)
    return statSafe(p)?.isFile() ? p : ''
  }
  get installed() { return Boolean(this.ffmpegPath) }

  status() {
    const meta = readJsonSafe(path.join(this.rootDir, 'version.json'), null)
    return {
      installed: this.installed,
      hasProbe: Boolean(this.ffprobePath),
      ffmpegPath: this.ffmpegPath,
      ffprobePath: this.ffprobePath,
      version: meta && typeof meta === 'object' ? meta : null,
      download: { ...this.download },
      supported: Boolean(assetForPlatform()),
    }
  }

  /** 首次启用时自动安装（不阻塞插件加载）；已有则跳过 */
  ensureInstalled() {
    if (this.installed) {
      // 清理上次异常中断/被杀进程占住而没删掉的压缩包（尽力而为）
      for (const name of ['_download.zip', '_download.tar.xz']) {
        try { fs.rmSync(path.join(this.rootDir, name), { force: true }) } catch { /* 仍被占用就留给下次启动 */ }
      }
      return
    }
    if (this.download.active) return
    if (this.config?.settings?.autoDownloadFfmpeg === false) return
    this.startInstall().catch((err) => this.log('warn', 'ffmpeg 自动下载失败：' + (err?.message || err)))
  }

  /** 安装或更新到最新版。已有实例在跑时直接返回当前状态 */
  startInstall() {
    if (this.download.active) return this._job || Promise.resolve(this.status())
    if (!assetForPlatform()) {
      const err = new Error('当前平台没有可自动下载的 ffmpeg 静态包（支持 Windows x64 / Linux x64·arm64）')
      this.download = { ...this.download, active: false, phase: 'error', error: err.message }
      return Promise.reject(err)
    }
    this.download = { active: true, phase: 'download', received: 0, total: 0, percent: 0, error: '', startedAt: Date.now(), finishedAt: 0 }
    this._job = this.runInstall().then((r) => { this.finish(); return r }).catch((err) => {
      this.download = { ...this.download, active: false, phase: 'error', error: String(err?.message || err), finishedAt: Date.now() }
      this.log('error', 'ffmpeg 安装/更新失败：' + (err?.message || err))
      throw err
    })
    return this._job
  }

  finish() {
    this.download = { ...this.download, active: false, phase: 'done', percent: 100, finishedAt: Date.now() }
    this._job = null
  }

  async runInstall() {
    const { asset, kind } = assetForPlatform()
    const url = RELEASE_BASE + asset
    mkdirp(this.rootDir)
    const archive = path.join(this.rootDir, '_download.' + (kind === 'zip' ? 'zip' : 'tar.xz'))
    let lastTick = 0
    // 用 node:https 直接落盘（不经过全局 fetch，避免 Electron 主进程里 web 流挂起）
    const received = await downloadToFile(url, archive, (n, total) => {
      if (!total) this.download.total = 0
      const now = Date.now()
      if (now - lastTick > 250) {
        lastTick = now
        this.download.total = total
        this.download.received = n
        this.download.percent = total > 0 ? Math.min(99, Math.round((n / total) * 100)) : 0
      }
    })
    this.download.received = received
    this.download.percent = 99

    this.download.phase = 'extract'
    this.download.percent = 100
    const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mujian-ffmpeg-'))
    try {
      await runTar(['-xf', archive, '-C', extractDir])
      const found = findBinaries(extractDir)
      if (!found.ffmpeg) throw new Error('压缩包里没有找到 ffmpeg 可执行文件')
      mkdirp(this.binDir)
      const suffix = this.exeSuffix
      fs.copyFileSync(found.ffmpeg, path.join(this.binDir, 'ffmpeg' + suffix))
      if (found.ffprobe) fs.copyFileSync(found.ffprobe, path.join(this.binDir, 'ffprobe' + suffix))
      if (process.platform !== 'win32') {
        try { fs.chmodSync(path.join(this.binDir, 'ffmpeg' + suffix), 0o755) } catch { /* ignore */ }
        if (found.ffprobe) { try { fs.chmodSync(path.join(this.binDir, 'ffprobe' + suffix), 0o755) } catch { /* ignore */ } }
      }
      writeJsonAtomic(path.join(this.rootDir, 'version.json'), {
        source: url, asset, installedAt: Date.now(), bytes: archiveSize(archive), received,
      })
      this.download.phase = 'done'
      this.log('info', `ffmpeg 已就绪：${this.ffmpegPath}`)
      return this.status()
    } finally {
      try { fs.rmSync(archive, { force: true }) } catch { /* ignore */ }
      try { fs.rmSync(extractDir, { recursive: true, force: true }) } catch { /* ignore */ }
    }
  }

  /** ffprobe 读取一个文件；没有 ffprobe 时返回 null */
  probeFile(abs, timeoutMs = 20000) {
    const bin = this.ffprobePath
    if (!bin) return Promise.resolve(null)
    return new Promise((resolve) => {
      let done = false
      const finish = (val) => { if (!done) { done = true; resolve(val) } }
      let child
      try {
        child = spawn(bin, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', abs], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
      } catch {
        finish(null); return
      }
      let out = ''
      let err = ''
      const timer = setTimeout(() => { try { child.kill('SIGKILL') } catch { /* ignore */ } finish(null) }, timeoutMs)
      child.stdout.on('data', (d) => { if (out.length < 4_000_000) out += d.toString('utf8') })
      child.stderr.on('data', (d) => { if (err.length < 2000) err += d.toString('utf8') })
      child.on('error', () => { clearTimeout(timer); finish(null) })
      child.on('close', (code) => {
        clearTimeout(timer)
        if (code !== 0) { finish(null); return }
        try { finish(parseProbe(JSON.parse(out))) } catch { finish(null) }
      })
    })
  }
}

/** 跟随重定向下载到文件；onProgress(received, total) 用于进度显示 */
function downloadToFile(url, dest, onProgress, redirects = 6) {
  return new Promise((resolve, reject) => {
    let u
    try { u = new URL(url) } catch { reject(new Error('无效的下载地址：' + url)); return }
    const mod = u.protocol === 'http:' ? http : https
    const req = mod.get(u, {
      headers: { 'user-agent': 'mujian-video-plugin', accept: '*/*' },
      timeout: 60000,
    }, (res) => {
      const code = res.statusCode || 0
      if (code >= 300 && code < 400 && res.headers.location) {
        res.resume()
        if (redirects <= 0) { reject(new Error('下载失败：重定向次数过多')); return }
        const next = new URL(res.headers.location, url).toString()
        downloadToFile(next, dest, onProgress, redirects - 1).then(resolve, reject)
        return
      }
      if (code !== 200) {
        res.resume()
        reject(new Error(`下载失败：HTTP ${code}（${url}）`))
        return
      }
      const total = Number(res.headers['content-length']) || 0
      let received = 0
      // 注意：不能用 res.on('data') 统计进度——它会把响应流切到 flowing 模式，pipeline 就写不进文件
      const counter = new Transform({
        transform(chunk, _enc, cb) {
          received += chunk.length
          if (onProgress) onProgress(received, total)
          cb(null, chunk)
        },
      })
      let settled = false
      pipeline(res, counter, fs.createWriteStream(dest)).then(() => {
        if (settled) return
        settled = true
        if (total && received < total) reject(new Error(`下载不完整：${received}/${total} 字节`))
        else resolve(received)
      }, (err) => {
        if (settled) return
        settled = true
        try { fs.rmSync(dest, { force: true }) } catch { /* 忽略清理失败 */ }
        reject(err)
      })
    })
    req.on('timeout', () => req.destroy(new Error('下载超时：长时间没有收到数据')))
    req.on('error', (err) => reject(err))
  })
}

function archiveSize(file) {
  try { return fs.statSync(file).size } catch { return 0 }
}

function runTar(args) {
  return new Promise((resolve, reject) => {
    execFile('tar', args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, _stdout, stderr) => {
      if (err) reject(new Error('解压失败：' + (stderr || err.message)))
      else resolve()
    })
  })
}

function findBinaries(dir) {
  const out = { ffmpeg: '', ffprobe: '' }
  const stack = [dir]
  while (stack.length) {
    const cur = stack.pop()
    let entries = []
    try { entries = fs.readdirSync(cur, { withFileTypes: true }) } catch { continue }
    for (const ent of entries) {
      const abs = path.join(cur, ent.name)
      if (ent.isDirectory()) stack.push(abs)
      else if (ent.isFile()) {
        const lower = ent.name.toLowerCase()
        if (lower === 'ffmpeg.exe' || lower === 'ffmpeg') out.ffmpeg = out.ffmpeg || abs
        if (lower === 'ffprobe.exe' || lower === 'ffprobe') out.ffprobe = out.ffprobe || abs
      }
    }
  }
  return out
}

/** 重新封装成浏览器能吞下的 MP4（不重新编码） */
export function remuxArgs(abs, startSec = 0) {
  const args = ['-hide_banner', '-loglevel', 'error']
  if (startSec > 0) args.push('-ss', String(startSec))
  args.push('-i', abs, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy',
    '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', 'pipe:1')
  return args
}

/** 转码为 H.264/AAC 的分片 MP4（给浏览器不认识的编码兜底） */
export function transcodeArgs(abs, startSec = 0) {
  const args = ['-hide_banner', '-loglevel', 'error']
  if (startSec > 0) args.push('-ss', String(startSec))
  args.push('-i', abs, '-map', '0:v:0', '-map', '0:a:0?',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
    '-vf', "scale='min(1920,iw)':-2",
    '-c:a', 'aac', '-b:a', '160k', '-ac', '2',
    '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', 'pipe:1')
  return args
}
