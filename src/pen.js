import * as THREE from 'three';

const RES = 440; // pixels per metre of plate
export const DISPLAY = 'Besley, Rockwell, Georgia, serif', TEXT = '"Libre Franklin", "Segoe UI", sans-serif';

// Lettering for a plate, in metres from its top left corner. White is paint and black is bare steel.
export class Pen {
  constructor(w, h, res = RES) {
    this.res = res;
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(w * res); this.canvas.height = Math.round(h * res);
    this.g = this.canvas.getContext('2d', { alpha: false, willReadFrequently: false });
    this.texture = new THREE.CanvasTexture(this.canvas);
    Object.assign(this.texture, { format: THREE.RedFormat, flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
    this.clear();
  }
  clear() { this.g.fillStyle = '#000'; this.g.fillRect(0, 0, this.canvas.width, this.canvas.height); return this; }
  tone(t) { const c = Math.round(255 * t); return `rgb(${c},${c},${c})`; }
  set(size, { weight = 450, font = TEXT, tone = 1 } = {}) { this.g.font = `${weight} ${size * this.res}px ${font}`; this.g.fillStyle = this.tone(tone); }
  wide(s) { return this.g.measureText(s).width / this.res; }
  // y is the line the letters stand on.
  text(s, x, y, size = 0.1, o = {}) {
    this.set(size, o);
    this.g.textAlign = o.align ?? 'left';
    this.g.fillText(s, x * this.res, y * this.res);
    this.g.textAlign = 'left';
    return this;
  }
  title(s, x = 0.16, y = 0.33, size = 0.19) { return this.text(s, x, y, size, { font: DISPLAY, weight: 520 }); }
  // Numbers in a column: every digit is as wide as a zero, and the last one ends at x.
  figures(s, x, y, size = 0.1, o = {}) {
    this.set(size, o);
    const zero = this.g.measureText('0').width, w = [...s].map((c) => (c >= '0' && c <= '9' ? zero : this.g.measureText(c).width));
    let at = x * this.res - (o.align === 'left' ? 0 : w.reduce((a, b) => a + b, 0));
    [...s].forEach((c, i) => { const own = this.g.measureText(c).width; this.g.fillText(c, at + (w[i] - own) / 2, y * this.res); at += w[i]; });
    return this;
  }
  block(x, y, w, h, tone = 1) { this.g.fillStyle = this.tone(tone); this.g.fillRect(x * this.res, y * this.res, w * this.res, h * this.res); return this; }
  rule(x0, x1, y, tone = 0.3) { return this.block(x0, y - 0.003, x1 - x0, 0.006, tone); }
  path(points, width = 0.012, tone = 1, closed = false) {
    const { g, res } = this;
    g.beginPath();
    points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * res, y * res));
    if (closed) g.closePath();
    g.lineWidth = width * res; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = this.tone(tone); g.stroke();
    return this;
  }
  dot(x, y, r, tone = 1) { const { g, res } = this; g.beginPath(); g.arc(x * res, y * res, r * res, 0, 7); g.fillStyle = this.tone(tone); g.fill(); return this; }
  done() { this.texture.needsUpdate = true; return this.texture; }
}
