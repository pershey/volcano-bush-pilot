// Rebuild the contact sheet the judges see from screenshots/.
//
//   node tools/sheet.mjs [output.jpg] [--dir <screenshots dir>]
//
// The first image by name (the cover) is fitted into a 768x480 frame on top; the others share one row below,
// each in a frame 768/n wide and 480/n high. Images keep their aspect ratio and are never enlarged.
// Scaling is done on a canvas in headless Chrome. Default output: <os tmpdir>/kalderra-sheet.jpg.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './chrome.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

function parseArgs(argv) {
  const opts = { out: join(tmpdir(), 'kalderra-sheet.jpg'), dir: join(repo, 'screenshots') };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dir') opts.dir = resolve(argv[++i]);
    else if (argv[i].startsWith('--')) throw new Error(`unknown argument ${argv[i]}`);
    else opts.out = resolve(argv[i]);
  }
  return opts;
}

/** Runs in the page: compose the sheet and return a JPEG data URL with its size. */
async function composeInPage({ images, quality }) {
  const load = async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    return im;
  };
  const ims = await Promise.all(images.map(load));
  const W = 768;
  const H = 480;
  const n = ims.length - 1;
  const cellW = n > 0 ? W / n : 0;
  const cellH = n > 0 ? H / n : 0;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.round(H + cellH);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  const fit = (im, x, y, fw, fh) => {
    const s = Math.min(1, fw / im.naturalWidth, fh / im.naturalHeight);
    const w = Math.round(im.naturalWidth * s);
    const h = Math.round(im.naturalHeight * s);
    g.drawImage(im, Math.round(x + (fw - w) / 2), Math.round(y + (fh - h) / 2), w, h);
    return { w, h };
  };
  const frames = [fit(ims[0], 0, 0, W, H)];
  for (let i = 1; i < ims.length; i++) frames.push(fit(ims[i], (i - 1) * cellW, H, cellW, cellH));
  return { dataUrl: c.toDataURL('image/jpeg', quality), width: c.width, height: c.height, frames };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  let names;
  try {
    names = readdirSync(opts.dir).filter((n) => !n.startsWith('.') && MIME[extname(n).toLowerCase()]);
  } catch (err) {
    throw new Error(`cannot read ${opts.dir}: ${err.message}`);
  }
  // Code-unit order, as the dossier sorts its images.
  names.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (names.length === 0) throw new Error(`no PNG or JPEG in ${opts.dir}`);
  const images = names.map((n) => `data:${MIME[extname(n).toLowerCase()]};base64,${readFileSync(join(opts.dir, n)).toString('base64')}`);

  const browser = await launchChrome();
  try {
    const page = await browser.newPage();
    const r = await page.call(composeInPage, { images, quality: 0.8 });
    const bytes = Buffer.from(r.dataUrl.slice(r.dataUrl.indexOf(',') + 1), 'base64');
    writeFileSync(opts.out, bytes);
    console.log(`cover: ${names[0]} -> ${r.frames[0].w}x${r.frames[0].h}`);
    for (let i = 1; i < names.length; i++) console.log(`row:   ${names[i]} -> ${r.frames[i].w}x${r.frames[i].h}`);
    console.log(`${opts.out}  ${r.width}x${r.height}  ${bytes.length} bytes`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(`sheet: ${err.message}`);
  process.exitCode = 1;
});
