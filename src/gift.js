// Santa's present: crimson paper with gold snowflakes, satin ribbon with a six-loop bow and a tag.
// It opens in stages (bow flies off, ribbons slip away, the lid lifts and drops beside the box)
// and a snow globe rises out of it: walnut base, brass plaque, real glass, and a tiny North Pole
// inside with its own snow falling.
import * as THREE from 'three';
import { RB, lathe, mesh, add, taperTube, lumpy, V } from './kit.js';
import { rng, clamp, lerp, smooth } from './util.js';
import { glowSprite } from './lantern.js';

function paperTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1024, 1024); grd.addColorStop(0, '#8e0f17'); grd.addColorStop(1, '#6f0a12');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
  const r = rng(5);
  // fine paper grain
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,220,220' : '40,0,0'},${r() * 0.05})`; g.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1); }
  // gold snowflakes, six arms with side branches
  const flake = (x, y, s, a0) => {
    g.save(); g.translate(x, y); g.rotate(a0); g.strokeStyle = '#e3bd6a'; g.lineCap = 'round'; g.lineWidth = s * 0.07;
    for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s); g.moveTo(0, -s * 0.55); g.lineTo(s * 0.22, -s * 0.78); g.moveTo(0, -s * 0.55); g.lineTo(-s * 0.22, -s * 0.78); g.moveTo(0, -s * 0.3); g.lineTo(s * 0.14, -s * 0.44); g.moveTo(0, -s * 0.3); g.lineTo(-s * 0.14, -s * 0.44); g.stroke(); }
    g.restore();
  };
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) flake(x * 171 + (y % 2) * 85 + 60, y * 171 + 60, 34 + (x * 7 + y * 3) % 12, (x + y) * 0.4);
  for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(227,189,106,0.8)'; g.beginPath(); g.arc(r() * 1024, r() * 1024, 2 + r() * 2.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // gold ink is shinier than the paper: matching roughness map
  const c2 = document.createElement('canvas'); c2.width = c2.height = 1024; const g2 = c2.getContext('2d');
  g2.drawImage(c, 0, 0); const id = g2.getImageData(0, 0, 1024, 1024); const d = id.data;
  for (let i = 0; i < d.length; i += 4) { const gold = d[i + 1] > 120 ? 1 : 0; const v = gold ? 70 : 150; d[i] = v; d[i + 1] = v; d[i + 2] = v; }
  g2.putImageData(id, 0, 0);
  const rt = new THREE.CanvasTexture(c2); rt.wrapS = rt.wrapT = THREE.RepeatWrapping;
  return { map: t, roughnessMap: rt };
}

function tagTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 300; const g = c.getContext('2d');
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, 512, 300);
  g.strokeStyle = '#a0782e'; g.lineWidth = 6; g.strokeRect(14, 14, 484, 272);
  g.fillStyle = '#7a1418'; g.textAlign = 'center'; g.font = 'italic 64px Georgia'; g.fillText('For you', 256, 125);
  g.fillStyle = '#3a2a1a'; g.font = 'italic 44px Georgia'; g.fillText('with love, S.C.', 256, 205);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function plaqueTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#b48a3c'; g.fillRect(0, 0, 512, 160);
  g.fillStyle = '#4a3410'; g.textAlign = 'center'; g.font = 'bold 48px Georgia'; g.fillText('NORTH POLE LANE', 256, 72); g.font = 'italic 36px Georgia'; g.fillText('Christmas 2026', 256, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// The PINEWOOD snow globe, as in the Snow Globe Loop project: a walnut base with two brass rings and an
// engraved plaque, and glass that is a portal into the whole PINEWOOD village (rendered from a camera
// mapped into the sphere every frame it is visible), under a reflective shell with fingerprints and dust.
export const GLOBE_R = 0.075, GLOBE_CY = 0.115;
function snowGlobe(M, PW) {
  const g = new THREE.Group();
  const prof = [[0.0, 0], [0.086, 0], [0.09, 0.003], [0.091, 0.011], [0.087, 0.015], [0.083, 0.016], [0.08, 0.019], [0.074, 0.028], [0.072, 0.034], [0.074, 0.039], [0.078, 0.042], [0.077, 0.046], [0.07, 0.048], [0.066, 0.052], [0.062, 0.056], [0.06, 0.06]];
  for (const rr of [0.052, 0.045, 0.036, 0.026, 0.014, 0.0]) prof.push([rr, GLOBE_CY - Math.sqrt(GLOBE_R * GLOBE_R - rr * rr) - 0.0025]);
  const walnut = PW ? PW.M.walnut : M.walnut;
  const brass = PW ? PW.M.brassPolished : M.brassPolished;
  g.add(mesh(lathe(prof, 96), walnut));
  const ring = mesh(new THREE.TorusGeometry(0.0585, 0.0032, 16, 96), brass); ring.rotation.x = Math.PI / 2; ring.position.y = 0.0595; g.add(ring);
  const ring2 = mesh(new THREE.TorusGeometry(0.0785, 0.0018, 12, 96), brass); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.043; g.add(ring2);
  let plaqueMat;
  if (PW) {
    const lab = PW.labelTextures({ w: 1024, h: 256, bg: '#b88a45', fg: '#3a2412', border: true, lines: [{ text: 'NORTH POLE LANE', y: 0.42, size: 0.3, spacing: 10 }, { text: 'Christmas Eve', y: 0.8, size: 0.2, italic: true, weight: 400 }] });
    plaqueMat = new THREE.MeshPhysicalMaterial({ map: lab.map, normalMap: lab.normalMap, normalScale: new THREE.Vector2(-1, -1), metalness: 0.95, roughness: 0.3, clearcoat: 0.4 });
  } else plaqueMat = new THREE.MeshPhysicalMaterial({ map: plaqueTexture(), metalness: 0.95, roughness: 0.3 });
  const plaque = mesh(new THREE.CylinderGeometry(0.0745, 0.0745, 0.013, 48, 1, true, -0.42, 0.84), plaqueMat, false, true); plaque.position.y = 0.0315; g.add(plaque);
  // the glass: a portal into the village, plus a reflective shell over it
  const portalMat = PW ? PW.portalMaterial({ fallA: 0x0b1428, fallB: 0x7a6a50, rim: 1 }) : new THREE.MeshBasicMaterial({ color: 0x223355 });
  const portal = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R * 0.997, 160, 120), portalMat); portal.position.y = GLOBE_CY; g.add(portal);
  const smudge = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const gx = c.getContext('2d'); const rs = rng(31);
    gx.fillStyle = 'rgb(6,6,6)'; gx.fillRect(0, 0, 1024, 512);
    for (let k = 0; k < 7; k++) { const cx = 200 + rs() * 700, cy = 120 + rs() * 300, rr = 22 + rs() * 26, a = rs() * 3; for (let i = 0; i < 16; i++) { gx.strokeStyle = `rgba(90,90,90,${0.25 + rs() * 0.15})`; gx.lineWidth = 2.2; gx.beginPath(); gx.ellipse(cx, cy, rr * (i / 16) * 1.3 + 2, rr * (i / 16) + 2, a, 0.3 + rs(), Math.PI * 2 - 0.3 + rs() * 0.4); gx.stroke(); } }
    for (let i = 0; i < 260; i++) { gx.fillStyle = `rgba(160,160,160,${0.3 + rs() * 0.5})`; gx.fillRect(rs() * 1024, rs() * 512, 1.5, 1.5); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  })();
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 1, roughnessMap: smudge, ior: 1.5, specularIntensity: 1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.9 });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 160, 120), glassMat); glass.position.y = GLOBE_CY; g.add(glass);
  g.userData = { portal, portalMat, glassMat, R: GLOBE_R, cy: GLOBE_CY, snowMat: { uniforms: { uT: { value: 0 } } } };
  window.__globe = g;
  return g;
}

