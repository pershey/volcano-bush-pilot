// Pre-submission checks. Prints one PASS/FAIL line per check and exits 1 on any FAIL.
//
//   node tools/verify.mjs
//
// (a) main.ts run twice with different MAKEFUN_OUTPUT_DIR (under the OS temp dir) gives byte-identical output
// (b) screenshots/: 3-4 files, each <= 262,144 bytes, PNG or JPEG, long side <= 1280, short side >= 480
// (c) dossier.json <= 1,572,864 bytes
// (d) game/: <= 993 files and directories, <= 48 MiB; source file count and bytes
// (e) game/ JS: relative imports resolve to real files; no http://, https:// or // references
// (f) the numbers in the file names under game/src/2-fun-and-depth/ equal the sizes of the content lists
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const gameDir = join(repo, 'game');
const shotsDir = join(repo, 'screenshots');

const SHOT_MAX_BYTES = 262_144;
const DOSSIER_MAX_BYTES = 1_572_864;
const GAME_MAX_ENTRIES = 993;
const GAME_MAX_BYTES = 48 * 1024 * 1024;
const SOURCE_EXT = /\.(?:html|js|mjs|css|glsl|vert|frag|wgsl|json)$/i;
const GENERATED = /\.min\.(?:js|mjs|css)$/i;
const TMP_PREFIX = 'kalderra-verify-';

