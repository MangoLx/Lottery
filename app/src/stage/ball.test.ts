import { describe, expect, test } from 'vitest';
import { cardScale, frontPose, layoutBall, rotatePoint } from './ball';

describe('ball', () => {
  const points = layoutBall(Array.from({ length: 94 }, (_, i) => `p${i}`));

  test('点都在单位球面上', () => {
    expect(points).toHaveLength(94);
    for (const p of points) expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1, 6);
    expect(points[0].id).toBe('p0');
  });

  test('frontPose 把点转到正前方', () => {
    for (const p of points) {
      const pose = frontPose(p);
      const r = rotatePoint(p, pose.rot, pose.tilt);
      expect(r.x).toBeCloseTo(0, 6);
      expect(r.y).toBeCloseTo(0, 6);
      expect(r.z).toBeCloseTo(1, 6);
    }
  });

  test('人少时名字卡放大', () => {
    expect(cardScale(300)).toBe(1);
    expect(cardScale(1000)).toBe(1);
    expect(cardScale(150)).toBeCloseTo(Math.SQRT2, 6);
    expect(cardScale(94)).toBe(1.7);
    expect(cardScale(0)).toBe(1.7);
  });

  test('一个人或没有人也能布局', () => {
    expect(layoutBall([])).toEqual([]);
    expect(layoutBall(['a'])).toHaveLength(1);
  });
});
