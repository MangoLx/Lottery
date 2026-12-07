// 版面检查：页头不重叠且 Logo 够大、主标题一行、主按钮文字居中、禁用按钮看得出来
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { extractZip } from './release.mjs';
import { button, pageUrl } from './ui.mjs';

const work = mkdtempSync(path.join(tmpdir(), 'lottery-layout-'));
extractZip(work);
const names = Array.from({ length: 20 }, (_, i) => `测试员${i + 1}`);
const roster = { groups: [{ id: 'g0', header: '甲组', label: '甲组', enabled: true }], people: names.map((name) => ({ name, groupId: 'g0' })) };
const svg = (w, h) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#ffd98a"/></svg>`).toString('base64');
const lib = ({ activity = '抽奖', prize = '三等奖', title = '幸运抽奖', logo = svg(300, 100), openId = null, item = '奖品', records = [] }) => JSON.stringify({
  version: 2, rev: 1, openId, settings: { title, tagline: '好运常在', subtitle: '', logo },
  activities: [{ id: 'a', type: 'prize', name: activity, createdAt: '', roster, prizes: [{ id: 'p', name: prize, item, total: 5, perRound: 5 }], records }],
});
const failures = [];
const browser = await chromium.launch({ channel: 'chrome' });

async function open(size, data) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
  const page = await context.newPage();
  await page.addInitScript((d) => localStorage.setItem('annual-lottery:data', d), data);
  await page.goto(pageUrl(work));
  await page.waitForTimeout(500);
  return { context, page };
}

try {
  for (const size of [[1280, 720], [1920, 1080]]) {
    for (const [label, options] of [
      ['短名称+3:1 Logo', {}],
      ['短名称+4:1 Logo', { logo: svg(400, 100) }],
      ['20 字奖项名', { prize: '二〇二七年度董事长特别奖励的超级幸运大奖', activity: '周年庆幸运抽奖活动' }],
      ['很长的活动名', { activity: '这是一个非常非常长的抽奖活动名称'.repeat(4), prize: '十二个字的超长特别大奖项', item: '价值不菲的超级豪华环球旅行大礼包两人同行含全程机票住宿' }],
    ]) {
      const { context, page } = await open(size, lib({ ...options, openId: 'a' }));
      const result = await page.evaluate(() => {
        const rect = (el) => el.getBoundingClientRect();
        const logo = document.querySelector('header img');
        const brand = rect(logo.parentElement);
        const title = rect(document.querySelector('header h1'));
        const header = rect(document.querySelector('header'));
        const overlap = brand.right > title.left + 1 && brand.left < title.right - 1 && brand.bottom > title.top + 1 && brand.top < title.bottom - 1;
        const parts = [...document.querySelector('header').children].filter((el) => el !== logo.parentElement).map(rect);
        const contentOut = parts.some((r) => r.top < -1 || r.bottom > header.bottom + 1);
        return { contentOut, logoH: rect(logo).height, overlap, brandBelow: brand.bottom - header.bottom, titleOut: title.left < -1 || title.right > innerWidth + 1 || title.bottom > header.bottom + 1 };
      });
      const where = `${size.join('×')} ${label}`;
      if (result.logoH < size[1] * 0.06) failures.push(`${where}：Logo 只有 ${Math.round(result.logoH)}px 高`);
      if (result.overlap) failures.push(`${where}：标题压住左上角`);
      if (result.brandBelow > 1) failures.push(`${where}：左上角超出页头 ${Math.round(result.brandBelow)}px`);
      if (result.titleOut) failures.push(`${where}：标题超出页头`);
      if (result.contentOut) failures.push(`${where}：页头内容超出页头`);
      await context.close();
    }

    const { context, page } = await open(size, lib({ title: '一二三四五六七八九十甲乙' }));
    const home = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const style = getComputedStyle(h1);
      const buttons = [...document.querySelectorAll('nav button')].map((b) => parseFloat(getComputedStyle(b).paddingLeft) - parseFloat(getComputedStyle(b).paddingRight));
      return { lines: Math.round(h1.getBoundingClientRect().height / parseFloat(style.lineHeight)), wide: h1.getBoundingClientRect().right > innerWidth, buttons };
    });
    if (home.lines !== 1 || home.wide) failures.push(`${size.join('×')} 12 字主标题占 ${home.lines} 行`);
    if (home.buttons.some((d) => d < 0 || d > 5)) failures.push(`${size.join('×')} 主页按钮文字不居中（左右内边距差 ${home.buttons.join('/')}）`);

    await button(page, '开始抽奖').click();
    await button(page, '新建抽奖').click();
    await page.getByRole('dialog').getByLabel('抽奖名称').fill('x');
    await button(page, '确定').click();
    await page.getByLabel('从其他抽奖内容复制').selectOption({ label: '抽奖' });
    await page.getByLabel('启用 甲组').uncheck();
    const opacity = Number(await button(page, '确认导入').evaluate((b) => getComputedStyle(b).opacity));
    if (opacity > 0.6) failures.push(`${size.join('×')} 禁用的“确认导入”看起来和可用时一样`);
    await context.close();

    // 榜单上的中奖姓名用深色底，投屏时比大面积红渐变更清楚
    const done = [{ id: 'r', kind: 'round', prizeId: 'p', prizeName: '三等奖', prizeItem: '', roundNo: 1, drawnAt: '', winners: names.slice(0, 5).map((name) => ({ name, groupLabel: '甲组', status: 'valid' })) }];
    const board = await open(size, lib({ records: done }));
    await button(board.page, '开始抽奖').click();
    await button(board.page, '进入').click();
    const card = await board.page.getByTestId('board').locator('li').first().evaluate((li) => {
      const style = getComputedStyle(li);
      const [r, g, b] = style.backgroundColor.match(/[\d.]+/g).map(Number);
      return { image: style.backgroundImage, red: r, green: g, blue: b };
    });
    if (card.image !== 'none' || card.red > 70 || card.green > 20 || card.blue > 25) failures.push(`${size.join('×')} 榜单姓名底色不够深`);
    await board.context.close();
  }
  assert.deepEqual(failures, []);
  console.log('layout ok');
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}
