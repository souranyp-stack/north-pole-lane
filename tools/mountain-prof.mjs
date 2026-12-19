// GPU time of the mountain ring alone (terrain and its forest) at 4K, headless and muted:
//   node tools/mountain-prof.mjs
import puppeteer from 'puppeteer-core';
import { serve } from '../serve.mjs';
const port = 5990; const server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'], protocolTimeout: 600000 });
const page = await browser.newPage(); await page.setViewport({ width: 3840, height: 2160 });
page.on('pageerror', (e) => console.log('ERR', String(e)));
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 250 });
console.log('load s', (Date.now() - t0) / 1000);
for (const p of [0.1, 0.5]) {
  const out = await page.evaluate(async (p) => {
    window.__view({ p, settle: 10 });
    const D = window.__dbg, r = D.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const q = (fn) => new Promise((res) => { const qq = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qq); fn(); gl.endQuery(ext.TIME_ELAPSED_EXT); (function poll() { if (gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) res(gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6); else setTimeout(poll, 5); })(); });
    const avg = async (fn, n = 7) => { const a = []; for (let i = 0; i < n; i++) a.push(await q(fn)); a.sort((x, y) => x - y); return +a[Math.floor(n / 2)].toFixed(2); };
    const m = D.extra.mountains, sc = new (D.scene.constructor)(); sc.fog = D.scene.fog;
    const par = m.parent; sc.add(m);
    const only = await avg(() => { r.setRenderTarget(D.rt); r.clear(); r.render(sc, D.camera); });
    r.info.autoReset = false; r.info.reset(); r.setRenderTarget(D.rt); r.clear(); r.render(sc, D.camera); const calls = r.info.render.calls, tris = r.info.render.triangles; r.info.autoReset = true;
    const terr = m.children.filter((c) => c.name.startsWith('mountains-')), trees = m.children.filter((c) => c.name.startsWith('mountain-forest'));
    trees.forEach((c) => c.visible = false); const terrOnly = await avg(() => { r.setRenderTarget(D.rt); r.clear(); r.render(sc, D.camera); }); trees.forEach((c) => c.visible = true);
    // the same geometry with a flat fragment shader: what the vertices cost
    const T = terr[0].material, flat = T.clone(); flat.fragmentShader = 'void main(){ gl_FragColor = vec4(0.5); }';
    terr.forEach((c) => c.material = flat); trees.forEach((c) => c.visible = false);
    const flatOnly = await avg(() => { r.setRenderTarget(D.rt); r.clear(); r.render(sc, D.camera); });
    terr.forEach((c) => c.material = T); trees.forEach((c) => c.visible = true);
    const empty = await avg(() => { r.setRenderTarget(D.rt); r.clear(); });
    par.add(m);
    return { p, only, terrOnly, flatTerrain: flatOnly, clearOnly: empty, calls, tris, trees: m.userData.trees };
  }, p);
  console.log(JSON.stringify(out));
}
await browser.close(); server.close();
