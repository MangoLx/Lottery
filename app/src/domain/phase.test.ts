import { describe, expect, test } from 'vitest';
import { initialPhase, pressTransition } from './phase';
import { DEFAULT_PRIZES } from './prizes';
import { makeData, makeRecord } from './testData';

describe('phase', () => {
  test.each([
    ['ready', true, 'spinning', 'spin'],
    ['ready', false, 'ready', 'none'],
    ['spinning', true, 'revealing', 'commit'],
    ['spinning', false, 'revealing', 'commit'],
    ['revealing', true, 'revealing', 'none'],
    ['revealed', true, 'ready', 'advance'],
    ['revealed', false, 'finished', 'advance'],
    ['finished', false, 'finished', 'none'],
  ] as const)('%s hasNext=%s → %s/%s', (phase, hasNext, next, effect) => {
    expect(pressTransition(phase, hasNext)).toEqual({ phase: next, effect });
  });

  test('有记录时直接显示上次结果', () => {
    expect(initialPhase(makeData(5))).toBe('ready');
    expect(initialPhase(makeData(5, DEFAULT_PRIZES, [makeRecord(DEFAULT_PRIZES[0], ['测试员1'])]))).toBe('revealed');
  });
});
