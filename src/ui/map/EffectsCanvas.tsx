/**
 * Canvas layer over the SVG map for animated effects: crossing arcs (a teal dashed
 * line for undersea cables, a printed dotted arc for satellites, a short teal stroke
 * for land), arrival ripples, bubble pop bursts, and "+N COMPUTE" floats.
 */
import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef } from 'react';

import { useGameStore } from '../../store/gameStore';
import type { SimEvent } from '../../sim/types';
import { bubblePoint } from './bubblePosition';
import { MAP_COLORS } from './colors';
import { getMapLayout, type Point } from './layout';
import { toScreen, useMapProjector, type MapTransform } from './mapProjector';

type ArcKind = 'land' | 'cable' | 'satellite' | 'launch';
type EffectKind = ArcKind | 'pop';

interface Effect {
  kind: EffectKind;
  from: Point | null;
  to: Point;
  start: number;
  /** Text that floats up from `to` once the effect arrives, such as "+3". */
  label?: string;
  /** Pop color: butter for COMPUTE, violet for a Leak. */
  color?: string;
}

/** Timings in milliseconds. */
const DRAW_MS: Record<EffectKind, number> = {
  land: 700,
  cable: 1300,
  satellite: 1500,
  launch: 0,
  pop: 0,
};
const HOLD_MS = 1400;
const FADE_MS = 700;
const RIPPLE_MS = 1100;
const POP_MS = 650;
const FLOAT_MS = 1500;
const POP_PARTICLES = 9;
const BUTTER = '#f2c14e';
const VIOLET = '#7b4dff';
const ARC_SAMPLES = 48;
const MAX_EFFECTS = 40;

const STYLES: Record<
  Exclude<ArcKind, 'launch'>,
  { color: string; width: number; dash: number[] }
> = {
  land: { color: MAP_COLORS.teal, width: 2, dash: [] },
  cable: { color: MAP_COLORS.teal, width: 2, dash: [7, 5] },
  satellite: { color: MAP_COLORS.ink, width: 2.6, dash: [0.1, 5.5] },
};

function lifetime(effect: Effect): number {
  if (effect.kind === 'pop') return Math.max(POP_MS, FLOAT_MS);
  return DRAW_MS[effect.kind] + Math.max(HOLD_MS, RIPPLE_MS, FLOAT_MS) + FADE_MS;
}

/** "+3", or "+1.5" for a half-value auto-collected bubble. */
function plus(amount: number): string {
  return `+${Number.isInteger(amount) ? amount : amount.toFixed(1)}`;
}

function drawFloat(
  ctx: CanvasRenderingContext2D,
  [x, y]: Point,
  text: string,
  age: number,
  reduceMotion: boolean,
) {
  if (age < 0 || age > FLOAT_MS) return;
  const t = age / FLOAT_MS;
  const rise = reduceMotion ? 0 : 26 * t;
  ctx.save();
  ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
  ctx.font = '900 14px "Nunito Variable", Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = BUTTER;
  ctx.strokeText(text, x, y - 16 - rise);
  ctx.fillStyle = MAP_COLORS.ink;
  ctx.fillText(text, x, y - 16 - rise);
  ctx.restore();
}

