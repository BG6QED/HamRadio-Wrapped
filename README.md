# Ham Radio Wrapped · 电波年鉴

把一年的业余无线电通联日志，整理成一本可以滚动观看、查看数据、导出视频与图片的年度回顾。纯前端应用，解析、统计、Canvas 渲染与导出全部在浏览器本地完成，日志文件不会上传。

在线体验：<https://wrapped.ham.moe>

界面采用冷灰底 + 白色卡片的工具风：Inter / 思源黑体排版，颜色只留给数据本身（蓝、绿、紫、橙、粉）。竖屏分镜是浅色柔光底 + 深色文字的卡片式海报；横屏不是把竖屏海报缩小居中，而是按 1920×1080 重新排版的左右双栏跨页。

## 功能

### 输入与兼容

- **多文件导入**：一次选择或拖入多份日志，支持 ADIF（`.adi` / `.adif`）、ADX（`.adx`）、Cabrillo（`.cbr` / `.log` / `.cab`）和 CSV / TSV；多份日志合并为一份，并按「呼号 + 日期 + 时间 + 波段 + 模式 + 本站呼号 + 操作网格」去重。
- **CSV 列映射**：中英文表头自动猜测，弹窗内可手动调整字段映射、预览数据后再导入；可映射确认状态（LoTW / QSL / eQSL）、州、IOTA、POTA 与 CQ / ITU 分区等新字段。
- **Wavelog 只读拉取**：支持 v1 API Key 与 v2 Bearer Token。v1 测试连接后会列出账号下的台站，可勾选一个或多个台站一次拉取并合并；v2 由 Token 自动限定可访问台站。
- **LoTW 拉取**：在 Wavelog 之后新增 LoTW 来源，填写账号密码即可拉取 ADIF 报告；可设起始日期与「只要已确认的 QSL」（`qso_qsl=yes`）。默认把 `qso_qsorxsince` / `qso_qslsince` 固定到 1900-01-01，避免 ARRL 按上次同步时间只返回最近几个月的记录。起始日期按年度规则预填（1–2 月为上年、其余为当年年初），只筛选 QSO 日期；点「清空，拉全部」可下载全部历史。全量报告可能有几千条、耗时数分钟，进度条实时显示已收条数。LoTW 不支持浏览器跨域，凭据经一个无状态代理转发给 ARRL，代理代码随仓库开源、零存储零日志；也可在表单里改用自己的代理。校验 `<EOH>` / `<APP_LoTW_EOF>` / `APP_LOTW_NUMREC` 与实收条数判断是否下载完整，中途截断会明确报错而不会只导入半份；凭据错误返回 200 HTML 登录页时也会明确报错。
- **字段容错**：缺失网格、国家、DXCC、时间、传播模式等字段会安静跳过或降级统计，不会出现空卡片或 `NaN`。缺少 `COUNTRY` / `DXCC` 时会先按 DXCC 编号、再按呼号前缀自动补全地区（如 `VK3XYZ` → 澳大利亚、`BG6QED` → 中国，支持 `VK3XYZ/P`、`W1ABC/VP2E` 等便携写法）；无法识别的陌生前缀仍显示为未知地区。单分区 DXCC 实体缺少 `CQZ` / `ITUZ` 时也会用该实体的唯一 CQ / ITU 分区补齐。
- **Cabrillo 降级**：内置 CQ WW、CQ WPX、IARU HF、ARRL Field Day 常见模板；未知竞赛会给出提示并使用通用解析规则。

### 统计口径