const results = [];
const notes = [];
const record = (ok, label, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` - ${detail}` : ''}`);
};
const note = (s) => notes.push(s);

/** Every file and directory under dir: [{ rel (posix), dir: bool, bytes }]. */
function walk(dir) {
  const out = [];
  const rec = (abs, rel) => {
    for (const e of readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      const a = join(abs, e.name);
      if (e.isDirectory()) {
        out.push({ rel: r, dir: true, bytes: 0 });
        rec(a, r);
      } else {
        out.push({ rel: r, dir: false, bytes: statSync(a).size });
      }
    }
  };
  rec(dir, '');
  return out;
}

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

// ---------------------------------------------------------------------------------------------- (a)
function checkDeterminism() {
  for (const e of readdirSync(tmpdir())) {
    if (e.startsWith(TMP_PREFIX)) rmSync(join(tmpdir(), e), { recursive: true, force: true });
  }
  if (!existsSync(join(repo, 'main.ts'))) {
    record(false, 'main.ts deterministic output', 'main.ts not found at the repository root');
    return null;
  }
  const base = mkdtempSync(join(tmpdir(), TMP_PREFIX));
  const outs = [join(base, 'run1'), join(base, 'run2')];
  for (const out of outs) {
    mkdirSync(out, { recursive: true });
    const r = spawnSync(process.execPath, ['main.ts'], {
      cwd: repo,
      env: { ...process.env, MAKEFUN_OUTPUT_DIR: out },
      encoding: 'utf8',
      timeout: 300_000,
    });
    if (r.status !== 0) {
      const why = r.error ? r.error.message : `exit ${r.status}`;
      record(false, 'main.ts deterministic output', `node main.ts failed (${why})\n${(r.stderr || r.stdout || '').trim().split('\n').slice(-15).join('\n')}`);
      return null;
    }
  }
  const [a, b] = outs.map((o) => walk(o).filter((f) => !f.dir).map((f) => ({ rel: f.rel, hash: sha256(join(o, f.rel)) })));
  const mapB = new Map(b.map((f) => [f.rel, f.hash]));
  const diffs = [];
  for (const f of a) {
    if (!mapB.has(f.rel)) diffs.push(`only in run 1: ${f.rel}`);
    else if (mapB.get(f.rel) !== f.hash) diffs.push(`differs: ${f.rel}`);
    mapB.delete(f.rel);
  }
  for (const rel of mapB.keys()) diffs.push(`only in run 2: ${rel}`);
  if (a.length === 0) diffs.push('main.ts wrote no files');
  record(diffs.length === 0, 'main.ts deterministic output', diffs.length === 0 ? `${a.length} files identical across 2 runs` : diffs.slice(0, 10).join('; '));
  return outs[0];
}

// ---------------------------------------------------------------------------------------------- (b)
function imageSize(bytes) {
  if (bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47 && bytes.toString('latin1', 12, 16) === 'IHDR') {
    return { type: 'png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) return null;
      const m = bytes[i + 1];
      if (m === 0xff) {
        i++;
        continue;
      }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = bytes.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { type: 'jpeg', height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
      }
      if (m === 0xda) return null;
      i += 2 + len;
    }
  }
  return null;
}

function checkScreenshots() {
  if (!existsSync(shotsDir)) {
    record(false, 'screenshots', 'screenshots/ not found');
    return;
  }
  const names = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  record(names.length >= 3 && names.length <= 4, 'screenshot count 3-4', `${names.length} file(s)${names.length ? `: ${names.join(', ')} (cover: ${names[0]})` : ''}`);
  for (const n of names) {
    const bytes = readFileSync(join(shotsDir, n));
    const size = imageSize(bytes);
    const problems = [];
    if (bytes.length > SHOT_MAX_BYTES) problems.push(`${bytes.length} bytes > ${SHOT_MAX_BYTES}`);
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(n)) problems.push('bad file name');
    if (size === null) problems.push('not a readable PNG or JPEG');
    else {
      const long = Math.max(size.width, size.height);
      const short = Math.min(size.width, size.height);
      if (long > 1280) problems.push(`long side ${long} > 1280`);
      if (short < 480) problems.push(`short side ${short} < 480`);
    }
    const desc = size ? `${size.type} ${size.width}x${size.height}, ${bytes.length} bytes` : `${bytes.length} bytes`;
    record(problems.length === 0, `screenshot ${n}`, problems.length ? `${desc}: ${problems.join('; ')}` : desc);
  }
}

// ---------------------------------------------------------------------------------------------- (c)
function checkDossier(out) {
  if (out === null) {
    record(false, 'dossier.json size', 'skipped: main.ts did not produce output');
    return;
  }
  const file = join(out, 'dossier.json');
  if (!existsSync(file)) {
    record(false, 'dossier.json size', 'dossier.json not in the output');
    return;
  }
  const size = statSync(file).size;
  let extra = '';
  try {
    const doc = JSON.parse(readFileSync(file, 'utf8'));
    extra = `, schema ${doc.schema}, ${doc.images?.length ?? 0} image(s), text ${Buffer.byteLength(doc.text ?? '')} bytes`;
  } catch (err) {
    record(false, 'dossier.json parses', err.message);
  }
  record(size <= DOSSIER_MAX_BYTES, 'dossier.json size', `${size} of ${DOSSIER_MAX_BYTES} bytes${extra}`);
}

// ---------------------------------------------------------------------------------------------- (d)
function isSource(rel) {
  const segs = rel.split('/');
  const base = segs.at(-1);
  return !segs.slice(0, -1).includes('vendor') && !GENERATED.test(base) && SOURCE_EXT.test(base);
}

function checkGameTree(tree) {
  const files = tree.filter((f) => !f.dir);
  const total = files.reduce((n, f) => n + f.bytes, 0);
  record(tree.length <= GAME_MAX_ENTRIES, 'game/ entries', `${tree.length} files and directories (max ${GAME_MAX_ENTRIES})`);
  record(total <= GAME_MAX_BYTES, 'game/ bytes', `${total} bytes (max ${GAME_MAX_BYTES})`);
  record(existsSync(join(gameDir, 'index.html')), 'game/index.html exists');
  const src = files.filter((f) => isSource(f.rel));
  const srcBytes = src.reduce((n, f) => n + f.bytes, 0);
  const vendored = files.filter((f) => !isSource(f.rel) && (/(^|\/)vendor\//.test(f.rel) || GENERATED.test(f.rel)));
  console.log(`INFO  source files: ${src.length} (${srcBytes} bytes); vendored: ${vendored.length} (${vendored.reduce((n, f) => n + f.bytes, 0)} bytes)`);
}

// ---------------------------------------------------------------------------------------------- (e)
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Module specifiers in JS source: static imports, re-exports and dynamic imports with a string literal. */
function specifiers(src) {
  const out = [];
  const patterns = [
    /\bimport\s*(?:[\w$*{}\s,]+?\s*from\s*)?(['"])([^'"\n]+)\1/g,
    /\bexport\s*[\w$*{}\s,]*?\s*from\s*(['"])([^'"\n]+)\1/g,
    /\bimport\s*\(\s*(['"`])([^'"`\n]+)\1\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of src.matchAll(re)) out.push({ spec: m[2], line: lineOf(src, m.index) });
  }
  return out;
}

