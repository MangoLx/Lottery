import { FONT, type Box } from './drawing';
import { fitFontSize } from './fitText';
import { clamp, smooth, TAU } from './math';

interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }

export function createSparks() {
  const colors = ['#ffd36b', '#fff3cf', '#ff6a4d', '#ffae2b'];
  let sparks: Spark[] = [];
  return {
    burst(x: number, y: number, count: number, power: number) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * TAU;
        const speed = Math.random() * power + 40;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color: colors[i % 4], r: Math.random() * 2.6 + 1 });
      }
    },
    clear() {
      sparks = [];
    },
    draw(g: CanvasRenderingContext2D, dt: number) {
      sparks = sparks.filter((s) => s.life > 0);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 190 * dt;
        s.vx *= 0.985;
        s.life -= dt * 0.65;
        g.globalAlpha = Math.max(0, s.life);
        g.fillStyle = s.color;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, TAU);
        g.fill();
      }
    },
  };
}

export interface NameParticles { size: number; dots: { u: number; v: number; m: number; tx: number; ty: number; d: number; r: number }[] }

/** 把名字按像素取样成粒子目标点。 */
export function sampleName(name: string, W: number, H: number, centerY: number, maxSize: number): NameParticles {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(W));
  canvas.height = Math.max(1, Math.floor(H));
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = (s: number) => `bold ${s}px ${FONT}`;
  const size = Math.floor(fitFontSize(name, W * 0.84, maxSize, (t, s) => {
    g.font = font(s);
    return g.measureText(t).width;
  }));
  g.font = font(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(name, W / 2, centerY, W * 0.84);
  const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
  const gap = Math.max(4, Math.round(size / 42));
  const dots: NameParticles['dots'] = [];
  for (let y = 0; y < canvas.height; y += gap) {
    for (let x = 0; x < canvas.width; x += gap) {
      if (data[(y * canvas.width + x) * 4 + 3] > 128) {
        dots.push({ u: Math.random() - 0.5, v: Math.random() - 0.5, m: 0.3 + Math.random() * 1.1, tx: x, ty: y, d: Math.random() * 600, r: gap * 0.42 });
      }
    }
  }
  return { size, dots };
}

/** 粒子从卡片上的各点出发，先向外炸开，再聚成名字。 */
export function drawNameParticles(g: CanvasRenderingContext2D, particles: NameParticles, card: Box, after: number, now: number, W: number, H: number) {
  g.fillStyle = '#ffd36b';
  g.globalAlpha = clamp(after / 200);
  for (const p of particles.dots) {
    const k = smooth((after - p.d * 0.5) / 1800);
    const fx = card.x + p.u * card.w;
    const fy = card.y + p.v * card.h;
    const mx = fx + p.u * W * 0.75 * p.m;
    const my = fy + p.v * H * 0.75 * p.m;
    const x = (1 - k) ** 2 * fx + 2 * (1 - k) * k * mx + k * k * p.tx;
    const y = (1 - k) ** 2 * fy + 2 * (1 - k) * k * my + k * k * p.ty;
    g.beginPath();
    g.arc(x + Math.sin(now / 260 + p.tx) * 1.2 * k, y, p.r, 0, TAU);
    g.fill();
  }
}
