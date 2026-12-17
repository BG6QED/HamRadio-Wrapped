# Ham Radio Wrapped · 电波年鉴

把一年的业余无线电通联日志，整理成一本可以滚动观看、查看数据、导出视频与图片的年度回顾。纯前端应用，解析、统计、Canvas 渲染与导出全部在浏览器本地完成，日志文件不会上传。

在线体验：<https://wrapped.ham.moe>

界面采用冷灰底 + 白色卡片的工具风：Inter / 思源黑体排版，颜色只留给数据本身（蓝、绿、紫、橙、粉）。竖屏分镜是浅色柔光底 + 深色文字的卡片式海报；横屏不是把竖屏海报缩小居中，而是按 1920×1080 重新排版的左右双栏跨页。

## 功能

### 输入与兼容

- **多文件导入**：一次选择或拖入多份日志，支持 ADIF（`.adi` / `.adif`）、ADX（`.adx`）、Cabrillo（`.cbr` / `.log` / `.cab`）和 CSV / TSV；多份日志合并为一份，并按「呼号 + 日期 + 时间 + 波段 + 模式 + 本站呼号 + 操作网格」去重。
- **CSV 列映射**：中英文表头自动猜测，弹窗内可手动调整字段映射、预览数据后再导入。
- **Wavelog 只读拉取**：支持 v1 API Key 与 v2 Bearer Token。v1 测试连接后会列出账号下的台站，可勾选一个或多个台站一次拉取并合并；v2 由 Token 自动限定可访问台站。
- **字段容错**：缺失网格、国家、DXCC、时间、传播模式等字段会安静跳过或降级统计，不会出现空卡片或 `NaN`。缺少 `COUNTRY` / `DXCC` 时会先按 DXCC 编号、再按呼号前缀自动补全地区（如 `VK3XYZ` → 澳大利亚、`BG6QED` → 中国，支持 `VK3XYZ/P`、`W1ABC/VP2E` 等便携写法）；无法识别的陌生前缀仍显示为未知地区。
- **Cabrillo 降级**：内置 CQ WW、CQ WPX、IARU HF、ARRL Field Day 常见模板；未知竞赛会给出提示并使用通用解析规则。

### 统计口径

- **多呼号 / 多操作网格**：`STATION_CALLSIGN`（缺失时回退 `OPERATOR` / `MY_CALL`）支持 `BG6QED/QRP`、`B0/BG6QED` 等写法并分别计数；同一日志或多个日志里的不同 `MY_GRIDSQUARE` 也全部保留。
- **竞赛识别**：读取 ADIF `CONTEST_ID` 与 Cabrillo `CONTEST` 头，归并常见比赛名称；未知比赛名称原样保留。
- **通联网格与新增 DXCC**：统计全年联络过的不同网格、各网格通联次数，以及本年度首次出现的新 DXCC 实体。
- **业余卫星**：除卫星颗数与最常通联的卫星外，额外统计卫星通联覆盖的网格数（VUCC 卫星口径）与 DXCC 地区数。
- **关系与故事线**：老友（≥3 次）及其出现的日期范围/同日/同月焦点、四季朋友（活跃 ≥6 个月）、久别重逢（间隔 >180 天）、第一次听见的新呼号、稀有传播（EME / TEP / AS，含地月电波往返示意）。
- **时间与地理**：最远通联按波段拆分、大圆航线与正射投影地球、年度热力图、最长连续活跃天数、最热闹的一天、特殊日期（新年、跨年、五五节、节日）等。

### 默认年度与时间窗口

- 默认年度按客户端 `new Date()` 判断，不依赖服务端：
  - **11–12 月**：默认本年度
  - **1–2 月**：默认上一年度
  - **3–10 月**：默认本年度，并在播放器顶部提示可切换到上一年度（若日志中存在）
- 日志中没有目标年份时，回退到不晚于目标年份的最近一年。
- 年度选择器列出日志里出现的全部年份；另支持自定义起止日期（`[start, end)` 半开区间），以及「过去 12 个月」「最近 90 天」「最热闹的 7 天」快捷窗口。
- 时区默认 UTC；可切换为浏览器本地时区重算守候时段。开启本地时区且位于 UTC±12 附近时，提供「按本地年份划分」开关，避免跨年深夜的 QSO 被算错年份。

### 页面

- `#/` 首页：未导入时是导入卡片（上传 / Wavelog）和「收获」照片管理；导入后停留在这里，显示年度概览、呼号与网格变体、八个数字卡片、年份/范围/时区设置、照片管理和「翻开年鉴」入口。
- `#/wrapped` 年鉴故事：鼠标滚轮或手机下滑推进的逐幕展示（不自动播放、没有播放器进度条），右侧圆点可跳到任意一幕；桌面端默认横屏 16:9，手机默认竖屏 9:16，可手动切换。幕与幕之间是随滚动逐帧驱动的原地过渡：旧一幕按曲线回收，背景底纹缓慢交叉渐变，新一幕把文字、数字和图表重新组装出来。
- `#/insights` 深度复盘：年度热力图（悬停提示、点选某天查看当日 QSO）、按年份/波段/模式筛选、波段/模式/月度分布、最常遇见的朋友，以及独立的蓝色系热力图 PNG 导出。
- 分镜场景按数据动态启用：开场、呼号与网格、老友的回声、四季朋友、久别重逢、第一次听见、守候的时刻、最远通联、稀有传播、卫星通联、竞赛、年度热力图、你的坚持、努力的回响、特殊时刻、收获、年度分享卡（共 17 种；缺少数据的场景整幕省略，全年 <20 条 QSO 时切换为「少而珍贵」叙事）。

