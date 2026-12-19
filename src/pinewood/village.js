// World B: the village inside the snow globe, at full scale (metres), centred on a town square.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, merge, place, boxUV, catenary, smooth, LOOP, flicker } from './util.js';
import { GB, WB, WIN_W, WIN_H, portalMaterial } from './portal.js';
import { windowFrameGeometry, glassMaterial, FRAME } from './windowframe.js';
import { buildFir, dressTree, starGeometry, snowyPineGeometry, facetedStar } from './tree.js';
import { makeSnow } from './snow.js';
import { skyTexture, labelTextures } from './textures.js';
import { makeTwigInstancer, makeTrain, makeNutcracker, makeRockingHorse, makeGift, makeBow } from './workshop.js';

const RB_ = (w, h, d, r = 0.05, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
const mesh = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };
const RS = 59.2;                 // radius of the snow shell inside the glass
const deg = Math.PI / 180;

// Ground height: gentle drifts, a bank toward the edge, then snow piled up against the glass.
const bumps = (x, z) => 0.12 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11) + 0.06 * Math.sin(x * 0.9 + 1.3) * Math.sin(z * 0.7);
export function groundY(x, z) {
  const r = Math.hypot(x, z);
  if (r < 13) return 0.02;
  const bank = 3.2 * Math.pow(smooth(36, 56, r), 1.6) + smooth(13, 16, r) * (0.08 + bumps(x, z));
  const hug = GB.y - Math.sqrt(Math.max(0, RS * RS - r * r)) + 0.15;
  return Math.max(bank, hug);
}

