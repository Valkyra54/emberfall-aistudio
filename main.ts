// EMBERFALL — a make.fun entry program (Node 22, standard library only).
// The game is the game/ folder beside this file: plain static files a
// desktop browser loads offline (game/index.html and its ES modules, no
// library, no network request). This program hands it in: it copies game/
// and screenshots/ to /output and writes /output/dossier.json, the summary
// the scorer reads, using the vendored make.fun library.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; too many files or bytes under game/, or a path too long).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`EMBERFALL entry written to ${out} (game/, screenshots/, dossier.json)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalLines(out, caps).join('\n'));
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// Every refusal buildDossier would make of the copied tree, one line each,
// so a failed local run says everything at once instead of one refusal at
// a time. It reads only directory listings, file sizes and the first 8
// bytes of each screenshot.
function refusalLines(dir: string, caps: DossierCaps): string[] {
  const lines: string[] = [`main.ts: no dossier.json written: buildDossier refuses this entry:`];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const count = (v: number) => v.toLocaleString('en-US');

  let gameFiles = 0;
  let gameBytes = 0;
  let hasIndex = false;
  let indexBytes = 0;
  const walk = (path: string, rel: string) => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      lines.push(`dossier: ${rel || 'game/'} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > GAME_PATH_MAX_BYTES) {
        lines.push(`dossier cap: game/${childRel} is a path of ${count(Buffer.byteLength(childRel))} bytes (max ${count(GAME_PATH_MAX_BYTES)})`);
      }
      if (entry.isDirectory()) {
        gameFiles++;
        walk(join(path, entry.name), childRel);
      } else if (entry.isFile()) {
        gameFiles++;
        const size = statSync(join(path, entry.name)).size;
        gameBytes += size;
        if (childRel === 'index.html') {
          hasIndex = true;
          indexBytes = size;
        }
      } else {
        lines.push(`dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files only)`);
      }
    }
  };
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    lines.push('dossier: game/ is missing or not a directory (it holds the page, its index.html at its root)');
  } else {
    walk(gameDir, '');
    if (gameFiles > caps.game_max_files) {
      lines.push(`dossier cap: game/ has ${count(gameFiles)} files and directories (max ${count(caps.game_max_files)})`);
    }
    if (gameBytes > caps.game_max_bytes) {
      lines.push(`dossier cap: game/'s files come to ${count(gameBytes)} bytes (max ${count(caps.game_max_bytes)})`);
    }
    if (!hasIndex) lines.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > 1024 * 1024) lines.push(`dossier cap: game/index.html is ${count(indexBytes)} bytes (max 1,048,576)`);
  }

  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    lines.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      lines.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max ${count(maxShots)}): ${shots.join(', ')}`);
    }
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        lines.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = statSync(join(shotsDir, name)).size;
      if (size > maxShotBytes) {
        lines.push(`dossier cap: screenshots/${name} is ${count(size)} bytes (max ${count(maxShotBytes)})`);
      }
      const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return lines;
}
