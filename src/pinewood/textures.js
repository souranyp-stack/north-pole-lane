// Procedural PBR textures: every map (colour, roughness, normal) is computed here from noise.
// No image files are loaded anywhere in the project.
import * as THREE from 'three';
import { Noise, rng, hash2, cellular, smooth, clamp, lerp } from './util.js';

let ANISO = 8;
export function setAnisotropy(a) { ANISO = a; }

function dataTex(data, w, h, srgb) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function heightToNormal(hgt, w, h, strength) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = (x - 1 + w) % w, xr = (x + 1) % w, yd = (y - 1 + h) % h, yu = (y + 1) % h;
    const dx = (hgt[y * w + xr] - hgt[y * w + xl]) * strength;
    const dy = (hgt[yu * w + x] - hgt[yd * w + x]) * strength;
    let nx = -dx, ny = -dy, nz = 1;
    const l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4;
    out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  return out;
}

// fn(u, v, o) writes o.r o.g o.b (sRGB 0..1), o.h (height), o.ro (roughness), o.e (emissive 0..1, optional).
function buildSet(w, h, fn, { normal = 3, emissive = false } = {}) {
  const alb = new Uint8Array(w * h * 4), rough = new Uint8Array(w * h * 4), hgt = new Float32Array(w * h);
  const em = emissive ? new Uint8Array(w * h * 4) : null;
  const o = { r: 0, g: 0, b: 0, h: 0, ro: 0.5, e: 0, er: 1, eg: 0.4, eb: 0.1 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o.h = 0; o.ro = 0.5; o.e = 0;
    fn(x / w, y / h, o, x, y);
    const i = (y * w + x) * 4;
    alb[i] = clamp(o.r, 0, 1) * 255; alb[i + 1] = clamp(o.g, 0, 1) * 255; alb[i + 2] = clamp(o.b, 0, 1) * 255; alb[i + 3] = 255;
    const ro = clamp(o.ro, 0.02, 1) * 255;
    rough[i] = ro; rough[i + 1] = ro; rough[i + 2] = 0; rough[i + 3] = 255;
    hgt[y * w + x] = o.h;
    if (em) { const e = clamp(o.e, 0, 1); em[i] = e * o.er * 255; em[i + 1] = e * o.eg * 255; em[i + 2] = e * o.eb * 255; em[i + 3] = 255; }
  }
  const set = {
    map: dataTex(alb, w, h, true),
    roughnessMap: dataTex(rough, w, h, false),
    normalMap: dataTex(heightToNormal(hgt, w, h, normal * w / 512), w, h, false),
  };
  if (em) set.emissiveMap = dataTex(em, w, h, true);
  return set;
}

export function repeatSet(set, rx, ry) {
  const out = {};
  for (const k of Object.keys(set)) { const t = set[k].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; out[k] = t; }
  return out;
}

