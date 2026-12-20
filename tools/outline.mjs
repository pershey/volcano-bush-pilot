// Show the source outline the judges see in dossier.json.
//
//   node tools/outline.mjs <output dir of main.ts> [--top 40]
//
// Prints the Game block, then each source file in the text (number, path, lines, bytes, first declarations),
// then where the text cap cut the sources and how many files were left out.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TEXT_MAX_BYTES = 163_840;

function parseArgs(argv) {
  const opts = { dir: null, top: 40 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--top') {
      opts.top = Number(argv[++i]);
      if (!Number.isInteger(opts.top) || opts.top < 1) throw new Error('--top needs a positive integer');
    } else if (argv[i].startsWith('--')) throw new Error(`unknown argument ${argv[i]}`);
    else opts.dir = resolve(argv[i]);
  }
  if (opts.dir === null) throw new Error('usage: node tools/outline.mjs <output dir of main.ts> [--top 40]  (verify.mjs prints the dir)');
  return opts;
}

const HEADING = /^### game\/(.+) \((\d+) lines?, (\d+) bytes\)$/;
const FENCE_OPEN = /^(`{3,})([A-Za-z0-9]*)$/;
const NOT_SHOWN = /^\[(\d+) of this file's (\d+) lines not shown\.\]$/;
const CUT = /^\[Cut at (\d+) bytes: (\d+) files? and (\d+) bytes of source left out\.\]$/;

/** Parse the dossier text into the Game block, the source sections and the cut line. */
function parseText(text) {
  const lines = text.split('\n');
  const game = [];
  let i = 0;
  while (i < lines.length && lines[i] !== '## Sources') game.push(lines[i++]);
  const files = [];
  let cut = null;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const c = CUT.exec(line);
    if (c) {
      cut = { at: Number(c[1]), files: Number(c[2]), bytes: Number(c[3]) };
      continue;
    }
    const h = HEADING.exec(line);
    if (!h) continue;
    const file = { path: h[1], lines: Number(h[2]), bytes: Number(h[3]), body: [], hidden: 0 };
    files.push(file);
    let j = i + 1;
    while (j < lines.length && lines[j] === '') j++;
    const f = FENCE_OPEN.exec(lines[j] ?? '');
    if (!f) continue; // an empty file has a heading only
    j++;
    while (j < lines.length && lines[j] !== f[1]) file.body.push(lines[j++]);
    j++;
    while (j < lines.length && lines[j] === '') j++;
    const ns = NOT_SHOWN.exec(lines[j] ?? '');
    if (ns) file.hidden = Number(ns[1]);
    i = j - 1;
  }
  return { game: game.filter((l, k) => !(l === '' && k === game.length - 1)), files, cut };
}

/** The first declarations of a source, at most max, by language. */
export function firstDeclarations(path, body, max = 4) {
  const out = [];
  const ext = (/\.([A-Za-z0-9]+)$/.exec(path)?.[1] ?? '').toLowerCase();
  const push = (s) => {
    if (out.length < max) out.push(s.length > 90 ? `${s.slice(0, 87)}...` : s);
  };
  for (const raw of body) {
    if (out.length >= max) break;
    const line = raw.replace(/\s+$/, '');
    if (ext === 'js' || ext === 'mjs') {
      let m;
      if ((m = /^(export\s+)?(default\s+)?(async\s+)?function\s*\*?\s*([\w$]+)/.exec(line))) push(`${m[1] ? 'export ' : ''}function ${m[4]}`);
      else if ((m = /^(export\s+)?(default\s+)?class\s+([\w$]+)/.exec(line))) push(`${m[1] ? 'export ' : ''}class ${m[3]}`);
      else if ((m = /^(export\s+)?(const|let|var)\s+([\w$]+|\{[^}]*\}|\[[^\]]*\])/.exec(line))) push(`${m[1] ? 'export ' : ''}${m[2]} ${m[3]}`);
      else if ((m = /^export\s+(default\b.*|\{.*)$/.exec(line))) push(`export ${m[1].replace(/\s*[{;]?\s*$/, '')}`);
    } else if (ext === 'html') {
      if (/\bid\s*=|<script\b|<link\b/i.test(line)) push(line.trim());
    } else if (ext === 'css') {
      const m = /^([^\s{}@/*][^{]*?)\s*\{/.exec(line) ?? /^(@[\w-]+[^{]*?)\s*\{/.exec(line);
      if (m) push(m[1]);
    } else if (ext === 'json') {
      const m = /^\s{0,4}"([^"]+)"\s*:/.exec(line);
      if (m) push(`"${m[1]}"`);
    } else {
      const m = /^(?:uniform|in|out|varying|attribute|struct|fn|@\w+)?\s*[\w<>]+\s+([\w]+)\s*\(/.exec(line);
      if (m || /^\s*(uniform|struct|fn)\b/.test(line)) push(line.trim());
    }
  }
  return out;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const file = join(opts.dir, 'dossier.json');
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`cannot read ${file}: ${err.message}`);
  }
  if (typeof doc?.text !== 'string') throw new Error(`${file} has no text field`);
  const textBytes = Buffer.byteLength(doc.text);
  const { game, files, cut } = parseText(doc.text);

  console.log(game.join('\n').trimEnd());
  console.log('');
  console.log(`text: ${textBytes} of ${TEXT_MAX_BYTES} bytes, ${files.length} source file(s) shown, ${doc.images?.length ?? 0} image(s)`);
  console.log('');
  files.slice(0, opts.top).forEach((f, k) => {
    const partial = f.hidden > 0 ? `  [cut: ${f.hidden} of ${f.lines} lines not shown]` : '';
    console.log(`${String(k + 1).padStart(3)}. game/${f.path}  (${f.lines} lines, ${f.bytes} bytes)${partial}`);
    for (const d of firstDeclarations(f.path, f.body)) console.log(`       ${d}`);
  });
  if (files.length > opts.top) console.log(`  ... ${files.length - opts.top} more shown file(s) (use --top)`);
  console.log('');
  if (cut === null) {
    console.log('cap: every source fits whole (no cut line)');
  } else {
    const at = files.findIndex((f) => f.hidden > 0);
    const where = at >= 0 ? `inside file ${at + 1} (game/${files[at].path})` : `before file ${files.length + 1} (it did not fit at all)`;
    console.log(`cap: cut at ${cut.at} bytes ${where}; ${cut.files} whole file(s) and ${cut.bytes} bytes of source left out`);
  }
}

try {
  main();
} catch (err) {
  console.error(`outline: ${err.message}`);
  process.exitCode = 1;
}
