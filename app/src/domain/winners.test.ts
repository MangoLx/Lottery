import { describe, expect, test } from 'vitest';
import { DEFAULT_PRIZES } from './prizes';
import { makeData, makeRecord } from './testData';
import { prizeLabel, winnerGroups } from './winners';

const third = DEFAULT_PRIZES[0];
const record = makeRecord(third, ['测试员1']);

describe('prizeLabel', () => {
  test('奖项改名后用新名', () => {
    const renamed = DEFAULT_PRIZES.map((p) => (p.id === third.id ? { ...p, name: '幸运奖' } : p));
    expect(prizeLabel(makeData(5, renamed, [record]), record)).toBe('幸运奖');
  });
  test('奖项删除后用记录里的名称', () => {
    expect(prizeLabel(makeData(5, DEFAULT_PRIZES.slice(1), [record]), record)).toBe('三等奖');
  });
});

describe('winnerGroups', () => {
  const [p3, p2, p1, p0] = DEFAULT_PRIZES;
  const records = [makeRecord(p3, ['甲', '乙']), makeRecord(p2, ['丙']), makeRecord(p1, ['丁']), makeRecord(p0, ['戊']), makeRecord(p3, ['己'], { roundNo: 2 })];

  test('大奖在前，组内按抽取先后', () => {
    expect(winnerGroups(makeData(9, DEFAULT_PRIZES, records)).map((g) => [g.prizeName, g.names])).toEqual([
      ['特等奖', ['戊']], ['一等奖', ['丁']], ['二等奖', ['丙']], ['三等奖', ['甲', '乙', '己']],
    ]);
  });
  test('后抽的排在前面', () => {
    const prizes = [p3, p2];
    expect(winnerGroups(makeData(9, prizes, records.slice(0, 2))).map((g) => g.prizeName)).toEqual(['二等奖', '三等奖']);
  });
  test('已删除奖项排最后并保留原名，改名生效', () => {
    const prizes = [{ ...p3, name: '幸运奖' }, p1, p0];
    expect(winnerGroups(makeData(9, prizes, records)).map((g) => g.prizeName)).toEqual(['特等奖', '一等奖', '幸运奖', '二等奖']);
  });
  test('作废的人和无人中奖的奖项不出现', () => {
    const voided = makeRecord(p2, ['丙']);
    voided.winners[0].status = 'void';
    expect(winnerGroups(makeData(9, DEFAULT_PRIZES, [voided]))).toEqual([]);
  });
});
