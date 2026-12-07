import type { StagePerson } from './controller';
import { fitFontSize } from './fitText';
import { drawStar } from './backdrop';
import { clamp, lerp } from './math';
import { BALL_BOTTOM, BALL_TOP, CARD_BOTTOM, CARD_TOP, GOLD, LIGHT_TEXT, NAME_SHADOW } from './palette';

export const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif';
export interface Box { x: number; y: number; w: number; h: number }

export const lerpBox = (a: Box, b: Box, k: number): Box => ({
  x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k),
});

export const mixColor = (a: number[], b: number[], k: number) =>
  `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')})`;

/** 竖向渐变底 */
export function verticalFill(g: CanvasRenderingContext2D, top: number, bottom: number, from: string, to: string) {
  const fill = g.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, from);
  fill.addColorStop(1, to);
  return fill;
}

/** 金色渐变描边 */
export function goldStroke(g: CanvasRenderingContext2D, box: Box) {
  const stroke = g.createLinearGradient(box.x - box.w / 2, box.y - box.h / 2, box.x + box.w / 2, box.y + box.h / 2);
  stroke.addColorStop(0, '#fff1bd');
  stroke.addColorStop(0.35, '#e9a23a');
  stroke.addColorStop(0.65, '#a8402a');
  stroke.addColorStop(1, '#ffd97a');
  return stroke;
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 在最大宽度内画一行居中文字，放不下就缩小。 */
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, size: number, bold = false) {
  const font = (s: number) => `${bold ? 'bold ' : ''}${s}px ${FONT}`;
  const fitted = fitFontSize(text, maxWidth, size, (t, s) => {
    g.font = font(s);
    return g.measureText(t).width;
  });
  g.font = font(fitted);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y, maxWidth);
}

/** 球上名字卡的预渲染图（比例 168:80）。 */
export function makeSprite(person: StagePerson): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 336;
  canvas.height = 160;
  const g = canvas.getContext('2d')!;
  g.scale(2, 2);
  roundRect(g, 2, 2, 164, 76, 12);
  g.fillStyle = verticalFill(g, 2, 78, `rgb(${BALL_TOP})`, `rgb(${BALL_BOTTOM})`);
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = goldStroke(g, { x: 84, y: 40, w: 164, h: 76 });
  g.stroke();
  g.fillStyle = `rgb(${LIGHT_TEXT})`;
  fitText(g, person.name, 84, 42, 152, 36, true);
  return canvas;
}

/** 同一张名字卡：mix=0 是球上的小卡，mix=1 是带金星和奖项名的中奖卡。 */
export function drawCard(g: CanvasRenderingContext2D, box: Box, mix: number, name: string, caption: string, glow: number, alpha: number) {
  const { w, h } = box;
  const local = { x: 0, y: 0, w, h };
  g.save();
  g.translate(box.x, box.y);
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(255,196,80,.95)';
  g.shadowBlur = glow;
  roundRect(g, -w / 2, -h / 2, w, h, Math.min(16, w * 0.08));
  g.fillStyle = verticalFill(g, -h / 2, h / 2, mixColor(BALL_TOP, CARD_TOP, mix), mixColor(BALL_BOTTOM, CARD_BOTTOM, mix));
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = 2 + 2 * mix;
  g.strokeStyle = goldStroke(g, local);
  g.stroke();
  const info = clamp((mix - 0.45) / 0.55);
  g.fillStyle = `rgb(${LIGHT_TEXT})`;
  nameShadow(g, w);
  fitText(g, name, 0, -h * 0.03 * info, w * 0.9, w * 0.215, true);
  clearShadow(g);
  if (info > 0) {
    g.globalAlpha = alpha * info;
    g.fillStyle = GOLD;
    drawStar(g, 0, -h * 0.31, Math.min(w, h) * 0.1);
    g.fillRect(-w * 0.22, h * 0.15, w * 0.44, 1.5);
    fitText(g, caption, 0, h * 0.3, w * 0.9, w * 0.11);
  }
  g.restore();
}

export function nameShadow(g: CanvasRenderingContext2D, cardWidth: number) {
  g.shadowColor = NAME_SHADOW;
  g.shadowBlur = Math.max(2, cardWidth * 0.03);
  g.shadowOffsetY = Math.max(1, cardWidth * 0.012);
}

export function clearShadow(g: CanvasRenderingContext2D) {
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
}

export function drawHole(g: CanvasRenderingContext2D, box: Box, alpha: number, mark = '') {
  g.save();
  g.globalAlpha = alpha;
  g.setLineDash([6, 5]);
  g.lineWidth = 1.5;
  g.strokeStyle = '#ffd36b';
  roundRect(g, box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, Math.min(10, box.w * 0.1));
  g.stroke();
  if (mark) {
    g.fillStyle = '#ffd36b';
    fitText(g, mark, box.x, box.y, box.w, 26, true);
  }
  g.restore();
}

/** 正中的锁定光框；lockAge 为距最近一次锁定的毫秒数。 */
export function drawFinder(g: CanvasRenderingContext2D, front: Box, lockAge: number) {
  const pulse = lockAge >= 0 ? 1 - clamp(lockAge / 350) : 0;
  const w = front.w * (1 + pulse * 0.25);
  const h = front.h * (1 + pulse * 0.25);
  const arm = Math.min(w, h) * 0.32;
  g.save();
  g.translate(front.x, front.y);
  g.globalAlpha = 0.9;
  g.lineWidth = 3 + pulse * 3;
  g.strokeStyle = '#ffe9a8';
  g.shadowColor = '#ffb21f';
  g.shadowBlur = 14 + pulse * 30;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.beginPath();
    g.moveTo((sx * w) / 2, sy * (h / 2 - arm));
    g.lineTo((sx * w) / 2, (sy * h) / 2);
    g.lineTo(sx * (w / 2 - arm), (sy * h) / 2);
    g.stroke();
  }
  g.restore();
}
