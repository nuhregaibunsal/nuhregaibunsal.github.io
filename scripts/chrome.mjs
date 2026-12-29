// A headless Chrome, driven over its DevTools socket. bake.mjs and stills.mjs share it.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? { win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe', darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }[process.platform] ?? 'google-chrome';
export const PAGE = process.env.PAGE ?? 'http://localhost:5173/';

export async function launch(...flags) {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--hide-scrollbars', '--enable-gpu', '--ignore-gpu-blocklist', ...flags, 'about:blank']);
  const socket = await new Promise((done, fail) => {
    let log = '';
    chrome.on('error', fail);
    chrome.on('exit', () => fail(new Error(`Chrome closed before it was ready\n${log}`)));
    chrome.stderr.on('data', (d) => { log += d; const m = log.match(/DevTools listening on (ws:\S+)/); if (m) done(new WebSocket(m[1])); });
  });
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error('no connection to Chrome')); });

  let id = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => { const m = JSON.parse(data), w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w.fail(new Error(m.error.message)) : w.done(m.result); } };
  socket.onclose = () => { for (const w of waiting.values()) w.fail(new Error('Chrome closed')); waiting.clear(); };
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { waiting.set(++id, { done, fail }); socket.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);

  // Runs an expression in the page. A promise is waited for.
  const run = async (expression) => {
    const r = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    run,
    // Opens an address and waits until `ready`, an expression, is true there.
    async open(url, ready) {
      const { errorText } = await page('Page.navigate', { url });
      if (errorText) throw new Error(`${url}: ${errorText}. Is the dev server running?`);
      for (const end = Date.now() + 20000; !(await run(`Boolean(${ready})`).catch(() => false));) {
        if (Date.now() > end) throw new Error(`${url} was not ready after 20 seconds`);
        await new Promise((done) => setTimeout(done, 100));
      }
    },
    size: (width, height) => page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    shoot: async (options) => Buffer.from((await page('Page.captureScreenshot', options)).data, 'base64'),
    async close() {
      const gone = new Promise((done) => { chrome.exitCode === null ? chrome.once('exit', done) : done(); });
      await send('Browser.close').catch(() => {});
      await gone;
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}
