// The puzzle itself: three concentric tide rings, each carrying shells that
// drift along its track toward resting pools fixed on that track. The player
// chooses one ring and turns it (drag or keys); a shell settles, softly
// glowing, the moment it drifts into its pool, and stays there. There is no
// fail state: an unsettled shell simply waits for its ring to come around
// again. Pure state and rules, no drawing, no browser.
import { TIDE_RINGS, TURN } from './tide-config.js';
import { seededRange } from './seeded-random.js';

const TAU = Math.PI * 2;

/** The shortest signed distance between two angles, in (-PI, PI]. */
export function angleGap(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/**
 * A fresh set of tide rings. Resting pools sit evenly around each track; each
 * shell starts at a seeded offset from its own pool, so turning a ring settles
 * its shells one by one in a scattered order. `spin` on each shell is its own
 * slow self-turn, purely for the drawing.
 */
export function createTideRings(random) {
  const rings = TIDE_RINGS.map((spec, ringIndex) => {
    const shells = [];
    for (let i = 0; i < spec.shells; i++) {
      const pool = (i / spec.shells) * TAU - Math.PI / 2 + ringIndex * 0.5;
      shells.push({
        pool,
        /** Where the shell sits on its ring, relative to the ring's angle. The
         *  starting offsets step around the track so no two shells begin on
         *  top of each other, each with a little seeded jitter of its own. */
        offset: pool + 0.9 + i * ((TAU / spec.shells) * 1.37) + seededRange(random, -0.25, 0.25),
        settled: false,
        /** 0..1, how fully the settle glow has bloomed (eased, never a jump). */
        glow: 0,
        spin: seededRange(random, 0, TAU),
        spinSpeed: seededRange(random, 0.015, 0.04),
        /** Spiral turns that name the shell, so each shell reads as its own. */
        turns: 2 + Math.floor(random() * 3),
      });
    }
    return {
      radius: spec.radius,
      drift: spec.drift,
      angle: 0,
      velocity: 0,
      shells,
    };
  });
  const total = rings.reduce((sum, ring) => sum + ring.shells.length, 0);
  return {
    rings,
    /** Which ring the player's hands are on (0 = innermost). */
    activeRing: 0,
    totalShells: total,
    settledCount: 0,
    /** Set for one step when a shell settles, so the loop can sound a soft tone. */
    justSettled: false,
  };
}

/** Where a shell currently sits: its pool once settled, else on its ring. */
export function shellAngle(ring, shell) {
  return shell.settled ? shell.pool : ring.angle + shell.offset;
}

/** Choose which ring the player's hands turn. Wraps around the three rings. */
export function chooseRing(state, index) {
  const count = state.rings.length;
  state.activeRing = ((index % count) + count) % count;
}

/**
 * Advance every ring one fixed step. `lean` is -1..1 from held keys and
 * `dragVelocity` a radians-per-second nudge from the pointer; both turn only
 * the active ring. Every ring always keeps its own slow drift, so the puzzle
 * never fully stops.
 */
export function stepTideRings(state, dt, lean, dragVelocity) {
  state.justSettled = false;
  const blend = 1 - Math.pow(TURN.damping, dt * 60);
  for (let r = 0; r < state.rings.length; r++) {
    const ring = state.rings[r];
    const hands = r === state.activeRing ? lean * TURN.keySpeed + dragVelocity : 0;
    const target = ring.drift + hands;
    // Ease the velocity toward its target: turns start and end like heavy water.
    ring.velocity += (target - ring.velocity) * blend;
    ring.angle = (ring.angle + ring.velocity * dt) % TAU;

    for (const shell of ring.shells) {
      shell.spin += shell.spinSpeed * dt;
      if (shell.settled) {
        shell.glow = Math.min(1, shell.glow + dt * 0.8);
        continue;
      }
      const gap = Math.abs(angleGap(ring.angle + shell.offset, shell.pool));
      if (gap <= TURN.settleWindow) {
        shell.settled = true;
        state.settledCount += 1;
        state.justSettled = true;
      }
    }
  }
}

/** Session progress 0..1: settled shells over all shells. Drives the arc. */
export function ringsProgress(state) {
  return state.settledCount / state.totalShells;
}

/** True once every shell has settled and the breathing cue may begin. */
export function ringsComplete(state) {
  return state.settledCount >= state.totalShells;
}
