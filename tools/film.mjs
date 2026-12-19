// Renders the North Pole Lane short film, frame by frame, in headless MUTED Chrome.
//   node tools/film.mjs                 full 3840x2160 at 60 fps -> renders/film/frames/*.jpg + sound-log.json
//   SEG=1 node tools/film.mjs           the same, but each shot goes straight into video as it is drawn
//                                       (renders/film/seg/NN-shot-m.mp4 master, -x.mp4 for X): no 20 GB of frames
//   DRAFT=1 node tools/film.mjs         960x540 at 15 fps (same timing) for a quick check
//   FROM=40 TO=50 ...                   only frames in that time range (seconds)
// Then: node tools/film-audio.mjs (offline soundtrack WAV, never played) and the ffmpeg encode in README.
// Every frame steps the scene by exactly 1/fps, so the shows, the elf, the Snow Queen and the gift all
// run on the film's clock; nothing depends on how long a frame takes to render.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { spawn } from 'child_process';
import { serve } from '../serve.mjs';

const DRAFT = !!process.env.DRAFT;
const W = +(process.env.W || (DRAFT ? 960 : 3840)), H = +(process.env.H || (DRAFT ? 540 : 2160));
const FPS = 60, STEP = DRAFT ? 4 : 1; // draft renders every 4th frame with a 4x time step
const OUT = process.env.STILLS ? 'renders/film/stills' : DRAFT ? 'renders/film/draft' : 'renders/film/frames';
const FROM = +(process.env.FROM || 0), TO = +(process.env.TO || 1e9);
// TRACE=1: steps the whole film without screenshots and writes the camera path to renders/film/trace.json
const TRACE = !!process.env.TRACE; const trace = [];

// The film is a list of shots: tools/shots/cinema.mjs (the cinematic, the default) or walk.mjs.
const { SHOTS, overlay, TITLE = {} } = await import(`./shots/${process.env.CUT || 'cinema'}.mjs`);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// STILLS=3: only that many frames of each shot (960x540 steps in between), into renders/film/stills
// ONLY=ice,choir: only those shots are drawn (the film still runs through the others)
const STILLS = +(process.env.STILLS || 0), ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
let acc = 0; for (const s of SHOTS) { s.t0 = acc; acc += s.dur; }
const TOTAL = acc;

