import * as THREE from 'three';
import { WELL } from './plan.js';

// What things are made of. The light bake uses the same numbers as the page.
export const ALBEDO = { floor: '#2d231c', plate: '#33353a', trim: '#2b2521', plinth: '#5a544b', paper: '#bdb6a8' };
export const LAMP = [150, 135, 112];
export const LIGHT_MAX = 6;

const v = (value) => ({ value });
const blank = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat);
blank.needsUpdate = true;
export const U = {
  uLight: v(null), uTint: v(null), uPower: v(new Array(10).fill(1)), uMirror: v(0), uExposure: v(1.7), uView: v(new THREE.Vector2(1, 1)),
  uGlass: v(null), uGlassSize: v(new THREE.Vector2(1, 1)), uOak: v(null),
  uVeil: v(new THREE.Vector4(1, 0, 0, 0.45)), uVeilDepth: v(0.6), uMenu: v(0),
};

const COMMON = /* glsl */ `
uniform sampler2D uLight, uTint; uniform float uPower[10], uMirror, uExposure, uVeilDepth, uMenu; uniform vec2 uView; uniform vec4 uVeil;
in vec2 vLight; in vec3 vAt; flat in float vRoom;
out vec4 colour;
float power() { return uPower[int(vRoom + 0.5)]; }
vec3 lit() { float e = texture(uLight, vLight).r; return e * e * ${LIGHT_MAX.toFixed(1)} * power() * texture(uTint, vLight).rgb * 2.0; }
vec3 eye() { return uMirror > 0.5 ? cameraPosition * vec3(1, -1, 1) : cameraPosition; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
vec3 bend(vec3 c) { return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0); }
// Half of the curve works on brightness alone, otherwise dark paint turns into bright paint.
vec3 film(vec3 c) { c *= uExposure; float l = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5); return mix(bend(c), min(c * bend(vec3(l)).x / l, 1.0), 0.55); }
// The side the text is on lies a little in the dark.
float veil() { return mix(1.0 - uVeilDepth, 1.0, smoothstep(uVeil.z, uVeil.w, dot(gl_FragCoord.xy / uView, uVeil.xy))); }
// In the reflection pass colours stay linear, and alpha says how high above the floor this is.
// raw keeps the colours of a screen exactly as they were photographed.
void show(vec3 c, float raw) {
  if (uMirror > 0.5) { colour = vec4(c, clamp(abs(vAt.y) / 5.0, 0.0, 1.0)); return; }
  c = mix(film(c), c, raw) * veil();
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  colour = vec4(c + (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.3) - 1.0) / 255.0, 1.0);
}
void show(vec3 c) { show(c, 0.0); }`;

