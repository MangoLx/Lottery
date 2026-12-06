# SDD ledger — plan: docs/superpowers/plans/2026-12-06-lottery-v3.md

Setup: Ruling: 目录不是 git 仓库且用户未要求初始化 — 直接改 app/，第二版源码快照放 scratchpad/v2-snapshot 供终审对比 — 代价：快照在临时目录，重启后可能丢失，回退只剩 v2 压缩包

## Pre-flight
| 任务 | 产出 vs 消费 | 结论 |
|---|---|---|
| 1→2,3,8 | Library / toAppData / saveLibrary / openStorage | 一致 |
| 3→2 | 任务 2 需要 nextItem 与 DEFAULT_ITEMS | Ruling: 任务 2、3 的领域部分一起做 — 避免半成品文件 — 代价：无 |
| 4→5 | WallController / createWall | 一致 |
| 5→8 | GroupDrawPage 与 DrawPage 的 startAt/onSetup；onCommit 返回 {activity,record}，DrawPage 仍用 {data,record} | 一致 |
| 6→8 | onSave(next: Activity): Result<object>；RosterImport 移到 shared | 一致 |
| 7→8 | ManagePage 回调 | 一致 |
| 5,6 | 任务 5、6 改现有页面接口时旧 App 需临时适配，Task 8 才切到内容库 | Ruling: 任务 5、6 内对 App/index.tsx 做最小适配保持测试与构建通过 — 代价：这部分适配代码在任务 8 丢弃 |

## Tasks
Task 1: complete (tests: vitest 全部 → 182 passed, typecheck ok)
Task 2: complete (tests: 同上)
Task 3: complete (tests: 同上)
Task 1: Ruling: appStore.ts 额外导出 STALE（计划说本任务不改它）— 避免文案复制两份 — 代价：无
Task 4: Ruling: 墙上金卡单独在 createWall 里画（未复用 drawCard）— drawCard 会为说明文字上移姓名 — 代价：两处画金卡
Task 4: complete (tests: vitest 全部 → 187 passed; 内置浏览器 1280x720 查看 90抽30、300抽100 与长姓名，无控制台错误)
Task 5: Ruling: RoundHeader/DrawFooter/useSize/fitName 提到 App/shared 供两个抽奖页共用 — 符合组件目录规范 — 代价：无
Task 5: Ruling: initialPhase 只要求带 records 的对象 — 分组内容复用同一套阶段机 — 代价：无
Task 5: complete (tests: vitest 全部通过, typecheck/build ok)
Task 6-8: Ruling: 任务 6、7 不再给旧 App 写临时适配（替换 pre-flight 的做法），旧 App 与旧 App 测试在任务 8 整体替换；6、7 以各页面测试为检查点 — 少写一次性代码 — 代价：6、7 之间整库类型检查暂时不通过
Task 6: Ruling: LockedPage 的 onAppend 传“对当前内容做加抽的函数”而非改好的内容 — 由 App 对库中最新内容执行，避免绕过锁定 — 代价：无
Task 6: Ruling: 两个设置页的公共部分抽成 App/shared/SetupFrame — 名称/名单/保存逻辑一致 — 代价：无
Task 6: complete (tests: vitest App/components → 37 passed)
Task 7: complete (tests: vitest App/components 全部通过)
Task 8: Ruling: “对已开始内容的保存请求被拒绝”只在领域层测试 — 界面上已开始的内容走只读页，到不了保存入口 — 代价：App 层的 applyEdit 调用没有单独用例
Task 8: complete (tests: vitest 全部 → 192 passed，连跑 20 次通过; typecheck/build ok, app.js 769 KB)
Task 9: complete (tests: pack, smoke, e2e, crash, board(含分组总览), upgrade 全部 ok; 内置浏览器查看主页/管理/设置/只读/分组抽奖，无控制台错误)

