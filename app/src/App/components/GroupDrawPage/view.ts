import { nextItem } from '../../../domain/groups';
import type { Phase } from '../../../domain/phase';
import { activeRecords, eligiblePool, participants } from '../../../domain/progress';
import type { DrawRecord, GroupActivity, Roster } from '../../../domain/types';
import type { StagePerson } from '../../../stage/controller';
import type { HeaderText } from '../../shared/RoundHeader';

export function wallPool(activity: GroupActivity, records: DrawRecord[] = activity.records): StagePerson[] {
  return activity.roster ? eligiblePool(activity.roster, records).map(({ name }) => ({ name })) : [];
}

export function wallReveal(activity: GroupActivity, record: DrawRecord) {
  const pool = wallPool(activity, activity.records.filter((r) => r.id !== record.id));
  const winners = record.winners.map(({ name }) => ({ name }));
  const present = new Set(pool.map((p) => p.name));
  return { pool: [...pool, ...winners.filter((w) => !present.has(w.name))], winners };
}

const line = (roster: Roster | null, before: DrawRecord[], count: number, rest: boolean, index: number, total: number) =>
  `本组 ${count} 人${rest ? '（剩余全部）' : ''} · 池中 ${roster ? eligiblePool(roster, before).length : 0} 人 · 第 ${index + 1} / ${total} 项`;

export function groupHeader(activity: GroupActivity, phase: Phase): HeaderText {
  const upcoming = nextItem(activity);
  const records = activeRecords(activity.records);
  const record = records.at(-1);
  const total = activity.items.length;
  if ((phase === 'revealing' || phase === 'revealed') && record) {
    const index = activity.items.findIndex((i) => i.id === record.prizeId);
    return {
      prizeName: record.prizeName,
      prizeItem: record.prizeItem,
      line: line(activity.roster, records.slice(0, -1), record.winners.length, activity.items[index]?.count === 'rest', index, total),
      nextLine: upcoming ? `下一项：${upcoming.item.name}` : '这是最后一项',
    };
  }
  if (phase === 'finished' || !upcoming) {
    const people = activity.roster ? participants(activity.roster).length : 0;
    return { prizeName: '抽奖结果', prizeItem: '', line: `共 ${people} 人 · ${records.length} 组`, nextLine: '' };
  }
  const after = activity.items[upcoming.index + 1];
  return {
    prizeName: upcoming.item.name,
    prizeItem: upcoming.item.note,
    line: line(activity.roster, activity.records, upcoming.count, upcoming.item.count === 'rest', upcoming.index, total),
    nextLine: after ? `下一项：${after.name}` : '这是最后一项',
  };
}
