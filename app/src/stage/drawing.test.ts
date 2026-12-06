import { describe, expect, test } from 'vitest';
import { drawCard } from './drawing';

function recordingContext() {
  const texts: string[] = [];
  const target: Record<string, unknown> = {
    fillText: (text: string) => texts.push(text),
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
  };
  const g = new Proxy(target, { get: (t, key: string) => (key in t ? t[key] : () => {}), set: (t, key: string, v) => ((t[key] = v), true) });
  return { g: g as unknown as CanvasRenderingContext2D, texts };
}

describe('drawCard', () => {
  const box = { x: 0, y: 0, w: 200, h: 270 };
  test('中奖卡只画姓名和奖项名', () => {
    const { g, texts } = recordingContext();
    drawCard(g, box, 1, '张三', '三等奖', 0, 1);
    expect(texts).toEqual(['张三', '三等奖']);
  });
  test('还在球上时只画姓名', () => {
    const { g, texts } = recordingContext();
    drawCard(g, box, 0, '张三', '三等奖', 0, 1);
    expect(texts).toEqual(['张三']);
  });
});
