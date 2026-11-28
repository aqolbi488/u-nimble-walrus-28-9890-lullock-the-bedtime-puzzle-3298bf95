// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. One session flows through three quiet screens: the
// turning puzzle, the breathing cue, and rest. No score, no timer, no fail.
//
// ?seed=N fixes the night sky and tile scatter. ?shot=start|turn|dim|breath
// (with &seed=N) stages that frozen scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createPuzzle, puzzleComplete, puzzleProgress, stepPuzzle } from './puzzle.js';
import { createDimming, stepDimming } from './dimming.js';
import { createBreathing, stepBreathing, PHASE_REST } from './breathing.js';
import { createAudio } from './audio.js';
import { ACTION_MUTE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_BREATH, SCREEN_PLAY, SCREEN_REST } from './render.js';
import { stageShot } from './shots.js';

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
const renderer = createRenderer(canvas, createRandom(seed));

function runShot(name) {
  const scene = stageShot(name, createRandom(seed));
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
  const input = createInput(canvas);
  const audio = createAudio();
  let puzzle = createPuzzle(createRandom(seed));
  let dimming = createDimming();
  let breathing = createBreathing();
  let screen = SCREEN_PLAY;
  let accumulator = 0;
  let last = performance.now();
  let now = 0;
  let playedSeconds = 0;

  // Screen readers (and anyone watching the page's text) hear the session turn.
  function announce(message) {
    status.textContent = message;
  }
  announce('Lullock. Drag, or hold the arrow keys, to turn the moon ring and settle each crescent into its guide.');

  function beginAgain() {
    puzzle = createPuzzle(createRandom(seed + Math.floor(now * 1000) % 9973));
    dimming = createDimming();
    breathing = createBreathing();
    screen = SCREEN_PLAY;
    playedSeconds = 0;
    audio.setProgress(0);
    announce('A new night. Turn the moon ring slowly.');
  }

  function step(dt) {
    now += dt;
    if (screen === SCREEN_PLAY) {
      playedSeconds += dt;
      stepPuzzle(puzzle, dt, input.lean(), input.dragVelocity());
      if (puzzle.justSettled >= 0) {
        audio.settleChime();
        announce('A crescent settled, glowing softly.');
      }
      stepDimming(dimming, dt, puzzleProgress(puzzle));
      audio.setProgress(puzzleProgress(puzzle));
      if (puzzleComplete(puzzle)) {
        screen = SCREEN_BREATH;
        audio.setBreathing();
        announce('All crescents settled. Breathe in, breathe out, following the circle.');
      }
    } else if (screen === SCREEN_BREATH) {
      stepBreathing(breathing, dt);
      stepDimming(dimming, dt, 1);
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
      puzzle,
      dimming,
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

  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
