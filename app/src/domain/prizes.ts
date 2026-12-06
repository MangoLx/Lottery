import type { DrawRecord, Prize } from './types';

export const DEFAULT_PRIZES: Prize[] = [
  { id: 'p3', name: '三等奖', item: '', total: 20, perRound: 5 },
  { id: 'p2', name: '二等奖', item: '', total: 10, perRound: 5 },
  { id: 'p1', name: '一等奖', item: '', total: 3, perRound: 1 },
  { id: 'p0', name: '特等奖', item: '', total: 1, perRound: 1 },
];

export const MAX_PER_ROUND = 5;

/**
 * 奖项按列表从上到下抽。早期版本用权重决定先后：读到时按权重排好顺序并去掉该字段。
 */
export function normalizeOrder(prizes: (Prize & { weight?: number })[]): Prize[] {
  if (!prizes.some((p) => 'weight' in p)) return prizes;
  return [...prizes].sort((a, b) => (a.weight ?? Infinity) - (b.weight ?? Infinity)).map(({ weight, ...prize }) => prize);
}

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

export function validatePrizes(prizes: Prize[], participantCount: number, records: DrawRecord[]) {
  const errors = new Set<string>();
  const warnings: string[] = [];
  if (!prizes.length) errors.add('至少需要一个奖项');
  for (const prize of prizes) {
    const label = `“${prize.name.trim()}”`;
    if (!prize.name.trim()) errors.add('有奖项没有填写名称');
    if (!isPositiveInt(prize.total)) errors.add(`${label}名额须为正整数`);
    if (!isPositiveInt(prize.perRound) || prize.perRound > MAX_PER_ROUND) errors.add(`${label}每轮人数须为 1～5`);
  }
  const quota = prizes.reduce((sum, p) => sum + (p.total || 0), 0);
  if (quota > participantCount) {
    const message = `总名额 ${quota} 超过参与人数 ${participantCount}`;
    if (records.length) warnings.push(message);
    else errors.add(message);
  }
  return { errors: [...errors], warnings };
}
