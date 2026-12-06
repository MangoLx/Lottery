# 年会抽奖系统 第一版（12-12）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付第一个可用 ZIP：导入现有名单、配置奖项、按权重逐轮抽奖（名字球 + 逐个锁定动画）、意外退出后续抽。

**Architecture:** 纯函数领域层（名单、奖项、进度、随机）+ localStorage 持久化层 + 原生 Canvas 2D 舞台引擎 + React 界面，三者只通过下文接口连接。构建成单个内联 `index.html`，在 `file://` 下运行。

**Tech Stack:** React 19.3.1、TypeScript 5.9.3、Vite 8.4.1、vite-plugin-singlefile 2.3.4、SheetJS 0.20.3、Vitest 5.1.2、jsdom 26.1.0、Testing Library、fflate、playwright-core（驱动本机 Chrome）

**Spec:** [../specs/2026-12-05-annual-lottery-design.md](../specs/2026-12-05-annual-lottery-design.md)

**动画基准:** `annual-lottery/demo/index.html`（只读参照，不修改、不进交付包）

**本版不含（下一版计划）:** 中奖名单面板、作废与补抽、导出结果、备份导出与恢复、清空前自动备份、结束画面的待补抽提醒、Logo 与标题设置、自动写本地备份文件的验证。

## Global Constraints

- 项目根目录 `annual-lottery/app/`；以下路径均相对它。
- 运行环境：解压后双击 `index.html`（`file://`），Chrome 或 Edge，Windows 和 Mac。
- 不引用任何网络资源；字体只用 `"PingFang SC", "Microsoft YaHei", sans-serif`。
- 真实人员名单不进项目目录、测试夹具、示例文件和交付包；测试一律用虚构姓名。
- 每轮 1～5 人；权重只决定先后（小的先抽），相同时按列表顺序。
- 每人最多中一次。随机必须用 `crypto.getRandomValues` + 拒绝采样。
- 按下停：先写入记录，写入成功后才播动画。写入失败不揭晓。
- 画面按 16:9 横屏设计，最小 1280×720。红金配色。
- 界面文案全部简体中文。
- React 组件一个组件一个文件夹（`Name/index.tsx` + `style.module.css`），子组件放父组件 `components/`，共用的放 `shared/`。
- 不执行 `git commit`（用户未要求；目录也不是 git 仓库）。每个任务末尾做检查点：`npm test && npm run typecheck && npm run build` 全部通过。
- 依赖从本机配置的 npm 源安装；SheetJS 从官方地址 `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`（约 2.3 MB）安装，不用 npm 上停在 0.18.5 的 `xlsx`。

## Review Focus

1. 选错文件（图片、文本、改了后缀的网页表格）：提示无法识别，原名单不变。→ Task 2
2. 某列有姓名但表头为空：不能静默丢人，要给出警告。→ Task 2
3. 本机保存的数据损坏或版本更新：显示错误，绝不自动覆盖。→ Task 5
4. 另一个页面已经写过数据：本页提交被拒绝、不揭晓，避免覆盖中奖记录。→ Task 5
5. 长姓名（如“张伟（财务部）”、英文名）：卡片里缩小显示，不溢出。→ Task 7

## 公共类型（`src/domain/types.ts`，Task 2 创建）

```ts
export interface Group { id: string; header: string; label: string; enabled: boolean }
export interface Person { name: string; groupId: string }
export interface Roster { groups: Group[]; people: Person[] }
export interface Prize { id: string; name: string; item: string; total: number; perRound: number; weight: number }
export interface Winner { name: string; groupLabel: string; status: 'valid' | 'void' }
export interface DrawRecord {
  id: string; kind: 'round' | 'redraw'; prizeId: string; prizeName: string; prizeItem: string;
  roundNo: number; winners: Winner[]; drawnAt: string
}
export interface AppData { version: 1; rev: number; title: string; roster: Roster | null; prizes: Prize[]; records: DrawRecord[] }
export interface RoundPlan { prize: Prize; roundNo: number; roundsTotal: number; count: number }
```