const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------------------------------------------------------- wood
// Planked wood with growth rings, fibres, pores, seams, wear and a few honest marks.
export function woodSet({ size = 1024, aspect = 1, boards = 4, joints = 0, seed = 3, light = 0xc89a64, dark = 0x7a4d28,
  ringFreq = 9, gap = 0.006, wear = 0.3, stains = 0, scratches = 0, warpAmt = 2.5, ringContrast = 1 } = {}) {
  const N = new Noise(seed), N2 = new Noise(seed + 11);
  const L = hex(light), D = hex(dark);
  const w = size, h = Math.round(size / aspect);
  const r = rng(seed);
  const stainList = [...Array(stains)].map(() => ({ x: 0.2 + r() * 0.6, y: 0.2 + r() * 0.6, rad: 0.03 + r() * 0.03 }));
  const scr = [...Array(scratches)].map(() => ({ x: r(), y: r(), a: (r() - 0.5) * 0.6, len: 0.02 + r() * 0.08 }));
  return buildSet(w, h, (u, v, o) => {
    const bi = Math.floor(v * boards);
    const vb = v * boards - bi;
    const bs = hash2(bi, 0, seed);
    let seg = 0, uu = u;
    if (joints > 0) {
      const off = hash2(bi, 3, seed);
      seg = Math.floor(u * joints + off);
      uu = u * joints + off - seg;
    }
    const sid = bi * 31 + seg;
    const ox = hash2(sid, 1, seed) * 50, oy = hash2(sid, 2, seed);
    const warp = N.fbm(u * 3 + ox, vb * 1.2 + oy * 4, 4, 64, 64) * 2.2 + N2.fbm(u * 12 + ox, vb * 3, 3, 256, 256) * 0.25;
    const g = (vb * 0.8 + oy * 3) * ringFreq * (0.7 + hash2(sid, 9, seed) * 0.6) + warp * warpAmt;
    const ring = g - Math.floor(g);
    const late = smooth(0.3, 0.88, ring) * (1 - smooth(0.9, 1.0, ring)) * 0.8 + smooth(0.86, 0.97, ring) * (1 - smooth(0.97, 1.0, ring)) * 0.35;
    const fibre = N.n2(u * 900 + ox, vb * 14, 4096, 256) * 0.5 + N2.n2(u * 300 + ox, vb * 40, 4096, 256) * 0.5 + N.n2(u * 60 + ox, vb * 6, 4096, 256) * 0.6;
    const pore = Math.max(0, N2.n2(u * 1400 + ox * 3, vb * 90 + oy * 9, 4096, 4096) - 0.2) * 2.4 * (0.4 + late);
    const tone = (hash2(sid, 5, seed) - 0.5) * 0.22 + N.fbm(u * 1.5 + ox, vb * 0.7, 3, 64, 64) * 0.18;
    let t = clamp(0.22 + late * 0.38 * ringContrast + fibre * 0.16 + tone + pore * 0.2, 0, 1);
    let c = mix3(L, D, t);
    // edge darkening of each board (oil collects in the seam)
    const edge = Math.min(vb, 1 - vb) * boards;
    const seam = smooth(gap * boards * 2.5, 0, Math.min(vb, 1 - vb) / boards * boards);
    let jointSeam = 0;
    if (joints > 0) jointSeam = smooth(0.004 * joints, 0, Math.min(uu, 1 - uu) / joints);
    const sm = Math.max(seam, jointSeam);
    c = mix3(c, [c[0] * 0.25, c[1] * 0.2, c[2] * 0.16], sm);
    // wear: lighter, smoother patches in the middle
    const wp = smooth(0.1, 0.7, N.fbm(u * 2 + 9, v * 2, 3, 64, 64) * 0.5 + 0.5) * wear;
    c = mix3(c, mix3(c, [1, 0.92, 0.8], 0.25), wp * 0.4);
    let ro = 0.36 + pore * 0.25 + late * 0.06 - wp * 0.1 + sm * 0.5;
    let hh = -pore * 0.35 - late * 0.12 + fibre * 0.05 - sm * 1.5;
    // coffee ring stains
    for (const s of stainList) {
      const d = Math.hypot((u - s.x) * aspect, v - s.y);
      const ringS = Math.exp(-Math.pow((d - s.rad) / 0.0016, 2)) * 0.5 + smooth(s.rad, s.rad * 0.6, d) * 0.08;
      c = mix3(c, [c[0] * 0.55, c[1] * 0.45, c[2] * 0.35], ringS);
    }
    for (const s of scr) {
      const dx = (u - s.x) * aspect, dy = v - s.y;
      const along = dx * Math.cos(s.a) + dy * Math.sin(s.a), across = -dx * Math.sin(s.a) + dy * Math.cos(s.a);
      if (Math.abs(along) < s.len && Math.abs(across) < 0.0009) { c = mix3(c, [1, 0.9, 0.78], 0.25); ro += 0.15; hh -= 0.25; }
    }
    o.r = c[0]; o.g = c[1]; o.b = c[2]; o.ro = ro; o.h = hh;
    void edge;
  }, { normal: 2.2 });
}

// ---------------------------------------------------------------- plaster
export function plasterSet({ size = 512, seed = 5, base = 0xe8dcc4, var: vr = 0.06 } = {}) {
  const N = new Noise(seed);
  const B = hex(base);
  return buildSet(size, size, (u, v, o) => {
    const m = N.fbm(u * 4, v * 4, 5, 4, 4);
    const tr = N.ridged(u * 3 + 5, v * 5, 4, 3, 5);
    const fine = N.n2(u * 120, v * 120, 120, 120);
    const k = 1 + m * vr * 2 - tr * vr * 0.6 + fine * 0.02;
    o.r = B[0] * k; o.g = B[1] * k; o.b = B[2] * k;
    o.h = m * 0.5 + tr * 0.6 + fine * 0.15;
    o.ro = 0.86 + m * 0.05;
  }, { normal: 1.4 });
}

