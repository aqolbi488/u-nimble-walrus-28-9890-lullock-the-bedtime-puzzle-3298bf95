// Every tuning number and colour for Lullock in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Everything here is slow on purpose: this is a wind-down.

export const FIELD = { width: 1280, height: 720, cx: 640, cy: 372 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The moon ring: eight crescent tiles that settle into eight guide slots. */
export const RING = {
  tiles: 8,
  radius: 218,
  tileRadius: 54,
  /** The ring's own slow drift, radians per second, when nobody is touching it. */
  drift: 0.018,
  /** How fast held keys turn the ring, radians per second at full lean: a full
   *  turn takes about half a minute of gentle holding — heavy, like a moon. */
  keySpeed: 0.22,
  /** How close (radians) a tile must drift to its guide before it settles. */
  settleWindow: 0.13,
  /** Damping on the ring's turn speed: lower means a longer, softer glide. */
  damping: 0.99,
};

/** Dimming: the scene lerps from the bright opening to the dim end as tiles settle. */
export const DIM = {
  /** Brightness at the opening (1 = full) and at the end of the session. */
  bright: 1.0,
  dim: 0.52,
  /** A very slow extra drift down over time, brightness per second, so even a
   *  still player feels the evening deepen a little. */
  driftPerSecond: 0.0012,
  /** How fast the displayed brightness eases toward its target (per second). */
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
  loud: 0.16,
  quiet: 0.035,
  /** Seconds over which the master gain glides between levels. */
  glideSeconds: 3.5,
};

/**
 * The calm night palette, as [bright, dim] pairs: dimming lerps each colour from
 * its opening value to its late-evening value. Low contrast throughout, warm
 * cream on deep indigo, so the scene stays readable as it darkens.
 */
export const PALETTE = {
  skyTop: ['#3b4270', '#171a33'],
  skyBottom: ['#565d8f', '#232747'],
  hill: ['#2e3357', '#14172c'],
  moonFace: ['#f3e9cf', '#c9bda0'],
  moonShade: ['#ddd0ae', '#a99c80'],
  guide: ['#8f97c4', '#4d5482'],
  guideText: ['#c6cbf0', '#7d84b5'],
  tileIdle: ['#aab1dd', '#5c6394'],
  tileSettled: ['#ffe9b8', '#d9c493'],
  tileRim: ['#e8e4f5', '#9a97b8'],
  star: ['#e6e2f2', '#8d8cae'],
  text: ['#f2eee2', '#c9c4b2'],
  muted: ['#b9bedd', '#787fa8'],
  breathRing: ['#e9e2c8', '#b3a98c'],
  breathFill: ['#6d74a8', '#343a63'],
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
