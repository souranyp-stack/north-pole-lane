// A procedural fir: tapered trunk, whorls of drooping branches with side branchlets,
// and thousands of instanced twigs that each carry ~26 individual needles.
// Returns ornament anchor points and a light-string path so each world can dress it.
import * as THREE from 'three';
import { rng, merge, place } from './util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merge non-indexed parts that carry a per-vertex colour (needle base -> tip gradient).
function mergeColored(parts) {
  let n = 0;
  for (const [g] of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const [g, colorFn] of parts) {
    const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++, o++) {
      pos[o * 3] = p.getX(i); pos[o * 3 + 1] = p.getY(i); pos[o * 3 + 2] = p.getZ(i);
      nor[o * 3] = q.getX(i); nor[o * 3 + 1] = q.getY(i); nor[o * 3 + 2] = q.getZ(i);
      const c = colorFn(i, p, q);
      col[o * 3] = c[0]; col[o * 3 + 1] = c[1]; col[o * 3 + 2] = c[2];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// One fir spray, unit length along +x, flat in the xz plane (y is up): a woody shoot with flat needles
// in two ranks to the sides and a shorter rank lying forward on top, like Nordmann or Fraser fir.
// Needles darken toward the shoot and lighten toward the tips; the shoot itself is olive brown.
// Lightweight spray for forest trees: a shallow V of needle cards plus a vertical card (6 triangles).
let CARD_TEX = null;
// A fir shoot drawn at 1024x512 (greyscale; the needle colour comes from the vertex and instance
// colours): two ranks of flat, tapered needles spreading to the sides with a pale midrib, a shorter
// rank lying forward along the top, and the woody shoot. Dense enough to read as a full branch at 4K.
function cardTexture() {
  if (CARD_TEX) return CARD_TEX;
  const W = 1024, Hc = 512, c = document.createElement('canvas'); c.width = W; c.height = Hc; const g = c.getContext('2d');
  const r = rng(77), mid = Hc / 2;
  g.clearRect(0, 0, W, Hc);
  const needle = (x, y, a, len, w0, k) => {
    const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, bend = (r() - 0.5) * 0.08;
    const ex = x + dx * len, ey = y + dy * len, mx = x + dx * len * 0.5 + nx * len * bend, my = y + dy * len * 0.5 + ny * len * bend;
    g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath(); g.moveTo(x + nx * w0, y + ny * w0);
    g.quadraticCurveTo(mx + nx * w0 * 0.9, my + ny * w0 * 0.9, ex + nx * w0 * 0.25, ey + ny * w0 * 0.25);
    g.lineTo(ex - nx * w0 * 0.25, ey - ny * w0 * 0.25);
    g.quadraticCurveTo(mx - nx * w0 * 0.9, my - ny * w0 * 0.9, x - nx * w0, y - ny * w0); g.closePath(); g.fill();
    g.strokeStyle = `rgba(255,255,255,${0.18 + r() * 0.14})`; g.lineWidth = w0 * 0.45;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
  };
  // side ranks: needles every few millimetres, shorter toward the tip, leaning forward
  const N = 150;
  for (let i = 0; i < N; i++) {
    const s = 0.02 + (i / (N - 1)) * 0.95, x = s * W;
    // reach matches the 3D spray (about two thirds of the card's half width at the base)
    const len = (184 - 77 * s) * (0.7 + r() * 0.5) * (r() < 0.08 ? 0.55 : 1);
    for (const side of [-1, 1]) {
      const a = side * (1.0 + (r() - 0.5) * 0.32);
      const ang = Math.atan2(Math.sin(a), Math.cos(a) * 0.62);              // lean toward the tip
      needle(x + (r() - 0.5) * 3, mid, ang, len, 4.6 + r() * 1.6, 105 + r() * 95);
    }
  }
  // the woody shoot, tapering toward the tip
  g.fillStyle = '#7a7068'; g.beginPath(); g.moveTo(0, mid - 7); g.lineTo(W * 0.99, mid - 2); g.lineTo(W * 0.99, mid + 2); g.lineTo(0, mid + 7); g.closePath(); g.fill();
  // the top rank lying forward over the shoot, and the bud cluster at the tip
  for (let i = 0; i < 90; i++) {
    const s = 0.04 + (i / 89) * 0.9, x = s * W, a = (r() - 0.5) * 1.1;
    needle(x, mid + (r() - 0.5) * 6, Math.atan2(Math.sin(a), Math.cos(a) * 1.8), Hc * (0.15 - 0.05 * s) * (0.8 + r() * 0.4), 3.2 + r(), 140 + r() * 80);
  }
  for (let k = 0; k < 7; k++) needle(W * 0.965, mid, (k / 6 - 0.5) * 1.6, Hc * 0.06, 3.0, 175);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  CARD_TEX = t; return t;
}
function cardTemplate() {
  const pos = [], uv = [], col = [];
  const quad = (a, b, c, d, ua, ub, uc, ud) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  const W = 0.24, droop = -0.05;
  // V-shaped horizontal card: two strips meeting at the shoot
  quad([0, 0, 0], [1, 0, 0], [1, droop, W], [0, droop, W], [0, 0.5], [1, 0.5], [1, 1], [0, 1]);
  quad([0, droop, -W], [1, droop, -W], [1, 0, 0], [0, 0, 0], [0, 0], [1, 0], [1, 0.5], [0, 0.5]);
  // vertical card so sprays still read edge-on
  quad([0, -W * 0.7, 0], [1, -W * 0.7, 0], [1, W * 0.7, 0], [0, W * 0.7, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
  for (let i = 0; i < pos.length / 3; i++) { const x = pos[i * 3], side = Math.abs(pos[i * 3 + 2]) + Math.abs(pos[i * 3 + 1]); const k = 0.62 + 0.5 * x - side * 0.5; col.push(k * 0.95, k, k * 0.93); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // bias normals upward so the shoot catches snow and moonlight like a needle spray, not a flat card
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const y = Math.abs(n.getY(i)) + 0.2; n.setXYZ(i, n.getX(i) * 0.8, y, n.getZ(i) * 0.8); }
  g.normalizeNormals();
  return g;
}

function sprayTemplate(seed, P = 20) {
  const r = rng(seed);
  const parts = [];
  const up = new THREE.Vector3(0, 1, 0);
  const stem = new THREE.CylinderGeometry(0.0035, 0.0065, 1, 4, 1, true).toNonIndexed();
  stem.rotateZ(-Math.PI / 2); stem.translate(0.5, 0, 0);
  parts.push([stem, () => [1.7, 1.25, 0.95]]);
  const needle = (s, dir, len) => {
    // a flattened diamond section: a midrib ridge on top and below, like a real fir needle
    const g = new THREE.CylinderGeometry(0.004, 0.0112, len, 4, 1, true).toNonIndexed();
    g.rotateY(Math.PI / 4);
    g.translate(0, len / 2, 0);
    g.scale(1, 1, 0.3);
    const a = dir.clone().normalize();
    let w = new THREE.Vector3().crossVectors(a, up);
    if (w.lengthSq() < 1e-4) w.set(0, 0, 1);
    w.normalize();
    const nrm = new THREE.Vector3().crossVectors(w, a).normalize();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(w, a, nrm));
    g.translate(s, 0.002, 0);
    const tint = 0.9 + r() * 0.2;
    const fresh = s > 0.72 ? (s - 0.72) / 0.28 : 0; // this year's growth at the end of the shoot is lighter
    const pa = new THREE.Vector3(s, 0, 0);
    parts.push([g, (i, p, q) => {
      const d = Math.min(1, Math.hypot(p.getX(i) - pa.x, p.getY(i) - pa.y, p.getZ(i) - pa.z) / len);
      const k = (0.62 + 0.45 * d) * tint * (1 + fresh * 0.35);
      const under = THREE.MathUtils.smoothstep(-q.getY(i), 0.05, 0.6); // two pale stomatal bands underneath
      const top = [k * (0.9 + fresh * 0.25), k, k * (0.93 - fresh * 0.1)];
      const bot = [k * 1.45, k * 1.18, k * 1.42];
      return [top[0] + (bot[0] - top[0]) * under, top[1] + (bot[1] - top[1]) * under, top[2] + (bot[2] - top[2]) * under];
    }]);
  };
  for (let i = 0; i < P; i++) {
    const s = 0.05 + (i / (P - 1)) * 0.92;
    const len = 0.2 * (1 - 0.42 * s) * (0.88 + r() * 0.24);
    for (const side of [-1, 1]) {
      const lean = 0.95 + (r() - 0.5) * 0.25; // angle from the shoot
      const d = new THREE.Vector3(Math.cos(lean), 0.2 + r() * 0.12, side * Math.sin(lean));
      needle(s + (r() - 0.5) * 0.02, d, len);
    }
    if (i % 2 === 0) {
      const d = new THREE.Vector3(1, 0.55 + r() * 0.2, (r() - 0.5) * 0.7);
      needle(s, d, len * 0.75);
    }
    if (i % 3 === 1) {
      const d = new THREE.Vector3(0.7, -0.35, (r() - 0.5) * 1.4);
      needle(s, d, len * 0.8);
    }
  }
  // bud cluster at the tip
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    needle(0.985, new THREE.Vector3(1, Math.cos(a) * 0.5, Math.sin(a) * 0.5), 0.07);
  }
  const g = mergeColored(parts);
  return g;
}

// the shaded depth inside a tree: needles and twigs tangled in the dark, never a smooth cone
let CORE_TEX = null;
function coreTexture() {
  if (CORE_TEX) return CORE_TEX;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rng(91);
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI * 2, L = 6 + r() * 16, k = 25 + r() * r() * 150;
    for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) {
      if (x + dx < -20 || x + dx > S + 20 || y + dy < -20 || y + dy > S + 20) continue;
      g.strokeStyle = `rgb(${k},${k},${k})`; g.lineWidth = 1.2 + r() * 1.4;
      g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * L, y + dy + Math.sin(a) * L); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  CORE_TEX = t; return t;
}

// A cultivated, sheared Christmas fir: whorls and internodal branches whose primary limbs carry
// alternating secondary branchlets, all clothed in instanced needle sprays and trimmed to a
// slightly irregular cone. A dark inner core stands in for the shaded depth of a real tree.
export function buildFir({ height = 2.2, radius = 0.85, seed = 5, twigLen = 0.12, density = 1, needleColor = new THREE.Color(0.06, 0.16, 0.07), barkMat, shadows = true, lightCount = 0, snow = 0, lightTurns = 0, cards = false, needlePairs = 20 }) {
  const r = rng(seed);
  const group = new THREE.Group();
  const H = height, R = radius;
  barkMat = barkMat.clone(); barkMat.color = new THREE.Color(0.5, 0.47, 0.46);
  const y0 = H * 0.085, y1 = H * 0.975;
  const upV = new THREE.Vector3(0, 1, 0);
  const surf = (y, a) => {
    const tH = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    const base = R * Math.pow(1 - tH, 1.02) + 0.018 * H;
    const n = 0.055 * Math.sin(a * 3 + tH * 11 + seed) + 0.035 * Math.sin(a * 7 - tH * 23 + seed * 2) + 0.03 * Math.sin(a * 13 + tH * 41);
    return base * (1 + n);
  };

  const trunkR = H * 0.022;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.005, trunkR, H * 0.98, 14, 6), barkMat);
  trunk.position.y = H * 0.49; trunk.castShadow = shadows; trunk.receiveShadow = true;
  group.add(trunk);

  const mats = [];
  const tips = [];
  const branchGeos = [];
  const tmpX = new THREE.Vector3(), tmpY = new THREE.Vector3(), tmpZ = new THREE.Vector3(), tip = new THREE.Vector3();
  const add = (pos, dir, scale) => {
    tmpX.copy(dir).normalize();
    // shear to the cone: shorten sprays that poke out, drop ones that would be stubs
    tip.copy(pos).addScaledVector(tmpX, scale);
    const ang = Math.atan2(tip.z, tip.x);
    const lim = surf(tip.y, ang) * (1.02 + r() * 0.06);
    const rad = Math.hypot(tip.x, tip.z);
    if (rad > lim) {
      const rp = Math.hypot(pos.x, pos.z);
      const k = (lim - rp) / Math.max(1e-4, rad - rp);
      scale *= Math.max(0, Math.min(1, k));
      if (scale < twigLen * 0.3) return;
    }
    tmpZ.crossVectors(tmpX, upV);
    if (tmpZ.lengthSq() < 1e-6) tmpZ.set(0, 0, 1);
    tmpZ.normalize();
    tmpY.crossVectors(tmpZ, tmpX).normalize();
    const roll = (r() - 0.5) * 0.7;
    tmpY.applyAxisAngle(tmpX, roll); tmpZ.applyAxisAngle(tmpX, roll);
    const m = new THREE.Matrix4().makeBasis(tmpX.clone().multiplyScalar(scale), tmpY.clone().multiplyScalar(scale), tmpZ.clone().multiplyScalar(scale));
    m.setPosition(pos);
    mats.push(m);
  };

  const step = H / (30 * Math.sqrt(density));
  let wi = 0;
  for (let y = y0; y < y1 - 0.02 * H; y += step * (0.85 + r() * 0.3) * (1 - 0.45 * (y - y0) / (y1 - y0)), wi++) {
    const tH = (y - y0) / (y1 - y0);
    const nb = Math.max(4, Math.round((9 - tH * 4) * Math.sqrt(density)));
    const total = nb + Math.round(nb * 0.5);
    for (let b = 0; b < total; b++) {
      const inter = b >= nb;
      const yy = inter ? y + step * (0.35 + r() * 0.3) : y;
      const th = inter ? ((b - nb) / (total - nb)) * Math.PI * 2 + wi * 1.3 + r() : (b / nb) * Math.PI * 2 + wi * 2.39996 + (r() - 0.5) * 0.45;
      const dir = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
      const S = surf(yy, th);
      const L = (S * (0.96 + r() * 0.1) - trunkR) * (inter ? 0.8 : 1);
      if (L < twigLen * 0.3) continue;
      const elev = (0.1 + tH * 0.4 + (r() - 0.5) * 0.14);
      const droop = 0.14 + r() * 0.1 + (1 - tH) * 0.06;
      const start = new THREE.Vector3(0, yy, 0).addScaledVector(dir, trunkR * 0.8);
      const P = (s) => start.clone().addScaledVector(dir, s * L).add(new THREE.Vector3(0, L * (Math.sin(elev) * s - droop * s * s + 0.12 * s * s * s * s), 0));
      const T = (s) => P(Math.min(1, s + 0.01)).sub(P(Math.max(0, s - 0.01))).normalize();
      const pts = [0, 0.27, 0.54, 0.8].map(P);
      branchGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, H * 0.0024 * (1 - tH * 0.5), 6, false));
      const side = new THREE.Vector3().crossVectors(dir, upV).normalize();
      const ds = (twigLen * 0.34) / (L * Math.sqrt(density));
      let k = 0;
      for (let s = 0.12; s < 0.99; s += ds, k++) {
        const p = P(s), t = T(s);
        const sc = twigLen * (1.15 - s * 0.3) * (0.85 + r() * 0.3);
        const sgn = k % 2 ? 1 : -1;
        add(p, t.clone().multiplyScalar(0.55).addScaledVector(side, sgn * 0.85).add(new THREE.Vector3(0, 0.08, 0)), sc * 0.9);
        if (r() < 0.65) add(p, t.clone().add(new THREE.Vector3((r() - 0.5) * 0.4, 0.3, (r() - 0.5) * 0.4)), sc * 0.85);
        if (r() < 0.45) add(p, t.clone().add(new THREE.Vector3(0, -0.6, 0)).addScaledVector(side, -sgn * 0.4), sc * 0.8);
        // secondary branchlets, alternating, longer toward the trunk
        if (k % 2 === 0 && s < 0.9) {
          const Ls = twigLen * 0.7 + (1 - s) * L * 0.45;
          const bd = t.clone().multiplyScalar(0.62).addScaledVector(side, sgn * 0.78).normalize();
          const dq = twigLen * 0.36 / Math.sqrt(density);
          let j = 0;
          for (let q = dq * 0.6; q < Ls; q += dq, j++) {
            const f = q / Ls;
            const pp = p.clone().addScaledVector(bd, q).add(new THREE.Vector3(0, -q * f * 0.18, 0));
            const ss = j % 2 ? 1 : -1;
            add(pp, bd.clone().addScaledVector(side, ss * 0.75).add(new THREE.Vector3(0, 0.06, 0)), twigLen * (0.95 - f * 0.35));
            if (r() < 0.5) add(pp, bd.clone().add(new THREE.Vector3(0, 0.35, 0)), twigLen * (0.8 - f * 0.3));
          }
          add(p.clone().addScaledVector(bd, Ls), bd, twigLen * 0.75);
        }
      }
      add(P(1), T(1), twigLen * 0.9);
      if (!inter && yy < H * 0.86) {
        const s = 0.8 + r() * 0.12;
        tips.push({ pos: P(s).add(new THREE.Vector3(0, -twigLen * 0.45, 0)), out: dir.clone(), y: yy, th });
      }
    }
  }
  // leader and its little crown of shoots
  for (let i = 0; i < 30; i++) {
    const f = i / 30;
    add(new THREE.Vector3(0, y1 - 0.07 * H + f * 0.08 * H, 0), new THREE.Vector3(Math.cos(i * 2.4) * (1.2 - f * 0.9), 1, Math.sin(i * 2.4) * (1.2 - f * 0.9)), twigLen * (0.95 - f * 0.35));
  }

  const branchMesh = new THREE.Mesh(merge(branchGeos), barkMat);
  branchMesh.castShadow = shadows;
  group.add(branchMesh);

  // dark interior: the shaded depth you see between branches on a real tree
  const core = new THREE.ConeGeometry(1, 1, 48, 16, true);
  const cp = core.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), yv = cp.getY(i) + 0.5, z = cp.getZ(i);
    const a = Math.atan2(z, x), yw = y0 + yv * (y1 - y0) * 0.97;
    const rr = surf(yw, a) * 0.62 * (0.9 + 0.1 * Math.sin(a * 17 + yw * 40)) * (Math.hypot(x, z) > 1e-4 ? 1 : 0);
    cp.setXYZ(i, Math.cos(a) * rr, yw, Math.sin(a) * rr);
  }
  core.computeVertexNormals();
  const coreMesh = new THREE.Mesh(core, new THREE.MeshStandardMaterial({ color: needleColor.clone().multiplyScalar(0.55), map: coreTexture(), roughness: 0.95 }));
  coreMesh.castShadow = false; coreMesh.receiveShadow = true;
  group.add(coreMesh);

  const tw = cards ? cardTemplate() : sprayTemplate(seed + 1, needlePairs);
  // Each spray knows its two nearest bulbs; the needles around a bulb pick up its warm light
  // (falling off with distance), which is what makes a lit tree glow from inside.
  const glowU = { uGlow: { value: new THREE.Color(0, 0, 0) }, uGlowR: { value: twigLen * 0.3 }, uSnow: { value: snow } };
  const needleMaterial = (cards) => {
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0 });
  if (cards) { needleMat.map = cardTexture(); needleMat.alphaTest = 0.5; needleMat.side = THREE.DoubleSide; needleMat.roughness = 0.9; }
  needleMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, glowU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aL1; attribute vec3 aL2; uniform float uGlowR;
      varying float vSnowY; varying vec3 vSnowP; varying vec3 vSnowN; varying float vGlow;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 snN = objectNormal; vec4 snP = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          snN = mat3(instanceMatrix) * snN; snP = instanceMatrix * snP;
        #endif
        vSnowN = normalize(mat3(modelMatrix) * snN); vSnowY = vSnowN.y; vSnowP = (modelMatrix * snP).xyz;
        float g1 = length(snP.xyz - aL1) / uGlowR, g2 = length(snP.xyz - aL2) / uGlowR;
        vGlow = 1.0 / (1.0 + g1 * g1 * g1) + 0.6 / (1.0 + g2 * g2 * g2);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow; uniform vec3 uGlow; varying float vSnowY; varying vec3 vSnowP; varying vec3 vSnowN; varying float vGlow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float snPatch = 0.5 + 0.5 * sin(vSnowP.x * 2.3 + sin(vSnowP.z * 1.7) * 2.0) * sin(vSnowP.z * 2.9 + vSnowP.y * 1.3);
        // snow lies on top of the boughs: seen from below (the underside of a two-sided card) it is hidden
        float seeTop = smoothstep(-0.05, 0.2, dot(normalize(cameraPosition - vSnowP), vSnowN));
        float snK = smoothstep(0.35, 0.85, vSnowY) * uSnow * (0.55 + 0.45 * snPatch) * seeTop;
        ${cards ? `// on needle cards the snow lies in a ridge along the shoot, leaving the needle tips green
        snK *= smoothstep(0.3, 0.08, abs(vMapUv.y - 0.5)) * smoothstep(0.25, 0.7, snPatch + 0.3);` : ''}
        vec3 needleAlb = diffuseColor.rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.98), snK);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, smoothstep(0.35, 0.85, vSnowY) * uSnow);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // light scattered through and off the needles next to a bulb (translucent, so both sides glow)
        totalEmissiveRadiance += uGlow * vGlow * (needleAlb * vec3(1.0, 1.25, 0.6) + 0.006) * (1.0 - snK * 0.5) + uGlow * vGlow * snK * 0.08;`);
  };
  needleMat.customProgramCacheKey = () => cards ? 'fir-cards' : 'fir-needles';
  return needleMat;
  };
  // the 3D needles get a dense needle card under each spray: the needle mass a real branch has
  // between the needles you can count, for six triangles a spray
  const layers = [[tw, needleMaterial(cards)]];
  if (!cards) layers.push([cardTemplate(), needleMaterial(true)]);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  const cols = mats.map((m) => {
    v.setFromMatrixPosition(m);
    const depth = Math.hypot(v.x, v.z) / surf(v.y, Math.atan2(v.z, v.x));
    const k = 0.42 + Math.min(1, depth) * 0.78 + (r() - 0.5) * 0.25;
    c.copy(needleColor).multiplyScalar(k);
    c.r *= 0.88 + r() * 0.22; c.b *= 0.85 + r() * 0.3; c.g *= 0.95 + r() * 0.1;
    return c.clone();
  });
  for (const [geo, mat] of layers) {
    const inst = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, cols[i]); });
    inst.castShadow = shadows; inst.receiveShadow = true;
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // light string: a tight helix of many turns, bulbs evenly spaced along it, tucked at varying depth
  const lights = [];
  const NL = lightCount || Math.round(140 * density);
  const turns = lightTurns || 15;
  const helix = (u) => {
    const y = y1 - 0.03 * H - u * (y1 - y0 - 0.06 * H);
    const a = u * turns * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * surf(y, a), y, Math.sin(a) * surf(y, a));
  };
  const samples = 4000, cum = [0];
  let prev = helix(0);
  for (let i = 1; i <= samples; i++) { const p = helix(i / samples); cum.push(cum[i - 1] + p.distanceTo(prev)); prev = p; }
  const total = cum[samples];
  let si = 0;
  for (let i = 0; i < NL; i++) {
    const target = ((i + 0.5) / NL) * total;
    while (si < samples && cum[si + 1] < target) si++;
    const u = (si + (target - cum[si]) / Math.max(1e-6, cum[si + 1] - cum[si])) / samples;
    const p = helix(u);
    const depth = 0.8 + r() * 0.17;
    p.x *= depth; p.z *= depth;
    p.y += (r() - 0.5) * (y1 - y0) / turns * 0.55 - twigLen * 0.12;
    lights.push(p);
  }
  const L1 = new Float32Array(mats.length * 3), L2 = new Float32Array(mats.length * 3);
  mats.forEach((m, i) => {
    v.setFromMatrixPosition(m);
    let d1 = 1e9, d2 = 1e9, i1 = 0, i2 = 0;
    for (let j = 0; j < lights.length; j++) {
      const d = v.distanceToSquared(lights[j]);
      if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = j; } else if (d < d2) { d2 = d; i2 = j; }
    }
    const far = new THREE.Vector3(0, -1e4, 0);
    (lights[i1] || far).toArray(L1, i * 3); (lights[i2] || far).toArray(L2, i * 3);
  });
  for (const [geo] of layers) { geo.setAttribute('aL1', new THREE.InstancedBufferAttribute(L1, 3)); geo.setAttribute('aL2', new THREE.InstancedBufferAttribute(L2, 3)); }
  // the dressing sets the glow colour to match its bulbs
  return { group, tips, lights, twigCount: mats.length, surf, y0, y1, needleGlow: glowU.uGlow.value, barkMat };
}

// ---------------------------------------------------------------- ornaments
// The whole cane's surface: u runs along the cane (about 26 cm), v round it. Stripes wind at a real
// candy cane's pitch (one turn per circumference or so): a broad red band, two fine red lines and a
// thin green one per turn, on white with a faint pulled-sugar sheen along the cane.
function candyCaneTexture() {
  const W = 1024, Hh = 128, c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d');
  g.fillStyle = '#f4efe6'; g.fillRect(0, 0, W, Hh);
  for (let y = 0; y < Hh; y += 2) { g.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.sin(y * 0.4)})`; g.fillRect(0, y, W, 1); }
  const turn = 230;                       // pixels along the cane per full turn
  const band = (x0, w, col) => { g.fillStyle = col; for (let x = x0 - turn * 6; x < W + turn; x += turn) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w + turn, Hh); g.lineTo(x + turn, Hh); g.closePath(); g.fill(); } };
  band(0, 62, '#b3121a'); band(82, 9, '#b3121a'); band(100, 9, '#b3121a'); band(150, 7, '#2c7a46');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function facetedStar(outer, inner, depth, points = 5) {
  const ring = [];
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
    const rr = i % 2 ? inner : outer;
    ring.push([Math.cos(a) * rr, Math.sin(a) * rr, 0]);
  }
  const pos = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    pos.push(0, 0, depth, ...a, ...b);
    pos.push(0, 0, -depth, ...b, ...a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
export { facetedStar };

// An open pine cone hanging from its stem: woody scales in a golden-angle spiral, each a cupped,
// tapering wedge standing out and angled toward the tip, dark at the base and pale at the edge,
// with a touch of gilt on the tips.
function pineConeGeometry() {
  const parts = [];
  const n = 120;
  const scale = (() => {
    const pos = [], col = [];
    const tri = (a, b, c2, ca, cb, cc) => { pos.push(...a, ...b, ...c2); col.push(...ca, ...cb, ...cc); };
    // a wedge from the axis outward (+x), wider at the tip, cupped (edges raised), with thickness
    const L = 1, segs = 4;
    const P = (f, side, top) => { const w = 0.08 + 0.32 * Math.sin(Math.PI * 0.5 * Math.min(1, f * 1.15)); const cup = side * side * 0.06 * f; return [f * L, (top ? 0.05 : -0.05) * (1 - f * 0.6) + cup, side * w]; };
    // linear colours: dark resinous brown at the base to a weathered tan edge, the very tip gilt
    const C = (f) => f > 0.9 ? [0.55, 0.36, 0.12] : [0.05 + 0.13 * f, 0.022 + 0.06 * f, 0.008 + 0.028 * f];
    for (let i = 0; i < segs; i++) {
      const f0 = i / segs, f1 = (i + 1) / segs;
      for (const top of [true, false]) {
        const a0 = P(f0, -1, top), b0 = P(f0, 1, top), a1 = P(f1, -1, top), b1 = P(f1, 1, top);
        if (top) { tri(a0, b0, b1, C(f0), C(f0), C(f1)); tri(a0, b1, a1, C(f0), C(f1), C(f1)); }
        else { tri(a0, b1, b0, C(f0), C(f1), C(f0)); tri(a0, a1, b1, C(f0), C(f1), C(f1)); }
      }
      for (const sd of [-1, 1]) { const t0 = P(f0, sd, true), t1 = P(f1, sd, true), u0 = P(f0, sd, false), u1 = P(f1, sd, false); if (sd > 0) { tri(t0, u0, u1, C(f0), C(f0), C(f1)); tri(t0, u1, t1, C(f0), C(f1), C(f1)); } else { tri(t0, u1, u0, C(f0), C(f1), C(f0)); tri(t0, t1, u1, C(f0), C(f1), C(f1)); } }
    }
    const t1 = P(1, -1, true), t2 = P(1, 1, true), u1 = P(1, -1, false), u2 = P(1, 1, false);
    tri(t1, u2, t2, C(1), C(1), C(1)); tri(t1, u1, u2, C(1), C(1), C(1));
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gg.computeVertexNormals(); return gg;
  })();
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 0.5 - t * 1.0;                                   // stem at the top, tip at the bottom
    const prof = Math.sin(Math.PI * (0.08 + t * 0.86)) * 0.34 + 0.05;     // the cone's swelling outline
    const len = 0.12 + 0.3 * Math.sin(Math.PI * (0.1 + t * 0.8));
    const s = scale.clone();
    s.scale(len, len * 0.9, len * 0.75);
    s.rotateZ(-0.55 - t * 0.35);                                           // stand out, angled toward the tip
    s.translate(prof * 0.45, 0, 0);
    s.rotateY(i * 2.39996); s.translate(0, y, 0);
    parts.push(s);
  }
  const core = new THREE.CylinderGeometry(0.07, 0.03, 1.0, 8).toNonIndexed(); const cc = new Float32Array(core.attributes.position.count * 3).fill(0.03); core.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const stem = new THREE.CylinderGeometry(0.025, 0.035, 0.14, 6).toNonIndexed(); stem.translate(0, 0.56, 0); const sc2 = new Float32Array(stem.attributes.position.count * 3).fill(0.06); stem.setAttribute('color', new THREE.BufferAttribute(sc2, 3));
  core.deleteAttribute('uv'); stem.deleteAttribute('uv');
  return mergeGeometries([...parts, core, stem], false);   // keeps the scales' colours (merge() drops them)
}

