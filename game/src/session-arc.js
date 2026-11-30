// The session arc: the scene's light eases from the bright dusk opening
// toward the dim late evening as shells settle, with a very slow extra drift
// so the evening keeps deepening even between settles. The displayed light
// only ever eases toward its target — there is no sudden jump in light, ever.
// Colours are [bright, dim] pairs from the palette; this module lerps between
// them, and the same arc value quiets the sound.
import { ARC, PALETTE } from './tide-config.js';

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

/** The palette colour `name` at arc `t` (0 = bright opening, 1 = dim end). */
export function arcColor(name, t) {
  const [bright, dim] = pair(name);
  const r = Math.round(bright[0] + (dim[0] - bright[0]) * t);
  const g = Math.round(bright[1] + (dim[1] - bright[1]) * t);
  const b = Math.round(bright[2] + (dim[2] - bright[2]) * t);
  return `rgb(${r},${g},${b})`;
}

/** The same colour with an alpha, for soft glows and pools. */
export function arcColorA(name, t, alpha) {
  const [bright, dim] = pair(name);
  const r = Math.round(bright[0] + (dim[0] - bright[0]) * t);
  const g = Math.round(bright[1] + (dim[1] - bright[1]) * t);
  const b = Math.round(bright[2] + (dim[2] - bright[2]) * t);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * The arc state: `shown` is what the renderer uses, easing toward `target`.
 * The target follows shell progress from bright to dim, plus the slow drift.
 */
export function createSessionArc() {
  return { shown: 0, target: 0, elapsed: 0 };
}

/** Advance the arc one fixed step. `progress` is settled shells over all shells. */
export function stepSessionArc(arc, dt, progress) {
  arc.elapsed += dt;
  const fromProgress = progress;
  const fromDrift = Math.min(0.25, arc.elapsed * ARC.driftPerSecond * 10);
  arc.target = Math.min(1, fromProgress * 0.92 + fromDrift);
  const blend = 1 - Math.exp(-ARC.easeRate * dt);
  arc.shown += (arc.target - arc.shown) * blend;
}

/** Overall brightness 0..1 implied by the arc (for the quieting curve too). */
export function brightnessOf(arc) {
  return ARC.bright + (ARC.dim - ARC.bright) * arc.shown;
}

/** Freeze the arc at a fixed point, for staged screenshot scenes. */
export function setSessionArc(arc, t) {
  arc.shown = t;
  arc.target = t;
}
