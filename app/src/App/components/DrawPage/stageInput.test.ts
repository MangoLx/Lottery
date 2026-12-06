import { describe, expect, test } from 'vitest';
import { DEFAULT_PRIZES } from '../../../domain/prizes';
import { makeData, makeRecord } from '../../../domain/testData';
import { readyPool, revealInput } from './stageInput';

describe('stageInput', () => {
  test('舞台只拿到姓名和奖项名，不带分组', () => {
    const record = makeRecord(DEFAULT_PRIZES[0], ['测试员1']);
    const data = makeData(3, DEFAULT_PRIZES, [record]);
    expect(revealInput(data, record)).toStrictEqual({
      pool: [{ name: '测试员1' }, { name: '测试员2' }, { name: '测试员3' }],
      winners: [{ name: '测试员1' }],
      prizeName: '三等奖',
    });
    expect(readyPool(data)).toStrictEqual([{ name: '测试员2' }, { name: '测试员3' }]);
  });
});