// Glass and metal ornaments pick up pinpoint reflections of the three nearest tree lights.
// (The environment map cannot show them: it is captured once, from elsewhere in the room.)
function withBulbGlints(mat, intensity) {
  const m = mat.clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlintI = { value: intensity.color }; sh.uniforms.uBulbR = { value: intensity.r }; sh.uniforms.uTreeEnv = { value: intensity.env }; sh.uniforms.uTreeEnvK = { value: intensity.envK };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aB1; attribute vec3 aB2; attribute vec3 aB3; varying vec3 vB1; varying vec3 vB2; varying vec3 vB3;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vB1 = (viewMatrix * modelMatrix * vec4(aB1, 1.0)).xyz; vB2 = (viewMatrix * modelMatrix * vec4(aB2, 1.0)).xyz; vB3 = (viewMatrix * modelMatrix * vec4(aB3, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uGlintI; uniform float uBulbR; uniform vec3 uTreeEnv; uniform float uTreeEnvK; varying vec3 vB1; varying vec3 vB2; varying vec3 vB3;
      // the mirror image of a small glowing bulb: as bright as the bulb, its size set by distance,
      // spread out (and dimmer) on rougher surfaces
      vec3 glint(vec3 L, vec3 P, vec3 N, vec3 V, float shin){
        vec3 d = L - P; float dd = max(dot(d, d), 1e-8); vec3 l = d * inversesqrt(dd);
        float nh = max(dot(N, normalize(l + V)), 0.0);
        float nImg = 8.0 * dd / (uBulbR * uBulbR);
        float n = min(nImg, shin);
        return uGlintI * pow(nh, n) * (n / nImg) * step(0.0, dot(N, l));
      }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 P = -vViewPosition, V = normalize(vViewPosition);
        float shin = clamp(2.0 / pow(max(material.roughness, 0.04), 4.0), 16.0, 6000.0);
        vec3 g = glint(vB1, P, normal, V, shin) + glint(vB2, P, normal, V, shin) + glint(vB3, P, normal, V, shin);
        reflectedLight.directSpecular += g * material.specularColor;
        // what a bauble really mirrors is the lit tree around it (warm-lit needles), not the night sky:
        // a soft warm surround, brighter toward the rim, blurrier on rough finishes
        float fr = pow(1.0 - max(dot(normal, V), 0.0), 3.0);
        vec3 tenv = uTreeEnv * uTreeEnvK * vec3(1.0, 1.05, 0.8);
        reflectedLight.indirectSpecular += tenv * material.specularColor * (0.55 + 0.9 * fr) * (1.0 - 0.45 * material.roughness);
        reflectedLight.indirectDiffuse += tenv * 0.35 * material.diffuseColor;
      }`);
  };
  m.customProgramCacheKey = () => 'glints-' + mat.uuid;
  return m;
}
function nearestBulbs(geo, list, lights) {
  const n = list.length, A = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 3)];
  const p = new THREE.Vector3();
  list.forEach((mtx, i) => {
    p.setFromMatrixPosition(mtx);
    const best = lights.map((l, j) => [p.distanceToSquared(l), j]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    best.forEach(([, j], k) => lights[j].toArray(A[k], i * 3));
  });
  const g = geo.clone();
  g.setAttribute('aB1', new THREE.InstancedBufferAttribute(A[0], 3));
  g.setAttribute('aB2', new THREE.InstancedBufferAttribute(A[1], 3));
  g.setAttribute('aB3', new THREE.InstancedBufferAttribute(A[2], 3));
  return g;
}
// random-normal sparkle for glitter bands
let glitterTex = null;
function glitterNormal() {
  if (glitterTex) return glitterTex;
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(77);
  for (let i = 0; i < N * N; i++) {
    const a = r() * Math.PI * 2, t = Math.sqrt(r()) * 0.75;
    const x = Math.cos(a) * t, y = Math.sin(a) * t, z = Math.sqrt(1 - t * t);
    d[i * 4] = (x * 0.5 + 0.5) * 255; d[i * 4 + 1] = (y * 0.5 + 0.5) * 255; d[i * 4 + 2] = (z * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
  }
  glitterTex = new THREE.DataTexture(d, N, N); glitterTex.wrapS = glitterTex.wrapT = THREE.RepeatWrapping;
  glitterTex.magFilter = THREE.NearestFilter; glitterTex.needsUpdate = true;
  return glitterTex;
}
// a mini light: a little glass torpedo with a filament glow, in a green plastic socket
function miniBulbGeometry(s) {
  const prof = [[0, 0], [0.62, 0.02], [0.92, 0.5], [0.98, 1.0], [0.86, 1.7], [0.55, 2.4], [0.18, 2.95], [0, 3.05]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  const g = new THREE.LatheGeometry(prof, 14);
  g.translate(0, 0.9 * s, 0);
  return g;
}
const bulbVert = /* glsl */`
  varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vC;
  uniform float uS;
  void main(){
    vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vC = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      vC = instanceColor;
    #endif
    vY = position.y / uS;
    vec4 mv = modelViewMatrix * p;
    vN = normalize(normalMatrix * n); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const bulbFrag = /* glsl */`
  varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vC;
  void main(){
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    // bright filament zone a third of the way up, glass edges a deeper amber
    float fil = exp(-pow((vY - 2.0) / 0.7, 2.0));
    float core = pow(ndv, 2.5) * (0.45 + 0.9 * fil);
    vec3 edge = vec3(1.0, 0.36, 0.06) * 0.6;
    vec3 c = vC * mix(edge, vec3(1.0, 0.7, 0.36), clamp(core, 0.0, 1.0)) * (0.45 + 2.6 * core);
    gl_FragColor = vec4(c, 1.0);
  }`;

// Glass, mercury and matte baubles with brass caps, teardrops, candy canes, pine cones,
// little gilt stars, gold bead garlands in swags, and the light string with its wire.
export function dressTree(tree, { seed = 3, count = 46, size = 0.035, bulbSize = 0.007, materials, bulbColor, canes = 0, cones = 0, drops = 0, stars = 0, garland = 0, beadSize = 0, beadMat, icicles = 0, glow = 0.6, bands = 0.35, envK = 0.055 }) {
  const r = rng(seed);
  const g = new THREE.Group();
  const all = tree.tips.slice().sort(() => r() - 0.5);
  let ti = 0;
  const take = () => all[ti++ % all.length];
  const o = new THREE.Object3D();
  // the tree's glow colour (the same object the finale animates) also lights what the ornaments mirror
  const glintParams = { color: bulbColor.clone().multiplyScalar(0.8), r: bulbSize * 1.1, env: tree.needleGlow || new THREE.Color(2.7, 1.6, 0.7), envK };
  const glintMats = new Map();
  const glintMat = (m) => { if (!glintMats.has(m)) glintMats.set(m, withBulbGlints(m, glintParams)); return glintMats.get(m); };
  if (tree.needleGlow) tree.needleGlow.copy(bulbColor).multiplyScalar(glow);
  const inst = (geo, mat, list, shadow = true, glints = true) => {
    if (!list.length) return null;
    if (glints) { geo = nearestBulbs(geo, list, tree.lights); mat = glintMat(mat); }
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = shadow; im.receiveShadow = true;
    g.add(im);
    return im;
  };
  // baubles
  const sphere = new THREE.SphereGeometry(1, 40, 28);
  const cap = new THREE.CylinderGeometry(0.2, 0.22, 0.24, 18, 1);
  cap.translate(0, 1.04, 0);
  const loop = new THREE.TorusGeometry(0.09, 0.025, 6, 16); loop.translate(0, 1.2, 0);
  const capGeo = merge([cap, loop]);
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0xc9a24f, metalness: 1, roughness: 0.3, clearcoat: 0.5 });
  const groups = materials.map(() => []);
  const capM = [];
  for (let i = 0; i < count; i++) {
    const t = take();
    const s = size * (0.7 + r() * 0.6);
    o.position.copy(t.pos).add(new THREE.Vector3(0, -s * 1.1, 0));
    o.rotation.set((r() - 0.5) * 0.1, r() * 6, (r() - 0.5) * 0.1); o.scale.setScalar(s); o.updateMatrix();
    groups[i % materials.length].push(o.matrix.clone());
    capM.push(o.matrix.clone());
  }
  materials.forEach((mat, k) => inst(sphere, mat, groups[k]));
  // a band of glitter round the middle of some baubles
  if (bands > 0) {
    const bandGeo = new THREE.TorusGeometry(0.985, 0.04, 8, 64); bandGeo.rotateX(Math.PI / 2); bandGeo.scale(1, 2.4, 1);
    const bl = [], bl2 = [];
    groups.forEach((list, k) => list.forEach((m, i) => { if ((i * 7 + k * 3) % 10 < bands * 10) ((i + k) % 2 ? bl : bl2).push(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, (i % 3 - 1) * 0.25, 0).multiply(new THREE.Matrix4().makeScale(1 - (i % 3 - 1) ** 2 * 0.03, 1, 1 - (i % 3 - 1) ** 2 * 0.03)))); }));
    const gn = glitterNormal();
    const glitGold = new THREE.MeshPhysicalMaterial({ color: 0xe8c06a, metalness: 1, roughness: 0.28, normalMap: gn, normalScale: new THREE.Vector2(1, 1) });
    const glitSilver = new THREE.MeshPhysicalMaterial({ color: 0xe6e9f0, metalness: 1, roughness: 0.25, normalMap: gn, normalScale: new THREE.Vector2(1, 1) });
    bandGeo.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 2 : 24); });
    inst(bandGeo, glitGold, bl, false); inst(bandGeo, glitSilver, bl2, false);
  }
  // teardrops (share the bauble materials)
  if (drops) {
    const prof = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24, y = 1 - t * 2.6; prof.push(new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.75 * (1 - t * 0.4) + 0.001, y)); }
    const drop = new THREE.LatheGeometry(prof, 32);
    const dl = materials.map(() => []);
    for (let i = 0; i < drops; i++) {
      const t = take(); const s = size * (0.8 + r() * 0.3);
      o.position.copy(t.pos).add(new THREE.Vector3(0, -s * 1.05, 0)); o.rotation.set(0, r() * 6, 0); o.scale.setScalar(s); o.updateMatrix();
      dl[(i + 1) % materials.length].push(o.matrix.clone()); capM.push(o.matrix.clone());
    }
    materials.forEach((mat, k) => inst(drop, mat, dl[k]));
  }
  inst(capGeo, capMat, capM);
  // candy canes hooked over branches
  if (canes) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3(0, -1 + t * 1.6, 0)); }
    for (let i = 1; i <= 14; i++) { const a = (i / 14) * Math.PI; pts.push(new THREE.Vector3(0.28 - Math.cos(a) * 0.28, 0.6 + Math.sin(a) * 0.28, 0)); }
    const caneGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.085, 12, false);
    const caneMat = new THREE.MeshPhysicalMaterial({ map: candyCaneTexture(), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
    const cl = [];
    for (let i = 0; i < canes; i++) {
      const t = take(); const s = size * 1.5;
      o.position.copy(t.pos).add(new THREE.Vector3(0, -s * 0.55, 0)); o.rotation.set(0, Math.atan2(-t.out.z, t.out.x) + Math.PI / 2 + (r() - 0.5) * 0.6, (r() - 0.5) * 0.2); o.scale.setScalar(s); o.updateMatrix();
      cl.push(o.matrix.clone());
    }
    inst(caneGeo, caneMat, cl);
  }
  if (cones) {
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82 });
    const cl = [];
    for (let i = 0; i < cones; i++) {
      const t = take(); const s = size * 1.6;
      o.position.copy(t.pos).add(new THREE.Vector3(0, -s * 0.6, 0)); o.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3); o.scale.setScalar(s); o.updateMatrix();
      cl.push(o.matrix.clone());
    }
    inst(pineConeGeometry(), coneMat, cl);
  }
  if (stars) {
    const sg = facetedStar(0.9, 0.38, 0.22);
    const sl = [];
    for (let i = 0; i < stars; i++) {
      const t = take(); const s = size * 1.1;
      o.position.copy(t.pos).add(new THREE.Vector3(0, -s * 0.9, 0)); o.rotation.set(0, Math.atan2(-t.out.z, t.out.x) + Math.PI / 2 + (r() - 0.5) * 1.2, 0); o.scale.setScalar(s); o.updateMatrix();
      sl.push(o.matrix.clone());
    }
    inst(sg, new THREE.MeshPhysicalMaterial({ color: 0xe0b45c, metalness: 1, roughness: 0.16, clearcoat: 0.6 }), sl);
  }
  // clear glass icicles with a spiral twist
  if (icicles) {
    const prof = [];
    for (let i = 0; i <= 30; i++) { const t = i / 30; prof.push(new THREE.Vector2(0.12 * Math.pow(1 - t, 1.3) + 0.004, -t * 2.6)); }
    const ig = new THREE.LatheGeometry(prof, 12);
    const ip = ig.attributes.position;
    for (let i = 0; i < ip.count; i++) {
      const x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z);
      const k = 1 + 0.22 * Math.sin(a * 3 + y * 9);
      ip.setXYZ(i, Math.cos(a) * rr * k, y, Math.sin(a) * rr * k);
    }
    ig.computeVertexNormals();
    const hook = new THREE.TorusGeometry(0.05, 0.012, 6, 12); hook.translate(0, 0.05, 0);
    const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe8f2, metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.82, envMapIntensity: 1.5 });
    const il = [];
    for (let i = 0; i < icicles; i++) {
      const t = take(); const s = size * (1.1 + r() * 0.5);
      o.position.copy(t.pos).add(new THREE.Vector3(0, -s * 0.1, 0)); o.rotation.set((r() - 0.5) * 0.08, r() * 6, (r() - 0.5) * 0.08); o.scale.setScalar(s); o.updateMatrix();
      il.push(o.matrix.clone());
    }
    inst(merge([ig, hook]), iceMat, il, false);
  }
  // gold bead garland: swags draped around the tree in tiers
  if (garland && beadSize) {
    const bl = [];
    const { surf, y0, y1 } = tree;
    for (let k = 0; k < garland; k++) {
      const tH = 0.14 + (k / garland) * 0.66;
      const yT = y0 + tH * (y1 - y0);
      const nS = Math.max(4, Math.round(9 - tH * 5));
      const off = k * 0.9;
      for (let j = 0; j < nS; j++) {
        const a0 = off + (j / nS) * Math.PI * 2, a1 = off + ((j + 1) / nS) * Math.PI * 2;
        const sag = surf(yT, a0) * 0.22;
        const approx = surf(yT, a0) * (a1 - a0);
        const nb = Math.round(approx / (beadSize * 2.3));
        for (let b = 0; b < nb; b++) {
          const f = b / nb, a = a0 + (a1 - a0) * f;
          const y = yT - sag * Math.sin(Math.PI * f) + (f - 0.5) * 0.0;
          const rr = surf(y, a) * 0.87; // nestled into the boughs: at 0.93 the swags hung in the gaps between whorls
          o.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); o.rotation.set(0, 0, 0); o.scale.setScalar(beadSize); o.updateMatrix();
          bl.push(o.matrix.clone());
        }
      }
    }
    inst(new THREE.SphereGeometry(1, 12, 8), beadMat || capMat, bl, false);
  }

  // mini lights: glass torpedoes with a filament glow, in green sockets, pointing out and up from the wire
  const bulbMat = new THREE.ShaderMaterial({ vertexShader: bulbVert, fragmentShader: bulbFrag, uniforms: { uS: { value: bulbSize } } });
  const bulbs = new THREE.InstancedMesh(miniBulbGeometry(bulbSize), bulbMat, tree.lights.length);
  const sock = new THREE.CylinderGeometry(bulbSize * 0.78, bulbSize * 0.62, bulbSize * 1.0, 10); sock.translate(0, bulbSize * 0.45, 0);
  const sockMat = new THREE.MeshPhysicalMaterial({ color: 0x0c2a14, roughness: 0.35, clearcoat: 0.4 });
  const sockets = new THREE.InstancedMesh(sock, sockMat, tree.lights.length);
  const q = new THREE.Quaternion(), dir = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  tree.lights.forEach((p, i) => {
    dir.set(p.x, 0, p.z).normalize().multiplyScalar(0.8 + r() * 0.5).add(new THREE.Vector3((r() - 0.5) * 0.8, 0.5 + r() * 0.9, (r() - 0.5) * 0.8)).normalize();
    q.setFromUnitVectors(Y, dir);
    const m = new THREE.Matrix4().compose(p, q, one);
    bulbs.setMatrixAt(i, m); sockets.setMatrixAt(i, m); bulbs.setColorAt(i, bulbColor);
  });
  sockets.castShadow = false; sockets.receiveShadow = true;
  g.add(bulbs, sockets);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tree.lights), tree.lights.length * 3, bulbSize * 0.12, 3, false), new THREE.MeshStandardMaterial({ color: 0x0b1a0d, roughness: 0.6 }));
  g.add(wire);
  return { group: g, bulbs };
}

