import { describe, expect, test } from 'vitest';
import { fitGrid } from './grid';

const area = { x: 0, y: 0, w: 1232, h: 468 };

describe('fitGrid', () => {
  test.each([90, 300])('%i 张卡全部在区域内且互不重叠', (n) => {
    const boxes = fitGrid(n, area, 180);
    expect(boxes).toHaveLength(n);
    for (const b of boxes) {
      expect(b.x - b.w / 2).toBeGreaterThanOrEqual(-0.5);
      expect(b.x + b.w / 2).toBeLessThanOrEqual(area.w + 0.5);
      expect(b.y - b.h / 2).toBeGreaterThanOrEqual(-0.5);
      expect(b.y + b.h / 2).toBeLessThanOrEqual(area.h + 0.5);
      expect(b.w / b.h).toBeCloseTo(2.1, 5);
    }
    const overlaps = boxes.some((a, i) => boxes.slice(i + 1).some((b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.5 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.5));
    expect(overlaps).toBe(false);
    if (n === 90) expect(boxes[0].w).toBeGreaterThanOrEqual(80);
  });
  test('一张卡取最大宽度并居中；没有卡', () => {
    expect(fitGrid(1, area, 230)).toEqual([{ x: 616, y: 234, w: 230, h: 230 / 2.1 }]);
    expect(fitGrid(0, area, 230)).toEqual([]);
  });
});