姓名全局唯一，作为人员标识。

---

### Task 1: 脚手架与 file:// 冒烟

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App/index.tsx`, `src/App/style.module.css`, `scripts/smoke.mjs`

**Interfaces:**
- Produces: `npm test`（`vitest run`）、`npm run typecheck`（`tsc --noEmit`）、`npm run build`（产出唯一的 `dist/index.html`）、`npm run smoke`

- [ ] **Step 1:** 按 Tech Stack 版本建 `package.json` 并 `npm install`。Vitest 默认 `node` 环境，`passWithNoTests: true`。
- [ ] **Step 2:** `vite.config.ts` 用 `react()` + `viteSingleFile()`，`base: './'`；`App` 只渲染标题“年会抽奖”。
- [ ] **Step 3:** `scripts/smoke.mjs`：`chromium.launch({ channel: 'chrome' })` 打开 `file://…/dist/index.html`，断言页面出现“年会抽奖”、没有 `pageerror`、没有 `file:`/`data:` 之外的请求；`dist/` 里只有 `index.html`。
- [ ] **Step 4:** Run: `npm run build && npm run smoke`。Expected: 打印 `smoke ok`，退出码 0。

### Task 2: 名单解析

**Files:**
- Create: `src/domain/types.ts`, `src/domain/roster.ts`, `src/excel/readRosterFile.ts`
- Test: `src/domain/roster.test.ts`, `src/excel/readRosterFile.test.ts`

**Interfaces:**
- Produces:
  - `type RosterResult = { ok: true; roster: Roster; warnings: string[] } | { ok: false; error: string }`
  - `parseRoster(rows: unknown[][]): RosterResult`（`rows[0]` 对应 Excel 第 1 行，下标 0 对应 A 列）
  - `readRosterFile(buffer: ArrayBuffer): RosterResult`

- [ ] **Step 1: 写失败测试**

```ts
const rows = [
  ['员工甲组', '', '外包\n姓名', '', '', '合作方'],
  ['张一', '', ' 李二 ', '', '', '王三'],
  ['赵四', '', '', '', '', '钱五'],
];
test('按列分组并忽略空列', () => {
  const r = parseRoster(rows); assert(r.ok);
  expect(r.roster.groups.map(g => [g.id, g.label, g.enabled])).toEqual([['g0','员工甲组',true],['g2','外包姓名',true],['g5','合作方',true]]);
  expect(r.roster.people.map(p => p.name).sort()).toEqual(['张一','李二','王三','赵四','钱五'].sort());
  expect(r.warnings).toEqual([]);
});
test('列中间空单元格跳过', () => { /* [['组'],['甲'],[''],['乙']] → 2 人 */ });
test('重名给出位置', () => {
  const r = parseRoster([['A组','B组'],['张伟',''],['','王芳'],['','张伟']]);
  expect(r).toEqual({ ok: false, error: '重名：“张伟”出现在 A 列第 2 行和 B 列第 4 行，请在 Excel 里加区分标记后重新导入。' });
});
test('有姓名但没表头的列给警告', () => {
  const r = parseRoster([['组',''],['甲','乙'],['丙','丁']]); assert(r.ok);
  expect(r.roster.people).toHaveLength(2);
  expect(r.warnings).toEqual(['B 列有 2 个内容但没有表头，已忽略。']);
});
test('没有任何姓名', () => { expect(parseRoster([['组']])).toEqual({ ok: false, error: '没有读到任何姓名：第一行应为分组名称，下面是姓名。' }); });
```

`readRosterFile.test.ts` 用 SheetJS 在内存里生成工作簿：
- `bookType: 'biff8'` 和 `'xlsx'` 两种都解析出同样结果；数据从 B 列开始时错误提示里的列号仍正确。
- 只读第一个工作表。
- 纯文本字节、`<html><table>…` 字节、空 `ArrayBuffer` → `{ ok: false, error: '无法识别这个文件，请选择 Excel 文件（.xls 或 .xlsx）。网页导出的表格请先用 Excel 或 WPS 另存。' }`
- 损坏的 zip 头（`PK` 后全零）→ 同一错误，不抛异常。

