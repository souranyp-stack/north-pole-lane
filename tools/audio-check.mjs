// Renders the synthesized mix offline in headless, MUTED Chrome and writes renders/audio/mix.wav.
// Never plays anything. Analyse the WAV with ffmpeg (loudness, peaks, spectrogram).
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { serve } from '../serve.mjs';
const server = await serve(5998);  // SHOWS='[["choir",2]]' SEC=30 to render chosen cues
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text()); });
page.on('pageerror', (e) => console.log('PAGEERR', String(e)));
await page.goto('http://127.0.0.1:5998/tools/audio-test.html', { waitUntil: 'load' });
await page.waitForFunction(() => window.ready, { timeout: 60000 });
const r = await page.evaluate((o) => window.renderMix(o.sec, o.shows), { sec: +(process.env.SEC || 48), shows: process.env.SHOWS ? JSON.parse(process.env.SHOWS) : null });
fs.mkdirSync('renders/audio', { recursive: true });
fs.writeFileSync('renders/audio/mix.wav', Buffer.from(r.b64, 'base64'));
console.log('peak', r.peak.toFixed(3), 'written renders/audio/mix.wav');
await browser.close(); server.close();
