// 总表版式：用交付包在真实浏览器里检查多种奖项组合，任何中奖人都不能被裁掉，常规规模不滚动
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { extractZip } from './release.mjs';

const work = mkdtempSync(path.join(tmpdir(), 'lottery-board-'));
extractZip(work);

/** counts 按大奖到小奖给出各层中奖人数 */
function seed(counts) {
  const names = Array.from({ length: counts.reduce((a, b) => a + b, 0) }, (_, i) => `测试员${i + 1}`);
  const prizes = counts.map((n, i) => ({ id: `p${i}`, name: i === counts.length - 1 ? '三等奖补抽' : `奖项${i + 1}`, item: '', total: n, perRound: 5, weight: counts.length - i }));
  let next = 0;
  const records = prizes.map((p) => ({
    id: p.id, kind: 'round', prizeId: p.id, prizeName: p.name, prizeItem: '', roundNo: 1, drawnAt: '2027-01-01T00:00:00.000Z',
    winners: names.slice(next, (next += p.total)).map((name) => ({ name, groupLabel: '甲组', status: 'valid' })),
  }));
  const roster = { groups: [{ id: 'g0', header: '甲组', label: '甲组', enabled: true }], people: names.map((name) => ({ name, groupId: 'g0' })) };
  return JSON.stringify({ version: 1, rev: 1, title: '年会抽奖', roster, prizes, records: [...records].reverse() });
}

const CASES = [
  { size: [1280, 720], counts: [1, 3, 10, 80], scroll: false },
  { size: [1280, 720], counts: [1, 2, 3, 5, 10, 20, 50], scroll: false },
  { size: [1280, 720], counts: [1, 3, 10, 78, 1, 1], scroll: false },
  { size: [1280, 720], counts: Array(12).fill(1), scroll: false },
  { size: [1920, 1080], counts: Array(16).fill(1), scroll: false },
  { size: [1280, 720], counts: Array(60).fill(1), scroll: true },
];

const GROUP_CASES = [
  { size: [1280, 720], counts: [30, 30, 30] },
  { size: [1280, 720], counts: Array(8).fill(11) },
  { size: [1920, 1080], counts: [100, 100, 100] },
];

function seedGroups(counts) {
  const all = Array.from({ length: counts.reduce((a, b) => a + b, 0) }, (_, i) => `测试员${i + 1}`);
  let next = 0;
  const items = counts.map((n, i) => ({ id: `i${i}`, name: `第${i + 1}组`, note: '', count: n }));
  const records = items.map((item) => ({
    id: item.id, kind: 'round', prizeId: item.id, prizeName: item.name, prizeItem: '', roundNo: 1, drawnAt: '',
    winners: all.slice(next, (next += item.count)).map((name) => ({ name, groupLabel: '甲组', status: 'valid' })),
  }));
  const roster = { groups: [{ id: 'g0', header: '甲组', label: '甲组', enabled: true }], people: all.map((name) => ({ name, groupId: 'g0' })) };
  return JSON.stringify({ version: 2, rev: 1, openId: null, activities: [{ id: 'g', type: 'group', name: '游戏分组', createdAt: '', roster, items, records }] });
}

const failures = [];
try {
  for (const [index, { size, counts, scroll }] of CASES.entries()) {
    const context = await chromium.launchPersistentContext(path.join(work, `profile${index}`), { channel: 'chrome', viewport: { width: size[0], height: size[1] } });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.addInitScript((data) => localStorage.setItem('annual-lottery:data', data), seed(counts));
    await page.goto(pathToFileURL(path.join(work, 'index.html')).href);
    await page.getByRole('button', { name: '开始抽奖' }).click({ timeout: 15000 });
    await page.getByRole('button', { name: '进入' }).click(); // 旧数据升级成一个已完成的奖项抽奖
    await page.getByTestId('board').waitFor();
    const result = await page.getByTestId('board').evaluate((board) => {
      const box = board.getBoundingClientRect();
      const cards = [...board.querySelectorAll('li')];
      // 滚到顶和滚到底都够得着，才算没有裁掉
      board.scrollTop = 0;
      const lostTop = cards.filter((c) => c.getBoundingClientRect().top < box.top - 1).length;
      board.scrollTop = board.scrollHeight;
      const lostBottom = cards.filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1).length;
      const scrollable = getComputedStyle(board).overflowY !== 'hidden';
      const overflow = board.scrollHeight - board.clientHeight;
      const cut = [...board.querySelectorAll('h3')].filter((h) => h.scrollWidth > h.clientWidth + 1).length;
      return { count: cards.length, lost: lostTop + (scrollable ? lostBottom : cards.filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1).length), overflow, cut };
    });
    const label = `${size.join('×')} [${counts.length > 8 ? `${counts.length} 层` : counts.join(',')}]`;
    if (result.count !== counts.reduce((a, b) => a + b, 0)) failures.push(`${label} 少了卡片`);
    if (result.lost) failures.push(`${label} 有 ${result.lost} 张卡够不着`);
    if (!scroll && result.overflow > 1) failures.push(`${label} 需要滚动（超出 ${result.overflow}px）`);
    if (result.cut) failures.push(`${label} 有 ${result.cut} 个奖项名被截断`);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `board-${index}.png`) });
    await context.close();
  }
  // 分组抽奖的结果总览
  for (const [index, { size, counts }] of GROUP_CASES.entries()) {
    const context = await chromium.launchPersistentContext(path.join(work, `group${index}`), { channel: 'chrome', viewport: { width: size[0], height: size[1] } });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.addInitScript((data) => localStorage.setItem('annual-lottery:data', data), seedGroups(counts));
    await page.goto(pathToFileURL(path.join(work, 'index.html')).href);
    await page.getByRole('button', { name: '开始抽奖' }).click({ timeout: 15000 });
    await page.getByRole('button', { name: '进入' }).click();
    const result = await page.getByTestId('overview').evaluate((root) => {
      const scroller = root.querySelector('[data-testid=overview-list]'); // 导出按钮行在它上面
      const box = scroller.getBoundingClientRect();
      const cards = [...root.querySelectorAll('li')];
      return {
        count: cards.length,
        outside: cards.filter((c) => { const r = c.getBoundingClientRect(); return r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1 || r.right > box.right + 1; }).length,
        overflow: scroller.scrollHeight - scroller.clientHeight,
      };
    });
    const label = `分组总览 ${size.join('×')} [${counts.join(',')}]`;
    if (result.count !== counts.reduce((a, b) => a + b, 0)) failures.push(`${label} 少了卡片`);
    if (result.outside || result.overflow > 1) failures.push(`${label} 放不下一屏（框外 ${result.outside}，超出 ${result.overflow}px）`);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `group-${index}.png`) });
    await context.close();
  }
  assert.deepEqual(failures, []);
  console.log('board ok');
} finally {
  rmSync(work, { recursive: true, force: true });
}
