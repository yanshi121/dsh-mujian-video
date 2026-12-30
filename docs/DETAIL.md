# 幕间 MUJIAN · 细节说明

> 适用版本：0.3.3（2026-12-30）。本版仅补充仓库元数据、位图图标与截图清单，界面与接口行为与 0.3.2 相同。

## 1. 界面

左侧固定导航项「幕间」，点开后主区显示面板，顶部四个页签：

| 页签 | 内容 |
|---|---|
| 首页 | 本周精选 hero、继续观看、按分类逛、片库九宫格、网络源快捷入口 |
| 片库 | 左侧分类列表 + 新增分类，右侧排序（最近添加 / 标题 / 评分）与作品网格 |
| 网络源 | 启用开关、添加/检测/编辑/删除源；WebDAV 可浏览目录并播放；TVBox 影视配置可浏览资源站、片单、搜索、详情与选集播放 |
| 设置 | 视频库路径、重新扫描、元数据开关、播放偏好、ffmpeg 状态与安装/更新、记录库信息 |

作品详情页：继续播放 / 从头播放、编辑信息、移动到分类、打开文件夹、剧集列表（自动连播开关、逐集编辑）。
播放页：视频画面、进度条、播放/暂停、下一集、时间、倍速、音量、全屏；右侧选集列表。
导入弹窗：从电脑导入 / 移动片库内视频；来源路径（也可浏览选择）、目标分类、单片成片 / 加入系列、移动后位置预览、确认导入与撤销。
编辑抽屉：标题、年份、评分、地区、类型（/ 分隔）、简介、封面（从视频截取 / 选择本地图片）；底部「恢复自动识别」与「保存到记录库」。

## 2. 视频库布局约定

```
视频库/
├─ 电视剧/                  ← 分类 = 一级文件夹
│   └─ 雾起长街/            ← 一个作品 = 一个文件夹
│       ├─ 雾起长街.S01E01.mp4
│       ├─ 雾起长街.S01E02.mp4
│       └─ poster.jpg       ← 可选封面（poster/folder/cover/fanart/backdrop 或 <文件夹名>.jpg）
├─ 电影/
│   └─ 秋日回声/
│       └─ 秋日回声.mp4
└─ 动漫/ ...                ← 空的也行
```

- 也可以直接把分类文件夹里的单个视频文件当单片作品。
- 分类文件夹下手工新建的子文件夹也会在扫描时被认作分类。
- 文件夹型作品内允许再分子文件夹（最多 4 层），视频按相对路径自然排序排列成剧集。
- 支持格式：mp4 / m4v / mkv / avi / mov / wmv / flv / webm / ts / m2ts / mts / mpg / mpeg / rmvb / rm / 3gp / ogv / vob / divx / f4v / asf / dat。

## 3. 元数据

**读取优先级**：作品级 `.nfo`（`<文件夹名>.nfo` / `tvshow.nfo` / `movie.nfo` / 唯一 nfo）> 视频内嵌标签（ffprobe tags）> 文件夹名推断。剧集级：同名 `.nfo` > 内嵌标签 > 文件名推断（S01E02 / 第N集 / EP / 纯数字）。

**手动修改**：只写入 `records.json` 的 `works` / `episodes`，字段白名单 `title / year / rating / region / genres / overview / cover`；空值会删除对应手动字段（回到自动识别值），不会把默认值固化进记录库。界面同时提供作品级编辑与逐集编辑，恢复自动识别就是删掉对应记录。任何修改都不触碰磁盘上的视频、`.nfo` 与图片文件。

**封面**：自动识别作品文件夹里的 poster/folder/cover/fanart/backdrop/`<文件夹名>`.jpg/png/webp 以及剧集同名图片；手动封面可以「从视频截取」（ffmpeg 取一帧转成 dataURL 存进记录库）或选择本地图片（同样存为 dataURL，限制大小）。

## 4. 导入 / 移动 / 分类

- `import` 动作参数：`sourcePath`、`category`、`mode: 'single' | 'series'`、`targetWorkId?`、`newFolderName?`。
  - `single`：来源若是文件 → 在分类下新建 `<作品名>` 文件夹并移入，同时搬同名 `.nfo`；来源若是文件夹 → 整个文件夹移入分类。
  - `series`：来源里的所有视频移入目标系列文件夹（`targetWorkId` 指定的已有系列，或分类下新建）；文件夹导入时顺带搬入根目录图片与 `.nfo`（同名冲突保留目标）。
  - 先在移动前做同名冲突预检，失败回滚已移动部分，成功后返回 `undoToken`（5 分钟内可撤销）。
  - 库内路径再导入会被拒绝。
- `moveWork`：把作品文件夹移到另一个分类，同步迁移 `works / episodes / probe / thumb / progress` 里所有键前缀；同名冲突报错。
- `addCategory / renameCategory / deleteCategory`：文件夹同步创建/改名/删除；文件夹内有内容时删除会报错并拒绝。内置 5 个分类也可以改名或删除（删除只是删这个分类文件夹，不删记录里的其他分类）。

## 5. 播放管线

`GET /api/mujian/stream?path=<分类/作品/文件>&mode=auto|raw|remux|transcode&start=<秒>`：

