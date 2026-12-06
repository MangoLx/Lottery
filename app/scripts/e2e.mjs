// 端到端：在解压出的交付包上用本机 Chrome 以 file:// 跑完整流程
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';
import * as XLSX from 'xlsx';
import { extractZip } from './release.mjs';
import { activity, assertCentered, button, card, createActivity, importSample, names, pageUrl, startAndStop } from './ui.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rosterArg = process.argv.indexOf('--roster');
const roster = rosterArg > 0 ? process.argv[rosterArg + 1] : null;
if (roster && !existsSync(roster)) {
  console.error(`找不到名单文件：${roster}`);
  process.exit(1);
}

const work = mkdtempSync(path.join(tmpdir(), 'lottery-e2e-'));
assert.deepEqual(extractZip(work).sort(), ['index.html', 'assets/app.css', 'assets/app.js', '使用说明.txt', '示例名单.xlsx'].sort());
const problems = [];
let context;

async function open() {
  context = await chromium.launchPersistentContext(path.join(work, 'profile'), { channel: 'chrome', viewport: { width: 1280, height: 720 } });
  const page = context.pages()[0] ?? (await context.newPage());
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`network: ${r.url()}`); });
  await context.setOffline(true);
  await page.goto(pageUrl(work));
  return page;
}

try {
  let page = await open();
  await page.getByRole('heading', { name: '幸运抽奖' }).waitFor();
  if (!roster) {
    // 外观设置：改标题并上传 Logo，抽奖画面应带上
    const logo = path.join(work, 'logo.png');
    writeFileSync(logo, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWMGqAAAAABJRU5ErkJggg==', 'base64'));
    await button(page, '外观设置').click();
    await page.getByLabel('主标题').fill('周年庆典');
    await page.getByLabel('上传 Logo').setInputFiles(logo);
    await page.getByRole('img', { name: 'Logo 预览' }).waitFor();
    await button(page, '保存').click();
    await page.getByRole('heading', { name: '周年庆典' }).waitFor();
  }
  await button(page, '开始抽奖').click();
  await createActivity(page, '游戏分组', '分组抽奖');

  if (roster) {
    // 只做导入核对：不确认、不保存、不打印姓名
    await page.getByLabel('选择名单文件').setInputFiles(roster);
    const total = (await page.getByText(/导入结果：共 \d+ 人/).innerText()).match(/\d+/)[0];
    const groups = (await page.locator('input[type=checkbox] + span').allInnerTexts()).map((t) => t.match(/(\d+) 人$/)[1]);
    console.log(`${total} 人：${groups.join(' / ')}`);
  } else {
    await importSample(page, work);
    await button(page, '开始抽奖').click();
    await page.getByRole('img', { name: 'Logo' }).waitFor();
    await startAndStop(page);
    await page.waitForTimeout(2300); // 跃出途中
    const first = (await activity(page, '游戏分组')).records;
    assert.equal(names(first).length, 30);
    await page.reload();
    await button(page, '下一项').waitFor({ timeout: 15000 });
    assert.deepEqual(names((await activity(page, '游戏分组')).records), names(first));

    await context.close();
    page = await open();
    await button(page, '下一项').waitFor({ timeout: 15000 });
    for (let i = 1; i < 3; i++) {
      await page.keyboard.press('Space');
      await button(page, '开始').waitFor();
      await startAndStop(page);
      await button(page, '下一项').or(button(page, '查看结果')).waitFor({ timeout: 25000 });
    }
    await page.keyboard.press('Space');
    const overview = page.getByTestId('overview');
    await overview.waitFor();
    const group = await activity(page, '游戏分组');
    assert.deepEqual(group.records.map((r) => r.winners.length), [30, 30, 34]);
    assert.equal(new Set(names(group.records)).size, 94);
    assert.equal(await overview.locator('li').count(), 94);
    assert.equal(await page.getByText(/示例[甲乙丙]组/).count(), 0, '对外画面不应出现来源分组');
    await page.screenshot({ path: path.join(root, 'release/e2e-overview.png') });

    // 名单面板、撤销最近一项、重抽、导出
    await button(page, '分组名单').click();
    const panel = page.getByRole('dialog', { name: '分组名单' });
    assert.equal(await panel.locator('li').count(), 94);
    await button(page, '撤销最近一项').click();
    await button(page, '确认').click();
    await button(page, '开始').waitFor();
    assert.deepEqual((await activity(page, '游戏分组')).records.map((r) => !!r.undone), [false, false, true]);
    await startAndStop(page);
    await button(page, '查看结果').waitFor({ timeout: 25000 });
    await page.keyboard.press('Space');
    await overview.waitFor();
    assert.equal(await overview.locator('li').count(), 94);
    const [groupDownload] = await Promise.all([page.waitForEvent('download'), button(page, '导出 Excel').click()]);
    assert.match(groupDownload.suggestedFilename(), /^游戏分组-分组名单-\d{8}-\d{4}\.xlsx$/);
    const groupBook = XLSX.read(readFileSync(await groupDownload.path()), { type: 'buffer' });
    const groupRows = XLSX.utils.sheet_to_json(groupBook.Sheets['分组名单'], { header: 1 });
    assert.equal(groupRows.length, 95);
    assert.equal(new Set(groupRows.slice(1).map((r) => r[3])).size, 94);

    // 第二个内容：奖项抽奖，复制名单、抽一轮、加抽、导出
    const frozen = JSON.stringify(await activity(page, '游戏分组'));
    await button(page, '返回管理').click();
    await createActivity(page, '年会大奖', '奖项抽奖');
    await page.getByLabel('从其他抽奖内容复制').selectOption({ label: '游戏分组' });
    await button(page, '确认导入').click();
    // 真实浏览器里拖动排序：把特等奖拖到最上面，保存后再拖回压轴位置
    const order = async () => (await activity(page, '年会大奖')).prizes.map((p) => p.name);
    await page.getByLabel('拖动第2行').dragTo(page.getByLabel('抽奖名称')); // 拖过头不能改名
    assert.equal(await page.getByLabel('抽奖名称').inputValue(), '年会大奖');
    await page.getByLabel('拖动第4行').dragTo(page.getByLabel('第1行名额'));
    await button(page, '保存设置').click();
    assert.deepEqual(await order(), ['特等奖', '三等奖', '二等奖', '一等奖']);
    await page.getByLabel('拖动第1行').dragTo(page.getByLabel('第4行名额'));
    await button(page, '保存设置').click();
    assert.deepEqual(await order(), ['三等奖', '二等奖', '一等奖', '特等奖']);
    await button(page, '开始抽奖').click();
    await startAndStop(page);
    await button(page, '下一轮').waitFor({ timeout: 25000 });
    await button(page, '中奖名单').click();
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, '导出 Excel').click()]);
    const book = XLSX.read(readFileSync(await download.path()), { type: 'buffer' });
    assert.equal(XLSX.utils.sheet_to_json(book.Sheets['中奖名单'], { header: 1 }).length, 6);
    await button(page, '关闭').click();
    await button(page, '设置').click();
    await page.getByLabel('加抽奖项名').fill('三等奖补抽');
    await button(page, '加抽').click();
    await assertCentered(page);
    await button(page, '确认').click();
    const prize = await activity(page, '年会大奖');
    assert.equal(prize.prizes.at(-1).name, '三等奖补抽');
    assert.equal(prize.records.length, 1);
    assert.equal(JSON.stringify(await activity(page, '游戏分组')), frozen, '另一个内容被改动');

    await button(page, '返回管理').click();
    await card(page, '游戏分组').getByRole('button', { name: '进入' }).click();
    await page.getByTestId('overview').waitFor();
    console.log('e2e ok');
  }
  assert.deepEqual(problems, []);
} finally {
  await context?.close().catch(() => {});
  rmSync(work, { recursive: true, force: true });
}
