// Plays a scripted sequence headless and MUTED and saves frames along it, for checking motion over
// time from a fixed camera (a show from start to end, a flyover, a transition).
//   node tools/seq.mjs <tag> '<json steps>'
// steps: [{ "p": 0.21 }, { "show": "train" }, { "every": 1.5, "count": 8, "cam": { ...__cam options } }]
//   p: walk position; show: start a station's show; every/count: step that many seconds, `count` times,
//   saving a frame each time (from cam if given, else the walking view)
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from '../serve.mjs';

const tag = process.argv[2] || 'seq', steps = JSON.parse(process.argv[3] || '[]');
const port = 6800 + Math.floor(Math.random() * 200);
const server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--hide-scrollbars', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 900000 });
const page = await browser.newPage();
await page.setViewport({ width: +(process.env.W || 1280), height: +(process.env.H || 720), deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 500 });
fs.mkdirSync('renders/review', { recursive: true });
let n = 0;
for (const st of steps) {
  if (st.p !== undefined) await page.evaluate((p) => window.__view({ p, settle: 30 }), st.p);
  if (st.show) await page.evaluate((nm) => window.__show(nm, 0), st.show);
  if (st.every) for (let i = 0; i < (st.count || 1); i++) {
    await page.evaluate((o) => { window.__view({ settle: Math.round(o.every * 30) }); if (o.cam) window.__cam({ ...o.cam, settle: 1 }); }, st);
    const f = `renders/review/${tag}-${String(n++).padStart(2, '0')}.jpg`;
    await page.screenshot({ path: f, type: 'jpeg', quality: 85 });
    console.log(f);
  }
}
if (errs.length) console.log('ERRORS', errs.slice(0, 5));
await browser.close(); server.close();
