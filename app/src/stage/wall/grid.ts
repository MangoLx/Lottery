import type { Box } from '../drawing';
import { clamp } from '../math';

export const CARD_RATIO = 2.1;

/** 在区域里排下 count 张名字卡，取能放下的最大尺寸，每行居中。 */
export function fitGrid(count: number, area: { x: number; y: number; w: number; h: number }, maxW: number): Box[] {
  if (count <= 0) return [];
  let best = { cols: 1, rows: count, w: -Infinity, gap: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const gap = clamp((area.w / cols) * 0.08, 3, 14);
    const w = Math.min((area.w - gap * (cols - 1)) / cols, ((area.h - gap * (rows - 1)) / rows) * CARD_RATIO, maxW);
    if (w > best.w) best = { cols, rows, w, gap };
  }
  const { cols, rows, w, gap } = best;
  const h = w / CARD_RATIO;
  const top = area.y + (area.h - rows * h - (rows - 1) * gap) / 2;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, count - row * cols);
    const left = area.x + (area.w - inRow * w - (inRow - 1) * gap) / 2;
    return { x: left + (i % cols) * (w + gap) + w / 2, y: top + row * (h + gap) + h / 2, w, h };
  });
}
