// Run the game's scripted playthrough in headless Chrome.
//
//   node tools/playthrough.mjs [--timeout 180]
//
// Opens /index.html?autoplay=1 and waits for window.__kalderraPlaythrough.done === true
// ({ done, ok, log: string[] }). Prints the log; exits 1 on any console error or exception, or when ok is false.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, startStaticServer } from './chrome.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const opts = { timeout: 180, game: join(repo, 'game') };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--game') opts.game = resolve(argv[++i]); // for testing the tool on another page
    else if (argv[i] === '--timeout') {
      opts.timeout = Number(argv[++i]);
      if (!(opts.timeout > 0)) throw new Error('--timeout needs a positive number of seconds');
    } else throw new Error(`unknown argument ${argv[i]}`);
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const server = await startStaticServer(opts.game);
  const browser = await launchChrome();
  let failed = false;
  const t0 = Date.now();
  try {
    console.log(`chrome ${browser.version}, gl=${browser.gl}, server ${server.url}`);
    const page = await browser.newPage({ width: 1280, height: 800 });
    let state = null;
    try {
      await page.goto(`${server.url}/index.html?autoplay=1`);
      await page.waitFor('window.__kalderraPlaythrough && window.__kalderraPlaythrough.done === true', opts.timeout * 1000, 500);
    } catch (err) {
      console.error(`FAIL ${err.message}`);
      failed = true;
    }
    try {
      state = await page.evaluate('window.__kalderraPlaythrough ? JSON.parse(JSON.stringify(window.__kalderraPlaythrough)) : null');
    } catch (err) {
      console.error(`FAIL cannot read window.__kalderraPlaythrough: ${err.message}`);
    }
    if (state === null) {
      console.error('FAIL window.__kalderraPlaythrough is not set');
      failed = true;
    } else {
      for (const line of state.log ?? []) console.log(`  ${line}`);
      if (state.ok !== true) {
        console.error(`FAIL playthrough ok=${String(state.ok)} done=${String(state.done)}`);
        failed = true;
      }
    }
    if (page.errors.length > 0) {
      failed = true;
      console.error(`FAIL ${page.errors.length} console error(s)/exception(s):`);
      for (const e of page.errors) console.error(`  ${e}`);
    }
    await page.close();
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(`${failed ? 'FAIL' : 'PASS'} playthrough in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`playthrough: ${err.message}`);
  process.exitCode = 1;
});
