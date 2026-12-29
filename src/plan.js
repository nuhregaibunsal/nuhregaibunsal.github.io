// The building, in metres. The walk goes along -z; d is the distance walked, so z = -d.
// The page and scripts/bake.mjs both read this file. Change a wall here and the light has to be baked again.
export const H = 4.8, WELL = 0.45, LEFT = -2.9, RIGHT = 6.4, WALL = 0.6;
export const DOOR = { half: 1.15, h: 3.05, trim: 0.09, proud: 0.03 };
export const EYE = 1.6;

const PLATE = { x: 1.35, w: 3.2, h: 2.9, t: 0.12 };
export const SIDE = 0.6; // how far right of the middle a visitor stands to read
const row = (n, first, gap, make = () => ({})) => Array.from({ length: n }, (_, i) => ({ ...PLATE, at: first + i * gap, ...make(i) }));

// A visitor stops `read` metres in front of a plate.
const READ = 5.7;
// The cards of the internship stand like cards in a drawer. From the reading spot the same strip of each one shows above the one before it.
const card = (i) => ({ w: i < 10 ? 2.4 : 3.2, h: EYE + (-0.045 + 0.0225 * i) * (5.2 + 0.5 * i), t: i < 10 ? 0.05 : 0.09 });
// The layers of the game line up into one picture from the reading spot, so the ones further back are bigger.
// `open` is the opening in the steel that holds the glass: x, y, width and height from the top left corner.
const layer = (i) => { const k = (READ + 0.7 * i) / READ; return { x: SIDE + (PLATE.x - SIDE) * k, w: PLATE.w * k, h: EYE + (PLATE.h - EYE) * k, t: 0.06, open: [0.16, 0.5, 2.88, 1.62].map((v) => v * k) }; };
// The stand under the steel hand.
export const PLINTH = { x: 1.62, w: 0.5, h: 0.86, at: 6.35, t: 0.5 };

// `slots` says where light falls from the ceiling: [x0, x1, from, to, strength], distances measured inside the room.
export const ROOMS = [
  { id: 'top', wall: '#4a4b4b', length: 8.4, left: -7.5, plates: [], slots: [[-5.5, 5.5, 2.6, 2.8, 0.5]] },
  { id: 'internship', wall: '#4d453b', length: 16.4, plates: row(12, 5.6, 0.5, card), read: 5.2, slots: [[1.35, 3.75, 4.1, 4.4, 1.1], [1.6, 4.4, 7.2, 7.4, 0.8], [1.6, 4.55, 9.6, 9.8, 0.8]] },
  { id: 'cryptopal', wall: '#35403a', length: 28.4, plates: row(4, 6.6, 5.9), read: READ },
  { id: 'plate-reader', wall: '#44484c', length: 27, plates: row(5, 5.2, 4.6, () => ({ w: 2.7, h: 2.7 })), read: 4.5 },
  { id: 'voltwise', wall: '#4f3634', length: 28.4, plates: row(4, 6.6, 5.9), read: READ },
  { id: 'driftline', wall: '#343d49', length: 14.5, plates: row(4, 6.6, 0.7, layer), read: READ, slots: [[1.35, 4.55, 5.1, 5.4, 1]] },
  { id: 'finger-counter', wall: '#494238', length: 14.5, plates: row(1, 8.8, 0, () => ({ x: 1.72 })), read: 6.6, plinth: PLINTH, slots: [[1.6, 4.3, 5.6, 5.9, 1.2], [1.35, 4.55, 7.4, 7.6, 0.7]] },
  { id: 'others', wall: '#3b3f3a', length: 25.9, plates: row(6, 4.6, 3.5, () => ({ w: 1.55, h: 2.15, t: 0.07 })), read: 3.3 },
  { id: 'about', wall: '#625d53', length: 16.5, plates: [{ x: 1.7, w: 2.05, h: 2.9, t: 0.03, at: 6.6, paper: true }], read: READ, slots: [[1.35, 4.2, 5.1, 5.4, 0.5], [-1.4, 4.8, 12, 12.4, 0.9]] },
];

