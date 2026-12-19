// Counts visible draw-producing objects near the camera, grouped by material kind, to find draw-call hogs.
import puppeteer from 'puppeteer-core';
import { serve } from '../serve.mjs';
const server = await serve(5992);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
await page.goto(`http://127.0.0.1:5992/?review&p=${process.argv[2] || 0.1}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 300 });
console.log(await page.evaluate(() => {
  const D = window.__dbg; D.frame(1 / 30);
  const cam = D.camera; const fr = new (cam.projectionMatrix.constructor === Object ? Object : window.THREE_Frustum || Object)();
  const counts = {}; let total = 0;
  const pos = cam.position; const v = pos.clone();
  D.scene.traverseVisible((o) => {
    if (!(o.isMesh || o.isSprite || o.isPoints)) return;
    o.getWorldPosition(v); if (v.distanceTo(pos) > 70) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const k = (o.isSprite ? 'Sprite' : o.isInstancedMesh ? 'Instanced:' + m.type : m.type) + (m.transparent ? '/transp' : '') + (m.isShaderMaterial ? '/shader' : '');
    counts[k] = (counts[k] || 0) + 1; total++;
  });
  return JSON.stringify({ total, counts: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 14) });
}));
await browser.close(); server.close();
