// The closing breathing cue: once every tile has settled, the session ends on
// three slow breaths — in for four seconds, out for six — paced by a circle
// that swells and eases back. After the last breath the scene rests. There is
// no fail state here either; the cue simply plays out and waits, quietly.
import { BREATH } from './config.js';

export const PHASE_IN = 'in';
export const PHASE_OUT = 'out';
export const PHASE_REST = 'rest';

export function createBreathing() {
  return {
    phase: PHASE_IN,
    /** Seconds into the current phase. */
    t: 0,
    cycle: 0,
    /** 0..1 fullness of the breath, eased for drawing. */
    fullness: 0,
  };
}

/** Ease a 0..1 ramp so the circle swells and settles like a real breath. */
function easeBreath(x) {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
}

/** Advance the breathing cue one fixed step. */
export function stepBreathing(breathing, dt) {
  if (breathing.phase === PHASE_REST) return;
  breathing.t += dt;
  if (breathing.phase === PHASE_IN) {
    breathing.fullness = easeBreath(breathing.t / BREATH.inSeconds);
    if (breathing.t >= BREATH.inSeconds) {
      breathing.phase = PHASE_OUT;
      breathing.t = 0;
    }
  } else {
    breathing.fullness = 1 - easeBreath(breathing.t / BREATH.outSeconds);
    if (breathing.t >= BREATH.outSeconds) {
      breathing.cycle += 1;
      breathing.t = 0;
      breathing.phase = breathing.cycle >= BREATH.cycles ? PHASE_REST : PHASE_IN;
      if (breathing.phase === PHASE_REST) breathing.fullness = 0;
    }
  }
}

/** The cue words for the current phase, shown large and calm. */
export function breathLabel(breathing) {
  if (breathing.phase === PHASE_IN) return 'breathe in';
  if (breathing.phase === PHASE_OUT) return 'breathe out';
  return 'good night';
}

/** The breathing circle's radius right now. */
export function breathRadius(breathing) {
  return BREATH.minRadius + (BREATH.maxRadius - BREATH.minRadius) * breathing.fullness;
}

/** Freeze the cue mid-breath, for staged screenshot scenes. */
export function stageBreathing(breathing, phase, t) {
  breathing.phase = phase;
  breathing.t = t;
  breathing.cycle = 1;
  breathing.fullness =
    phase === PHASE_IN
      ? easeBreath(t / BREATH.inSeconds)
      : 1 - easeBreath(t / BREATH.outSeconds);
}