function drawPop(
  ctx: CanvasRenderingContext2D,
  [x, y]: Point,
  age: number,
  reduceMotion: boolean,
  color = BUTTER,
) {
  if (age > POP_MS) return;
  const t = age / POP_MS;
  ctx.save();
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 10 + t * 18, 0, Math.PI * 2);
  ctx.stroke();
  if (!reduceMotion) {
    ctx.fillStyle = color;
    for (let i = 0; i < POP_PARTICLES; i++) {
      const angle = (i / POP_PARTICLES) * Math.PI * 2;
      const r = 8 + t * 26;
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(angle) * r,
        y + Math.sin(angle) * r,
        2.6 * (1 - t) + 0.6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Quadratic arc from a to b, bowed upward like a flight path on a printed map. */
function arcPoints(a: Point, b: Point, bow: number): Point[] {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy) || 1;
  // Normal pointing up the page.
  let nx = -dy / length;
  let ny = dx / length;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const cx = mx + nx * length * bow;
  const cy = my + ny * length * bow;
  const points: Point[] = [];
  for (let i = 0; i <= ARC_SAMPLES; i++) {
    const t = i / ARC_SAMPLES;
    const u = 1 - t;
    points.push([
      u * u * a[0] + 2 * u * t * cx + t * t * b[0],
      u * u * a[1] + 2 * u * t * cy + t * t * b[1],
    ]);
  }
  return points;
}

/**
 * Cable and satellite links may be shorter across the map's seam. Returns one or two
 * arcs in map units; the second is the same arc shifted by a map width so the part
 * that runs off one edge comes back on the other.
 */
/**
 * The arc in map units. The map wraps around, so the arc's start moves by a whole
 * world width when that is shorter: a cable from Japan to California crosses the
 * Pacific instead of the whole map.
 */
function arcPath(from: Point, to: Point, kind: ArcKind, mapWidth: number): Point[] {
  const bow = kind === 'land' ? 0.18 : 0.28;
  const dx = to[0] - from[0];
  const shift = Math.abs(dx) <= mapWidth / 2 ? 0 : dx > 0 ? mapWidth : -mapWidth;
  return arcPoints([from[0] + shift, from[1]], to, bow);
}

/** Margin for wrapping effects onto the visible copy of the world. */
const WRAP_MARGIN = 80;

function draw(
  ctx: CanvasRenderingContext2D,
  effects: readonly Effect[],
  t: MapTransform,
  now: number,
  mapWidth: number,
  reduceMotion: boolean,
) {
  for (const effect of effects) {
    // Every point of one effect moves by the same whole number of world widths, onto
    // the copy of the world where its destination is on screen.
    const rawTo = effect.to[0] * t.scale + t.tx;
    const shift = toScreen(t, effect.to, WRAP_MARGIN)[0] - rawTo;
    const toPx = (p: Point): Point => [p[0] * t.scale + t.tx + shift, p[1] * t.scale + t.ty];
    const age = now - effect.start;
    if (effect.kind === 'pop') {
      drawPop(ctx, toPx(effect.to), age, reduceMotion, effect.color);
      if (effect.label) drawFloat(ctx, toPx(effect.to), effect.label, age, reduceMotion);
      continue;
    }
    const drawMs = reduceMotion ? 0 : DRAW_MS[effect.kind];
    const progress = drawMs === 0 ? 1 : Math.min(1, age / drawMs);
    const fadeStart = drawMs + HOLD_MS;
    const alpha = age < fadeStart ? 1 : Math.max(0, 1 - (age - fadeStart) / FADE_MS);
    if (alpha <= 0) continue;

    if (effect.from && effect.kind !== 'launch') {
      const style = STYLES[effect.kind];
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'round';
      ctx.setLineDash(style.dash);
      if (effect.kind === 'cable' && !reduceMotion) ctx.lineDashOffset = -age / 40;
      for (const path of [arcPath(effect.from, effect.to, effect.kind, mapWidth)]) {
        const visible = Math.max(1, Math.round(progress * (path.length - 1)));
        ctx.beginPath();
        path.slice(0, visible + 1).forEach((p, i) => {
          const [x, y] = toPx(p);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        if (progress < 1) {
          const head = path[visible];
          if (head) {
            const [x, y] = toPx(head);
            ctx.setLineDash([]);
            ctx.fillStyle = style.color;
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.setLineDash(style.dash);
          }
        }
      }
      ctx.restore();
    }

    // Arrival ripple.
    const rippleAge = age - drawMs;
    if (rippleAge >= 0 && rippleAge <= RIPPLE_MS) {
      const r = rippleAge / RIPPLE_MS;
      const [x, y] = toPx(effect.to);
      ctx.save();
      ctx.globalAlpha = (1 - r) * alpha;
      ctx.strokeStyle = MAP_COLORS.teal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 4 + r * (effect.kind === 'launch' ? 34 : 18), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (effect.label) drawFloat(ctx, toPx(effect.to), effect.label, rippleAge, reduceMotion);
  }
}

export function EffectsCanvas() {
  const projector = useMapProjector();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const effects = useRef<Effect[]>([]);
  const frame = useRef(0);
  const reduceMotion = useReducedMotion() ?? false;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const layout = getMapLayout();

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const render = (now: number) => {
      const ratio = window.devicePixelRatio || 1;
      // Clear in device pixels: with a pixel ratio below 1 (a zoomed-out page), clearing
      // after scaling would miss the right and bottom edges.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      effects.current = effects.current.filter((e) => now - e.start < lifetime(e));
      const transform = projector.current();
      if (transform) draw(ctx, effects.current, transform, now, layout.width, reduceMotion);
      frame.current = effects.current.length > 0 ? requestAnimationFrame(render) : 0;
    };

    const add = (events: readonly SimEvent[]) => {
      const now = performance.now();
      for (const event of events) {
        if (event.type === 'bubbleCollected') {
          const at = bubblePoint(event.bubble);
          if (at)
            effects.current.push({
              kind: 'pop',
              from: null,
              to: at,
              start: now,
              label: plus(event.amount),
            });
          continue;
        }
        if (event.type === 'leakCollected') {
          const at = bubblePoint(event.bubble);
          if (at)
            effects.current.push({
              kind: 'pop',
              from: null,
              to: at,
              start: now,
              label: `−${(event.research * 100).toFixed(1)}%`,
              color: VIOLET,
            });
          continue;
        }
        if (event.type !== 'regionReached' && event.type !== 'regionReentered') continue;
        const to = layout.regionById.get(event.regionId)?.anchor;
        if (!to) continue;
        const from = event.fromId ? (layout.regionById.get(event.fromId)?.anchor ?? null) : null;
        const kind: ArcKind = event.route;
        const effect: Effect = { kind, from, to, start: now };
        if (event.type === 'regionReached' && event.compute > 0) effect.label = plus(event.compute);
        effects.current.push(effect);
      }
      effects.current = effects.current.slice(-MAX_EFFECTS);
      if (effects.current.length > 0 && frame.current === 0) {
        frame.current = requestAnimationFrame(render);
      }
    };

    // The launch ripple, if the game has just started.
    const initial = useGameStore.getState().game;
    if (initial?.day === 0) add(initial.events);

    const unsubscribe = useGameStore.subscribe((state, prev) => {
      if (state.game && state.game !== prev.game && state.game.events !== prev.game?.events) {
        add(state.game.events);
      }
    });

    return () => {
      unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [projector, reduceMotion]);

  return <canvas ref={canvasRef} className="map-effects" aria-hidden="true" />;
}
