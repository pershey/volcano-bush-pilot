// Kalderra Airlift: hand-in program (Node 22, standard library only, no network).
//
// Copies game/ and screenshots/ from this repository to the output directory and writes dossier.json
// there with buildDossier from vendor/makefun-game.ts. The output directory is /output in the grader
// and MAKEFUN_OUTPUT_DIR outside it. Running it twice gives the same bytes: files are copied in sorted
// order, nothing is stamped with a time, and the dossier is a pure function of the copied files.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPOSITORY = dirname(fileURLToPath(import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR && process.env.MAKEFUN_OUTPUT_DIR.length > 0 ? process.env.MAKEFUN_OUTPUT_DIR : '/output';

// The gate's caps for this competition. Only text_max_bytes shapes the dossier; the others make this
// program refuse here what the scorer would refuse there.
const GATE = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};
const SCREENSHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const SCREENSHOT_TYPE = /\.(?:png|jpe?g)$/i;

/** Copy a directory tree of plain files, in sorted order; returns how many files were copied. */
function copyTree(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  let copied = 0;
  const names = readdirSync(from).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of names) {
    const source = join(from, name);
    const target = join(to, name);
    const stat = lstatSync(source);
    if (stat.isSymbolicLink()) throw new Error(`refusing to copy a symbolic link: ${source}`);
    if (stat.isDirectory()) copied += copyTree(source, target);
    else if (stat.isFile()) {
      copyFileSync(source, target);
      copied += 1;
    }
  }
  return copied;
}

/** Copy the screenshots the gate will accept by name, skipping dot files and anything that is not an image. */
function copyScreenshots(from: string, to: string): string[] {
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from)
    .filter((name) => SCREENSHOT_NAME.test(name) && SCREENSHOT_TYPE.test(name) && lstatSync(join(from, name)).isFile())
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of names) copyFileSync(join(from, name), join(to, name));
  return names;
}

function handIn(): void {
  const game = join(REPOSITORY, 'game');
  const screenshots = join(REPOSITORY, 'screenshots');
  if (!existsSync(join(game, 'index.html'))) throw new Error('game/index.html is missing');
  if (!existsSync(screenshots)) throw new Error('screenshots/ is missing');
  mkdirSync(OUTPUT, { recursive: true });
  for (const stale of ['game', 'screenshots', 'dossier.json']) rmSync(join(OUTPUT, stale), { recursive: true, force: true });
  const files = copyTree(game, join(OUTPUT, 'game'));
  const shots = copyScreenshots(screenshots, join(OUTPUT, 'screenshots'));
  if (shots.length < 3 || shots.length > GATE.screenshots.max) throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  const dossier = buildDossier(OUTPUT, GATE);
  writeFileSync(join(OUTPUT, 'dossier.json'), dossier);
  console.log(`kalderra-airlift: ${files} game files, ${shots.length} screenshots (cover ${shots[0]}), dossier ${dossier.byteLength} bytes -> ${OUTPUT}`);
}

handIn();
