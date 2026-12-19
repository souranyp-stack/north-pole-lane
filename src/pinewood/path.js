// The camera's 30 s journey, keyed in whichever world it is in.
// Neighbouring keys from the other world are carried through the portal maps before interpolating,
// so position, velocity and look direction stay continuous at both crossings and at the loop seam.
import * as THREE from 'three';
import { GA, RA, WB, WIN_W, WIN_H, globeFwd, globeInv, windowFwd, windowInv } from './portal.js';
import { LOOP } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const G = (x, y, z) => globeInv(V(x, y, z)); // helper to write village points while thinking in A

// c: chart ('A' workshop, 'B' village). p: camera. l: look target. ap: blur (px at 1080p for objects at infinity).
export const KEYS = [
  { t: 0.0, c: 'A', p: V(0.02, 1.62, 1.6), l: V(-0.06, 1.04, -0.9), fov: 46, ap: 3.5 },
  { t: 4.6, c: 'A', p: V(-0.42, 1.3, 0.78), l: V(0.1, 0.93, -0.55), fov: 42, ap: 5 },
  { t: 8.4, c: 'A', p: V(-0.08, 1.04, -0.08), l: V(0.12, 0.89, -0.52), fov: 36, ap: 8 },
  { t: 11.0, c: 'A', p: V(0.1, 0.94, -0.33), l: V(0.12, 0.875, -0.52), fov: 34, ap: 12 },
  { t: 13.4, c: 'B', p: V(-4, 33, 38), l: V(0, 9, -2), fov: 38, ap: 7 },
  { t: 16.0, c: 'B', p: V(15, 15, 14), l: V(0, 8.5, 0), fov: 38, ap: 6 },
  { t: 18.6, c: 'B', p: V(9.5, 5.2, -2.5), l: V(0, 5.5, -3), fov: 38, ap: 6 },
  { t: 21.6, c: 'B', p: V(3.0, 2.2, -8.6), l: V(0, 1.75, -16), fov: 40, ap: 6 },
  { t: 25.0, c: 'B', p: V(0.1, 1.7, -13.6), l: V(0, 1.6, -18), fov: 42, ap: 5 },
  { t: 28.0, c: 'A', p: V(0.03, 1.64, 2.15), l: V(-0.05, 1.1, -0.9), fov: 45, ap: 4 },
];
void G;

const N = KEYS.length;
const mod = (i) => ((i % N) + N) % N;
const trans = (i) => { const a = KEYS[mod(i)].c, b = KEYS[mod(i + 1)].c; return a === b ? null : a === 'A' ? 'globe' : 'window'; };
const fwd = (k, v) => (k === 'globe' ? globeFwd(v) : windowFwd(v));
const inv = (k, v) => (k === 'globe' ? globeInv(v) : windowInv(v));
const tOf = (j) => KEYS[mod(j)].t + Math.floor(j / N) * LOOP;

function inChart(j, i) {
  let p = KEYS[mod(j)].p.clone(), l = KEYS[mod(j)].l.clone();
  if (j > i) for (let k = j - 1; k >= i; k--) { const tr = trans(k); if (tr) { p = inv(tr, p); l = inv(tr, l); } }
  if (j < i) for (let k = j; k < i; k++) { const tr = trans(k); if (tr) { p = fwd(tr, p); l = fwd(tr, l); } }
  return { p, l };
}

function hermite(p0, p1, p2, p3, t0, t1, t2, t3, t) {
  const m1 = (p2 - p0) / (t2 - t0), m2 = (p3 - p1) / (t3 - t1);
  const dt = t2 - t1, s = (t - t1) / dt;
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p1 + (s3 - 2 * s2 + s) * dt * m1 + (-2 * s3 + 3 * s2) * p2 + (s3 - s2) * dt * m2;
}
function hermiteV(a, b, c, d, t0, t1, t2, t3, t) {
  return V(hermite(a.x, b.x, c.x, d.x, t0, t1, t2, t3, t), hermite(a.y, b.y, c.y, d.y, t0, t1, t2, t3, t), hermite(a.z, b.z, c.z, d.z, t0, t1, t2, t3, t));
}

export function cameraAt(time) {
  const t = ((time % LOOP) + LOOP) % LOOP;
  let i = N - 1;
  for (let k = 0; k < N; k++) if (KEYS[k].t <= t) i = k;
  const ts = [i - 1, i, i + 1, i + 2].map(tOf);
  const cs = [i - 1, i, i + 1, i + 2].map((j) => inChart(j, i));
  const sc = [i - 1, i, i + 1, i + 2].map((j) => KEYS[mod(j)]);
  let pos = hermiteV(cs[0].p, cs[1].p, cs[2].p, cs[3].p, ...ts, t);
  let look = hermiteV(cs[0].l, cs[1].l, cs[2].l, cs[3].l, ...ts, t);
  const fov = hermite(sc[0].fov, sc[1].fov, sc[2].fov, sc[3].fov, ...ts, t);
  const ap = hermite(sc[0].ap, sc[1].ap, sc[2].ap, sc[3].ap, ...ts, t);
  let chart = KEYS[i].c;
  // normalise: whichever side of a portal the camera is physically on decides the world
  if (chart === 'A' && pos.distanceTo(GA) < RA) { pos = globeFwd(pos); look = globeFwd(look); chart = 'B'; }
  if (chart === 'B' && pos.z < WB.z && Math.abs(pos.x - WB.x) < WIN_W && Math.abs(pos.y - WB.y) < WIN_H) {
    pos = windowFwd(pos); look = windowFwd(look); chart = 'A';
  }
  return { chart, pos, look, fov, ap, focus: pos.distanceTo(look) };
}
