// The closing breathing cue: once every shell has settled, the session ends
// on three slow breaths — in for four seconds, out for six — paced by a
// circle that swells and eases back. After the last breath the scene rests.
// There is no fail state here either; the cue simply plays out and waits,
// quietly.
import { BREATH } from './tide-config.js';

export const PHASE_IN = 'in';
export const PHASE_OUT = 'out';
export const PHASE_REST = 'rest';

/** A fresh breathing cue, at the bottom of its first breath in. */
export function createBreathingCue() {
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
export function stepBreathingCue(cue, dt) {
  if (cue.phase === PHASE_REST) return;
  cue.t += dt;
  if (cue.phase === PHASE_IN) {
    cue.fullness = easeBreath(cue.t / BREATH.inSeconds);
    if (cue.t >= BREATH.inSeconds) {
      cue.phase = PHASE_OUT;
      cue.t = 0;
    }
  } else {
    cue.fullness = 1 - easeBreath(cue.t / BREATH.outSeconds);
    if (cue.t >= BREATH.outSeconds) {
      cue.cycle += 1;
      cue.t = 0;
      cue.phase = cue.cycle >= BREATH.cycles ? PHASE_REST : PHASE_IN;
      if (cue.phase === PHASE_REST) cue.fullness = 0;
    }
  }
}

/** The cue words for the current phase, shown large and calm. */
export function breathLabel(cue) {
  if (cue.phase === PHASE_IN) return 'breathe in';
  if (cue.phase === PHASE_OUT) return 'breathe out';
  return 'good night';
}

/** The breathing circle's radius right now. */
export function breathRadius(cue) {
  return BREATH.minRadius + (BREATH.maxRadius - BREATH.minRadius) * cue.fullness;
}

/** Freeze the cue mid-breath, for staged screenshot scenes. */
export function stageBreathingCue(cue, phase, t) {
  cue.phase = phase;
  cue.t = t;
  cue.cycle = 1;
  cue.fullness =
    phase === PHASE_IN
      ? easeBreath(t / BREATH.inSeconds)
      : 1 - easeBreath(t / BREATH.outSeconds);
}
