// Gentle input: Tab, 1/2/3, Up/Down, or a click on a ring choose which tide
// ring the hands are on; held Left/Right (or A/D) lean that ring one way or
// the other, and dragging with the mouse turns it by hand. One-shot presses
// (restart, mute, ring choice) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// Nothing here is fast.

export const ACTION_RESTART = 1;
export const ACTION_MUTE = 2;
export const ACTION_NEXT_RING = 4;
export const ACTION_PREV_RING = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const RESTART = new Set(['KeyR', 'Enter', 'Space']);
const MUTE = new Set(['KeyM']);
const NEXT = new Set(['Tab', 'ArrowDown', 'KeyS']);
const PREV = new Set(['ArrowUp', 'KeyW']);
const RING_KEYS = new Map([
  ['Digit1', 0],
  ['Digit2', 1],
  ['Digit3', 2],
]);

/** How strongly a full-width drag turns a ring, radians per pixel dragged. */
const DRAG_PER_PIXEL = 0.0055;

/**
 * The turn input: held keys lean the chosen ring, a drag turns it by hand,
 * and ring choices arrive as one-shot actions for the loop to apply.
 */
export function createTurnInput(target, ringRadiusAt) {
  let left = false;
  let right = false;
  let actions = 0;
  let chosenRing = -1;
  let dragging = false;
  let lastX = 0;
  /** Radians per second the pointer is currently asking for, while dragging. */
  let dragVelocity = 0;
  let lastMoveAt = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (NEXT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NEXT_RING;
    } else if (PREV.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PREV_RING;
    } else if (RING_KEYS.has(event.code)) {
      if (!event.repeat) chosenRing = RING_KEYS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragging = false;
    dragVelocity = 0;
  });

  target.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    dragVelocity = 0;
    lastMoveAt = performance.now();
    target.setPointerCapture?.(event.pointerId);
    // A press near a ring puts the hands on that ring, so mouse and keys agree.
    const ring = ringRadiusAt(event.clientX, event.clientY);
    if (ring >= 0) chosenRing = ring;
  });
  target.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const now = performance.now();
    const dt = Math.max(1, now - lastMoveAt) / 1000;
    const dx = event.clientX - lastX;
    lastX = event.clientX;
    lastMoveAt = now;
    // A soft cap keeps even a quick flick slow: the water is heavy.
    dragVelocity = Math.max(-0.85, Math.min(0.85, (dx * DRAG_PER_PIXEL) / dt));
  });
  const endDrag = () => {
    dragging = false;
    dragVelocity = 0;
  };
  target.addEventListener('pointerup', endDrag);
  target.addEventListener('pointercancel', endDrag);

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    lean() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The pointer's turn request while dragging, radians per second. */
    dragVelocity() {
      return dragging ? dragVelocity : 0;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The ring a 1/2/3 key or a click asked for since the last call, else -1. */
    takeChosenRing() {
      const chosen = chosenRing;
      chosenRing = -1;
      return chosen;
    },
    /** True while the pointer is down on the canvas (a gesture, for audio). */
    isDragging() {
      return dragging;
    },
  };
}
