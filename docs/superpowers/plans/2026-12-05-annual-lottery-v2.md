# 年会抽奖系统 第二版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 中奖画面只显示姓名和奖项等级，增加一屏中奖总表、中奖名单面板和 Excel 导出，交付 `年会抽奖-v2.zip`。

**Architecture:** 新增纯函数“按奖项分组的中奖查询”，总表、面板、导出三处共用；舞台引擎只接收姓名和奖项名，不再接触分组。保存结构不变。

**Tech Stack:** 沿用第一版：React、TypeScript、Vite、SheetJS、Vitest、Testing Library、playwright-core。不新增依赖。

**Spec:** [../specs/2026-12-05-annual-lottery-v2-design.md](../specs/2026-12-05-annual-lottery-v2-design.md)（基础设计见同目录 `2026-12-05-annual-lottery-design.md`）

## Global Constraints

- 根目录 `annual-lottery/app/`，以下路径相对它。
- `file://` 离线运行，不引用网络资源。
- 对外画面（揭晓卡、名额位卡、单人大字、中奖总表、名单面板）不出现组名；导出表格保留组名。
- `AppData` 结构与存储键不变，`version` 仍为 1。
- 按停后先落盘再揭晓的流程不改。
- 真实名单不进项目、测试和交付包；测试用虚构姓名。
- 界面文案简体中文；组件一个文件夹（`index.tsx` + `style.module.css`）。
- 不执行 `git commit`（目录不是 git 仓库）。每个任务末尾检查点：`npm test && npm run typecheck && npm run build`。
- 本版不做：作废补抽、备份导出恢复、清空前自动备份、标题与 Logo、临时加奖插队、第一版遗留次要问题。

## Review Focus

1. 名单面板打开时按空格（主持人习惯性按键）：不得开始抽奖。→ Task 4
2. 转动、写盘、揭晓过程中：面板打不开，避免提前剧透。→ Task 4
3. 94 人全部中奖：1280×720 一屏放下；更多时可滚动，一个不少。→ Task 2
4. 姓名以 `=` 开头：导出为文本，不变成公式。→ Task 3
5. 已删除或改名的奖项：总表、面板、导出仍列出其中奖人。→ Task 2、3

---

### Task 1: 卡片只显示姓名和奖项名

**Files:**
- Create: `src/domain/winners.ts`
- Modify: `src/stage/controller.ts`, `src/stage/drawing.ts`, `src/stage/createStage.ts`, `src/stage/preview.ts`, `src/App/components/DrawPage/stageInput.ts`
- Test: `src/domain/winners.test.ts`, `src/stage/drawing.test.ts`, `src/App/components/DrawPage/stageInput.test.ts`

**Interfaces:**
- Produces:
  - `prizeLabel(data: AppData, record: DrawRecord): string`（奖项还在用当前名称，已删除用 `record.prizeName`）
  - `StagePerson { name: string }`
  - `RevealInput` 增加 `prizeName: string`
  - `drawCard(g, box: Box, mix: number, name: string, caption: string, glow: number, alpha: number): void`
  - `readyPool(data, records?): StagePerson[]`；`revealInput(data, record): { pool: StagePerson[]; winners: StagePerson[]; prizeName: string }`

- [ ] **Step 1: 写失败测试**
  - `prizeLabel`：改名后返回新名；奖项删除后返回记录里的名称。
  - `revealInput(makeData(...), record)` 严格等于 `{ pool: [...仅含 name], winners: [{ name: '测试员1' }], prizeName: '三等奖' }`。
  - `drawCard` 用记录 `fillText` 的假 2D 上下文：`mix = 1` 时依次画 `['张三', '三等奖']`；`mix = 0` 时只画 `['张三']`。
- [ ] **Step 2:** Run: `npx vitest run src/domain/winners.test.ts src/stage/drawing.test.ts src/App/components/DrawPage`。Expected: FAIL。
- [ ] **Step 3:** 实现。单人大字下方一行显示 `prizeName`；`preview.ts` 同步更新。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 2: 一屏中奖总表