- **多呼号 / 多操作网格**：`STATION_CALLSIGN`（缺失时回退 `OPERATOR` / `MY_CALL`）支持 `BG6QED/QRP`、`B0/BG6QED` 等写法并分别计数；同一日志或多个日志里的不同 `MY_GRIDSQUARE` 也全部保留。
- **竞赛识别**：读取 ADIF `CONTEST_ID` 与 Cabrillo `CONTEST` 头，归并常见比赛名称；未知比赛名称原样保留。
- **通联网格与新增 DXCC**：统计全年联络过的不同网格、各网格通联次数，以及本年度首次出现的新 DXCC 实体。
- **业余卫星**：除卫星颗数与最常通联的卫星外，额外统计卫星通联覆盖的网格数（VUCC 卫星口径）与 DXCC 地区数。
- **确认率与 DXCC 确认**：读取 `LOTW_QSL_RCVD` / `EQSL_QSL_RCVD` / `QSL_RCVD`（以及 Wavelog JSON 的对应字段）；只有日志里存在这些字段时才显示确认率、LoTW 确认率、已确认 DXCC 与 LoTW 确认 DXCC。未写确认字段的日志不会显示「0%」，而是直接隐藏确认卡片。
- **DXCC Band-Points**：按 DXCC Challenge 的 10 个波段（160 / 80 / 40 / 30 / 20 / 17 / 15 / 12 / 10 / 6 m，不含 60 m）统计「实体 × 波段」唯一格数，并统计「实体 × 模式组（CW / Phone / Digital）」唯一格数；有确认字段时同时给出已确认 / LoTW 已确认格数。
- **CQ / ITU 分区**：读取 `CQZ` / `ITUZ`，并可用单分区 DXCC 实体默认值补齐；显示覆盖的 CQ / 40 与 ITU / 90 分区数量及分区清单。
- **便携 / 远征**：按操作呼号与操作网格识别便携或远征会话（带 `/` 的呼号如 `BG6QED/P`、`BG6QED/QRP`，与主呼号不同的呼号、或从非主网格操作的记录），统计激活次数、覆盖网格与便携呼号；同时读取 `POTA_REF` / `MY_POTA_REF`（含 `SIG` / `SIG_INFO`、`MY_SIG` / `MY_SIG_INFO` 为 POTA 的写法）。
- **奖项进度**：DXCC（100 个实体）、WAS（50 个美国州，`STATE`，DC 按 ARRL 规则计入 Maryland）、VUCC（6 m 及以上波段去重网格，100 格）、卫星 VUCC（100 格）、IOTA（`IOTA` 编号，100 个）、POTA（通联 / 激活公园数，按 100 个里程碑显示进度）。只显示日志里具备对应字段的项目（DXCC 始终显示）。
- **大日志**：解析后不再为每条 QSO 复制一份原始字段对象；确认 / 奖项统计与基础统计一样只做线性扫描。参考实测：10 年 100,000 条 QSO 的合成 ADIF（约 24 MB）在 Node 中解析约 1.2 秒、单年统计约 0.14 秒、全量奖项统计约 0.08 秒，堆内存增量约 119 MB。
- **关系与故事线**：老友（≥3 次）及其出现的日期范围/同日/同月焦点、四季朋友（活跃 ≥6 个月）、久别重逢（间隔 >180 天）、第一次听见的新呼号、稀有传播（EME / MS / AS / AUR，各自独立插画与电波路径动画）。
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

- `#/` 首页：未导入时是导入卡片（上传 / Wavelog / LoTW）和「收获」照片管理；导入后停留在这里，显示年度概览、呼号与网格变体、数字卡片、**确认 / 积分与奖项**面板（按字段条件显示）、年份/范围/时区设置、照片管理和「翻开年鉴」入口。
- `#/wrapped` 年鉴故事：鼠标滚轮或手机下滑推进的逐幕展示（不自动播放、没有播放器进度条），右侧圆点可跳到任意一幕；桌面端默认横屏 16:9，手机默认竖屏 9:16，可手动切换。幕与幕之间是随滚动逐帧驱动的原地过渡：旧一幕按曲线回收，背景底纹缓慢交叉渐变，新一幕把文字、数字和图表重新组装出来。
- `#/insights` 深度复盘：年度热力图（悬停提示、点选某天查看当日 QSO）、按年份/波段/模式筛选、波段/模式/月度分布、与筛选联动的确认 / 奖项面板、最常遇见的朋友，以及独立的蓝色系热力图 PNG 导出。
- 分镜场景按数据动态启用：开场、呼号与网格、老友的回声、四季朋友、久别重逢、第一次听见、守候的时刻、最远通联、稀有传播、卫星通联、竞赛、确认与奖项、稀有前缀、年度热力图、你的坚持、努力的回响、特殊时刻、收获、年度分享卡（共 19 种；缺少数据的场景整幕省略，全年 <20 条 QSO 时切换为「少而珍贵」叙事）。
  - **稀有前缀**：按 DXCC 稀有度排行（340 个实体，越靠前越稀有）取前 100 名，统计所选年度/时间范围内通联到的稀有前缀实体，按稀有度从高到低展示；缺少对应呼号则整幕省略。呼号所属 DXCC 优先用日志的 `DXCC` 字段，缺失时按呼号前缀推断。

### 导出与分享

