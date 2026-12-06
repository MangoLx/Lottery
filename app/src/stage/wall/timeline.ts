export interface WallTimeline { lockAt: number[]; leapAt: number[]; flyMs: 650; end: number }

/** 名字墙揭晓时间线（毫秒）：先让光点逐个定在中选者身上，再依次跃出。 */
export function wallTimeline(n: number): WallTimeline {
  const stagger = Math.min(70, 1800 / n);
  const lockAt = Array.from({ length: n }, (_, i) => 200 + 1300 * Math.pow(i / n, 0.6));
  const leapAt = Array.from({ length: n }, (_, i) => 1900 + i * stagger);
  return { lockAt, leapAt, flyMs: 650, end: Math.round(leapAt[n - 1] + 650) };
}
