import { describe, expect, test } from 'vitest';
import { layoutBall, rotatePoint } from './ball';
import { buildSequence, poseAt } from './timeline';

const ball = layoutBall(Array.from({ length: 94 }, (_, i) => `p${i}`));
const build = (count: number, extra: { long?: boolean; speed?: number } = {}) =>
  buildSequence({ targets: [3, 40, 77, 12, 90].slice(0, count).map((i) => ball[i]), rot: 1.3, tilt: 0.28, speed: extra.speed ?? 3.6, long: extra.long ?? false });

describe('timeline', () => {
  test('5 人时间线', () => {
    const s = build(5);
    expect(s.single).toBe(false);
    expect(s.segs.map((g) => g.lockAt)).toEqual([1800, 2950, 3910, 4770, 5580]);
    expect(s.finalAt).toBe(6640);
    expect(s.end).toBe(7440);
    expect(build(5, { long: true }).end).toBe(7440);
  });

  test('单人时间线与加长版', () => {
    expect(build(1)).toMatchObject({ single: true, pullAt: 4950, shatterAt: 6350, end: 9150 });
    expect(build(1, { long: true })).toMatchObject({ pullAt: 7500, shatterAt: 8900, end: 11700 });
  });

  test('锁定与离开时刻目标都在正前方', () => {
    const s = build(5);
    s.segs.forEach((g) => {
      for (const t of [g.lockAt, g.leaveAt]) {
        const pose = poseAt(s, t);
        const r = rotatePoint(ball.find((p) => p.id === g.id)!, pose.rot, pose.tilt);
        expect(r.x).toBeCloseTo(0, 6);
        expect(r.y).toBeCloseTo(0, 6);
        expect(r.z).toBeCloseTo(1, 6);
      }
    });
  });

  test('起步速度等于按停时的转速，且减速过程不倒转', () => {
    const s = build(5);
    expect((poseAt(s, 1).rot - poseAt(s, 0).rot) / 0.001).toBeCloseTo(3.6, 1);
    let previous = poseAt(s, 0).rot;
    for (let t = 20; t <= s.segs[0].lockAt; t += 20) {
      const rot = poseAt(s, t).rot;
      expect(rot).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = rot;
    }
  });
});
