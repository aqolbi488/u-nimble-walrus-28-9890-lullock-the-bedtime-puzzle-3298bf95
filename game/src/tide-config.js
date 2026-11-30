// Every tuning number and colour for the tide-pool Lullock in one place. The
// playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Everything here is slow
// on purpose: this is a wind-down, not a race.

export const FIELD = { width: 1280, height: 720, cx: 640, cy: 388 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/**
 * The three tide rings, seen from above like pools on a shore at dusk. Each
 * ring turns on its own: shells drift along its track and settle into resting
 * pools fixed on that track. Rings drift in alternating directions, very
 * slowly, so the pools keep coming around even for a still player.
 */
export const TIDE_RINGS = [
  { radius: 92, shells: 3, drift: 0.021 },
  { radius: 156, shells: 4, drift: -0.017 },
  { radius: 222, shells: 4, drift: 0.014 },
];

/** How a ring turns under the player's hands. */
export const TURN = {
  /** How fast held keys turn the chosen ring, radians per second at full lean:
   *  a full turn takes about half a minute of gentle holding — heavy water. */
  keySpeed: 0.2,
  /** How close (radians) a shell must drift to its resting pool before it settles. */
  settleWindow: 0.14,
  /** Damping on each ring's turn speed: lower means a longer, softer glide. */
  damping: 0.99,
  /** A shell's drawn size, pixels. */
  shellRadius: 28,
};

/** The session arc: light and sound ease from the bright opening to the dim end. */
export const ARC = {
  /** Brightness at the opening (1 = full) and at the end of the session. */
  bright: 1.0,
  dim: 0.5,
  /** A very slow extra drift down over time, so even a still player feels the
   *  evening deepen a little between settles. */
  driftPerSecond: 0.0011,
  /** How fast the displayed light eases toward its target (per second). */
  easeRate: 0.25,
};

/** The closing breathing cue: slow breaths in and out, then rest. */
export const BREATH = {
  inSeconds: 4,
  outSeconds: 6,
  cycles: 3,
  /** The breathing circle's radius at the bottom and top of a breath. */
  minRadius: 92,
  maxRadius: 196,
};

/** Quieting: the generated tones fade with progress; nothing ever jumps. */
export const SOUND = {
  /** Master gain at the opening and near the end. */
  loud: 0.15,
  quiet: 0.033,
  /** Seconds over which the master gain glides between levels. */
  glideSeconds: 3.5,
};

/**
 * The calm dusk palette, as [bright, dim] pairs: the session arc lerps each
 * colour from its opening value to its late-evening value. Low contrast
 * throughout — deep teal water, warm sand, pale shells — so the scene stays
 * readable as it darkens.
 */
export const PALETTE = {
  shoreTop: ['#2c5a68', '#0e2129'],
  shoreBottom: ['#3d7280', '#16323d'],
  stone: ['#5d7a7d', '#2b3f42'],
  stoneRim: ['#8aa3a0', '#46595a'],
  waterDeep: ['#24505f', '#0d2631'],
  waterShallow: ['#4d8b96', '#24424c'],
  poolGlow: ['#bfe3d9', '#6f9a92'],
  poolRim: ['#d7efe6', '#7fa89e'],
  shellIdle: ['#d9c9a8', '#8a7d63'],
  shellSettled: ['#ffe9c4', '#cdb287'],
  shellRim: ['#f4ecd9', '#a89a7e'],
  shellSpiral: ['#7d6f55', '#4d4436'],
  foam: ['#e8f3ee', '#8fa8a2'],
  text: ['#f2eee2', '#c9c4b2'],
  muted: ['#bcd2cb', '#6f8a85'],
  breathRing: ['#e9e2c8', '#b3a98c'],
  breathFill: ['#4d7d88', '#223f47'],
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
