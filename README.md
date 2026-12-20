<div align="center">

# Ham Radio Wrapped · 电波年鉴

**把一年的业余无线电通联日志，变成一本可以滚动观看、导出视频与图片的年度回顾。**

纯前端、本地处理：解析、统计、Canvas 渲染与导出全部在浏览器内完成，日志不上传。

[在线体验](https://wrapped.ham.moe) · [功能](#功能) · [快速开始](#快速开始) · [LoTW 代理](#lotw-代理) · [隐私](#隐私与网络) · [许可](#许可)

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/License-AGPL--3.0--or--later-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](package.json)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](package.json)
[![Node](https://img.shields.io/badge/Node-20%2B-339933?logo=nodedotjs&logoColor=white)](package.json)

</div>

## 示例

[![示例短片封面：EME 地月通联分镜](docs/poster.jpg)](docs/demo.mp4)

[观看示例视频（61 秒，1280×720，横屏导出）](docs/demo.mp4)

| 横屏开场 | 横屏总结 |
| --- | --- |
| ![横屏开场](docs/landscape-opening.jpg) | ![横屏总结](docs/landscape-summary.jpg) |

<p align="center">
  <img src="docs/portrait-summary.jpg" alt="竖屏总结卡" width="300">
</p>

Wrapped 分镜与导出卡片采用流动的淡紫、蜜桃与暖白渐变底，搭配蓝紫粉渐变大字、白色信息卡和等宽小字标签。竖屏 1080×1920、横屏 1920×1080 各自独立排版，横屏不是把竖屏画面缩小居中。

## 功能

- **日志输入**：一次导入多份 ADIF / ADX / Cabrillo / CSV / TSV 并自动去重；支持 Wavelog v1 / v2 只读拉取和 LoTW 账号拉取。
- **LoTW 拉取**：起始日期按年度规则预填，可清空拉取全部或仅拉已确认 QSL；校验 `<EOH>`、`APP_LOTW_EOF`、`APP_LOTW_NUMREC` 与实收条数，截断或登录页错误会直接提示，不会导入半份日志。密码仅存在于页面内存，经无状态代理转发给 ARRL。
- **年度统计**：QSO、活跃日、不同呼号、DXCC、通联网格、竞赛、卫星、CQ / ITU 分区等；支持确认率、DXCC Band-Points、WAS、VUCC、IOTA、POTA 等进度，仅展示日志中具备对应字段的项目。
- **动态分镜**：最多 30 种竖屏 / 横屏场景按数据启用，包括老友、四季朋友、久别重逢、第一次听见、守候时段、最远 / 最近通联、年度通联地图（点亮国家并从家用网格画弧线）、波段 × 模式「电波口味」、年度纪录簿、第一声与最后一声、多年对比、在路上 / POTA、传播方式全家福、4 种稀有传播（EME / 流星余迹 / 飞机散射 / 极光，各有独立插画与电波路径动画）、卫星、竞赛、确认与奖项、稀有前缀、年度热力图、坚持条形图、特殊时刻、收获照片与总结卡；缺少数据的整幕省略，全年少于 20 条时切换为「少而珍贵」叙事。
- **独立排版**：竖屏 1080×1920、横屏 1920×1080 各自构图；网页滚动逐幕推进并原地转场，没有自动播放。
- **导出与分享**：WebCodecs 逐帧导出 MP4（不支持时回退 MediaRecorder）；可导出当前卡片 PNG、全部卡片 ZIP、总结卡 PNG，并可勾选「导出不带二维码」。总结卡带指向 `wrapped.ham.moe` 的二维码，卡片底部统一标注站点域名；手机长按卡片可保存或调用系统分享。
- **数据分析页**：热力图、按日详情与波段 / 模式 / 年份筛选之外，还包含波段 × 模式矩阵、传播方式、守候时段、星期分布、年度纪录（最忙日 / 最长连续 / 最远 / 最近 / 首末通联）、常去 DXCC 地区、便携与公园激活、历年 QSO 与累计 DXCC 趋势。
- **多语言**：简体中文、繁体中文、英语、日语；界面、分镜文案、国家名与分享文本随语言切换。
- **性能**：日志解析与统计在 Web Worker 中完成，主线程只负责渲染与交互；万条以上日志也不会卡住页面。

## 快速开始

需要 Node.js 20+ 与 npm。

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # 类型检查并构建到 dist/
npm run preview    # 本地预览构建产物
npm run typecheck
```

应用不内置演示数据，把日志拖进首页即可；在线版地址为 <https://wrapped.ham.moe>。

## LoTW 代理

ARRL 的 LoTW 报告接口不支持浏览器跨域，拉取需经代理。仓库自带无状态 Cloudflare Worker（`worker/`），不存储凭据、不记录请求日志；只接受白名单 `Origin` 的 POST，请求体上限 8 KB，并按客户端 IP 做内存限流（默认 10 分钟 30 次，可用 `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SEC` 调整）：

```bash
# 本地调试：启动后 Vite 会把 /lotw 转发到 127.0.0.1:8787
npx wrangler dev --config worker/wrangler.toml

# 部署自己的代理
npx wrangler deploy --config worker/wrangler.toml
VITE_LOTW_PROXY=https://<YOUR_WORKER> npm run build
```

部署前把站点来源加入 `worker/wrangler.toml` 的 `ALLOWED_ORIGINS`（协议 + 域名，不含路径）。线上默认代理为 `https://lotw-proxy.ham.moe`；不配置代理时，仍可通过上传 LoTW 导出的 ADIF 文件完成统计。

## 隐私与网络

- 日志与「收获」照片只在浏览器内存中解析、缩放和渲染，不上传、不写入本地缓存，刷新页面即清空。
- Wavelog API Key / Token 与所选台站保存在 `sessionStorage`；LoTW 密码只在页面内存中，`sessionStorage` 仅保存账号、起始日期等非敏感表单值；语言偏好保存在 `localStorage`。
- 除主动发起的 Wavelog / LoTW 拉取与 HamMoe 分享跳转外，运行时不发起其他网络请求；字体、地图、DXCC、卫星与稀有前缀数据全部本地打包。
- 仓库不包含任何 API Key、密码、Token 或个人日志。

## 已知边界

- Cabrillo 并非自描述格式，未知竞赛按通用规则解析并给出提示。
- LoTW 拉取依赖可用代理与 ARRL 接口；代理不可用时改为上传 LoTW 导出的 ADIF，统计结果一致。
- WebCodecs 视频导出需要较新的 Chrome / Edge；其他浏览器回退 `MediaRecorder` 或提示不支持。
- Wavelog v2 的可访问台站范围由 Token 权限决定，逐站多选适用于 v1。

## 技术栈与结构

React 19 + TypeScript 5 + Vite 7 + Zustand + i18next；Canvas 2D 绘制全部分镜与横屏版式，使用本地字体 Inter / Noto Sans SC / JetBrains Mono。`d3-geo` + `world-atlas` 绘制正射投影地球与大圆航线；日志解析与统计放进 Web Worker，失败时自动回退主线程。`adif-parser-ts`、`maidenhead`、`jszip`、`qrcode`、`mp4-muxer` 分别负责解析、网格换算、ZIP、二维码与 MP4 封装。

```text
src/components/  页面与交互组件
src/lib/         解析、统计、Wavelog / LoTW、导出、分享
src/render/      Canvas 分镜、横屏版式、稀有传播插画、统一渲染管线
src/data/        本地 DXCC、卫星与稀有前缀数据
worker/          Cloudflare Worker LoTW 代理
docs/            README 示例图片与视频
```

## 许可

本项目代码以 [GNU AGPL v3.0 或更高版本](LICENSE) 开源，© 2026 BG6QED。

- 分发修改版本，或将其（含修改版）作为网络服务提供给他人时，必须按同一许可公开完整对应源码并保留版权声明。
- 界面、插画、分镜与文案为本项目原创设计，请勿直接搬运或冒充原创；引用请注明来源与许可。
- `src/data/dxcc.json` 的 DXCC 数据整理自 [k0swe/dxcc-json](https://github.com/k0swe/dxcc-json)（Apache-2.0）；第三方依赖与字体遵循各自许可。
