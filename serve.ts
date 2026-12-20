// Development server for game/: node serve.ts [--port 8080]
// Binds to 127.0.0.1 only. Not part of the entry (main.ts copies game/ only).
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './tools/static.mjs';

const args = process.argv.slice(2);
let port = 8080;
const at = args.indexOf('--port');
if (at >= 0) {
  port = Number(args[at + 1]);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error(`serve.ts: bad --port ${String(args[at + 1])}`);
    process.exit(2);
  }
}

const root = join(dirname(fileURLToPath(import.meta.url)), 'game');
const server = await startStaticServer(root, port, { log: true });
console.log(`serving game/ at ${server.url}/index.html (Ctrl+C to stop)`);
