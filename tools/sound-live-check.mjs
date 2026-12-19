// Clicks the Sound button in headless, MUTED Chrome, walks a little and reports the audio state.
import puppeteer from 'puppeteer-core';
import { serve } from '../serve.mjs';
const server = await serve(5999);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errs.push(m.text()); });
await page.goto('http://127.0.0.1:5999/', { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), { timeout: 300000, polling: 300 });
await page.click('#sound');
for (let i = 1; i <= 8; i++) { await page.evaluate((i) => window.scrollTo(0, i * 220), i); await new Promise((r) => setTimeout(r, 400)); }
await page.mouse.click(640, 300);
await new Promise((r) => setTimeout(r, 1500));
console.log(JSON.stringify(await page.evaluate(() => ({ label: document.getElementById('sound').textContent, pressed: document.getElementById('sound').getAttribute('aria-pressed') }))));
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await browser.close(); server.close();