export function starGeometry(outer = 0.1, inner = 0.042, depth = 0.025) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? inner : outer;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: outer * 0.06, bevelSegments: 4 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

// Stylised but dense snow-laden pine for the village outskirts: stacked drooping skirts with snow on top.
export function snowyPineGeometry(seed = 1, H = 6, R = 2) {
  const r = rng(seed);
  const green = [], snow = [];
  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const y = H * (0.12 + t * 0.78);
    const rad = R * (1 - t) * (0.95 + r() * 0.15) + 0.15;
    const h = H * 0.2;
    const g = new THREE.ConeGeometry(rad, h, 28, 3, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), yy = p.getY(k);
      const a = Math.atan2(z, x);
      const jag = 1 + 0.12 * Math.sin(a * 9 + i) + 0.06 * Math.sin(a * 23 + i * 3);
      const rim = yy < -h * 0.45 ? jag : 1 + (jag - 1) * 0.4;
      p.setXYZ(k, x * rim, yy - (yy < -h * 0.45 ? 0.08 * Math.sin(a * 9) : 0), z * rim);
    }
    g.computeVertexNormals();
    g.translate(0, y, 0);
    green.push(g);
    const sg = new THREE.ConeGeometry(rad * 0.93, h * 0.62, 28, 2, true);
    const sp = sg.attributes.position;
    for (let k = 0; k < sp.count; k++) {
      const x = sp.getX(k), z = sp.getZ(k), yy = sp.getY(k);
      const a = Math.atan2(z, x);
      const jag = 1 + 0.1 * Math.sin(a * 9 + i) + 0.05 * Math.sin(a * 17 + i * 2);
      sp.setXYZ(k, x * jag, yy, z * jag);
    }
    sg.computeVertexNormals();
    sg.translate(0, y + h * 0.22, 0);
    snow.push(sg);
  }
  const trunk = new THREE.CylinderGeometry(0.08, 0.16, H * 0.3, 8);
  trunk.translate(0, H * 0.15, 0);
  green.push(trunk);
  return { green: merge(green), snow: merge(snow) };
}