export function buildGift(M, PW = null) {
  const W = 0.36, H = 0.27, D = 0.36;
  const root = new THREE.Group();
  const box = new THREE.Group(); root.add(box);
  const P = paperTexture();
  const paper = new THREE.MeshPhysicalMaterial({ map: P.map, roughnessMap: P.roughnessMap, roughness: 1, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color(1, 0.6, 0.6) });
  const satin = new THREE.MeshPhysicalMaterial({ color: 0x0f5a34, roughness: 0.28, sheen: 1, sheenColor: new THREE.Color(0.5, 1, 0.7), sheenRoughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15, side: THREE.DoubleSide });
  const inside = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.9, side: THREE.BackSide });
  // box body: open-top shell, so the inside is real when the lid comes off
  const body = new THREE.Group(); box.add(body);
  // open-topped box: four paper-covered walls and a floor (rounded outer edges)
  const T = 0.007;
  for (const [x, z, w, d] of [[0, D / 2 - T / 2, W, T], [0, -D / 2 + T / 2, W, T], [W / 2 - T / 2, 0, T, D - 2 * T], [-W / 2 + T / 2, 0, T, D - 2 * T]]) add(body, RB(w, H * 0.86, d, 0.003), paper, x, H * 0.43, z);
  add(body, RB(W, T, D, 0.003), paper, 0, T / 2, 0);
  // the box's inner walls and floor (cardboard), so the inside reads as a real box
  const card = new THREE.MeshStandardMaterial({ color: 0xe9dcc2, roughness: 0.92, normalMap: M.tex.felt.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  for (const [x, z, w, d] of [[0, D / 2 - 0.006, W - 0.012, 0.004], [0, -D / 2 + 0.006, W - 0.012, 0.004], [W / 2 - 0.006, 0, 0.004, D - 0.012], [-W / 2 + 0.006, 0, 0.004, D - 0.012]]) add(body, new THREE.BoxGeometry(w, H * 0.84, d), card, x, H * 0.43, z, 0, 0, 0, false);
  add(body, new THREE.BoxGeometry(W - 0.012, 0.004, D - 0.012), card, 0, 0.012, 0, 0, 0, 0, false);
  // tissue paper peeking out once open
  const tissue = new THREE.Group(); body.add(tissue); tissue.visible = false;
  const tissueM = new THREE.MeshPhysicalMaterial({ color: 0xfbf3ea, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(1, 0.95, 0.9), side: THREE.DoubleSide, transmission: 0, emissive: 0x2a1a08, emissiveIntensity: 0.4 });
  for (let k = 0; k < 3; k++) {
    // a sheet tucked in the box, crumpled, its corners draped over the rim
    const tg = new THREE.PlaneGeometry(W * 1.08, D * 1.08, 40, 40); tg.rotateX(-Math.PI / 2); tg.rotateY(k * 0.7 + 0.3);
    const tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i), z = tp.getZ(i);
      const out = Math.max(Math.abs(x) - W * 0.44, Math.abs(z) - D * 0.44, 0);
      // a soft hollow in the middle (where the globe sat), puffs rising toward the rim, small flaps over it
      let y = -0.035 + Math.hypot(x, z) * 0.2 + Math.sin(x * 90 + k) * Math.sin(z * 70 + k * 2) * 0.008 + Math.sin(x * 230 + z * 170) * 0.002;
      if (out > 0) y = 0.02 + Math.sin(x * 60 + z * 40 + k) * 0.01 - out * 0.4;
      tp.setXYZ(i, Math.max(-W * 0.5 - 0.004, Math.min(W * 0.5 + 0.004, x)), y + k * 0.006, Math.max(-D * 0.5 - 0.004, Math.min(D * 0.5 + 0.004, z)));
    }
    tg.computeVertexNormals();
    const tm = mesh(tg, tissueM, false, true); tm.position.y = H * 0.84; tissue.add(tm);
  }
  // ribbons on the body
  const rbW = 0.045, th = 0.003;
  const bodyRib = new THREE.Group(); body.add(bodyRib);
  add(bodyRib, new THREE.BoxGeometry(W + th * 2, H * 0.86, rbW), satin, 0, H * 0.43, 0);
  add(bodyRib, new THREE.BoxGeometry(rbW, H * 0.86, D + th * 2), satin, 0, H * 0.43, 0);
  // lid
  const lid = new THREE.Group(); lid.position.y = H * 0.84; box.add(lid);
  add(lid, RB(W * 1.035, H * 0.2, D * 1.035, 0.006), paper, 0, H * 0.1 - H * 0.02, 0);
  const lidRib = new THREE.Group(); lid.add(lidRib);
  add(lidRib, new THREE.BoxGeometry(W * 1.035 + th * 2, H * 0.2 + th * 2, rbW), satin, 0, H * 0.08, 0);
  add(lidRib, new THREE.BoxGeometry(rbW, H * 0.2 + th * 2, D * 1.035 + th * 2), satin, 0, H * 0.08, 0);
  // six-loop bow with two tails and a knot
  const bow = new THREE.Group(); bow.position.y = H * 0.18 + 0.004; lid.add(bow);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.3;
    const loopG = new THREE.TorusGeometry(0.048, 0.012, 10, 40, Math.PI * 1.7); loopG.scale(1, 0.55, 0.28);
    const loop = mesh(loopG, satin); loop.rotation.set(0, a, 0); loop.rotateZ(Math.PI / 2 + 0.35); loop.translateY(0.0); loop.position.set(Math.cos(a) * 0.045, 0.03, -Math.sin(a) * 0.045); bow.add(loop);
  }
  for (const s of [-1, 1]) { const tail = mesh(taperTube([V(0, 0.01, 0), V(s * 0.05, 0.004, 0.04), V(s * 0.09, 0.002, 0.1), V(s * 0.1, -0.02, 0.15)], () => 0.012, 16, 4), satin); tail.scale.set(1, 0.3, 1); bow.add(tail); }
  add(bow, new THREE.SphereGeometry(0.022, 20, 14), satin, 0, 0.02, 0);
  // tag on a string
  const tag = new THREE.Group(); tag.position.set(W * 0.25, H * 0.2, D * 0.3); lid.add(tag);
  const tagM = mesh(RB(0.09, 0.003, 0.055, 0.001), new THREE.MeshStandardMaterial({ map: tagTexture(), roughness: 0.85 })); tagM.rotation.set(0, -0.5, 0); tagM.position.y = 0.002; tag.add(tagM);
  // the snow globe waits inside
  const globe = snowGlobe(M, PW); globe.position.y = 0.012; globe.scale.setScalar(1.6); box.add(globe); globe.visible = false;
  // inner light
  const inGlow = glowSprite(0xffc070, 0.75, 1.0); inGlow.position.y = H * 0.95; box.add(inGlow); inGlow.material.opacity = 0;
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 0.9), transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });


  const ctl = {
    root, box, lid, bow, bodyRib, lidRib, globe, glowM, tissue, H,
    // s = seconds since opening started (null = closed)
    setOpen(s, t) {
      if (s === null) {
        bow.position.set(0, H * 0.18 + 0.004, 0); bow.rotation.set(0, 0, 0); bow.scale.setScalar(1); bow.visible = true;
        bodyRib.visible = lidRib.visible = true; bodyRib.scale.set(1, 1, 1); lidRib.scale.set(1, 1, 1);
        lid.position.set(0, H * 0.84, 0); lid.rotation.set(0, 0, 0); tag.visible = true;
        globe.visible = false; globe.position.set(0, 0.012, 0); globe.rotation.set(0, 0, 0); glowM.opacity = 0; inGlow.material.opacity = 0; tissue.visible = false;
        return;
      }
      // 1) the bow tugs, then lifts away spinning
      const b = smooth(0.0, 0.7, s);
      bow.position.set(b * 0.25, H * 0.18 + 0.004 + b * 0.4 - b * b * 0.1, -b * 0.1); bow.rotation.set(b * 1.2, b * 4, b * 0.6); bow.scale.setScalar(1 - smooth(0.4, 0.75, s)); bow.visible = s < 0.75;
      // 2) ribbons slip off sideways
      const rr = smooth(0.35, 0.95, s);
      bodyRib.scale.set(1 - rr, 1 - rr * 0.2, 1 - rr); lidRib.scale.set(1 - rr, 1, 1 - rr); bodyRib.visible = lidRib.visible = rr < 0.99;
      tag.visible = s < 0.9;
      // 3) the lid lifts, tips and drops beside the box
      const l1 = smooth(0.9, 1.4, s), l2 = smooth(1.4, 2.0, s);
      lid.position.set(l2 * (0.42), H * 0.84 + l1 * 0.18 - l2 * (H * 0.84 + 0.18 - 0.0), l2 * 0.05);
      lid.rotation.set(0, l2 * 0.6, -l1 * 0.25 - l2 * 0.05);
      // 4) light from inside, tissue, and the globe rising
      glowM.opacity = smooth(1.1, 1.6, s) * (1 - smooth(3.4, 4.6, s) * 0.7); inGlow.material.opacity = glowM.opacity * 0.8;
      tissue.visible = s > 1.2;
      globe.visible = s > 1.5;
      const up = smooth(1.6, 3.6, s);
      // rises out of the box and floats toward you, turning slowly, bobbing a little
      globe.position.set(0, 0.012 + up * 0.42 + Math.sin(t * 1.3) * 0.01 * up, up * 0.4);
      globe.rotation.y = Math.sin((s - 1.6) * 0.45) * 0.45 * up;
      globe.scale.setScalar(1.6 + up * 1.0);
      globe.userData.snowMat.uniforms.uT.value = t;
    },
  };
  ctl.setOpen(null, 0);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return ctl;
}
