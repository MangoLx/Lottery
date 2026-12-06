import { describe, expect, test } from 'vitest';
import { wallTimeline } from './timeline';

describe('wallTimeline', () => {
  test('整个揭晓时长与人数基本无关', () => {
    expect(wallTimeline(1).end).toBe(2550);
    expect(wallTimeline(30).end).toBe(4290);
    expect(wallTimeline(60).end).toBe(4320);
    expect(wallTimeline(300).end).toBeLessThanOrEqual(4400);
  });
  test('先逐个定人，再错开跃出', () => {
    const t = wallTimeline(30);
    expect(t.lockAt).toHaveLength(30);
    expect(t.lockAt.every((v, i) => i === 0 || v >= t.lockAt[i - 1])).toBe(true);
    expect(Math.max(...t.lockAt)).toBeLessThan(1501);
    expect(t.leapAt[0]).toBe(1900);
    expect(t.leapAt[1] - t.leapAt[0]).toBe(60);
    expect(t.flyMs).toBe(650);
  });
});