- [ ] **Step 2:** Run: `npx vitest run src/domain/roster.test.ts src/excel`。Expected: FAIL（模块不存在）。
- [ ] **Step 3:** 实现。姓名与表头：删除换行后 `trim()`。`readRosterFile` 先验文件头（`D0 CF 11 E0` 或 `50 4B`），载入 `xlsx/dist/cpexcel.full.mjs` 支持旧编码，读取前把工作表 `!ref` 起点改为 A1，`sheet_to_json(ws, { header: 1, defval: '', raw: false, blankrows: true })`。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 3: 奖项规则与进度推算

**Files:**
- Create: `src/domain/prizes.ts`, `src/domain/progress.ts`, `src/domain/edits.ts`
- Test: 同名 `.test.ts` 三个

**Interfaces:**
- Produces:
  - `DEFAULT_PRIZES: Prize[]`（id/名称/名额/每轮/权重：`p3` 三等奖 20/5/1、`p2` 二等奖 10/5/2、`p1` 一等奖 3/1/3、`p0` 特等奖 1/1/4，`item: ''`）
  - `sortPrizes(prizes: Prize[]): Prize[]`
  - `validatePrizes(prizes: Prize[], participantCount: number, records: DrawRecord[]): { errors: string[]; warnings: string[] }`
  - `participants(roster: Roster): Person[]`（仅启用分组）
  - `drawnCount(records, prizeId): number`（只数 `kind: 'round'`）
  - `validCount(records, prizeId): number`（所有 `status: 'valid'`）
  - `eligiblePool(roster, records): Person[]`（排除记录里出现过的姓名，含作废）
  - `nextRound(data: AppData): RoundPlan | null`
  - `roundAfter(data: AppData, plan: RoundPlan): RoundPlan | null`
  - `isTopPrize(prizes, prizeId): boolean`（排序后最后一个）
  - `diffPrizeEdits(data: AppData, draft: Prize[]): { errors: string[]; confirmations: string[] }`
  - `importRoster(data: AppData, roster: Roster): { data: AppData; needsConfirm: boolean }`
  - `clearRecords(data: AppData): AppData`

- [ ] **Step 1: 写失败测试**（`makeData(people, prizes, records)` 为测试内辅助函数）
  - 94 人 + 默认奖项：`nextRound` 为 `{三等奖, roundNo 1, roundsTotal 4, count 5}`；连续按计划追加记录，顺序为三×4、二×2、一×3、特×1，之后为 `null`。
  - 名额 12、每轮 5：各轮人数 5、5、2。
  - 权重相同按列表顺序。
  - 可抽 3 人、本轮应 5 人：`count 3`；可抽 0 人：`null`。
  - 抽到一半新增权重 0 的奖项：它成为下一轮；之后回到原奖项的下一个 `roundNo`。
  - 记录里 `status: 'void'` 的人不在 `eligiblePool`；`kind: 'redraw'` 不计入 `drawnCount`。
  - `validatePrizes`：错误文案 `“三等奖”每轮人数须为 1～5`、`“三等奖”名额须为正整数`、`“三等奖”权重须为正整数`、`有奖项没有填写名称`、`至少需要一个奖项`；无记录且总名额 34 > 33 人 → errors `总名额 34 超过参与人数 33`；有记录时同一情况进 warnings。
  - `diffPrizeEdits`（三等奖已抽 5 人）：名额改 4 → errors `“三等奖”名额不能小于已中奖的 5 人`；改名额 25 → confirmations `“三等奖”已开抽，确认修改？`；删除 → `“三等奖”已开抽，确认删除？（中奖记录保留）`；新增奖项或改未开抽奖项 → 两个数组都空。
  - `importRoster`：有记录时 `needsConfirm: true`、记录原样保留；新名单中同名已中奖者不在池中。
