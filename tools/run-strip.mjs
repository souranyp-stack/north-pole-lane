// Renders a strip of frames of the running elf from the side (headless, muted), to check the gait.
// node tools/run-strip.mjs [out.jpg]
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { serve } from '../serve.mjs';
const out = process.argv[2] || 'renders/review/run-strip.jpg';
const server = await serve(0);
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], protocolTimeout: 600000 });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 640 });
await page.goto(`http://127.0.0.1:${port}/?review`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready !== undefined, { timeout: 600000, polling: 500 });
await page.evaluate(() => { window.__view({ p: 0.36, settle: 10 }); window.__runner(2); });
const dir = fs.mkdtempSync('/tmp/runstrip-'); const files = [];
for (let i = 0; i < 12; i++) {
  await page.evaluate(() => { window.__dbg.frame(1 / 30); window.__cam({ obj: 'elf', off: [2.4, 0.55, 0.0], lookOff: [0, 0.5, 0], fov: 30, settle: 0 }); });
  const f = `${dir}/f${String(i).padStart(2, '0')}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); files.push(f);
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', `${dir}/f%02d.jpg`, '-vf', 'scale=320:320,tile=6x2', out]);
console.log('wrote', out);
await browser.close(); server.close();
