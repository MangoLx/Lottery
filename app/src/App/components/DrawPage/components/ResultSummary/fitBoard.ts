import { fitName } from '../../../../shared/fitName';

export { fitName };
export const LABEL_W = 110;
export const GAP = 8;
export const TIER_GAP = 10;
export const COL_GAP = 24;

const BASE_W = 150;
const BASE_H = 64;
const SCALE = [1.5, 1.25]; // 前两层（大奖）放大
const MIN = 45; // 缩放系数下限（百分比）

export interface Tier { cardW: number; cardH: number; perRow: number; blockW: number }
export interface BoardLayout { fits: boolean; compact: boolean; tiers: Tier[] }

/** compact：层级太多时取消大奖放大，并让小层并排摆放。 */
function layoutAt(unit: number, counts: number[], width: number, compact: boolean) {
  const tiers: Tier[] = counts.map((count, i) => {
    const scale = unit * (compact ? 1 : (SCALE[i] ?? 1));
    const cardW = Math.round(BASE_W * scale);
    const perRow = Math.max(1, Math.floor((width - LABEL_W + GAP) / (cardW + GAP)));
    const blockW = compact ? Math.min(width, LABEL_W + Math.min(count, perRow) * (cardW + GAP) - GAP) : width;
    return { cardW, cardH: Math.round(BASE_H * scale), perRow, blockW };
  });
  const lines: { used: number; height: number }[] = [];
  tiers.forEach((t, i) => {
    const rows = Math.ceil(counts[i] / t.perRow);
    const height = rows * t.cardH + (rows - 1) * GAP;
    const line = lines.at(-1);
    if (line && line.used + COL_GAP + t.blockW <= width) {
      line.used += COL_GAP + t.blockW;
      line.height = Math.max(line.height, height);
    } else lines.push({ used: t.blockW, height });
  });
  return { tiers, height: lines.reduce((sum, l) => sum + l.height, Math.max(0, lines.length - 1) * TIER_GAP) };
}

function largestFit(counts: number[], width: number, height: number, compact: boolean, max: number): Tier[] | null {
  for (let step = max; step >= MIN; step--) {
    const layout = layoutAt(step / 100, counts, width, compact);
    if (layout.height <= height) return layout.tiers;
  }
  return null;
}

/** 找出能让整张榜单放进 width × height 的最大卡片尺寸：优先一层一行，放不下再并排。 */
export function fitBoard(counts: number[], width: number, height: number): BoardLayout {
  const rows = largestFit(counts, width, height, false, 140);
  if (rows) return { fits: true, compact: false, tiers: rows };
  const packed = largestFit(counts, width, height, true, 100);
  if (packed) return { fits: true, compact: true, tiers: packed };
  return { fits: false, compact: false, tiers: layoutAt(MIN / 100, counts, width, false).tiers };
}

/** 层左侧的奖项名：不能比卡片高（否则层高算不准），长名字缩小而不是省略。 */
export const labelSize = (name: string, cardH: number) => fitName(name, LABEL_W - 6, Math.min(24, cardH * 0.5));
