// Small geometry helpers shared by every builder.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';

export const RB = (w, h, d, r = 0.01, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, Math.min(w, h, d) / 2 - 1e-4));
export const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), seg);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function mesh(g, m, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; }
export function add(parent, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true) {
  const o = mesh(g, m, cast); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o;
}
export function tube(pts, r, m, seg = 32, rs = 10, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts, closed);
  return mesh(new THREE.TubeGeometry(c, seg, r, rs, closed), m);
}
// Variable-radius tube along a curve (branches, horns, twigs). rf(t) gives the radius at t in [0,1].
export function taperTube(pts, rf, seg = 24, rs = 10) {
  const c = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(c, seg, 1, rs, false);
  const p = g.attributes.position, n = g.attributes.normal;
  const frames = c.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, cp = c.getPointAt(t), r = rf(t);
    for (let j = 0; j <= rs; j++) {
      const k = i * (rs + 1) + j;
      p.setXYZ(k, cp.x + n.getX(k) * r, cp.y + n.getY(k) * r, cp.z + n.getZ(k) * r);
    }
  }
  void frames;
  g.computeVertexNormals();
  return g;
}
// Displace a sphere-ish geometry along its normals with cheap value noise, for lumpy snow and stone.
export function lumpy(g, amt = 0.03, freq = 3, seed = 1) {
  const r = rng(seed); const ph = [r() * 9, r() * 9, r() * 9, r() * 9, r() * 9, r() * 9];
  g = g.index ? g : g; const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = Math.sin(x * freq + ph[0]) * Math.sin(y * freq * 1.3 + ph[1]) * Math.sin(z * freq * 0.9 + ph[2])
      + 0.5 * Math.sin(x * freq * 2.7 + ph[3]) * Math.sin(y * freq * 2.3 + ph[4]) * Math.sin(z * freq * 3.1 + ph[5]);
    p.setXYZ(i, x + n.getX(i) * d * amt, y + n.getY(i) * d * amt, z + n.getZ(i) * d * amt);
  }
  g.computeVertexNormals();
  return g;
}
// Canvas text texture (for signs) plus a matching bump map.
export function signTex(lines, { w = 1024, h = 256, bg = '#173b28', fg = '#e0b85c', font = 'bold 120px Georgia', border = true, wood = null } = {}) {
  const make = (mode) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = mode ? '#000' : bg; g.fillRect(0, 0, w, h);
    if (!mode && wood) { for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2); } }
    g.fillStyle = mode ? '#fff' : fg; g.strokeStyle = g.fillStyle; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (border) { g.lineWidth = h * 0.03; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14); }
    lines.forEach((l, i) => {
      g.font = Array.isArray(font) ? font[i] : font;
      let fs = parseFloat(g.font.match(/(\d+)px/)[1]);
      while (g.measureText(l).width > w * 0.86 && fs > 10) { fs -= 4; g.font = g.font.replace(/\d+px/, fs + 'px'); }
      g.fillText(l, w / 2, h * (lines.length === 1 ? 0.54 : 0.34 + i * 0.38));
    });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (!mode) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return { map: make(0), bumpMap: make(1) };
}
