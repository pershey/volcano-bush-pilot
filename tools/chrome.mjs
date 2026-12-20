// Headless Chrome over the DevTools Protocol, using Node's built-in WebSocket and fetch only.
//
//   const browser = await launchChrome();          // KALDERRA_GL=swiftshader to force software GL
//   const page = await browser.newPage();          // 1280x800, deviceScaleFactor 1
//   await page.goto(url);
//   await page.waitFor('window.ready === true', 90_000);
//   const jpg = await page.screenshot({ format: 'jpeg', quality: 92 });
//   page.errors                                    // console errors and uncaught exceptions
//   await browser.close();                         // kills only the Chrome this call started
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export { startStaticServer } from './static.mjs';

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/** 'gpu' (default) or 'swiftshader', from KALDERRA_GL. */
export function glMode() {
  return (process.env.KALDERRA_GL ?? '').toLowerCase() === 'swiftshader' ? 'swiftshader' : 'gpu';
}

function glFlags(mode) {
  if (mode === 'swiftshader') return ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const angle = process.platform === 'win32' ? ['--use-angle=d3d11'] : [];
  return ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', ...angle];
}

const BASE_FLAGS = [
  '--headless=new',
  '--remote-debugging-port=0',
  '--remote-debugging-address=127.0.0.1',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-sync',
  '--disable-domain-reliability',
  '--disable-client-side-phishing-detection',
  '--no-pings',
  '--metrics-recording-only',
  '--mute-audio',
  '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--window-size=1280,800',
];

/** A tiny CDP client over one browser-level WebSocket with flattened sessions. */
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = new Set();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
        else p.resolve(msg.result);
      } else {
        for (const fn of this.listeners) fn(msg);
      }
    });
    ws.addEventListener('close', () => {
      for (const p of this.pending.values()) p.reject(new Error(`${p.method}: DevTools connection closed`));
      this.pending.clear();
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.nextId;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(msg));
    });
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