// ---------------------------------------------------------------- bricks
export function brickSet({ size = 1024, rows = 16, cols = 4, seed = 7, soot = 0, palette = [0x8e3b26, 0x9c4a2d, 0x7a3220, 0xa45a3a, 0x6e2f22], mortar = 0xb9ab95 } = {}) {
  const N = new Noise(seed), N2 = new Noise(seed + 3);
  const P = palette.map(hex), M = hex(mortar);
  return buildSet(size, size, (u, v, o) => {
    const ry = v * rows, row = Math.floor(ry), fy = ry - row;
    const off = (row % 2) * 0.5;
    const rx = u * cols + off, col = Math.floor(rx), fx = rx - col;
    const cid = ((col % cols) + cols) % cols;
    const hb = hash2(cid, row, seed);
    const mw = 0.07, mh = 0.13;
    const nEdge = N.n2(u * 90, v * 90, 90, 90) * 0.04;
    const dx = Math.min(fx, 1 - fx) / mw, dy = Math.min(fy, 1 - fy) / mh;
    const inside = smooth(0.75, 1.25, Math.min(dx, dy) + nEdge * 3.5);
    let c = P[Math.floor(hb * P.length)];
    const sp = N2.fbm(u * 40, v * 40, 3, 40, 40);
    c = mix3(c, [c[0] * 0.7, c[1] * 0.68, c[2] * 0.66], smooth(-0.2, 0.4, sp) * 0.5);
    c = mix3(c, [0.85, 0.75, 0.62], Math.max(0, N.n2(u * 200, v * 200, 200, 200)) * 0.25);
    const sootK = soot * smooth(0.2, 1, v + N.fbm(u * 3, v * 2, 3, 3, 2) * 0.4);
    c = mix3(c, [0.06, 0.05, 0.045], sootK * 0.8);
    const mc = mix3(M, [0.08, 0.07, 0.06], sootK * 0.7);
    const col3 = mix3(mc, c, inside);
    o.r = col3[0]; o.g = col3[1]; o.b = col3[2];
    o.h = inside * 0.9 + sp * 0.15 * inside + N.n2(u * 300, v * 300, 300, 300) * 0.05;
    o.ro = lerp(0.95, 0.78, inside);
  }, { normal: 2.2 });
}

// ---------------------------------------------------------------- snow
// Soft drifts plus sparse ice crystals with very low roughness so they glint under the lamps.
export function snowSet({ size = 1024, seed = 9 } = {}) {
  const N = new Noise(seed), N2 = new Noise(seed + 1);
  return buildSet(size, size, (u, v, o, x, y) => {
    const d = N.fbm(u * 3, v * 3, 5, 3, 3);
    const g = N2.fbm(u * 60, v * 60, 3, 60, 60);
    const cav = smooth(0.1, -0.3, d);
    o.r = 0.9 - cav * 0.08; o.g = 0.93 - cav * 0.05; o.b = 0.98;
    const sp = hash2(x, y, seed) > 0.9965 ? 1 : 0;
    o.ro = 0.62 + g * 0.1 - sp * 0.55;
    o.h = d * 1.2 + g * 0.25 + sp * 0.4;
  }, { normal: 1.6 });
}

// ---------------------------------------------------------------- cobbles under snow
export function cobbleSet({ size = 1024, n = 22, seed = 13 } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    const [f1, f2, id] = cellular(u, v, n, n, seed, 0.75);
    const edge = f2 - f1;
    const stone = smooth(0.04, 0.16, edge);
    const tone = hash2(id, 1, seed);
    let c = mix3([0.30, 0.29, 0.28], [0.45, 0.42, 0.38], tone);
    c = mix3(c, [c[0] * 0.7, c[1] * 0.7, c[2] * 0.72], smooth(0, 0.6, N.fbm(u * 30, v * 30, 3, 30, 30)));
    // snow packs into the joints first, then drifts in soft patches the stones' crowns poke through
    const drift = N.fbm(u * 6, v * 6, 5, 6, 6) + N.n2(u * 40, v * 40, 40, 40) * 0.12;
    const snowAmt = smooth(0.0, 0.4, drift + 0.17);
    const crown = smooth(0.08, 0.3, edge);
    const inGap = 1 - stone;
    const s = clamp(inGap * (0.65 + 0.35 * snowAmt) + snowAmt * (1 - crown * 0.75) * 0.8, 0, 1);
    c = mix3(c, [0.88, 0.91, 0.97], s);
    o.r = c[0]; o.g = c[1]; o.b = c[2];
    o.ro = lerp(0.28, 0.7, s);
    o.h = stone * (0.6 + Math.sqrt(Math.max(0, edge)) * 1.2) + s * 0.4;
  }, { normal: 3 });
}

