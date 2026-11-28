// Staged scenes for screenshots: ?shot=start|turn|dim|breath (with &seed=N)
// freezes one moment of the session instead of running the loop, so the same
// seed always renders the same picture. The four scenes tell the session's
// story: bright opening, mid-turn, late and dim, and the breathing cue.
import { createPuzzle } from './puzzle.js';
import { createDimming, setDimming } from './dimming.js';
import { createBreathing, stageBreathing, PHASE_IN } from './breathing.js';
import { SCREEN_BREATH, SCREEN_PLAY } from './render.js';

/** Settle the first `count` tiles and bloom their glow fully. */
function settleSome(puzzle, count) {
  for (let i = 0; i < count && i < puzzle.tiles.length; i++) {
    puzzle.tiles[i].settled = true;
    puzzle.tiles[i].glow = 1;
  }
  puzzle.settledCount = count;
}

/**
 * Build the frozen scene for a shot name. Returns everything the renderer
 * needs, with `now` fixed so twinkles and glows land the same way every time.
 */
export function stageShot(name, random) {
  const puzzle = createPuzzle(random);
  const dimming = createDimming();
  const breathing = createBreathing();

  if (name === 'turn') {
    settleSome(puzzle, 3);
    puzzle.angle = 1.15;
    setDimming(dimming, 0.38);
    return { screen: SCREEN_PLAY, puzzle, dimming, breathing, now: 12.5, showHelp: false };
  }
  if (name === 'dim') {
    settleSome(puzzle, 7);
    puzzle.angle = 2.6;
    setDimming(dimming, 0.88);
    return { screen: SCREEN_PLAY, puzzle, dimming, breathing, now: 40.25, showHelp: false };
  }
  if (name === 'breath') {
    settleSome(puzzle, 8);
    setDimming(dimming, 1);
    stageBreathing(breathing, PHASE_IN, 2.6);
    return { screen: SCREEN_BREATH, puzzle, dimming, breathing, now: 55.0, showHelp: false };
  }
  // 'start' and anything unknown: the bright opening, nothing settled yet.
  puzzle.angle = 0.35;
  setDimming(dimming, 0);
  return { screen: SCREEN_PLAY, puzzle, dimming, breathing, now: 3.0, showHelp: true };
}