function withTimeout(promise, ms, what) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms: ${what}`)), ms);
    }),
  ]);
}

function describeRemote(arg) {
  if (arg === undefined) return '';
  if ('value' in arg) return typeof arg.value === 'string' ? arg.value : JSON.stringify(arg.value);
  return arg.description ?? arg.unserializableValue ?? arg.type;
}

const IGNORED_ERROR = /favicon\.ico/i;

export class Page {
  constructor(cdp, targetId, sessionId) {
    this.cdp = cdp;
    this.targetId = targetId;
    this.sessionId = sessionId;
    /** Console errors and uncaught exceptions, as strings, in arrival order. */
    this.errors = [];
    /** Every console message, as "type: text". */
    this.console = [];
    this.waiters = new Set();
    this.off = cdp.on((msg) => {
      if (msg.sessionId !== sessionId) return;
      this.onEvent(msg.method, msg.params ?? {});
    });
  }

  onEvent(method, p) {
    if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails ?? {};
      const where = d.url ? ` (${d.url}:${(d.lineNumber ?? 0) + 1}:${(d.columnNumber ?? 0) + 1})` : '';
      this.errors.push(`exception: ${d.exception?.description ?? d.text ?? 'unknown'}${where}`);
    } else if (method === 'Runtime.consoleAPICalled') {
      const text = (p.args ?? []).map(describeRemote).join(' ');
      this.console.push(`${p.type}: ${text}`);
      if (p.type === 'error' || p.type === 'assert') this.errors.push(`console.${p.type}: ${text}`);
    } else if (method === 'Log.entryAdded') {
      const e = p.entry ?? {};
      const text = `${e.text ?? ''}${e.url ? ` (${e.url})` : ''}`;
      if (e.level === 'error' && !IGNORED_ERROR.test(text)) this.errors.push(`log.${e.source ?? 'other'}: ${text}`);
    }
    for (const w of this.waiters) w(method, p);
  }

  send(method, params = {}) {
    return this.cdp.send(method, params, this.sessionId);
  }

  /** Resolve with the params of the next event named method (optionally matching pred). */
  nextEvent(method, timeoutMs = 30_000, pred = () => true) {
    let waiter;
    const p = new Promise((resolve) => {
      waiter = (m, params) => {
        if (m === method && pred(params)) resolve(params);
      };
      this.waiters.add(waiter);
    });
    return withTimeout(p, timeoutMs, `waiting for ${method}`).finally(() => this.waiters.delete(waiter));
  }

  async init({ width, height }) {
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Log.enable');
    await this.setViewport(width, height);
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
    await this.send('Page.bringToFront').catch(() => {});
  }

  setViewport(width = 1280, height = 800) {
    return this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }

  /** Navigate and wait for the load event. */
  async goto(url, timeoutMs = 60_000) {
    const loaded = this.nextEvent('Page.loadEventFired', timeoutMs);
    const r = await this.send('Page.navigate', { url });
    if (r.errorText) {
      loaded.catch(() => {});
      throw new Error(`navigate ${url}: ${r.errorText}`);
    }
    await loaded;
  }

  /** Evaluate an expression in the page (promises awaited) and return its JSON value. */
  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error(`evaluate failed: ${d.exception?.description ?? d.text}`);
    }
    return r.result.value;
  }

  /** Call fn(arg) inside the page; fn must be self-contained. */
  call(fn, arg) {
    return this.evaluate(`(${fn.toString()})(${JSON.stringify(arg ?? null)})`);
  }

  /** Poll until expression is truthy. Throws on timeout. */
  async waitFor(expression, timeoutMs = 30_000, intervalMs = 200) {
    const end = Date.now() + timeoutMs;
    for (;;) {
      try {
        if (await this.evaluate(`Boolean(${expression})`)) return;
      } catch {
        // page may be mid-navigation; keep polling
      }
      if (Date.now() > end) throw new Error(`timed out after ${timeoutMs} ms waiting for: ${expression}`);
      await sleep(intervalMs);
    }
  }

  /** Capture the viewport. format 'jpeg' or 'png'; quality for jpeg (0-100). Returns a Buffer. */
  async screenshot({ format = 'jpeg', quality = 92 } = {}) {
    const params = { format, fromSurface: true, captureBeyondViewport: false };
    if (format === 'jpeg') params.quality = quality;
    const r = await this.send('Page.captureScreenshot', params);
    return Buffer.from(r.data, 'base64');
  }

  async close() {
    this.off();
    await this.cdp.send('Target.closeTarget', { targetId: this.targetId }).catch(() => {});
  }
}

/** Launch headless Chrome. Resolves to a Browser with newPage() and close(). */
export async function launchChrome({ gl = glMode(), extraArgs = [] } = {}) {
  const exe = process.env.CHROME_PATH || DEFAULT_CHROME;
  if (!existsSync(exe)) throw new Error(`Chrome not found at ${exe} (set CHROME_PATH)`);
  const userDataDir = mkdtempSync(join(tmpdir(), 'kalderra-chrome-'));
  const args = [...BASE_FLAGS, `--user-data-dir=${userDataDir}`, ...glFlags(gl), ...extraArgs, 'about:blank'];
  const proc = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  let stderrTail = '';
  proc.stderr.on('data', (d) => {
    stderrTail = (stderrTail + d.toString()).slice(-4000);
  });
  let exited = false;
  const exitedPromise = new Promise((r) => proc.once('exit', () => {
    exited = true;
    r();
  }));

  const killTree = () => {
    if (exited || proc.pid === undefined) return;
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    else proc.kill('SIGKILL');
  };
  const onExit = () => killTree();
  process.once('exit', onExit);

  const removeProfile = async () => {
    for (let i = 0; i < 10; i++) {
      try {
        rmSync(userDataDir, { recursive: true, force: true });
        return;
      } catch {
        await sleep(300);
      }
    }
  };

  let cdp;
  try {
    // Chrome writes the chosen port to DevToolsActivePort in the profile directory.
    const portFile = join(userDataDir, 'DevToolsActivePort');
    const deadline = Date.now() + 30_000;
    let wsPath = null;
    let port = null;
    while (Date.now() < deadline && !exited) {
      if (existsSync(portFile)) {
        const [p, path] = readFileSync(portFile, 'utf8').split(/\r?\n/);
        if (p && path) {
          port = Number(p);
          wsPath = path;
          break;
        }
      }
      await sleep(100);
    }
    if (wsPath === null) throw new Error(`Chrome did not open DevTools (exited=${exited})\n${stderrTail}`);
    const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
    await withTimeout(new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('DevTools WebSocket failed to open')), { once: true });
    }), 15_000, 'DevTools WebSocket');
    cdp = new Cdp(ws);
  } catch (err) {
    killTree();
    await exitedPromise;
    await removeProfile();
    process.off('exit', onExit);
    throw err;
  }

  const version = await cdp.send('Browser.getVersion');

  let closed = false;
  const browser = {
    pid: proc.pid,
    gl,
    version: version.product,
    cdp,
    async newPage({ width = 1280, height = 800 } = {}) {
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', background: false });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      const page = new Page(cdp, targetId, sessionId);
      await page.init({ width, height });
      return page;
    },
    async close() {
      if (closed) return;
      closed = true;
      if (!exited) {
        await withTimeout(cdp.send('Browser.close'), 3000, 'Browser.close').catch(() => {});
        await withTimeout(exitedPromise, 5000, 'Chrome exit').catch(() => killTree());
        await withTimeout(exitedPromise, 5000, 'Chrome exit after kill').catch(() => {});
      }
      try {
        cdp.ws.close();
      } catch {
        // already closed
      }
      process.off('exit', onExit);
      await removeProfile();
    },
  };
  return browser;
}

// ---------------------------------------------------------------------------------------------
// Image helpers that run inside a page (any page; about:blank is fine).

/** Mean luma (0-255) and the fraction of pixels brighter than 40, measured on a canvas. */
export function measureBrightness(page, imageBytes, mime = 'image/jpeg') {
  const dataUrl = `data:${mime};base64,${Buffer.from(imageBytes).toString('base64')}`;
  return page.call(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    let sum = 0;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      sum += y;
      if (y > 40) bright++;
    }
    const n = w * h;
    return { mean: sum / n, brightFraction: bright / n, width: w, height: h };
  }, dataUrl);
}

/** True when an image is almost entirely dark (headless Chrome occasionally returns a black frame). */
export function isNearlyBlack({ mean, brightFraction }) {
  return mean < 6 && brightFraction < 0.002;
}
