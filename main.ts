// Lullock's hand-in program (Node 22, standard library only). The game is this
// directory's game/ folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library, no network request). This
// program copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// the summary the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// dossier bytes; the others refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB, more than 993 entries in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list the obvious cap breaches so
  // a local run shows what to fix. The grader keeps a run's output, so this
  // report is for local runs only.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of capBreaches(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/** Plain-language list of the caps this output is over, for a refused hand-in. */
function capBreaches(dir: string): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const walk = (root: string, rel: string, acc: { entries: number; bytes: number; long: string[] }) => {
    for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      acc.entries += 1;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) acc.long.push(path);
      const st = lstatSync(join(root, path));
      if (st.isDirectory()) walk(root, path, acc);
      else if (st.isFile()) acc.bytes += st.size;
      else found.push(`game/${path} is a link or special file (plain files only)`);
    }
  };

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    found.push('game/ is missing (the static files, index.html at its root)');
  } else {
    const acc = { entries: 0, bytes: 0, long: [] as string[] };
    walk(gameDir, '', acc);
    if (acc.entries > (caps.game_max_files ?? 993)) {
      found.push(`game/ holds ${n(acc.entries)} entries (max ${n(caps.game_max_files ?? 993)})`);
    }
    if (acc.bytes > (caps.game_max_bytes ?? 50331648)) {
      found.push(`game/ files come to ${n(acc.bytes)} bytes (max ${n(caps.game_max_bytes ?? 50331648)})`);
    }
    for (const p of acc.long.slice(0, 5)) found.push(`game/${p} path is over the byte cap`);
    if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing (3 or 4 PNG or JPEG renders)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) found.push('screenshots/ holds no image');
    if (shots.length > (caps.screenshots?.max ?? 4)) {
      found.push(`screenshots/ holds ${n(shots.length)} files (max ${n(caps.screenshots?.max ?? 4)})`);
    }
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
        found.push(`screenshots/${name} is ${n(bytes)} bytes (max ${n(caps.screenshots?.max_bytes ?? 262144)})`);
      }
    }
  }
  return found;
}
