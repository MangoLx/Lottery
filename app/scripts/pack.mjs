// 打包交付 ZIP：网页（html / css / js）、使用说明、虚构姓名示例名单
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import * as XLSX from 'xlsx';
import { zipPath } from './release.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GROUPS = [['示例甲组', 0, 28], ['示例乙组', 2, 12], ['示例丙组', 5, 54]];

function sampleRoster() {
  const rows = Array.from({ length: 55 }, () => Array(6).fill(''));
  GROUPS.forEach(([title, col, size], g) => {
    rows[0][col] = title;
    for (let i = 1; i <= size; i++) rows[i][col] = `${'甲乙丙'[g]}同事${String(i).padStart(2, '0')}`;
  });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Sheet1');
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }));
}

const zip = zipSync({
  ...Object.fromEntries(
    ['index.html', 'assets/app.css', 'assets/app.js'].map((name) => [name, new Uint8Array(readFileSync(path.join(root, 'dist', name)))]),
  ),
  // 带 BOM，Windows 记事本才能正确显示
  '使用说明.txt': strToU8('﻿' + readFileSync(path.join(root, 'delivery/使用说明.txt'), 'utf8').replace(/\r?\n/g, '\r\n')),
  '示例名单.xlsx': sampleRoster(),
});
mkdirSync(path.join(root, 'release'), { recursive: true });
writeFileSync(zipPath, zip);
console.log(`已生成 ${zipPath}（${(zip.length / 1024).toFixed(0)} KB）`);
