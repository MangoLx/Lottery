// 存储公共部分，以及第一、二版数据格式的识别（升级用）
import type { AppData } from '../domain/types';

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const STORAGE_KEY = 'annual-lottery:data';

export const FORBIDDEN = '浏览器禁止保存数据，无法抽奖。请换用 Chrome 或 Edge，并关闭无痕模式。';
export const CORRUPT = '本机保存的数据无法读取，为避免覆盖已停止操作。';
export const FAILED = '保存失败，本次操作未生效。';
export const STALE = '数据已在另一个页面被修改，请刷新本页。';

export function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function parseData(raw: string): AppData | null {
  try {
    const d = JSON.parse(raw);
    const valid =
      d?.version === 1 && typeof d.rev === 'number' && typeof d.title === 'string' &&
      (d.roster === null || (Array.isArray(d.roster?.groups) && Array.isArray(d.roster?.people))) &&
      Array.isArray(d.prizes) && Array.isArray(d.records);
    return valid ? (d as AppData) : null;
  } catch {
    return null;
  }
}
