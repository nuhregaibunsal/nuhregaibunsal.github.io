import * as THREE from 'three';
import { steel } from './surfaces.js';
import { clamp, mix, smooth } from './curves.js';

// The 21 points MediaPipe finds on a hand, and the lines between them.
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const SIZE = 1.28; // from wrist to the tip of the middle finger, in metres
// Knuckle, lean in degrees and the length of the three bones, for a hand one unit tall. The palm faces the visitor.
const FINGERS = [
  { first: 5, at: [-0.135, 0.5], lean: -6, bones: [0.215, 0.125, 0.1] },
  { first: 9, at: [-0.02, 0.53], lean: -1, bones: [0.235, 0.14, 0.105] },
  { first: 13, at: [0.09, 0.505], lean: 5, bones: [0.215, 0.135, 0.105] },
  { first: 17, at: [0.185, 0.435], lean: 13, bones: [0.165, 0.095, 0.09] },
];
const OPEN = [5, 6, 5], BENT = [72, 98, 48]; // how far each joint bends, in degrees
const THUMB = { at: [-0.16, 0.115, 0.03], bones: [0.2, 0.17, 0.13], open: [[-0.72, 0.68, 0.14], [-0.6, 0.79, 0.1], [-0.52, 0.85, 0.05]], bent: [[-0.28, 0.78, 0.56], [0.5, 0.62, 0.6], [0.9, 0.32, 0.28]] };
const rad = Math.PI / 180;

// The rules from counter.ts. A finger is up when its tip is above its middle joint, the thumb when its tip is further out than the joint below it.
export const RULES = [['Index', 8, 6], ['Middle', 12, 10], ['Ring', 16, 14], ['Pinky', 20, 18], ['Thumb', 4, 3]];
export const seen = { up: [], count: -1, turn: 0 };

// One round: count from nothing to five, one finger at a time, then close the hand. [seconds, how many fingers are up at the end]
const ROUND = [[1.7, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2.9, 5], [1.9, 0]];
const MOVE = 1.05;

export class Hand {
  constructor(room, lamps) {
    const { x, w, h, at, t } = room.plinth;
    this.foot = new THREE.Vector3(x + w / 2 + 0.01, h + 0.14, -(room.d0 + at + t / 2));
    this.point = Array.from({ length: 22 }, () => new THREE.Vector3()); // the last one is where the post meets the stand
    this.step_ = 3; this.clock = MOVE; this.bend = [0, 0, 0, 1, 1]; this.from = [...this.bend];
    const g = { position: [], normal: [], aLink: [], aRing: [], aNode: [] }, index = [];
    const strip = (rows, cols, vertex) => {
      const first = g.aNode.length;
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) vertex(i / rows, j / cols);
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = first + i * (cols + 1) + j, b = a + cols + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    };
    const put = (n, link, ring, node) => { g.position.push(0, 0, 0); g.normal.push(...n); g.aLink.push(...link); g.aRing.push(...ring, 0); g.aNode.push(node); };
    for (const link of [...LINKS, [21, 0]]) strip(1, 26, (t, a) => put([Math.cos(a * 6.28319), 0, -Math.sin(a * 6.28319)], link, [link[0] === 21 ? 0.018 : 0.0125, t], 0));
    for (let k = 0; k < 21; k++) strip(12, 20, (t, a) => { const s = Math.sin(t * Math.PI), q = -a * 6.28319; put([s * Math.cos(q), -Math.cos(t * Math.PI), s * Math.sin(q)], [k, k], [k ? 0.031 : 0.038, 0], 1); });
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['aLink', 2], ['aRing', 3], ['aNode', 1]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(g[name], size));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, steel(room, lamps));
    this.mesh.frustumCulled = false;
    this.mesh.material.uniforms.uPoint.value = this.point;
    this.z = this.foot.z;
    this.place();
  }
  put(k, x, y, z) { this.point[k].set(this.foot.x + x * SIZE, this.foot.y + y * SIZE, this.foot.z + z * SIZE); }
  place() {
    this.put(0, 0, 0, 0);
    this.point[21].set(this.foot.x, this.foot.y - 0.14, this.foot.z);
    FINGERS.forEach(({ first, at, lean, bones }, i) => {
      let [x, y] = at, z = 0, turn = 0;
      this.put(first, x, y, z);
      bones.forEach((bone, j) => {
        // The far joints follow the knuckle by a moment, as they do on a real hand.
        const b = smooth(clamp(this.bend[i] * 1.16 - 0.08 * j));
        turn += mix(OPEN[j], BENT[j], b) * rad;
        x += Math.sin(lean * rad) * Math.cos(turn) * bone; y += Math.cos(lean * rad) * Math.cos(turn) * bone; z += Math.sin(turn) * bone;
        this.put(first + 1 + j, x, y, z);
      });
    });
    let [x, y, z] = THUMB.at;
    this.put(1, x, y, z);
    THUMB.bones.forEach((bone, j) => {
      const b = smooth(this.bend[4]), d = THUMB.open[j].map((v, q) => mix(v, THUMB.bent[j][q], b)), l = Math.hypot(...d);
      x += (d[0] / l) * bone; y += (d[1] / l) * bone; z += (d[2] / l) * bone;
      this.put(2 + j, x, y, z);
    });
    const p = this.point, up = RULES.map(([name, tip, joint]) => (name === 'Thumb' ? p[tip].x < p[joint].x : p[tip].y > p[joint].y));
    if (up.some((v, i) => v !== seen.up[i])) { seen.up = up; seen.count = up.filter(Boolean).length; seen.turn++; }
  }
  step(dt, near) {
    if (!near) return false;
    this.clock += dt;
    if (this.clock >= ROUND[this.step_][0]) { this.clock -= ROUND[this.step_][0]; this.step_ = (this.step_ + 1) % ROUND.length; this.from = [...this.bend]; }
    const goal = ROUND[this.step_][1];
    this.bend = this.from.map((b, i) => mix(b, i < goal ? 0 : 1, clamp((this.clock - (goal ? 0 : i * 0.07)) / (goal ? MOVE : 1.3))));
    this.place();
    return true;
  }
}
