// Bakes the light of the building into public/light.webp and public/tint.webp. Needed after a change in src/plan.js or to the lamps in src/surfaces.js.
// Needs Chrome and a running dev server. Usage: npm run dev, then in a second terminal: npm run bake [-- samples]
import { writeFileSync } from 'node:fs';
import { launch, PAGE } from './chrome.mjs';

const samples = Number(process.argv[2] ?? 2400);
if (!(samples > 0)) throw new Error('samples has to be a number above 0');

// Direct3D 11, the default on Windows, cannot compile the tracer.
const chrome = await launch('--use-angle=vulkan');
try {
  await chrome.open(new URL('scripts/bake.html', PAGE).href, 'window.bake');
  const r = await chrome.run(`(async () => {
    const r = await bake(${samples});
    const webp = async (png, quality) => {
      const picture = new Image(); picture.src = 'data:image/png;base64,' + png; await picture.decode();
      const c = Object.assign(document.createElement('canvas'), { width: r.width, height: r.height });
      c.getContext('2d').drawImage(picture, 0, 0);
      const url = c.toDataURL('image/webp', quality);
      if (!url.startsWith('data:image/webp')) throw new Error('this Chrome cannot write webp');
      return url.split(',')[1];
    };
    return { ...r, light: await webp(r.light, 0.94), tint: await webp(r.tint, 0.88) };
  })()`);
  for (const name of ['light', 'tint']) {
    const b = Buffer.from(r[name], 'base64');
    writeFileSync(`public/${name}.webp`, b);
    console.log(`public/${name}.webp`, `${r.width}x${r.height}`, `${(b.length / 1024).toFixed(0)} KB`);
  }
  console.log(`${samples} samples in ${r.seconds.toFixed(0)} s, ${r.clipped} texels too bright for the picture`);
} finally {
  await chrome.close();
}