- [ ] **Step 2:** Run: `npx vitest run src/domain`。Expected: FAIL。
- [ ] **Step 3:** 实现。当前奖项 = 排序后第一个 `drawnCount < total` 者；`count = min(perRound, total - drawn, pool.length)`；`roundNo = 该奖项 round 记录数 + 1`；`roundsTotal = roundNo - 1 + ceil((total - drawn) / perRound)`。进度不单独存指针。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 4: 随机抽取

**Files:** Create `src/domain/draw.ts`；Test `src/domain/draw.test.ts`

**Interfaces:**
- Consumes: `nextRound`, `eligiblePool`
- Produces:
  - `type RandomUint32 = () => number`；`cryptoUint32: RandomUint32`
  - `randomIndex(n: number, next?: RandomUint32): number`
  - `pickWinners<T>(pool: readonly T[], count: number, next?: RandomUint32): T[]`
  - `createRoundRecord(data: AppData, now: Date, next?: RandomUint32): DrawRecord | null`

- [ ] **Step 1: 写失败测试**
  - 拒绝采样：`randomIndex(3, seq([4294967295, 4]))` 返回 `1`（首个值落在尾部被丢弃）。
  - `n <= 0` 抛错。
  - `pickWinners` 不重复、不改原数组、`count` 超过池子时返回全部。
  - 分布：5 人抽 1，用 `cryptoUint32` 跑 50000 次，每人次数在 9500～10500。
  - `createRoundRecord`：`kind 'round'`、`status 'valid'`、`groupLabel` 取分组当前显示名、`drawnAt` 为 `now.toISOString()`、`prizeName/prizeItem` 快照；无下一轮返回 `null`。
- [ ] **Step 2:** Run: `npx vitest run src/domain/draw.test.ts`。Expected: FAIL。
- [ ] **Step 3:** 实现；`id` 用 `` `${now.getTime()}-${randomIndex(1e6)}` ``（`file://` 下不依赖 `randomUUID`）。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 5: 持久化与单页面保护

**Files:** Create `src/storage/appStore.ts`, `src/storage/instanceLock.ts`；Test 同名 `.test.ts`

**Interfaces:**
- Consumes: `createRoundRecord`, `DEFAULT_PRIZES`
- Produces:
  - `type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`
  - `STORAGE_KEY = 'annual-lottery:data'`；`browserStore(): KeyValueStore | null`
  - `initialData(): AppData`（`rev 0`, `title '年会抽奖'`, `roster null`, 默认奖项, 空记录）
  - `loadData(store: KeyValueStore | null): { ok: true; data: AppData } | { ok: false; error: string; raw: string | null }`
  - `saveData(store: KeyValueStore | null, next: AppData): { ok: true; data: AppData } | { ok: false; error: string }`
  - `commitRound(store, data: AppData, now: Date, next?: RandomUint32): { ok: true; data: AppData; record: DrawRecord } | { ok: false; error: string }`
  - `LOCK_KEY = 'annual-lottery:lock'`, `LOCK_TTL_MS = 5000`
  - `createInstanceLock(store: KeyValueStore, ownerId: string, now?: () => number): { tryAcquire(): boolean; release(): void }`（`tryAcquire` 兼作心跳）

- [ ] **Step 1: 写失败测试**（内存版 `KeyValueStore`）
  - 空存储 → `initialData()`；`save` 后 `load` 一致且 `rev` +1。
  - 存储为 `null` 或读取抛错 → `error: '浏览器禁止保存数据，无法抽奖。请换用 Chrome 或 Edge，并关闭无痕模式。'`
  - `'{坏'`、`{"version":2}`、缺 `records` 的对象 → `ok: false`，`raw` 为原文，存储内容未变；`error: '本机保存的数据无法读取，为避免覆盖已停止操作。'`
  - `setItem` 抛错，或写后读回不一致 → `error: '保存失败，本次操作未生效。'`
  - 存储里 `rev` 已大于传入值 → `error: '数据已在另一个页面被修改，请刷新本页。'`，不覆盖。
  - `commitRound` 成功时返回前记录已在存储中；任何失败时记录数不变。
  - 锁：A 取得后 B 取不到；A 超过 5000ms 未心跳 B 可取得，随后 A 的 `tryAcquire` 为 `false`；`release` 只删自己的锁。
