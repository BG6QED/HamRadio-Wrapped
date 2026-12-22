<div align="center">

# Ham Radio Wrapped · 电波年鉴

把一年的业余无线电通联日志，做成可以滚动观看、导出视频和图片的年度回顾。

[在线体验](https://wrapped.ham.moe) · [简体中文](#简体中文) · [English](#english)

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/License-AGPL--3.0--or--later-blue.svg)](LICENSE)

</div>

![示例短片封面](docs/poster.jpg)

[观看示例视频](docs/demo.mp4)

| 横屏开场 | 横屏总结 |
| --- | --- |
| ![横屏开场](docs/landscape-opening.jpg) | ![横屏总结](docs/landscape-summary.jpg) |

<p align="center">
  <img src="docs/portrait-summary.jpg" alt="竖屏总结卡" width="280">
</p>

---

## 简体中文

### 简介

Ham Radio Wrapped 是一个纯前端应用：导入业余无线电日志后，解析、统计、分镜绘制和导出都在浏览器中完成，不需要自建数据库或服务端。它把一年的通联整理成竖屏与横屏两套独立排版的动态年鉴，并提供一页较完整的数据分析面板。

### 主要功能

- **日志导入**：支持 ADIF、ADX、Cabrillo 以及 CSV / TSV（CSV 可手动映射字段），可一次导入多份文件并自动去重。也可以从 Wavelog（v1 / v2）或 LoTW 直接拉取。
- **年度短片**：竖屏 1080×1920、横屏 1920×1080 分别构图，滚动逐幕推进。内容覆盖台站、首末通联、最远 / 最近通联、世界地图、老友与新友、久别重逢、守候时段、年度热力图、波段与模式偏好、传播方式、EME / 流星余迹 / 飞机散射 / 极光、卫星、竞赛、POTA 与户外通联、奖项与确认、稀有前缀、年度纪录、历年趋势、特殊时刻和总结卡等。没有对应数据的场景会自动省略。
- **导出与分享**：支持导出 MP4 视频（WebCodecs 逐帧编码，不支持时回退到 MediaRecorder）、当前卡片 PNG、全套卡片 ZIP 和总结卡 PNG；总结卡二维码可关闭。手机端可长按保存卡片或调用系统分享，也支持跳转 HamMoe 编辑分享文案。
- **数据分析页**：可按年份、波段、模式筛选，并在 UTC 与本地时间之间切换。包含年度热力图与单日通联、确认率与奖项进度、波段 × 模式矩阵、传播方式、守候时段、星期分布、按月节奏、最远通联（按波段和常用模式拆分，附模式与时间）、竞赛、卫星、稀有前缀、稀有传播、DXCC 地区、中国呼号省份、户外通联与公园、历年趋势、日志健康度等模块。
- **奖项口径**：DXCC、WAS、VUCC、IOTA、POTA 等按生涯全部日志计算进度，年度数量单独作为统计展示；ARRL 奖项只计入 LoTW 与纸质 QSL 确认。结果仅供参考，最终以 ARRL 审核为准。
- **多语言**：简体中文、繁体中文、英语、日语。

### 快速开始

需要 Node.js 20.19+（或 22.12+）和 npm。

```bash
npm install
npm run dev        # 默认 http://127.0.0.1:5173
npm run build      # 类型检查并构建到 dist/
npm run preview    # 本地预览构建结果
npm run typecheck
```

项目不内置示例日志，打开首页后拖入或选择日志文件即可。

### 日志来源

**本地文件**

ADIF、ADX、Cabrillo、CSV 与 TSV 都在浏览器内解析。Cabrillo 不是自描述格式，未知竞赛会按通用规则解析并给出提示。

**Wavelog**

在导入页填入 Wavelog 地址、API Key 与台站即可只读拉取。v1 可选择多个台站；v2 的可见范围由 Token 权限决定。分页会按版本规则完整取回，不受单页 1000 条限制。

**LoTW**

ARRL 的 LoTW 报告接口没有为浏览器开放 CORS，因此网页不能直接请求。项目附带一个无状态的 Cloudflare Worker 代理（`worker/`），由它把请求转发给 ARRL 并流式返回 ADIF。密码会经过该代理，请自行权衡是否信任；如果不希望使用代理，可以在 LoTW 官网导出 ADIF 后上传，统计结果一致。

默认线上代理为 `https://lotw-proxy.ham.moe`。部署自己的代理：

```bash
# 本地开发：Vite 会把 /lotw 转发到 127.0.0.1:8787
npx wrangler dev --config worker/wrangler.toml

# 部署
npx wrangler deploy --config worker/wrangler.toml
VITE_LOTW_PROXY=https://your-worker.example.com npm run build
```

