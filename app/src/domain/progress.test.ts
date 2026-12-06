import { assert, describe, expect, test } from 'vitest';
import { drawnCount, eligiblePool, isTopPrize, nextRound, participants, roundAfter, validCount } from './progress';
import { DEFAULT_PRIZES } from './prizes';
import { applyPlan, makeData, makePrize, makeRecord } from './testData';
import type { AppData } from './types';

function playAll(start: AppData) {
  let data = start;
  const log: [string, number, number][] = [];
  for (let plan = nextRound(data); plan; plan = nextRound(data)) {
    log.push([plan.prize.name, plan.roundNo, plan.count]);
    data = applyPlan(data, plan, eligiblePool(data.roster!, data.records));
  }
  return { data, log };
}

describe('progress', () => {
  test('第一轮计划', () => {
    const plan = nextRound(makeData(94));
    expect(plan).toMatchObject({ roundNo: 1, roundsTotal: 4, count: 5 });
    expect(plan?.prize.name).toBe('三等奖');
  });

  test('按列表从上到下走完全部轮次', () => {
    const { log } = playAll(makeData(94));
    expect(log.map((l) => l[0])).toEqual(['三等奖', '三等奖', '三等奖', '三等奖', '二等奖', '二等奖', '一等奖', '一等奖', '一等奖', '特等奖']);
  });

  test('不足额的最后一轮', () => {
    expect(playAll(makeData(94, [makePrize('a', 12, 5)])).log.map((l) => l[2])).toEqual([5, 5, 2]);
  });

  test('可抽人数少于本轮人数时只抽剩下的，抽完为 null', () => {
    const data = makeData(8, [makePrize('a', 20, 5)]);
    expect(playAll(data).log.map((l) => l[2])).toEqual([5, 3]);
    expect(nextRound({ ...data, roster: null })).toBeNull();
  });

  test('roundAfter 给出下一轮，最后一轮后为 null', () => {
    const data = makeData(94, [makePrize('a', 6, 5), makePrize('b', 1, 1)]);
    const first = nextRound(data)!;
    const second = roundAfter(data, first)!;
    expect([second.prize.id, second.roundNo, second.count]).toEqual(['a', 2, 1]);
    const third = roundAfter(applyPlan(data, first, data.roster!.people), second)!;
    expect(third.prize.id).toBe('b');
  });

  test('列表前面插入奖项会先抽它，之后回到原奖项', () => {
    const a = makePrize('a', 10, 5);
    let data = makeData(94, [a]);
    data = applyPlan(data, nextRound(data)!, eligiblePool(data.roster!, data.records));
    data = { ...data, prizes: [makePrize('extra', 1, 1), a] };
    const extra = nextRound(data)!;
    expect(extra.prize.id).toBe('extra');
    data = applyPlan(data, extra, eligiblePool(data.roster!, data.records));
    const back = nextRound(data)!;
    expect([back.prize.id, back.roundNo, back.roundsTotal]).toEqual(['a', 2, 2]);
  });

  test('作废者不回奖池；补抽不计入正常轮次', () => {
    const prize = DEFAULT_PRIZES[0];
    const voided = makeRecord(prize, ['测试员1']);
    voided.winners[0].status = 'void';
    const redraw = makeRecord(prize, ['测试员2'], { kind: 'redraw' });
    const records = [voided, redraw];
    expect(eligiblePool(makeData(3).roster!, records).map((p) => p.name)).toEqual(['测试员3']);
    expect(drawnCount(records, prize.id)).toBe(1);
    expect(validCount(records, prize.id)).toBe(1);
  });

  test('停用分组不参与', () => {
    const roster = makeData(2).roster!;
    roster.groups[0].enabled = false;
    expect(participants(roster)).toEqual([]);
  });

  test('列表最后一项是压轴', () => {
    expect(isTopPrize(DEFAULT_PRIZES, 'p0')).toBe(true);
    expect(isTopPrize(DEFAULT_PRIZES, 'p1')).toBe(false);
    assert(!isTopPrize([], 'p0'));
  });
});
