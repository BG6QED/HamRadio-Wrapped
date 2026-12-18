# 2026 年测试日志（BG6QED）

全部日志的 2026 年 QSO 都带 `OPERATOR: BG6QED`、`STATION_CALLSIGN: BG6QED`，文件头 `operator BG6QED`。未写 `COUNTRY` / `DXCC` 的日志会按 DXCC 编号或呼号前缀自动补全地区；只有 `2026-unknown-prefix-no-country.adi` 使用无法识别的前缀来保留「无国家 / 远方」分支。  
在当前日期（2026 年 12 月）导入后默认落在 **2026 年**；含 2025 记录的日志在年份选择器里还会出现 2025。

> 「收获」场景只能通过首页上传照片触发（内容与数量均不限），无法由通联日志单独触发。

## 文件与触发点

| 文件 | QSO 数 | 主要触发文案 / 分支 |
| --- | --- | --- |
| `2026-full-year.adi` | 73（2026×63 + 2025×10） | **全场景综合样本**：正常开场；老友 `focusRange`（JA1ABC 12 次，1/5–12/5，共 6 位老友）；四季朋友 3 位（JA1ABC 12 个月 / DL1ABC 8 个月 / W6ABC 7 个月，带「还有 2 位」）；久别重逢 2 条（LU5ABC 285 天、VK3XYZ 221 天）；第一次听见 25 个新呼号（最远 LU5ABC · 阿根廷 19,629 km，地图满点）；守候时刻 21:00 夜晚 63 次；最远通联 20M · 阿根廷（按波段：20M 19,629 / 15M 18,103 / 2M 11,163 / 10M 10,229 / 40M 8,410）；稀有传播 EME ×2（768,800 km）；卫星 4 次 3 颗（AO-91 用 `AO-91`/`AO91` 合并为 2 次、ISS、SO-50）；热力图 55 天；最长连续 8 天（`body` 版）；努力的回响 2025 10 → 2026 63（+53）；特殊时刻 `hamDay`（2026-05-05 7 次 · JA1ABC · Japan）。 |
| `2026-low-volume.adi` | 8 | **少而珍贵**：`lowVolume=true`，开场用「通联不多，但都记下了」/低通联量文案，播放器顶部出现「少而珍贵」徽标；全部 QSO 无网格、未写 COUNTRY/DXCC（导入时按呼号前缀补全为中国）：没有最远通联、地图为空；第一次听见 8 个新呼号，高亮用 `noFarthest`；守候时刻 04:00 凌晨；最长连续 1 天用 `bodyNoRun`；热力图仅 6 天。没有老友、四季、重逢、卫星、稀有传播、回响、特殊时刻。 |
| `2026-focus-same-day.adi` | 23 | 老友 `focusSameDay`（KH6ABC 6 次全在 2026-03-14）；第一次听见最远 PY2ABC · Brazil 18,103 km；守候时刻 12:00 正午 22 次；最远通联 20M · 18,103 km；卫星仅 1 颗（SO-50 ×1，单颗分支）；最长连续 1 天（`bodyNoRun`）；无四季、无重逢。 |
| `2026-focus-same-month.adi` | 27 | 老友 `focusSameMonth`（F5ABC 7 次全在 7 月）；四季朋友**只有 1 位**（DL1ABC 6 个月，不显示「还有 N 位」）；久别重逢 W6ABC 间隔 302 天；守候时刻 08:00 上午 27 次；最远通联在 15M（PY2ABC 18,103 km）；最长连续 2 天。 |
| `2026-no-distance.adi` | 24 | 有 `COUNTRY`/`DXCC` 但**没有任何网格**：不显示最远通联场景，总结卡最远一栏为「—」；第一次听见用 `noFarthest` 且带真实国家名（JA1ABC · Japan）；地图无点；卫星 QO-100 ×1；守候时刻 15:00 下午。 |
| `2026-returning-calls.adi` | 82（2025×48 + 2026×34） | 2026 全部为 2025 老朋友：**第一次听见整幕省略**（新呼号 0）；**努力的回响整幕省略**（2026 比 2025 少：34 < 48）；老友 `focusRange`（JA1ABC 9 次）；四季 3 位（JA1ABC 8 个月 / DL1ABC 6 / W6ABC 6）；重逢 2 条（VK3XYZ 275 天、UA3ABC 212 天）；守候时刻 10:00 上午；最远 W6ABC 20M 10,468 km；卫星 AO-91 ×1；最长连续 4 天；无特殊时刻。 |
| `2026-rare-tep.adi` | 22 | **稀有传播非 EME 分支**：TEP ×2 + AS ×1，标题/正文走 `titleOther` / `bodyRare`；全部有网格但**没有 COUNTRY/DXCC**，导入时按呼号前缀补全（如 VK3XYZ → 澳大利亚、LU5ABC → 阿根廷）：最远通联与第一次听见正常带国家；老友 G4ABC 3 次 `focusRange`；重逢 VK3XYZ 248 天；守候时刻 18:00 傍晚。 |
| `2026-unknown-prefix-no-country.adi` | 24 | **无法识别前缀的「无国家」分支**：全部使用未分配的 `Q1…` 前缀、不写 COUNTRY/DXCC（仍带网格）：最远通联走 `bodyNoPlace`，第一次听见高亮落「远方」；TEP ×2 走稀有传播非 EME 分支；2026-12-25 触发 `holiday` 特殊时刻且 `countryPart` 为空；守候时刻 18:00 傍晚。 |
| `2026-moment-newyear.adi` | 22 | 特殊时刻 `newYear`（2026-01-01 共 10 次，首位 JA1ABC · Japan）；守候时刻 00:00 深夜；附带老友 `focusRange`、重逢 5 条、第一次听见/最远通联（PY2ABC 15M 18,103 km）。 |
| `2026-moment-yearend.adi` | 22 | 特殊时刻 `yearEnd`（2026-12-31 共 10 次，首位 JA1ABC · Japan）；守候时刻 23:00 深夜；老友 `focusRange`、重逢 6 条、第一次听见/最远通联（W6ABC 20M 10,468 km）。 |
| `2026-moment-hamday.adi` | 22 | 特殊时刻 `hamDay`（2026-05-05 共 6 次，首位 JA1ABC · Japan）；守候时刻 07:00 清晨；第一次听见/最远通联（PY2ABC 15M 18,103 km）。 |
| `2026-moment-holiday.adi` | 21 | 特殊时刻 `holiday`（2026-12-25 共 3 次，DL1ABC）；全部无网格、未写 COUNTRY/DXCC（导入时按前缀补全，如 DL1ABC → 德国）：特殊时刻 `countryPart` 正常显示国家，第一次听见走 `noFarthest`，最远通联隐藏；守候时刻 19:00 傍晚；2026-11-18 至 11-23 连续 6 天，触发最长连续 `body` 版。 |
| `2026-honors-confirmations-awards.adi` | 23 | **确认与奖项全覆盖**：`LOTW_QSL_RCVD` / `QSL_RCVD` / `EQSL_QSL_RCVD` 混合 Y/N（含一条全 N 记录）；`STATE` 覆盖 MA / CA / TX；`IOTA` AS-007 / EU-005 / NA-005；`POTA_REF` K-4321 与 `MY_POTA_REF` K-1234（另用 `SIG=POTA` / `MY_SIG=POTA` 测试 `SIG_INFO` 写法 K-5678）；6 m / 2 m 网格与 `SAT_NAME` AO-91 / ISS 触发 VUCC 与卫星 VUCC；`CQZ` / `ITUZ` 显式字段与单分区实体补全（JA1ABC 补 25 / 45）；`BG6QED/P` + OM84、`BG6QED/QRP` + OM83、`B0/BG6QED` + PM95 触发便携 / 远征统计；同时打开「确认与奖项」分镜。 |
| `2026-multi-station-contests-satgrids.adi` | 70（2026×66 + 2025×4） | **多呼号 / 多网格 / 竞赛 / 卫星网格**：`STATION_CALLSIGN` 同时出现 `BG6QED`（40）、`BG6QED/QRP`（21）、`B0/BG6QED`（9），`MY_GRIDSQUARE` 出现 OM83 / OM84 / PM95；`CONTEST_ID` 覆盖 CQ-WW-SSB×5、CQ-WPX-CW×4、ARRL-FIELD-DAY×3、IARU-HF×2 与未知的 XYZ-CONTEST×1（共 5 场 / 15 条竞赛通联）；9 条卫星通联覆盖 9 个不同网格与 8 个 DXCC 地区（AO-91 / SO-50 / RS-44）；有 2025 历史记录用于计算「新增 9 个 DXCC」。 |
| `2026-rare-prefixes.adi` | 14 | **稀有前缀**：10 个稀有前缀实体、12 条稀有前缀通联（其余 2 条为 JA1ABC / W1ABC 普通前缀）。覆盖 DXCC 稀有度排行前列：P5（第 1，×2）、KH3（第 2，×2）、KH7K（第 3）、CE0X（第 4）、FT5/X（第 5）、KH4（第 10）、ZS8（第 29）、3Y/B（第 46）、VP6（第 70）、VK9X（第 75）；同时写入 `COUNTRY` 与不写 `COUNTRY` 两种记录，验证 DXCC 字段优先、缺失时按呼号前缀推断；按稀有度排序并展示前 5 名，剩余 5 个由「还有 5 个」提示。 |

