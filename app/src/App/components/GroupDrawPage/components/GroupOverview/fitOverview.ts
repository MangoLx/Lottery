export const GAP = 12;
export const CARD_GAP = 4;
export const TITLE_H = 34;
export const PAD = 10;
const BORDER = 2; // 分组框边框（上下、左右各 1px）
export const MIN_W = 36;
const MAX_W = 150;

export const cardHeight = (cardW: number) => Math.round(cardW / 2.1);

function totalHeight(counts: number[], width: number, columns: number, cardW: number) {
  const inner = (width - GAP * (columns - 1)) / columns - PAD * 2 - BORDER;
  const perRow = Math.floor((inner + CARD_GAP) / (cardW + CARD_GAP));
  if (perRow < 1) return Infinity;
  const cells = counts.map((n) => {
    const rows = Math.ceil(n / perRow);
    return BORDER + TITLE_H + PAD * 2 + rows * cardHeight(cardW) + Math.max(0, rows - 1) * CARD_GAP;
  });
  let total = 0;
  for (let i = 0; i < cells.length; i += columns) total += Math.max(...cells.slice(i, i + columns)) + (i ? GAP : 0);
  return total;
}

/** 总览分几列、卡片多大，才能让所有组放进一屏。 */
export function fitOverview(counts: number[], width: number, height: number): { fits: boolean; columns: number; cardW: number } {
  if (!counts.length) return { fits: true, columns: 1, cardW: MAX_W };
  for (let cardW = MAX_W; cardW >= MIN_W; cardW--) {
    for (let columns = Math.min(counts.length, 6); columns >= 1; columns--) {
      if (totalHeight(counts, width, columns, cardW) <= height) return { fits: true, columns, cardW };
    }
  }
  return { fits: false, columns: Math.max(1, Math.min(counts.length, Math.floor(width / 240))), cardW: MIN_W };
}
