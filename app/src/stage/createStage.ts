import { createBackdrop } from './backdrop';
import { cardScale, layoutBall, rotatePoint, type BallPoint } from './ball';
import type { RevealInput, StageController, StagePerson } from './controller';
import { drawCard, drawFinder, drawHole, fitText, FONT, lerpBox, makeSprite, type Box } from './drawing';
import { bigBox, slotBox, soloBox, stageArea } from './layout';
import { clamp, easeOut, lerp, smooth } from './math';
import { SHADE_RGB } from './palette';
import { createSparks, drawNameParticles, sampleName, type NameParticles } from './particles';
import { buildSequence, poseAt, type Sequence } from './timeline';

interface BallCard extends BallPoint { person: StagePerson; sprite: HTMLCanvasElement; sx: number; sy: number; ss: number }
interface Reveal { seq: Sequence; winners: StagePerson[]; prizeName: string; startedAt: number; events: { at: number; run: () => void }[]; onDone: (() => void) | null; particles: NameParticles | null }

export function createStage(canvas: HTMLCanvasElement): StageController {
  const g = canvas.getContext('2d')!;
  const backdrop = createBackdrop();
  const sparks = createSparks();
  const sprites = new Map<string, HTMLCanvasElement>();
  let area = stageArea(1280, 720);
  let ball: BallCard[] = [];
  let mode: 'ready' | 'spin' | 'reveal' = 'ready';
  let reveal: Reveal | null = null;
  let rot = 0;
  let tilt = 0.28;
  let speed = 0.18;
  let radius = 0;
  let centerY = 0;
  let dim = 1;
  let shade = 0; // 揭晓时背景压暗的程度，让中奖卡从红色背景里跳出来
  let last = performance.now();
  let frameId = 0;

  function setBall(pool: StagePerson[]) {
    const byName = new Map(pool.map((p) => [p.name, p]));
    ball = layoutBall(pool.map((p) => p.name)).map((point) => {
      const person = byName.get(point.id)!;
      let sprite = sprites.get(person.name);
      if (!sprite) sprites.set(person.name, (sprite = makeSprite(person)));
      return { ...point, person, sprite, sx: 0, sy: 0, ss: 1 };
    });
  }

  const nameCenter = () => area.top + area.height * 0.45;
  function sampleParticles(r: Reveal) {
    r.particles = r.seq.single ? sampleName(r.winners[0].name, area.W, area.H, nameCenter(), area.height * 0.55) : null;
  }

  function resize() {
    const W = canvas.clientWidth || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width === Math.round(W * ratio) && canvas.height === Math.round(H * ratio)) return;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    area = stageArea(W, H);
    if (reveal) sampleParticles(reveal);
  }

  /** 球正前方那张卡的位置和大小。 */
  function frontBox(grow: number): Box {
    const k = (2.6 / 1.6) * (radius / 300) * 0.82 * cardScale(ball.length);
    return { x: area.W / 2, y: centerY, w: 74 * k * grow, h: 35 * k * grow };
  }

  function drawMulti(r: Reveal, t: number) {
    const count = r.winners.length;
    const finalAt = r.seq.finalAt!;
    const slotsAlpha = 1 - clamp((t - finalAt) / 300);
    if (slotsAlpha > 0) r.winners.forEach((_, i) => drawHole(g, slotBox(area, i, count), 0.6 * slotsAlpha, '?'));
    r.seq.segs.forEach((seg, i) => {
      if (t < seg.lockAt) return;
      const grow = 1 + 0.65 * easeOut((t - seg.lockAt) / 220);
      const lit = easeOut((t - seg.lockAt) / (seg.leaveAt - seg.lockAt));
      const fly = smooth((t - seg.leaveAt) / r.seq.flyMs);
      const final = smooth((t - finalAt) / 800);
      let box = frontBox(grow);
      if (fly > 0) box = lerpBox(box, slotBox(area, i, count), fly);
      if (final > 0) box = lerpBox(slotBox(area, i, count), bigBox(area, i, count), final);
      drawCard(g, box, lerp(0.3 * lit, 1, fly), r.winners[i].name, r.prizeName, lerp(34, 14, fly) + 20 * final, 1);
    });
  }

  function drawSolo(r: Reveal, t: number, now: number) {
    const seg = r.seq.segs[0];
    if (t < seg.lockAt) return;
    const person = r.winners[0];
    const big = soloBox(area);
    const grow = 1 + 0.65 * easeOut((t - seg.lockAt) / 260);
    const pull = smooth((t - r.seq.pullAt!) / 900);
    const after = t - r.seq.shatterAt!;
    if (after < 260) {
      drawCard(g, lerpBox(frontBox(grow), big, pull), lerp(0.3 * easeOut((t - seg.lockAt) / 700), 1, pull), person.name, r.prizeName, 34 + 26 * pull, 1 - clamp(after / 260));
    }
    if (after < 0 || !r.particles) return;
    drawNameParticles(g, r.particles, big, after, now, area.W, area.H);
    const shown = easeOut((after - 2000) / 800);
    if (shown <= 0) return;
    g.save();
    g.globalAlpha = shown;
    g.shadowColor = 'rgba(255,170,30,1)';
    g.shadowBlur = 40;
    g.fillStyle = '#fff0c0';
    g.font = `bold ${r.particles.size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(person.name, area.W / 2, nameCenter(), area.W * 0.84);
    g.shadowBlur = 0;
    const labelY = Math.min(area.bottom - 16, nameCenter() + r.particles.size * 0.72);
    fitText(g, r.prizeName, area.W / 2, labelY, area.W * 0.6, 28 * area.unit);
    g.restore();
  }

  function frame(now: number) {
    resize();
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    const r = mode === 'reveal' ? reveal : null;
    const t = r ? now - r.startedAt : 0;
    const locking = !!r && t < (r.seq.single ? r.seq.pullAt! : r.seq.finalAt!);
    const multiLocking = locking && !r!.seq.single;
    const ballBottom = multiLocking ? slotBox(area, 0, r!.winners.length).y - slotBox(area, 0, r!.winners.length).h / 2 : area.bottom;
    const zoom = mode === 'spin' ? 1.08 : !r || locking ? 1 : 0.75;
    const k = Math.min(1, dt * 3);
    const wantedRadius = (ballBottom - area.top) * 0.45 * zoom;
    const wantedCenter = (area.top + ballBottom) / 2;
    radius = radius ? radius + (wantedRadius - radius) * k : wantedRadius;
    centerY = centerY ? centerY + (wantedCenter - centerY) * k : wantedCenter;
    dim += ((!r ? 1 : locking ? 0.62 : 0.12) - dim) * Math.min(1, dt * 4);
    shade += ((!r ? 0 : locking ? 0.2 : 0.55) - shade) * Math.min(1, dt * 4);

    if (r) {
      ({ rot, tilt } = poseAt(r.seq, t));
    } else {
      speed += ((mode === 'spin' ? 3.6 : 0.18) - speed) * Math.min(1, dt * 2.2);
      rot += speed * dt;
      tilt += (0.28 + Math.sin(now / 4000) * 0.12 - tilt) * k;
    }

    const { W, H } = area;
    backdrop.draw(g, W, H, dt, now, mode === 'spin' ? 8 : 1);
    if (shade > 0.01) {
      g.globalAlpha = 1;
      g.fillStyle = `rgba(${SHADE_RGB},${shade})`;
      g.fillRect(0, 0, W, H);
    }

    const scale = cardScale(ball.length);
    for (const card of ball) {
      const p = rotatePoint(card, rot, tilt);
      card.ss = 2.6 / (2.6 - p.z);
      card.sx = W / 2 + p.x * radius * card.ss;
      card.sy = centerY + p.y * radius * card.ss;
    }
    for (const card of [...ball].sort((a, b) => a.ss - b.ss)) {
      const z = 2.6 - 2.6 / card.ss;
      const s = card.ss * (radius / 300) * 0.82 * scale;
      const box = { x: card.sx, y: card.sy, w: 74 * s, h: 35 * s };
      const seg = r?.seq.segs.find((item) => item.id === card.id);
      if (seg && t >= seg.lockAt) {
        drawHole(g, box, Math.max(0, z) * (locking ? 0.8 : 0.15)); // 卡已取走，留空位
        continue;
      }
      g.globalAlpha = (0.1 + 0.9 * Math.pow(clamp((z + 1) / 2), 1.8)) * dim;
      g.drawImage(card.sprite, box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
    }

    if (mode === 'spin') drawFinder(g, frontBox(1.95), -1);
    if (r) {
      if (t < r.seq.segs[r.seq.segs.length - 1].leaveAt) {
        const locked = r.seq.segs.filter((item) => t >= item.lockAt).at(-1);
        drawFinder(g, frontBox(1.95), locked ? t - locked.lockAt : -1);
      }
      if (r.seq.single) drawSolo(r, t, now);
      else drawMulti(r, t);
      while (r.events.length && r.events[0].at <= t) r.events.shift()!.run();
      if (r.onDone && t >= r.seq.end) {
        const done = r.onDone;
        r.onDone = null;
        done();
      }
    }
    sparks.draw(g, dt);
    g.globalAlpha = 1;
    frameId = requestAnimationFrame(frame);
  }

  function celebrations(seq: Sequence, count: number) {
    if (!seq.single) {
      return [{ at: seq.end, run: () => { for (let i = 0; i < count; i++) { const b = bigBox(area, i, count); sparks.burst(b.x, b.y - b.h / 2, 50, 280); } } }];
    }
    const shatter = seq.shatterAt!;
    return [
      { at: shatter, run: () => sparks.burst(area.W / 2, area.middle, 90, 420) },
      ...[2200, 2700, 3300].map((after, i) => ({ at: shatter + after, run: () => sparks.burst(area.W * (0.25 + 0.25 * i), area.H * (i === 1 ? 0.25 : 0.38), 140, 380) })),
    ];
  }

  resize();
  frameId = requestAnimationFrame(frame);

  return {
    showReady(pool) {
      setBall(pool);
      sparks.clear();
      reveal = null;
      mode = 'ready';
    },
    spin() {
      mode = 'spin';
    },
    reveal(input: RevealInput) {
      resize();
      setBall(input.pool);
      sparks.clear();
      const targets = input.winners.map((w) => ball.find((c) => c.id === w.name)!);
      const seq = buildSequence({ targets, rot, tilt, speed, long: input.long });
      reveal = {
        seq,
        winners: input.winners,
        prizeName: input.prizeName,
        startedAt: performance.now() - (input.instant ? seq.end + 100_000 : 0),
        events: input.instant ? [] : celebrations(seq, input.winners.length),
        onDone: input.onDone,
        particles: null,
      };
      sampleParticles(reveal);
      mode = 'reveal';
    },
    destroy() {
      cancelAnimationFrame(frameId);
    },
  };
}