// ---------------------------------------------------------------- render
const port = 5600 + Math.floor(Math.random() * 300);
const server = await serve(port);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 1800000,
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 1800000, polling: 500 });
console.log('loaded in', ((Date.now() - t0) / 1000).toFixed(0) + 's', `${W}x${H}`, TOTAL.toFixed(1) + 's film');
await page.evaluate((sc, TITLE_BAR) => {
  const st = document.createElement('style');
  st.textContent = `
    #merry { display: none !important; }
    .fo { position: fixed; left: 0; right: 0; pointer-events: none; text-align: center; opacity: 0; }
    .bar { position: fixed; left: 0; right: 0; height: ${TITLE_BAR}px; background: #000; opacity: 0; z-index: 5; }
    #bTop { top: 0; } #bBot { bottom: 0; } #intro, #hint, #giftBtn, #bar { display: none !important; }
    #fBlack { inset: 0; background: #000; }
    #fTitle { top: 37%; color: #f3e2b8; }
    #fTitle h1 { margin: 0 0 ${28 * sc}px; font: italic 400 ${190 * sc}px/1 Georgia, 'Times New Roman', serif; letter-spacing: .01em; text-shadow: 0 ${4 * sc}px ${60 * sc}px rgba(255,170,90,.45), 0 0 ${8 * sc}px rgba(0,0,0,.35); }
    #fTitle p { display: inline-block; margin: 0; padding: ${10 * sc}px ${28 * sc}px; border-radius: ${40 * sc}px; background: rgba(6,8,16,${TITLE_BAR ? 0 : 0.42}); font: ${40 * sc}px/1.5 ui-monospace, Menlo, monospace; letter-spacing: .3em; text-transform: uppercase; color: #ead6a6; text-shadow: 0 0 ${16 * sc}px rgba(0,0,0,.8); }
    #fMerry { top: ${TITLE_BAR ? 32.5 : 7}%; font: italic 400 ${(TITLE_BAR ? 132 : 170) * sc}px/1 Georgia, serif; color: #fbe3ad; text-shadow: 0 0 ${70 * sc}px rgba(255,180,90,.6), 0 ${3 * sc}px ${10 * sc}px rgba(0,0,0,.4), 0 0 ${26 * sc}px rgba(4,8,20,.75); }
    #fCredit { z-index: 6; bottom: ${TITLE_BAR ? 5 : 6}%; font: ${26 * sc}px/1.6 ui-monospace, Menlo, monospace; letter-spacing: .28em; text-transform: uppercase; color: #d8c391; text-shadow: 0 0 ${14 * sc}px rgba(0,0,0,.8); }`;
  document.head.appendChild(st);
  document.body.insertAdjacentHTML('beforeend', `
    <div class="fo" id="fTitle"><h1>North Pole Lane</h1><p>A lantern walk to Santa's workshop</p></div>
    <div class="fo" id="fMerry">Merry Christmas</div>
    <div class="fo" id="fCredit">Built in Three.js · every sound made in code</div>
    <div class="bar" id="bTop"></div><div class="bar" id="bBot"></div>
    <div class="fo" id="fBlack"></div>`);
  window.__overlay = (o) => { fTitle.style.opacity = o.title; fMerry.style.opacity = o.merry; fCredit.style.opacity = o.credit; fBlack.style.opacity = o.black; bTop.style.opacity = bBot.style.opacity = o.bars || 0; };
}, W / 3840, TITLE.bars ? (H - W / TITLE.bars) / 2 : 0);

