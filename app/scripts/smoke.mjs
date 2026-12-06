// 冒烟：构建产物是分开的 html / css / js，且在 file:// 下能打开、样式生效、无错误、不请求网络
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const files = readdirSync(dist, { recursive: true }).filter((f) => statSync(path.join(dist, f)).isFile()).sort();
assert.deepEqual(files, ['assets/app.css', 'assets/app.js', 'index.html']);

const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
assert.ok(html.length < 2000, `index.html 应只是入口，实际 ${html.length} 字符`);
const scriptKb = statSync(path.join(dist, 'assets/app.js')).size / 1024;
assert.ok(scriptKb < 800, `脚本应小于 800 KB（不带旧版编码表），实际 ${scriptKb.toFixed(0)} KB`);
// file:// 下带这两个属性的资源会被浏览器按跨域拦掉
assert.doesNotMatch(html, /type="module"|crossorigin/);

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`network: ${r.url()}`); });
  await page.goto(pathToFileURL(path.join(dist, 'index.html')).href);
  await page.getByRole('heading', { name: '幸运抽奖' }).waitFor({ timeout: 5000 });
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(67, 4, 15)', '样式表没有生效');
  assert.deepEqual(problems, []);
  console.log('smoke ok');
} finally {
  await browser.close();
}
