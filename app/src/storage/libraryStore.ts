import { createRoundRecord, type RandomUint32 } from '../domain/draw';
import { createGroupRecord } from '../domain/groups';
import { isAppearance } from '../domain/appearance';
import { emptyLibrary, migrateLegacy, toAppData } from '../domain/library';
import { normalizeOrder } from '../domain/prizes';
import type { Activity, DrawRecord, Library, Result } from '../domain/types';
import { CORRUPT, FAILED, FORBIDDEN, parseData, STALE, STORAGE_KEY, type KeyValueStore } from './appStore';
import type { DurableStore } from './durable';

export const BACKUP_KEY = 'annual-lottery:data:v1-backup';

function validActivity(a: any): boolean {
  const roster = a?.roster === null || (Array.isArray(a?.roster?.groups) && Array.isArray(a?.roster?.people));
  const rules = a?.type === 'prize' ? Array.isArray(a.prizes) : a?.type === 'group' && Array.isArray(a.items);
  return typeof a?.id === 'string' && typeof a.name === 'string' && roster && rules && Array.isArray(a.records);
}

/** 接受版本 2；版本 1 就地转换（rev 保持）。无法识别返回 null。 */
export function parseLibrary(raw: string): Library | null {
  const legacy = parseData(raw);
  if (legacy) return migrateLegacy(legacy);
  try {
    const d = JSON.parse(raw);
    const valid =
      d?.version === 2 && typeof d.rev === 'number' && (d.openId === null || typeof d.openId === 'string') &&
      Array.isArray(d.activities) && d.activities.every(validActivity);
    if (!valid) return null;
    const { settings, ...library } = d as Library;
    return {
      ...library,
      ...(isAppearance(settings) ? { settings } : {}), // 外观读不懂就用默认，不影响抽奖内容
      activities: library.activities.map((a) => (a.type === 'prize' ? { ...a, prizes: normalizeOrder(a.prizes) } : a)),
    };
  } catch {
    return null;
  }
}

export type LoadLibrary = { ok: true; library: Library } | { ok: false; error: string; raw: string | null };

export function loadLibrary(store: KeyValueStore | null): LoadLibrary {
  if (!store) return { ok: false, error: FORBIDDEN, raw: null };
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { ok: false, error: FORBIDDEN, raw: null };
  }
  if (raw === null) return { ok: true, library: emptyLibrary() };
  const library = parseLibrary(raw);
  return library ? { ok: true, library } : { ok: false, error: CORRUPT, raw };
}

/** next.rev 必须等于已存的 rev；覆盖旧版本数据前先另存一份。 */
export function saveLibrary(store: KeyValueStore | null, next: Library): Result<{ library: Library }> {
  const current = loadLibrary(store);
  if (!store || !current.ok) return { ok: false, error: current.ok ? FORBIDDEN : current.error };
  try {
    const previous = store.getItem(STORAGE_KEY);
    if (previous !== null && current.library.rev !== next.rev) return { ok: false, error: STALE };
    if (previous !== null && parseData(previous)) store.setItem(BACKUP_KEY, previous);
    const library = { ...next, rev: next.rev + 1 };
    const text = JSON.stringify(library);
    store.setItem(STORAGE_KEY, text);
    return store.getItem(STORAGE_KEY) === text ? { ok: true, library } : { ok: false, error: FAILED };
  } catch {
    return { ok: false, error: FAILED };
  }
}

export type OpenResult = { ok: true } | { ok: false; error: string; raw: string | null };

/** 打开页面时：备份比本地新就恢复（上次异常退出没刷盘），然后把旧版本数据升级。 */
export async function openStorage(store: KeyValueStore | null, durable: DurableStore | null): Promise<OpenResult> {
  const forbidden: OpenResult = { ok: false, error: FORBIDDEN, raw: null };
  if (!store || !durable) return forbidden;
  try {
    const saved = await durable.read();
    const local = loadLibrary(store);
    if (!local.ok) return { ok: true }; // 本地数据有问题时不覆盖，由页面报错
    if (saved !== null) {
      const missing = store.getItem(STORAGE_KEY) === null;
      const backup = parseLibrary(saved);
      if (!backup && missing) return { ok: false, error: CORRUPT, raw: saved };
      if (backup && (missing || backup.rev > local.library.rev)) store.setItem(STORAGE_KEY, saved);
    }
    const raw = store.getItem(STORAGE_KEY);
    if (raw !== null && parseData(raw)) {
      const upgraded = saveLibrary(store, parseLibrary(raw)!);
      if (!upgraded.ok) return { ok: false, error: upgraded.error, raw };
      await durable.write(JSON.stringify(upgraded.library));
    }
    return { ok: true };
  } catch {
    return forbidden;
  }
}

export const replaceActivity = (library: Library, next: Activity): Library => ({
  ...library, activities: library.activities.map((a) => (a.id === next.id ? next : a)),
});

/** 先写入记录，写入成功才算抽出。 */
export function commitDraw(
  store: KeyValueStore | null, library: Library, activityId: string, now: Date, next?: RandomUint32,
): Result<{ library: Library; record: DrawRecord }> {
  const activity = library.activities.find((a) => a.id === activityId);
  const record = activity && (activity.type === 'prize' ? createRoundRecord(toAppData(activity, library.rev), now, next) : createGroupRecord(activity, now, next));
  if (!activity || !record) return { ok: false, error: '没有可以抽的项。' };
  const saved = saveLibrary(store, replaceActivity(library, { ...activity, records: [...activity.records, record] }));
  return saved.ok ? { ok: true, library: saved.library, record } : saved;
}
