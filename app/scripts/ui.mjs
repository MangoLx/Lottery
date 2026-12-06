// 端到端脚本共用的页面操作
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const pageUrl = (dir) => pathToFileURL(path.join(dir, 'index.html')).href;
export const button = (page, name) => page.getByRole('button', { name, exact: true });
export const library = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('annual-lottery:data') ?? '{"activities":[]}'));
export const activity = async (page, name) => (await library(page)).activities.find((a) => a.name === name);
export const names = (records) => records.flatMap((r) => r.winners.map((w) => w.name));
export const card = (page, name) => page.getByRole('article', { name, exact: true });

/** 弹窗必须浮在视口正中，不能掉进页面内容里 */
export async function assertCentered(page) {
  const box = await page.getByRole('dialog').boundingBox();
  const view = page.viewportSize();
  assert.ok(Math.abs(box.x + box.width / 2 - view.width / 2) < 40 && Math.abs(box.y + box.height / 2 - view.height / 2) < 40,
    `弹窗没有居中：中心 (${Math.round(box.x + box.width / 2)}, ${Math.round(box.y + box.height / 2)})`);
}

export async function createActivity(page, name, typeLabel) {
  await button(page, '新建抽奖').click();
  await assertCentered(page);
  await page.getByRole('dialog').getByLabel('抽奖名称').fill(name);
  await page.getByLabel(typeLabel).check();
  await button(page, '确定').click();
}

export async function importSample(page, dir) {
  await page.getByLabel('选择名单文件').setInputFiles(path.join(dir, '示例名单.xlsx'));
  await page.getByText('导入结果：共 94 人').waitFor();
  await button(page, '确认导入').click();
}

export async function startAndStop(page) {
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
}