- [ ] **Step 2:** Run: `npx vitest run src/storage`。Expected: FAIL。
- [ ] **Step 3:** 实现。单键整体写入；`saveData` 先读现有 `rev` 比对，写 `rev + 1`，再读回比对字符串。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 6: 舞台数学

**Files:** Create `src/stage/math.ts`, `src/stage/ball.ts`, `src/stage/timeline.ts`；Test `src/stage/ball.test.ts`, `src/stage/timeline.test.ts`

**Interfaces:**
- Produces:
  - `interface BallPoint { id: string; x: number; y: number; z: number }`
  - `layoutBall(ids: string[]): BallPoint[]`（斐波那契球面）
  - `rotatePoint(p: BallPoint, rot: number, tilt: number): { x: number; y: number; z: number }`
  - `frontPose(p: BallPoint): { rot: number; tilt: number }`
  - `cardScale(count: number): number` = `clamp(sqrt(300 / count), 1, 1.7)`
  - `interface Segment { id: string; startAt: number; lockAt: number; leaveAt: number; fromRot: number; toRot: number; fromTilt: number; toTilt: number }`
  - `interface Sequence { single: boolean; long: boolean; startSpeed: number; segs: Segment[]; flyMs: 550; finalAt?: number; pullAt?: number; shatterAt?: number; end: number }`
  - `buildSequence(input: { targets: BallPoint[]; rot: number; tilt: number; speed: number; long: boolean }): Sequence`
  - `poseAt(seq: Sequence, t: number): { rot: number; tilt: number }`

- [ ] **Step 1: 写失败测试**
  - 94 个点都在单位球面上；`rotatePoint(p, ...frontPose(p))` 约等于 `(0, 0, 1)`（误差 1e-6）。
  - 5 个目标：`lockAt` 为 1800, 2950, 3910, 4770, 5580；`finalAt 6640`；`end 7440`。
  - 单人：`end 9150`；`long: true` 时 `end 11700`。多人时 `long` 不改变时长。
  - 每个 `lockAt` 与 `leaveAt` 时刻，`poseAt` 把该段目标转到正面。
  - `t = 0` 的角速度（差分）约等于 `startSpeed`；`speed` 为 3.6 时第一段 `rot` 单调不减。
- [ ] **Step 2:** Run: `npx vitest run src/stage`。Expected: FAIL。
- [ ] **Step 3:** 实现，时长与缓动照搬 demo 的 `makeSeq`/`pose`：多人段长 `[1800,800,700,600,550]`、停顿首个 350 其余 260；单人段长 4200（长版 6500）、停顿 750（1000）、拉出 900、再停 500、之后 2800 结束；首段用保持初速度的 Hermite 减速且至少转 `max(speed * T * 0.45, 2.5)` 弧度，之后各段取最短方向。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 7: Canvas 舞台引擎

**Files:** Create `src/stage/controller.ts`, `src/stage/createStage.ts`, `src/stage/fitText.ts`, `src/stage/drawing.ts`, `src/stage/particles.ts`, `src/stage/preview.html`, `src/stage/preview.ts`；Test `src/stage/fitText.test.ts`

**Interfaces:**
- Consumes: Task 6 全部
- Produces:
  - `interface StagePerson { name: string; groupLabel: string }`
  - `interface StageController { showReady(pool: StagePerson[]): void; spin(): void; reveal(input: { pool: StagePerson[]; winners: StagePerson[]; long: boolean; instant: boolean; onDone: () => void }): void; destroy(): void }`
  - `createStage(canvas: HTMLCanvasElement): StageController`
  - `fitFontSize(text: string, maxWidth: number, base: number, measure: (text: string, size: number) => number): number`
  - `reveal` 的 `pool` 必须包含 `winners`；`instant: true` 直接画最终状态，`onDone` 在下一帧调用。

