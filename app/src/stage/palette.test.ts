import { describe, expect, test } from 'vitest';
import { CARD_BOTTOM, CARD_TOP, LIGHT_TEXT, type Rgb } from './palette';

const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
const mid = CARD_TOP.map((v, i) => Math.round((v + CARD_BOTTOM[i]) / 2)) as Rgb;

describe('中奖卡配色的投屏辨识度', () => {
  test('姓名所在位置对比度不低于改版前的金底深红字（约 8:1）', () => {
    expect(contrast(LIGHT_TEXT, mid)).toBeGreaterThanOrEqual(8);
  });
  test('卡片最亮处仍清楚', () => {
    expect(contrast(LIGHT_TEXT, CARD_TOP)).toBeGreaterThanOrEqual(6);
  });
});
