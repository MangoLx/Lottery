import type { Box } from './drawing';
import { clamp } from './math';

/** 舞台分区：上方留给页眉，下方留给按钮。 */
export function stageArea(W: number, H: number) {
  const top = clamp(H * 0.19, 130, 200);
  const bottom = H - clamp(H * 0.16, 115, 170);
  return { W, H, top, bottom, middle: (top + bottom) / 2, height: bottom - top, unit: clamp(H / 720, 0.8, 1.6) };
}

export type StageArea = ReturnType<typeof stageArea>;

function rowBox(area: StageArea, index: number, count: number, maxW: number, ratio: number, gap: number, y: number): Box {
  const w = Math.min(maxW, (area.W - 48 - gap * (count - 1)) / count);
  const left = (area.W - (w * count + gap * (count - 1))) / 2;
  return { x: left + index * (w + gap) + w / 2, y, w, h: w * ratio };
}

/** 多人轮：锁定阶段的名额位。 */
export function slotBox(area: StageArea, index: number, count: number): Box {
  const box = rowBox(area, index, count, 150 * area.unit, 0.62, 12, 0);
  return { ...box, y: area.bottom - box.h / 2 - 4 };
}

/** 多人轮：全部锁定后放大的位置。 */
export function bigBox(area: StageArea, index: number, count: number): Box {
  const maxW = Math.min(200 * area.unit, (area.height * 0.92) / 1.35);
  return rowBox(area, index, count, maxW, 1.35, 18, area.middle);
}

/** 单人轮：拉出放大的卡片。 */
export function soloBox(area: StageArea): Box {
  const w = Math.min(area.W * 0.46, area.height);
  return { x: area.W / 2, y: area.middle, w, h: w * 0.6 };
}
