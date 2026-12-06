import { MAX_PER_ROUND } from './prizes';
import { activeRecords, eligiblePool } from './progress';
import type { Activity, GroupActivity, GroupItem, PrizeActivity, Result } from './types';

export const POOL_EMPTY = '奖池已没有人，无法加抽。';

export const poolLeft = (a: Activity) => (a.roster ? eligiblePool(a.roster, a.records).length : 0);

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;
const extraId = (count: number) => `x-${Date.now()}-${count}`;
const fail = (error: string) => ({ ok: false as const, error });

export function appendPrize(
  a: PrizeActivity,
  input: { name: string; item: string; total: number; perRound: number },
): Result<{ activity: PrizeActivity }> {
  const name = input.name.trim();
  if (!name) return fail('名称不能为空');
  if (!isPositiveInt(input.total)) return fail('名额须为正整数');
  if (!isPositiveInt(input.perRound) || input.perRound > MAX_PER_ROUND) return fail('每轮人数须为 1～5');
  if (!poolLeft(a)) return fail(POOL_EMPTY);
  const prize = { id: extraId(a.prizes.length), name, item: input.item.trim(), total: input.total, perRound: input.perRound, extra: true };
  return { ok: true, activity: { ...a, prizes: [...a.prizes, prize] } };
}

export function appendItem(
  a: GroupActivity,
  input: { name: string; note: string; count: number | 'rest' },
): Result<{ activity: GroupActivity }> {
  const name = input.name.trim();
  if (!name) return fail('名称不能为空');
  if (input.count !== 'rest' && !isPositiveInt(input.count)) return fail('人数须为正整数');
  if (!poolLeft(a)) return fail(POOL_EMPTY);
  const last = a.items.at(-1);
  const restPending = last?.count === 'rest' && !activeRecords(a.records).some((r) => r.prizeId === last.id);
  if (restPending && input.count === 'rest') return fail('已有“剩余全部”，请填写人数。');
  const item: GroupItem = { id: extraId(a.items.length), name, note: input.note.trim(), count: input.count, extra: true };
  const items = restPending ? [...a.items.slice(0, -1), item, last!] : [...a.items, item];
  return { ok: true, activity: { ...a, items } };
}
