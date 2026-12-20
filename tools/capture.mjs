// Capture the entry's screenshots from the running game.
//
//   node tools/capture.mjs [--only <name>] [--out <dir>]
//
// Reads shots.json ([{ "name": "01-....jpg", "query": "?shot=..." }]), opens /index.html<query> at 1280x800,
// waits for window.__kalderraShotReady === true (90 s), and saves a JPEG of at most 262,144 bytes
// (quality 92, lowered by 4 until it fits). Exits 1 on any console error, exception or failed shot.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { isNearlyBlack, launchChrome, measureBrightness, startStaticServer } from './chrome.mjs';

const MAX_BYTES = 262_144;
const READY_TIMEOUT_MS = 90_000;
const BLACK_RETRIES = 3;

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const opts = { only: null, out: join(repo, 'screenshots'), game: join(repo, 'game'), shots: join(repo, 'shots.json') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') opts.only = argv[++i];
    else if (a === '--out') opts.out = resolve(argv[++i]);
    else if (a === '--game') opts.game = resolve(argv[++i]); // for testing the tool on another page
    else if (a === '--shots') opts.shots = resolve(argv[++i]);
    else throw new Error(`unknown argument ${a}`);
  }
  return opts;
}

function readShots(file) {
  let shots;
  try {
    shots = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    throw new Error(`cannot read ${file}: ${err.message}`);
  }
  if (!Array.isArray(shots) || shots.length === 0) throw new Error('shots.json must be a non-empty array');
  for (const s of shots) {
    if (typeof s?.name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*\.jpe?g$/i.test(s.name)) throw new Error(`shots.json: bad name ${JSON.stringify(s?.name)} (letters, digits, . _ -, ending .jpg)`);
    if (s.query !== undefined && typeof s.query !== 'string') throw new Error(`shots.json: ${s.name}: query must be a string`);
  }
  return shots;
}

async function captureFitting(page) {
  for (let q = 92; q >= 20; q -= 4) {
    const buf = await page.screenshot({ format: 'jpeg', quality: q });
    if (buf.length <= MAX_BYTES) return { buf, quality: q };
  }
  throw new Error(`no JPEG quality down to 20 fits in ${MAX_BYTES} bytes`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  let shots = readShots(opts.shots);
  if (opts.only !== null) {
    shots = shots.filter((s) => s.name === opts.only);
    if (shots.length === 0) throw new Error(`--only ${opts.only}: no such name in shots.json`);
  }
  mkdirSync(opts.out, { recursive: true });

  const server = await startStaticServer(opts.game);
  const browser = await launchChrome();
  let failed = false;
  try {
    console.log(`chrome ${browser.version}, gl=${browser.gl}, server ${server.url}`);
    const util = await browser.newPage();
    for (const shot of shots) {
      const t0 = Date.now();
      const page = await browser.newPage({ width: 1280, height: 800 });
      try {
        const query = shot.query ?? '';
        await page.goto(`${server.url}/index.html${query}`);
        await page.waitFor('window.__kalderraShotReady === true', READY_TIMEOUT_MS);
        let result;
        let dark = true;
        for (let attempt = 0; attempt <= BLACK_RETRIES; attempt++) {
          if (attempt > 0) {
            console.log(`  ${shot.name}: nearly black, retaking (${attempt}/${BLACK_RETRIES})`);
            await sleep(500);
          }
          result = await captureFitting(page);
          const b = await measureBrightness(util, result.buf);
          dark = isNearlyBlack(b);
          if (!dark) break;
        }
        if (dark) {
          console.error(`FAIL ${shot.name}: still nearly black after ${BLACK_RETRIES} retakes`);
          failed = true;
          continue;
        }
        writeFileSync(join(opts.out, shot.name), result.buf);
        const secs = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`${shot.name}  ${result.buf.length} bytes  q${result.quality}  ${secs}s`);
      } catch (err) {
        console.error(`FAIL ${shot.name}: ${err.message}`);
        failed = true;
      } finally {
        if (page.errors.length > 0) {
          failed = true;
          console.error(`FAIL ${shot.name}: ${page.errors.length} console error(s)/exception(s):`);
          for (const e of page.errors) console.error(`  ${e}`);
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`capture: ${err.message}`);
  process.exitCode = 1;
});
