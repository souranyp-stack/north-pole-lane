// The lantern you carry: a hexagonal brass carriage lantern with frosted glass, a beeswax candle,
// a pierced crown, a red velvet bow and a holly sprig on the bail. It hangs at the lower right of
// the view, swings with your walk, and its beam follows the pointer.
import * as THREE from 'three';
import { lathe, mesh, add, RB, taperTube } from './kit.js';
import { rng } from './util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function frostCanvas(seed = 3) {
  const r = rng(seed);
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 512);
  // frost creeps up from the bottom and in from the edges
  const grd = g.createLinearGradient(0, 512, 0, 0); grd.addColorStop(0, 'rgba(255,255,255,0.85)'); grd.addColorStop(0.28, 'rgba(255,255,255,0.25)'); grd.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 512);
  for (const x of [0, 256]) { const e = g.createLinearGradient(x, 0, x === 0 ? 40 : 216, 0); e.addColorStop(0, 'rgba(255,255,255,0.5)'); e.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = e; g.fillRect(0, 0, 256, 512); }
  // fern-like crystals
  g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1;
  const fern = (x, y, a, len, depth) => {
    if (depth <= 0 || len < 3) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.globalAlpha = 0.25 + depth * 0.12; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    const n = 4;
    for (let i = 1; i <= n; i++) { const t = i / (n + 1), px = x + (x2 - x) * t, py = y + (y2 - y) * t; fern(px, py, a - 0.9, len * 0.38, depth - 1); fern(px, py, a + 0.9, len * 0.38, depth - 1); }
  };
  for (let i = 0; i < 14; i++) fern(r() * 256, 512 - r() * 60, -Math.PI / 2 + (r() - 0.5) * 1.4, 40 + r() * 80, 3);
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function hollyLeafGeometry(len = 0.05, seed = 1) {
  const r = rng(seed);
  const s = new THREE.Shape();
  const pts = [];
  const spikes = 4;
  for (let i = 0; i <= spikes * 2; i++) {
    const t = i / (spikes * 2), y = t * len, w = Math.sin(Math.PI * Math.pow(t, 0.85)) * len * 0.27;
    pts.push([w * (i % 2 ? 0.62 : 1.0) + (i % 2 ? 0 : len * 0.02 * r()), y]);
  }
  s.moveTo(0, 0);
  for (const [x, y] of pts) s.lineTo(x, y);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(-pts[i][0], pts[i][1]);
  const g = new THREE.ShapeGeometry(s, 3);
  // fold along the midrib and curl the tip
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.abs(x) * 0.55 + Math.pow(y / len, 2) * len * 0.15 + Math.sin(x / len * 30) * 0.0015); }
  g.computeVertexNormals();
  return g;
}

export function hollySprig(M, scale = 1, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  for (let i = 0; i < 3; i++) {
    const leaf = mesh(hollyLeafGeometry(0.05 * scale, seed + i), M.holly);
    leaf.rotation.set(-0.6 + r() * 0.3, 0, (i - 1) * 1.0 + (r() - 0.5) * 0.3);
    g.add(leaf);
  }
  for (let i = 0; i < 3; i++) add(g, new THREE.SphereGeometry(0.0065 * scale, 14, 10), M.berry, (i - 1) * 0.008 * scale, 0.003 * scale, 0.008 * scale + (i % 2) * 0.004 * scale);
  return g;
}

export function makeBow(mat, s) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(s * 0.35, s * 0.11, 14, 36), mat); loop.scale.set(1, 0.6, 0.32); loop.position.x = sx * s * 0.32; loop.rotation.z = sx * 0.25; g.add(loop);
    const tail = mesh(RB(s * 0.17, s * 0.85, s * 0.035, s * 0.015), mat); tail.position.set(sx * s * 0.16, -s * 0.48, 0.01); tail.rotation.z = sx * 0.32; g.add(tail);
  }
  const knot = mesh(new THREE.SphereGeometry(s * 0.14, 18, 12), mat); knot.scale.set(1, 1, 0.6); g.add(knot);
  return g;
}

