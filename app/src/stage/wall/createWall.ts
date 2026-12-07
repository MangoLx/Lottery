import { createBackdrop } from '../backdrop';
import type { StagePerson } from '../controller';
import { clearShadow, fitText, goldStroke, lerpBox, makeSprite, nameShadow, mixColor, roundRect, verticalFill, type Box } from '../drawing';
import { stageArea } from '../layout';
import { clamp, easeOut, smooth } from '../math';
import { CARD_BOTTOM, CARD_TOP, DARK_TEXT, LIGHT_TEXT, LIT_BOTTOM, LIT_TOP, SHADE_RGB } from '../palette';
import { createSparks } from '../particles';
import type { WallController, WallRevealInput } from './controller';
import { fitGrid } from './grid';
import { wallTimeline, type WallTimeline } from './timeline';

interface Reveal { winners: StagePerson[]; order: Map<string, number>; line: WallTimeline; startedAt: number; onDone: (() => void) | null; celebrate: boolean }

export function createWall(canvas: HTMLCanvasElement): WallController {
  const g = canvas.getContext('2d')!;
  const backdrop = createBackdrop();
  const sparks = createSparks();
  const sprites = new Map<string, HTMLCanvasElement>();
  let area = stageArea(1280, 720);
  let pool: StagePerson[] = [];
  let mode: 'ready' | 'spin' | 'reveal' = 'ready';
  let reveal: Reveal | null = null;
  let spinCount = 0;
  let lit = new Set<string>();
  let litAt = 0;
  let movedFrom = new Map<string, Box>();
  let movedAt = 0;
  let timers: { at: number; x: number; y: number }[] = [];
  let last = performance.now();
  let frameId = 0;

  const wallRect = () => ({ x: area.W * 0.03, y: area.top, w: area.W * 0.94, h: area.height });
  const wallBoxes = () => new Map(fitGrid(pool.length, wallRect(), 180).map((box, i) => [pool[i].name, box]));
  const frontBoxes = (count: number) => {
    const r = wallRect();
    return fitGrid(count, { x: r.x + r.w * 0.03, y: r.y + 14, w: r.w * 0.94, h: r.h - 28 }, 230);
  };

  function resize() {
    const W = canvas.clientWidth || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width === Math.round(W * ratio) && canvas.height === Math.round(H * ratio)) return;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    area = stageArea(W, H);
  }

  function redCard(person: StagePerson, box: Box, alpha: number) {
    let sprite = sprites.get(person.name);
    if (!sprite) sprites.set(person.name, (sprite = makeSprite(person)));
    g.globalAlpha = alpha;
    g.drawImage(sprite, box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
  }

  /** landed=0：金底（光点、定人、起跳）；landed=1：红底金边的台前大卡。 */
  function nameCard(name: string, box: Box, landed: number, glow: number) {
    const top = box.y - box.h / 2;
    g.save();
    g.globalAlpha = 1;
    g.shadowColor = 'rgba(255,196,80,.95)';
    g.shadowBlur = glow;
    roundRect(g, box.x - box.w / 2, top, box.w, box.h, Math.min(10, box.h * 0.2));
    g.fillStyle = verticalFill(g, top, top + box.h, mixColor(LIT_TOP, CARD_TOP, landed), mixColor(LIT_BOTTOM, CARD_BOTTOM, landed));
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 1.5 + landed;
    g.strokeStyle = goldStroke(g, box);
    g.stroke();
    g.fillStyle = mixColor(DARK_TEXT, LIGHT_TEXT, landed);
    if (landed > 0.5) nameShadow(g, box.w);
    fitText(g, name, box.x, box.y + 1, box.w * 0.92, Math.max(8, Math.min(box.h * 0.5, box.w / 4.4)), true);
    clearShadow(g);
    g.restore();
  }

  function flicker(now: number, wanted: number, every: number) {
    if (now - litAt <= every) return;
    litAt = now;
    lit = new Set();
    for (let i = 0; i < Math.min(wanted, Math.ceil(pool.length * 0.4)); i++) lit.add(pool[Math.floor(Math.random() * pool.length)].name);
  }

  function drawScene(now: number) {
    const r = mode === 'reveal' ? reveal : null;
    const t = r ? now - r.startedAt : 0;
    const locked = r ? r.line.lockAt.filter((at) => t >= at).length : 0;
    if (mode === 'spin') flicker(now, spinCount, 85);
    else if (r && t < 1500) flicker(now, r.winners.length - locked, 120);
    else lit = new Set();

    const boxes = wallBoxes();
    const dim = r ? 1 - 0.82 * smooth((t - 1900) / 900) : 1;
    const moved = smooth((now - movedAt) / 700);
    pool.forEach((person, i) => {
      let box = boxes.get(person.name)!;
      const from = movedFrom.get(person.name);
      if (from && moved < 1) box = lerpBox(from, box, moved);
      const index = r?.order.get(person.name);
      if (r && index !== undefined) {
        if (t >= r.line.leapAt[index]) { // 已跃出，墙上留空位
          g.save();
          g.globalAlpha = 0.35 * dim;
          g.setLineDash([4, 3]);
          g.strokeStyle = '#ffd36b';
          roundRect(g, box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, 6);
          g.stroke();
          g.restore();
          return;
        }
        if (t >= r.line.lockAt[index]) {
          const pop = 1 + 0.18 * (1 - easeOut((t - r.line.lockAt[index]) / 300));
          nameCard(person.name, { ...box, w: box.w * pop, h: box.h * pop }, 0, 18);
          return;
        }
      }
      const breathe = mode === 'ready' ? 0.78 + 0.14 * Math.sin(now / 700 + i * 0.37) : 0.7;
      if (lit.has(person.name)) nameCard(person.name, box, 0, 16);
      else redCard(person, box, breathe * dim);
    });
    if (r) drawFront(r, t, boxes);
  }

  function drawFront(r: Reveal, t: number, boxes: Map<string, Box>) {
    const panel = smooth((t - 1900) / 600);
    const rect = wallRect();
    if (panel > 0) {
      g.save();
      g.globalAlpha = 0.74 * panel;
      g.fillStyle = `rgb(${SHADE_RGB})`;
      roundRect(g, rect.x, rect.y + 2, rect.w, rect.h - 4, 18);
      g.fill();
      g.globalAlpha = 0.8 * panel;
      g.strokeStyle = '#ffd36b';
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
    }
    const front = frontBoxes(r.winners.length);
    const flying: { u: number; name: string; box: Box }[] = [];
    r.winners.forEach((winner, i) => {
      if (t < r.line.leapAt[i]) return;
      const u = clamp((t - r.line.leapAt[i]) / r.line.flyMs);
      const box = lerpBox(boxes.get(winner.name)!, front[i], smooth(u));
      const lift = Math.sin(Math.PI * u);
      const bump = 1 + 0.45 * lift; // 先扑向观众再落位
      flying.push({ u, name: winner.name, box: { x: box.x, y: box.y - 40 * lift, w: box.w * bump, h: box.h * bump } });
    });
    flying.sort((a, b) => Number(a.u < 1) - Number(b.u < 1)); // 飞行中的画在最上层
    for (const f of flying) nameCard(f.name, f.box, smooth((f.u - 0.45) / 0.55), f.u < 1 ? 36 : 12);
  }

  function frame(now: number) {
    resize();
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    const { W, H } = area;
    backdrop.draw(g, W, H, dt, now, mode === 'spin' ? 8 : 1);
    drawScene(now);

    const r = mode === 'reveal' ? reveal : null;
    if (r && r.onDone && now - r.startedAt >= r.line.end) {
      const done = r.onDone;
      r.onDone = null;
      if (r.celebrate) timers = [0.2, 0.5, 0.8].map((x, i) => ({ at: now + i * 220, x, y: i === 1 ? 0.24 : 0.36 }));
      done();
    }
    while (timers.length && timers[0].at <= now) {
      const burst = timers.shift()!;
      sparks.burst(W * burst.x, H * burst.y, 110, 360);
    }
    sparks.draw(g, dt);
    g.globalAlpha = 1;
    frameId = requestAnimationFrame(frame);
  }

  function reset(next: StagePerson[]) {
    pool = next;
    sparks.clear();
    timers = [];
    lit = new Set();
  }

  resize();
  frameId = requestAnimationFrame(frame);

  return {
    showReady(next) {
      movedFrom = pool.length ? wallBoxes() : new Map();
      movedAt = performance.now();
      reset(next);
      reveal = null;
      mode = 'ready';
    },
    spin(count) {
      spinCount = count;
      mode = 'spin';
    },
    reveal({ pool: next, winners, instant, onDone }: WallRevealInput) {
      resize();
      reset(next);
      movedFrom = new Map();
      const line = wallTimeline(winners.length);
      reveal = {
        winners,
        order: new Map(winners.map((w, i) => [w.name, i])),
        line,
        startedAt: performance.now() - (instant ? line.end + 100_000 : 0),
        onDone,
        celebrate: !instant,
      };
      mode = 'reveal';
    },
    destroy() {
      cancelAnimationFrame(frameId);
    },
  };
}
