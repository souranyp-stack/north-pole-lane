// Headless, MUTED check that nothing stands in the train's way: every triangle in the scene (instances
// included) that enters the space the train sweeps on its loop is listed by object.
//   node tools/train-clear.mjs
import puppeteer from 'puppeteer-core';
import { serve } from '../serve.mjs';
const port = 7500 + Math.floor(Math.random() * 200), server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 900000 });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 500 });
const r = await page.evaluate(() => {
  const { scene, extra } = window.__dbg, out = extra.trainCars, loop = extra.train;
  window.__view({ p: 0.2, settle: 5 }); scene.updateMatrixWorld(true);
  const V3 = scene.position.constructor, M4 = scene.matrixWorld.constructor, v = new V3(), a = new V3(), b = new V3(), c = new V3(), m = new M4();
  const inv = loop.matrixWorld.clone().invert(), mine = new Set(); for (const t of out) t.traverse((o) => mine.add(o));
  // what the train sweeps: its own radius range and height, measured in the loop's frame
  let r0 = 1e9, r1 = 0, h = 0, n = 0;
  for (const o of mine) if (o.isMesh && o.geometry.attributes.position) { const P = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); const I = o.geometry.index, N = I ? I.count : P.count; for (let i = 0; i < N; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m); const d = Math.hypot(v.x, v.z); r0 = Math.min(r0, d); r1 = Math.max(r1, d); h = Math.max(h, v.y); n++; } }
  const hits = {};
  scene.traverse((o) => {
    if (!o.isMesh || mine.has(o) || !o.geometry.attributes.position || o.material.transparent && o.material.blending === 2) return;
    let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; if (!vis) return;
    const g = o.geometry, P = g.attributes.position, I = g.index, N = I ? I.count : P.count, K = o.isInstancedMesh ? o.count : 1;
    if (!g.boundingSphere) g.computeBoundingSphere();
    for (let k = 0; k < K; k++) {
      m.copy(o.matrixWorld); if (o.isInstancedMesh) { const im = new M4(); o.getMatrixAt(k, im); m.multiply(im); } m.premultiply(inv);
      v.copy(g.boundingSphere.center).applyMatrix4(m); if (Math.hypot(v.x, v.z) - g.boundingSphere.radius * m.getMaxScaleOnAxis() > r1) continue;
      for (let i = 0; i < N; i += 3) {
        [a, b, c].forEach((p, j) => p.fromBufferAttribute(P, I ? I.getX(i + j) : i + j).applyMatrix4(m));
        if (Math.min(a.x, b.x, c.x) > r1 || Math.max(a.x, b.x, c.x) < -r1 || Math.min(a.z, b.z, c.z) > r1 || Math.max(a.z, b.z, c.z) < -r1 || Math.max(a.y, b.y, c.y) < 0.3 || Math.min(a.y, b.y, c.y) > h) continue;
        const L = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), S = Math.min(60, Math.ceil(L / 0.08) + 1);
        let hit = false; for (let s = 0; s <= S && !hit; s++) for (let t = 0; t <= S - s; t++) { const x = a.x + (b.x - a.x) * s / S + (c.x - a.x) * t / S, y = a.y + (b.y - a.y) * s / S + (c.y - a.y) * t / S, z = a.z + (b.z - a.z) * s / S + (c.z - a.z) * t / S, d = Math.hypot(x, z); if (d > r0 && d < r1 && y > 0.3 && y < h) { hit = [x, y, z].map((q) => +q.toFixed(2)); break; } }
        if (hit) { const key = `${o.name || o.parent?.name || o.type}:${g.type}:${o.material.name || ''}`; (hits[key] ??= { n: 0, at: hit }).n++; }
      }
    }
  });
  const cars = out.map((t) => { t.updateMatrixWorld(true); let lo = new V3(1e9, 1e9, 1e9), hi = new V3(-1e9, -1e9, -1e9); const ti = t.matrixWorld.clone().invert(); t.traverse((o) => { if (o.isMesh) { const P = o.geometry.attributes.position; m.multiplyMatrices(ti, o.matrixWorld); const I = o.geometry.index, N = I ? I.count : P.count; for (let i = 0; i < N; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m); lo.min(v); hi.max(v); } } }); return [lo.toArray(), hi.toArray()].map((q) => q.map((x) => +x.toFixed(2))); });
  return { sweep: { r0: +r0.toFixed(2), r1: +r1.toFixed(2), h: +h.toFixed(2) }, cars, hits };
});
console.log(JSON.stringify(r, null, 1));
await browser.close(); server.close();
