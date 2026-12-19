// Walks up to every station in headless, MUTED Chrome and checks its show the way a visitor meets it:
// it must start on its own as you arrive, log its sound cue, run its full length without errors,
// stay quiet while you stand in its zone, and re-arm once you have walked on and come back.
// Saves a mid-show frame per station to renders/review/showtest-<name>.jpg and prints a table.
//   node tools/show-test.mjs [name,name,...]
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from '../serve.mjs';

const only = process.argv[2] ? process.argv[2].split(',') : null;
const port = 6100 + Math.floor(Math.random() * 200);
const server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--hide-scrollbars', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 1800000 });
const page = await browser.newPage();
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 500 });
const info = await page.evaluate(() => window.__film.info());
fs.mkdirSync('renders/review', { recursive: true });
const rows = [];
for (const st of info.stations.filter((s) => s.u !== undefined && (!only || only.includes(s.name)))) {
  const e0 = errs.length;
  const r = await page.evaluate(async (o) => {
    const F = window.__film, S = window.__shows.stations.find((x) => x.name === o.name);
    F.reset(100);
    const dt = 1 / 15, start = Math.max(0.001, o.u - o.lead - 0.036);
    const at = (u) => F.step({ u, dt, cut: true });
    // stand back, then walk in at an easy pace until it starts (or we pass it)
    for (let i = 0; i < 10; i++) at(start);
    let u = start, startedAt = null;
    while (u < o.u + 0.02) { u += 0.0006; at(u); if (S.playing >= 0) { startedAt = u; break; } }
    const log = F.log().filter((e) => e.name === 'show').map((e) => e.args[0]);
    // play it through while standing still, counting restarts (there should be none)
    const t0 = S.playing; let restarts = 0, last = S.playing;
    const steps = Math.ceil(((o.dur ?? 4) + 1) / dt);
    for (let i = 0; i < steps; i++) { at(u); if (S.playing !== last) { restarts++; last = S.playing; } if (i === Math.round(steps * 0.45)) await new Promise((res) => setTimeout(res, 0)); }
    // walk on past it, then come back: it must be armed again
    for (let i = 0; i < 20; i++) at(Math.min(0.94, o.u + 0.07));
    const armedAfter = S.armed;
    for (let i = 0; i < 20; i++) at(start);
    return { startedAt, played: t0 >= 0, cue: log, restarts, armedAfter, armedBack: S.armed };
  }, st);
  // a frame from the middle of the show, seen from where it started
  await page.evaluate((o) => { const F = window.__film; F.reset(200); const S = window.__shows.stations.find((x) => x.name === o.name); const u = Math.max(0.001, o.u - o.lead + 0.005); for (let i = 0; i < 20; i++) F.step({ u, dt: 1 / 15, cut: true }); window.__shows.trigger(S, 200 + 20 / 15 - (o.dur ?? 4) * 0.45); for (let i = 0; i < 4; i++) F.step({ u, dt: 1 / 15 }); }, st);
  await page.screenshot({ path: `renders/review/showtest-${st.name}.jpg`, type: 'jpeg', quality: 80 });
  const ok = r.played && r.cue.includes(st.name) && r.restarts === 0 && (r.armedAfter || r.armedBack) && errs.length === e0;
  rows.push({ name: st.name, ok, ...r, cue: r.cue.join('/'), errors: errs.slice(e0).join(' | ').slice(0, 160) });
  console.log((ok ? 'PASS ' : 'FAIL ') + st.name.padEnd(11), JSON.stringify({ startedAt: r.startedAt && +r.startedAt.toFixed(3), u: st.u.toFixed(3), cue: r.cue.join('/'), restarts: r.restarts, rearmed: r.armedAfter || r.armedBack }), errs.slice(e0).join(' | ').slice(0, 160));
}
fs.writeFileSync('renders/review/showtest.json', JSON.stringify(rows, null, 1));
console.log(`${rows.filter((r) => r.ok).length}/${rows.length} passed`);
await browser.close(); server.close();
