import * as THREE from 'three';
import { U, layFloor } from './surfaces.js';
import { raise } from './house.js';
import { Face } from './plates/index.js';
import { Hand } from './hand.js';
import { EYE, ROOMS, SIDE } from './plan.js';
import { clamp, mix, smooth, track } from './curves.js';

const LAG = 4.5; // the walk follows the scroll at this rate, so a wheel click becomes a step
const CUT = 3.5; // jumps longer than this many screens are not walked: the light goes down and comes up in the other room

export async function start(canvas, { stacked, onStop, onPlate, onGiveUp }) {
  const root = document.documentElement;
  const context = canvas.getContext('webgl2');
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the materials do their own film curve
  renderer.info.autoReset = false;
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let ratio = Math.min(devicePixelRatio, 1.5);

  const [light, tint] = await Promise.all([
    ...['/light.webp', '/tint.webp'].map((url) => new THREE.TextureLoader().loadAsync(url)),
    ...['520 20px Besley', '450 20px "Libre Franklin"', '600 20px "Libre Franklin"'].map((f) => document.fonts.load(f, 'Aü0')),
  ]);
  for (const t of [light, tint]) Object.assign(t, { flipY: false, colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
  U.uLight.value = light; U.uTint.value = tint;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.05, 220);
  scene.background = new THREE.Color(0x000000);
  layFloor(renderer);
  const faces = [], house = raise((p) => { const f = new Face(p, sharp); faces.push(f); return f; });
  const counting = house.rooms.find((r) => r.plinth), hand = new Hand(counting, house.lamps.filter((l) => l.room === counting.k));
  house.root.add(hand.mesh);
  scene.add(house.root, house.floors);
  const glass = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  U.uGlass.value = glass.texture;

  const stops = [...document.querySelectorAll('.stop')].map((el) => ({ el, id: el.id, room: house.rooms.find((r) => r.id === el.id) ?? house.rooms.at(-1) }));
  // Where the visitor stands while the text of a stop is on screen, from its first moment to its last.
  const stands = ({ id, room }) => {
    if (id === 'top') return [1.2, 2];
    if (id === 'contact') return [room.d0 + 7.6, room.d0 + 8.4];
    const at = room.plates.map((p) => room.d0 + p.at - room.read);
    return { internship: [at[0], at[0] + 2.2], driftline: [at[0], at[0] + 0.5], 'finger-counter': [at[0], at[0] + 0.7], about: [at[0], at[0] + 0.5] }[id] ?? at;
  };
  for (const s of stops) s.stands = stands(s);
  // Where on the screen the end of the walk sits: 0 is the view of the hall, 1 the view inside the rooms.
  const asideAt = track(stops.reduce((list, s) => { if (s.id === 'top') list.push([s.stands[1], 0]); else if (s.id !== 'contact') list.push([Math.min(s.room.d0, s.stands[0] - 0.3), 1]); return list; }, [[0, 0]]));
  // The line walked on the floor plan. A step to the side pulls the layers of the game apart, and shows the plate behind the hand.
  const path = () => {
    const line = [[0, 0]], step = { driftline: tall ? 1.05 : 1.2, 'finger-counter': tall ? SIDE : 0.85, contact: 0.4 };
    for (const { id, room, stands: at } of stops) {
      if (id === 'top') continue;
      if (id !== 'contact') line.push([room.d0 - 1, 0.12]);
      // The photos are wide, so in that room the whole walk is a little further right.
      const x = id === 'plate-reader' ? 0.85 : SIDE;
      line.push([at[0], x], [at.at(-1) + 0.01, step[id] ?? x]);
      if (id === 'driftline') line.push([at[1] + 2.6, SIDE]);
    }
    return track(line);
  };
  const bar = document.querySelector('.bar');

  let W, H, tall, lens, view, walkAt, lineAt, head, still = false;
  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight; tall = stacked.matches;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    renderer.getDrawingBufferSize(U.uView.value);
    glass.setSize(Math.ceil(U.uView.value.x / 2), Math.ceil(U.uView.value.y / 2));
    U.uGlassSize.value.set(glass.width, glass.height);
    // `view` is where the end of the walk sits on the screen: in the hall, and once inside the rooms.
    // The lens is chosen in pixels per metre at one metre: tall enough to see floor and ceiling, wide enough for a whole plate.
    view = still ? { hall: [0.5, 0.47], room: [0.16, 0.45] } : tall ? { hall: [0.5, 0.46], room: [0.05, 0.43] } : { hall: [0.64, 0.45], room: [0.42, 0.44] };
    lens = still ? W : tall ? Math.min(W * 1.37, H * 1.95) : Math.min(H * 1.333, W * 0.833);
    U.uMenu.value = still ? 0 : 52 / H;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / lens)); camera.aspect = W / H;

    const max = root.scrollHeight - innerHeight, walk = [], hold = tall ? H : 0;
    head = bar.offsetHeight;
    // Text holds still under the menu, or under the picture. If it is too long for the screen it scrolls to its end first.
    for (const s of stops) {
      s.copy = s.el.querySelector('.copy'); s.text = s.el.querySelector('.text');
      const { paddingTop, paddingBottom } = getComputedStyle(s.copy);
      s.rest = Math.min(hold, innerHeight - Math.max(s.text.offsetHeight + parseFloat(paddingTop) + parseFloat(paddingBottom), tall ? 0 : s.copy.offsetHeight));
      s.copy.style.top = `${s.rest}px`;
    }
    for (const s of stops) {
      const box = s.el.getBoundingClientRect(), text = s.text.getBoundingClientRect();
      // The room is darker behind the text, and only there.
      const edge = tall || still ? -1 : text.right / W;
      // The long list crosses the lamps and the lit door, so there it is darkest.
      s.veil = [edge, edge + 0.16, s.id === 'others' ? 0.91 : 0.71];
      s.text.style.maskImage = ''; s.lead = text.top - s.copy.getBoundingClientRect().top; s.gone = -1;
      s.from = box.top + scrollY; s.top = Math.max(0, s.from - hold); s.end = Math.max(s.top + 1, Math.min(max, box.bottom + scrollY - s.rest - s.copy.offsetHeight));
      s.stands.forEach((d, i) => walk.push([mix(s.top, s.end, i / (s.stands.length - 1)), d]));
    }
    // Halfway between the text of one stop and the next, the next one takes over.
    stops.forEach((s, i) => { s.turn = i ? mix(stops[i - 1].end, s.top, 0.5) : -1; });
    walkAt = track(walk, 0.62); lineAt = path();
  }

  let y = scrollY, dark = 1, cut = false, age = scrollY > innerHeight ? 9 : 0, stop = null, on = -1;
  const mouse = { x: 0, y: 0, dx: 0, dy: 0 };
  let last = 0, dirty = true, live = false, shown = 0, slow = 0, seen = 0, spent = 0, calm = 0, over = false;

  // Puts everything where it belongs, and paints only if something on the screen changed.
  function draw(dt, snap, must = true) {
    const target = clamp(scrollY, stops[0].top, stops.at(-1).end);
    if (!snap && Math.abs(target - y) > innerHeight * CUT) cut = true;
    if (cut) { dark = Math.max(0, dark - dt / 0.22); if (!dark) { y = target; cut = false; } }
    else dark = Math.min(1, dark + dt / 0.55);
    if (snap || Math.abs(target - y) < 0.3) y = target; else if (!cut) y += (target - y) * (1 - Math.exp(-dt * LAG));
    mouse.x += (mouse.dx - mouse.x) * (1 - Math.exp(-dt * 3)); mouse.y += (mouse.dy - mouse.y) * (1 - Math.exp(-dt * 3));
    let awake = y !== target || cut || dark < 1 || Math.abs(mouse.dx - mouse.x) + Math.abs(mouse.dy - mouse.y) > 0.002;

    // When the page opens, the lamps come on one room after the other.
    age = snap ? 9 : age + dt;
    if (age < 4) awake = true;
    ROOMS.forEach((_, k) => { U.uPower.value[k] = smooth((age - 0.15 - k * 0.24) / 0.9) * smooth(dark); });

    const d = walkAt(y), a = asideAt(d);
    camera.position.set(lineAt(d) + mouse.x * 0.08, EYE - mouse.y * 0.05, -d);
    const vx = mix(view.hall[0], view.room[0], a), vy = mix(view.hall[1], view.room[1], a);
    // On a very wide screen everything stays near the middle.
    camera.setViewOffset(W, H, Math.min(W, H * 1.9) * (0.5 - vx), H * (0.5 - vy), W, H);

    // The hand is drawn in the first picture, which prepares everything, and then only from up to 60 m away.
    hand.mesh.visible = !stop || -hand.z - d < 60;
    // Between two changes a live plate only waits. `sum` tells whether one of them looks different now.
    let sum = 0;
    live = hand.step(dt, -hand.z - d > 0.3 && -hand.z - d < 14);
    if (live) hand.bend.forEach((b, i) => { sum += b * (i + 1); });
    for (const f of faces) if (f.step(dt, f.p.d - d)) { live = true; sum += f.u.uShift.value + f.u.uShown.value * 2 + f.u.uLive.value.version * 3 + (f.fade ?? 0) * 5; }
    // Text on its way out fades before it reaches the menu.
    if (!tall && !still) for (const s of stops) {
      const top = (scrollY < s.end ? Math.max(s.rest, s.from - scrollY) : s.rest + s.end - scrollY) + s.lead, gone = clamp(Math.round(head + 2 - top), 0, 3000);
      if (gone !== s.gone) { s.gone = gone; s.text.style.maskImage = gone ? `linear-gradient(transparent ${gone - 34}px, #000 ${gone}px)` : ''; }
    }
    let now = stops[0];
    for (const s of stops) if (y > s.turn) now = s;
    if (now !== stop) { stop = now; onStop?.(now.id, now.room.wall); }
    const { uVeil: { value: shade } } = U, rate = snap ? 1 : 1 - Math.exp(-dt * 4);
    if (Math.abs(now.veil[1] - shade.w) + Math.abs(now.veil[2] - U.uVeilDepth.value) > 0.002) awake = true;
    shade.z += (now.veil[0] - shade.z) * rate; shade.w += (now.veil[1] - shade.w) * rate; U.uVeilDepth.value += (now.veil[2] - U.uVeilDepth.value) * rate;
    if (now.id === 'others') { const i = now.stands.findLastIndex((x, k) => k === 0 || d > (x + now.stands[k - 1]) / 2); if (i !== on) { on = i; onPlate?.(i); } }

    if (!must && !awake && sum === shown) return false;
    shown = sum;
    renderer.info.reset();
    house.root.scale.y = -1; house.floors.visible = false; U.uMirror.value = 1;
    renderer.setRenderTarget(glass); renderer.render(scene, camera);
    house.root.scale.y = 1; house.floors.visible = true; U.uMirror.value = 0;
    renderer.setRenderTarget(null); renderer.render(scene, camera);
    return awake;
  }

  function frame(time) {
    if (over) return;
    requestAnimationFrame(frame);
    if (document.hidden) { last = 0; return; }
    const raw = last ? (time - last) / 1000 : 0.016;
    last = time;
    // Twenty seconds without a sign of the visitor, and the plates rest too.
    calm += clamp(raw, 0, 0.1);
    if (!dirty && (!live || calm > 20)) return;
    dirty = draw(clamp(raw, 0.001, 0.05), false, dirty);
    // If this machine cannot keep up, draw fewer pixels rather than fewer frames.
    if (raw < 0.4) { seen++; spent += raw; if (raw > 0.024) slow++; }
    if (seen === 90) {
      if (slow > 40 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.3); layout(); }
      else if (slow > 80 && spent / seen > 0.07) { over = true; onGiveUp?.(); renderer.dispose(); return; }
      seen = slow = spent = 0;
    }
  }

  const wake = () => { dirty = true; calm = 0; };
  let lw = innerWidth, lh = innerHeight;
  addEventListener('scroll', wake, { passive: true });
  // The address bar of a phone changes the height while scrolling. That is no reason to lay everything out again.
  addEventListener('resize', () => { if (over) return; if (innerWidth === lw && Math.abs(innerHeight - lh) < 130 && matchMedia('(pointer: coarse)').matches) return; lw = innerWidth; lh = innerHeight; layout(); wake(); });
  // The graphics card can take the picture away. It is usually back at once; if not, the page becomes a document.
  let gone;
  canvas.addEventListener('webglcontextlost', () => { clearTimeout(gone); gone = setTimeout(() => { if (!over) { over = true; onGiveUp?.(); } }, 4000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(gone); if (over) return; layFloor(renderer); wake(); });
  // A link that is reached with the keyboard must not lie under the menu or the picture.
  addEventListener('focusin', ({ target }) => {
    const s = !over && stops.find((q) => q.text.contains(target)); if (!s) return;
    const top = target.getBoundingClientRect().top, roof = (tall ? H : head) + 12;
    if (top < roof) scrollTo({ top: s.from + top - s.copy.getBoundingClientRect().top - roof, behavior: 'instant' });
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', (e) => { mouse.dx = (e.clientX / innerWidth) * 2 - 1; mouse.dy = (e.clientY / innerHeight) * 2 - 1; wake(); }, { passive: true });

  layout();
  document.fonts.ready.then(() => { layout(); wake(); });
  // Everything is drawn once before the first real frame, so nothing has to be compiled or uploaded on the way.
  const culled = [];
  scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
  draw(0.016, false);
  for (const o of culled) o.frustumCulled = true;
  age = scrollY > innerHeight ? 9 : 0; dark = 0;
  requestAnimationFrame(frame);

  // Pictures arrive one by one, nearest first.
  const pictures = (async () => {
    const d = walkAt(y);
    for (const f of [...faces].sort((p, q) => Math.abs(p.p.d - d) - Math.abs(q.p.d - d))) { await f.load(renderer).catch(console.error); wake(); if (over) return; }
  })();

  return {
    renderer, scene, camera, stops, faces, house, hand,
    stop() { over = true; renderer.dispose(); },
    // Still pictures and tests: put the page at one moment and let everything come to rest.
    async pose(id, at, alone = false) {
      await pictures; still = alone; layout();
      const i = stops.findIndex((s) => s.id === id), s = stops[i], next = stops[i + 1];
      scrollTo({ top: at <= 1 ? mix(s.top, s.end, at) : mix(s.end, next.top, at - 1), behavior: 'instant' });
      mouse.dx = mouse.dy = mouse.x = mouse.y = 0; cut = false; dark = 1;
      draw(0.016, true);
      for (let n = 0; n < 60; n++) for (const f of faces) f.step(0.02, -1);
      draw(0.016, true);
      dirty = false;
    },
  };
}