- `raw`：本地文件支持 Range（206/416），浏览器直接播。
- `remux`：`ffmpeg -ss <start> -i <文件> -map 0:v:0 -map 0:a:0? -c copy -movflags frag_keyframe+empty_moov+default_base_moof -f mp4 pipe:1`，仅当视频编码 h264/vp9/av1 且音频 aac/mp3/空时自动使用；无损，起播快。
- `transcode`：libx264 veryfast crf 21 yuv420p + aac 160k，缩放限制在 1920 宽以内；用于 hevc/rmvb/wmv 等浏览器不认的编码。
- `auto`：mp4/m4v 需探测到安全编码才直出；webm/ogv 需 vp8/vp9/av1；mov 需探测且安全；其余先 remux 判断再决定 remux/transcode。
- ffmpeg 未安装时返回 501 + `code: FFMPEG_MISSING`，前端提示到设置页安装；安装/更新中可看进度。

`/api/mujian/dav/stream?...` 对 WebDAV 源同理：直出时转发 Range 并带 Basic 认证；重封装/转码时通过 `-headers` 传真源地址与认证头。

## 6. 网络源

- `video`：直链视频地址；`hls`：m3u8 流（hls.js 不可用时依赖浏览器原生 HLS）；`webdav`：目录地址 + 用户名 + 密码（可选）。
- `tvbox`：TVBox 风格影视配置地址（JSON，支持 `//` 注释与尾逗号）。列表里显示配置是否可用、CMS 资源站数与资源站总数；点「浏览资源站」进入片单浏览，实际连通性在资源站列表里逐个检测。
- 测试连接会发一个很小的 Range 请求或一次 WebDAV PROPFIND，并把 `lastStatus / lastMessage / lastCheckedAt` 存进配置供列表显示。
- 地址留空不影响本地视频库。

### TVBox 影视配置

- 配置读取后解析 `sites`（资源站）、`parses`、`spider`；结果缓存在数据目录 6 小时，可强制刷新，失败时回退到旧缓存并提示。
- 只运行 `type 1` 的 CMS 采集站：`catalog`（分类）、`list`（分类 / 搜索 / 分页片单）、`detail`（简介、导演、主演、评分与剧集）。`type 3` 的 Java / JS 爬虫站标记为「需爬虫内核」，不执行任何第三方爬虫代码。
- 进入资源站列表时前端调用 `tvboxProbe` 逐个检测 CMS 站点（8 秒超时、6 并发、10 分钟缓存）：只有 `ac=list` 请求成功且返回合法分类/片单数据的站点计入「可播放」，失败或超时计入「连接失败」并保留错误原因（如 `资源站连接失败：fetch failed`）；「连接失败」分组可单独查看原因。浏览时若分类/片单请求失败，该站点会立即降为连接失败并不能继续进入片单。
- 界面颜色全部从 Harness 的 `--dsw-alias-bg-base` / `--dsw-alias-bg-layer-1` / `--dsw-alias-label-primary` / `--dsw-alias-label-secondary` 派生（带深色回退值），浅色与深色主题自动适配；视频画面上的遮罩、字幕与控件仍为深色。
- 详情会解析 `vod_play_url` 的多条线路并优先选 HLS / 可直连线路；HLS 地址经 `/api/mujian/tvbox/hls?source=&url=` 同源代理，并改写 m3u8 内的分片与子清单地址，支持相对路径。
- 前端优先用内置 `hls.js`（`lib/vendor/hls.light.min.js`）播放；HLS 失败且本机有 ffmpeg 时自动降级为同源重封装 / 转码。
- 远程播放条目以 `tvbox:<sourceId>:<siteKey>:<vodId>:<index>` 作为 `relPath`，继续观看、进度记录与播放器右侧选集对这些条目同样生效。

## 7. 数据文件

`config.json`

```jsonc
{
  "version": 1,
  "initialized": true,
  "libraryPath": "D:\\Videos\\幕间视频库",
  "settings": { "useNfo": true, "parseFilename": true, "autoNext": true, "autoDownloadFfmpeg": true, "defaultVolume": 1 },
  "categories": [{ "id": "cat-xxx", "name": "电影" }],
  "sources": [{ "id": "src-xxx", "name": "家里 NAS", "kind": "webdav", "url": "http://192.168.1.5:5005/video", "username": "u", "password": "p", "enabled": true, "lastStatus": "ok", "lastMessage": "...", "lastCheckedAt": 1700000000000 }]
}
```

`records.json`

```jsonc
{
  "version": 1,
  "works": { "电影/远山": { "title": "远山", "year": 2024, "rating": 8.1 } },
  "episodes": { "电视剧/雾起长街/雾起长街.S01E02.mp4": { "title": "旧照片" } },
  "progress": { "电影/远山/远山.mp4": { "position": 320.5, "duration": 5400, "updatedAt": 1700000000000 } },
  "probe": { "电影/远山/远山.mp4|2048|1700000000": { "duration": 5400, "width": 1920, "height": 1080, "vcodec": "h264", "acodec": "aac" } },
  "thumb": {}
}
```

## 8. 已知边界

- 浏览器原生只直接识别部分容器/编码，其余依赖 ffmpeg；首次使用前需等待 ffmpeg 下载完成。
- HLS 播放依赖页面里的 hls.js 加载（网络不可达时回退浏览器原生）。
- TVBox 配置里需要爬虫内核的资源站（Java / JS 爬虫，`type 3`）当前版本无法运行；各采集站可用性取决于其线上接口，检测时会真实请求一次，失效或超时的站点会在列表里显示为「连接失败」及原因，不会计入可播放。
- 打开文件夹、选择本地图片/文件夹用系统对话框（浏览器 file input 或服务端 `browse` 列目录）；跨盘移动失败只回滚已移动部分。
- 网络视频不缓存到本地磁盘，只记录进度条目。
