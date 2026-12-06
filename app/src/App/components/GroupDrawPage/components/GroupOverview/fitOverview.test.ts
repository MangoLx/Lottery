import { describe, expect, test } from 'vitest';
import { cardHeight, CARD_GAP, fitOverview, GAP, PAD, TITLE_H } from './fitOverview';

describe('fitOverview', () => {
  test('三组并排成三列', () => {
    const layout = fitOverview([30, 30, 30], 1232, 420);
    expect(layout).toMatchObject({ fits: true, columns: 3 });
    expect(layout.cardW).toBeGreaterThanOrEqual(60);
  });
  test('组多时分多行', () => {
    const layout = fitOverview(Array(8).fill(30), 1232, 420);
    expect(layout.fits).toBe(true);
    expect(layout.columns).toBeLessThan(8);
  });
  test('放不下时如实告知并保持最小卡宽', () => {
    expect(fitOverview([900], 400, 200)).toMatchObject({ fits: false, cardW: 36 });
  });
  test('高度算上每个分组框的边框，任何高度下都不超出', () => {
    const counts = Array(8).fill(11);
    const width = 1232;
    for (let height = 300; height <= 520; height++) {
      const { fits, columns, cardW } = fitOverview(counts, width, height);
      if (!fits) continue;
      const border = 2; // 页面上分组框上下左右各 1px
      const inner = (width - GAP * (columns - 1)) / columns - PAD * 2 - border;
      const perRow = Math.floor((inner + CARD_GAP) / (cardW + CARD_GAP));
      const rows = Math.ceil(11 / perRow);
      const cell = border + TITLE_H + PAD * 2 + rows * cardHeight(cardW) + (rows - 1) * CARD_GAP;
      const lines = Math.ceil(counts.length / columns);
      expect(lines * cell + (lines - 1) * GAP).toBeLessThanOrEqual(height);
    }
  });

  test('没有分组', () => {
    expect(fitOverview([], 800, 400)).toMatchObject({ fits: true, columns: 1 });
  });
});
