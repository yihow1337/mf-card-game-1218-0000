// A development smoke test: it drives a real browser through the opening of a duel — click Enter,
// pick a sigil, choose a lane, set it, end the turn — and reports any uncaught error or console
// failure. It confirms the interactive path works end to end, which the static screenshots cannot.

import { spawn } from 'node:child_process';
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../game', import.meta.url)));
const PORT = 8139;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(root, normalize(path)));
  if (!file.startsWith(root)) return res.writeHead(403).end();
  try {
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-length': statSync(file).size });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end(); }
});

const sleep = (ms) => new Promise((d) => setTimeout(d, ms));

async function devtools() {
  for (let i = 0; i < 60; i++) {
    try {
      const info = await fetch('http://127.0.0.1:9341/json/version').then((r) => r.json());
      if (info.webSocketDebuggerUrl) return info.webSocketDebuggerUrl;
    } catch { await sleep(250); }
  }
  throw new Error('no devtools');
}

function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let id = 0;
  const ready = new Promise((d, f) => { socket.addEventListener('open', () => d()); socket.addEventListener('error', () => f(new Error('ws'))); });
  const events = [];
  socket.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { d, f } = pending.get(m.id); pending.delete(m.id); m.error ? f(new Error(m.error.message)) : d(m.result); }
    else if (m.method) events.push(m);
  });
  return {
    ready, events,
    send(method, params = {}, sessionId) { id++; const frame = { id, method, params }; if (sessionId) frame.sessionId = sessionId; socket.send(JSON.stringify(frame)); return new Promise((d, f) => pending.set(id, { d, f })); },
    close: () => socket.close(),
  };
}

await new Promise((d) => server.listen(PORT, '127.0.0.1', d));
const chrome = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=9341', '--window-size=1280,800', '--disable-gpu', '--no-sandbox', '--mute-audio', '--no-first-run', '--user-data-dir=/tmp/lumenfall-playtest', 'about:blank'], { stdio: 'ignore' });

const problems = [];
try {
  const client = connect(await devtools());
  await client.ready;
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
  await client.send('Runtime.enable', {}, sessionId);
  await client.send('Log.enable', {}, sessionId);
  await client.send('Page.enable', {}, sessionId);
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId);

  await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` }, sessionId);
  await sleep(900);

  const click = async (x, y) => {
    await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId);
    await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, sessionId);
    await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, sessionId);
    await sleep(260);
  };
  const key = async (code, keyName) => {
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: 0 }, sessionId);
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName }, sessionId);
    await sleep(260);
  };

  await click(640, 595);        // ENTER THE DUEL
  await sleep(700);
  await key('Digit1', '1');     // pick first hand card
  await key('KeyD', 'd');       // move lane
  await key('Enter', 'Enter');  // set it
  await sleep(400);
  await click(690, 690);        // click a hand card by mouse
  await click(553, 400);        // click your lane 2 to set
  await sleep(400);
  await key('KeyE', 'e');       // strike & end turn → Warden plays
  await sleep(2600);            // let the Warden take its turn

  const probe = await client.send('Runtime.evaluate', {
    expression: 'JSON.stringify({ready: document.body.classList.contains("ready"), w: table.width, h: table.height})',
    returnByValue: true,
  }, sessionId);
  console.log('page probe:', probe.result.value);

  for (const e of client.events) {
    if (e.method === 'Runtime.exceptionThrown') problems.push('exception: ' + (e.params.exceptionDetails?.exception?.description ?? JSON.stringify(e.params.exceptionDetails)));
    if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') problems.push('console error: ' + e.params.entry.text);
    if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') problems.push('console.error: ' + e.params.args.map((a) => a.value).join(' '));
  }
  client.close();
} finally {
  chrome.kill();
  server.close();
}

if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exitCode = 1; }
else console.log('playtest: no uncaught errors through pick → set → end turn → Warden reply');
