import { BG_CENTER, BG_EDGE, BG_MID, GOLD } from './palette';
import { TAU } from './math';

const RINGS: [radius: number, alpha: number, dash: number[]][] = [[.2, .3, []], [.25, .14, [2, 9]], [.316, .22, []], [.392, .1, [1, 12]], [.475, .13, []], [.62, .08, []]];

export function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y);
  g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
}

/** 抽奖画面背景：深红渐变、同心金环、闪烁星光。转动时星光上升加快。 */
export function createBackdrop(count = 46) {
  const stars = Array.from({ length: count }, () => ({
    x: Math.random(), y: Math.random(), r: Math.random() * 7 + 3, v: Math.random() * 0.012 + 0.004, p: Math.random() * TAU,
  }));
  return {
    draw(g: CanvasRenderingContext2D, W: number, H: number, dt: number, now: number, boost: number) {
      const bg = g.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.max(W, H) * 0.72);
      bg.addColorStop(0, BG_CENTER);
      bg.addColorStop(0.5, BG_MID);
      bg.addColorStop(1, BG_EDGE);
      g.globalAlpha = 1;
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H * 0.5;
      const size = Math.min(W, H) * 1.45;
      g.strokeStyle = GOLD;
      g.lineWidth = 1.2;
      for (const [radius, alpha, dash] of RINGS) {
        g.globalAlpha = alpha;
        g.setLineDash(dash);
        g.beginPath();
        g.arc(cx, cy, radius * size, 0, TAU);
        g.stroke();
      }
      g.setLineDash([]);
      g.globalAlpha = 0.16;
      g.beginPath();
      const turn = now / 90_000; // 刻度缓慢转动
      for (let i = 0; i < 72; i++) {
        const a = (i * Math.PI) / 36 + turn;
        const from = 0.328 * size;
        const to = (i % 6 ? 0.34 : 0.36) * size;
        g.moveTo(cx + Math.cos(a) * from, cy + Math.sin(a) * from);
        g.lineTo(cx + Math.cos(a) * to, cy + Math.sin(a) * to);
      }
      g.stroke();

      g.fillStyle = '#ffe7a8';
      for (const s of stars) {
        s.y -= s.v * dt * boost;
        if (s.y < 0) s.y += 1;
        const twinkle = Math.pow(Math.abs(Math.sin(now / 1300 + s.p)), 3);
        g.globalAlpha = 0.8 * twinkle;
        drawStar(g, s.x * W, s.y * H, s.r * (0.4 + 0.6 * twinkle));
      }
      g.globalAlpha = 1;
    },
  };
}