**Files:**
- Modify: `src/domain/winners.ts`, `src/App/components/DrawPage/components/ResultSummary/{index.tsx,style.module.css}`, `src/App/App.test.tsx`
- Create: `src/App/components/DrawPage/components/ResultSummary/fitBoard.ts`
- Test: `src/domain/winners.test.ts`, `…/ResultSummary/fitBoard.test.ts`

**Interfaces:**
- Consumes: `prizeLabel`
- Produces:
  - `interface WinnerGroup { prizeId: string; prizeName: string; names: string[] }`
  - `winnerGroups(data: AppData): WinnerGroup[]`（只含 `valid`；权重从高到低，相同权重时后抽的在前；已删除奖项按首条记录顺序排最后；无人中奖的奖项不出现；组内按抽取先后）
  - `fitBoard(counts: number[], width: number, height: number): { fits: boolean; tiers: { cardW: number; cardH: number; perRow: number }[] }`，导出常量 `LABEL_W = 110`、`GAP = 8`、`TIER_GAP = 10`
  - `ResultSummary({ data }: { data: AppData })`

`fitBoard` 规则：缩放系数 `u` 从 1.4 以 0.01 递减到 0.45，取第一个总高不超过 `height` 的值；第 0 层倍率 1.5，第 1 层 1.25，其余 1；卡片 `150×64` 乘 `u` 和倍率后取整；`perRow = max(1, floor((width - LABEL_W + GAP) / (cardW + GAP)))`；层高 = 行数×`cardH` + (行数−1)×`GAP`，总高再加层间 `TIER_GAP`。都放不下时用 `u = 0.45` 且 `fits: false`。

- [ ] **Step 1: 写失败测试**
  - `winnerGroups`：默认奖项抽完后顺序为特、一、二、三；删除二等奖后它排最后且名称仍为“二等奖”；改名生效；`status: 'void'` 的人不出现。
  - `fitBoard([1,3,10,20], 1232, 416)`：`fits`；按规则算出的总高 ≤ 416；每层 `perRow*cardW + (perRow-1)*GAP ≤ 1232 - LABEL_W`；`tiers[0].cardW > tiers[3].cardW`。
  - `fitBoard([1,3,10,80], 1232, 416).fits` 为真。
  - `fitBoard([500], 800, 300)`：`fits` 为假，`cardH` 为 `round(64*0.45*1.5)`。
  - `fitBoard([], 800, 300)`：`{ fits: true, tiers: [] }`。
  - 修改 `App.test.tsx` 总表用例：三级标题依次为 `['特等奖', '三等奖']`；总表区域内不含 `甲组`。
- [ ] **Step 2:** Run: `npx vitest run src/domain/winners.test.ts src/App`。Expected: FAIL。
- [ ] **Step 3:** 实现。每层左侧为奖项名（`h3`），卡片上姓名 + 奖项名；名字字号 `cardH*0.42`，奖项名字号 `max(9, cardH*0.22)`，超宽省略前先缩小到单行。容器尺寸取 `clientWidth/clientHeight`，为 0 时退回窗口尺寸，监听 `resize` 重算；`fits` 为假时容器纵向滚动。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 3: 导出 Excel

**Files:**
- Create: `src/excel/exportWinners.ts`
- Test: `src/excel/exportWinners.test.ts`

**Interfaces:**
- Consumes: `prizeLabel`
- Produces:
  - `winnerRows(data: AppData): (string | number)[][]`（含表头）
  - `buildWinnersFile(data: AppData): ArrayBuffer`（xlsx，工作表名“中奖名单”）
  - `exportFileName(now: Date): string`
  - `downloadFile(buffer: ArrayBuffer, name: string): void`（Blob + `a[download]`）

- [ ] **Step 1: 写失败测试**
  - 表头为 `['序号','奖项','奖品','轮次','姓名','组名','抽取时间']`；两条记录按先后展开，序号从 1 递增，`void` 的人不导出。
  - 时间：`drawnAt = new Date(2027, 0, 1, 19, 30, 5).toISOString()` → `'2027-01-01 19:30:05'`。
  - `exportFileName(new Date(2027, 0, 1, 9, 5))` → `'中奖名单-20270101-0905.xlsx'`。
  - 姓名 `'=1+1'`：用 SheetJS 读回 `buildWinnersFile` 结果，该单元格 `t === 's'`、`v === '=1+1'`、无 `f`。
  - 已删除奖项：奖项与奖品列取记录快照；仍存在的奖项取当前值。