记得在 `worker/wrangler.toml` 的 `ALLOWED_ORIGINS` 中加入你的站点来源。Worker 不保存数据，也不记录请求日志；请求体限制为 8 KB，并按 IP 做基础限流（默认 10 分钟 30 次）。站点本身也可以作为静态资源部署到 Cloudflare（见 `wrangler.site.toml`）或其他静态托管。

### 隐私与本地存储

- 日志解析、统计、渲染和导出都在浏览器内完成，不会发送到站点服务器。
- 导入后的日志会话与奖状图片保存在本机浏览器的 IndexedDB 中，刷新或误关页面后可以恢复；清除该站点的浏览器数据即可删除。
- Wavelog 的 API Key、地址与台站配置保存在 `sessionStorage`，关闭标签页即失效；LoTW 密码只保存在页面内存中，`sessionStorage` 只记录账号、起始日期、是否仅已确认和代理地址；语言偏好保存在 `localStorage`。
- 运行时只会在主动拉取 Wavelog / LoTW 或打开 HamMoe 分享页时产生网络请求。字体、地图、DXCC、卫星与稀有前缀等数据都随应用一起打包。

### 技术栈与目录

React 19、TypeScript 5、Vite 7、Zustand、i18next；Canvas 2D 负责网页分镜、卡片与海报绘制；Web Worker 负责日志解析和统计；`d3-geo`、`topojson-client` 与 `world-atlas` 绘制地球与大圆航线；`adif-parser-ts`、`maidenhead`、`jszip`、`qrcode`、`mp4-muxer` 分别用于 ADIF 解析、网格换算、打包、二维码和 MP4 封装。字体为本地打包的 Inter、Noto Sans SC 与 JetBrains Mono。

```text
src/components/   页面与交互组件
src/lib/          日志解析、统计、奖项、Wavelog / LoTW、导出与分享
src/render/       Canvas 分镜、横屏版式、地图、稀有传播插画与渲染管线
src/data/         本地 DXCC、国家译名、卫星与稀有前缀数据
src/locales/      简体中文、繁体中文、英文、日文文案
worker/           Cloudflare Worker 版 LoTW 代理
docs/             README 示例视频与图片
```

### 已知边界

- LoTW 拉取依赖代理和 ARRL 接口可用，代理受限时请改用官方 ADIF 上传。
- 视频导出依赖浏览器支持：新版 Chrome / Edge 使用 WebCodecs 输出 MP4，其他环境会自动回退。
- 传播方式以日志中的 `PROP_MODE` 字段为准；未填写传播方式的 MSK144 通联只做提示，不自动推断为流星散射。
- 奖项进度为按 ARRL 规则做的本地估算，不替代 ARRL 官方审核结果。

### 许可

本项目代码采用 [GNU AGPL v3.0 或更高版本](LICENSE)，© 2026 BG6QED。分发修改版本，或以网络服务形式提供修改版本时，需按同一协议公开对应源码并保留版权声明。界面、插画、分镜与文案请勿直接搬运或冒充原创。

