// Drawing only: puzzle, dimming and breathing state in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// night colour. Everything is drawn soft: gradients, low-contrast shapes, and
// text that stays readable as the scene darkens. No score, no timer, no numbers
// anywhere — progress is only ever shown as tiles that have settled and glow.
import { FIELD, FONT, FONT_SANS, RING } from './config.js';
import { dimColor, dimColorA } from './dimming.js';
import { tileAngle } from './puzzle.js';
import { PHASE_REST, breathLabel, breathRadius } from './breathing.js';
import { range } from './random.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_REST = 'rest';

const TAU = Math.PI * 2;

/** A fixed starfield from the seed: same sky every run, twinkling very slowly. */
function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height * 0.78,
      r: range(random, 0.8, 2.4),
      phase: random() * TAU,
      speed: range(random, 0.15, 0.45),
    });
  }
  return stars;
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = makeStars(random);
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'center', font = FONT) {
    const key = `${size}|${font}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'middle';
    context.fillText(value, x, y);
  }

  function drawSky(t, now) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, dimColor('skyTop', t));
    gradient.addColorStop(1, dimColor('skyBottom', t));
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(now * star.speed + star.phase);
      context.globalAlpha = (0.35 + 0.5 * twinkle) * (1 - t * 0.35);
      context.fillStyle = dimColor('star', t);
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;

    // Low, soft hills along the bottom edge.
    context.fillStyle = dimColor('hill', t);
    context.beginPath();
    context.moveTo(0, FIELD.height);
    context.bezierCurveTo(280, 596, 520, 668, 800, 630);
    context.bezierCurveTo(1020, 600, 1180, 660, FIELD.width, 628);
    context.lineTo(FIELD.width, FIELD.height);
    context.closePath();
    context.fill();
  }

  /** A crescent tile: a disc with a soft bite taken out, plus its dot name. The
   *  crescent is one even-odd path (outer disc minus the bite disc), so nothing
   *  beneath the tile — sky, halo, track — is ever erased. */
  function drawCrescent(x, y, radius, spin, fill, rim, dots, dotColor) {
    context.save();
    context.translate(x, y);
    context.rotate(spin);
    context.fillStyle = fill;
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.arc(radius * 0.38, -radius * 0.16, radius * 0.72, 0, TAU);
    context.fill('evenodd');
    context.strokeStyle = rim;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.stroke();
    context.fillStyle = dotColor;
    for (let i = 0; i < dots; i++) {
      const a = -0.9 + i * 0.55;
      context.beginPath();
      context.arc(Math.cos(a) * radius * 0.62, Math.sin(a) * radius * 0.62, 3.4, 0, TAU);
      context.fill();
    }
    context.restore();
  }

  function drawRing(puzzle, t, now) {
    const { cx, cy } = FIELD;

    // The faint track the tiles travel along.
    context.strokeStyle = dimColorA('guide', t, 0.35);
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, RING.radius, 0, TAU);
    context.stroke();

    // Guide slots: dashed outlines waiting in the sky.
    for (const tile of puzzle.tiles) {
      const x = cx + Math.cos(tile.guide) * RING.radius;
      const y = cy + Math.sin(tile.guide) * RING.radius;
      context.strokeStyle = dimColorA('guide', t, tile.settled ? 0.12 : 0.55);
      context.lineWidth = 2;
      context.setLineDash([7, 8]);
      context.beginPath();
      context.arc(x, y, RING.tileRadius + 7, 0, TAU);
      context.stroke();
      context.setLineDash([]);
    }

    // The moon at the centre, with a soft halo that deepens as the scene dims.
    const halo = context.createRadialGradient(cx, cy, 40, cx, cy, 190);
    halo.addColorStop(0, dimColorA('tileSettled', t, 0.34));
    halo.addColorStop(1, dimColorA('tileSettled', t, 0));
    context.fillStyle = halo;
    context.beginPath();
    context.arc(cx, cy, 190, 0, TAU);
    context.fill();

    context.fillStyle = dimColor('moonFace', t);
    context.beginPath();
    context.arc(cx, cy, 96, 0, TAU);
    context.fill();
    context.fillStyle = dimColorA('moonShade', t, 0.5);
    for (const [dx, dy, r] of [[-52, 30, 12], [48, 38, 9], [58, -42, 7], [-62, -34, 6]]) {
      context.beginPath();
      context.arc(cx + dx, cy + dy, r, 0, TAU);
      context.fill();
    }
    // Closed, sleeping eyes: two gentle arcs.
    context.strokeStyle = dimColorA('hill', t, 0.75);
    context.lineWidth = 4;
    context.lineCap = 'round';
    for (const dx of [-34, 34]) {
      context.beginPath();
      context.arc(cx + dx, cy - 6, 13, Math.PI * 0.15, Math.PI * 0.85);
      context.stroke();
    }
    context.beginPath();
    context.arc(cx, cy + 26, 10, Math.PI * 0.2, Math.PI * 0.8);
    context.stroke();

    // The tiles themselves, riding the ring until they settle.
    for (const tile of puzzle.tiles) {
      const a = tileAngle(puzzle, tile);
      const x = cx + Math.cos(a) * RING.radius;
      const y = cy + Math.sin(a) * RING.radius;
      if (tile.settled) {
        const glowR = RING.tileRadius * (1.7 + 0.25 * Math.sin(now * 0.8 + tile.spin));
        const glow = context.createRadialGradient(x, y, 6, x, y, glowR);
        glow.addColorStop(0, dimColorA('tileSettled', t, 0.5 * tile.glow));
        glow.addColorStop(1, dimColorA('tileSettled', t, 0));
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, glowR, 0, TAU);
        context.fill();
      }
      drawCrescent(
        x,
        y,
        RING.tileRadius,
        tile.spin,
        tile.settled ? dimColor('tileSettled', t) : dimColor('tileIdle', t),
        dimColor('tileRim', t),
        tile.dots,
        dimColorA('hill', t, 0.8),
      );
    }
  }

  /** Eight small moons along the bottom that fill as tiles settle — never a number. */
  function drawProgress(puzzle, t) {
    const y = FIELD.height - 52;
    const startX = FIELD.cx - (RING.tiles - 1) * 21;
    for (let i = 0; i < RING.tiles; i++) {
      const x = startX + i * 42;
      const settled = puzzle.tiles[i].settled;
      context.fillStyle = settled ? dimColor('tileSettled', t) : dimColorA('guide', t, 0.5);
      context.beginPath();
      context.arc(x, y, settled ? 9 : 6, 0, TAU);
      context.fill();
    }
  }

  function drawPlay(puzzle, dimming, now, showHelp) {
    const t = dimming.shown;
    drawSky(t, now);
    drawRing(puzzle, t, now);
    drawProgress(puzzle, t);
    text('Lullock', FIELD.cx, 66, 44, dimColor('text', t));
    text('the bedtime puzzle', FIELD.cx, 104, 21, dimColor('muted', t), 'center', FONT_SANS);
    if (showHelp) {
      text(
        'drag, or hold ← →, to turn the moon ring — settle each crescent into its guide',
        FIELD.cx,
        140,
        19,
        dimColor('muted', t),
        'center',
        FONT_SANS,
      );
    }
    text('M sound · R begin again', FIELD.width - 24, FIELD.height - 26, 15, dimColorA('muted', t, 0.8), 'right', FONT_SANS);
  }

  function drawBreath(breathing, dimming, now) {
    const t = Math.max(dimming.shown, 0.85);
    drawSky(t, now);
    const { cx, cy } = FIELD;
    const radius = breathRadius(breathing);

    const glow = context.createRadialGradient(cx, cy, 10, cx, cy, radius * 1.9);
    glow.addColorStop(0, dimColorA('tileSettled', t, 0.3));
    glow.addColorStop(1, dimColorA('tileSettled', t, 0));
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, radius * 1.9, 0, TAU);
    context.fill();

    context.fillStyle = dimColorA('breathFill', t, 0.75);
    context.beginPath();
    context.arc(cx, cy, radius, 0, TAU);
    context.fill();
    context.strokeStyle = dimColor('breathRing', t);
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, radius, 0, TAU);
    context.stroke();
    context.strokeStyle = dimColorA('breathRing', t, 0.35);
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, radius * 0.72, 0, TAU);
    context.stroke();

    text(breathLabel(breathing), cx, cy, 40, dimColor('text', t));
    if (breathing.phase !== PHASE_REST) {
      text('follow the circle, slowly', cx, cy + radius + 56, 19, dimColor('muted', t), 'center', FONT_SANS);
    }
    text('Lullock', FIELD.cx, 66, 34, dimColor('text', t));
  }

  function drawRest(dimming, now) {
    const t = 1;
    drawSky(t, now);
    const { cx, cy } = FIELD;
    const glow = context.createRadialGradient(cx, cy, 10, cx, cy, 260);
    glow.addColorStop(0, dimColorA('tileSettled', t, 0.22));
    glow.addColorStop(1, dimColorA('tileSettled', t, 0));
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, 260, 0, TAU);
    context.fill();

    context.fillStyle = dimColor('moonFace', t);
    context.beginPath();
    context.arc(cx, cy, 110, 0, TAU);
    context.fill();
    context.strokeStyle = dimColorA('hill', t, 0.75);
    context.lineWidth = 4;
    context.lineCap = 'round';
    for (const dx of [-38, 38]) {
      context.beginPath();
      context.arc(cx + dx, cy - 8, 14, Math.PI * 0.15, Math.PI * 0.85);
      context.stroke();
    }
    context.beginPath();
    context.arc(cx, cy + 30, 11, Math.PI * 0.2, Math.PI * 0.8);
    context.stroke();

    text('good night', cx, cy + 196, 42, dimColor('text', t));
    text('press R, or click, to begin again', cx, cy + 242, 19, dimColor('muted', t), 'center', FONT_SANS);
    text('Lullock', FIELD.cx, 66, 34, dimColor('text', t));
  }

  /**
   * Paint one frame. `scene` is { screen, puzzle, dimming, breathing, now,
   * showHelp } — everything the drawing needs, nothing it does not.
   */
  function draw(scene) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = dimColor('skyTop', scene.dimming.shown);
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (scene.screen === SCREEN_BREATH) drawBreath(scene.breathing, scene.dimming, scene.now);
    else if (scene.screen === SCREEN_REST) drawRest(scene.dimming, scene.now);
    else drawPlay(scene.puzzle, scene.dimming, scene.now, scene.showHelp);
  }

  return { draw, resize };
}