- [ ] **Step 1: 写失败测试**：按每字宽 = 字号的 `measure`：`fitFontSize('张三', 100, 30, m)` 为 30；`fitFontSize('张伟（财务部）', 100, 30, m)` ≤ 14.3；超长英文名不低于 8，且绘制时以 `maxWidth` 作 `fillText` 第四参数。
- [ ] **Step 2:** Run: `npx vitest run src/stage/fitText.test.ts`。Expected: FAIL。
- [ ] **Step 3:** 实现引擎，画面行为照 demo：红金背景与金尘、名字球、光框、虚线名额位与空位、`drawCard` 红到金渐变、单人卡片原地炸成粒子聚字、礼花。与 demo 的差异：
  - 名字卡尺寸乘 `cardScale(pool.length)`，光框随之。
  - 卡片内容为姓名 + 组名，所有文字经 `fitFontSize`。
  - 名额位和大卡按实际中奖人数 2～5 居中。
  - 礼花按时间线判断触发，不用 `setTimeout`。
  - `resize`（含全屏切换）只重算布局与聚字取样，不重启动画。
  - `destroy` 停止 `requestAnimationFrame` 并移除监听。
- [ ] **Step 4:** Run 单测，Expected: PASS。
- [ ] **Step 5:** `preview.html` + `preview.ts` 提供 94 个虚构姓名，按钮触发 5 人、2 人、单人、长版、含长姓名。经 `.claude/launch.json` 配置的 Vite 开发服务用内置浏览器在 1280×720 与 1920×1080 下逐个查看：锁定时名字不被遮挡、卡片全程连续、页眉页脚不压住球和卡片、控制台无错误。`preview.*` 不进构建产物。检查点。

### Task 8: 设置页

**Files:** Create `src/App/components/SetupPage/{index.tsx,style.module.css}`, `…/SetupPage/components/RosterImport/{…}`, `…/SetupPage/components/PrizeTable/{…}`, `src/App/shared/ConfirmDialog/{…}`；Test `src/App/components/SetupPage/SetupPage.test.tsx`

**Interfaces:**
- Consumes: `readRosterFile`, `validatePrizes`, `diffPrizeEdits`, `importRoster`, `clearRecords`
- Produces: `SetupPage(props: { data: AppData; onSave: (next: AppData) => { ok: true } | { ok: false; error: string }; onStart: () => void })`

- [ ] **Step 1: 写失败测试**（`// @vitest-environment jsdom`）
  - 导入内存生成的三组工作簿：出现“导入结果：共 5 人”和各组人数；点“确认导入”前 `onSave` 未被调用。
  - 取消勾选一组、改组名后确认：保存的 `roster` 反映两处改动。
  - 导入文本文件：显示 Task 2 的错误文案，`onSave` 未调用，原名单仍显示。
  - 无名单或奖项有错误时“开始抽奖”禁用，错误逐条可见。
  - 已有记录时重新导入、修改已开抽奖项、点“清空中奖记录”：都先弹确认框，取消则不保存。
  - `onSave` 返回失败时显示错误且表格保留用户输入。
- [ ] **Step 2:** Run: `npx vitest run src/App`。Expected: FAIL。
- [ ] **Step 3:** 实现。奖项表列：奖项名、奖品（选填）、名额、每轮人数、权重、删除；底部“新增奖项”“保存奖项”。修改先存草稿，保存时跑 `diffPrizeEdits`。有未保存草稿时“开始抽奖”禁用并提示“请先保存奖项”。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 9: 抽奖页与应用装配

**Files:** Create `src/domain/phase.ts`, `src/App/components/DrawPage/{…}`, `…/DrawPage/components/RoundHeader/{…}`, `…/DrawPage/components/ResultSummary/{…}`；Modify `src/App/index.tsx`, `src/main.tsx`；Test `src/domain/phase.test.ts`, `src/App/App.test.tsx`

