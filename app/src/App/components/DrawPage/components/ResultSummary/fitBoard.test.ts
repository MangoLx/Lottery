import { describe, expect, test } from 'vitest';
import { COL_GAP, fitBoard, fitName, GAP, LABEL_W, labelSize, TIER_GAP } from './fitBoard';

const heightOf = (counts: number[], layout: ReturnType<typeof fitBoard>) =>
  layout.tiers.reduce((sum, t, i) => {
    const rows = Math.ceil(counts[i] / t.perRow);
    return sum + rows * t.cardH + (rows - 1) * GAP;
  }, (counts.length - 1) * TIER_GAP);

describe('fitBoard', () => {
  test.each([[[1, 3, 10, 20]], [[1, 3, 10, 80]]])('%j 一屏放得下', (counts) => {
    const layout = fitBoard(counts, 1232, 416);
    expect(layout).toMatchObject({ fits: true, compact: false });
    expect(heightOf(counts, layout)).toBeLessThanOrEqual(416);
    for (const t of layout.tiers) expect(t.perRow * t.cardW + (t.perRow - 1) * GAP).toBeLessThanOrEqual(1232 - LABEL_W);
    expect(layout.tiers[0].cardW).toBeGreaterThan(layout.tiers[3].cardW);
  });
  /** 与页面上的换行方式一致：层块从左到右排，放不下就换行 */
  const packedHeight = (counts: number[], layout: ReturnType<typeof fitBoard>, width: number) => {
    const lines: { w: number; h: number }[] = [];
    layout.tiers.forEach((t, i) => {
      const rows = Math.ceil(counts[i] / t.perRow);
      const h = rows * t.cardH + (rows - 1) * GAP;
      const line = lines.at(-1);
      if (line && line.w + COL_GAP + t.blockW <= width) {
        line.w += COL_GAP + t.blockW;
        line.h = Math.max(line.h, h);
      } else lines.push({ w: t.blockW, h });
    });
    return lines.reduce((sum, l) => sum + l.h, (lines.length - 1) * TIER_GAP);
  };

  test.each([[[1, 2, 3, 5, 10, 20, 50]], [[1, 3, 10, 78, 1, 1]], [Array(12).fill(1)]])('层级多时并排摆放仍一屏放下 %j', (counts) => {
    const layout = fitBoard(counts, 1232, 416);
    expect(layout).toMatchObject({ fits: true, compact: true });
    expect(packedHeight(counts, layout, 1232)).toBeLessThanOrEqual(416);
    for (const t of layout.tiers) {
      expect(t.blockW).toBeLessThanOrEqual(1232);
      expect(t.blockW).toBeGreaterThanOrEqual(LABEL_W + t.cardW);
    }
  });

  test('奖项名不比卡片高，长名字缩小到放得下', () => {
    expect(labelSize('特等奖', 30) * 1.2).toBeLessThanOrEqual(30);
    expect(labelSize('特等奖', 120)).toBe(24);
    expect(labelSize('三等奖补抽', 96) * 5).toBeLessThanOrEqual(LABEL_W - 14);
  });

  test('缩到最小仍放不下时如实告知', () => {
    const layout = fitBoard([500], 800, 300);
    expect(layout.fits).toBe(false);
    expect(layout.tiers[0].cardH).toBe(Math.round(64 * 0.45 * 1.5));
  });
  test('没有分层', () => {
    expect(fitBoard([], 800, 300)).toEqual({ fits: true, compact: false, tiers: [] });
  });
  test('长名字缩小到卡片宽度内', () => {
    expect(fitName('张三', 100, 20)).toBe(20);
    expect(fitName('张伟（财务部）', 80, 20)).toBeLessThanOrEqual(72 / 7);
    expect(fitName('Alexander Wolfe', 80, 20)).toBeLessThanOrEqual(72 / 9);
  });
});
