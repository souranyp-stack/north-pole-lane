// Shared helpers: seeded randomness, tileable noise, geometry merging and small math.
// Everything is seeded, so the same time t always draws the same frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Integer hash -> [0,1), stable across machines.
export function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Periodic Perlin noise so every procedural texture tiles without seams.
export class Noise {
  constructor(seed = 1) {
    const r = rng(seed);
    const a = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    this.p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.p[i] = a[i & 255];
  }
  g(h, x, y) {
    switch (h & 7) {
      case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y;
      case 4: return x; case 5: return -x; case 6: return y; default: return -y;
    }
  }
  // x in [0, px) tiles with period px (integers).
  n2(x, y, px = 256, py = 256) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
    const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const p = this.p;
    const u = fade(xf), v = fade(yf);
    const aa = p[p[x0 & 255] + (y0 & 255)], ab = p[p[x0 & 255] + (y1 & 255)];
    const ba = p[p[x1 & 255] + (y0 & 255)], bb = p[p[x1 & 255] + (y1 & 255)];
    const l1 = lerp(this.g(aa, xf, yf), this.g(ba, xf - 1, yf), u);
    const l2 = lerp(this.g(ab, xf, yf - 1), this.g(bb, xf - 1, yf - 1), u);
    return lerp(l1, l2, v) * 0.7;
  }
  fbm(x, y, oct = 5, px = 256, py = 256, gain = 0.5) {
    let a = 1, f = 1, s = 0, n = 0;
    for (let o = 0; o < oct; o++) {
      s += a * this.n2(x * f, y * f, px * f, py * f);
      n += a; a *= gain; f *= 2;
    }
    return s / n;
  }
  ridged(x, y, oct = 5, px = 256, py = 256) {
    let a = 1, f = 1, s = 0, n = 0;
    for (let o = 0; o < oct; o++) {
      s += a * (1 - Math.abs(this.n2(x * f, y * f, px * f, py * f) * 1.4));
      n += a; a *= 0.5; f *= 2;
    }
    return s / n;
  }
}

// Tileable cellular noise: returns [F1, F2, cellId] for a jittered grid of n x m cells over the unit square.
export function cellular(u, v, n, m, seed = 0, jitter = 0.85) {
  const x = u * n, y = v * m;
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const wx = ((cx % n) + n) % n, wy = ((cy % m) + m) % m;
    const px = cx + 0.5 + (hash2(wx, wy, seed) - 0.5) * jitter;
    const py = cy + 0.5 + (hash2(wx, wy, seed + 7) - 0.5) * jitter;
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; id = wy * n + wx; } else if (d < f2) f2 = d;
  }
  return [f1, f2, id];
}

// Merge a list of geometries after normalising them to position/normal/uv, non-indexed.
export function merge(geos) {
  const list = geos.map((g) => {
    let q = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
    if (!q.attributes.normal) q.computeVertexNormals();
    return q;
  });
  return mergeGeometries(list, false);
}

// Apply a transform to a geometry (returns it).
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _q.setFromEuler(_e.set(rx, ry, rz));
  _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  g.applyMatrix4(_m);
  return g;
}

// Planar UVs in metres (for boxes and extrusions) so textures keep their physical scale.
export function boxUV(g, scale = 1) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// Smooth closed-form flicker around 0.5, built only from whole cycles of the 30 s loop (t = 30 equals t = 0).
export const LOOP = 30;
export function flicker(t, seed = 0) {
  const w = (2 * Math.PI) / LOOP, s = seed * 1.618;
  return 0.5 + 0.18 * Math.sin(t * w * 35 + s) + 0.12 * Math.sin(t * w * 65 + s * 2.1) + 0.08 * Math.sin(t * w * 110 + s * 3.7) + 0.06 * Math.sin(t * w * 200 + s * 0.3);
}

export function catenary(a, b, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= sag * 4 * t * (1 - t);
    pts.push(p);
  }
  return pts;
}
