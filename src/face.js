// Sculpted heads: a dense sphere pushed and pulled by soft gaussian "clay" strokes placed by angle
// (brow ridge, eye sockets, nose bridge and tip, nostril wings, cheekbones, apple cheeks, lips,
// chin, jaw), with blush, lip and socket tones painted into vertex colours. The pores and fine
// mottling come from the skin texture on top. Returns the geometry and where the eyes sit.
import * as THREE from 'three';
import { smooth } from './util.js';

// stroke: [ax, ay, sx, sy, amp] in radians around the head (ax right, ay up), amp in head radii
export function sculptHead({ r = 0.1, scale = [1, 1, 1], strokes = [], paint = [], skin = 0xf0c8b4, seg = [128, 96] } = {}) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const p = g.attributes.position, n = p.count;
  const col = new Float32Array(n * 3), base = new THREE.Color(skin), c = new THREE.Color();
  const field = (ax, ay, list) => { let s = 0; for (const [cx, cy, sx, sy, a] of list) { const dx = (ax - cx) / sx, dy = (ay - cy) / sy; s += a * Math.exp(-(dx * dx + dy * dy)); } return s; };
  const disp = (x, y, z) => {
    const ax = Math.atan2(x, z), ay = Math.asin(Math.max(-1, Math.min(1, y)));
    const front = smooth(-0.2, 0.5, z);
    return { d: field(ax, ay, strokes) * front, ax, ay, front };
  };
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const { d, ax, ay, front } = disp(x, y, z);
    // a slightly narrower top of the skull and a fuller lower face
    const k = 1 + d;
    p.setXYZ(i, x * k * scale[0] * r, y * k * scale[1] * r, z * k * scale[2] * r);
    c.copy(base);
    for (const [cx, cy, sx, sy, hex, amt] of paint) { const dx = (ax - cx) / sx, dy = (ay - cy) / sy; c.lerp(new THREE.Color(hex), Math.exp(-(dx * dx + dy * dy)) * amt * front); }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  // a point on the sculpted surface at the given angles
  const at = (ax, ay, inset = 0) => {
    const d0 = V3(Math.sin(ax) * Math.cos(ay), Math.sin(ay), Math.cos(ax) * Math.cos(ay));
    const { d } = disp(d0.x, d0.y, d0.z);
    return new THREE.Vector3(d0.x * (1 + d - inset) * scale[0] * r, d0.y * (1 + d - inset) * scale[1] * r, d0.z * (1 + d - inset) * scale[2] * r);
  };
  return { geometry: g, at };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// skin material for sculpted heads (vertex colours carry the tone; the texture adds pores)
export function skinMaterial(M, { sheen = 0.45 } = {}) {
  const t = M.rep(M.tex.skinFine, 3, 3);
  return new THREE.MeshPhysicalMaterial({ ...t, vertexColors: true, roughness: 0.52, normalScale: new THREE.Vector2(0.45, 0.45), sheen, sheenColor: new THREE.Color(1, 0.72, 0.62), sheenRoughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.45, specularIntensity: 0.6 });
}
