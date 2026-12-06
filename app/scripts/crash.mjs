// 强杀测试：揭晓出名字后直接 SIGKILL 整个浏览器，重开后记录必须还在
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { extractZip } from './release.mjs';
import { activity, button, createActivity, importSample, names, startAndStop } from './ui.mjs';

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(path.join(tmpdir(), 'lottery-crash-'));
extractZip(work);
const profile = path.join(work, 'profile');
const portFile = path.join(profile, 'DevToolsActivePort');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let child;

async function launch() {
  rmSync(portFile, { force: true });
  child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1280,720', pathToFileURL(path.join(work, 'index.html')).href], { detached: true, stdio: 'ignore' });
  for (let i = 0; i < 100 && !(existsSync(portFile) && readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${readFileSync(portFile, 'utf8').split('\n')[0]}`);
  const page = browser.contexts()[0].pages()[0];
  await page.setViewportSize({ width: 1280, height: 720 });
  return page;
}

async function kill() {
  const gone = new Promise((r) => child.once('exit', r));
  process.kill(-child.pid, 'SIGKILL');
  await gone;
  await sleep(1000);
}

try {
  let page = await launch();
  await button(page, '开始抽奖').click();
  await createActivity(page, '游戏分组', '分组抽奖');
  await importSample(page, work);
  await button(page, '开始抽奖').click();
  const drawn = async () => names((await activity(page, '游戏分组')).records);

  for (const [round, expected] of [[1, 30], [2, 60]]) {
    if (round > 1) {
      await page.keyboard.press('Space'); // 下一项
      await button(page, '开始').waitFor();
    }
    await startAndStop(page);
    await page.waitForTimeout(2600); // 名字已经跃到台前
    const revealed = await drawn();
    assert.equal(revealed.length, expected, `第 ${round} 项停下后应有 ${expected} 人`);

    await kill();
    page = await launch();
    await button(page, '下一项')
      .waitFor({ timeout: 15000 })
      .catch(async () => {
        const left = (await drawn().catch(() => [])).length;
        const heading = (await page.locator('h1').first().innerText()).trim();
        throw new Error(`第 ${round} 项强杀后没有恢复：剩 ${left} 人，页面停在“${heading}”`);
      });
    assert.deepEqual(await drawn(), revealed, `第 ${round} 项强杀后记录丢失或改变`);
  }
  console.log('crash ok');
} finally {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {}
  await sleep(500);
  rmSync(work, { recursive: true, force: true });
}