// ---------------------------------------------------------------- knit (stockings)
export function knitSet({ w = 512, h = 1024, cols = 24, rows = 64, seed = 4, stripes = [[0, 0.62, 0x9e1b1f], [0.62, 0.7, 0xf2ead8], [0.7, 0.78, 0x1f5b3a], [0.78, 1, 0xf2ead8]] } = {}) {
  const S = stripes.map(([a, b, c]) => [a, b, hex(c)]);
  const N = new Noise(seed);
  return buildSet(w, h, (u, v, o) => {
    const cx = u * cols, cy = v * rows;
    const fx = cx - Math.floor(cx), fy = cy - Math.floor(cy);
    // V-stitch: two leaning loops per cell
    const side = fx < 0.5 ? fx * 2 : (1 - fx) * 2;
    const lean = Math.abs(side - (1 - fy) * 0.9);
    const loop = smooth(0.45, 0.05, lean) * smooth(0, 0.15, fy) * smooth(1, 0.85, fy);
    let c = S.find(([a, b]) => v >= a && v < b)?.[2] || S[0][2];
    // snowflake band motif in the cream stripe
    const k = 0.75 + loop * 0.35 + N.n2(u * 200, v * 300, 200, 300) * 0.05;
    o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k;
    o.h = loop + N.n2(u * 400, v * 600, 400, 600) * 0.1;
    o.ro = 0.95;
  }, { normal: 5 });
}

// ---------------------------------------------------------------- cloth / bookcloth
export function clothSet({ size = 512, threads = 160, seed = 21 } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    const a = Math.sin(u * threads * Math.PI * 2), b = Math.sin(v * threads * Math.PI * 2);
    const weave = (a * 0.5 + 0.5) * (b > 0 ? 1 : 0.6) + (b * 0.5 + 0.5) * (a > 0 ? 0.6 : 1);
    const m = N.fbm(u * 6, v * 6, 4, 6, 6);
    const k = 0.85 + weave * 0.08 + m * 0.08;
    o.r = k; o.g = k; o.b = k;
    o.h = weave * 0.4 + m * 0.3;
    o.ro = 0.8 - m * 0.1;
  }, { normal: 2 });
}

// ---------------------------------------------------------------- bark
export function barkSet({ size = 512, seed = 17, base = 0x4a3426 } = {}) {
  const N = new Noise(seed);
  const B = hex(base);
  return buildSet(size, size, (u, v, o) => {
    const r1 = N.ridged(u * 10, v * 2, 5, 10, 2);
    const k = 0.45 + r1 * 0.75;
    o.r = B[0] * k; o.g = B[1] * k; o.b = B[2] * k;
    o.h = r1 * 1.5;
    o.ro = 0.92;
  }, { normal: 4 });
}

// ---------------------------------------------------------------- painted wood (tinted by material colour)
export function paintSet({ size = 512, seed = 23 } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    const brush = N.n2(u * 4, v * 160, 4, 160) * 0.5 + N.n2(u * 9, v * 400, 9, 400) * 0.3;
    const m = N.fbm(u * 5, v * 5, 4, 5, 5);
    const chip = smooth(0.5, 0.56, N.fbm(u * 14 + 3, v * 14, 4, 14, 14));
    const k = 0.9 + brush * 0.035 + m * 0.04;
    o.r = lerp(k, 0.55, chip); o.g = lerp(k, 0.42, chip); o.b = lerp(k, 0.3, chip);
    o.h = brush * 0.07 + m * 0.05 - chip * 0.5;
    o.ro = 0.42 + m * 0.08 + brush * 0.04 + chip * 0.3;
  }, { normal: 1.1 });
}

// ---------------------------------------------------------------- brushed metal roughness and micro normal
export function brushedSet({ size = 512, seed = 29 } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    const s = N.n2(u * 2, v * 700, 2, 700) * 0.6 + N.n2(u * 5, v * 1500, 5, 1500) * 0.4;
    const sm = N.fbm(u * 6, v * 6, 4, 6, 6);
    const k = 0.92 + sm * 0.06;
    o.r = k; o.g = k; o.b = k;
    o.h = s * 0.4;
    o.ro = 0.22 + s * 0.06 + Math.max(0, sm) * 0.18;
  }, { normal: 0.8 });
}

// ---------------------------------------------------------------- log end grain with embers
export function endGrainSet({ size = 512, seed = 31, burning = false } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    const x = u - 0.5, y = v - 0.5;
    const r = Math.hypot(x, y) * 2 + N.fbm(u * 4, v * 4, 4, 4, 4) * 0.08;
    const rings = 0.5 + 0.5 * Math.sin(r * 70);
    const crack = smooth(0.06, 0, Math.abs(N.n2(Math.atan2(y, x) * 2 + 10, r * 3, 256, 256)));
    let c = mix3([0.62, 0.48, 0.32], [0.48, 0.34, 0.2], rings);
    const bark = smooth(0.9, 0.96, r);
    c = mix3(c, [0.15, 0.1, 0.07], bark);
    if (burning) {
      const char = smooth(0.2, 0.9, r + N.fbm(u * 8, v * 8, 3, 8, 8) * 0.4);
      c = mix3(c, [0.05, 0.04, 0.035], char);
      o.e = smooth(0.15, 0.55, N.fbm(u * 18, v * 18, 4, 18, 18) + crack * 0.6) * char;
      o.er = 1; o.eg = 0.32; o.eb = 0.06;
    }
    c = mix3(c, [0.1, 0.07, 0.05], crack);
    o.r = c[0]; o.g = c[1]; o.b = c[2];
    o.h = rings * 0.2 - crack * 1.2 - bark * 0.3;
    o.ro = 0.85;
  }, { normal: 3, emissive: burning });
}

