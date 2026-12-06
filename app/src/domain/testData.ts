// 仅供测试：虚构名单与记录
import { DEFAULT_ITEMS } from './groups';
import { DEFAULT_PRIZES } from './prizes';
import type { AppData, DrawRecord, GroupActivity, GroupItem, Prize, PrizeActivity, Roster, RoundPlan } from './types';

export function makeRoster(count: number): Roster {
  return {
    groups: [{ id: 'g0', header: '甲组', label: '甲组', enabled: true }],
    people: Array.from({ length: count }, (_, i) => ({ name: `测试员${i + 1}`, groupId: 'g0' })),
  };
}

export function makeData(count: number, prizes: Prize[] = DEFAULT_PRIZES, records: DrawRecord[] = []): AppData {
  return { version: 1, rev: 0, title: '年会抽奖', roster: makeRoster(count), prizes, records };
}

export function makePrize(id: string, total: number, perRound: number, name = id): Prize {
  return { id, name, item: '', total, perRound };
}

export function makeRecord(prize: Prize, names: string[], extra: Partial<DrawRecord> = {}): DrawRecord {
  return {
    id: `${prize.id}-${names.join('-')}`,
    kind: 'round',
    prizeId: prize.id,
    prizeName: prize.name,
    prizeItem: prize.item,
    roundNo: 1,
    winners: names.map((name) => ({ name, groupLabel: '甲组', status: 'valid' })),
    drawnAt: '2027-01-01T00:00:00.000Z',
    ...extra,
  };
}

/** 按轮次计划取池子里靠前的人记一条记录 */
export function applyPlan(data: AppData, plan: RoundPlan, pool: { name: string }[]): AppData {
  const names = pool.slice(0, plan.count).map((p) => p.name);
  return { ...data, records: [...data.records, makeRecord(plan.prize, names, { roundNo: plan.roundNo })] };
}

export function makeItem(id: string, count: number | 'rest', name = id, note = ''): GroupItem {
  return { id, name, note, count };
}

export function makeGroup(count: number, items: GroupItem[] = DEFAULT_ITEMS.map((i) => ({ ...i })), records: DrawRecord[] = []): GroupActivity {
  return { id: 'g', type: 'group', name: '游戏分组', createdAt: '', roster: makeRoster(count), items, records };
}

export function makePrizeActivity(count: number, prizes: Prize[] = DEFAULT_PRIZES.map((p) => ({ ...p })), records: DrawRecord[] = []): PrizeActivity {
  return { id: 'a', type: 'prize', name: '年会抽奖', createdAt: '', roster: makeRoster(count), prizes, records };
}