`src/data/dxcc.json` 的 DXCC 数据整理自 [k0swe/dxcc-json](https://github.com/k0swe/dxcc-json)（Apache-2.0）；其他依赖与字体遵循各自许可。

---

## English

### Overview

Ham Radio Wrapped turns a year of amateur radio contacts into a scroll-driven yearbook with separate vertical and landscape layouts, video and image exports, and a detailed statistics page. Everything runs in the browser: there is no application server or database to deploy.

### Features

- **Log input**: ADIF, ADX, Cabrillo, and CSV / TSV (with column mapping). Import several files at once with automatic de-duplication, or fetch directly from Wavelog (v1 / v2) or LoTW.
- **Yearbook film**: Vertical 1080×1920 and landscape 1920×1080 layouts are composed independently and advance scene by scene as you scroll. Scenes cover your station, first and last contacts, farthest and nearest QSOs, world map, old/new friends and reunions, operating hours, yearly heatmap, band and mode preferences, propagation modes, EME / meteor scatter / aircraft scatter / aurora, satellites, contests, POTA and portable activity, awards and confirmations, rare prefixes, yearly records, multi-year trend, special moments, and a summary card. Scenes without matching data are skipped automatically.
- **Export and sharing**: Export an MP4 video (WebCodecs frame-by-frame encoding with a MediaRecorder fallback), the current card as PNG, all cards as a ZIP, or the summary card as PNG; the QR code on the summary card is optional. On mobile you can long-press cards to save them or use the system share sheet, and open HamMoe with pre-filled share text.
- **Statistics page**: Filter by year, band, or mode and switch between UTC and local time. Includes the yearly heatmap and daily contact list, confirmation rates and award progress, a band × mode matrix, propagation modes, hours of day, weekdays, monthly rhythm, farthest contacts by band and common mode (with mode and timestamp), contests, satellites, rare prefixes, rare propagation, DXCC entities, Chinese callsign provinces, portable / park activity, multi-year trend, and a log health summary.
- **Award rules**: DXCC, WAS, VUCC, IOTA, and POTA progress is calculated from the full lifetime log, while yearly totals are shown separately. ARRL awards count only LoTW and paper QSL confirmations. Results are for reference and subject to ARRL review.
- **Languages**: Simplified Chinese, Traditional Chinese, English, and Japanese.

### Quick start

Requires Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev        # default http://127.0.0.1:5173
npm run build      # typecheck and build to dist/
npm run preview    # preview the production build locally
npm run typecheck
```

No demo log is bundled; open the home page and drop in a log file to begin.

### Log sources

**Local files**

ADIF, ADX, Cabrillo, CSV, and TSV files are parsed in the browser. Cabrillo is not self-describing, so unknown contests use a generic parser and show a notice.

**Wavelog**

Enter the Wavelog URL, API key, and station to fetch read-only data. Version 1 allows selecting multiple stations; version 2 access depends on token permissions. Pagination follows each version's rules so large logs are fetched in full rather than stopping at 1,000 rows.

**LoTW**

The ARRL LoTW report endpoint does not send CORS headers, so a web page cannot call it directly. The repository includes a stateless Cloudflare Worker relay (`worker/`) that forwards the request to ARRL and streams back the ADIF response. Credentials pass through that relay; if you prefer not to use a proxy, download ADIF from the LoTW website and upload it instead — the statistics are identical.

The hosted build uses `https://lotw-proxy.ham.moe`. To run your own relay:

```bash
# Local development: Vite proxies /lotw to 127.0.0.1:8787
npx wrangler dev --config worker/wrangler.toml

# Deploy
npx wrangler deploy --config worker/wrangler.toml
VITE_LOTW_PROXY=https://your-worker.example.com npm run build
```

Add your site origin to `ALLOWED_ORIGINS` in `worker/wrangler.toml`. The Worker stores nothing and keeps request logging disabled; request bodies are capped at 8 KB with basic per-IP rate limiting (30 requests per 10 minutes by default). The site can be hosted as static assets on Cloudflare (see `wrangler.site.toml`) or any other static host.

### Privacy and local storage

- Log parsing, statistics, rendering, and export all happen in the browser; logs are never sent to the site server.
- Imported sessions and award images are saved to IndexedDB on your device so a refresh or accidental close does not lose work. Clearing site data removes them.
- Wavelog URL, API key, and station settings are kept in `sessionStorage` and disappear when the tab closes. The LoTW password stays in page memory only; `sessionStorage` stores just the login, start date, confirmed-only flag, and optional proxy URL. Language preference is stored in `localStorage`.
- Network requests only happen when you fetch from Wavelog or LoTW or open the HamMoe composer. Fonts, maps, DXCC data, satellites, and rare-prefix tables are bundled with the app.

### Stack and layout

React 19, TypeScript 5, Vite 7, Zustand, and i18next. Canvas 2D draws the film scenes, cards, and posters. A Web Worker parses and aggregates logs. `d3-geo`, `topojson-client`, and `world-atlas` render the globe and great-circle paths; `adif-parser-ts`, `maidenhead`, `jszip`, `qrcode`, and `mp4-muxer` handle ADIF parsing, grid conversion, archives, QR codes, and MP4 muxing. Inter, Noto Sans SC, and JetBrains Mono are bundled locally.

```text
src/components/   pages and interactive components
src/lib/          parsing, statistics, awards, Wavelog / LoTW, export, sharing
src/render/       Canvas scenes, landscape layouts, maps, rare-propagation art, pipeline
src/data/         bundled DXCC, localized country names, satellites, rare prefixes
src/locales/      Simplified Chinese, Traditional Chinese, English, Japanese
worker/           Cloudflare Worker LoTW relay
docs/             sample video and images for this README
```

### Known limits

- LoTW fetching depends on the relay and ARRL availability; if the relay is unavailable, upload an official ADIF export instead.
- Video export depends on browser support: recent Chrome / Edge use WebCodecs for MP4; other environments fall back automatically.
- Propagation modes use the log's `PROP_MODE` field. MSK144 contacts without `PROP_MODE` are only flagged as a hint and are not assumed to be meteor scatter.
- Award progress is a local estimate based on ARRL rules and does not replace official ARRL review.

### License

The source code is licensed under [GNU AGPL v3.0 or later](LICENSE), © 2026 BG6QED. If you distribute a modified version or make it available as a network service, you must publish the corresponding source under the same license and keep the copyright notice. Please do not copy the interface, illustrations, scenes, or copy as original work.

DXCC data in `src/data/dxcc.json` is derived from [k0swe/dxcc-json](https://github.com/k0swe/dxcc-json) (Apache-2.0). Other dependencies and fonts follow their own licenses.
