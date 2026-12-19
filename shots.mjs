// Headless, muted review renders: node shots.mjs <tag> [p1,p2,...] [aimX,aimY]
// Saves renders/review/<tag>-<p>.jpg at 1920x1080. Extra env: FORCE=1 (all reactions on), CAMS=1 (close-up list below).
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from './serve.mjs';

export const CAMS = {
  // lane stations: placed relative to each station (st), so they follow any change to the lane
  gate: { st: 'gate', back: 16, side: 0.4, h: 1.6, lookOff: [0, 1.0, 0], fov: 48 },
  snowman: { st: 'snowman', back: 4, side: 0.8, h: 1.5, fov: 36 },
  pen: { st: 'reindeer', back: 6, side: 1.0, h: 1.7, fov: 42 },
  deer: { st: 'reindeer', back: 2, side: 3.2, h: 1.5, lookOff: [0, -0.2, 0], fov: 40 },
  bridge: { st: 'bridge', back: 9, side: 0.3, h: 1.9, lookOff: [0, -0.4, 0], fov: 50 },
  ice: { st: 'rink', back: 2, side: 1.5, h: 1.3, lookOff: [0, -1.0, 0], fov: 50 },
  lamps: { st: 'lamps', back: 5, side: -0.8, h: 1.7, fov: 42 },
  mail: { st: 'mail', back: 3, side: -0.4, h: 1.4, fov: 36 },
  nut: { st: 'nut', back: 6, side: 0.4, h: 1.7, fov: 50 },
  nutface: { st: 'nut', back: 1.6, side: -1.0, h: 2.1, lookOff: [-1.6, 0.4, 0], fov: 35 },
  gifts: { st: 'gifts', back: 3.5, side: 1.0, h: 1.5, fov: 40 },
  sleigh: { st: 'sleigh', back: 4.5, side: 0.6, h: 1.6, fov: 42 },
  pole: { st: 'pole', back: 7, side: 0, h: 1.7, fov: 45 },
  tree: { st: 'tree', back: 6, side: -1.0, h: 2.0, lookOff: [0, 1.5, 0], fov: 55 },
  // inside and at the workshop: positions relative to the workshop (work), which moved with the lane
  door: { p: 1, work: true, pos: [0.2, 1.7, -136.5], look: [0, 2.0, -143.5], fov: 45 },
  santa: { p: 1, work: true, pos: [0.2, 1.75, -153.3], look: [0, 1.65, -154.7], fov: 30 },
  face: { p: 1, settle: 60, santa: [0.06, 0.0, 0.75], lookOff: [0, -0.04, 0], fov: 24 },
  face3q: { p: 1, settle: 60, santa: [0.5, -0.05, 0.6], lookOff: [0, -0.06, 0], fov: 26 },
  full: { p: 1, work: true, settle: 60, pos: [0.9, 1.35, -151.6], look: [0, 1.0, -154.6], fov: 42 },
  globe: { p: 1, settle: 2, globe: [0.04, 0.24, 0.62], fov: 30 },
  wall: { p: 1, work: true, pos: [-6.5, 1.4, -151.5], look: [-9.7, 1.0, -153.5], fov: 50 },
  hearth: { p: 1, work: true, pos: [1.8, 1.3, -154.5], look: [0, 0.8, -157.8], fov: 48 },
  bench: { p: 0.3, settle: 30, obj: 'ginger', off: [2.0, 1.2, 2.2], lookOff: [0, 0.7, 0], fov: 40 },
  cauldron: { p: 0.47, settle: 30, obj: 'cocoa', off: [-2.2, 1.4, 2.0], lookOff: [0, 0.9, 0], fov: 42 },
  skate: { p: 0.33, settle: 60, obj: 'skater', off: [1.6, 1.0, 2.4], lookOff: [0, 0.55, 0], fov: 38 },
  gatehouse: { p: 0, settle: 30, obj: 'gate', off: [1.2, 1.6, 17], lookOff: [0, 4.2, 0], fov: 50 },
  wonder: { p: 0.13, settle: 30, obj: 'wonder', off: [-7.5, 0.3, 4.5], lookOff: [0, 0.2, 0], fov: 46 },
  rink: { p: 0.33, settle: 30, obj: 'rink', off: [-10.5, 1.2, 6.5], lookOff: [0, -0.6, 0], fov: 50 },
  rinkc: { p: 0.33, settle: 30, obj: 'rink', off: [-5.5, 0.5, 4.0], lookOff: [0, -0.4, 0], fov: 40 },
  wonderc: { p: 0.13, settle: 30, obj: 'wonder', off: [-3.2, 0.0, 3.0], lookOff: [0, -0.4, 0], fov: 44 },
  choir: { p: 0.385, settle: 30, obj: 'choir', off: [6.5, 0.1, -3.5], lookOff: [0, 0.1, 0], fov: 46 },
  choirc: { p: 0.385, settle: 30, obj: 'choir', off: [3.0, 0.2, -1.4], lookOff: [0, -0.1, 0], fov: 40 },
  singer: { p: 0.385, settle: 30, obj: 'choir', off: [1.2, -0.4, -2.6], lookOff: [0, -0.6, 0], fov: 26 },
  finale: { p: 0.76, settle: 2, obj: 'tree', off: [-5.2, 1.7, 18], lookOff: [0, 6.5, 0], fov: 60 },
  witness: { settle: 1, pos: [-6, 16, 22], look: [0, 6, -10], fov: 60 },
  harness: { settle: 1, obj: 'sleigh', off: [3.2, -1.6, 2.6], lookOff: [0, 0.6, 1.0], fov: 46 },
  market: { st: 'cocoa', back: 7, side: 0.2, h: 1.65, lookOff: [0, -0.3, 0], fov: 50 },
  marketc: { p: 0.55, settle: 30, obj: 'market', off: [-4.2, -0.15, 2.4], lookOff: [0, -0.35, 0], fov: 46 },
  marketb: { p: 0.56, settle: 30, obj: 'market', off: [-3.0, 0.1, -7.5], lookOff: [0.5, -0.4, 0], fov: 52 },
  marketk: { p: 0.55, settle: 30, obj: 'market', off: [-2.6, -0.2, -1.6], lookOff: [1.2, -0.45, -1.4], fov: 40 },
  wish: { p: 0.57, settle: 30, obj: 'wish', off: [-6.5, -1.0, 3.5], lookOff: [0, 0, 0], fov: 50 },
  roomL: { p: 1, work: true, pos: [4.5, 1.7, -150.5], look: [-6, 1.2, -157], fov: 64 },
  roomR: { p: 1, work: true, pos: [-4.5, 1.7, -150.5], look: [6, 1.2, -157], fov: 64 },
  roomUp: { p: 1, work: true, pos: [0, 1.6, -150], look: [0, 4.2, -157], fov: 70 },
  hearthc: { p: 1, work: true, pos: [1.6, 1.25, -153.6], look: [-0.4, 0.6, -157.6], fov: 52 },
  room: { p: 1, work: true, pos: [3.5, 2.2, -148.6], look: [-3, 1.4, -156], fov: 60 },
  workshop: { p: 0.9, work: true, pos: [0.5, 2.2, -118], look: [0, 5, -143], fov: 55 },
};

