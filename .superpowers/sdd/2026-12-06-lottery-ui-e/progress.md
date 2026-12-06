# SDD ledger — plan: 直接按设计 docs/superpowers/specs/2026-12-06-lottery-ui-e-design.md 实现（用户“通过，直接做”）

Setup: Ruling: 不另写实施计划文档 — 用户要求直接做，设计文档已确认 — 代价：评审只能对照设计文档
Setup: Ruling: 无 git；3.2.1 源码快照在 scratchpad/v32-snapshot — 代价：快照在临时目录
Task 1: complete 外观设置规则与读取 (tests 先 RED 后全过)
Task 2: complete 主页/外观设置/管理卡片/页头 (tests 229/229, typecheck ok)
Task 3: complete 设置页/只读页/说明/弹窗/名单面板样式 (tests 全过, build ok)
Task 3: Ruling: CSS Modules 的 composes 只能用于单个类名，后代选择器处直接写样式 — 构建要求 — 代价：几处样式重复
Task 4: complete 抽奖画面/动画卡片/总表总览改版 (tests 229, typecheck, build ok)
Task 5: complete 改名打包 4.0.0 与脚本 (smoke/e2e/crash/board/upgrade 含 v2、v3 升级 退出码 0)
Task 6: fixed 页面级弹窗掉进页面内容（“给所有子元素加定位”覆盖了 fixed）— e2e 居中检查 RED(中心 640,478)→GREEN
Task 6: complete 两种分辨率 19 个场景截图，无脚本错误与文字截断; tests 15 次全过, smoke/e2e/crash/board/upgrade 退出码 0

## Final review (opus)
Final: Re-grade: I1 页头 Logo 随名称缩小、I2 长奖项名压住 Logo、I3 中奖姓名辨识度下降 = Important；m4 确认导入禁用后外观不变（改版引入的回归）、m5 主按钮文字偏左、m6 主标题 11～12 字折行留孤字 → 升为 Important（改版目标就是观感，且是合法输入/默认状态下可见）
Final: minor (deferred): m7 存储写满提示笼统，没说换小 Logo
Final: minor (deferred): m8 读取已存外观不校验标题长度，数据被改坏时主页标题可能为空
Final: minor (deferred): m9 锁定光框仍是纯色金，未做渐变
Final: Ruling: 极端比例 Logo 缩成细线 — 图片本身比例 — 代价：需用户换图
Final: Ruling: “开始抽奖”多处同名 — 设计指定 — 代价：无
Final: Ruling: 弹窗不响应 Esc、无焦点锁定 — 旧版既有 — 代价：只能点按钮
Final: Ruling: Logo 读取中就点保存可能丢 — 读取瞬时 — 代价：极少数情况需重传
Final: Ruling: 标题长度按 UTF-16 与字符计的差异 — 只影响表情符号 — 代价：无
Final: Ruling: macOS unzip 报错 — 文件名 UTF-8 标志正确 — 代价：命令行解压需注意
Final: Ruling: 弱机器帧率、每次写入含 Logo 的整库 — 实测与推断无退化 — 代价：现场弱机未验证
Final: Ruling: Windows/Edge/现场投影未测 — 无条件 — 代价：现场才发现
Final: Ruling: 评审未跑端到端脚本 — 只读约束；执行方已跑 — 代价：无