function importMap() {
  try {
    const html = readFileSync(join(gameDir, 'index.html'), 'utf8');
    const m = /<script[^>]*type\s*=\s*["']importmap["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
    return m ? JSON.parse(m[1]).imports ?? {} : {};
  } catch {
    return {};
  }
}

function resolveSpec(fromRel, spec, map) {
  if (Object.hasOwn(map, spec)) spec = map[spec];
  else {
    const prefix = Object.keys(map).filter((k) => k.endsWith('/') && spec.startsWith(k)).sort((a, b) => b.length - a.length)[0];
    if (prefix) spec = map[prefix] + spec.slice(prefix.length);
  }
  if (/^(?:https?:)?\/\//i.test(spec)) return { external: spec };
  if (spec.startsWith('/')) return { rel: posix.normalize(spec.slice(1)) };
  if (spec.startsWith('./') || spec.startsWith('../')) return { rel: posix.normalize(posix.join(posix.dirname(fromRel), spec)) };
  return { bare: spec };
}

const W3_NAMESPACE = /^http:\/\/www\.w3\.org\//;

function checkReferences(tree) {
  const map = importMap();
  const exists = new Set(tree.filter((f) => !f.dir).map((f) => f.rel));
  const missing = [];
  const external = [];
  let jsCount = 0;
  let importCount = 0;
  for (const f of tree) {
    if (f.dir) continue;
    const isJs = /\.(?:js|mjs)$/i.test(f.rel);
    const isMarkup = /\.(?:html|css)$/i.test(f.rel);
    if (!isJs && !isMarkup) continue;
    const src = readFileSync(join(gameDir, f.rel), 'utf8');
    if (isJs) {
      jsCount++;
      for (const { spec, line } of specifiers(src)) {
        importCount++;
        const r = resolveSpec(f.rel, spec, map);
        if (r.external) external.push(`${f.rel}:${line} import ${spec}`);
        else if (r.bare) missing.push(`${f.rel}:${line} bare specifier '${spec}' with no import map entry`);
        else if (r.rel.startsWith('..') || !exists.has(r.rel)) missing.push(`${f.rel}:${line} '${spec}' -> game/${r.rel} not found`);
      }
    } else if (/\.html$/i.test(f.rel)) {
      for (const m of src.matchAll(/<(?:script|link|img|audio|source)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
        const ref = m[1];
        const line = lineOf(src, m.index);
        if (/^(?:https?:)?\/\//i.test(ref)) external.push(`${f.rel}:${line} ${ref}`);
        else if (!/^(?:data:|blob:|#)/i.test(ref)) {
          const rel = posix.normalize(posix.join(posix.dirname(f.rel), ref.split(/[?#]/)[0]));
          if (!exists.has(rel.replace(/^\//, ''))) missing.push(`${f.rel}:${line} '${ref}' not found`);
        }
      }
    }
    // String literals that start with a URL or a protocol-relative //.
    for (const m of src.matchAll(/(['"`(])\s*((?:https?:)?\/\/[^'"`)\s]*)/gi)) {
      const url = m[2];
      const line = lineOf(src, m.index);
      if (m[1] === '(' && !/url\(\s*$/i.test(src.slice(Math.max(0, m.index - 4), m.index + 1))) continue;
      if (url === '//' || url.length < 4) continue;
      if (W3_NAMESPACE.test(url)) note(`namespace URI (not fetched): ${f.rel}:${line} ${url}`);
      else external.push(`${f.rel}:${line} ${url}`);
    }
    // URLs elsewhere (comments, prose): reported, not failed.
    for (const m of src.matchAll(/https?:\/\/[^\s'"`)<>]+/gi)) {
      const before = src[m.index - 1];
      if (before === "'" || before === '"' || before === '`' || before === '(') continue;
      note(`URL outside a string (comment?): ${f.rel}:${lineOf(src, m.index)} ${m[0]}`);
    }
  }
  record(missing.length === 0, 'local references resolve', missing.length ? missing.slice(0, 10).join('; ') : `${importCount} import(s) in ${jsCount} JS file(s)`);
  record(external.length === 0, 'no external URLs', external.length ? external.slice(0, 10).join('; ') : 'none in strings');
}

// ---------------------------------------------------------------------------------------------- (f)
// The files under 2-fun-and-depth/ carry numbers in their names. Each number must be the size of the
// content list that file runs, counted here from the lists themselves.
async function checkNamedCounts() {
  const load = async (rel, name) => (await import(pathToFileURL(join(gameDir, 'src', rel)).href))[name];
  const size = async (dir, name) => (await load(`content/${dir}/index.js`, name)).length;
  const sorties = await size('sorties', 'SORTIES');
  const fronts = await size('fronts', 'FRONTS');
  const parts = (readFileSync(join(gameDir, 'src/2-fun-and-depth/16DamageFailuresOn10PartsChangeHandling.js'), 'utf8').match(/AIRFRAME_PARTS = \[([^\]]*)\]/)?.[1] ?? '').split(',').filter((s) => s.trim()).length;
  const expected = {
    '12MissionsWith9DifferentGoals.js': [sorties, await size('goals', 'GOALS')],
    '5SortieDecisionsWithACost.js': [await size('decisions', 'DECISIONS')],
    'ashPlumeClockCloses6Airstrips.js': [await size('airfields', 'AIRFIELDS')],
    '5WeatherFrontsMake60Flights.js': [fronts, sorties * fronts],
    '16DamageFailuresOn10PartsChangeHandling.js': [await size('failures', 'FAILURES'), parts],
  };
  const wrong = [];
  let named = 0;
  for (const file of readdirSync(join(gameDir, 'src/2-fun-and-depth'))) {
    const inName = (file.match(/\d+/g) ?? []).map(Number);
    if (inName.length === 0) continue;
    named++;
    const counted = expected[file];
    if (!counted || counted.join() !== inName.join()) wrong.push(`${file}: lists say ${counted ? counted.join(', ') : 'nothing'}`);
  }
  record(wrong.length === 0 && named === Object.keys(expected).length, 'numbers in file names match the content lists', wrong.length ? wrong.join('; ') : `${named} file name(s) checked against content/`);
}

// ----------------------------------------------------------------------------------------------
async function main() {
  const out = checkDeterminism();
  checkScreenshots();
  checkDossier(out);
  if (!existsSync(gameDir)) {
    record(false, 'game/', 'game/ not found');
  } else {
    const tree = walk(gameDir);
    checkGameTree(tree);
    checkReferences(tree);
    await checkNamedCounts();
  }
  const shown = notes.slice(0, 20);
  for (const n of shown) console.log(`NOTE  ${n}`);
  if (notes.length > shown.length) console.log(`NOTE  ... ${notes.length - shown.length} more`);
  const fails = results.filter((ok) => !ok).length;
  console.log('');
  console.log(fails === 0 ? `all ${results.length} checks passed` : `${fails} of ${results.length} checks FAILED`);
  if (out !== null) console.log(`output (run 1): ${out}\n  node tools/outline.mjs "${out}"`);
  if (fails > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`verify: ${err.stack ?? err.message}`);
  process.exitCode = 1;
});
