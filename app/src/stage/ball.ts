import { clamp } from './math';

export interface BallPoint { id: string; x: number; y: number; z: number }

/** 斐波那契球面均匀布点。 */
export function layoutBall(ids: string[]): BallPoint[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return ids.map((id, i) => {
    const y = 1 - ((i + 0.5) / ids.length) * 2;
    const r = Math.sqrt(1 - y * y);
    return { id, x: Math.cos(golden * i) * r, y, z: Math.sin(golden * i) * r };
  });
}

/** 先绕竖轴转 rot，再绕横轴倾斜 tilt；z 越大越靠前。 */
export function rotatePoint(p: BallPoint, rot: number, tilt: number) {
  const x = p.x * Math.cos(rot) + p.z * Math.sin(rot);
  const z = -p.x * Math.sin(rot) + p.z * Math.cos(rot);
  return { x, y: p.y * Math.cos(tilt) - z * Math.sin(tilt), z: p.y * Math.sin(tilt) + z * Math.cos(tilt) };
}

export function frontPose(p: BallPoint) {
  return { rot: Math.atan2(-p.x, p.z), tilt: Math.atan2(p.y, Math.hypot(p.x, p.z)) };
}

export const cardScale = (count: number) => clamp(Math.sqrt(300 / count), 1, 1.7);
