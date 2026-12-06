import { describe, expect, test } from 'vitest';
import { createRoundRecord, cryptoUint32, pickWinners, randomIndex } from './draw';
import { DEFAULT_PRIZES } from './prizes';
import { makeData, makeRecord } from './testData';

const seq = (values: number[]) => () => values.shift()!;

describe('draw', () => {
  test('拒绝采样丢弃落在尾部的值', () => {
    expect(randomIndex(3, seq([4294967295, 4]))).toBe(1);
  });

  test('n 非正时抛错', () => {
    expect(() => randomIndex(0)).toThrow();
    expect(() => randomIndex(-1)).toThrow();
  });

  test('抽取不重复、不改原数组、不超过池子', () => {
    const pool = ['a', 'b', 'c'];
    const picked = pickWinners(pool, 10);
    expect([...picked].sort()).toEqual(['a', 'b', 'c']);
    expect(pool).toEqual(['a', 'b', 'c']);
    expect(new Set(pickWinners(pool, 2)).size).toBe(2);
  });

  test('各人机会均等', () => {
    const hits = [0, 0, 0, 0, 0];
    for (let i = 0; i < 50000; i++) hits[pickWinners([0, 1, 2, 3, 4], 1, cryptoUint32)[0]]++;
    for (const n of hits) {
      expect(n).toBeGreaterThan(9500);
      expect(n).toBeLessThan(10500);
    }
  });

  test('生成轮次记录', () => {
    const data = makeData(94, [{ ...DEFAULT_PRIZES[0], item: '耳机' }]);
    data.roster!.groups[0].label = '数软员工';
    const now = new Date('2027-01-01T12:00:00Z');
    const record = createRoundRecord(data, now)!;
    expect(record).toMatchObject({ kind: 'round', prizeId: 'p3', prizeName: '三等奖', prizeItem: '耳机', roundNo: 1, drawnAt: now.toISOString() });
    expect(record.winners).toHaveLength(5);
    expect(record.winners.every((w) => w.status === 'valid' && w.groupLabel === '数软员工')).toBe(true);
  });

  test('没有下一轮返回 null', () => {
    const prize = { ...DEFAULT_PRIZES[3] };
    expect(createRoundRecord(makeData(5, [prize], [makeRecord(prize, ['测试员1'])]), new Date())).toBeNull();
  });
});