function windowTextures() {
  const mk = (seed, curtains, tone) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 384;
    const g = c.getContext('2d'); const r = rng(seed);
    const grd = g.createRadialGradient(128, 230, 20, 128, 200, 260);
    grd.addColorStop(0, tone[0]); grd.addColorStop(1, tone[1]);
    g.fillStyle = grd; g.fillRect(0, 0, 256, 384);
    // room hints: a lamp glow, a picture frame, a shelf
    g.fillStyle = 'rgba(80,40,20,0.35)'; g.fillRect(40 + r() * 80, 60 + r() * 60, 60, 44);
    g.fillStyle = 'rgba(255,240,200,0.5)'; g.beginPath(); g.arc(60 + r() * 140, 250, 26, 0, 7); g.fill();
    if (curtains) {
      g.fillStyle = curtains;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(70, 0); g.quadraticCurveTo(40, 200, 64, 384); g.lineTo(0, 384); g.fill();
      g.beginPath(); g.moveTo(256, 0); g.lineTo(186, 0); g.quadraticCurveTo(216, 200, 192, 384); g.lineTo(256, 384); g.fill();
    }
    // a candle on the sill
    if (r() < 0.6) { g.fillStyle = '#f5e7c8'; g.fillRect(120, 330, 14, 40); g.fillStyle = '#fff2b0'; g.beginPath(); g.ellipse(127, 322, 5, 10, 0, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return [
    mk(1, 'rgba(120,20,22,0.85)', ['#ffd9a0', '#c0702c']),
    mk(2, 'rgba(30,70,45,0.85)', ['#ffe6b8', '#b8763a']),
    mk(3, null, ['#ffcf8a', '#a85a20']),
    mk(4, 'rgba(230,220,200,0.7)', ['#fff0cc', '#d09050']),
  ];
}

export function buildVillage(M, opts = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  const fog = new THREE.Fog(new THREE.Color(0.035, 0.05, 0.085), 25, 160);
  scene.fog = fog;
  const anim = [];
  const r = rng(2024);

  // ------------------------------------------------------------ sky dome and moon
  const sky = new THREE.Mesh(new THREE.SphereGeometry(59.6, 96, 64), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, color: new THREE.Color(0.75, 0.75, 0.8) }));
  sky.position.copy(GB); scene.add(sky);
  const moonDir = new THREE.Vector3(-0.42, 0.42, -0.8).normalize();
  const moon = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.2), fog: false }));
  moon.position.copy(GB).addScaledVector(moonDir, 57); moon.lookAt(GB); scene.add(moon);
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128); grd.addColorStop(0, 'rgba(200,215,255,0.55)'); grd.addColorStop(0.3, 'rgba(150,175,235,0.18)'); grd.addColorStop(1, 'rgba(120,140,220,0)'); g.fillStyle = grd; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.position.copy(GB).addScaledVector(moonDir, 56.5); halo.lookAt(GB); scene.add(halo);

  // ------------------------------------------------------------ ground: cobbled square, snow, glass-hugging bank, under-bowl
  const square = mesh(new THREE.CircleGeometry(13.6, 96).rotateX(-Math.PI / 2), M.cobble, false, true);
  { const uv = square.geometry.attributes.uv, p = square.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3.2, p.getZ(i) / 3.2); }
  square.position.y = 0.02; scene.add(square);
  const rings = 140, segs = 256, rIn = 12.6, rOut = Math.sqrt(RS * RS - 16);
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, rr = rIn + (rOut - rIn) * Math.pow(t, 1.15);
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      let x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      let y = groundY(x, z);
      if (i === 0) { const k = 0.6 * Math.sin(a * 7) + 0.4 * Math.sin(a * 13 + 1); x *= 1 + k * 0.02; z *= 1 + k * 0.02; y = 0.06; }
      pos.push(x, y, z); uvs.push(x / 4, z / 4);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); gg.setIndex(idx); gg.computeVertexNormals();
  scene.add(mesh(gg, M.snow, false, true));
  const bowl = mesh(new THREE.SphereGeometry(RS, 128, 48, 0, Math.PI * 2, Math.acos(-4 / RS), Math.PI - Math.acos(-4 / RS)), M.snow.clone(), false, false);
  bowl.material.side = THREE.DoubleSide; bowl.position.copy(GB); scene.add(bowl);

  // ------------------------------------------------------------ materials for the houses
  const plasterCols = [0xe6d7b8, 0xd2a15a, 0x8c3a2e, 0x8fa38a, 0x6c7f99, 0xefe9de];
  const grime = (m) => {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <map_fragment>', `#include <map_fragment>
        float streak = 0.9 + 0.1 * sin(vWP.x * 5.3 + sin(vWP.z * 3.1) * 2.0 + sin(vWP.y * 0.7));
        float base = mix(0.5, 1.0, smoothstep(0.1, 1.8, vWP.y));
        diffuseColor.rgb *= base * mix(1.0, streak, smoothstep(2.0, 0.0, vWP.y) * 0.5 + 0.5);`);
    };
    return m;
  };
  const plasterMats = plasterCols.map((c) => grime(new THREE.MeshStandardMaterial({ ...M.tex.plaster, color: c })));
  const timberMat = new THREE.MeshStandardMaterial({ ...M.tex.paint, color: 0x2a1c14, roughness: 0.7 });
  const frameMat = new THREE.MeshStandardMaterial({ ...M.tex.paint, color: 0xefe8d8 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x2b2a2e, roughness: 0.6 });
  const stoneMat = new THREE.MeshStandardMaterial({ ...M.tex.brick, color: 0x9a9590 });
  const doorCols = [0x7a1518, 0x1d4a30, 0x1c2c52, 0x5a3418];
  const doorMats = doorCols.map((c) => new THREE.MeshPhysicalMaterial({ ...M.tex.paint, color: c, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  const shutterMats = [0x1d4a30, 0x7a1518, 0x2c3e5c, 0x3c5a3a].map((c) => new THREE.MeshStandardMaterial({ ...M.tex.paint, color: c }));
  const wTex = windowTextures();
  const litMats = wTex.map((t, i) => new THREE.MeshStandardMaterial({ color: 0x080606, roughness: 0.08, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 4.2 + i * 0.6 }));
  const displayTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 560;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(256, 200, 30, 256, 280, 420); grd.addColorStop(0, '#ffe1a8'); grd.addColorStop(1, '#8a4a1c');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 560);
    g.fillStyle = '#3a1e10'; for (const y of [215, 395]) g.fillRect(0, y, 512, 14);
    g.fillStyle = 'rgba(40,20,10,0.88)';
    const bear = (x, y, s) => { g.beginPath(); g.arc(x, y, 34 * s, 0, 7); g.arc(x, y - 52 * s, 24 * s, 0, 7); g.fill(); g.beginPath(); g.arc(x - 18 * s, y - 70 * s, 9 * s, 0, 7); g.arc(x + 18 * s, y - 70 * s, 9 * s, 0, 7); g.fill(); };
    bear(90, 180, 1); bear(400, 360, 0.9);
    g.fillRect(170, 150, 110, 50); g.fillRect(250, 110, 40, 40); g.beginPath(); g.arc(195, 200, 14, 0, 7); g.arc(255, 200, 14, 0, 7); g.fill(); g.fillRect(185, 125, 14, 25);
    g.beginPath(); g.ellipse(360, 190, 50, 14, 0, 0, 7); g.fill(); g.fillRect(330, 120, 16, 60); g.beginPath(); g.ellipse(395, 120, 30, 16, -0.4, 0, 7); g.fill();
    g.fillRect(60, 320, 60, 75); g.fillRect(200, 300, 30, 95); g.beginPath(); g.arc(215, 290, 16, 0, 7); g.fill(); g.fillRect(270, 340, 70, 55);
    g.fillStyle = 'rgba(160,30,30,0.9)'; g.fillRect(0, 0, 512, 36); for (let x = 0; x < 512; x += 64) { g.beginPath(); g.arc(x + 32, 36, 32, 0, Math.PI); g.fill(); }
    g.fillStyle = 'rgba(255,240,190,0.9)'; for (let x = 20; x < 512; x += 46) { g.beginPath(); g.arc(x, 80 + Math.sin(x) * 6, 5, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const displayMat = new THREE.MeshStandardMaterial({ color: 0x080606, roughness: 0.08, emissive: 0xffffff, emissiveMap: displayTex, emissiveIntensity: 1.6 });
  const darkGlass = new THREE.MeshPhysicalMaterial({ color: 0x05070c, roughness: 0.05, metalness: 0.1, clearcoat: 1 });
  const wreathMat = new THREE.MeshStandardMaterial({ color: 0x173a1e, roughness: 0.8, normalMap: M.tex.bark.normalMap });

  // buckets of geometry per material, merged at the end (keeps draw calls low)
  const buckets = new Map();
  const put = (mat, g) => { if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g); };
  const xf = (g, m) => g.applyMatrix4(m);

  function house(o) {
    const { x, z, ry, w, d, floors, seed } = o;
    const rr = rng(seed);
    const M4 = new THREE.Matrix4().compose(new THREE.Vector3(x, groundY(x, z) - 0.15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    const P = (g) => xf(g, M4);
    const fh = 2.9, plinth = 0.6, wallH = plinth + floors * fh;
    const plaster = plasterMats[o.color ?? Math.floor(rr() * plasterMats.length)];
    const shut = shutterMats[Math.floor(rr() * shutterMats.length)];
    const timber = o.timber ?? rr() < 0.45;
    const frontGable = o.frontGable ?? rr() < 0.4;
    put(stoneMat, P(boxUV(new THREE.BoxGeometry(w + 0.12, plinth, d + 0.12), 0.5).translate(0, plinth / 2, -d / 2)));
    put(plaster, P(boxUV(new THREE.BoxGeometry(w, wallH - plinth, d), 0.4).translate(0, plinth + (wallH - plinth) / 2, -d / 2)));
    // roof
    const span = frontGable ? w : d, along = frontGable ? d : w;
    const pitch = (48 + rr() * 10) * deg, rh = (span / 2) * Math.tan(pitch), slope = (span / 2) / Math.cos(pitch) + 0.45;
    for (const s of [-1, 1]) {
      const slab = new THREE.BoxGeometry(along + 0.6, 0.16, slope);
      const snowL = RB_(along + 0.55, 0.34, slope - 0.05, 0.15, 3);
      const m = new THREE.Matrix4();
      const c = new THREE.Vector3(0, wallH + rh / 2 - 0.05, -d / 2);
      if (frontGable) {
        // ridge along z: slabs tilt about z
        slab.rotateY(Math.PI / 2); snowL.rotateY(Math.PI / 2);
        m.makeRotationZ(-s * pitch); m.setPosition(c.x + s * (span / 4 + 0.08), c.y, c.z);
        const n = new THREE.Vector3(s * Math.sin(pitch), Math.cos(pitch), 0);
        put(slateMat, P(slab.applyMatrix4(m)));
        const ms = m.clone(); ms.setPosition(new THREE.Vector3().setFromMatrixPosition(m).addScaledVector(n, 0.22));
        put(M.snow, P(snowL.applyMatrix4(ms)));
      } else {
        m.makeRotationX(s * pitch); m.setPosition(c.x, c.y, c.z + s * (span / 4 + 0.08));
        const n = new THREE.Vector3(0, Math.cos(pitch), s * Math.sin(pitch));
        put(slateMat, P(slab.applyMatrix4(m)));
        const ms = m.clone(); ms.setPosition(new THREE.Vector3().setFromMatrixPosition(m).addScaledVector(n, 0.22));
        put(M.snow, P(snowL.applyMatrix4(ms)));
      }
    }
    // gable walls
    const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rh); tri.closePath();
    const gab = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false });
    for (const e of [0, 1]) {
      const g = gab.clone();
      if (frontGable) g.translate(0, wallH, e ? -d : -0.2);
      else { g.rotateY(Math.PI / 2); g.translate(e ? w / 2 - 0.2 : -w / 2, wallH, -d / 2); }
      put(plaster, P(boxUV(g, 0.4)));
    }
    // icicles along the front eave
    if (!frontGable) {
      const ice = [];
      for (let ix = -w / 2 - 0.2; ix < w / 2 + 0.2; ix += 0.18 + rr() * 0.25) {
        const L = 0.12 + Math.pow(rr(), 2) * 0.7;
        ice.push(new THREE.ConeGeometry(0.035 + L * 0.03, L, 6).rotateX(Math.PI).translate(ix, wallH - 0.12 - L / 2, 0.52));
      }
      put(M.ice, P(merge(ice)));
    }
    // windows on the front (and the visible sides)
    const lit = (g) => put(litMats[Math.floor(rr() * litMats.length)], g);
    const facadeWindows = (faceW, cols, toWorld, isFront) => {
      for (let f = 0; f < floors; f++) {
        const wy = plinth + f * fh + 1.45;
        for (let k = 0; k < cols; k++) {
          const wx = -faceW / 2 + (k + 0.5) * (faceW / cols);
          if (isFront && f === 0 && o.doorAt !== undefined && Math.abs(wx - o.doorAt) < 0.9) continue;
          const ww = 0.82, wh = 1.22;
          const parts = [];
          parts.push(new THREE.BoxGeometry(ww + 0.14, 0.09, 0.12).translate(wx, wy + wh / 2 + 0.045, 0.04));
          parts.push(new THREE.BoxGeometry(0.07, wh, 0.1).translate(wx - ww / 2 - 0.035, wy, 0.03));
          parts.push(new THREE.BoxGeometry(0.07, wh, 0.1).translate(wx + ww / 2 + 0.035, wy, 0.03));
          parts.push(new THREE.BoxGeometry(0.035, wh, 0.05).translate(wx, wy, 0.0));
          parts.push(new THREE.BoxGeometry(ww, 0.035, 0.05).translate(wx, wy + 0.15, 0.0));
          put(frameMat, toWorld(merge(parts)));
          put(stoneMat, toWorld(new THREE.BoxGeometry(ww + 0.3, 0.08, 0.22).translate(wx, wy - wh / 2 - 0.04, 0.09)));
          put(M.snow, toWorld(RB_(ww + 0.26, 0.1, 0.2, 0.045).translate(wx, wy - wh / 2 + 0.04, 0.1)));
          const glass = new THREE.PlaneGeometry(ww, wh).translate(wx, wy, -0.02);
          if (rr() < (o.lit ?? 0.72)) lit(toWorld(glass)); else put(darkGlass, toWorld(glass));
          if (rr() < 0.5) for (const s of [-1, 1]) put(shut, toWorld(boxUV(RB_(0.42, wh + 0.04, 0.05, 0.015), 1).translate(wx + s * (ww / 2 + 0.3), wy, 0.06)));
        }
      }
    };
    facadeWindows(w, Math.max(1, Math.floor((w - 0.6) / 1.7)), (g) => P(g.translate(0, 0, 0.0)), true);
    for (const s of [-1, 1]) {
      const sideM = new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * w / 2, 0, -d / 2);
      facadeWindows(d, Math.max(1, Math.floor((d - 1) / 2.2)), (g) => P(g.applyMatrix4(sideM)), false);
    }
    if (frontGable) {
      const ay = wallH + rh * 0.35;
      const g = new THREE.CircleGeometry(0.45, 24).translate(0, ay, 0.01);
      lit(P(g));
      put(frameMat, P(new THREE.TorusGeometry(0.47, 0.06, 8, 32).translate(0, ay, 0.03)));
    }
    // timber framing
    if (timber) {
      const tb = [];
      for (let f = 1; f <= floors; f++) tb.push(new THREE.BoxGeometry(w + 0.04, 0.16, 0.06).translate(0, plinth + f * fh - 0.08, 0.03));
      for (const sx of [-1, 1]) tb.push(new THREE.BoxGeometry(0.16, wallH - plinth, 0.06).translate(sx * (w / 2 - 0.08), plinth + (wallH - plinth) / 2, 0.03));
      for (let f = 1; f < floors; f++) {
        const y0 = plinth + f * fh, len = Math.hypot(0.9, fh - 0.2);
        for (const sx of [-1, 1]) tb.push(new THREE.BoxGeometry(0.12, len, 0.05).rotateZ(sx * Math.atan2(0.9, fh - 0.2)).translate(sx * (w / 2 - 0.6), y0 + fh / 2, 0.03));
      }
      put(timberMat, P(merge(tb)));
    }
    // door with canopy, step and wreath
    if (o.doorAt !== undefined) {
      const dx = o.doorAt;
      put(doorMats[Math.floor(rr() * doorMats.length)], P(boxUV(RB_(1.0, 2.1, 0.08, 0.02), 1).translate(dx, plinth + 1.05 - 0.45, 0.02)));
      put(frameMat, P(merge([new THREE.BoxGeometry(1.24, 0.12, 0.14).translate(dx, plinth + 2.16 - 0.45, 0.05), new THREE.BoxGeometry(0.12, 2.2, 0.14).translate(dx - 0.56, plinth + 1.1 - 0.45, 0.05), new THREE.BoxGeometry(0.12, 2.2, 0.14).translate(dx + 0.56, plinth + 1.1 - 0.45, 0.05)])));
      put(stoneMat, P(new THREE.BoxGeometry(1.5, 0.18, 0.6).translate(dx, 0.09, 0.3)));
      put(M.snow, P(RB_(1.4, 0.08, 0.5, 0.035).translate(dx, 0.2, 0.32)));
      put(slateMat, P(new THREE.BoxGeometry(1.6, 0.08, 0.7).rotateX(0.25).translate(dx, plinth + 2.45 - 0.45, 0.35)));
      put(M.snow, P(RB_(1.55, 0.14, 0.66, 0.06).rotateX(0.25).translate(dx, plinth + 2.53 - 0.45, 0.35)));
      put(wreathMat, P(new THREE.TorusGeometry(0.22, 0.07, 10, 28).translate(dx, plinth + 1.55 - 0.45, 0.11)));
      put(M.berry, P(new THREE.SphereGeometry(0.06, 10, 8).translate(dx, plinth + 1.33 - 0.45, 0.17)));
    }
    // chimney
    if (rr() < 0.85) {
      const cx = (rr() - 0.5) * w * 0.5, cz = -d / 2 + (rr() - 0.5) * d * 0.3;
      const top = wallH + rh + 0.9;
      put(M.brick, P(boxUV(new THREE.BoxGeometry(0.62, top - wallH, 0.62), 1).translate(cx, wallH + (top - wallH) / 2, cz)));
      put(M.snow, P(RB_(0.74, 0.18, 0.74, 0.07).translate(cx, top + 0.05, cz)));
    }
  }

  // ------------------------------------------------------------ town layout
  // ring around the square, facing the tree (gaps for streets and for the toy shop at -90 deg)
  const ring1 = [-148, -122, -58, -34, -10, 12, 62, 84, 106, 128, 170, 192, 214];
  ring1.forEach((a, i) => {
    const R = 19 + (i % 3) * 0.6, th = a * deg;
    const x = Math.cos(th) * R, z = Math.sin(th) * R;
    house({ x, z, ry: -th - Math.PI / 2, w: 5.6 + r() * 1.2, d: 7 + r() * 2, floors: 2 + (r() < 0.55 ? 1 : 0), seed: 100 + i, doorAt: (r() - 0.5) * 2.4, color: i % 6 });
  });
  const ring2 = [];
  for (let a = -175; a < 185; a += 17 + r() * 8) ring2.push(a);
  ring2.forEach((a, i) => {
    if (Math.abs(a - 30) < 9 || Math.abs(a + 120) < 14) return;   // street toward the camera's descent, church plot
    const R = 30 + r() * 4, th = a * deg;
    const x = Math.cos(th) * R, z = Math.sin(th) * R;
    house({ x, z, ry: -th - Math.PI / 2 + (r() - 0.5) * 0.3, w: 5 + r() * 2, d: 6 + r() * 2, floors: 2 + (r() < 0.4 ? 1 : 0), seed: 300 + i, doorAt: 0, lit: 0.55 });
  });

  // church with a tall spire behind the shop
  {
    const cx = -15, cz = -31, cy = groundY(cx, cz) - 0.1;
    const ch = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, 0)), new THREE.Vector3(1, 1, 1));
    const P = (g) => xf(g, ch);
    put(stoneMat, P(boxUV(new THREE.BoxGeometry(8, 9, 16), 0.5).translate(0, 4.5, 4)));
    put(stoneMat, P(boxUV(new THREE.BoxGeometry(5, 16, 5), 0.5).translate(0, 8, 13.5)));
    const spire = new THREE.ConeGeometry(3.4, 13, 8).rotateY(Math.PI / 8).translate(0, 22.5, 13.5);
    put(slateMat, P(spire));
    put(M.snow, P(new THREE.ConeGeometry(3.25, 8, 8, 1, true).rotateY(Math.PI / 8).translate(0, 19.4, 13.5)));
    for (const s of [-1, 1]) {
      const m = new THREE.Matrix4().makeRotationZ(s * 0.85).setPosition(s * 2.2, 11, 4);
      put(slateMat, P(new THREE.BoxGeometry(6.4, 0.2, 17).applyMatrix4(m)));
      const m2 = new THREE.Matrix4().makeRotationZ(s * 0.85).setPosition(s * 2.05, 11.2, 4);
      put(M.snow, P(RB_(6.3, 0.35, 16.8, 0.15).applyMatrix4(m2)));
    }
    // rose window: stained glass in stone tracery, lit from the nave
    const rose = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.MeshStandardMaterial({ color: 0x050405, roughness: 0.15, emissive: 0xffffff, emissiveMap: roseWindowTexture(), emissiveIntensity: 0.9 }));
    rose.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 10.5, 16.02).premultiply(ch)); scene.add(rose);
    put(stoneMat, P(new THREE.TorusGeometry(1.16, 0.12, 10, 48).translate(0, 10.5, 16.02)));
    put(stoneMat, P(new THREE.TorusGeometry(0.28, 0.06, 8, 24).translate(0, 10.5, 16.05)));
    for (let i = 0; i < 4; i++) put(litMats[3], P(new THREE.PlaneGeometry(0.9, 2.4).translate(-2.4 + i * 1.6, 4.2, 12.02)));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(litMats[2], P(new THREE.PlaneGeometry(0.9, 2.6).rotateY(s * Math.PI / 2).translate(s * 4.02, 4.6, -1.5 + i * 3.5)));
  }

  // ------------------------------------------------------------ the toy shop (hero facade; its window is the portal home)
  const shop = new THREE.Group(); scene.add(shop);
  {
    const zf = WB.z;                      // glass plane
    const x0 = -3.6, x1 = 3.9, depth = 8.5, H1 = 3.9, floors = 2, fh = 2.9, H = H1 + floors * fh;
    const front = zf + 0.12;              // shopfront face
    const cream = plasterMats[5];
    // body with a hole where the window is (so nothing in this world sits behind the portal)
    const s = new THREE.Shape(); s.moveTo(x0, 0); s.lineTo(x1, 0); s.lineTo(x1, H); s.lineTo(x0, H); s.closePath();
    const hx0 = WB.x - WIN_W / 2 - FRAME, hx1 = WB.x + WIN_W / 2 + FRAME, hy0 = WB.y - WIN_H / 2 - FRAME, hy1 = WB.y + WIN_H / 2 + FRAME;
    const hole = new THREE.Path(); hole.moveTo(hx0, hy0); hole.lineTo(hx1, hy0); hole.lineTo(hx1, hy1); hole.lineTo(hx0, hy1); hole.closePath(); s.holes.push(hole);
    const dw = { x0: -2.95, x1: -1.45, y0: 0.95, y1: 2.6 };
    const dh = new THREE.Path(); dh.moveTo(dw.x0, dw.y0); dh.lineTo(dw.x1, dw.y0); dh.lineTo(dw.x1, dw.y1); dh.lineTo(dw.x0, dw.y1); dh.closePath(); s.holes.push(dh);
    const fg = new THREE.ShapeGeometry(s); { const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.4, uv.getY(i) * 0.4); }
    fg.translate(0, 0, zf - 0.15);
    shop.add(mesh(fg, cream));
    const sides = [];
    sides.push(new THREE.BoxGeometry(0.3, H, depth).translate(x0 + 0.15, H / 2, zf - 0.15 - depth / 2));
    sides.push(new THREE.BoxGeometry(0.3, H, depth).translate(x1 - 0.15, H / 2, zf - 0.15 - depth / 2));
    sides.push(new THREE.BoxGeometry(x1 - x0, 0.3, depth).translate((x0 + x1) / 2, H - 0.15, zf - 0.15 - depth / 2));
    // (no back wall: anything inside the shop would show through the portal where the workshop is deep)
    shop.add(mesh(boxUV(merge(sides), 0.4), cream));
    // shopfront joinery in deep green: stall riser, pilasters, fascia, cornice
    const sf = [];
    const pil = (x, w2) => { sf.push(RB_(w2, H1 - 0.1, 0.24, 0.02).translate(x, (H1 - 0.1) / 2, front)); sf.push(RB_(w2 + 0.12, 0.2, 0.3, 0.03).translate(x, H1 - 0.95, front + 0.02)); sf.push(RB_(w2 + 0.1, 0.22, 0.3, 0.03).translate(x, 0.11, front + 0.02)); };
    pil(x0 + 0.25, 0.4); pil(1.32, 0.34); pil(x1 - 0.25, 0.4);
    sf.push(RB_(hx1 - hx0 + 0.1, hy0 - 0.08, 0.16, 0.02).translate(WB.x, (hy0 - 0.08) / 2 + 0.04, zf + 0.04));    // stall riser
    for (const px of [-0.62, 0, 0.62]) sf.push(RB_(0.5, hy0 - 0.4, 0.04, 0.015).translate(WB.x + px, (hy0 - 0.08) / 2 + 0.04, zf + 0.13));
    sf.push(RB_(hx1 - hx0 + 0.3, 0.12, 0.34, 0.03).translate(WB.x, hy0 - 0.04, zf + 0.08));                       // sill
    sf.push(RB_(x1 - x0 + 0.1, 0.85, 0.3, 0.03).translate((x0 + x1) / 2, H1 - 0.45, front + 0.06));            // fascia
    sf.push(RB_(x1 - x0 + 0.4, 0.16, 0.5, 0.04).translate((x0 + x1) / 2, H1 + 0.02, front + 0.12));           // cornice
    sf.push(new THREE.BoxGeometry(hx1 - hx0, hy1 - hy0 + 0.2, 0.02).translate(WB.x, (hy0 + hy1) / 2, zf - 0.155)); // (back of reveal, hidden)
    shop.add(mesh(boxUV(merge(sf.slice(0, -1)), 1), M.paintGreen));
    const rvl = [];
    rvl.push(new THREE.BoxGeometry(hx1 - hx0, 0.03, 0.22).translate(WB.x, hy0 - 0.015, zf - 0.05));
    rvl.push(new THREE.BoxGeometry(hx1 - hx0, 0.03, 0.22).translate(WB.x, hy1 + 0.015, zf - 0.05));
    rvl.push(new THREE.BoxGeometry(0.03, hy1 - hy0, 0.22).translate(hx0 - 0.015, WB.y, zf - 0.05));
    rvl.push(new THREE.BoxGeometry(0.03, hy1 - hy0, 0.22).translate(hx1 + 0.015, WB.y, zf - 0.05));
    // panel around the display window opening
    rvl.push(RB_(0.2, H1 - 1.0, 0.12, 0.02).translate(-3.05, (H1 - 1.0) / 2, zf + 0.02));
    rvl.push(RB_(0.35, H1 - 1.0, 0.12, 0.02).translate(-1.275, (H1 - 1.0) / 2, zf + 0.02));
    rvl.push(RB_(1.5, dw.y0, 0.12, 0.02).translate(-2.2, dw.y0 / 2, zf + 0.02));
    rvl.push(RB_(1.5, H1 - 1.0 - dw.y1, 0.12, 0.02).translate(-2.2, (dw.y1 + H1 - 1.0) / 2, zf + 0.02));
    rvl.push(RB_(2.1 - 1.49, H1 - 1.0, 0.12, 0.02).translate((1.49 + 2.1) / 2, (H1 - 1.0) / 2, zf + 0.02));
    shop.add(mesh(boxUV(merge(rvl), 1), M.paintGreen));
    // a real display window: a shallow lit box of toys behind glass
    {
      const cx = (dw.x0 + dw.x1) / 2, cy = (dw.y0 + dw.y1) / 2, wdt = dw.x1 - dw.x0, hgt = dw.y1 - dw.y0, zb = zf - 0.62;
      const paper = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#7d1c1c'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#a8342c'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 12, 256); g.fillStyle = 'rgba(230,190,120,0.5)'; for (let y = 16; y < 256; y += 64) for (let x = 22; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })();
      const wall = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.8 });
      const box = [];
      box.push(new THREE.PlaneGeometry(wdt, hgt).translate(cx, cy, zb));
      shop.add(mesh(merge(box), wall, false, true));
      const wood = M.walnutBox(2);
      shop.add(mesh(boxUV(merge([new THREE.BoxGeometry(wdt, 0.04, 0.7).translate(cx, dw.y0 + 0.02, zb + 0.35), new THREE.BoxGeometry(wdt, 0.035, 0.45).translate(cx, 1.78, zb + 0.23), new THREE.BoxGeometry(0.03, hgt, 0.7).translate(dw.x0 + 0.015, cy, zb + 0.35), new THREE.BoxGeometry(0.03, hgt, 0.7).translate(dw.x1 - 0.015, cy, zb + 0.35), new THREE.BoxGeometry(wdt, 0.03, 0.7).translate(cx, dw.y1 - 0.015, zb + 0.35)]), 2), wood, true, true));
      const tr = makeTrain(M, new THREE.Vector3(-2.45, dw.y0 + 0.04, zb + 0.4), 0.25); tr.scale.setScalar(2.8); shop.add(tr);
      for (const [x, ry] of [[-1.72, -0.35], [-1.6, 0.25]]) { const n = makeNutcracker(M, new THREE.Vector3(x, dw.y0 + 0.04, zb + 0.32 + (x + 1.66) * 0.8), ry); n.scale.setScalar(2.4); shop.add(n); }
      const rh = makeRockingHorse(M, new THREE.Vector3(-2.45, 1.797, zb + 0.24), 0.35); rh.scale.setScalar(0.42); shop.add(rh);
      const g1 = makeGift(M, new THREE.Vector3(-1.85, 1.797, zb + 0.2), 0.14, 'stars', 9); g1.rotation.y = 0.3; shop.add(g1);
      const g2 = makeGift(M, new THREE.Vector3(-1.65, 1.797, zb + 0.3), 0.1, 'dots', 10, 0.14); g2.rotation.y = -0.4; shop.add(g2);
      // teddy bear in plush
      const plush = new THREE.MeshPhysicalMaterial({ color: 0x8a5a32, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(1, 0.8, 0.6), sheenRoughness: 0.4, normalMap: M.tex.cloth.normalMap });
      const ted = new THREE.Group(); ted.position.set(-2.0, dw.y0 + 0.04, zb + 0.45); ted.rotation.y = 0.3; shop.add(ted);
      [[0, 0.13, 0, 0.12, 1.1], [0, 0.32, 0, 0.085, 1], [-0.07, 0.4, 0, 0.032, 1], [0.07, 0.4, 0, 0.032, 1], [0, 0.3, 0.07, 0.035, 0.8], [-0.11, 0.16, 0.04, 0.045, 1.6], [0.11, 0.16, 0.04, 0.045, 1.6], [-0.07, 0.03, 0.08, 0.05, 1.4], [0.07, 0.03, 0.08, 0.05, 1.4]].forEach(([x, y, z, rr, sy]) => { const b = mesh(new THREE.SphereGeometry(rr, 24, 16), plush); b.position.set(x, y, z); b.scale.y = sy; ted.add(b); });
      for (const x of [-0.03, 0.03]) { const e = mesh(new THREE.SphereGeometry(0.009, 10, 8), M.iron); e.position.set(x, 0.34, 0.075); ted.add(e); }
      const tbow = makeBow(M.clothRed, 0.08); tbow.position.set(0, 0.24, 0.08); ted.add(tbow);
      const dl = new THREE.PointLight(new THREE.Color(1, 0.72, 0.42), 1.6, 0, 2); dl.position.set(cx, dw.y1 - 0.12, zb + 0.5); shop.add(dl);
      const dg = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), glassMaterial()); dg.position.set(cx, cy, zf + 0.085); shop.add(dg);
      const mini = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 14);
      for (let i = 0; i < 14; i++) { const t = i / 13; mini.setMatrixAt(i, new THREE.Matrix4().setPosition(dw.x0 + 0.08 + t * (wdt - 0.16), dw.y1 - 0.06 - Math.sin(t * Math.PI * 3) ** 2 * 0.06, zf + 0.0)); mini.setColorAt(i, new THREE.Color(6, 3.8, 1.6)); }
      shop.add(mini);
    }
    shop.add(mesh(merge([new THREE.BoxGeometry(dw.x1 - dw.x0 + 0.16, 0.08, 0.1).translate((dw.x0 + dw.x1) / 2, dw.y1 + 0.04, zf + 0.1), new THREE.BoxGeometry(dw.x1 - dw.x0 + 0.16, 0.1, 0.16).translate((dw.x0 + dw.x1) / 2, dw.y0 - 0.05, zf + 0.12), new THREE.BoxGeometry(0.08, dw.y1 - dw.y0, 0.1).translate(dw.x0 - 0.04, (dw.y0 + dw.y1) / 2, zf + 0.1), new THREE.BoxGeometry(0.08, dw.y1 - dw.y0, 0.1).translate(dw.x1 + 0.04, (dw.y0 + dw.y1) / 2, zf + 0.1), new THREE.BoxGeometry(0.035, dw.y1 - dw.y0, 0.06).translate((dw.x0 + dw.x1) / 2, (dw.y0 + dw.y1) / 2, zf + 0.1)]), M.paintGreen));
    shop.add(mesh(RB_(dw.x1 - dw.x0 + 0.12, 0.07, 0.16, 0.03), M.snow).translateX((dw.x0 + dw.x1) / 2).translateY(dw.y0 + 0.03).translateZ(zf + 0.13));
    // window frame shared with the workshop, and its glass
    const frame = mesh(boxUV(windowFrameGeometry(), 1), M.paintGreen); frame.position.copy(WB); shop.add(frame);
    // gilt sign
    const lab = labelTextures({ w: 2048, h: 256, bg: '#16301f', fg: '#e0b55e', border: true, lines: [{ text: 'PINEWOOD  TOYS', y: 0.47, size: 0.5, spacing: 30 }, { text: 'handmade wooden toys · est. 1887', y: 0.83, size: 0.16, italic: true, weight: 400 }] });
    const signMat = new THREE.MeshPhysicalMaterial({ map: lab.map, normalMap: lab.normalMap, metalnessMap: lab.mask, metalness: 1, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const sign = mesh(new THREE.PlaneGeometry(x1 - x0 - 0.5, 0.62), signMat, false, true); sign.position.set((x0 + x1) / 2, H1 - 0.45, front + 0.215); shop.add(sign);
    // snow on cornice and sill
    shop.add(mesh(RB_(x1 - x0 + 0.35, 0.16, 0.45, 0.07), M.snow, false, true).translateX((x0 + x1) / 2).translateY(H1 + 0.16).translateZ(front + 0.12));
    shop.add(mesh(RB_(hx1 - hx0 + 0.25, 0.08, 0.28, 0.035), M.snow, false, true).translateX(WB.x).translateY(hy0 + 0.04).translateZ(zf + 0.09));
    // door with a lit glass panel, brass knob and a wreath
    const door = new THREE.Group(); door.position.set(2.6, 0, zf + 0.02); shop.add(door);
    door.add(mesh(boxUV(RB_(1.0, 2.35, 0.08, 0.02), 1), doorMats[0]).translateY(1.2));
    door.add(mesh(new THREE.PlaneGeometry(0.62, 0.9), new THREE.MeshStandardMaterial({ color: 0x080606, roughness: 0.1, emissive: new THREE.Color(1, 0.62, 0.3), emissiveMap: wTex[3], emissiveIntensity: 0.38 })).translateY(1.75).translateZ(0.045));
    door.add(mesh(RB_(0.64, 0.035, 0.02, 0.008), doorMats[0]).translateY(1.75).translateZ(0.05));
    door.add(mesh(RB_(0.035, 0.92, 0.02, 0.008), doorMats[0]).translateY(1.75).translateZ(0.05));
    door.add(mesh(new THREE.SphereGeometry(0.045, 16, 12), M.brassPolished).translateX(0.38).translateY(1.1).translateZ(0.08));
    {
      const tw2 = makeTwigInstancer(M, rng(77), 0x1a3a1f), ring = [];
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; ring.push(new THREE.Vector3(Math.cos(a) * 0.24, 1.78 + Math.sin(a) * 0.24, 0.16)); }
      tw2.rope(ring.slice(0, -1), 0.06, true); tw2.along(ring, 0.02, 0.2, 7, new THREE.Vector3(0, 0, 1));
      door.add(tw2.build());
      const bw = makeBow(M.clothRed, 0.22); bw.position.set(0, 1.55, 0.24); door.add(bw);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; const b = mesh(new THREE.SphereGeometry(0.03, 12, 8), M.berry); b.position.set(Math.cos(a) * 0.25, 1.78 + Math.sin(a) * 0.25, 0.22); door.add(b); }
    }
    door.add(mesh(new THREE.BoxGeometry(1.4, 0.16, 0.7), stoneMat).translateY(0.08).translateZ(0.3));
    door.add(mesh(RB_(1.3, 0.07, 0.6, 0.03), M.snow).translateY(0.19).translateZ(0.32));
    // upper floors
    const P0 = (g) => g;
    void P0;
    for (let f = 0; f < floors; f++) for (let k = 0; k < 3; k++) {
      const wx = x0 + (k + 0.5) * ((x1 - x0) / 3), wy = H1 + f * fh + 1.5;
      const parts = [new THREE.BoxGeometry(1.02, 0.1, 0.14).translate(wx, wy + 0.7, zf - 0.07), new THREE.BoxGeometry(0.08, 1.35, 0.12).translate(wx - 0.47, wy, zf - 0.08), new THREE.BoxGeometry(0.08, 1.35, 0.12).translate(wx + 0.47, wy, zf - 0.08), new THREE.BoxGeometry(0.04, 1.35, 0.05).translate(wx, wy, zf - 0.13), new THREE.BoxGeometry(0.9, 0.04, 0.05).translate(wx, wy + 0.2, zf - 0.13)];
      shop.add(mesh(merge(parts), frameMat));
      shop.add(mesh(new THREE.PlaneGeometry(0.9, 1.3), litMats[(k + f) % 4], false, false).translateX(wx).translateY(wy).translateZ(zf - 0.145));
      for (const s2 of [-1, 1]) shop.add(mesh(boxUV(RB_(0.48, 1.38, 0.05, 0.015), 1), M.paintGreen).translateX(wx + s2 * 0.74).translateY(wy).translateZ(zf - 0.08));
      const box = mesh(RB_(1.0, 0.22, 0.3, 0.03), M.paintGreen); box.position.set(wx, wy - 0.8, zf + 0.0); shop.add(box);
      const bs = mesh(RB_(0.98, 0.16, 0.28, 0.07), M.snow, false, true); bs.position.set(wx, wy - 0.64, zf + 0.0); shop.add(bs);
    }
    // roof and dormers
    const pitch = 52 * deg, span = depth, rh = (span / 2) * Math.tan(pitch), slope = span / 2 / Math.cos(pitch) + 0.5;
    for (const s2 of [-1, 1]) {
      const m = new THREE.Matrix4().makeRotationX(s2 * pitch).setPosition((x0 + x1) / 2, H + rh / 2 - 0.05, zf - 0.15 - depth / 2 + s2 * (span / 4 + 0.08));
      shop.add(mesh(new THREE.BoxGeometry(x1 - x0 + 0.7, 0.18, slope).applyMatrix4(m), slateMat));
      const n = new THREE.Vector3(0, Math.cos(pitch), s2 * Math.sin(pitch));
      const ms = m.clone().setPosition(new THREE.Vector3().setFromMatrixPosition(m).addScaledVector(n, 0.24));
      shop.add(mesh(RB_(x1 - x0 + 0.65, 0.36, slope - 0.05, 0.16, 3).applyMatrix4(ms), M.snow));
    }
    for (const s2 of [-1, 1]) {
      const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rh); tri.closePath();
      const g = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(s2 > 0 ? x1 - 0.2 : x0, H, zf - 0.15 - depth / 2);
      shop.add(mesh(boxUV(g, 0.4), cream));
    }
    const ice = [];
    for (let ix = x0 - 0.3; ix < x1 + 0.3; ix += 0.16 + r() * 0.2) { const L = 0.1 + Math.pow(r(), 2) * 0.8; ice.push(new THREE.ConeGeometry(0.03 + L * 0.03, L, 6).rotateX(Math.PI).translate(ix, H - 0.1 - L / 2, zf + 0.25)); }
    shop.add(mesh(merge(ice), M.ice, false, false));
    for (const dx of [-1.5, 1.8]) {
      const dm = new THREE.Group(); dm.position.set(dx, H + 1.0, zf - 0.7); shop.add(dm);
      dm.add(mesh(boxUV(new THREE.BoxGeometry(1.4, 1.8, 1.6), 0.5), cream).translateZ(-0.6));
      dm.add(mesh(new THREE.PlaneGeometry(0.8, 1.0), litMats[2], false, false).translateY(-0.05).translateZ(0.21));
      dm.add(mesh(merge([new THREE.BoxGeometry(0.95, 0.08, 0.1).translate(0, 0.5, 0.22), new THREE.BoxGeometry(0.95, 0.08, 0.1).translate(0, -0.56, 0.22), new THREE.BoxGeometry(0.08, 1.1, 0.1).translate(-0.44, -0.03, 0.22), new THREE.BoxGeometry(0.08, 1.1, 0.1).translate(0.44, -0.03, 0.22), new THREE.BoxGeometry(0.04, 1.0, 0.06).translate(0, -0.03, 0.22)]), frameMat));
      const dr = new THREE.Shape(); dr.moveTo(-0.85, 0); dr.lineTo(0.85, 0); dr.lineTo(0, 0.75); dr.closePath();
      dm.add(mesh(new THREE.ExtrudeGeometry(dr, { depth: 1.9, bevelEnabled: false }).translate(0, 0.88, -1.6), slateMat));
      for (const s3 of [-1, 1]) { const sn = mesh(RB_(1.2, 0.22, 1.95, 0.1), M.snow); sn.position.set(s3 * 0.4, 1.32, -0.65); sn.rotation.z = -s3 * 0.72; dm.add(sn); }
    }
    const chim = mesh(boxUV(new THREE.BoxGeometry(0.8, 3.0, 0.8), 1), M.brick); chim.position.set(x1 - 1.3, H + rh - 0.3, zf - 5.5); shop.add(chim);
    shop.add(mesh(RB_(0.95, 0.2, 0.95, 0.08), M.snow).translateX(x1 - 1.3).translateY(H + rh + 1.25).translateZ(zf - 5.5));
    // lanterns beside the shopfront and a garland with lights along the fascia
    for (const lx of [x0 + 0.25, x1 - 0.25]) {
      const lg = new THREE.Group(); lg.position.set(lx, 2.55, front + 0.35); shop.add(lg);
      lg.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.45), M.iron).translateZ(-0.2));
      lg.add(mesh(new THREE.BoxGeometry(0.25, 0.37, 0.25), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, emissive: new THREE.Color(1, 0.62, 0.3), emissiveIntensity: 1.6, transparent: true, opacity: 0.9 }), false, false).translateY(-0.2));
      for (const [bx, bz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) lg.add(mesh(new THREE.BoxGeometry(0.025, 0.4, 0.025), M.iron).translateX(bx).translateY(-0.2).translateZ(bz));
      lg.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), M.wax).translateY(-0.32));
      lg.add(mesh(new THREE.SphereGeometry(0.025, 12, 8).scale(1, 1.8, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 1.6) }), false, false).translateY(-0.22));
      lg.add(mesh(new THREE.ConeGeometry(0.24, 0.2, 4).rotateY(Math.PI / 4), M.iron).translateY(0.08));
      lg.add(mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3), M.iron).translateY(-0.4));
      lg.add(mesh(RB_(0.26, 0.08, 0.26, 0.04), M.snow).translateY(0.16));
      const L = new THREE.PointLight(new THREE.Color(1, 0.62, 0.3), 9, 0, 2); L.position.set(0, -0.2, 0.25); lg.add(L);
    }
    const gp = [];
    for (let i = 0; i <= 50; i++) { const t = i / 50; gp.push(new THREE.Vector3(x0 + t * (x1 - x0), H1 - 0.95 - Math.abs(Math.sin(t * Math.PI * 5)) * 0.32, front + 0.3)); }
    const tw = makeTwigInstancer(M, rng(91), 0x1a3a1f);
    const gpd = new THREE.CatmullRomCurve3(gp).getSpacedPoints(160);
    tw.rope(gpd, 0.1);
    tw.along(gpd, 0.035, 0.5, 9);
    shop.add(tw.build());
    // C9-style bulbs hanging below the garland on little green sockets
    const c9 = new THREE.LatheGeometry([[0, -0.075], [0.022, -0.06], [0.036, -0.03], [0.034, 0.0], [0.024, 0.02], [0, 0.022]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
    const bulbs = new THREE.InstancedMesh(c9, new THREE.MeshBasicMaterial({ color: 0xffffff }), gp.length);
    const sockets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.024, 0.05, 10).translate(0, 0.045, 0), new THREE.MeshStandardMaterial({ color: 0x173a20, roughness: 0.5 }), gp.length);
    const cols = [new THREE.Color(7, 4.4, 1.8), new THREE.Color(7, 1.2, 1.0), new THREE.Color(1.6, 5, 2.2), new THREE.Color(7, 5.5, 1.5)];
    gp.forEach((p, i) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y - 0.13, p.z + 0.15), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, (i % 2 ? 1 : -1) * 0.12)), new THREE.Vector3(1, 1, 1));
      bulbs.setMatrixAt(i, m); sockets.setMatrixAt(i, m); bulbs.setColorAt(i, cols[i % 4]);
    });
    shop.add(bulbs, sockets);
    // bench and sled by the shop
    const bench = new THREE.Group(); bench.position.set(-2.6, 0, zf + 1.2); shop.add(bench);
    for (let i = 0; i < 3; i++) bench.add(mesh(RB_(1.6, 0.05, 0.12, 0.02), M.walnutBox(1)).translateY(0.46).translateZ(-0.15 + i * 0.15));
    for (let i = 0; i < 2; i++) bench.add(mesh(RB_(1.6, 0.1, 0.04, 0.02), M.walnutBox(1)).translateY(0.75 + i * 0.16).translateZ(-0.24).rotateX(-0.15));
    for (const sx of [-0.7, 0.7]) bench.add(mesh(new THREE.BoxGeometry(0.06, 0.46, 0.4), M.iron).translateX(sx).translateY(0.23));
    bench.add(mesh(RB_(1.55, 0.09, 0.42, 0.045), M.snow).translateY(0.52));
  }
  const shopExMin = new THREE.Vector3(-3.6, 0, WB.z - 9), shopExMax = new THREE.Vector3(3.9, 12, WB.z);
  const portalMat = portalMaterial({ fallA: 0x2a160a, fallB: 0xffb36a, rim: 0 });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W, WIN_H), portalMat);
  portal.position.copy(WB); scene.add(portal);
  const shopGlassMat = glassMaterial();
  const shopGlass = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W, WIN_H), shopGlassMat);
  shopGlass.position.copy(WB).add(new THREE.Vector3(0, 0, 0.001)); scene.add(shopGlass);

  // ------------------------------------------------------------ merge house geometry
  for (const [mat, list] of buckets) {
    const m = mesh(merge(list), mat, true, true);
    if (litMats.includes(mat) || mat === M.ice) m.castShadow = false;
    scene.add(m);
  }

  // ------------------------------------------------------------ the great tree
  const tree = buildFir({ height: 12.5, radius: 4.4, seed: 31, twigLen: 0.78, density: 1.2, barkMat: M.bark, needleColor: new THREE.Color(0.025, 0.088, 0.056), lightCount: 620, lightTurns: 19, snow: 0.32 });
  const tg = new THREE.Group(); tg.position.set(0, 0.25, 0); scene.add(tg); tg.add(tree.group);
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0xe2b860, metalness: 1, roughness: 0.2, clearcoat: 0.5 });
  const dressed = dressTree(tree, { seed: 9, count: 130, size: 0.25, bulbSize: 0.028, icicles: 14, glow: 0.6, materials: [M.baubleRed, M.baubleGold, M.baubleSilver, M.baubleRed, M.baubleGold, M.baubleMatte], bulbColor: new THREE.Color(5.5, 3.3, 1.4), drops: 18, stars: 14, cones: 10, garland: 6, beadSize: 0.034, beadMat });
  tg.add(dressed.group);
  const star = mesh(facetedStar(0.62, 0.26, 0.16), new THREE.MeshPhysicalMaterial({ color: 0xe8b85c, metalness: 1, roughness: 0.14, clearcoat: 1, emissive: new THREE.Color(1, 0.75, 0.35), emissiveIntensity: 1.6 }));
  star.position.set(0, 12.55, 0); tg.add(star);
  const starL = new THREE.PointLight(new THREE.Color(1, 0.75, 0.4), 14, 0, 2); starL.position.set(0, 12.0, 0.8); tg.add(starL);
  const treeL = new THREE.PointLight(new THREE.Color(1, 0.6, 0.28), 18, 0, 2); treeL.position.set(0, 4.5, 0); tg.add(treeL);
  [[1.2, 2.2, 0.6], [-1.0, 4.0, -0.8], [0.5, 6.5, -0.5], [-0.4, 8.6, 0.4]].forEach(([x, y, z], i) => {
    const L = new THREE.PointLight(new THREE.Color(1, 0.58, 0.26), [6, 5, 3.5, 2][i], 6, 2); L.position.set(x, y, z); tg.add(L);
  });
  const mound = mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.5, 48), M.snow); mound.position.y = 0.2; scene.add(mound);
  const fence = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; fence.push(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8).translate(Math.cos(a) * 3.1, 0.35, Math.sin(a) * 3.1)); }
  fence.push(new THREE.TorusGeometry(3.1, 0.035, 6, 96).rotateX(Math.PI / 2).translate(0, 0.62, 0));
  scene.add(mesh(merge(fence), M.iron));
  const bulbBase = new THREE.Color(5.5, 3.3, 1.4), bc = new THREE.Color();
  anim.push((t) => {
    const w = (2 * Math.PI) / LOOP;
    for (let i = 0; i < tree.lights.length; i++) dressed.bulbs.setColorAt(i, bc.copy(bulbBase).multiplyScalar(0.7 + 0.3 * Math.sin(t * w * (4 + (i % 6)) + i * 2.1)));
    dressed.bulbs.instanceColor.needsUpdate = true;
    starL.intensity = 14 * (0.9 + 0.1 * Math.sin(t * w * 6));
  });

  // ------------------------------------------------------------ street lamps with festoon lights between them
  const lampAngles = [-145, -35, 8, 55, 102, 150, 196];
  const lampTops = [];
  const lampParts = [], lampGlass = [];
  lampAngles.forEach((a) => {
    const th = a * deg, R = 11.6, x = Math.cos(th) * R, z = Math.sin(th) * R;
    lampParts.push(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 12).translate(x, 1.7, z));
    lampParts.push(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 12).translate(x, 0.25, z));
    lampParts.push(new THREE.ConeGeometry(0.34, 0.3, 4).rotateY(Math.PI / 4).translate(x, 4.05, z));
    lampParts.push(new THREE.BoxGeometry(0.3, 0.05, 0.3).translate(x, 3.45, z));
    lampGlass.push(new THREE.BoxGeometry(0.34, 0.5, 0.34).translate(x, 3.7, z));
    const L = new THREE.PointLight(new THREE.Color(1, 0.64, 0.32), 16, 0, 2); L.position.set(x, 3.6, z); scene.add(L);
    lampTops.push(new THREE.Vector3(x, 3.35, z));
    const sc = mesh(RB_(0.4, 0.12, 0.4, 0.05), M.snow); sc.position.set(x, 4.18, z); scene.add(sc);
  });
  scene.add(mesh(merge(lampParts), M.iron));
  const lampGlassMesh = mesh(merge(lampGlass), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5, 2.2) }), false, false);
  scene.add(lampGlassMesh);
  const festoon = [];
  for (let i = 0; i < lampTops.length; i++) {
    const a = lampTops[i], b = lampTops[(i + 1) % lampTops.length];
    if (a.distanceTo(b) > 16) continue;
    const pts = catenary(a, b, 1.1, 24);
    scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.012, 4), M.iron, false, false));
    pts.forEach((p, k) => { if (k % 2 === 0 && k > 0 && k < 24) festoon.push(p); });
  }
  const fb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8).scale(1, 1.3, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), festoon.length);
  const fcols = [new THREE.Color(7, 4.4, 1.8), new THREE.Color(7, 1.2, 1.0), new THREE.Color(1.6, 5, 2.2), new THREE.Color(1.8, 2.6, 7)];
  festoon.forEach((p, i) => { fb.setMatrixAt(i, new THREE.Matrix4().setPosition(p.x, p.y - 0.07, p.z)); fb.setColorAt(i, fcols[i % 4]); });
  scene.add(fb);

  // ------------------------------------------------------------ snowman, benches, sled
  {
    const sm = new THREE.Group(); sm.position.set(8.3, 0, -7.4); sm.rotation.y = -2.2; scene.add(sm);
    [[0.62, 0.55], [0.45, 1.45], [0.32, 2.12]].forEach(([rad, y]) => { const b = mesh(new THREE.SphereGeometry(rad, 48, 32), M.snow); b.position.y = y; b.scale.y = 0.94; sm.add(b); });
    for (const x of [-0.1, 0.1]) { const e = mesh(new THREE.SphereGeometry(0.035, 12, 8), M.charcoal); e.position.set(x, 2.22, 0.29); sm.add(e); }
    for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.25; const e = mesh(new THREE.SphereGeometry(0.025, 10, 8), M.charcoal); e.position.set(Math.sin(a) * 0.22, 2.04 - Math.cos(a) * 0.05 + 0.04, 0.27); sm.add(e); }
    const nose = mesh(new THREE.ConeGeometry(0.045, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0xd8641c, roughness: 0.6 })); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.14, 0.45); sm.add(nose);
    const scarf = mesh(new THREE.TorusGeometry(0.33, 0.08, 16, 48), M.knitRed); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.86; sm.add(scarf);
    const tail = mesh(RB_(0.16, 0.6, 0.06, 0.03), M.knitRed); tail.position.set(0.22, 1.55, 0.32); tail.rotation.z = 0.2; sm.add(tail);
    const hat = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.32, 32), M.iron); hat.position.y = 2.55; sm.add(hat);
    const brim = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 32), M.iron); brim.position.y = 2.4; sm.add(brim);
    for (const s of [-1, 1]) { const arm = mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.9, 6), M.bark); arm.position.set(s * 0.72, 1.6, 0); arm.rotation.z = s * 1.1; sm.add(arm); }
  }
  [[45], [135], [225], [315]].forEach(([a]) => {
    const th = a * deg, b = new THREE.Group(); b.position.set(Math.cos(th) * 6.6, 0, Math.sin(th) * 6.6); b.rotation.y = -th - Math.PI / 2; scene.add(b);
    for (let i = 0; i < 3; i++) b.add(mesh(RB_(1.8, 0.06, 0.13, 0.02), M.walnutBox(1)).translateY(0.46).translateZ(-0.15 + i * 0.15));
    for (const sx of [-0.8, 0.8]) b.add(mesh(new THREE.BoxGeometry(0.06, 0.46, 0.42), M.iron).translateX(sx).translateY(0.23));
    b.add(mesh(RB_(1.75, 0.1, 0.44, 0.045), M.snow).translateY(0.53));
  });

  // ------------------------------------------------------------ pines on the outskirts
  const pineGeo = snowyPineGeometry(3, 7, 2.3);
  const placements = [];
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2, R = 37 + r() * 15, x = Math.cos(a) * R, z = Math.sin(a) * R;
    if (Math.hypot(x + 15, z + 31) < 12) continue;
    const s = 0.7 + r() * 0.7;
    placements.push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundY(x, z) - 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), new THREE.Vector3(s, s * (0.85 + r() * 0.3), s)));
  }
  const pg = new THREE.InstancedMesh(pineGeo.green, new THREE.MeshStandardMaterial({ color: 0x173a22, roughness: 0.85, normalMap: M.tex.bark.normalMap }), placements.length);
  const ps = new THREE.InstancedMesh(pineGeo.snow, M.snow, placements.length);
  placements.forEach((m, i) => { pg.setMatrixAt(i, m); ps.setMatrixAt(i, m); });
  pg.castShadow = ps.castShadow = true; pg.receiveShadow = ps.receiveShadow = true;
  scene.add(pg, ps);

  // ------------------------------------------------------------ falling snow: real flakes, plus big glitter flakes of the globe itself
  const flakes = makeSnow({ count: 70000, center: new THREE.Vector3(0, 0, 0), radius: 42, bottom: 0, height: 44, size: 0.06, speed: 1.1, sway: 0.5, color: new THREE.Color(0.62, 0.66, 0.78), seed: 11, nearFade: 0.5, exMin: shopExMin, exMax: shopExMax, fadeMin: new THREE.Vector3(WB.x - 2.2, -1, WB.z), fadeMax: new THREE.Vector3(WB.x + 2.2, 4.5, WB.z + 4.5) });
  const glitter = makeSnow({ count: 1300, center: GB.clone().setY(0), radius: 58, bottom: -18, height: 96, size: 0.5, speed: 3.2, sway: 1.6, color: new THREE.Color(0.45, 0.47, 0.52), seed: 12, nearFade: 7, clipCenter: GB, clipRadius: 58.8, sparkle: 1, exMin: shopExMin, exMax: shopExMax, fadeMin: new THREE.Vector3(WB.x - 2.2, -1, WB.z), fadeMax: new THREE.Vector3(WB.x + 2.2, 4.5, WB.z + 4.5) });
  scene.add(flakes.points, glitter.points);
  anim.push((t) => { flakes.set(t); glitter.set(t); });

  // ------------------------------------------------------------ light
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.2, 0.27, 0.48), new THREE.Color(0.3, 0.32, 0.4), 0.2); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(new THREE.Color(0.6, 0.7, 1.0), 0.42);
  moonL.position.copy(moonDir).multiplyScalar(60); moonL.target.position.set(0, 0, 0);
  moonL.castShadow = true; moonL.shadow.mapSize.set(4096, 4096); moonL.shadow.bias = -0.0004; moonL.shadow.normalBias = 0.03;
  Object.assign(moonL.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 130 });
  scene.add(moonL, moonL.target);

  return {
    scene, anim, portal, portalMat, shopGlassMat, fog,
    hideForEnv: [portal, shopGlass, flakes.points, glitter.points, dressed.bulbs, fb, star, lampGlassMesh],
    update(t) { for (const f of anim) f(t); void flicker; },
  };
}

// Stained glass for the church's rose window: twelve petals, an inner ring of roundels,
// leaded lines and slightly uneven glass so it glows like a lamp-lit window, not a disc.
function roseWindowTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(404);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  const cols = ['#162c6e', '#7c1016', '#a8721e', '#16502a', '#3e1a5a', '#1d4c80'];
  const R = S * 0.48;
  // outer petals
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const r0 = R * (0.38 + k * 0.2), r1 = R * (0.58 + k * 0.2);
      g.beginPath(); g.arc(0, 0, r1, a0 + 0.02, a1 - 0.02); g.arc(0, 0, r0, a1 - 0.02, a0 + 0.02, true); g.closePath();
      g.fillStyle = cols[(i + k * 2) % cols.length]; g.globalAlpha = 0.75 + r() * 0.25; g.fill();
    }
  }
  g.globalAlpha = 1;
  // inner roundels
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath(); g.arc(Math.cos(a) * R * 0.27, Math.sin(a) * R * 0.27, R * 0.1, 0, 7);
    g.fillStyle = i % 2 ? '#d99a2b' : '#a3161c'; g.fill();
  }
  g.beginPath(); g.arc(0, 0, R * 0.14, 0, 7); g.fillStyle = '#e8c062'; g.fill();
  // glass mottling
  for (let i = 0; i < 2500; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
    g.fillStyle = `rgba(${r() < 0.5 ? '255,240,200' : '0,0,0'},${0.04 + r() * 0.08})`;
    g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 4 + r() * 14, 0, 7); g.fill();
  }
  // lead lines
  g.strokeStyle = '#000'; g.lineWidth = 9;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(0, 0, R * (0.38 + k * 0.2), 0, 7); g.stroke(); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.38, Math.sin(a) * R * 0.38); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.stroke(); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * R * 0.27, Math.sin(a) * R * 0.27, R * 0.1, 0, 7); g.stroke(); }
  g.beginPath(); g.arc(0, 0, R * 0.14, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

