import { cryptoUint32, pickWinners, randomIndex, type RandomUint32 } from './draw';
import { activeRecords, eligiblePool } from './progress';
import type { DrawRecord, GroupActivity, GroupItem, Result } from './types';

export const DEFAULT_ITEMS: GroupItem[] = [
  { id: 'g1', name: '第一组', note: '', count: 30 },
  { id: 'g2', name: '第二组', note: '', count: 30 },
  { id: 'g3', name: '第三组', note: '', count: 'rest' },
];

export function validateItems(items: GroupItem[], participantCount: number) {
  const errors = new Set<string>();
  const warnings: string[] = [];
  if (!items.length) errors.add('至少需要一项');
  let fixed = 0;
  items.forEach((item, i) => {
    const label = `“${item.name.trim()}”`;
    if (!item.name.trim()) errors.add('有分组没有填写名称');
    if (item.count === 'rest') {
      if (i !== items.length - 1) errors.add('只有最后一项可以选“剩余全部”');
    } else if (!Number.isInteger(item.count) || item.count <= 0) errors.add(`${label}人数须为正整数`);
    else fixed += item.count;
  });
  if (fixed > participantCount) errors.add(`固定人数之和 ${fixed} 超过参与人数 ${participantCount}`);
  const last = items.at(-1);
  if (!errors.size && last?.count === 'rest' && fixed === participantCount) {
    warnings.push(`固定人数之和等于参与人数，“${last.name}”将没有人可抽`);
  }
  return { errors: [...errors], warnings };
}

/** 第一个还没有记录的项；池空了就没有下一项。 */
export function nextItem(activity: GroupActivity): { item: GroupItem; index: number; count: number } | null {
  if (!activity.roster) return null;
  const pool = eligiblePool(activity.roster, activity.records).length;
  const records = activeRecords(activity.records);
  const index = activity.items.findIndex((item) => !records.some((r) => r.prizeId === item.id));
  if (index < 0 || !pool) return null;
  const item = activity.items[index];
  return { item, index, count: item.count === 'rest' ? pool : Math.min(item.count, pool) };
}

export function createGroupRecord(activity: GroupActivity, now: Date, next: RandomUint32 = cryptoUint32): DrawRecord | null {
  const plan = nextItem(activity);
  if (!plan || !activity.roster) return null;
  const labels = new Map(activity.roster.groups.map((g) => [g.id, g.label]));
  return {
    id: `${now.getTime()}-${randomIndex(1_000_000, next)}`,
    kind: 'round',
    prizeId: plan.item.id,
    prizeName: plan.item.name,
    prizeItem: plan.item.note,
    roundNo: 1,
    winners: pickWinners(eligiblePool(activity.roster, activity.records), plan.count, next).map((p) => ({
      name: p.name, groupLabel: labels.get(p.groupId) ?? '', status: 'valid',
    })),
    drawnAt: now.toISOString(),
  };
}

/** 撤销最近一项：记录保留并标记，这批人回到奖池。撤到全空等同重来，加抽项一并移除（与清空记录一致）。 */
export function undoLast(activity: GroupActivity): Result<{ activity: GroupActivity; record: DrawRecord }> {
  const record = activeRecords(activity.records).at(-1);
  if (!record) return { ok: false, error: '没有可以撤销的项。' };
  const records = activity.records.map((r) => (r === record ? { ...r, undone: true } : r));
  const items = activeRecords(records).length ? activity.items : activity.items.filter((i) => !i.extra);
  return { ok: true, activity: { ...activity, items, records }, record };
}

/** 各项已抽出的人（按配置顺序），总览、名单面板和导出共用。 */
export function groupResults(activity: GroupActivity) {
  return activity.items.flatMap((item) => {
    const records = activeRecords(activity.records).filter((r) => r.prizeId === item.id);
    const winners = records.flatMap((r) => r.winners.filter((w) => w.status === 'valid').map((w) => ({ ...w, drawnAt: r.drawnAt })));
    return winners.length ? [{ id: item.id, name: item.name, note: item.note, names: winners.map((w) => w.name), winners }] : [];
  });
}