// ---------------------------------------------------------------- canvas textures: paper patterns, labels, sky
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function giftPaper(kind, seed = 1) {
  const r = rng(seed);
  const palettes = {
    stripes: ['#8c1c1f', '#f1e6d2'], dots: ['#1f4d36', '#e9d9b0'], plaid: ['#7d1418', '#163d2b'],
    stars: ['#14284a', '#d9b25a'], kraft: ['#a07a52', '#f4ead7'],
  };
  const [a, b] = palettes[kind];
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b; g.strokeStyle = b;
    if (kind === 'stripes') { g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); for (let i = -w; i < w; i += 46) g.fillRect(i, -w, 16, 2 * w); g.restore(); }
    if (kind === 'dots') for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 64 + (y % 2) * 32 + 16, y * 64 + 32, 9, 0, 7); g.fill(); }
    if (kind === 'plaid') { g.globalAlpha = 0.5; for (let i = 0; i < w; i += 64) { g.fillRect(i, 0, 22, h); g.fillRect(0, i, w, 22); } g.globalAlpha = 0.6; g.fillStyle = '#d4b26a'; for (let i = 32; i < w; i += 64) { g.fillRect(i, 0, 3, h); g.fillRect(0, i, w, 3); } }
    if (kind === 'stars') { g.font = '40px Georgia'; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) g.fillText('★', x * 74 + (y % 2) * 37 + 6, y * 74 + 50); }
    if (kind === 'kraft') { for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(60,40,20,${r() * 0.08})`; g.fillRect(r() * w, r() * h, 2, 2); } g.strokeStyle = '#7a1c1c'; g.lineWidth = 3; for (let y = 30; y < h; y += 90) for (let x = 30; x < w; x += 90) { g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.moveTo(x, y - 10); g.lineTo(x, y + 10); g.stroke(); } }
    // paper fibres and slight crease shading
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.04})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
  });
}

// Text label with a matching height-derived normal map, so letters read as engraved or embossed.
export function labelTextures({ w = 1024, h = 256, bg = '#1d3b2c', fg = '#d8b25c', lines = [], border = true, emboss = 1 }) {
  const draw = (g, ww, hh, mode) => {
    g.fillStyle = mode === 'h' ? '#000' : bg; g.fillRect(0, 0, ww, hh);
    g.fillStyle = mode === 'h' ? '#fff' : fg; g.strokeStyle = g.fillStyle;
    if (border) { g.lineWidth = hh * 0.025; g.strokeRect(hh * 0.06, hh * 0.06, ww - hh * 0.12, hh - hh * 0.12); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of lines) {
      g.font = `${l.italic ? 'italic ' : ''}${l.weight || 600} ${l.size * hh}px ${l.font || 'Didot, "Bodoni 72", Georgia, serif'}`;
      if (l.spacing) g.letterSpacing = `${l.spacing}px`;
      g.fillText(l.text, ww / 2, l.y * hh);
    }
  };
  const map = canvasTex(w, h, (g, ww, hh) => draw(g, ww, hh, 'c'));
  // height -> normal
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h, 'h');
  g.filter = 'blur(1.5px)'; g.drawImage(c, 0, 0); g.filter = 'none';
  const img = g.getImageData(0, 0, w, h).data;
  const hgt = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) hgt[i] = img[i * 4] / 255;
  // flip rows: canvas is top-down, DataTexture is bottom-up
  const flipped = new Float32Array(w * h);
  for (let y = 0; y < h; y++) flipped.set(hgt.subarray((h - 1 - y) * w, (h - y) * w), y * w);
  const nrm = dataTex(heightToNormal(flipped, w, h, 6 * emboss), w, h, false);
  map.wrapS = map.wrapT = nrm.wrapS = nrm.wrapT = THREE.ClampToEdgeWrapping;
  // metallic mask for gilt letters (blue channel = metalness in three)
  const mt = canvasTex(w, h, (gg, ww, hh) => { draw(gg, ww, hh, 'h'); }, false);
  mt.wrapS = mt.wrapT = THREE.ClampToEdgeWrapping;
  return { map, normalMap: nrm, mask: mt };
}

// Night sky inside the globe: deep blue gradient, a few stars, a soft moon halo. Equirectangular.
export function skyTexture(seed = 99) {
  const r = rng(seed);
  return canvasTex(4096, 2048, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#02040b'); grd.addColorStop(0.3, '#071228'); grd.addColorStop(0.52, '#18284a'); grd.addColorStop(0.62, '#2b3858'); grd.addColorStop(0.75, '#1a2540'); grd.addColorStop(1, '#0c1222');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const y = Math.pow(r(), 1.4) * h * 0.56, x = r() * w, s = r();
      g.fillStyle = `rgba(${200 + s * 55},${210 + s * 45},255,${0.15 + s * s * 0.85})`;
      g.beginPath(); g.arc(x, y, 0.5 + s * s * 1.6, 0, 7); g.fill();
    }
  });
}

// Outside view for the workshop's back window: snowy rooftops at night (painted, far away).
export function nightBackdrop(seed = 7, { far = false } = {}) {
  const r = rng(seed);
  return canvasTex(2048, 1024, (g, w, h) => {
    if (far) {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#04070f'); grd.addColorStop(0.5, '#0f1a30'); grd.addColorStop(0.8, '#24314d'); grd.addColorStop(1, '#2e3a55');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(220,230,255,${r() * 0.5})`; g.fillRect(r() * w, r() * h * 0.45, 1.5, 1.5); }
    } else g.clearRect(0, 0, w, h);
    const ground = far ? h * 0.8 : h - 30;
    // pines between houses
    const pine = (x, y, s, col) => {
      g.fillStyle = col;
      for (let k = 0; k < 5; k++) { const yy = y - k * s * 0.22, ww = s * (0.5 - k * 0.08); g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - s * 0.38); g.lineTo(x + ww, yy); g.closePath(); g.fill(); }
      g.fillStyle = far ? 'rgba(170,185,215,0.5)' : 'rgba(200,210,235,0.75)';
      for (let k = 0; k < 5; k++) { const yy = y - k * s * 0.22, ww = s * (0.5 - k * 0.08); g.beginPath(); g.moveTo(x - ww * 0.7, yy - s * 0.08); g.lineTo(x, yy - s * 0.38); g.lineTo(x + ww * 0.4, yy - s * 0.12); g.closePath(); g.fill(); }
    };
    let x = far ? -20 : -60;
    while (x < w) {
      const sc = far ? 0.5 + r() * 0.25 : 0.9 + r() * 0.4;
      const bw = (150 + r() * 170) * sc, bh = (240 + r() * 220) * sc, top = ground - bh, pitch = (70 + r() * 60) * sc;
      const shade = far ? [34, 40, 60] : [16, 17, 26];
      const wall = `rgb(${shade[0] + r() * 8},${shade[1] + r() * 8},${shade[2] + r() * 10})`;
      g.fillStyle = wall; g.fillRect(x, top, bw, bh);
      g.beginPath(); g.moveTo(x - 10 * sc, top); g.lineTo(x + bw / 2, top - pitch); g.lineTo(x + bw + 10 * sc, top); g.closePath(); g.fill();
      // chimney with a wisp of smoke
      if (r() < 0.7) {
        const cx = x + bw * (0.2 + r() * 0.5), cy = top - pitch * 0.55;
        g.fillRect(cx, cy - 40 * sc, 22 * sc, 46 * sc);
        for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(150,160,185,${0.05 - k * 0.003})`; g.beginPath(); g.arc(cx + 11 * sc + Math.sin(k * 0.7) * 10 * sc + k * 5 * sc, cy - 50 * sc - k * 16 * sc, (10 + k * 3) * sc, 0, 7); g.fill(); }
      }
      // snow on the roof: a thick cap with a soft, lumpy lower edge
      g.fillStyle = far ? 'rgba(175,190,220,0.8)' : 'rgba(205,214,236,0.92)';
      g.beginPath(); g.moveTo(x - 13 * sc, top + 3); g.lineTo(x + bw / 2, top - pitch - 4 * sc); g.lineTo(x + bw + 13 * sc, top + 3);
      for (let k = 12; k >= 0; k--) { const f = k / 12, xx = x - 8 * sc + f * (bw + 16 * sc), yy = top - pitch * (1 - Math.abs(f - 0.5) * 2) + (9 + r() * 7) * sc; g.lineTo(xx, yy); }
      g.closePath(); g.fill();
      // windows: warm glass with mullions, some curtained, some dark
      const rows = Math.max(1, Math.floor((bh - 70 * sc) / (78 * sc))), cols = Math.max(1, Math.floor((bw - 30 * sc) / (58 * sc)));
      for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
        const wx = x + 22 * sc + cx * ((bw - 44 * sc) / cols) + 6 * sc, wy = top + 30 * sc + ry * 78 * sc, ww = 26 * sc, wh = 38 * sc;
        const lit = r() < 0.55;
        if (lit) {
          const gl = g.createRadialGradient(wx + ww / 2, wy + wh / 2, 2, wx + ww / 2, wy + wh / 2, ww * 1.6);
          gl.addColorStop(0, 'rgba(255,170,80,0.35)'); gl.addColorStop(1, 'rgba(255,170,80,0)');
          g.fillStyle = gl; g.fillRect(wx - ww, wy - wh, ww * 3, wh * 3);
          const gr = g.createLinearGradient(0, wy, 0, wy + wh);
          gr.addColorStop(0, `rgb(255,${200 + r() * 30},${120 + r() * 40})`); gr.addColorStop(1, `rgb(235,${140 + r() * 30},${60 + r() * 30})`);
          g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
          if (r() < 0.5) { g.fillStyle = 'rgba(150,40,30,0.55)'; g.fillRect(wx, wy, ww * 0.22, wh); g.fillRect(wx + ww * 0.78, wy, ww * 0.22, wh); }
        } else { g.fillStyle = far ? '#1a2238' : '#0b0e18'; g.fillRect(wx, wy, ww, wh); }
        g.fillStyle = far ? '#2a3350' : '#14161f';
        g.fillRect(wx + ww / 2 - 1.2 * sc, wy, 2.4 * sc, wh); g.fillRect(wx, wy + wh * 0.45, ww, 2.4 * sc);
        g.fillStyle = far ? 'rgba(180,195,225,0.6)' : 'rgba(210,218,238,0.85)'; g.fillRect(wx - 3 * sc, wy + wh, ww + 6 * sc, 4 * sc);
      }
      x += bw + 8 + r() * 40 * sc;
      if (r() < 0.6) { pine(x + 20 * sc, ground, (180 + r() * 120) * sc, far ? '#16213a' : '#0b1410'); x += 30 * sc; }
    }
    // snowy ground with lamp pools
    g.fillStyle = far ? '#5a6788' : '#8a95b3'; g.fillRect(0, ground, w, h - ground);
    for (let i = 0; i < 5; i++) {
      const lx = r() * w, gl = g.createRadialGradient(lx, ground + 10, 4, lx, ground + 10, 160);
      gl.addColorStop(0, 'rgba(255,190,110,0.45)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = gl; g.fillRect(lx - 160, ground - 150, 320, 320);
    }
  });
}

// ---------------------------------------------------------------- burning log: alligatored char with glowing seams
// Charcoal splits into raised, slightly silvery blocks; the cracks between them glow orange where
// the wood is still burning. Some original bark survives in patches. The emissive map is the crack glow;
// the scene scales it by heat (hotter underneath) and flicker.
export function charSet({ size = 1024, seed = 61 } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    // blocks are longer around the log (u) than along it (v), like real alligatoring
    const wu = u + N.fbm(u * 6, v * 6, 3, 6, 6) * 0.02, wv = v + N.fbm(u * 6 + 9, v * 6, 3, 6, 6) * 0.02;
    const [f1, f2] = cellular(wu, wv, 18, 9, seed, 0.9);
    const [g1, g2] = cellular(wu, wv, 46, 23, seed + 5, 0.9);
    const edge = f2 - f1, edge2 = g2 - g1;
    const crack = smooth(0.11, 0.0, edge), fine = smooth(0.08, 0.0, edge2) * 0.6;
    const bark = smooth(0.15, 0.4, N.fbm(u * 3 + 4, v * 2, 4, 3, 2)) * (1 - crack); // unburnt bark patches
    const sheen = 0.5 + 0.5 * N.n2(u * 40, v * 40, 40, 40);
    let c = [0.045 + sheen * 0.03, 0.043 + sheen * 0.028, 0.042 + sheen * 0.026];
    c = mix3(c, [0.16, 0.11, 0.075], bark * 0.7);
    c = mix3(c, [0.012, 0.01, 0.009], Math.max(crack, fine));
    o.r = c[0]; o.g = c[1]; o.b = c[2];
    o.h = (1 - crack) * 0.8 - fine * 0.3 + (1 - Math.min(1, edge * 4)) * 0.15 + bark * 0.2;
    o.ro = 0.55 + bark * 0.35 + crack * 0.3;
    const live = smooth(-0.15, 0.25, N.fbm(u * 5 + 2, v * 3, 4, 5, 3));
    o.e = (crack * 0.9 + fine * 0.5) * live * (1 - bark);
    o.er = 1; o.eg = 0.3; o.eb = 0.05;
  }, { normal: 5, emissive: true });
}

// fine ash with a few half-burnt bits
export function ashSet({ size = 512, seed = 71 } = {}) {
  const N = new Noise(seed);
  return buildSet(size, size, (u, v, o) => {
    const n = N.fbm(u * 8, v * 8, 5, 8, 8), d = N.n2(u * 90, v * 90, 90, 90);
    const bits = smooth(0.32, 0.4, N.fbm(u * 22 + 3, v * 22, 3, 22, 22));
    let c = [0.42 + n * 0.12 + d * 0.05, 0.4 + n * 0.11 + d * 0.05, 0.38 + n * 0.1 + d * 0.05];
    c = mix3(c, [0.05, 0.045, 0.04], bits);
    o.r = c[0]; o.g = c[1]; o.b = c[2];
    o.h = n * 0.6 + d * 0.15 + bits * 0.4; o.ro = 0.95;
    o.e = bits * smooth(0.0, 0.3, N.fbm(u * 10 + 7, v * 10, 3, 10, 10)); o.er = 1; o.eg = 0.28; o.eb = 0.04;
  }, { normal: 2, emissive: true });
}

// ---------------------------------------------------------------- window frost
// Feathery frost grown inside each pane from its edges: dendrites that branch at 60 degrees like
// real ice ferns, densest in the lower corners, over a faint milky haze along the frame.
// Returns an alpha texture (white = frost) for the whole sash, cols x rows panes.
export function frostTexture({ w = 1024, h = 868, cols = 2, rows = 3, seed = 5 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const pw = w / cols, ph = h / rows;
  g.lineCap = 'round';
  const fern = (x, y, ang, len, width, depth) => {
    let px = x, py = y, a = ang;
    const steps = Math.max(3, Math.floor(len / 4));
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 0.18;
      const nx = px + Math.cos(a) * len / steps, ny = py + Math.sin(a) * len / steps;
      const f = 1 - i / steps;
      g.strokeStyle = `rgba(255,255,255,${0.16 + 0.3 * f})`; g.lineWidth = width * (0.35 + 0.65 * f);
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      if (depth > 0 && r() < 0.55) for (const s of [-1, 1]) if (r() < 0.8) fern(nx, ny, a + s * (Math.PI / 3 + (r() - 0.5) * 0.2), len * (0.18 + r() * 0.2) * f + 3, width * 0.6, depth - 1);
      px = nx; py = ny;
    }
  };
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const x0 = cx * pw, y0 = cy * ph;
    // milky haze hugging the frame, heavier at the bottom where cold air pools
    for (let k = 0; k < 4; k++) {
      const [gx0, gy0, gx1, gy1, a] = [[x0, 0, x0 + pw * 0.12, 0, 0.2], [x0 + pw, 0, x0 + pw * 0.88, 0, 0.2], [0, y0 + ph, 0, y0 + ph * 0.72, 0.42], [0, y0, 0, y0 + ph * 0.1, 0.15]][k];
      const gr = k < 2 ? g.createLinearGradient(gx0, 0, gx1, 0) : g.createLinearGradient(0, gy0, 0, gy1);
      gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x0, y0, pw, ph);
    }
    g.save(); g.beginPath(); g.rect(x0, y0, pw, ph); g.clip();
    // ferns from the bottom edge and the two lower corners, a few from the sides and top
    const seeds = [];
    for (let i = 0; i < 22; i++) seeds.push([x0 + r() * pw, y0 + ph, -Math.PI / 2 + (r() - 0.5) * 1.3, ph * (0.06 + r() * r() * 0.26) * (cy === rows - 1 ? 1.25 : 0.8)]);
    for (const [sx, dir] of [[x0, 1], [x0 + pw, -1]]) for (let i = 0; i < 7; i++) seeds.push([sx, y0 + ph - r() * ph * 0.5, (dir > 0 ? 0 : Math.PI) + (r() - 0.3) * 0.9 * -dir, pw * (0.06 + r() * 0.18)]);
    for (let i = 0; i < 3; i++) seeds.push([x0 + r() * pw, y0, Math.PI / 2 + (r() - 0.5) * 1.2, ph * (0.04 + r() * 0.07)]);
    for (const [sx, sy, a, L] of seeds) fern(sx, sy, a, L, 2.2, 3);
    // sparkle: tiny crystals
    for (let i = 0; i < 500; i++) {
      const x = x0 + r() * pw, yy = y0 + ph - Math.pow(r(), 2.2) * ph;
      g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; g.fillRect(x, yy, 1.2, 1.2);
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = ANISO; return t;
}