const vertex = (more = '', does = '') => /* glsl */ `
in vec2 aLight; in vec3 aTint; in float aRoom; ${more}
out vec2 vLight; out vec3 vAt, vNormal, vTint; flat out float vRoom;
void main() {
  vLight = aLight; vTint = aTint; vRoom = aRoom; vAt = position; vNormal = normal; ${does}
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const make = (fragmentShader, uniforms = {}, vertexShader = vertex()) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader, fragmentShader: COMMON + fragmentShader });

// Painted plaster. Up close it has a roller's texture, from the side it takes a little shine from the light on it.
export const wall = make(/* glsl */ `
in vec3 vNormal, vTint;
void main() {
  vec3 n = abs(vNormal), to = eye() - vAt; vec2 p = n.x > 0.5 ? vAt.zy : n.z > 0.5 ? vAt.xy : vAt.xz;
  float far = length(to), mottle = noise(p * 5.0) * 0.5 + noise(p * 19.0) * 0.5;
  vec3 c = vTint * (0.97 + 0.06 * mottle) * (1.0 + (noise(p * 150.0) - 0.5) * 0.22 * exp(-far * 0.22));
  float graze = pow(1.0 - abs(dot(to / far, vNormal)), 4.0);
  // The foot of the wall is set back a finger's width. It reads as one dark line.
  float foot = n.y < 0.5 ? mix(0.25, 1.0, smoothstep(0.012, 0.03, vAt.y)) : 1.0;
  show((c + graze * 0.035) * (lit() + (vNormal.y < -0.5 ? 0.1 : 0.0) * power()) * foot);
}`);

// Smoked oak in a herringbone, under an old varnish.
export const floor = make(/* glsl */ `
uniform sampler2D uGlass, uOak; uniform vec2 uGlassSize;
in vec3 vTint;
void main() {
  vec3 to = cameraPosition - vAt; float far = length(to); to /= far;
  vec4 oak = texture(uOak, vAt.zx / 3.7335);
  float tone = oak.r * 1.9 + 0.08, worn = noise(vAt.xz * 0.55) * 0.5 + noise(vAt.xz * 2.3) * 0.25;
  vec2 at = gl_FragCoord.xy / uView;
  // Every stave lies a touch differently, so the reflection breaks from one to the next.
  at += (oak.gb - 0.5) * vec2(0.012, 0.03) * smoothstep(26.0, 2.0, far);
  float high = textureLod(uGlass, at, 3.0).a * 5.0, blur = clamp(0.8 + log2(1.0 + high * 7.0) * 0.78 + worn * 0.5, 0.0, 5.5), px = exp2(blur) / uGlassSize.y;
  vec3 r = vec3(0); float w = 0.0;
  for (int i = -4; i <= 4; i++) { float k = exp(-float(i * i) * 0.12), q = float(i) * 0.75; r += min(textureLod(uGlass, at + vec2(0.0, q * px), blur).rgb, vec3(4.0)) * k; w += k; }
  float glance = pow(1.0 - max(to.y, 0.0), 5.0), shine = (0.085 + 0.75 * glance) * mix(0.72, 1.12, oak.b) * (1.0 - 0.3 * worn) * (1.0 - oak.a);
  show(vTint * tone * (1.0 - oak.a * 0.75) * lit() + r / w * shine);
}`);

// One tile of the floor, 24 staves long both ways, drawn once at the start.
export function layFloor(renderer) {
  const size = 1024, target = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0, 1); }', fragmentShader: /* glsl */ `
in vec2 vUv; out vec4 colour;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec2 p, float s) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(vec3(i, s)), hash(vec3(i + vec2(1, 0), s)), f.x), mix(hash(vec3(i + vec2(0, 1), s)), hash(vec3(i + 1.0, s)), f.x), f.y); }
vec4 stave(vec2 uv) {
  const float N = 6.0, S = 48.0;
  vec2 st = uv * S, p = vec2(st.x + st.y, st.x - st.y) * 0.5, c = floor(p), f = p - c;
  float r = mod(c.x - c.y, 2.0 * N); vec2 id, l;
  bool lying = r < N;
  if (lying) { id = vec2(c.x - r, c.y); l = vec2(r + f.x, f.y); } else { id = vec2(c.x, c.y + r - N); l = vec2(r - N + 1.0 - f.y, f.x); }
  vec3 key = vec3(mod(id.x + id.y, S), mod(id.x - id.y, S), lying ? 1.0 : 2.0);
  float a = hash(key), b = hash(key + 7.7), d = hash(key + 19.1), gap = min(min(l.x, N - l.x), min(l.y, 1.0 - l.y));
  float grain = noise(vec2(l.x * 1.1 + a * 40.0, l.y * 9.0 + b * 60.0), a) * 0.6 + noise(vec2(l.x * 4.0, l.y * 34.0 + b * 90.0), b) * 0.4;
  return vec4(clamp(0.3 + 0.3 * a + 0.26 * (grain - 0.5) + 0.08 * (lying ? 1.0 : 0.0), 0.0, 1.0), b, d, smoothstep(0.028, 0.008, gap));
}
void main() { vec4 s = vec4(0); for (int i = 0; i < 16; i++) s += stave(vUv + (vec2(i % 4, i / 4) - 1.5) / ${size * 4}.0); colour = s / 16.0; }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene();
  quad.frustumCulled = false; scene.add(quad);
  renderer.setRenderTarget(target); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(null);
  m.dispose(); quad.geometry.dispose();
  U.uOak.value = target.texture;
}