### 导出与分享

- **导出与网页交互分离**：点击顶部「导出」打开独立面板，可选竖屏 1080×1920 或横屏 1920×1080，画幅选择与网页当前画幅互不影响。
- **视频**：优先使用 WebCodecs 离屏逐帧渲染 + H.264 编码并封装 MP4（`mp4-muxer`），全片约 26–34 秒，比实时录制快数倍；浏览器不支持时回退 `MediaRecorder`（MP4 / WebM）。带实际进度、预计剩余时间与取消，幕间转场与网页共用同一套效果。
- **图片**：可保存当前卡片 PNG、全部单幕卡片打包 ZIP（总结页为 `summary-card.png`）、或单独的总结页卡片 PNG；复盘页热力图也可独立导出 PNG。
- **分享**：打开 HamMoe 分享页时先把总结卡渲染为 PNG 复制到剪贴板（不支持图片剪贴板时自动保存为 PNG），到分享页粘贴即可带图发出；同时提供复制文案降级。没有 token 输入框、OAuth 或 `Authorization` 请求头。

## 技术栈

- React 19 + TypeScript 5 + Vite 7
- Zustand 状态管理；i18next 中英文文案（文案集中在 `src/locales/`）
- Canvas 2D 绘制全部海报与横屏版式，全部本地字体（`@fontsource-variable/inter`、`@fontsource-variable/noto-sans-sc`、`@fontsource-variable/jetbrains-mono`）
- `d3-geo` + `world-atlas` / `topojson-client` 绘制正射投影地球与大圆航线
- `adif-parser-ts` 解析 ADIF；`maidenhead` 转换网格坐标；`jszip` 打包 PNG；`mp4-muxer` 封装 MP4；`gsap` 仅用于旧版 `MediaRecorder` 回退的时间线
- 无后端、无数据库；`npm run build` 输出纯静态站点到 `dist/`

## 运行

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # tsc -b && vite build -> dist/
npm run preview   # 预览构建产物
npm run typecheck # tsc -b --pretty false
```

Node.js 20+ 与 npm 即可；如安装 pnpm，也可使用等价命令。

## 目录结构

```text
src/
  components/   Landing、WrappedPlayer、InsightsPage、LogInput、CsvMapper、
                AwardManager、AwardsModal、Select、Toast、NoticeStrip、icons
  hooks/        useT（响应式翻译）
  lib/          解析（ADIF / ADX / Cabrillo / CSV）、日志合并、统计、竞赛/卫星/国家/网格工具、
                Wavelog、导出（视频 / PNG）、热力图 PNG、分享、格式化
  render/       Canvas 绘制工具与主题、17 个竖屏分镜（scenes1 / scenes2）、
                17 个横屏版式（landscape）、场景注册表、滚动转场、统一渲染管线
  store/        Zustand 应用状态
  styles/       app.css（基础样式）+ clean.css（产品皮肤）+ story.css（滚动故事与导出面板）
  locales/      zh-CN.json / en.json
  data/         satellites.json（本地卫星名称归一化表）、dxcc.json（DXCC 实体与呼号前缀映射）
tests/fixtures/ 手工验证用测试日志（不随构建产物发布）
public/         favicon.svg
```

## 测试与验证

仓库不包含自动化测试运行器，但提供了覆盖主要分支的手工测试日志，可在首页「上传文件」中直接导入验证：

- `tests/fixtures/2026/`：13 份 2026 年度日志（全场景综合、少而珍贵、老友同日/同月焦点、无距离、未知前缀/无国家、未知竞赛、多呼号多网格多竞赛卫星网格等），具体触发点见 [`tests/fixtures/2026/README.md`](tests/fixtures/2026/README.md)。
- 根目录 `tests/fixtures/` 还提供字段缺失 ADIF、低通联量 ADIF、ADX、中文表头 CSV、CQ WW 与未知竞赛 Cabrillo、空文件等边界样本。

这些日志只用于开发验证，应用内没有任何内置演示数据。

## 隐私与网络

- 日志文件只在浏览器内存中解析，不上传服务器；页面刷新或重新打开后不会残留日志。
- 「收获」照片通过本地 `createImageBitmap` 读取并缩放到最长边 1200px，不上传；数量不限，画布分镜会用自适应网格排下全部照片。
- Wavelog API Key / Token 与所选台站只保存在 `sessionStorage`（`hw:wavelog:session`），关闭标签页即清除；不写 `localStorage`、日志或第三方，界面提供一键清除。
- 除用户主动发起的 Wavelog 读取与 HamMoe 分享跳转外，运行时不发起其他网络请求；字体、地图与卫星表全部本地打包。
- 仓库中不包含任何私人 API Key、Token、账号凭据或个人日志。
- `src/data/dxcc.json` 的 DXCC 实体编号、英文名与呼号前缀整理自 ARRL DXCC 清单（通过开源数据集 [k0swe/dxcc-json](https://github.com/k0swe/dxcc-json)，Apache-2.0），中文名为本项目补充。

## 已知边界

- Cabrillo 并非自描述格式，未知竞赛可能只能解析出通用字段（并在界面给出提示）。
- Wavelog v2 的台站范围由 Token 权限决定，界面不提供逐站勾选；多选台站适用于 v1。
- WebCodecs 视频导出需要较新版本的 Chrome / Edge；其他浏览器会自动回退到 `MediaRecorder` 或提示不支持。