export function flameMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBoost: { value: 1 } },
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uTime;
      void main(){ vec3 p = position; float k = clamp(p.y / 0.03, 0.0, 1.0);
        p.x += sin(uTime * 9.0 + p.y * 120.0) * 0.0012 * k * k; p.z += cos(uTime * 7.0 + p.y * 90.0) * 0.001 * k * k;
        vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uBoost;
      void main(){ float y = clamp(vP.y / 0.03, 0.0, 1.0); float rim = abs(dot(vN, vV));
        vec3 core = vec3(1.0, 0.92, 0.7) * 9.0; vec3 outer = vec3(1.0, 0.45, 0.08) * 5.0; vec3 base = vec3(0.15, 0.25, 1.0) * 2.5;
        vec3 c = mix(outer, core, pow(rim, 1.5)); c = mix(base, c, smoothstep(0.0, 0.18, y));
        float a = smoothstep(0.0, 0.5, rim) * (1.0 - smoothstep(0.75, 1.0, y) * 0.6);
        gl_FragColor = vec4(c * uBoost * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

export function glowSprite(color = 0xffb060, size = 0.3, strength = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.15, 'rgba(255,255,255,0.45)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.08)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.SpriteMaterial({ map: t, color: new THREE.Color(color).multiplyScalar(strength), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}

// A hexagonal brass lantern body (used for the carried lantern and, smaller, along the lane).
export function lanternBody(M, { h = 0.26, r = 0.075, frost = true, glassMat = null, seed = 1 } = {}) {
  const g = new THREE.Group();
  const R = r;
  // base: stepped hex plinth
  const base = mesh(lathe([[0, 0], [R * 0.9, 0], [R * 1.02, 0.008], [R * 1.02, 0.02], [R * 0.92, 0.028], [R * 0.9, 0.034], [0, 0.034]], 6), M.brass);
  base.rotation.y = Math.PI / 6; g.add(base);
  const feet = new THREE.Group(); g.add(feet);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(feet, new THREE.SphereGeometry(R * 0.09, 12, 8), M.brassDark, Math.cos(a) * R * 0.95, -0.004, Math.sin(a) * R * 0.95); }
  const y0 = 0.034, y1 = h * 0.72;
  // corner posts with ball knuckles
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, x = Math.cos(a) * R * 0.92, z = Math.sin(a) * R * 0.92;
    add(g, new THREE.CylinderGeometry(R * 0.045, R * 0.045, y1 - y0, 8), M.brass, x, (y0 + y1) / 2, z);
    add(g, new THREE.SphereGeometry(R * 0.07, 12, 8), M.brass, x, y1 + 0.002, z);
  }
  // glass panes with frost
  const fmap = frost ? frostCanvas(seed) : null;
  const gm = glassMat || new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, side: THREE.DoubleSide });
  const frostMat = fmap ? new THREE.MeshStandardMaterial({ color: 0xe8f2ff, alphaMap: fmap, transparent: true, opacity: 0.6, roughness: 0.8, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffb070, emissiveIntensity: 0.0 }) : null;
  const side = 2 * R * 0.92 * Math.sin(Math.PI / 6);
  // the six panes (glass, frost) and their glazing bars are each merged into one mesh: 3 draws, not 18
  const glassG = [], frostG = [], barG = [];
  const o3 = new THREE.Object3D();
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * Math.PI * 2, apo = R * 0.92 * Math.cos(Math.PI / 6);
    o3.position.set(Math.cos(a) * apo, (y0 + y1) / 2, Math.sin(a) * apo); o3.rotation.set(0, -a + Math.PI / 2, 0); o3.scale.setScalar(1); o3.updateMatrix();
    glassG.push(new THREE.PlaneGeometry(side * 0.94, y1 - y0).applyMatrix4(o3.matrix));
    if (frostMat) { o3.position.x *= 1.002; o3.position.z *= 1.002; o3.updateMatrix(); frostG.push(new THREE.PlaneGeometry(side * 0.94, y1 - y0).applyMatrix4(o3.matrix)); }
    o3.position.set(Math.cos(a) * apo * 1.01, y0 + (y1 - y0) * 0.33, Math.sin(a) * apo * 1.01); o3.updateMatrix();
    barG.push(new THREE.BoxGeometry(side * 0.9, R * 0.03, R * 0.03).toNonIndexed().applyMatrix4(o3.matrix));
  }
  g.add(mesh(mergeGeometries(glassG), gm, false, false));
  if (frostMat) g.add(mesh(mergeGeometries(frostG), frostMat, false, false));
  g.add(mesh(mergeGeometries(barG), M.brass));
  // top band, hex roof, pierced crown, finial
  const band = mesh(lathe([[R * 0.98, y1], [R * 1.08, y1 + 0.006], [R * 1.08, y1 + 0.018], [R * 0.9, y1 + 0.022]], 6), M.brass); band.rotation.y = Math.PI / 6; g.add(band);
  const roof = mesh(lathe([[R * 1.12, y1 + 0.02], [R * 0.75, y1 + 0.05], [R * 0.42, y1 + 0.068], [R * 0.36, y1 + 0.07]], 6), M.brass); roof.rotation.y = Math.PI / 6; g.add(roof);
  const crown = new THREE.Group(); crown.position.y = y1 + 0.07; g.add(crown);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(crown, new THREE.CylinderGeometry(R * 0.02, R * 0.02, 0.026, 6), M.brassDark, Math.cos(a) * R * 0.33, 0.013, Math.sin(a) * R * 0.33); }
  const cap = mesh(lathe([[R * 0.38, 0.026], [R * 0.25, 0.04], [R * 0.08, 0.05], [R * 0.06, 0.056], [0, 0.058]], 24), M.brass); crown.add(cap);
  const fin = mesh(new THREE.SphereGeometry(R * 0.1, 16, 12), M.brass); fin.position.y = 0.06; crown.add(fin);
  // bail ring
  const ring = mesh(new THREE.TorusGeometry(R * 0.38, R * 0.045, 12, 40), M.brass); ring.position.y = 0.1; crown.add(ring);
  g.userData.top = y1 + 0.07 + 0.1 + R * 0.38;
  g.userData.y0 = y0; g.userData.y1 = y1; g.userData.frostMat = frostMat;
  return g;
}