// Blackened steel. Lettering is filled with bone-white paint, a picture is a lit screen set into the plate,
// and uLive is the one part of the lettering that changes. All places are in metres from the top left corner.
export const plate = ({ w, h, paper }) => make(/* glsl */ `
uniform sampler2D uInk, uPicture, uLive; uniform vec4 uWindow, uLiveAt; uniform vec2 uSize; uniform float uShift, uEnd, uShown, uSeen, uPaper;
in vec3 vNormal, vTint; in vec2 vFace;
void main() {
  bool front = vNormal.z > 0.5;
  vec3 light = lit();
  float grain = noise(vec2(vAt.x * 260.0, vAt.y * 5.0)) * 0.45 + noise(vAt.xy * vec2(2.2, 1.1)) * 0.55, own = 0.0;
  vec3 c = vTint * mix(0.86 + 0.28 * grain, 1.0, uPaper) * light;
  if (front) {
    vec2 q = vec2(vFace.x, uSize.y - vFace.y), s = (q - uWindow.xy) / uWindow.zw, l = (q - uLiveAt.xy) / uLiveAt.zw;
    float ink = texture(uInk, q / uSize).r;
    if (all(greaterThan(l, vec2(0))) && all(lessThan(l, vec2(1, uEnd)))) ink = max(ink, texture(uLive, l + vec2(0, uShift)).r * uShown * smoothstep(0.0, uShift > 0.0 ? 0.03 : 1e-4, l.y) * (uEnd < 1.0 ? smoothstep(uEnd, uEnd - 0.03, l.y) : 1.0));
    c = mix(c, vec3(0.72, 0.66, 0.56) * (light * 0.85 + 0.1 * power()), ink * (1.0 - uPaper));
    if (uWindow.z > 0.0) {
      vec2 rim = max(-s, s - 1.0) * uWindow.zw; float out_ = max(rim.x, rim.y);
      c *= mix(1.0, smoothstep(0.0, 0.012, out_), step(0.0, out_) * (1.0 - uPaper));
      if (out_ < 0.0) { own = uSeen * (1.0 - uPaper); vec3 p = texture(uPicture, s).rgb; c = mix(c, mix(p * power(), p * light * 0.8, uPaper), uSeen); }
    }
  }
  // The edges are broken by a few millimetres and catch the lamp.
  vec2 e = min(vFace, uSize - vFace);
  c += (1.0 - smoothstep(0.004, 0.012, min(e.x, e.y))) * vTint * light * (front ? 1.6 : 0.8) * (1.0 - uPaper);
  show(c, own);
}`, {
  uInk: v(blank), uPicture: v(blank), uLive: v(blank), uWindow: v(new THREE.Vector4()), uLiveAt: v(new THREE.Vector4(0, 0, 1e-6, 1e-6)),
  uSize: v(new THREE.Vector2(w, h)), uShift: v(0), uEnd: v(1), uShown: v(1), uSeen: v(0), uPaper: v(+!!paper),
}, vertex('in vec2 aFace; out vec2 vFace;', 'vFace = aFace;'));

// One layer of the game on glass. The upper half of its picture is colour, the lower half says how much it covers.
export const pane = (solid) => Object.assign(make(/* glsl */ `
uniform sampler2D uPicture; uniform float uSeen;
in vec2 vFace;
void main() {
  vec2 s = vec2(vFace.x, clamp(vFace.y, 0.001, 0.999) * 0.5);
  vec3 c = texture(uPicture, s).rgb * power() * uSeen;
  float over = ${solid ? '1.0' : 'texture(uPicture, s + vec2(0.0, 0.5)).r * uSeen'};
  colour = uMirror > 0.5 ? vec4(c * c, ${solid ? 'clamp(abs(vAt.y) / 5.0, 0.0, 1.0)' : 'over'}) : vec4(c * veil(), over);
}`, { uPicture: v(blank), uSeen: v(0) }, vertex('in vec2 aFace; out vec2 vFace;', 'vFace = aFace;')), solid ? {} : {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});

