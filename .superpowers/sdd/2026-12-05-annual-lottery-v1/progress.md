# SDD ledger — plan: docs/superpowers/plans/2026-12-05-annual-lottery-v1.md

Setup: Ruling: 目录不是 git 仓库且用户未要求提交 — 不建 worktree、不提交，task-start/task-done 脚本改为手工记台账，终审直接读 app/ 源码 — 代价：没有按任务的 diff，回退只能靠重写。

## Pre-flight
| 任务 | 产出 vs 消费 | 结论 |
|---|---|---|
| 4→5 | createRoundRecord(data, now, next) vs commitRound(store, data, now, next) | 一致 |
| 5→9 | saveData 要求 next.rev 等于已存 rev | 空存储按 rev 0 处理 |
| 6→7 | BallPoint / Sequence / poseAt | 一致 |
| 7→9 | StageController，reveal 的 pool 含 winners | 一致 |
| 8→9 | onSave 返回 {ok} vs saveData 返回 {ok,data} | 兼容 |

## Tasks
Task 1: complete (tests: build + smoke → smoke ok, dist 仅 index.html)
Task 2: complete (tests: vitest roster+excel → 13/13, typecheck ok)
Task 3: complete (tests: vitest domain → 33 passed 含 roster, typecheck ok)
Task 4: complete (tests: vitest domain 全过, typecheck ok)
Task 5: complete (tests: vitest 全部 → 62 passed, typecheck ok)
Task 6: complete (tests: vitest 全部 → 70 passed, typecheck ok)
Task 7: Ruling: 布局计算单独放进 src/stage/layout.ts（计划未列）— 让 createStage 保持可读 — 代价：无
Task 7: complete (tests: vitest 全部 → 73 passed, typecheck ok; 内置浏览器 1280x720 与 1920x1080 检查长姓名/2人/5人/单人，无控制台错误)
Task 8: Ruling: 导入预览的放弃按钮文案用“放弃本次导入”— 避免与确认框“取消”混淆 — 代价：无
Task 8: complete (tests: vitest SetupPage → 11/11, typecheck ok)
Task 9: complete (tests: vitest 全部 → 103 passed, typecheck/build/smoke ok; 内置浏览器走通一轮，无控制台错误)
Task 10: complete (tests: npm run pack + e2e → e2e ok; 真实名单导入核对 94 人 28/12/54; ZIP 三个文件, 中文名带 UTF-8 标志)

## Final review (opus reviewer；首次派 fable 因需要额外使用额度失败)
Final: Re-grade: C1 强杀/断电丢记录 = Critical；I1 未确认导入可开抽 = Important；M4 超大工作表范围卡死 → 升为 Important（用户拿到的结果是选了文件页面卡死、无法导入）
Final: minor (deferred): M1 动画循环遇异常永久停止（仅在窗口高度约 340px 以下复现，刷新可恢复）
Final: minor (deferred): M2 没有错误边界，记录结构被改坏时白屏循环
Final: minor (deferred): M3 正在抽权重 1 的奖项时，临时加奖无法插到下一个
Final: minor (deferred): M5 读取文件失败（文件被移走等）没有提示
Final: Ruling: 翻页笔/遥控器按键不支持 — spec 只定按钮和空格键 — 代价：翻页笔若不能发空格就无法操作
Final: Ruling: 大名单与 4K 性能不测 — 名单 94 人 — 代价：现场大屏可能卡顿未提前发现
Final: Ruling: Windows/Edge/现场大屏未实机检查 — 本机没有条件，向用户报告 — 代价：现场才暴露兼容问题
Final: Ruling: 面板/作废/导出/备份/Logo 缺失 — 计划明确推后 — 代价：第一版无法处理缺席补抽
Final: Ruling: 全角半角或中间空格不同视为两人 — spec 按姓名精确匹配 — 代价：同一人录两种写法可中两次
Final: Ruling: 表头上方多一行标题的格式不识别 — 使用说明写明第一行是分组名 — 代价：用户需删掉标题行
Final: Ruling: 同一浏览器内各解压副本共用进度与锁 — 符合重开续抽 — 代价：想另开一场需先清空记录
Final: Ruling: 动画观感一致度 — 用户亲自看 — 代价：观感问题需再改
Final: Ruling: 异常退出后重开最多等 5 秒 — 使用说明已写 — 代价：现场短暂等待
Final: fixed C1 强杀后丢记录 — scripts/crash.mjs RED(剩 0 条记录)→GREEN(两轮强杀均保留); restore.test + App 备份 3 例 RED→GREEN, suite 113/113
Final: Ruling: 用 IndexedDB strict 事务做落盘备份、localStorage 仍为同步主存，而非整体换成 IndexedDB — 改动小且保留原有 rev/锁保护 — 代价：两份存储需要启动时对账；断电场景只靠 strict 语义，未实机拔电验证
Final: fixed I1 未确认导入可开抽 — SetupPage“选了新名单还没确认时不能开始” RED→GREEN, suite 114/114
Final: fixed M4(升为 Important) 超大工作表范围卡死 — “只读有内容的部分” RED→GREEN, suite 115/115
Final: fixed 修复 I1 时引入的时序空档（用例偶发失败 6/25，原因是 useEffect 晚一拍通知父级）— 改为同一事件内同步通知，全量测试 40/40 次通过
Final: verified suite 115/115, typecheck, smoke, crash, e2e, 真实名单导入 94 人 28/12/54
Final: Ruling: 保留本台账目录不删 — 没有 git 历史，它是唯一记录 — 代价：多一个隐藏目录