- **导出与网页交互分离**：点击顶部「导出」打开独立面板，可选竖屏 1080×1920 或横屏 1920×1080，画幅选择与网页当前画幅互不影响。
- **视频**：优先使用 WebCodecs 离屏逐帧渲染 + H.264 编码并封装 MP4（`mp4-muxer`），每幕约 3.2–3.8 秒（含 1 秒转场），不设总时长上限、片长随场景数变化，比实时录制快数倍；浏览器不支持时回退 `MediaRecorder`（MP4 / WebM）。带实际进度、预计剩余时间与取消，幕间转场与网页共用同一套效果。
- **图片**：可保存当前卡片 PNG、全部单幕卡片打包 ZIP（总结页为 `summary-card.png`）、或单独的总结页卡片 PNG；复盘页热力图也可独立导出 PNG。所有卡片底部带 `wrapped.ham.moe` 小字，总结页右上角带指向站点的二维码；导出弹窗勾选「导出不带二维码」后，导出的图片和视频（含整段/单幕视频、当前卡片、全部卡片 ZIP、总结卡 PNG）都不绘制二维码，页面播放与分享保持原样。
- **触屏长按**：在手机上长按当前卡片约半秒即可调出系统分享（支持文件分享时），否则直接保存当前画面的全分辨率 PNG；滑动滚动会取消长按，不会误触。
- **分享**：打开 HamMoe 分享页时先把总结卡渲染为 PNG 复制到剪贴板（不支持图片剪贴板时自动保存为 PNG），到分享页粘贴即可带图发出；同时提供复制文案降级。没有 token 输入框、OAuth 或 `Authorization` 请求头。

## 技术栈

- React 19 + TypeScript 5 + Vite 7
- Zustand 状态管理；i18next 中英文文案（文案集中在 `src/locales/`）
- Canvas 2D 绘制全部海报与横屏版式，全部本地字体（`@fontsource-variable/inter`、`@fontsource-variable/noto-sans-sc`、`@fontsource-variable/jetbrains-mono`）
- `d3-geo` + `world-atlas` / `topojson-client` 绘制正射投影地球与大圆航线
- `adif-parser-ts` 解析 ADIF；`maidenhead` 转换网格坐标；`jszip` 打包 PNG；`qrcode` 生成总结页站点二维码；`mp4-muxer` 封装 MP4；`gsap` 仅用于旧版 `MediaRecorder` 回退的时间线
- 应用本体无后端、无数据库；LoTW 拉取可选配一个独立的无状态 Cloudflare Worker 代理（原生 JS，不增加前端依赖）；`npm run build` 输出纯静态站点到 `dist/`

## 运行

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # tsc -b && vite build -> dist/
npm run preview   # 预览构建产物
npm run typecheck # tsc -b --pretty false
```

Node.js 20+ 与 npm 即可；如安装 pnpm，也可使用等价命令。

### LoTW 代理

LoTW 没有开放 CORS 的接口，必须由代理转发。仓库在 `worker/` 提供了一个零存储的 Cloudflare Worker：

```bash
# 本地调试：终端 1
npx wrangler dev --config worker/wrangler.toml
# 终端 2（Vite 已把 /lotw 转发到 127.0.0.1:8787）
npm run dev

# 部署自己的代理
npx wrangler deploy --config worker/wrangler.toml
# 构建时指定代理地址（本项目默认已指向 https://lotw-proxy.ham.moe）
VITE_LOTW_PROXY=https://<YOUR_WORKER>.workers.dev npm run build
```

线上默认代理是 `https://lotw-proxy.ham.moe`；开发模式仍走本地 `/lotw`。部署自己的代理前，把站点域名加入 `worker/wrangler.toml` 的 `ALLOWED_ORIGINS`（只写协议 + 域名），否则浏览器来源会被拒绝。表单里的「LoTW 代理地址」可覆盖构建默认值。不配置代理时，LoTW 拉取会给出明确错误，本地文件导入与 Wavelog 不受影响。

## 目录结构