- [ ] **Step 2:** Run: `npx vitest run src/excel`。Expected: FAIL。
- [ ] **Step 3:** 实现。`downloadFile` 点击后延时释放对象 URL。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 4: 中奖名单面板与导出按钮

**Files:**
- Create: `src/App/components/DrawPage/components/WinnersPanel/{index.tsx,style.module.css}`
- Modify: `src/App/components/DrawPage/{index.tsx,style.module.css}`, `…/ResultSummary/{index.tsx,style.module.css}`, `src/App/index.tsx`, `src/App/App.test.tsx`

**Interfaces:**
- Consumes: `winnerGroups`, `buildWinnersFile`, `exportFileName`, `downloadFile`
- Produces:
  - `WinnersPanel({ data, onExport, onClose })`，根元素 `role="dialog"`、`aria-label="中奖名单"`
  - `ResultSummary({ data, onExport })`
  - `DrawPage` 增加 `onExport: () => void`
  - `App` 增加可选 `download?: (buffer: ArrayBuffer, name: string) => void`，默认 `downloadFile`；文件名用 `now()`

- [ ] **Step 1: 写失败测试**（`App.test.tsx`）
  - 无记录时“中奖名单”按钮禁用；转动中、备份写入未完成、揭晓中均禁用；揭晓完成后可用。
  - 打开后对话框内按奖项列出姓名，不含 `甲组`。
  - 面板打开时按空格：`spin`、`reveal` 调用次数不变，阶段不变；按 `Escape` 收起后空格恢复；点“关闭”同样收起。
  - 面板里点“导出 Excel”：`download` 以 `exportFileName(now())` 被调用一次，读回内容行数等于中奖人数 + 1。
  - 总表页的“导出 Excel”同样可用。
  - `download` 抛错：显示“导出失败，请重试。”，记录不变。
- [ ] **Step 2:** Run: `npx vitest run src/App`。Expected: FAIL。
- [ ] **Step 3:** 实现。面板是右侧抽屉加遮罩，内容超高时面板内滚动；打开状态用 ref 同步给键盘处理。抽奖页底部工具栏顺序：中奖名单、全屏、返回设置。导出失败的提示在面板和总表上都可见。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 5: 打包与验证

**Files:**
- Create: `scripts/release.mjs`
- Modify: `package.json`（`version: "2.0.0"`）, `scripts/{pack,e2e,crash}.mjs`, `delivery/使用说明.txt`

**Interfaces:**
- Produces: `scripts/release.mjs` 导出 `zipPath: string` = `release/年会抽奖-v<主版本号>.zip`

- [ ] **Step 1:** 三个脚本改用 `zipPath`；`release/` 里的 v1 压缩包保留不动。
- [ ] **Step 2:** `e2e.mjs` 在总表处追加断言：总表容器 `scrollHeight <= clientHeight`；页面上不出现文本“示例甲组”“示例乙组”“示例丙组”；点“导出 Excel”触发下载，读回 34 行数据且表头与 Task 3 一致；中途打开一次中奖名单面板并关闭。
- [ ] **Step 3:** 使用说明改为第二版：增加中奖名单面板、导出、缺席时临时加一个名额为 1 的奖项补抽（缺席者仍在名单里需手工划掉）；“本版暂时没有”改为作废与补抽、备份与恢复、Logo 和标题设置。说明第一版的记录在第二版中直接可见。
- [ ] **Step 4:** Run: `npm run pack && npm run smoke && npm run e2e && npm run crash`。Expected: `smoke ok`、`e2e ok`、`crash ok`。
- [ ] **Step 5:** 内置浏览器在 1280×720 与 1920×1080 下用虚构数据查看：揭晓大卡、单人大字、总表（34 人与 94 人）、名单面板；无组名、无控制台错误。看总表截图确认名字可读。向用户报告未验证项。
