// Gradual dimming: the scene's brightness eases from the bright opening toward
// the dim end as tiles settle, with a very slow extra drift so the evening keeps
// deepening even between settles. The displayed brightness only ever eases
// toward its target — there is no sudden jump in light, ever. Colours are
// [bright, dim] pairs from the palette; this module lerps between them.
import { DIM, PALETTE } from './config.js';

/** Parse a #rrggbb colour into [r, g, b] once, at boot. */
function parseHex(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

const parsed = new Map();
function pair(name) {
  if (!parsed.has(name)) {
    const [bright, dim] = PALETTE[name];
    parsed.set(name, [parseHex(bright), parseHex(dim)]);
  }
  return parsed.get(name);
}

/** The palette colour `name` at dimming `t` (0 = bright opening, 1 = dim end). */
export function dimColor(name, t) {
  const [bright, dim] = pair(name);
  const r = Math.round(bright[0] + (dim[0] - bright[0]) * t);
  const g = Math.round(bright[1] + (dim[1] - bright[1]) * t);
  const b = Math.round(bright[2] + (dim[2] - bright[2]) * t);
  return `rgb(${r},${g},${b})`;
}

/** The same colour with an alpha, for soft glows and guides. */
export function dimColorA(name, t, alpha) {
  const [bright, dim] = pair(name);
  const r = Math.round(bright[0] + (dim[0] - bright[0]) * t);
  const g = Math.round(bright[1] + (dim[1] - bright[1]) * t);
  const b = Math.round(bright[2] + (dim[2] - bright[2]) * t);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * The dimming state: `shown` is what the renderer uses, easing toward `target`.
 * The target follows puzzle progress from bright to dim, plus the slow drift.
 */
export function createDimming() {
  return { shown: 0, target: 0, elapsed: 0 };
}

/** Advance dimming one fixed step. `progress` is settled tiles over all tiles. */
export function stepDimming(dimming, dt, progress) {
  dimming.elapsed += dt;
  const fromProgress = progress;
  const fromDrift = Math.min(0.25, dimming.elapsed * DIM.driftPerSecond * 10);
  dimming.target = Math.min(1, fromProgress * 0.92 + fromDrift);
  const blend = 1 - Math.exp(-DIM.easeRate * dt);
  dimming.shown += (dimming.target - dimming.shown) * blend;
}

/** Overall brightness 0..1 implied by the dimming (for the quieting curve too). */
export function brightnessOf(dimming) {
  return DIM.bright + (DIM.dim - DIM.bright) * dimming.shown;
}

/** Freeze dimming at a fixed point, for staged screenshot scenes. */
export function setDimming(dimming, t) {
  dimming.shown = t;
  dimming.target = t;
}
