// Photographs the rooms for visitors who don't get them in 3D: public/stills/*.webp. Also public/og.jpg, the picture for shared links.
// Needs Chrome and a running dev server. Usage: npm run dev, then in a second terminal: npm run stills
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, PAGE } from './chrome.mjs';

// Section, and how far into it. Above 1 is the way to the next section: the six plates are taken from there, where the whole row fits.
const SHOTS = [['top', 0], ['internship', 0], ['cryptopal', 0], ['plate-reader', 0.5], ['voltwise', 0], ['driftline', 1], ['finger-counter', 0], ['finger-counter', 1.87, 'others'], ['about', 0.45]];

const chrome = await launch('--use-angle=d3d11');
const css = (text) => chrome.run(`document.getElementById('stills').textContent = ${JSON.stringify(text)}; 1`);
// The lamps can still be coming up right after a pose.
const pose = (id, at, alone) => chrome.run(`stage.pose('${id}', ${at}, ${alone}).then(() => new Promise((done) => setTimeout(done, 450)))`);
const save = async (file, options) => { const b = await chrome.shoot(options); writeFileSync(file, b); console.log(file, `${(b.length / 1024).toFixed(0)} KB`); };

try {
  mkdirSync('public/stills', { recursive: true });
  await chrome.size(1200, 900);
  await chrome.open(PAGE, 'window.stage?.pose');
  await chrome.run("document.head.append(Object.assign(document.createElement('style'), { id: 'stills' })); document.fonts.ready.then(() => 1)");
  await css('.bar *, .text { visibility: hidden !important; }');
  for (const [id, at, name = id] of SHOTS) {
    await pose(id, at, true);
    await save(`public/stills/${name}.webp`, { format: 'webp', quality: 86 });
  }
  await chrome.size(1200, 630);
  await css('.bar * { visibility: hidden !important; }');
  await pose('top', 0, false);
  await save('public/og.jpg', { format: 'jpeg', quality: 88 });
} finally {
  await chrome.close();
}
