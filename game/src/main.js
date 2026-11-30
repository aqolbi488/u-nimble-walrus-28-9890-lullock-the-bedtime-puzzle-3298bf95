// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. One session flows through three quiet
// screens: the turning tide rings, the breathing cue, and rest. No score, no
// timer, no fail.
//
// ?seed=N fixes the shell scatter and shore sparkle. ?shot=start|turn|dim|breath
// (with &seed=N) stages that frozen scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { STEP } from './tide-config.js';
import { createSeededRandom } from './seeded-random.js';
import { chooseRing, createTideRings, ringsComplete, ringsProgress, stepTideRings } from './tide-rings.js';
import { createSessionArc, stepSessionArc } from './session-arc.js';
import { createBreathingCue, stepBreathingCue, PHASE_REST } from './breathing-cue.js';
import { createGentleAudio } from './gentle-audio.js';
import { ACTION_MUTE, ACTION_NEXT_RING, ACTION_PREV_RING, ACTION_RESTART, createTurnInput } from './turn-input.js';
import { createSceneRenderer, SCREEN_BREATH, SCREEN_PLAY, SCREEN_REST } from './render-scene.js';
import { stageShotScene } from './staged-shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds of turning before the help line quietly fades away. */
const HELP_SECONDS = 24;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createSceneRenderer(canvas, createSeededRandom(seed));

function runShot(name) {
  const scene = stageShotScene(name, createSeededRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(scene);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const audio = createGentleAudio();
  let rings = createTideRings(createSeededRandom(seed));
  let arc = createSessionArc();
  let breathing = createBreathingCue();
  let screen = SCREEN_PLAY;
  let accumulator = 0;
  let last = performance.now();
  let now = 0;
  let playedSeconds = 0;

  const input = createTurnInput(canvas, (clientX, clientY) => renderer.ringAt(clientX, clientY, rings));

  // Screen readers (and anyone watching the page's text) hear the session turn.
  function announce(message) {
    status.textContent = message;
  }
  announce('Lullock tide pools. Press Tab to choose a ring, then drag, or hold the arrow keys, to turn it and settle each shell into its resting pool.');

  function beginAgain() {
    rings = createTideRings(createSeededRandom(seed + Math.floor(now * 1000) % 9973));
    arc = createSessionArc();
    breathing = createBreathingCue();
    screen = SCREEN_PLAY;
    playedSeconds = 0;
    audio.setProgress(0);
    announce('A new evening. Turn the tide rings slowly.');
  }

  function step(dt) {
    now += dt;
    if (screen === SCREEN_PLAY) {
      playedSeconds += dt;
      stepTideRings(rings, dt, input.lean(), input.dragVelocity());
      if (rings.justSettled) {
        audio.settleChime();
        announce('A shell settled into its pool, glowing softly.');
      }
      stepSessionArc(arc, dt, ringsProgress(rings));
      audio.setProgress(ringsProgress(rings));
      if (ringsComplete(rings)) {
        screen = SCREEN_BREATH;
        audio.setBreathing();
        announce('All shells settled. Breathe in, breathe out, following the circle.');
      }
    } else if (screen === SCREEN_BREATH) {
      stepBreathingCue(breathing, dt);
      stepSessionArc(arc, dt, 1);
      if (breathing.phase === PHASE_REST) {
        screen = SCREEN_REST;
        announce('Good night. Press R to begin again.');
      }
    }
  }

  function frame(stamp) {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART) beginAgain();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMuted();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_NEXT_RING) chooseRing(rings, rings.activeRing + 1);
    if (actions & ACTION_PREV_RING) chooseRing(rings, rings.activeRing - 1);
    const chosen = input.takeChosenRing();
    if (chosen >= 0) chooseRing(rings, chosen);
    // The first touch of any kind is the gesture that may start the soft tones.
    if (input.isDragging() || input.lean() !== 0) audio.ensureStarted();

    accumulator += Math.min(MAX_FRAME, (stamp - last) / 1000);
    last = stamp;
    while (accumulator >= STEP) {
      step(STEP);
      accumulator -= STEP;
    }
    renderer.draw({
      screen,
      rings,
      arc,
      breathing,
      now,
      showHelp: screen === SCREEN_PLAY && playedSeconds < HELP_SECONDS,
    });
    requestAnimationFrame(frame);
  }

  // A click on the rest screen begins again, gently.
  canvas.addEventListener('pointerdown', () => {
    audio.ensureStarted();
    if (screen === SCREEN_REST) beginAgain();
  });

  // A small handle for the maker's own playthrough checks: read the session
  // state, or advance it in fixed steps without waiting out the evening.
  window.__lullockTide = {
    state() {
      return { screen, settled: rings.settledCount, total: rings.totalShells, arc: arc.shown, phase: breathing.phase };
    },
    stepOnce(lean = 0) {
      step(STEP);
      return this.state();
    },
  };

  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
