import * as THREE from 'three';
import { ALBEDO, floor, lamp, wall } from './surfaces.js';
import { H, survey, unfold } from './plan.js';

// Turns the plan into meshes: per room one for the walls and one for the floor, and one for every plate.
export function raise(faceOf) {
  const plan = survey(), map = unfold(plan.boxes), root = new THREE.Group(), floors = new THREE.Group(), tint = new THREE.Color(), bins = new Map();
  for (const { box, f, o, n, u, v, size, sheet } of map.faces) {
    const own = plan.plates[box.plate], key = own ? `plate ${box.plate}` : `${box.kind === 'floor' ? 'floor' : 'wall'} ${box.room}`;
    if (!bins.has(key)) bins.set(key, { position: [], normal: [], aLight: [], aTint: [], aRoom: [], aFace: [], index: [] });
    const g = bins.get(key), first = g.aRoom.length;
    tint.set(ALBEDO[box.kind] ?? box.wall);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = [...o];
      p[u] += size[0] * i; p[v] += size[1] * j;
      g.position.push(...p); g.normal.push(...n); g.aTint.push(tint.r, tint.g, tint.b); g.aRoom.push(box.room); own && f === 'pz' ? g.aFace.push(p[0] - own.x, p[1]) : g.aFace.push(size[0] * i, size[1] * j);
      const [s, t] = [u, v].map((axis, q) => sheet.at[q] + 0.5 + ((p[axis] - sheet.o[axis]) / sheet.size[q]) * (sheet.px[q] - 1));
      g.aLight.push(s / map.width, t / map.height);
    }
    g.index.push(...('px py nz'.includes(f) ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((k) => first + k));
  }
  const mesh = (parent, material, data, index) => {
    const geometry = new THREE.BufferGeometry();
    for (const name in data) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], data[name].length / data.aRoom.length));
    geometry.setIndex(index);
    return parent.add(new THREE.Mesh(geometry, material)).children.at(-1);
  };
  for (const [key, { index, ...data }] of bins) {
    const [kind, k] = key.split(' ');
    if (kind !== 'plate') { mesh(kind === 'floor' ? floors : root, kind === 'floor' ? floor : wall, data, index); continue; }
    const p = plan.plates[k], face = faceOf(p);
    mesh(root, face.material, data, index);
    if (!p.open) continue;
    // The glass sits in the middle of the steel. Further back is drawn first.
    const [x, y, w, h] = p.open, z = -p.d - p.t / 2, corners = [[0, 1], [1, 1], [1, 0], [0, 0]];
    mesh(root, face.pane, {
      position: corners.flatMap(([i, j]) => [p.x + x + w * i, p.h - y - h * j, z]), aFace: corners.flat(), aRoom: corners.map(() => p.room),
      normal: corners.flatMap(() => [0, 0, 1]), aLight: corners.flat(), aTint: corners.flatMap(() => [0, 0, 0]),
    }, [0, 1, 2, 0, 2, 3]).renderOrder = 10 - p.i;
  }
  const y = H - 0.015, slots = { position: [], aLight: [], aTint: [], aRoom: [], normal: [], aBox: [] }, index = [];
  for (const { room, x0, x1, z0, z1 } of plan.lamps) {
    const first = slots.aRoom.length;
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { slots.position.push(x, y, z); slots.aLight.push(0, 0); slots.aTint.push(0, 0, 0); slots.normal.push(0, -1, 0); slots.aRoom.push(room); slots.aBox.push(x0, x1, z0, z1); }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => first + k));
  }
  mesh(root, lamp, slots, index);
  return { ...plan, root, floors };
}