```text
src/
  components/   Landing、WrappedPlayer、InsightsPage、RecordsPanel、LogInput、CsvMapper、
                AwardManager、AwardsModal、Select、Toast、NoticeStrip、icons
  hooks/        useT（响应式翻译）
  lib/          解析（ADIF / ADX / Cabrillo / CSV）、日志合并、统计、确认与奖项（honors）、
                竞赛/卫星/国家/网格工具、Wavelog / LoTW、站点地址常量、导出（视频 / PNG）、
                热力图 PNG、分享、格式化
  render/       Canvas 绘制工具与主题、站点二维码（qr）、19 个竖屏分镜（scenes1 / scenes2）、
                19 个横屏版式（landscape）、场景注册表、滚动转场、统一渲染管线
  store/        Zustand 应用状态
  styles/       app.css（基础样式）+ clean.css（产品皮肤）+ story.css（滚动故事与导出面板）
  locales/      zh-CN.json / en.json
  data/         satellites.json（本地卫星名称归一化表）、dxcc.json（DXCC 实体与呼号前缀映射）、
                rarePrefixes.json（DXCC 稀有度排行，实体编号 → 排名与前缀）
worker/         LoTW 无状态 CORS 代理（Cloudflare Worker，src/index.js + wrangler.toml）
tests/fixtures/ 手工验证用测试日志（不随构建产物发布）
public/         favicon.svg
```

## 测试与验证

仓库不包含自动化测试运行器，但提供了覆盖主要分支的手工测试日志，可在首页「上传文件」中直接导入验证：

- `tests/fixtures/2026/`：15 份 2026 年度日志（全场景综合、少而珍贵、老友同日/同月焦点、无距离、未知前缀/无国家、未知竞赛、确认与奖项全覆盖、多呼号多网格多竞赛卫星网格、稀有前缀等），具体触发点见 [`tests/fixtures/2026/README.md`](tests/fixtures/2026/README.md)。
- 根目录 `tests/fixtures/` 还提供字段缺失 ADIF、低通联量 ADIF、ADX、中文表头 CSV、CQ WW 与未知竞赛 Cabrillo、空文件等边界样本。

这些日志只用于开发验证，应用内没有任何内置演示数据。

## 隐私与网络

- 日志文件只在浏览器内存中解析，不上传服务器；页面刷新或重新打开后不会残留日志。
- 「收获」照片通过本地 `createImageBitmap` 读取并缩放到最长边 1200px，不上传；数量不限，画布分镜会用自适应网格排下全部照片。
- Wavelog API Key / Token 与所选台站只保存在 `sessionStorage`（`hw:wavelog:session`），关闭标签页即清除；不写 `localStorage`、日志或第三方，界面提供一键清除。
- LoTW 密码只存在于页面内存中，随每次请求经代理转发给 ARRL，不写入 `sessionStorage` / `localStorage`、不进应用日志；`hw:lotw:session` 只保存账号、起始日期、筛选与代理地址。代理本身零存储、关闭可观测性，按 `ALLOWED_ORIGINS` 限制来源。不想经过代理时，可从 LoTW 下载 `lotwreport.adi` 走本地上传，统计结果一致。
- 除用户主动发起的 Wavelog 读取、LoTW 拉取与 HamMoe 分享跳转外，运行时不发起其他网络请求；字体、地图与卫星表全部本地打包。
- 仓库中不包含任何私人 API Key、Token、账号凭据或个人日志。
- `src/data/dxcc.json` 的 DXCC 实体编号、英文名与呼号前缀整理自 ARRL DXCC 清单（通过开源数据集 [k0swe/dxcc-json](https://github.com/k0swe/dxcc-json)，Apache-2.0），中文名为本项目补充。

## 已知边界

- Cabrillo 并非自描述格式，未知竞赛可能只能解析出通用字段（并在界面给出提示）。
- Wavelog v2 的台站范围由 Token 权限决定，界面不提供逐站勾选；多选台站适用于 v1。
- LoTW 拉取依赖可用的代理与 ARRL 接口；代理未部署、来源未白名单或 ARRL 暂时不可用时，改用 LoTW 导出的 ADIF 文件上传即可。
- WebCodecs 视频导出需要较新版本的 Chrome / Edge；其他浏览器会自动回退到 `MediaRecorder` 或提示不支持。

## 许可

本项目代码以 [GNU AGPL v3.0 或更高版本](LICENSE) 授权，© 2026 BG6QED。

- 允许学习、修改与自部署；分发本项目的修改版本，或将其（含修改版）作为网络服务提供给他人时，必须按同一许可公开完整对应源码并保留版权声明，不得闭源挪用。
- 界面、插画、分镜与文案为本项目原创设计；欢迎在注明来源与许可的前提下交流引用，请勿直接搬运冒充原创。
- `src/data/dxcc.json` 的 DXCC 数据整理自 [k0swe/dxcc-json](https://github.com/k0swe/dxcc-json)（Apache-2.0）。
- 第三方依赖与字体遵循各自许可（MIT / ISC / Apache-2.0 / SIL OFL 等）。
