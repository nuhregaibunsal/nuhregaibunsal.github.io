const root = document.documentElement, jump = document.querySelector('.jump');

// The menu closes the way people expect a menu to close.
const close = (e) => { if (jump.open && !(e.type === 'click' && jump.contains(e.target) && !e.target.closest('li a'))) { jump.open = false; if (e.type === 'keydown') jump.firstElementChild.focus(); } };
addEventListener('click', close);
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(e); });

// Without WebGL, with reduced motion, or if anything goes wrong, the page stays a document with pictures.
const flat = () => {
  if (!root.classList.contains('is-3d')) return;
  root.classList.remove('is-3d');
  for (const text of document.querySelectorAll('.text')) text.style.maskImage = '';
  // The document is much shorter than the walk, so stay with the project that was on the screen.
  const at = root.dataset.at === 'top' ? location.hash.slice(1) : root.dataset.at;
  if (at) document.getElementById(at)?.scrollIntoView();
};
const canvas = document.getElementById('stage');
// A machine that would have to draw this without a graphics card gets the pictures too.
const able = root.classList.contains('is-3d') && canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
if (!able) flat();
else {
  const list = [...document.querySelectorAll('.more li')], theme = document.querySelector('meta[name=theme-color]');
  // The same condition is in style.css: picture above, text below.
  const stacked = matchMedia('(max-width: 859px) and (min-height: 561px), (max-aspect-ratio: 21/20)');
  import('./gallery.js').then(({ start }) => start(canvas, {
    stacked,
    onStop: (id) => { root.dataset.at = id; theme.content = getComputedStyle(document.getElementById(id)).getPropertyValue('--wall').trim(); },
    onPlate: (i) => list.forEach((li, k) => li.classList.toggle('on', k === i)),
    onGiveUp: flat,
  })).then((gallery) => {
    root.classList.add('ready');
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', ({ matches }) => { if (matches) { gallery.stop(); flat(); } });
    // On paper it is a plain document.
    let walk = false;
    addEventListener('beforeprint', () => { walk = root.classList.contains('is-3d'); flat(); });
    addEventListener('afterprint', () => { if (walk) { root.classList.add('is-3d'); dispatchEvent(new Event('resize')); } });
    if (import.meta.env.DEV) window.stage = gallery;
  }).catch((err) => { console.error(err); flat(); });
}
