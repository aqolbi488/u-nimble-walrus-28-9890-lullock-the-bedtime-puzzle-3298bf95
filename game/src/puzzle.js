// The puzzle itself: one slow moon ring carrying eight crescent tiles. Each tile
// has a guide slot fixed in the sky; the player turns the ring (drag or keys) and
// a tile settles, softly glowing, the moment it drifts into its guide. Settled
// tiles stay where they settled. There is no fail state: an unsettled tile simply
// waits for the ring to come around again. Pure state and rules, no drawing.
import { RING } from './config.js';
import { range } from './random.js';

const TAU = Math.PI * 2;

/** The shortest signed distance between two angles, in (-PI, PI]. */
export function angleGap(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/**
 * A fresh puzzle. Guide slots sit evenly around the ring; each tile starts at a
 * seeded offset from its own guide, so a full slow turn settles them one by one
 * in a scattered order. `spin` on each tile is its own slow self-turn, purely
 * for the drawing.
 */
export function createPuzzle(random) {
  const tiles = [];
  for (let i = 0; i < RING.tiles; i++) {
    const guide = (i / RING.tiles) * TAU - Math.PI / 2;
    tiles.push({
      guide,
      /** Where the tile sits on the ring, relative to the ring's angle. The
       *  starting offsets step around the ring so no two tiles begin on top of
       *  each other, each with a little seeded jitter of its own. */
      offset: guide + 0.9 + i * ((TAU / RING.tiles) * 1.37) + range(random, -0.25, 0.25),
      settled: false,
      /** 0..1, how fully the settle glow has bloomed (eased, never a jump). */
      glow: 0,
      spin: range(random, 0, TAU),
      spinSpeed: range(random, 0.02, 0.05),
      /** Small dot pattern that names the tile, so each crescent reads as its own. */
      dots: 1 + Math.floor(random() * 4),
    });
  }
  return {
    angle: 0,
    velocity: 0,
    tiles,
    settledCount: 0,
    /** Set for one step when a tile settles, so the loop can sound a soft tone. */
    justSettled: -1,
  };
}

/** Where a tile currently sits in the sky: its guide once settled, else on the ring. */
export function tileAngle(puzzle, tile) {
  return tile.settled ? tile.guide : puzzle.angle + tile.offset;
}

/**
 * Advance the ring one fixed step. `lean` is -1..1 from held keys (0 for none);
 * `dragVelocity` is a radians-per-second nudge from the pointer while dragging.
 * The ring always keeps its slow drift, so the puzzle never fully stops.
 */
export function stepPuzzle(puzzle, dt, lean, dragVelocity) {
  puzzle.justSettled = -1;
  const target = RING.drift + lean * RING.keySpeed + dragVelocity;
  // Ease the velocity toward its target: turns start and end like a heavy moon.
  const blend = 1 - Math.pow(RING.damping, dt * 60);
  puzzle.velocity += (target - puzzle.velocity) * blend;
  puzzle.angle = (puzzle.angle + puzzle.velocity * dt) % TAU;

  for (let i = 0; i < puzzle.tiles.length; i++) {
    const tile = puzzle.tiles[i];
    tile.spin += tile.spinSpeed * dt;
    if (tile.settled) {
      tile.glow = Math.min(1, tile.glow + dt * 0.8);
      continue;
    }
    const gap = Math.abs(angleGap(puzzle.angle + tile.offset, tile.guide));
    if (gap <= RING.settleWindow) {
      tile.settled = true;
      puzzle.settledCount += 1;
      puzzle.justSettled = i;
    }
  }
}

/** Session progress 0..1: settled tiles over all tiles. Drives dimming and quieting. */
export function puzzleProgress(puzzle) {
  return puzzle.settledCount / puzzle.tiles.length;
}

/** True once every tile has settled and the breathing cue may begin. */
export function puzzleComplete(puzzle) {
  return puzzle.settledCount >= puzzle.tiles.length;
}