if (!process.env.SEG) fs.mkdirSync(OUT, { recursive: true });
await page.evaluate(() => window.__film.reset(0));
const N = Math.round(TOTAL * FPS);
const tr = Date.now(); let made = 0;
let shotIdx = -1;
// one encoder per shot: JPEG frames in, the master and the X copy out; both start on a key frame, so
// the shots join without re-encoding (tools/film-encode.sh)
const SEG = !!process.env.SEG; let enc = null;
if (SEG) fs.mkdirSync('renders/film/seg', { recursive: true });
const openSeg = (i) => {
  const base = `renders/film/seg/${String(i).padStart(2, '0')}-${SHOTS[i].name}`;
  const q = (crf, max, buf, out) => ['-map', '0:v', '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-maxrate', max, '-bufsize', buf, '-profile:v', 'high', '-level', '5.2', '-g', '120', '-flags', '+cgop', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1', '-video_track_timescale', '15360', out];
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-', ...q('13', '60M', '120M', `${base}-m.mp4`), ...q('16', '24M', '48M', `${base}-x.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  return { i, p, n: 0, done: new Promise((res, rej) => p.on('close', (c) => (c ? rej(new Error(`ffmpeg ${base}: ${c}`)) : res()))) };
};
const closeSeg = async () => { if (!enc) return; enc.p.stdin.end(); await enc.done; console.log(`shot ${SHOTS[enc.i].name}: ${enc.n} frames encoded, ${((Date.now() - tr) / 60000).toFixed(1)} min`); enc = null; };
const fired = new Set();
for (let f = 0; f < N; f += STEP) {
  const t = f / FPS;
  if (t > TO || (ONLY && t > Math.max(...SHOTS.filter((x) => ONLY.includes(x.name)).map((x) => x.t0 + x.dur)))) break;   // nothing left to draw
  const si = SHOTS.findIndex((s) => t >= s.t0 && t < s.t0 + s.dur);
  const S = SHOTS[si < 0 ? SHOTS.length - 1 : si], s = t - S.t0, x = clamp(s / S.dur, 0, 1);
  const o = { dt: STEP / FPS, cut: f === 0 || (S.cut && si !== shotIdx), walk: true };
  shotIdx = si;
  if (S.u) o.u = S.u(x); if (S.k) o.k = S.k(x);
  if (S.glide && S.lift) { o.lift = S.lift(x); o.hold = true; }
  if (S.aim) o.aim = S.aim(s);
  if (S.cam) o.cam = S.cam(s, t);
  if (S.hero) o.hero = S.hero(s, t) || undefined;
  if (S.hold) o.hold = true;
  if (S.glide === 'walk') { o.glide = true; o.eye = S.eye || 0; o.hold = !!S.hold; o.lift = 0; }
  if (S.elf) o.elf = S.elf(s, t);
  if (S.doors) o.doors = S.doors(s);   // how far the workshop doors stand open (0 to 1)
  if (S.sky !== undefined) o.sky = S.sky; if (S.keepSky) o.keepSky = true;
  if (!S.u && !S.k) o.u = o.hero.u;   // the world follows him unless the shot says otherwise
  for (const [at, what, arg] of S.events || []) { const key = S.name + at; if (s >= at && !fired.has(key)) { fired.add(key); await page.evaluate((w, a) => window.__film[w](a), what, arg); } }
  const pos = await page.evaluate((o, ov, tr) => { window.__film.step(o); window.__overlay(ov); if (!tr) return null; const c = window.__dbg.camera, e = c.matrixWorld.elements, h = window.__dbg.scene.getObjectByName('hero'); return [...c.position.toArray(), -e[8], -e[9], -e[10], window.__film.clear(), c.fov, ...(h && h.visible ? h.position.toArray() : [0, 0, 0])]; }, o, overlay(t, TOTAL), TRACE);
  if (TRACE) { trace.push([+t.toFixed(4), S.name, ...pos.map((v) => +v.toFixed(4))]); continue; }
  if (t < FROM || t > TO || (ONLY && !ONLY.includes(S.name))) continue;
  if (STILLS) {
    const want = Array.from({ length: STILLS }, (_, i) => (S.dur * (i + 0.5)) / STILLS).findIndex((w) => s - 1e-6 <= w && s + STEP / FPS - 1e-6 > w);
    if (want < 0) continue;
    await page.screenshot({ path: `${OUT}/${String(si).padStart(2, '0')}-${S.name}-${want}.jpg`, type: 'jpeg', quality: 88 }); made++; continue;
  }
  if (SEG) {
    if (!enc || enc.i !== si) { await closeSeg(); enc = openSeg(si); }
    const buf = await page.screenshot({ type: 'jpeg', quality: 97 });
    if (!enc.p.stdin.write(buf)) await new Promise((r) => enc.p.stdin.once('drain', r));
    enc.n++; made++; continue;
  }
  await page.screenshot({ path: `${OUT}/f_${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: DRAFT ? 85 : 96 });
  made++;
  if (made % 120 === 0) console.log(`${S.name} t=${t.toFixed(1)}s  ${made} frames  ${((Date.now() - tr) / made).toFixed(0)} ms/frame`);
}
if (TRACE) { fs.writeFileSync('renders/film/trace.json', JSON.stringify(trace)); console.log('trace written'); await browser.close(); server.close(); process.exit(0); }
await closeSeg();
const log = await page.evaluate(() => window.__film.log());
fs.writeFileSync(`renders/film/sound-log${DRAFT ? '-draft' : ''}.json`, JSON.stringify({ total: TOTAL, fps: FPS, shots: SHOTS.map((s) => ({ name: s.name, t0: s.t0, dur: s.dur, hear: s.hear, steps: s.steps, sfx: s.sfx })), log }));
console.log(`done: ${made} frames in ${((Date.now() - tr) / 1000).toFixed(0)}s`);
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 12).join('\n'));
await browser.close(); server.close();
