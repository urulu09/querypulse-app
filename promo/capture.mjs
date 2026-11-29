// Captures phone-size frames of the live app with headless Chrome (CDP).
// Usage: node promo/capture.mjs <lang> <outDir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const [lang = 'es', outDir = 'promo/frames'] = process.argv.slice(2);
const URL = 'https://urulu09.github.io/querypulse-app/';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9300 + Math.floor(Math.random() * 500);
const W = 390, H = 844, DSF = 2.5;

const profile = `/tmp/qp-chrome-${PORT}`;
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};

let n = 0;
const shots = [];
async function shot(scene) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const f = `${scene}-${String(n++).padStart(3, '0')}.png`;
  writeFileSync(join(outDir, f), Buffer.from(data, 'base64'));
  shots.push({ scene, file: f });
}

try {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {}
  }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DSF, mobile: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });

  const go = async (hash, progress) => {
    await send('Page.navigate', { url: URL });
    await sleep(1500);
    await evalJs(`localStorage.setItem('qp:v1', ${JSON.stringify(JSON.stringify(progress))}); location.hash='${hash}'; location.reload(); 1`);
    await sleep(2500);
  };

  // ---- Scene 1: challenge list with some progress ----
  await go('#/sql', { sql: { 'select-all': 1, 'where-country': 1, 'order-limit': 1, distinct: 1 }, term: {}, drafts: {}, lang });
  await shot('list');

  // ---- Scene 2: typing a SQL answer, then running it ----
  await go('#/sql/open-incidents', { sql: { 'select-all': 1, 'where-country': 1, 'order-limit': 1, distinct: 1 }, term: {}, drafts: {}, lang });
  await evalJs(`document.querySelector('.editor').scrollIntoView({block:'start'}); window.scrollBy(0,-150); 1`);
  const starter = 'SELECT s.hostname, i.severity\nFROM incidents i\n';
  const rest = 'JOIN servers s ON s.id = i.server_id\nWHERE i.resolved_at IS NULL;';
  for (let i = 0; i <= rest.length; i += 3) {
    await evalJs(`(() => { const ta = document.querySelector('#code'); ta.value = ${JSON.stringify(starter)} + ${JSON.stringify(rest)}.slice(0, ${i}); ta.dispatchEvent(new Event('input')); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); return 1 })()`);
    await shot('sql');
  }
  await evalJs(`(() => { const ta = document.querySelector('#code'); ta.value = ${JSON.stringify(starter + rest)}; ta.dispatchEvent(new Event('input')); ta.blur(); return 1 })()`);
  await shot('sql');
  await evalJs(`document.querySelector('#run').click(); 1`);
  await sleep(600);
  await evalJs(`document.querySelector('.editor').scrollIntoView({block:'start'}); window.scrollBy(0,-20); 1`);
  await shot('sqlok');

  // ---- Scene 3: terminal scenario ----
  await go('#/term/disk-full', { sql: {}, term: {}, drafts: {}, lang });
  await evalJs(`document.querySelector('#steps').scrollIntoView({block:'start'}); window.scrollBy(0,-10); 1`);
  for (const cmd of ['df -h', 'du -sh /var/log/*', 'truncate -s 0 /var/log/app.log', 'df -h']) {
    for (let i = 1; i <= cmd.length; i += 2) {
      await evalJs(`(() => { const el = document.querySelector('#cmd'); el.value = ${JSON.stringify(cmd)}.slice(0, ${i}); return 1 })()`);
      await shot('term');
    }
    await evalJs(`(() => { const el = document.querySelector('#cmd'); el.value = ${JSON.stringify(cmd)}; document.querySelector('#form').requestSubmit(); el.blur(); return 1 })()`);
    await sleep(150);
    await evalJs(`document.querySelector('#steps').scrollIntoView({block:'start'}); window.scrollBy(0,-10); 1`);
    await shot('termout');
  }
  writeFileSync(join(outDir, 'shots.json'), JSON.stringify(shots, null, 1));
  console.log(`${shots.length} frames → ${outDir}`);
} finally {
  ws?.close();
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
