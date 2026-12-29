import * as THREE from 'three';
import { pane, plate } from '../surfaces.js';
import { ROOMS } from '../plan.js';
import { clamp, smooth } from '../curves.js';
import { Pen } from '../pen.js';
import internship from './internship.js';
import cryptopal from './cryptopal.js';
import reader from './reader.js';
import voltwise from './voltwise.js';
import driftline from './driftline.js';
import fingers from './fingers.js';
import others from './others.js';
import about from './about.js';

const FACES = { internship, cryptopal, 'plate-reader': reader, voltwise, driftline, 'finger-counter': fingers, others, about };
const loader = new THREE.TextureLoader();

// What a plate shows: engraved lettering (ink), a lit picture, and a part that changes while you look (live).
export class Face {
  constructor(p, sharp) {
    const def = this.def = FACES[p.id]?.[p.i] ?? {};
    this.p = p; this.wait = def.live?.every ?? 0; this.slid = 1; this.shade = 1;
    this.material = plate(p);
    const u = this.u = this.material.uniforms;
    if (def.title || def.ink) {
      const pen = new Pen(p.w, p.h);
      if (def.title) p.w > 2 ? pen.title(def.title) : pen.title(def.title, 0.12, 0.26, 0.128);
      def.ink?.(pen, p, ROOMS[p.room].read);
      u.uInk.value = pen.done(); u.uInk.value.anisotropy = sharp;
    }
    if (def.live) {
      // A list that slides has one more line below its lower edge, for the line on its way out.
      const [x, y, w, h] = def.live.at, tall = this.tall = h + (def.live.slide ?? 0);
      this.pen = new Pen(w, tall);
      u.uLiveAt.value.set(x, y, w, tall); u.uEnd.value = h / tall; u.uLive.value = this.pen.texture;
      def.live.draw(this.pen); this.pen.done();
    }
    if (def.window ?? p.open) u.uWindow.value.set(...(def.window ?? p.open));
    if (p.open) this.pane = pane(p.i === 3);
    this.sharp = sharp;
  }
  // The picture comes after everything needed for the first look.
  async load(renderer) {
    const url = this.def.picture ?? this.def.glass;
    if (!url || this.asked) return;
    this.asked = true;
    const t = await loader.loadAsync(url);
    Object.assign(t, { flipY: false, colorSpace: this.pane ? THREE.NoColorSpace : THREE.SRGBColorSpace, anisotropy: this.sharp });
    renderer.initTexture(t);
    this.shows = (this.pane ?? this.material).uniforms;
    this.shows.uPicture.value = t; this.fade = 0;
  }
  // Returns true as long as something moves. `ahead` is how many metres in front of the visitor the plate stands.
  step(dt, ahead) {
    let busy = false;
    const { live } = this.def, { u } = this;
    if (this.fade < 1) { this.fade = clamp(this.fade + dt / 0.6); this.shows.uSeen.value = smooth(this.fade); busy = true; }
    if (!live || ahead < 0.3 || ahead > (live.flow ? 6 : 13)) return busy;
    if (live.flow) {
      // Drawn anew thirty times a second.
      if ((this.wait += dt) > 0.032) { live.draw(this.pen.clear(), Math.min(this.wait, 0.1)); this.pen.done(); this.wait = 0; }
      return true;
    }
    if (this.slid < 1) { this.slid = clamp(this.slid + dt / 0.7); u.uShift.value = (live.slide / this.tall) * (1 - smooth(this.slid)); }
    if (live.due ? !live.due() : (this.wait -= dt) > 0) { if (this.shade < 1) { this.shade = clamp(this.shade + dt / 0.35); u.uShown.value = smooth(this.shade); } return true; }
    // Some plates dim for a moment before they change.
    if (live.fade && this.shade > 0) { this.shade = clamp(this.shade - dt / 0.3); u.uShown.value = smooth(this.shade); return true; }
    this.wait = live.every; live.step?.();
    live.draw(this.pen.clear()); this.pen.done();
    if (live.slide) { this.slid = 0; u.uShift.value = live.slide / this.tall; }
    return true;
  }
}
