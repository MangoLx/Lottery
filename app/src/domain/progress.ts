import type { AppData, DrawRecord, Person, Prize, Roster, RoundPlan } from './types';

export function participants(roster: Roster): Person[] {
  const enabled = new Set(roster.groups.filter((g) => g.enabled).map((g) => g.id));
  return roster.people.filter((p) => enabled.has(p.groupId));
}

/** 撤销过的记录不算数。 */
export const activeRecords = (records: DrawRecord[]) => records.filter((r) => !r.undone);

const winnersOf = (records: DrawRecord[]) => activeRecords(records).flatMap((r) => r.winners);

export function drawnCount(records: DrawRecord[], prizeId: string): number {
  return winnersOf(records.filter((r) => r.prizeId === prizeId && r.kind === 'round')).length;
}

export function validCount(records: DrawRecord[], prizeId: string): number {
  return winnersOf(records.filter((r) => r.prizeId === prizeId)).filter((w) => w.status === 'valid').length;
}

/** 记录里出现过的人（含作废）都不再进奖池。 */
export function eligiblePool(roster: Roster, records: DrawRecord[]): Person[] {
  const used = new Set(winnersOf(records).map((w) => w.name));
  return participants(roster).filter((p) => !used.has(p.name));
}

function planFor(prizes: Prize[], records: DrawRecord[], drawn: (prize: Prize) => number, poolSize: number): RoundPlan | null {
  if (poolSize <= 0) return null;
  const prize = prizes.find((p) => drawn(p) < p.total); // 按列表从上到下
  if (!prize) return null;
  const done = drawn(prize);
  const roundNo = records.filter((r) => r.prizeId === prize.id && r.kind === 'round').length + 1;
  return {
    prize,
    roundNo,
    roundsTotal: roundNo - 1 + Math.ceil((prize.total - done) / prize.perRound),
    count: Math.min(prize.perRound, prize.total - done, poolSize),
  };
}

/** 进度完全由记录推算，不单独保存指针。 */
export function nextRound(data: AppData): RoundPlan | null {
  if (!data.roster) return null;
  return planFor(data.prizes, data.records, (p) => drawnCount(data.records, p.id), eligiblePool(data.roster, data.records).length);
}

/** 假设 plan 这一轮已经抽完，再下一轮是什么。 */
export function roundAfter(data: AppData, plan: RoundPlan): RoundPlan | null {
  if (!data.roster) return null;
  const pretend: DrawRecord = {
    id: 'preview', kind: 'round', prizeId: plan.prize.id, prizeName: plan.prize.name, prizeItem: plan.prize.item,
    roundNo: plan.roundNo, drawnAt: '',
    winners: Array.from({ length: plan.count }, () => ({ name: '', groupLabel: '', status: 'valid' as const })),
  };
  const records = [...data.records, pretend];
  const poolSize = eligiblePool(data.roster, data.records).length - plan.count;
  return planFor(data.prizes, records, (p) => drawnCount(records, p.id), poolSize);
}

/** 压轴奖项（加长动画）= 最后一个原有奖项；加抽项不抢这个位置。 */
export function isTopPrize(prizes: Prize[], prizeId: string): boolean {
  return prizes.filter((p) => !p.extra).at(-1)?.id === prizeId;
}
