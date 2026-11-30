// Drawing only: tide rings, session arc and breathing cue in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the shore colour. The scene is a tide-pool basin seen from
// above: three water rings in a stone bowl, shells drifting along them toward
// resting pools. Everything is drawn soft: gradients, low-contrast shapes,
// and text that stays readable as the scene darkens. No score, no timer, no
// numbers anywhere — progress is only ever shown as shells that have settled.
import { FIELD, FONT, FONT_SANS, TURN } from './tide-config.js';
import { arcColor, arcColorA } from './session-arc.js';
import { shellAngle } from './tide-rings.js';
import { PHASE_REST, breathLabel, breathRadius } from './breathing-cue.js';
import { seededRange } from './seeded-random.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_REST = 'rest';

const TAU = Math.PI * 2;
/** The stone bowl that holds the three rings. */
const BOWL_RADIUS = 268;

/** Fixed shore sparkle from the seed: same shore every run, glinting very slowly. */
function makeSparkle(random) {
  const dots = [];
  for (let i = 0; i < 70; i++) {
    dots.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: seededRange(random, 1.0, 2.6),
      phase: random() * TAU,
      speed: seededRange(random, 0.12, 0.4),
    });
  }
  return dots;
}

/**
 * The scene renderer: paints one frame from { screen, rings, arc, breathing,
 * now, showHelp } and knows which ring a screen point belongs to, so a click
 * can put the player's hands on that ring.
 */
