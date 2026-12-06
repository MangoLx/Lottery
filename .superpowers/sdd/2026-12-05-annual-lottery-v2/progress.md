# SDD ledger — plan: docs/superpowers/plans/2026-12-05-annual-lottery-v2.md

Setup: Ruling: 目录不是 git 仓库且用户未要求初始化 — 直接改 app/，第一版源码快照放 scratchpad/v1-snapshot 供终审对比 — 代价：快照在临时目录，重启后可能丢失，回退只剩 v1 压缩包

## Pre-flight
| 任务 | 产出 vs 消费 | 结论 |
|---|---|---|
| 1→2,3 | prizeLabel(data, record) | 一致 |
| 2→4 | winnerGroups；ResultSummary({data}) 在任务 4 增加 onExport | 一致 |
| 3→4 | buildWinnersFile / exportFileName / downloadFile | 一致 |
| 3→5 | 表头七列，e2e 读回校验 | 一致 |

## Tasks
Task 1: complete (tests: vitest 全部通过, typecheck/build ok)
Task 2: complete (tests: vitest 全部通过, typecheck/build ok)
Task 3: complete (tests: vitest 全部通过, typecheck/build ok)
Task 4: Ruling: ResultSummary 另收 error 属性（接口只写了 data、onExport）— 总表页也要显示导出失败 — 代价：无
Task 4: complete (tests: vitest 全部 → 140 passed, typecheck/build ok)
Task 5: Ruling: 总表每层卡片居中、奖项名字号随屏幕放大 — 与确认过的草图一致 — 代价：无
Task 5: complete (tests: 30 次全量, smoke/e2e/crash ok; 内置浏览器 1280x720 与 1920x1080 查看 34/94 人总表、面板、大卡、单人大字，94 人无超出)

## Final review (opus)
Final: Re-grade: I1 总表裁掉中奖人、I2 多层级时 1280x720 需滚动、I3 全屏 Esc 退出全屏 = Important；m5 奖项名被省略 → 升为 Important（使用说明推荐的“三等奖补抽”会显示成“三等奖…”，拍照时误导）
Final: minor (deferred): m4 名单面板打开时 Tab 可聚焦到背后按钮，按 Enter 会触发“返回设置”
Final: minor (deferred): m6 总表页的导出失败提示要到下次成功导出或开关面板才消失
Final: Ruling: 作废补抽/备份/清空前备份/标题 Logo/插队问题不做 — 用户限定了第二版范围 — 代价：缺席与换机仍需人工处理
Final: Ruling: 第一版遗留次要问题不处理 — 用户未要求 — 代价：同第一版台账
Final: Ruling: 94 人满员时 1280x720 下姓名约 13px 是否看得清留给现场判断 — 设计接受人多卡小 — 代价：后排可能看不清
Final: Ruling: 单人大字与揭晓卡观感以执行方截图确认为准 — 代价：动画细节问题需用户发现
Final: Ruling: 缺席补抽靠临时奖项、缺席者手工划掉 — 设计定为不开发 — 代价：导出表需人工清理
Final: Ruling: Edge 下载行为未测 — 本机没有 — 代价：现场导出可能才发现问题
Final: fixed I1/I2/m5 总表裁切、多层级滚动、奖项名省略 — scripts/board.mjs 真实浏览器 6 组 RED(6 项失败)→GREEN; fitBoard 单测 RED→GREEN, suite 144/144
Final: Ruling: 层级多时取消大奖放大并让小层并排摆放（计划规则只有一层一行）— 否则缺席补抽奖项一多就滚动 — 代价：这种情况下大奖卡片不再比其他大
Final: fixed I3 全屏 Esc — App“退出全屏时一并收起面板” RED→GREEN, suite 145/145; 使用说明提示全屏时用“关闭”
Final: Ruling: 无法阻止浏览器用 Esc 退出全屏，只做收起面板和说明提示 — Fullscreen API 的限制 — 代价：主持人误按仍会退出全屏
Final: verified suite 145/145 连跑 30 次, typecheck, pack, smoke, e2e, crash, board, v1→v2 记录沿用
Final: Ruling: 真实名单导入未在 v2 复验 — 原文件已不在原路径，不去别处翻找；名单解析代码与第一版逐字一致且 v1 核对过 94 人 — 代价：若有环境差异需用户导入时发现
Final: fixed e2e --roster 文件缺失时被清理报错盖住 — 现在直接提示找不到文件
