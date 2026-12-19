// Checks the attraction map in headless, MUTED Chrome as a visitor uses it: opens the list, picks
// an attraction, and records the glide (camera height and lane position over time), whether shows
// passed on the way stayed quiet, and whether the chosen show played on arrival. Saves frames to
// renders/review/nav-*.jpg.   node tools/nav-test.mjs [label] [label2 ...]
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from '../serve.mjs';

const labels = process.argv.slice(2).length ? process.argv.slice(2) : ['Elf Choir'];
const port = 6400 + Math.floor(Math.random() * 200);
const server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--hide-scrollbars', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'], protocolTimeout: 600000 });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), { timeout: 600000, polling: 250 });
fs.mkdirSync('renders/review', { recursive: true });
for (const label of labels) {
  await page.click('#navBtn');
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: 'renders/review/nav-open.jpg', type: 'jpeg', quality: 85 });
  const before = await page.evaluate(() => window.__shows.stations.map((s) => s.playing));
  const ok = await page.evaluate((l) => { const b = [...document.querySelectorAll('#navList .go')].find((x) => x.textContent.includes(l)); if (!b) return false; b.click(); return true; }, label);
  if (!ok) { console.log('no item', label); continue; }
  const track = [];
  const t0 = Date.now();
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 250));
    const s = await page.evaluate(() => { const c = window.__dbg.camera.position; return { y: +c.y.toFixed(2), z: +c.z.toFixed(1), hold: window.__shows.hold }; });
    track.push(s);
    if (i === 6) await page.screenshot({ path: `renders/review/nav-glide-${label.replace(/\W+/g, '')}.jpg`, type: 'jpeg', quality: 85 });
  }
  await page.screenshot({ path: `renders/review/nav-arrive-${label.replace(/\W+/g, '')}.jpg`, type: 'jpeg', quality: 85 });
  const after = await page.evaluate(() => window.__shows.stations.map((s) => ({ name: s.name, playing: s.playing })));
  const played = after.filter((s, i) => s.playing !== before[i]).map((s) => s.name);
  console.log(label, '| played:', played.join(',') || 'none', '| glide y:', track.filter((_, i) => i % 4 === 0).map((s) => s.y).join(' '), '| z:', track[0].z, '->', track[track.length - 1].z, '|', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
if (errs.length) console.log('ERRORS', errs.slice(0, 5));
await browser.close(); server.close();
