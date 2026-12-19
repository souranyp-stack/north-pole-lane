// Loads the page headless and muted, printing console errors and the loading status every few
// seconds until it is ready: the quickest way to see where a build step throws or stalls.
import puppeteer from 'puppeteer-core';
import { serve } from '../serve.mjs';
const server = await serve(5944 + Math.floor(Math.random() * 40));
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', (e) => console.log('PAGEERR', e.stack || String(e))); page.on('console', (m) => console.log(m.type(), m.text().slice(0, 300)));
await page.goto(`http://127.0.0.1:${server.address().port}/?review`, { waitUntil: 'load' });
const t0 = Date.now();
while (Date.now() - t0 < 150000) { const st = await page.evaluate(() => [window.__ready !== undefined, document.getElementById('status')?.textContent]); if (st[0]) { console.log('READY', (Date.now() - t0) / 1000); break; } await new Promise((r) => setTimeout(r, 3000)); console.log('status:', st[1], ((Date.now() - t0) / 1000).toFixed(0)); }
await browser.close(); server.close();
