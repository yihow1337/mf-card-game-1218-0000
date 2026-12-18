// A development tool, not part of the game: it serves game/, drives headless Chrome over the
// DevTools protocol and saves the screenshots in screenshots/. Each picture is a straight capture
// of the game rendering its own code in a real browser at 1,280 by 800 — nothing is composited,
// retouched or drawn by hand afterwards. The scenarios come from game/src/shots.js.
//
//   node tools/shoot.mjs

import { spawn } from 'node:child_process';
import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../game', import.meta.url)));
const shotsDir = resolve(fileURLToPath(new URL('../screenshots', import.meta.url)));
const PORT = 8137;

const SHOTS = [
  { file: '1-title.jpg', query: '?shot=title', settle: 1200, quality: 86 },
  { file: '2-duel.jpg', query: '?shot=combo&seed=runebloom', settle: 520, quality: 84 },
  { file: '3-victory.jpg', query: '?shot=win&seed=emberglass', settle: 1700, quality: 84 },
  { file: '4-defeat.jpg', query: '?shot=loss&seed=emberglass', settle: 1700, quality: 84 },
];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

const server = createServer((request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(root, normalize(path)));
  if (!file.startsWith(root)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const size = statSync(file).size;
    response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-length': size, 'cache-control': 'no-store' });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Ask Chrome for its DevTools websocket, retrying while it starts up. */
async function devtools() {
  for (let i = 0; i < 60; i++) {
    try {
      const info = await fetch('http://127.0.0.1:9333/json/version').then((r) => r.json());
      if (info.webSocketDebuggerUrl) return info.webSocketDebuggerUrl;
    } catch {
      await sleep(250);
    }
  }
  throw new Error('Chrome did not open a DevTools endpoint');
}

/** A minimal DevTools client: send a command, await the matching reply. */
function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let id = 0;
  const ready = new Promise((done, fail) => {
    socket.addEventListener('open', () => done());
    socket.addEventListener('error', (e) => fail(new Error(`websocket failed: ${e.message ?? 'error'}`)));
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { done, fail } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else done(message.result);
    }
  });
  return {
    ready,
    send(method, params = {}, sessionId) {
      id += 1;
      const frame = { id, method, params };
      if (sessionId) frame.sessionId = sessionId;
      socket.send(JSON.stringify(frame));
      return new Promise((done, fail) => pending.set(id, { done, fail }));
    },
    close: () => socket.close(),
  };
}

await new Promise((done) => server.listen(PORT, '127.0.0.1', done));
mkdirSync(shotsDir, { recursive: true });

const chrome = spawn('google-chrome', [
  '--headless=new',
  '--remote-debugging-port=9333',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--window-size=1280,800',
  '--disable-gpu',
  '--no-sandbox',
  '--mute-audio',
  '--no-first-run',
  '--user-data-dir=/tmp/lumenfall-chrome',
  'about:blank',
], { stdio: 'ignore' });

try {
  const client = connect(await devtools());
  await client.ready;
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
  await client.send('Page.enable', {}, sessionId);
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId);

  for (const shot of SHOTS) {
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html${shot.query}` }, sessionId);
    await sleep(shot.settle);
    const { data } = await client.send('Page.captureScreenshot', { format: 'jpeg', quality: shot.quality, captureBeyondViewport: false }, sessionId);
    const bytes = Buffer.from(data, 'base64');
    writeFileSync(join(shotsDir, shot.file), bytes);
    console.log(`${shot.file.padEnd(14)} ${String(bytes.length).padStart(7)} bytes  ${(bytes.length / 1024).toFixed(1)} KiB`);
  }
  client.close();
} finally {
  chrome.kill();
  server.close();
}
