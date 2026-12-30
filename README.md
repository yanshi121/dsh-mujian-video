# 幕间 MUJIAN · DSH 视频播放插件

仓库：[yanshi121/dsh-mujian-video](https://github.com/yanshi121/dsh-mujian-video) · 当前版本：**0.3.3**

在 DeepSeek Harness 主区里镶着一个类 bilibili 的私人放映厅：左侧固定导航项「幕间」，主区里可以浏览本地视频库、看网络源、改元数据、接着上次继续看。

- **本地视频库**：设置一个文件夹作为视频库（可为空）；首次设置时只创建 5 个空的内置分类文件夹（电视剧 / 动漫 / 电影 / 纪录片 / 综艺），视频库初始不含任何视频。
- **分类**：分类就是视频库下的文件夹，可以新增、改名、删除（文件夹里有内容时拒绝删除，先移走作品）。
- **导入 / 移动**：把库外的视频「移动」进分类（不是复制），同一磁盘直接改名，跨盘先复制后校验大小再删源文件；默认一个视频一个文件夹，系列可多集放同一个文件夹顺序播放；导入后 5 分钟内可撤销。
- **元数据**：优先读同目录 `.nfo`（Kodi/Emby 风格）与内嵌标签，其次从文件名/文件夹名推断；改元数据只写进插件记录库，绝不覆盖视频内嵌元数据，也不改 `.nfo` 或图片；作品级与每一集都可以手动改、可以一键恢复自动识别。
- **网络源**：可填直链视频、HLS（m3u8）流地址、带账号的 WebDAV 目录，或 TVBox 风格的影视配置（多资源站合集，如 `https://raw.liucn.cc/box/m.json`）；地址为空时本地视频库照常工作；账号密码按约定明文存本机。影视配置里能直连的 CMS 采集站（`type 1`）会先逐个真实检测连通性，可播放的才能进入片单、搜索、选集播放，连不上或请求失败的站点会标「连接失败」并给出原因；需要 Java / JS 爬虫内核的站点（`type 3`）会标明暂不支持。首页和网络源管理页里直接点源卡片即可进入：TVBox 进资源站列表，WebDAV 进目录浏览，直链 / HLS 直接播放。
- **外观**：页面背景、卡片、输入框、弹窗、菜单与文字颜色由 Harness 的 `--dsw-alias-*` 主题变量派生，浅色 / 深色主题下自动跟随 Harness；播放器画面及其遮罩保持深色。
- **播放**：浏览器能直出的 mp4/webm 等直接播；mkv/mov 等用本地 ffmpeg 实时重封装或转码成浏览器可播的流，支持拖动进度。ffmpeg 在首次安装插件时下载到插件自己的数据目录（不写系统环境、不改 PATH），设置页可检测与更新。
- **字幕**：自动加载同目录同名的外挂字幕（`.srt` / `.vtt` / `.ass` / `.ssa` 等）与视频内嵌文字字幕，网络 HLS 流自带字幕也可选；播放器底部「字幕」菜单可随时切换或关闭，设置页可调自动加载、字号、颜色与背景。
- **记录**：观看进度、手动元数据都存在插件记录库 `records.json`，与配置 `config.json` 分开。

## 安装

在 DSH 插件管理里安装本目录（或打包为 bundle）。本插件依赖 DSH 的 `web` 客户端能力（`@deepseek-ai/dsh-client-ui-renderer` / `layout` / `sidebar`）。

## 界面截图

| 首页 | 片库 |
|---|---|
| ![首页](assets/screenshots/01-home.png) | ![片库](assets/screenshots/02-library.png) |

| 网络源 | 影视配置 · 资源站列表 |
|---|---|
| ![网络源](assets/screenshots/03-network-sources.png) | ![资源站列表](assets/screenshots/04-tvbox-sites.png) |

![影视配置 · 片单](assets/screenshots/05-tvbox-catalog.png)

截图来自真实 DeepSeek Harness 窗口中的「幕间」面板；网络源截图里的本机配置文件路径已打码为「（本机配置文件）」，片库截图里的本机视频库路径已替换为「本地路径」。

## 目录结构

```
dsh-mujian-video/
├─ index.js           服务端入口：动作路由 /api/mujian/action、媒体流 /api/mujian/stream、封面代理 /art、WebDAV 代理
├─ client.js          浏览器端单文件面板（React.createElement，无需构建）
├─ lib/
│  ├─ store.js        配置 config.json 与记录 records.json、手动字段清洗
│  ├─ metadata.js     NFO / 文件名 / ffprobe 解析与直出判断
│  ├─ library.js      视频库扫描、分类、导入/撤销、移动、记录编辑、进度
│  ├─ ffmpeg.js       本地 ffmpeg/ffprobe 下载安装、探测、重封装/转码参数
│  ├─ webdav.js       WebDAV PROPFIND 解析与请求
│  ├─ tvbox.js        TVBox 影视配置解析、CMS 采集站目录/片单/详情/线路与 HLS 代理
│  ├─ subtitles.js    外挂字幕解码/转换与 ffmpeg 内嵌字幕转 WebVTT
│  ├─ vendor/         内置 hls.js（HLS 播放，经同源路由提供）
│  └─ util.js         视频/图片扩展名、自然排序、路径安全等小工具
├─ locale/            中英文菜单名
├─ test/              node:test 单元测试（30 例）
└─ docs/DETAIL.md     功能与接口细节
```

## 数据位置

- 默认 `%DSH_HOME%/mujian/`（或环境变量 `MUJIAN_DATA_DIR` 指定的目录；也可在插件配置里传 `dataDir`）：
  - `config.json`：视频库路径、设置、分类、网络源
  - `records.json`：手动元数据、观看进度、探测缓存
  - `ffmpeg/bin/`：下载的 ffmpeg / ffprobe

## 测试

```bash
node --test
```

## 0.3.3 更新

- 按 awesome-dsh-plugin 贡献指南补充仓库元数据：`package.json` 增加 `repository` / `homepage` / `bugs`，`files` 增加 `screenshots.json`、`assets`、`CHANGELOG.md`。
- 新增 `screenshots.json` 与 `assets/screenshots/` 下 5 张真实面板截图（首页 / 片库 / 网络源 / 影视配置资源站列表 / 片单），以及 `assets/icon-180.png`、`assets/icon-512.png` 位图图标（由 `icon.svg` 渲染，`./icon` 仍导出 SVG）。
- 仓库加上 `dsh-plugin` 等 topic，方便被插件目录发现；功能与行为无变化。

## 许可

MIT
