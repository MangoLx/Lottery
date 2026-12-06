import { randomIndex } from './draw';
import { DEFAULT_ITEMS, nextItem } from './groups';
import { toAppData } from './library';
import { DEFAULT_PRIZES } from './prizes';
import { activeRecords, drawnCount, nextRound } from './progress';
import type { Activity, Result, Roster } from './types';

export const LOCKED = '抽奖已开始，只能加抽。';

const newId = (now: Date) => `a-${now.getTime()}-${randomIndex(1_000_000)}`;

export function createActivity(type: Activity['type'], name: string, now: Date): Activity {
  const base = { id: newId(now), name: name.trim(), createdAt: now.toISOString(), roster: null, records: [] };
  return type === 'prize'
    ? { ...base, type, prizes: DEFAULT_PRIZES.map((p) => ({ ...p })) }
    : { ...base, type, items: DEFAULT_ITEMS.map((i) => ({ ...i })) };
}

export const hasNext = (a: Activity) => (a.type === 'prize' ? !!nextRound(toAppData(a, 0)) : !!nextItem(a));

export type Status = 'idle' | 'running' | 'done';

export function activityStatus(a: Activity): Status {
  if (!activeRecords(a.records).length) return 'idle';
  return hasNext(a) ? 'running' : 'done';
}

export function statusText(a: Activity): string {
  const status = activityStatus(a);
  if (status === 'idle') return '未开始';
  if (status === 'done') return '已完成';
  if (a.type === 'group') return `进行中 ${activeRecords(a.records).length} / ${a.items.length}`;
  const done = activeRecords(a.records).filter((r) => r.kind === 'round').length;
  const left = a.prizes.reduce((sum, p) => sum + Math.ceil(Math.max(0, p.total - drawnCount(a.records, p.id)) / p.perRound), 0);
  return `进行中 ${done} / ${done + left}`;
}

export const copyRoster = (roster: Roster): Roster => structuredClone(roster);

/** 清空记录回到未开始。加抽是某一场的现场补救，一并移除，避免彩排的补抽带进正式场、抢走压轴。 */
export function clearActivity(a: Activity): Activity {
  const next = structuredClone(a);
  next.records = [];
  if (next.type === 'prize') next.prizes = next.prizes.filter((p) => !p.extra);
  else next.items = next.items.filter((i) => !i.extra);
  return next;
}

export const copyActivity = (a: Activity, now: Date): Activity => ({ ...clearActivity(a), id: newId(now), name: `${a.name}副本`, createdAt: now.toISOString() });

const config = (a: Activity) => JSON.stringify([a.type, a.name, a.roster, a.type === 'prize' ? a.prizes : a.items, a.records]);

/** 开始之后，配置只读。 */
export function applyEdit(current: Activity, next: Activity): Result<{ activity: Activity }> {
  if (current.type !== next.type) return { ok: false, error: '类型不能修改。' };
  if (activityStatus(current) !== 'idle' && config(current) !== config(next)) return { ok: false, error: LOCKED };
  return { ok: true, activity: next };
}
