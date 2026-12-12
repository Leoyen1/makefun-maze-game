// Emberwick hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ — plain HTML and ES modules a
// desktop browser loads offline, every sprite drawn on canvas and every sound
// synthesised, so it makes no network requests. This program copies game/ and
// screenshots/ beside it into the output directory (MAKEFUN_OUTPUT_DIR when
// set, otherwise /output) and writes dossier.json there with the vendored
// make.fun library, which is the summary the judge reads.
//
// Play it locally with `node serve.ts`, then open the printed address.
// Check the hand-in locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB each, game/ within
// 993 entries / 48 MiB, and a bounded dossier text payload.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Emberwick handed in: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Fix the entry above and re-run locally before submitting.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