// Fills in where every room starts and ends, and hands out all solid boxes with the faces somebody can see.
export function survey() {
  const boxes = [], lamps = [], plates = [];
  let d = 0;
  const box = (room, kind, x0, x1, y0, y1, d0, d1, faces, more) => boxes.push({ room, kind, wall: ROOMS[room].wall, min: [x0, y0, -d1], max: [x1, y1, -d0], faces: faces ? faces.split(' ') : [], ...more });
  const rooms = ROOMS.map((r, k) => {
    const d0 = d, d1 = d + r.length;
    d = d1 + WALL;
    return { left: LEFT, right: RIGHT, ...r, k, d0, d1 };
  });
  for (const { k, d0, d1, left, right, plates: list, slots, id, plinth } of rooms) {
    const a = k ? d0 - WALL / 2 : d0, b = k < rooms.length - 1 ? d1 + WALL / 2 : d1;
    const slot = (x0, x1, from, to, power) => lamps.push({ room: k, x0, x1, z0: -(d0 + to), z1: -(d0 + from), power });
    // One slot in front of each plate, one along the left wall and one along the wall at the end.
    (slots ?? list.map((p) => [p.x, p.x + p.w, p.at - 1.5, p.at - 1.2, 1])).forEach((s) => slot(...s));
    slot(left + 0.8, left + 0.96, 0.6, d1 - d0 - 0.8, 0.42);
    slot(left + 0.96, right - 0.8, d1 - d0 - 0.96, d1 - d0 - 0.8, 0.42);
    box(k, 'floor', left, right, -0.4, 0, a, b, 'py');
    box(k, 'ceiling', left, right, H, H + 0.4, d0, d1, 'ny');
    box(k, 'wall', left - 0.4, left, 0, H, d0, d1, 'px');
    box(k, 'wall', right, right + 0.4, 0, H, d0, d1, 'nx');
    // A wall between two rooms has two halves, each in the colour of its own room.
    for (const [at, to, face, side] of [[d1, b, 'pz', 1], [a, d0, 'nz', 0]]) {
      if (side ? k === rooms.length - 1 : k === 0) { box(k, 'wall', left, right, 0, H, side ? d1 : d0 - 0.4, side ? d1 + 0.4 : d0, face); continue; }
      const { half, h, trim, proud } = DOOR, f0 = side ? at - proud : to, f1 = side ? at : to + proud;
      // Its three pieces share one sheet in the light map, so they meet without a seam.
      const sheet = { face, min: [left, 0], max: [right, H] };
      box(k, 'wall', left, -half, 0, H, at, to, `${face} px`, { sheet });
      box(k, 'wall', half, right, 0, H, at, to, `${face} nx`, { sheet });
      box(k, 'wall', -half, half, h, H, at, to, `${face} ny`, { sheet });
      box(k, 'trim', -half - trim, -half, 0, h + trim, f0, f1, `${face} px nx`);
      box(k, 'trim', half, half + trim, 0, h + trim, f0, f1, `${face} px nx`);
      box(k, 'trim', -half, half, h, h + trim, f0, f1, `${face} py ny`);
    }
    list.forEach((p, i) => {
      const q = { ...p, room: k, i, id, d: d0 + p.at }, plate = plates.push(q) - 1, sheet = { face: 'pz', min: [q.x, 0], max: [q.x + q.w, q.h] };
      const solid = (x0, x1, y0, y1, faces) => box(k, q.paper ? 'paper' : 'plate', q.x + x0, q.x + x1, y0, y1, q.d, q.d + q.t, faces, { plate, sheet });
      if (!q.open) { solid(0, q.w, 0, q.h, 'pz nz px nx py'); return; }
      const [x, y, w, h] = q.open, top = q.h - y;
      solid(0, x, 0, q.h, 'pz nz px nx py'); solid(x + w, q.w, 0, q.h, 'pz nz px nx py');
      solid(x, x + w, top, q.h, 'pz nz py ny'); solid(x, x + w, 0, top - h, 'pz nz py');
    });
    if (plinth) {
      const { x, w, h, at, t } = plinth, mid = x + w / 2, z = d0 + at + t / 2;
      box(k, 'plinth', x, x + w, 0, h, d0 + at, d0 + at + t, 'pz nz px nx py');
      // The hand moves, so only the soft shadow of its palm is part of the baked light. Nobody sees this box.
      box(k, 'plinth', mid - 0.2, mid + 0.17, h + 0.42, h + 0.72, z - 0.03, z + 0.03, '');
    }
  }
  return { boxes, lamps, plates, rooms, length: d - WALL };
}

const FACE = { px: [0, 1, 2, 1], nx: [0, -1, 2, 1], py: [1, 1, 0, 2], ny: [1, -1, 0, 2], pz: [2, 1, 0, 1], nz: [2, -1, 0, 1] };
const DENSITY = { floor: 14, wall: 10, ceiling: 4, plate: 12, paper: 12, plinth: 14, trim: 9 };

// Gives every visible face a place in one picture, the light map. Pieces of the same wall share a sheet.
export function unfold(boxes, width = 2048) {
  const faces = [], sheets = [], shared = new Map(), PAD = 2;
  for (const b of boxes) for (const f of b.faces) {
    const [axis, sign, u, v] = FACE[f], size = [b.max[u] - b.min[u], b.max[v] - b.min[v]], n = [0, 0, 0], o = [0, 0, 0];
    n[axis] = sign; o[axis] = sign > 0 ? b.max[axis] : b.min[axis]; o[u] = b.min[u]; o[v] = b.min[v];
    const whole = b.sheet?.face === f && b.sheet;
    let sheet = whole && shared.get(whole);
    if (!sheet) {
      sheet = { box: b, n, o: [...o], u, v, size };
      if (whole) { shared.set(whole, sheet); sheet.size = [whole.max[0] - whole.min[0], whole.max[1] - whole.min[1]]; sheet.o[u] = whole.min[0]; sheet.o[v] = whole.min[1]; }
      sheet.px = sheet.size.map((s) => Math.max(2, Math.ceil(s * DENSITY[b.kind]) + 1));
      sheets.push(sheet);
    }
    faces.push({ box: b, f, n, o, u, v, size, sheet });
  }
  let x = 0, y = 0, high = 0;
  for (const s of [...sheets].sort((p, q) => q.px[1] - p.px[1] || q.px[0] - p.px[0])) {
    if (x + s.px[0] + PAD * 2 > width) { x = 0; y += high; high = 0; }
    s.at = [x + PAD, y + PAD];
    x += s.px[0] + PAD * 2;
    high = Math.max(high, s.px[1] + PAD * 2);
  }
  return { faces, sheets, width, height: Math.ceil((y + high) / 128) * 128, pad: PAD };
}