export function createSceneRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const sparkle = makeSparkle(random);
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

  /** Which ring a client point is nearest, or -1 when far from every ring. */
  function ringAt(clientX, clientY, rings) {
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX * ratio - view.x) / view.scale;
    const py = (clientY * ratio - view.y) / view.scale;
    const dist = Math.hypot(px - FIELD.cx, py - FIELD.cy);
    let best = -1;
    let bestGap = 46;
    for (let i = 0; i < rings.rings.length; i++) {
      const gap = Math.abs(dist - rings.rings[i].radius);
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    }
    return best;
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

  function drawShore(t, now) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, arcColor('shoreTop', t));
    gradient.addColorStop(1, arcColor('shoreBottom', t));
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    for (const dot of sparkle) {
      const glint = 0.5 + 0.5 * Math.sin(now * dot.speed + dot.phase);
      context.globalAlpha = (0.18 + 0.3 * glint) * (1 - t * 0.3);
      context.fillStyle = arcColor('foam', t);
      context.beginPath();
      context.arc(dot.x, dot.y, dot.r, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  /** A resting pool: a soft oval of still water waiting on its ring's track. */
  function drawPool(x, y, angle, settled, t) {
    context.save();
    context.translate(x, y);
    context.rotate(angle + Math.PI / 2);
    if (settled) {
      const glow = context.createRadialGradient(0, 0, 4, 0, 0, 52);
      glow.addColorStop(0, arcColorA('poolGlow', t, 0.55));
      glow.addColorStop(1, arcColorA('poolGlow', t, 0));
      context.fillStyle = glow;
      context.beginPath();
      context.arc(0, 0, 52, 0, TAU);
      context.fill();
    }
    context.fillStyle = arcColorA('poolGlow', t, settled ? 0.5 : 0.3);
    context.beginPath();
    context.ellipse(0, 0, 42, 27, 0, 0, TAU);
    context.fill();
    context.strokeStyle = arcColorA('poolRim', t, settled ? 0.25 : 0.7);
    context.lineWidth = 2;
    context.setLineDash(settled ? [] : [6, 7]);
    context.beginPath();
    context.ellipse(0, 0, 42, 27, 0, 0, TAU);
    context.stroke();
    context.setLineDash([]);
    context.restore();
  }

  /** A spiral shell: a soft disc with a winding spiral and gentle ridges. */
  function drawShell(x, y, radius, spin, turns, fill, rim, spiral) {
    context.save();
    context.translate(x, y);
    context.rotate(spin);
    context.fillStyle = fill;
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.fill();
    context.strokeStyle = rim;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.stroke();
    // The spiral winding into the shell's heart.
    context.strokeStyle = spiral;
    context.lineWidth = 2.4;
    context.lineCap = 'round';
    context.beginPath();
    const steps = 44;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = f * turns * TAU;
      const r = radius * 0.82 * f;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.stroke();
    context.restore();
  }

  function drawBasin(rings, t, now) {
    const { cx, cy } = FIELD;

    // The stone bowl and its rim.
    context.fillStyle = arcColor('stone', t);
    context.beginPath();
    context.arc(cx, cy, BOWL_RADIUS, 0, TAU);
    context.fill();
    context.strokeStyle = arcColor('stoneRim', t);
    context.lineWidth = 5;
    context.beginPath();
    context.arc(cx, cy, BOWL_RADIUS, 0, TAU);
    context.stroke();

    // Each ring's water track, the chosen ring edged with soft foam.
    for (let i = 0; i < rings.rings.length; i++) {
      const ring = rings.rings[i];
      context.strokeStyle = arcColor(i % 2 === 0 ? 'waterShallow' : 'waterDeep', t);
      context.lineWidth = 54;
      context.beginPath();
      context.arc(cx, cy, ring.radius, 0, TAU);
      context.stroke();
      if (i === rings.activeRing) {
        context.strokeStyle = arcColorA('foam', t, 0.55);
        context.lineWidth = 3;
        for (const edge of [-29, 29]) {
          context.beginPath();
          context.arc(cx, cy, ring.radius + edge, 0, TAU);
          context.stroke();
        }
      }
    }

    // Resting pools first, so settled shells rest inside their glow.
    for (const ring of rings.rings) {
      for (const shell of ring.shells) {
        const x = cx + Math.cos(shell.pool) * ring.radius;
        const y = cy + Math.sin(shell.pool) * ring.radius;
        drawPool(x, y, shell.pool, shell.settled, t);
      }
    }

    // The still pool at the heart of the basin, holding the last light.
    const heart = context.createRadialGradient(cx, cy, 6, cx, cy, 70);
    heart.addColorStop(0, arcColorA('poolGlow', t, 0.5));
    heart.addColorStop(1, arcColorA('poolGlow', t, 0));
    context.fillStyle = heart;
    context.beginPath();
    context.arc(cx, cy, 70, 0, TAU);
    context.fill();
    context.fillStyle = arcColor('waterDeep', t);
    context.beginPath();
    context.arc(cx, cy, 56, 0, TAU);
    context.fill();
    context.fillStyle = arcColorA('foam', t, 0.35 + 0.1 * Math.sin(now * 0.5));
    context.beginPath();
    context.ellipse(cx - 12, cy - 16, 26, 10, -0.4, 0, TAU);
    context.fill();

    // The shells themselves, drifting until they settle into their pools.
    for (const ring of rings.rings) {
      for (const shell of ring.shells) {
        const a = shellAngle(ring, shell);
        const x = cx + Math.cos(a) * ring.radius;
        const y = cy + Math.sin(a) * ring.radius;
        if (shell.settled) {
          const glowR = TURN.shellRadius * (1.9 + 0.2 * Math.sin(now * 0.7 + shell.spin));
          const glow = context.createRadialGradient(x, y, 4, x, y, glowR);
          glow.addColorStop(0, arcColorA('shellSettled', t, 0.45 * shell.glow));
          glow.addColorStop(1, arcColorA('shellSettled', t, 0));
          context.fillStyle = glow;
          context.beginPath();
          context.arc(x, y, glowR, 0, TAU);
          context.fill();
        }
        drawShell(
          x,
          y,
          TURN.shellRadius,
          shell.spin,
          shell.turns,
          shell.settled ? arcColor('shellSettled', t) : arcColor('shellIdle', t),
          arcColor('shellRim', t),
          arcColorA('shellSpiral', t, 0.85),
        );
      }
    }
  }

  /** Small shells along the bottom that fill as shells settle — never a number. */
  function drawProgress(rings, t) {
    const y = FIELD.height - 46;
    const startX = FIELD.cx - (rings.totalShells - 1) * 19;
    let index = 0;
    for (const ring of rings.rings) {
      for (const shell of ring.shells) {
        const x = startX + index * 38;
        index += 1;
        context.fillStyle = shell.settled ? arcColor('shellSettled', t) : arcColorA('poolRim', t, 0.45);
        context.beginPath();
        context.arc(x, y, shell.settled ? 9 : 6, 0, TAU);
        context.fill();
      }
    }
  }

  function drawPlay(rings, arc, now, showHelp) {
    const t = arc.shown;
    drawShore(t, now);
    drawBasin(rings, t, now);
    drawProgress(rings, t);
    text('Lullock', FIELD.cx, 46, 42, arcColor('text', t));
    text('tide pools at dusk', FIELD.cx, 78, 20, arcColor('muted', t), 'center', FONT_SANS);
    if (showHelp) {
      text(
        'Tab chooses a ring — drag, or hold ← →, to turn it and settle each shell into its pool',
        FIELD.cx,
        104,
        18,
        arcColor('muted', t),
        'center',
        FONT_SANS,
      );
    }
    text('M sound · R begin again', FIELD.width - 24, FIELD.height - 26, 15, arcColorA('muted', t, 0.8), 'right', FONT_SANS);
  }

  function drawBreath(cue, arc, now) {
    const t = Math.max(arc.shown, 0.85);
    drawShore(t, now);
    const { cx, cy } = FIELD;
    const radius = breathRadius(cue);

    const glow = context.createRadialGradient(cx, cy, 10, cx, cy, radius * 1.9);
    glow.addColorStop(0, arcColorA('poolGlow', t, 0.3));
    glow.addColorStop(1, arcColorA('poolGlow', t, 0));
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, radius * 1.9, 0, TAU);
    context.fill();

    context.fillStyle = arcColorA('breathFill', t, 0.8);
    context.beginPath();
    context.arc(cx, cy, radius, 0, TAU);
    context.fill();
    context.strokeStyle = arcColor('breathRing', t);
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, radius, 0, TAU);
    context.stroke();
    context.strokeStyle = arcColorA('breathRing', t, 0.35);
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, radius * 0.72, 0, TAU);
    context.stroke();

    text(breathLabel(cue), cx, cy, 40, arcColor('text', t));
    if (cue.phase !== PHASE_REST) {
      text('follow the circle, slowly', cx, cy + radius + 56, 19, arcColor('muted', t), 'center', FONT_SANS);
    }
    text('Lullock', FIELD.cx, 46, 32, arcColor('text', t));
  }

  function drawRest(arc, now) {
    const t = 1;
    drawShore(t, now);
    const { cx, cy } = FIELD;
    const glow = context.createRadialGradient(cx, cy, 10, cx, cy, 260);
    glow.addColorStop(0, arcColorA('poolGlow', t, 0.22));
    glow.addColorStop(1, arcColorA('poolGlow', t, 0));
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, 260, 0, TAU);
    context.fill();

    context.fillStyle = arcColor('waterDeep', t);
    context.beginPath();
    context.arc(cx, cy, 104, 0, TAU);
    context.fill();
    context.strokeStyle = arcColorA('poolRim', t, 0.6);
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 104, 0, TAU);
    context.stroke();
    context.fillStyle = arcColorA('foam', t, 0.3 + 0.08 * Math.sin(now * 0.5));
    context.beginPath();
    context.ellipse(cx - 18, cy - 26, 38, 14, -0.4, 0, TAU);
    context.fill();

    text('good night', cx, cy + 176, 42, arcColor('text', t));
    text('press R, or click, to begin again', cx, cy + 222, 19, arcColor('muted', t), 'center', FONT_SANS);
    text('Lullock', FIELD.cx, 46, 32, arcColor('text', t));
  }

  /**
   * Paint one frame. `scene` is { screen, rings, arc, breathing, now,
   * showHelp } — everything the drawing needs, nothing it does not.
   */
  function draw(scene) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = arcColor('shoreTop', scene.arc.shown);
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (scene.screen === SCREEN_BREATH) drawBreath(scene.breathing, scene.arc, scene.now);
    else if (scene.screen === SCREEN_REST) drawRest(scene.arc, scene.now);
    else drawPlay(scene.rings, scene.arc, scene.now, scene.showHelp);
  }

  return { draw, resize, ringAt };
}