## Final review (opus)
Final: Re-grade: I1 清空/复制后加抽项变普通项抢走特等奖 = Important；m3 升级丢弃“只改过奖项、没导入名单”的旧数据 → 升为 Important（设计目标是旧数据不丢）
Final: Ruling: 清空记录和复制时移除加抽项（设计 5.2 原写“变为普通项”）— 加抽是某一场的现场补救，彩排后带进正式场会多抽一轮并抢压轴 — 代价：想保留加抽项的人需在清空后重新添加
Final: minor (deferred): m1 画面跳转保存失败时只有管理页显示提示
Final: minor (deferred): m2 奖项进度“进行中 x / y”没考虑池中余量
Final: minor (deferred): m4 强杀后先打开第二版压缩包可能覆盖新版落盘备份（前提苛刻）
Final: minor (deferred): m5 抽奖页进只读页加抽后要回管理页再进入
Final: minor (deferred): m6 导出文件名不带抽奖内容名称
Final: minor (deferred): m7 名字墙揭晓完成后仍每帧重画阴影卡片，弱机器 300 人可能吃力（未实测）
Final: Ruling: 分组名单面板/导出/撤销不做 — 计划推后 — 代价：分组抽错只能清空重抽
Final: Ruling: 奖项作废补抽、备份导出、标题 Logo、音效不做 — 设计本期不做 — 代价：同前两版
Final: Ruling: 锁被抢走后抽奖页状态重置、写盘与撤销双失败时提示不准 — 第二版既有行为 — 代价：极端情况提示误导
Final: Ruling: 普通保存不等落盘备份 — 只有抽奖结果要求强制落盘 — 代价：异常退出后刚删除的内容可能复原
Final: Ruling: 300 人以上名字墙字小不处理 — 设计写明 — 代价：超大名单难辨认
Final: Ruling: 动画缓动与页面排版按实现者决定 — 设计第 11 节 — 代价：观感需用户反馈
Final: Ruling: Windows/Edge/现场大屏未实测 — 无条件 — 代价：现场才发现问题
Final: Ruling: 升级后原停在抽奖画面的人落在主页 — 旧版没有该概念，记录完整 — 代价：升级时多点两下
Final: fixed I1 清空/复制移除加抽项 — activities 与 ManagePage 用例 RED→GREEN
Final: fixed m3(升为 Important) 升级保留只改过奖项的旧数据 — library 用例 RED→GREEN
Final: verified suite 194/194 连跑 20 次, pack, smoke, e2e, crash, board, upgrade
Final: Ruling: 保留本台账目录 — 没有 git 历史 — 代价：多一个隐藏目录

## 追加改动：拖拽排序、取消权重（用户 2026-12-06 确认“按这个改”）
Change: Ruling: 小改动直接在本会话 TDD 完成，不另写实施计划、不派评审 — 用户已确认方案 — 代价：没有独立第二双眼睛
Change: complete (tests: 201/201 连跑 20 次, typecheck, pack(3.1.0), smoke, e2e(含真实拖动), crash, board, upgrade ok; 内置浏览器查看设置页，带权重旧数据按权重排好)
Change: complete 去掉上移下移按钮（用户要求），tests 全过, pack/smoke/e2e/crash/board/upgrade ok

## 追加：分组名单面板、导出、撤销（用户“三个都做”，设计 7.4/7.5 已确认）
Change: Ruling: 按已确认设计直接 TDD 实现，不另写计划、不派评审 — 用户未要求子代理 — 代价：没有独立第二双眼睛
Change: complete 撤销规则与分组导出 (tests: 先 RED 后全过)
Change: complete 分组名单面板/导出/撤销 (tests 216/216, typecheck, pack 3.2.0, smoke/e2e/crash/board/upgrade 退出码 0)
Change: fixed 总览加导出按钮后 8 组差 4px 超屏（漏算分组框边框）— board RED→GREEN, fitOverview 单测 RED→GREEN
Change: Ruling: 本次未用内置浏览器开发服务查看 — 本机已有另一个开发服务在跑（5173），不终止也不动它的数据 — 代价：改用临时浏览器目录对交付包截图

Review (3.2 改动，opus): Ready to ship = Yes；无 Critical/Important
Review: fixed m3 设计 7.1 仍写“可上移、下移” — 已改为拖动
Review: minor (待用户决定): m1 手柄拖到抽奖名称等表外输入框会插入行号
Review: minor (待用户决定): m2 撤销到全空后加抽项留在可编辑配置里，此时没有“清空记录”按钮
Review: Ruling: 评审搁置项（撤销后刷新显示上一项结果、拖文件进页面、无触屏替代、rest 项拖到中间靠校验拦、undone 记录保留、旧包打开新数据、总览导出按钮投屏可见、撤销确认未写不可恢复、board 脚本仍用带权重数据、旧延后项）维持现状 — 均不影响结果 — 代价：触屏现场无法排序；观众能看到导出按钮
Review: fixed m1 手柄拖到输入框插入行号 — 单测与 e2e(真实 Chrome: 名称变“年会大奖1”) RED→GREEN
Review: fixed m2 撤到全空后加抽项残留 — undo 与确认框用例 RED→GREEN
Review: verified suite 219/219 连跑 20 次, pack 3.2.1, smoke/e2e/crash/board/upgrade 退出码 0
