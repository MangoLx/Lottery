import { describe, expect, test } from 'vitest';
import { fitFontSize } from './fitText';

const measure = (text: string, size: number) => text.length * size;

describe('fitFontSize', () => {
  test('放得下用原字号', () => {
    expect(fitFontSize('张三', 100, 30, measure)).toBe(30);
  });
  test('长姓名缩小', () => {
    const size = fitFontSize('张伟（财务部）', 100, 30, measure);
    expect(size).toBeLessThanOrEqual(14.3);
    expect(size).toBeGreaterThanOrEqual(8);
  });
  test('超长名字不低于 8（由 fillText 的最大宽度兜底）', () => {
    expect(fitFontSize('Maximilian Alexander Wolfeschlegel', 100, 30, measure)).toBe(8);
  });
});
