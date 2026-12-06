import { frontPose, type BallPoint } from './ball';
import { clamp, lerp, smooth, TAU } from './math';

export interface Segment {
  id: string; startAt: number; lockAt: number; leaveAt: number;
  fromRot: number; toRot: number; fromTilt: number; toTilt: number;
}
export interface Sequence {
  single: boolean; long: boolean; startSpeed: number; segs: Segment[]; flyMs: 550;
  finalAt?: number; pullAt?: number; shatterAt?: number; end: number;
}

const MULTI_MS = [1800, 800, 700, 600, 550];

/** 为每位中奖人算出“把卡片转到正中”的球姿态，并排好时间线（毫秒）。 */
export function buildSequence(input: { targets: BallPoint[]; rot: number; tilt: number; speed: number; long: boolean }): Sequence {
  const { targets, speed, long } = input;
  const single = targets.length === 1;
  const durations = single ? [long ? 6500 : 4200] : MULTI_MS;
  let at = 0;
  let rot = input.rot;
  let tilt = input.tilt;

  const segs = targets.map((target, i): Segment => {
    const duration = durations[Math.min(i, durations.length - 1)];
    const hold = single ? (long ? 1000 : 750) : i === 0 ? 350 : 260;
    const pose = frontPose(target);
    let delta = (((pose.rot - rot) % TAU) + TAU) % TAU;
    if (i === 0) {
      const minimum = Math.max((speed * duration * 0.45) / 1000, 2.5);
      while (delta < minimum) delta += TAU;
    } else if (delta > Math.PI) {
      delta -= TAU;
    }
    const seg = {
      id: target.id, startAt: at, lockAt: at + duration, leaveAt: at + duration + hold,
      fromRot: rot, toRot: rot + delta, fromTilt: tilt, toTilt: pose.tilt,
    };
    at = seg.leaveAt;
    rot = seg.toRot;
    tilt = seg.toTilt;
    return seg;
  });

  const base = { single, long, startSpeed: speed, segs, flyMs: 550 as const };
  const lastLeave = segs[segs.length - 1].leaveAt;
  if (single) {
    const shatterAt = lastLeave + 900 + 500;
    return { ...base, pullAt: lastLeave, shatterAt, end: shatterAt + 2800 };
  }
  const finalAt = lastLeave + base.flyMs + 250;
  return { ...base, finalAt, end: finalAt + 800 };
}

export function poseAt(seq: Sequence, t: number): { rot: number; tilt: number } {
  const index = seq.segs.findIndex((g, i) => t < g.leaveAt || i === seq.segs.length - 1);
  const g = seq.segs[index];
  if (t < g.lockAt) {
    const u = clamp((t - g.startAt) / (g.lockAt - g.startAt));
    const seconds = (g.lockAt - g.startAt) / 1000;
    const rot = index === 0
      // 保持按停时的初速度，平滑减速到停
      ? g.fromRot + seq.startSpeed * seconds * (u - 2 * u * u + u * u * u) + (g.toRot - g.fromRot) * smooth(u)
      : lerp(g.fromRot, g.toRot, smooth(u));
    return { rot, tilt: lerp(g.fromTilt, g.toTilt, smooth(u)) };
  }
  return { rot: g.toRot + (Math.max(0, t - g.leaveAt - 900) / 1000) * 0.08, tilt: g.toTilt };
}