// The steel hand. It moves, so its light is worked out while drawing: the slots above it, and what the steel mirrors.
export const steel = (room, slots) => make(/* glsl */ `
uniform vec4 uSlots[${slots.length}]; uniform float uStrong[${slots.length}]; uniform vec3 uPaint;
in vec3 vNormal; in float vNode;
void main() {
  vec3 n = normalize(vNormal), to = normalize(eye() - vAt), r = reflect(-to, n), sum = vec3(0.0), gloss = vec3(0.0);
  float up = ${(4.8).toFixed(1)} - vAt.y;
  for (int i = 0; i < ${slots.length}; i++) {
    vec4 s = uSlots[i];
    // Light falls on the steel from the nearest point of each slot.
    vec3 l = vec3(clamp(vAt.x, s.x, s.y), vAt.y + up, clamp(vAt.z, s.z, s.w)) - vAt; float d = length(l); l /= d;
    float k = max(dot(n, l) * 0.72 + 0.28, 0.0);
    sum += uStrong[i] * k * sqrt(k) * l.y * l.y / d;
    if (r.y > 0.02) {
      vec2 q = vAt.xz + r.xz * up / r.y, soft = vec2(mix(0.55, 0.3, vNode) + 0.08 * up / r.y);
      vec2 e = smoothstep(s.xz - soft, s.xz + soft, q) * (1.0 - smoothstep(s.yw - soft, s.yw + soft, q));
      gloss += uStrong[i] * e.x * e.y;
    }
  }
  float edge = pow(1.0 - max(dot(n, to), 0.0), 5.0);
  vec3 around = mix(vec3(0.05, 0.034, 0.024), uPaint * 0.5, smoothstep(-0.5, 0.35, r.y)) * (1.0 - 0.75 * smoothstep(0.3, 0.9, r.y));
  // What comes back from the walls and, warmer, from the floor.
  // The left wall is washed with light, and upright steel mirrors it as one soft line.
  around += (uPaint * 1.6 + 0.1) * smoothstep(0.25, 0.85, -r.x) * smoothstep(-0.45, 0.1, r.y) * smoothstep(0.75, 0.35, r.y);
  vec3 lamp = vec3(1.0, 0.9, 0.75), fill = mix(vec3(0.16, 0.11, 0.075), uPaint * 1.5, n.y * 0.5 + 0.5);
  vec3 metal = vec3(0.045, 0.046, 0.05) * (sum * lamp * 2.6 + fill) + (around + gloss * lamp * 2.4) * mix(0.42, 0.95, edge);
  vec3 bone = vec3(0.72, 0.66, 0.56) * (sum * lamp * 1.9 + fill * 0.75) + (around + gloss * lamp * 0.8) * mix(0.03, 0.4, edge);
  show(mix(metal, bone, vNode) * power());
}`, { uSlots: v(slots.map((s) => new THREE.Vector4(s.x0, s.x1, s.z0, s.z1))), uStrong: v(slots.map((s) => s.power)), uPaint: v(new THREE.Color(room.wall)), uPoint: v([]) }, /* glsl */ `
uniform vec3 uPoint[22];
in vec2 aLink; in vec3 aRing; in float aNode;
out vec2 vLight; out vec3 vAt, vNormal; flat out float vRoom; out float vNode;
void main() {
  vec3 a = uPoint[int(aLink.x)], b = uPoint[int(aLink.y)], n;
  if (aNode > 0.5) { n = normal; vAt = a + n * aRing.x; }
  else {
    vec3 y = normalize(b - a), x = normalize(cross(y, vec3(0.31, 0.17, 0.93))), z = cross(x, y);
    n = x * normal.x + z * normal.z; vAt = mix(a, b, aRing.y) + n * aRing.x;
  }
  vNormal = n; vNode = aNode; vRoom = ${room.k.toFixed(1)}; vLight = vec2(0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
}`);

// A slot in the ceiling with a lit cloth above it. Only the opening is drawn, the depth is worked out per pixel.
export const lamp = make(/* glsl */ `
in vec4 vBox;
void main() {
  vec3 d = normalize(vAt - eye()), lo = vec3(vBox.x, vAt.y, vBox.z), hi = vec3(vBox.y, vAt.y + ${WELL.toFixed(2)}, vBox.w), t = (mix(lo, hi, step(0.0, d)) - vAt) / d;
  float to = min(t.x, t.z), up = clamp(to * d.y / ${WELL.toFixed(2)}, 0.0, 1.0);
  // Towards the menu at the top a lamp fades, so the words on it stay readable.
  float menu = uMirror > 0.5 ? 1.0 : mix(0.05, 1.0, smoothstep(uMenu, uMenu * 2.6, 1.0 - gl_FragCoord.y / uView.y));
  show(vec3(2.9, 2.6, 2.15) * (t.y < to ? 1.0 : 0.12 + 0.6 * up) * power() * menu);
}`, {}, vertex('in vec4 aBox; out vec4 vBox;', 'vBox = aBox;'));
