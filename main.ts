// LUMENFALL — make.fun entry program (Node 22+, standard library only).
//
// The deliverable is this repository's game/ directory: plain static files that a desktop browser
// opens offline (game/index.html plus its ES modules — no library, no build step, no network
// request). This program hands the entry in: it copies game/ and screenshots/ from beside itself to
// /output and writes /output/dossier.json with the vendored make.fun library, which is the summary
// the judge reads. It writes the same bytes on every run.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The sealed scorer's own caps (RULES.txt, "The gate"): refuse here what the scorer would refuse. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copies one directory of the repository into /output, creating it even when the source is absent. */
function handIn(name: 'game' | 'screenshots'): void {
  const from = join(here, name);
  const to = join(out, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

/** Every file under a directory of /output, with its size, for the summary this program prints. */
function tally(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const at = stack.pop()!;
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const path = join(at, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) {
        files++;
        bytes += lstatSync(path).size;
      }
    }
  }
  return { files, bytes };
}

mkdirSync(out, { recursive: true });
handIn('game');
handIn('screenshots');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier refuses an entry the gate would refuse; its message names what it stopped at.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

const game = tally(join(out, 'game'));
const shots = tally(join(out, 'screenshots'));
console.log(`LUMENFALL handed in to ${out}`);
console.log(`  game/        ${game.files} files, ${game.bytes} bytes`);
console.log(`  screenshots/ ${shots.files} files, ${shots.bytes} bytes`);
if (existsSync(join(out, 'dossier.json'))) console.log(`  dossier.json ${lstatSync(join(out, 'dossier.json')).size} bytes`);
