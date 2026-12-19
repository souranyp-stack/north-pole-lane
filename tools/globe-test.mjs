// Plays the snow globe ending headless and MUTED and saves frames along it: the globe revealed with
// North Pole Lane inside, the slow push into the glass, the crossing, the glide down the lane, and
// the landing at the gate where the walk starts over. renders/review/globe-<n>-<label>.jpg
//   node tools/globe-test.mjs
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from '../serve.mjs';

const port = 6600 + Math.floor(Math.random() * 200);
const server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--hide-scrollbars', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 900000 });
const page = await browser.newPage();
await page.setViewport({ width: +(process.env.W || 1280), height: +(process.env.H || 720), deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 500 });
fs.mkdirSync('renders/review', { recursive: true });
let n = 0;
const shot = async (label) => { await page.screenshot({ path: `renders/review/globe-${String(n++).padStart(2, '0')}-${label}.jpg`, type: 'jpeg', quality: 88 }); };
const step = (sec) => page.evaluate((f) => window.__view({ settle: f }), Math.round(sec * 30));
await page.evaluate(() => { window.__view({ p: 1, settle: 60 }); window.__gift('open', 0); });
await step(6.5); await shot('revealed');
await page.evaluate(() => window.__globeDive());
for (const [dt, label] of [[2.2, 'push'], [1.6, 'closer'], [1.4, 'glass'], [0.6, 'crossing'], [1.0, 'inside1'], [1.3, 'inside2'], [1.4, 'landing'], [1.2, 'home'], [1.5, 'home2']]) {
  await step(dt);
  const st = await page.evaluate(() => ({ phase: window.__dive.phase, cam: window.__dbg.camera.position.toArray().map((v) => +v.toFixed(1)) }));
  console.log(label, JSON.stringify(st));
  await shot(label);
}
if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 6));
await browser.close(); server.close();
