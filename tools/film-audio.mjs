// Renders the film's soundtrack offline in headless, MUTED Chrome from renders/film/sound-log.json
// (written by tools/film.mjs) to renders/film/soundtrack.wav. Never plays anything; check it with
// ffmpeg (ebur128 loudness, spectrogram). DRAFT=1 uses the draft log.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from '../serve.mjs';
const port = 5900 + Math.floor(Math.random() * 90);
const server = await serve(port);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio'], protocolTimeout: 3600000 });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERR', String(e)));
await page.goto(`http://127.0.0.1:${port}/tools/film-audio.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.ready, { timeout: 60000 });
const log = process.env.DRAFT ? 'sound-log-draft.json' : 'sound-log.json';
const r = await page.evaluate((u) => window.renderFilm(u), `/renders/film/${log}`);
const out = `renders/film/soundtrack${process.env.DRAFT ? '-draft' : ''}.wav`;
fs.writeFileSync(out, Buffer.from(r.b64, 'base64'));
console.log(r.events.join('\n'));
console.log('peak', r.peak.toFixed(3), 'written', out);
await browser.close(); server.close();
