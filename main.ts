// Lullock entry handoff (Node 22, standard library only).
//
// The playable game lives in the game/ folder beside this file as plain static
// files that a desktop browser can load offline. The screenshots/ folder holds
// the preview images. This program stages both folders into the output
// directory and asks the vendored make.fun library to summarise the staged
// entry as dossier.json, which is what the judge reads.
//
// Local check: MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));

// Limits mirrored from the scorer gate. Only the text limit changes the bytes
// of the dossier; the rest exist so this program refuses exactly what the
// scorer would refuse.
const gateLimits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv !== undefined && fromEnv !== '' ? fromEnv : '/output';
}

function stageFolder(source: string, destination: string, required: boolean): void {
  if (!required && !existsSync(source)) {
    mkdirSync(destination, { recursive: true });
    return;
  }
  try {
    cpSync(source, destination, { recursive: true });
  } catch (copyFailure) {
    const detail = copyFailure instanceof Error ? copyFailure.message : String(copyFailure);
    throw new Error(`could not stage ${source} into ${destination}: ${detail}`);
  }
}

function handInEntry(): void {
  const target = outputDirectory();
  mkdirSync(target, { recursive: true });
  stageFolder(join(repoRoot, 'game'), join(target, 'game'), true);
  stageFolder(join(repoRoot, 'screenshots'), join(target, 'screenshots'), false);

  try {
    const payload = buildDossier(target, gateLimits);
    writeFileSync(join(target, 'dossier.json'), payload);
  } catch (failure) {
    if (!(failure instanceof DossierError)) throw failure;
    console.error(explainRefusal(target, gateLimits, failure));
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// Refusal explanation: buildDossier stops at the first problem it meets, so
// this walk collects every problem it can find and prints them together.
// ---------------------------------------------------------------------------

function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

function isFolder(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readFolder(path: string, shown: string, problems: string[]): import('node:fs').Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function gameProblems(rootDir: string, limits: DossierCaps, problems: string[]): void {
  const gameDir = join(rootDir, 'game');
  const entryCap = limits.game_max_files ?? Number.POSITIVE_INFINITY;
  const byteCap = limits.game_max_bytes ?? Number.POSITIVE_INFINITY;
  const pathCap = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isFolder(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return;
  }

  const fileSizes: Array<{ rel: string; size: number }> = [];
  const folderNames: string[] = [];
  const overlong: string[] = [];
  const perTopFolder = new Map<string, number>();
  let entryTotal = 0;
  const pending: string[] = [''];

  while (pending.length > 0) {
    const rel = pending.pop()!;
    const shownPrefix = rel === '' ? 'game/' : `game/${rel}/`;
    for (const entry of readFolder(rel === '' ? gameDir : join(gameDir, rel), shownPrefix, problems)) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(childRel);
      if (pathBytes > pathCap) {
        overlong.push(`dossier cap: game/${childRel} is a path of ${formatCount(pathBytes)} bytes (max ${formatCount(pathCap)})`);
      }
      entryTotal += 1;
      const stats = lstatSync(join(gameDir, childRel));
      if (stats.isDirectory()) {
        folderNames.push(childRel);
        pending.push(childRel);
      } else if (stats.isFile()) {
        fileSizes.push({ rel: childRel, size: stats.size });
      } else {
        problems.push(`dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') {
        const top = childRel.split('/')[0]!;
        perTopFolder.set(top, (perTopFolder.get(top) ?? 0) + 1);
      }
    }
  }

  problems.push(...overlong.slice(0, 5));
  if (overlong.length > 5) {
    problems.push(`dossier cap: ... and ${formatCount(overlong.length - 5)} more paths under game/ over ${formatCount(pathCap)} bytes`);
  }
  if (entryTotal > entryCap) {
    const busiest = [...perTopFolder]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${formatCount(count)})`);
    problems.push(`dossier cap: game/ has ${formatCount(entryTotal)} files and directories (max ${formatCount(entryCap)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
  }
  const combinedBytes = fileSizes.reduce((acc, item) => acc + item.size, 0);
  if (combinedBytes > byteCap) {
    const heaviest = [...fileSizes]
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .map((item) => `game/${item.rel} (${formatCount(item.size)} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${formatCount(combinedBytes)} bytes (max ${formatCount(byteCap)}); the largest: ${heaviest.join(', ')}`);
  }
  const indexFile = fileSizes.find((item) => item.rel === 'index.html');
  if (folderNames.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (indexFile === undefined) {
    problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (indexFile.size > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${formatCount(indexFile.size)} bytes (max ${formatCount(INDEX_HTML_MAX_BYTES)})`);
  }
}

function screenshotProblems(rootDir: string, limits: DossierCaps, problems: string[]): void {
  const shotsDir = join(rootDir, 'screenshots');
  const countCap = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const sizeCap = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isFolder(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }

  const names = readFolder(shotsDir, 'screenshots/', problems)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();

  if (names.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > countCap) {
    problems.push(`dossier cap: screenshots/ has ${formatCount(names.length)} files (max ${formatCount(countCap)}): ${names.join(', ')}`);
  }

  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const fullPath = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const size = lstatSync(fullPath).size;
    if (size > sizeCap) {
      problems.push(`dossier cap: screenshots/${name} is ${formatCount(size)} bytes (max ${formatCount(sizeCap)})`);
    }
    const header = Buffer.alloc(8);
    const handle = openSync(fullPath, 'r');
    try {
      readSync(handle, header, 0, 8, 0);
    } finally {
      closeSync(handle);
    }
    const looksPng = header.equals(pngHeader);
    const looksJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    if (!looksPng && !looksJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
}

function explainRefusal(rootDir: string, limits: DossierCaps, cause: Error): string {
  const problems: string[] = [];
  try {
    gameProblems(rootDir, limits, problems);
    screenshotProblems(rootDir, limits, problems);
  } catch {
    // A file vanished mid-walk; the original error below still says what failed.
  }
  if (problems.length === 0) {
    return `main.ts: no dossier.json written: ${cause.message}`;
  }
  const header = `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`;
  const body = problems.map((line) => `  ${line}`);
  const footer = `(buildDossier stopped at the first it met: ${cause.message})`;
  return [header, ...body, footer].join('\n');
}

handInEntry();