**Interfaces:**
- Consumes: Task 3、5、7、8
- Produces:
  - `type Phase = 'ready' | 'spinning' | 'revealing' | 'revealed' | 'finished'`
  - `initialPhase(data: AppData): Phase`（有记录为 `revealed`，否则 `ready`）
  - `pressTransition(phase: Phase, hasNext: boolean): { phase: Phase; effect: 'spin' | 'commit' | 'advance' | 'none' }`
  - `App(props: { store: KeyValueStore | null; createStage: (c: HTMLCanvasElement) => StageController; now?: () => Date })`

- [ ] **Step 1: 写失败测试**
  - `pressTransition` 全表：`ready+有下一轮 → spinning/spin`；`ready+无 → ready/none`；`spinning → revealing/commit`；`revealing → revealing/none`；`revealed+有 → ready/advance`；`revealed+无 → finished/advance`；`finished → finished/none`。
  - App（假舞台记录调用）：空格两次后，在 `reveal` 被调用的瞬间存储里已有该记录。
  - 揭晓中再按空格或点按钮无效果；`keydown` 的 `repeat: true` 被忽略；输入框内按空格不触发。
  - `onDone` 后卸载再挂载：直接进抽奖页，`reveal` 以 `instant: true` 收到同一批中奖人，记录数不变。
  - 转动中卸载再挂载：无记录新增，回到同一轮待机。
  - `setItem` 抛错：显示保存失败文案，`reveal` 未被调用，回到待机。
  - 加载损坏数据：只显示错误和原文复制框，不渲染设置页。
  - 锁被他人持有：显示“抽奖页面已在别处打开”，空格无效；锁过期后自动恢复。
  - 最后一轮后按空格：显示按权重顺序分组的中奖总表。
- [ ] **Step 2:** Run: `npx vitest run src/domain/phase.test.ts src/App/App.test.tsx`。Expected: FAIL。
- [ ] **Step 3:** 实现。页眉：年会标题、奖项名、奖品、`第 r / n 轮 · 本轮 c 人`、`下一轮：…` 或“这是最后一轮”。按钮文案：开始抽奖 / 停 / 揭晓中 / 下一轮 / 查看总表。另有“全屏”和“返回设置”（仅 `ready`、`revealed`、`finished` 可用）。`long = isTopPrize(...)`。锁每 1000ms 调一次 `tryAcquire`，`pagehide` 时 `release`；提交前也必须持锁。启动时有记录进抽奖页，否则进设置页。
- [ ] **Step 4:** Run 同上。Expected: PASS。检查点。

### Task 10: 打包与端到端验证

**Files:** Create `scripts/pack.mjs`, `scripts/e2e.mjs`, `delivery/使用说明.txt`

**Interfaces:**
- Produces: `npm run pack` → `release/年会抽奖-v1.zip`（内含 `index.html`、`使用说明.txt`、`示例名单.xlsx`）；`npm run e2e [-- --roster <路径>]`

- [ ] **Step 1:** `pack.mjs`：构建后用 SheetJS 生成虚构姓名示例名单（三组、格式含空列），用 fflate 压缩（保证中文文件名在 Windows 不乱码）。使用说明覆盖：解压后打开方式、导入名单、配置奖项、空格操作、意外退出怎么办、清缓存或换浏览器会丢进度（本版尚无备份）。
- [ ] **Step 2:** `e2e.mjs`：解压 ZIP 到临时目录，用持久化 Chrome 用户目录打开 `file://`，导入示例名单 → 开始 → 抽第一轮 → 揭晓中途 `reload` → 断言同一批姓名且记录 1 条 → 关闭浏览器重开 → 断言仍在 → 抽完全部轮次 → 总表 34 人无重复。全程拦截网络请求，出现 `http(s)` 即失败。
- [ ] **Step 3:** Run: `npm run pack && npm run e2e`。Expected: `e2e ok`。
- [ ] **Step 4:** 用真实名单本机验证解析：`npm run e2e -- --roster "<用户提供的原文件路径>"`，只做导入核对。Expected: 输出 `94 人：28 / 12 / 54`；不打印姓名，不复制文件，用完删除临时浏览器目录。
- [ ] **Step 5:** 检查 ZIP 内容只有三个文件。向用户报告未验证项：Windows、Edge、现场大屏。
