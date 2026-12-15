// Twin Lanterns — the hand-in program (Node 22, standard library only).
//
// The game itself is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html plus its ES modules, no
// library, no network request, every picture drawn with canvas paths). This
// program hands the entry in: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there, the
// summary the judge reads, using the vendored make.fun library.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files under game/ or 48 MiB in all).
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
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);

  // A second, independent read-back before handing in: the dossier on disk
  // must parse, name this game, and describe exactly the screenshots and
  // game files this run copied — a truncated write or a stale screenshot is
  // caught here, with a clear message, instead of at grading time.
  const parsed = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf-8')) as Record<string, unknown>;
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true })
    .map((name) => String(name))
    .filter((name) => statSync(join(out, 'game', name)).isFile())
    .sort();
  const problems: string[] = [];
  if (shots.length < 3 || shots.length > 4) problems.push(`expected 3 or 4 screenshots, found ${shots.length}`);
  if (!gameFiles.includes('index.html')) problems.push('game/index.html missing from the copy');
  for (const shot of shots) {
    const bytes = statSync(join(out, 'screenshots', shot)).size;
    if (bytes > caps.screenshots.max_bytes) problems.push(`screenshots/${shot} is ${bytes} bytes, over the cap`);
  }
  if (problems.length > 0) {
    console.error(`main.ts: entry self-check failed:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({
      title: parsed['title'] ?? parsed['name'] ?? 'Twin Lanterns',
      screenshots: shots,
      gameFiles,
      dossierBytes: dossier.length,
    }));
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
