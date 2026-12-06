// 升级：分别用第二版、第三版交付包抽一次，再用同一个浏览器目录打开新版，记录应完整可见
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { chromium } from 'playwright-core';
import { extractZip } from './release.mjs';
import { activity, button, card, createActivity, importSample, library, names, pageUrl, startAndStop } from './ui.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(path.join(tmpdir(), 'lottery-upgrade-'));
function unpack(zip, dir) {
  for (const [name, bytes] of Object.entries(unzipSync(new Uint8Array(readFileSync(path.join(root, 'release', zip)))))) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), bytes);
  }
  return dir;
}
const v2 = unpack('年会抽奖-v2.zip', path.join(work, 'v2'));
const v3 = unpack('年会抽奖-v3.zip', path.join(work, 'v3'));
const current = path.join(work, 'current');
mkdirSync(current, { recursive: true });
extractZip(current);

let context;
async function open(dir, profile) {
  context = await chromium.launchPersistentContext(path.join(work, profile), { channel: 'chrome', viewport: { width: 1280, height: 720 } });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(pageUrl(dir));
  return page;
}

try {
  // 第二版 → 当前版
  let page = await open(v2, 'from-v2');
  await importSample(page, v2);
  await button(page, '开始抽奖').click();
  await startAndStop(page);
  await button(page, '下一轮').waitFor({ timeout: 25000 });
  const before = names(await page.evaluate(() => JSON.parse(localStorage.getItem('annual-lottery:data')).records));
  assert.equal(before.length, 5);
  await context.close();

  page = await open(current, 'from-v2');
  await button(page, '开始抽奖').click();
  await card(page, '年会抽奖').getByText('进行中 1 / 10').waitFor();
  await card(page, '年会抽奖').getByRole('button', { name: '进入' }).click();
  await button(page, '下一轮').waitFor({ timeout: 15000 });
  const upgraded = await library(page);
  assert.equal(upgraded.version, 2);
  assert.deepEqual(names(upgraded.activities[0].records), before);
  assert.deepEqual(upgraded.activities[0].prizes.map((p) => [p.name, 'weight' in p]), [['三等奖', false], ['二等奖', false], ['一等奖', false], ['特等奖', false]]);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('annual-lottery:data:v1-backup')).version), 1);
  await context.close();

  // 第三版 → 当前版：停在抽奖画面退出，新版应直接回到那里
  page = await open(v3, 'from-v3');
  await button(page, '抽奖管理').click();
  await createActivity(page, '游戏分组', '分组抽奖');
  await importSample(page, v3);
  await button(page, '开始抽奖').click();
  await startAndStop(page);
  await button(page, '下一项').waitFor({ timeout: 25000 });
  const drawn = names((await activity(page, '游戏分组')).records);
  assert.equal(drawn.length, 30);
  await context.close();

  page = await open(current, 'from-v3');
  await button(page, '下一项').waitFor({ timeout: 15000 });
  assert.deepEqual(names((await activity(page, '游戏分组')).records), drawn);
  await button(page, '返回管理').click();
  await card(page, '游戏分组').getByText('进行中 1 / 3').waitFor();
  console.log('upgrade ok');
} finally {
  await context?.close().catch(() => {});
  rmSync(work, { recursive: true, force: true });
}
