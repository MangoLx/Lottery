import { eligiblePool, nextRound } from './progress';
import type { AppData, DrawRecord } from './types';

export type RandomUint32 = () => number;

export const cryptoUint32: RandomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** 拒绝采样：丢掉会造成偏差的尾部值。 */
export function randomIndex(n: number, next: RandomUint32 = cryptoUint32): number {
  if (!Number.isInteger(n) || n <= 0) throw new Error(`randomIndex: n 必须为正整数，实际 ${n}`);
  const limit = Math.floor(0x100000000 / n) * n;
  let value = next();
  while (value >= limit) value = next();
  return value % n;
}

export function pickWinners<T>(pool: readonly T[], count: number, next: RandomUint32 = cryptoUint32): T[] {
  const rest = [...pool];
  const picked: T[] = [];
  while (picked.length < count && rest.length) picked.push(rest.splice(randomIndex(rest.length, next), 1)[0]);
  return picked;
}

export function createRoundRecord(data: AppData, now: Date, next: RandomUint32 = cryptoUint32): DrawRecord | null {
  const plan = nextRound(data);
  if (!plan || !data.roster) return null;
  const labels = new Map(data.roster.groups.map((g) => [g.id, g.label]));
  return {
    id: `${now.getTime()}-${randomIndex(1_000_000, next)}`,
    kind: 'round',
    prizeId: plan.prize.id,
    prizeName: plan.prize.name,
    prizeItem: plan.prize.item,
    roundNo: plan.roundNo,
    winners: pickWinners(eligiblePool(data.roster, data.records), plan.count, next).map((p) => ({
      name: p.name,
      groupLabel: labels.get(p.groupId) ?? '',
      status: 'valid',
    })),
    drawnAt: now.toISOString(),
  };
}