## 覆盖清单

- **开场**：正常 / `lowVolume` 少而珍贵；操作员 BG6QED 均为已知呼号。
- **老友的回声**：`focusSameDay`、`focusSameMonth`、`focusRange`；0 位老友时整幕省略（低通联量）。
- **四季朋友**：3 位（有「还有 N 位」）、1 位（无「还有」）、0 位省略。
- **久别重逢**：2 条 / 1 条 / 多条（只展示前 4 条）/ 无则省略。
- **第一次听见**：有距离+国家、无距离+有国家（`noFarthest`）、无距离+无国家（`2026-unknown-prefix-no-country.adi`，未知地点「远方」）、无新呼号则省略；未写 COUNTRY/DXCC 但前缀可识别的呼号会按前缀补全国家。
- **守候的时刻**：8 个时段全部覆盖 —— deepNight（00/23 点）、earlyMorning（04 点）、morning（07/08 点）、forenoon（10 点）、noon（12 点）、afternoon（15 点）、evening（18/19 点）、night（21 点）。
- **最远通联**：有国家（`body`）、无国家（`bodyNoPlace`，`2026-unknown-prefix-no-country.adi`）、无距离则省略；多波段距离拆分覆盖 2M / 6M / 10M / 15M / 20M / 40M。
- **稀有传播**：EME（地月往返）分支；TEP+AS 非 EME 分支；无稀有传播则省略。
- **卫星通联**：多颗（AO-91 别名合并 2 次 + ISS + SO-50）、单颗（SO-50 / QO-100 / AO-91）、无则省略；卫星网格数与卫星 DXCC 数（`2026-multi-station-contests-satgrids.adi` 覆盖 9 个网格）。
- **呼号与网格**：多呼号（BG6QED / BG6QED/QRP / B0/BG6QED）与多操作网格、通联过的网格清单、新增 DXCC（`2026-multi-station-contests-satgrids.adi`）。
- **竞赛**：已知名称归并（CQ WW SSB / CQ WPX CW / ARRL Field Day / IARU HF）与未知竞赛名原样保留（XYZ-CONTEST）；无竞赛日志整幕省略。
- **你的坚持**：连续 8 天 / 6 天 / 4 天 / 2 天（`body`）与仅 1 天（`bodyNoRun`）。
- **努力的回响**：2026 多于 2025（+53）显示；2026 少于 2025（34 < 48）省略。
- **特殊时刻**：`newYear`、`yearEnd`、`hamDay`、`holiday` 四种；有国家与无国家（`2026-unknown-prefix-no-country.adi` 的 `holiday`，`countryPart` 为空）两种情况。
- **年度总结卡**：15 个数据块（含联络网格、参加竞赛、卫星网格）、月度趋势、24 小时节奏、波段分布、活动日历，参数随每份日志变化。
- **确认与奖项**（`2026-honors-confirmations-awards.adi`）覆盖 LoTW / QSL / eQSL 混合状态、DXCC 确认、DXCC 波段 / 模式积分、CQ / ITU 分区、WAS / VUCC / 卫星 VUCC / IOTA / POTA 奖项进度、便携 / 远征激活；其余日志没有确认字段时不显示确认率，只显示已通联的奖项进度。
- **稀有前缀**（`2026-rare-prefixes.adi`）覆盖 DXCC 稀有度排行前 100 内的多个实体（P5、KH3、KH7K、CE0X、FT5/X、KH4、ZS8、3Y/P、VP6、VK9X 共 10 个 / 12 次通联）；其余日志均为普通前缀（排名 100 之外），整幕省略。
- **无法由日志触发**：「收获」场景需要先在首页添加照片再进入播放器。