const tag = process.argv[2] || 'shot';
const list = (process.argv[3] || '0,0.1,0.2,0.3,0.45,0.6,0.75,0.9,1').split(',');
const aim = (process.argv[4] || '0.15,-0.12').split(',').map(Number);
const port = 5700 + Math.floor(Math.random() * 200);
const server = await serve(port);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 900000,
});
const page = await browser.newPage();
await page.setViewport({ width: +(process.env.W || 1920), height: +(process.env.H || 1080), deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/?review&q=${process.env.Q || 1}${process.env.QS || ""}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 900000, polling: 500 }).catch((e) => errs.push('timeout ' + e));
console.log('load', ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await page.evaluate(() => window.__info && window.__info()).catch(() => null)));
fs.mkdirSync('renders/review', { recursive: true });
const force = process.env.FORCE === undefined ? null : +process.env.FORCE;
for (const item of list) {
  const f = `renders/review/${tag}-${item}.jpg`;
  if (CAMS[item]) await page.evaluate((c) => window.__cam(c), { ...CAMS[item], force: force ?? undefined });
  else if (item.startsWith('show:')) { const [, name, sec, pp, cam] = item.split(':'); await page.evaluate((o) => { window.__view({ p: o.p, settle: 30 }); window.__show(o.name, 0); window.__view({ p: o.p, settle: Math.round(o.s * 30) }); if (o.cam) window.__cam(o.cam); }, { name, s: +(sec || 2), p: +pp, cam: cam ? CAMS[cam] : null }); }
  // fly:<seconds from the moment it is overhead (negative = before)>:<p>[:cam]
  else if (item.startsWith('fly:') || item.startsWith('flyx:')) { const kind = item.startsWith('flyx:') ? 'cross' : 'over'; const [, sec, pp, cam] = item.split(':'); console.log(item, JSON.stringify(await page.evaluate((o) => { window.__view({ p: o.p, settle: 20 }); const tm = window.__flyover(o.kind); window.__view({ p: o.p, settle: Math.max(1, Math.round((tm.at + o.s) * 30)) }); if (o.cam) window.__cam(o.cam); return { ...tm, ...window.__flyDbg() }; }, { s: +sec, p: +pp, kind, cam: cam ? (CAMS[cam] || JSON.parse(cam.replace(/;/g, ','))) : null }))); }
  else if (item.startsWith('globe:')) { const [, sec] = item.split(':'); await page.evaluate((o) => { window.__view({ p: 1, settle: 40 }); window.__gift('open', o.s); window.__view({ p: 1, settle: 20 }); window.__cam(o.cam); }, { s: +sec, cam: CAMS.globe }); }
  else if (item.startsWith('queen:')) { const [, sec, pp] = item.split(':'); await page.evaluate((o) => { window.__view({ p: o.p, settle: 20 }); window.__queen(o.s); window.__view({ p: o.p, settle: 6 }); }, { s: +sec, p: +pp }); }
  else if (item.startsWith('runner:')) { const [, sec, pp, close] = item.split(':'); await page.evaluate((o) => { window.__view({ p: o.p, settle: 20 }); window.__runner(o.s); window.__view({ p: o.p, settle: 75 }); if (o.close) window.__cam({ obj: 'elf', off: o.off || [1.2, 0.9, 2.0], lookOff: [0, o.w ? 0.82 : 0.6, 0], fov: o.w ? 26 : 35, settle: 1 }); }, { s: +sec, p: +pp, close: !!close, w: close === 'w', off: close === 's' ? [2.6, 0.7, 0.3] : close === 'f' ? [-0.4, 0.75, -1.8] : close === 'w' ? [0.3, 0.95, 1.35] : null }); }
  else if (item.startsWith('queenc:')) { const [, sec, pp] = item.split(':'); await page.evaluate((o) => { window.__view({ p: o.p, settle: 20 }); window.__queen(o.s); window.__view({ p: o.p, settle: 3 }); window.__cam({ obj: 'queen', off: [0.5, 2.6, 6.5], lookOff: [0, 1.0, 0], fov: 34, settle: 1 }); }, { s: +sec, p: +pp }); }
  else if (item.startsWith('skatespin:')) { await page.evaluate((c) => { window.__view({ p: 0.33, settle: 30 }); window.__show('bridge', 1.4); window.__view({ p: 0.33, settle: 2 }); window.__cam(c); }, CAMS.skate); }
  else if (item.startsWith('gift:')) { const [, st, sec, pp] = item.split(':'); await page.evaluate((o) => { window.__view({ p: o.p, settle: 40 }); window.__gift(o.st, o.s); window.__view({ p: o.p, settle: 20 }); }, { st, s: +(sec || 0), p: +(pp || 1) }); }
  else if (item.startsWith('cam:')) await page.evaluate((c) => window.__cam(c), JSON.parse(item.slice(4).replace(/;/g, ',')));
  else { const tf = Date.now(); const r = await page.evaluate((o) => window.__view(o), { p: +item, aim, force, settle: +(process.env.SETTLE || 45) }); console.log(item, JSON.stringify(r), ((Date.now() - tf) / 45).toFixed(0) + 'ms/frame'); }
  await page.screenshot({ path: f, type: 'jpeg', quality: 92 });
  console.log(f);
}
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 12).join('\n'));
await browser.close(); server.close();
