import { describe, expect, test } from 'vitest';
import { DEFAULT_PRIZES, normalizeOrder, validatePrizes } from './prizes';
import { makePrize, makeRecord } from './testData';

describe('prizes', () => {
  test('默认奖项', () => {
    expect(DEFAULT_PRIZES.map((p) => [p.id, p.name, p.total, p.perRound, p.item])).toEqual([
      ['p3', '三等奖', 20, 5, ''],
      ['p2', '二等奖', 10, 5, ''],
      ['p1', '一等奖', 3, 1, ''],
      ['p0', '特等奖', 1, 1, ''],
    ]);
  });

  test('默认奖项没有权重字段', () => {
    expect(DEFAULT_PRIZES.some((p) => 'weight' in p)).toBe(false);
  });

  test('旧数据按原权重排好顺序后去掉权重，相同权重保持原顺序', () => {
    const old = [['a', 2], ['b', 1], ['c', 2]].map(([id, weight]) => ({ ...makePrize(id as string, 1, 1), weight: weight as number }));
    const result = normalizeOrder(old);
    expect(result.map((p) => p.id)).toEqual(['b', 'a', 'c']);
    expect(result.some((p) => 'weight' in p)).toBe(false);
    expect(old.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });

  test('已经没有权重的列表保持原顺序', () => {
    const list = [makePrize('x', 1, 1), makePrize('y', 1, 1)];
    expect(normalizeOrder(list)).toEqual(list);
  });

  test.each([
    [{ perRound: 6 }, '“三等奖”每轮人数须为 1～5'],
    [{ perRound: 0 }, '“三等奖”每轮人数须为 1～5'],
    [{ total: 0 }, '“三等奖”名额须为正整数'],
    [{ total: 1.5 }, '“三等奖”名额须为正整数'],
    [{ name: '  ' }, '有奖项没有填写名称'],
  ])('非法配置 %o', (patch, message) => {
    expect(validatePrizes([{ ...DEFAULT_PRIZES[0], ...patch }], 94, []).errors).toContain(message);
  });

  test('至少一个奖项', () => {
    expect(validatePrizes([], 94, []).errors).toEqual(['至少需要一个奖项']);
  });

  test('总名额超过人数：开抽前报错，开抽后只提醒', () => {
    expect(validatePrizes(DEFAULT_PRIZES, 33, []).errors).toEqual(['总名额 34 超过参与人数 33']);
    const started = validatePrizes(DEFAULT_PRIZES, 33, [makeRecord(DEFAULT_PRIZES[0], ['甲'])]);
    expect(started.errors).toEqual([]);
    expect(started.warnings).toEqual(['总名额 34 超过参与人数 33']);
  });

  test('正常配置没有问题', () => {
    expect(validatePrizes(DEFAULT_PRIZES, 94, [])).toEqual({ errors: [], warnings: [] });
  });
});