export function candle(M, { h = 0.07, r = 0.016, mat } = {}) {
  const g = new THREE.Group();
  // wax with a melted crater and two drips
  g.add(mesh(lathe([[0, 0], [r, 0], [r, h], [r * 0.96, h + 0.003], [r * 0.55, h - 0.004], [0, h - 0.005]], 32), mat || M.wax, false, true));
  for (let i = 0; i < 2; i++) { const a = i * 2.4 + 0.5; const d = mesh(new THREE.CapsuleGeometry(r * 0.16, h * 0.35 + i * 0.01, 4, 10), mat || M.wax, false); d.position.set(Math.cos(a) * r, h - h * 0.22 - i * 0.008, Math.sin(a) * r); g.add(d); }
  add(g, new THREE.CylinderGeometry(0.0008, 0.0008, 0.008, 6), new THREE.MeshStandardMaterial({ color: 0x0c0806 }), 0, h - 0.001, 0, 0, 0, 0, false);
  const flame = new THREE.Mesh(lathe([[0, 0], [0.0042, 0.005], [0.005, 0.011], [0.0034, 0.02], [0, 0.031]], 20), flameMaterial());
  flame.position.y = h + 0.002; g.add(flame);
  g.userData.flame = flame; g.userData.flameTop = h + 0.012;
  return g;
}

export function buildCarriedLantern(M) {
  const root = new THREE.Group();        // attached to the camera
  const pivot = new THREE.Group();       // hangs from the bail, swings
  root.add(pivot);
  const body = lanternBody(M, { h: 0.27, r: 0.078, seed: 4 });
  body.position.y = -body.userData.top;
  pivot.add(body);
  const c = candle(M, { h: 0.075, r: 0.019 });
  c.position.y = body.userData.y0; body.add(c);
  // glow halos
  const glow = glowSprite(0xffa050, 0.16, 0.9); glow.position.y = body.userData.y0 + c.userData.flameTop; body.add(glow);
  const glow2 = glowSprite(0xff8030, 0.42, 0.18); glow2.position.copy(glow.position); body.add(glow2);
  // velvet bow and holly on the crown
  const bow = makeBow(M.velvetRed, 0.07); bow.position.set(0, body.userData.top - 0.075, 0.032); bow.rotation.x = -0.15; body.add(bow);
  const holly = hollySprig(M, 1.0, 7); holly.position.set(0.02, body.userData.top - 0.07, 0.03); holly.rotation.set(0.4, 0.3, -0.5); body.add(holly);
  // a little snow resting on the roof
  const sn = mesh(new THREE.SphereGeometry(0.06, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), M.snow); sn.scale.set(1, 0.32, 1); sn.position.y = body.userData.y1 + 0.03; body.add(sn);
  // handle the hand holds: a leather-wrapped grip above the bail
  const grip = mesh(taperTube([new THREE.Vector3(-0.05, 0.0, 0), new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0.05, 0.0, 0)], () => 0.009, 12, 10), M.leatherBrown);
  pivot.add(grip);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const flamePos = new THREE.Object3D(); flamePos.position.copy(glow.position); body.add(flamePos);
  return { root, pivot, body, flame: c.userData.flame, glows: [glow, glow2], flamePos, frostMat: body.userData.frostMat };
}
