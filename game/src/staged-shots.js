// Staged scenes for screenshots: ?shot=start|turn|dim|breath (with &seed=N)
// freezes one moment of the session instead of running the loop, so the same
// seed always renders the same picture. The four scenes tell the session's
// story: bright opening, mid-turn, late and dim, and the breathing cue.
import { createTideRings } from './tide-rings.js';
import { createSessionArc, setSessionArc } from './session-arc.js';
import { createBreathingCue, stageBreathingCue, PHASE_IN } from './breathing-cue.js';
import { SCREEN_BREATH, SCREEN_PLAY } from './render-scene.js';

/** Settle the first `count` shells across the rings and bloom their glow fully. */
function settleSome(rings, count) {
  let done = 0;
  for (const ring of rings.rings) {
    for (const shell of ring.shells) {
      if (done >= count) break;
      shell.settled = true;
      shell.glow = 1;
      done += 1;
    }
    if (done >= count) break;
  }
  rings.settledCount = count;
}

/**
 * Build the frozen scene for a shot name. Returns everything the renderer
 * needs, with `now` fixed so sparkle and glows land the same way every time.
 */
export function stageShotScene(name, random) {
  const rings = createTideRings(random);
  const arc = createSessionArc();
  const breathing = createBreathingCue();

  if (name === 'turn') {
    settleSome(rings, 4);
    rings.rings[0].angle = 1.1;
    rings.rings[1].angle = 2.2;
    rings.rings[2].angle = 0.6;
    rings.activeRing = 1;
    setSessionArc(arc, 0.38);
    return { screen: SCREEN_PLAY, rings, arc, breathing, now: 12.5, showHelp: false };
  }
  if (name === 'dim') {
    settleSome(rings, 9);
    rings.rings[0].angle = 2.4;
    rings.rings[1].angle = 1.3;
    rings.rings[2].angle = 2.9;
    rings.activeRing = 2;
    setSessionArc(arc, 0.88);
    return { screen: SCREEN_PLAY, rings, arc, breathing, now: 40.25, showHelp: false };
  }
  if (name === 'breath') {
    settleSome(rings, rings.totalShells);
    setSessionArc(arc, 1);
    stageBreathingCue(breathing, PHASE_IN, 2.6);
    return { screen: SCREEN_BREATH, rings, arc, breathing, now: 55.0, showHelp: false };
  }
  // 'start' and anything unknown: the bright opening, nothing settled yet.
  rings.rings[0].angle = 0.35;
  rings.rings[1].angle = 1.2;
  rings.rings[2].angle = 2.1;
  rings.activeRing = 0;
  setSessionArc(arc, 0);
  return { screen: SCREEN_PLAY, rings, arc, breathing, now: 3.0, showHelp: true };
}
