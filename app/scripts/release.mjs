// 交付包：路径（版本号取自 package.json）和解压
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { unzipSync } from 'fflate';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
export const zipPath = path.join(root, `release/幸运抽奖-v${version.split('.')[0]}.zip`);

/** 解压到 dir，返回包内文件名 */
export function extractZip(dir) {
  const entries = unzipSync(new Uint8Array(readFileSync(zipPath)));
  for (const [name, bytes] of Object.entries(entries)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), bytes);
  }
  return Object.keys(entries);
}
