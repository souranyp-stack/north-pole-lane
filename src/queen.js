// The Snow Queen (after Andersen's tale): a crystal sleigh drawn by two white reindeer sweeps across
// the night sky over the lane, the Queen in a white fur coat and tall fur cap with an ice crown,
// her star-dusted cape streaming behind, scattering frost from her sceptre. Leaves a glittering trail.
import * as THREE from 'three';
import { RB, lathe, mesh, add, taperTube, lumpy, V } from './kit.js';
import { rng, clamp, smooth } from './util.js';
import { furMesh } from './fur.js';
import { buildReindeer } from './creatures.js';
import { ICE, WHITE, SNOW } from './magic.js';

function capeTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 1024); grd.addColorStop(0, '#dfeeff'); grd.addColorStop(0.5, '#9cc4ee'); grd.addColorStop(1, '#5d8ccc');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 1024);
  const r = rng(13);
  for (let i = 0; i < 260; i++) { const x = r() * 512, y = r() * 1024, s = 2 + r() * 7; g.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, rr = k % 2 ? s * 0.35 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildSnowQueen(ctx, magic) {
  const { M } = ctx;
  const root = new THREE.Group(); root.visible = false;
  const crystal = new THREE.MeshPhysicalMaterial({ color: 0x1a3a86, metalness: 0.45, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 1.0, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 600], emissive: 0x0c2050, emissiveIntensity: 0.35, envMapIntensity: 2.4 });
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xe8eef6, metalness: 1, roughness: 0.12, clearcoat: 1 });
  const velvetBlue = M.velvetGreen.clone(); velvetBlue.color = new THREE.Color(0x1a2f6a); velvetBlue.sheenColor = new THREE.Color(0.5, 0.7, 1);
  // ---- sleigh (local +z forward)
  const sl = new THREE.Group(); root.add(sl);
  const s = new THREE.Shape();
  s.moveTo(-1.0, 0.35); s.bezierCurveTo(-1.15, 0.7, -1.15, 1.3, -0.95, 1.5); s.bezierCurveTo(-0.85, 1.6, -0.7, 1.5, -0.65, 1.3);
  s.bezierCurveTo(-0.5, 1.0, -0.2, 0.9, 0.2, 0.92); s.bezierCurveTo(0.6, 0.95, 0.75, 1.2, 0.85, 1.6);  // swan neck rising at the front
  s.bezierCurveTo(0.92, 1.9, 1.2, 1.95, 1.25, 1.75); s.bezierCurveTo(1.3, 1.6, 1.15, 1.5, 1.05, 1.58); s.bezierCurveTo(1.0, 1.3, 1.0, 0.7, 0.8, 0.35); s.lineTo(-1.0, 0.35);
  const ext = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 28 });
  ext.rotateY(-Math.PI / 2); // profile x -> -z ... make +x of the profile point forward (+z)
  for (const sz of [-1, 1]) { const p = mesh(ext, crystal); p.position.x = sz * 0.6 + (sz > 0 ? 0.05 : 0); sl.add(p);
    const pts = s.getSpacedPoints(160).slice(0, 120).map((q) => V(sz * 0.64, q.y, q.x));
    sl.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.018, 8, false), silver));
  }
  add(sl, RB(1.2, 0.05, 1.9, 0.02), crystal, 0, 0.4, -0.1);
  // silver filigree scrolls on both sides, and ice crystals set along the rails
  const ice = new THREE.MeshPhysicalMaterial({ color: 0xdff0ff, roughness: 0.02, metalness: 0, clearcoat: 1, iridescence: 1, emissive: 0x6fb0ff, emissiveIntensity: 0.6 });
  for (const sz of [-1, 1]) for (const [cz, cy, rr, turns] of [[-0.55, 0.85, 0.22, 2.2], [0.15, 0.68, 0.18, 2], [0.62, 0.95, 0.15, 1.8]]) {
    const pts = []; for (let k = 0; k <= 60; k++) { const f = k / 60, a = f * Math.PI * 2 * turns; const r0 = rr * (1 - f * 0.8); pts.push(V(sz * 0.69, cy + Math.sin(a) * r0, cz + Math.cos(a) * r0)); }
    sl.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.009, 6, false), silver));
    for (let k = 0; k < 5; k++) { const c = mesh(new THREE.OctahedronGeometry(0.025, 0), ice); c.position.set(sz * 0.7, 1.0 + (k % 2) * 0.03, -0.9 + k * 0.42); c.scale.set(0.7, 1.3, 0.7); sl.add(c); }
  }
  add(sl, RB(1.15, 0.16, 0.55, 0.06, 4), velvetBlue, 0, 0.62, -0.6);
  add(sl, RB(1.1, 0.6, 0.14, 0.06, 4), velvetBlue, 0, 0.98, -0.95);
  for (const sz of [-1, 1]) {
    const rp = [V(0, 0.06, -1.25), V(0, 0.04, -0.6), V(0, 0.04, 0.4), V(0, 0.08, 1.0), V(0, 0.3, 1.3), V(0, 0.62, 1.38), V(0, 0.8, 1.28), V(0, 0.74, 1.12), V(0, 0.6, 1.12), V(0, 0.58, 1.22)].map((q) => q.setX(sz * 0.55));
    sl.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 120, 0.032, 10, false), silver));
    for (const z of [-0.85, -0.2, 0.5]) add(sl, new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10), silver, sz * 0.55, 0.22, z);
  }
  // ice-crystal finials
  for (const [x, y, z] of [[-0.6, 1.5, -0.95], [0.6, 1.5, -0.95]]) { const c = mesh(new THREE.OctahedronGeometry(0.08, 0), crystal); c.position.set(x, y, z); c.scale.set(0.6, 1.6, 0.6); sl.add(c); }
  // ---- the Queen
  const q = new THREE.Group(); q.position.set(0, 0.72, -0.55); q.scale.setScalar(1.25); sl.add(q);
  const gown = new THREE.MeshPhysicalMaterial({ ...M.rep(M.tex.felt, 3, 3), color: 0xbcd6f6, sheen: 1, sheenColor: new THREE.Color(0.8, 0.9, 1), sheenRoughness: 0.3, roughness: 0.7 });
  q.add(mesh(lathe([[0.32, 0], [0.3, 0.15], [0.22, 0.42], [0.2, 0.62], [0.15, 0.75], [0.07, 0.8], [0, 0.81]], 48), gown));
  // lap and knees forward (seated)
  const lap = mesh(RB(0.48, 0.2, 0.5, 0.08, 4), gown); lap.position.set(0, 0.08, 0.25); q.add(lap);
  // fur collar and cuffs
  const col = new THREE.TorusGeometry(0.17, 0.06, 16, 60); col.rotateX(Math.PI / 2);
  const collar = furMesh(col, { color: 0xffffff, length: 0.035, density: new THREE.Vector2(160, 36), shells: 16, gravity: new THREE.Vector3(0, -0.6, 0) }); collar.position.y = 0.74; q.add(collar);
  // head: pale skin, silver-white hair, a tall fur cap and a crown of ice
  const head = new THREE.Group(); head.position.y = 0.92; q.add(head);
  const skin = M.skin.clone(); skin.color = new THREE.Color(0xf6e6e2);
  head.add(mesh(new THREE.SphereGeometry(0.085, 40, 30), skin)).children;
  head.children[0].scale.set(0.9, 1.08, 0.95);
  for (const sx of [-1, 1]) { add(head, new THREE.SphereGeometry(0.01, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0x5a8fd6, roughness: 0.1, clearcoat: 1 }), sx * 0.028, 0.012, 0.075); add(head, new THREE.SphereGeometry(0.016, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xf2c4cc, roughness: 0.5 }), sx * 0.04, -0.02, 0.064); }
  const lips = mesh(new THREE.SphereGeometry(0.012, 14, 10), new THREE.MeshPhysicalMaterial({ color: 0xb0566a, roughness: 0.3, clearcoat: 0.5 })); lips.scale.set(1.3, 0.5, 0.6); lips.position.set(0, -0.04, 0.074); head.add(lips);
  const hair = new THREE.SphereGeometry(0.09, 36, 24, Math.PI * 0.85, Math.PI * 1.3, Math.PI * 0.12, Math.PI * 0.55);
  head.add(furMesh(hair, { color: 0xeef0f6, rootDark: 0.7, length: 0.03, density: new THREE.Vector2(140, 80), shells: 14, gravity: new THREE.Vector3(0, -1.6, -0.5), curl: 0.5 }));
  const cap = furMesh(lathe([[0.085, 0], [0.09, 0.08], [0.085, 0.16], [0.07, 0.2], [0, 0.21]], 40), { color: 0xffffff, length: 0.025, density: new THREE.Vector2(140, 60), shells: 14, gravity: new THREE.Vector3(0, -0.3, 0) }); cap.position.y = 0.05; head.add(cap);
  const crown = new THREE.Group(); crown.position.y = 0.09; head.add(crown);
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; const h = 0.07 + (i % 2) * 0.05 + (i === 0 ? 0.04 : 0); const sp = mesh(new THREE.ConeGeometry(0.012, h, 6), crystal); sp.position.set(Math.sin(a) * 0.093, h / 2, Math.cos(a) * 0.093); crown.add(sp); }
  // arms: left on the reins, right raised with a sceptre topped by a star of ice
  const armR = new THREE.Group(); armR.position.set(0.19, 0.68, 0); q.add(armR);
  armR.add(mesh(taperTube([V(0, 0, 0), V(0.12, 0.15, 0.05), V(0.18, 0.36, 0.1)], (t) => 0.045 - t * 0.012, 12, 12), gown));
  const sceptre = new THREE.Group(); sceptre.position.set(0.18, 0.38, 0.1); armR.add(sceptre);
  sceptre.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 8), silver)).children; sceptre.children[0].position.y = 0.15;
  const star = mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 4, 6), toneMapped: false })); star.position.y = 0.42; star.scale.set(1, 1.3, 0.5); sceptre.add(star);
  const armL = mesh(taperTube([V(-0.19, 0.68, 0), V(-0.22, 0.5, 0.15), V(-0.15, 0.42, 0.35)], (t) => 0.042 - t * 0.01, 12, 12), gown); q.add(armL);
  // cape streaming back, rippling
  const capeG = new THREE.PlaneGeometry(0.7, 1.8, 16, 40);
  const cape = mesh(capeG, new THREE.MeshPhysicalMaterial({ map: capeTexture(), side: THREE.DoubleSide, roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0.7, 0.85, 1), transparent: true, opacity: 0.92, emissive: 0x3a5a9a, emissiveIntensity: 0.4 }), false, false);
  cape.position.set(0, 0.78, -0.1); q.add(cape);
  const cp0 = capeG.attributes.position.array.slice();
  // ---- reindeer (white), harnessed ahead of the sleigh
  const whiteM = Object.assign(Object.create(M), { fur: M.furWhite, furPale: M.furWhite });
  const fake = { M: whiteM, scene: sl, reactor: { add: () => ({}) }, camera: ctx.camera };
  const deer = [-0.55, 0.55].map((x, i) => { const d = buildReindeer(fake, V(x, 0.2, 2.6 + i * 0.0), 0, { seed: 20 + i, graze: false }); return d; });
  for (const d of deer) d.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  // glowing reins
  const reinM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.0, 3.0), toneMapped: false });
  for (const x of [-0.5, 0.5]) sl.add(mesh(taperTube([V(x * 0.4, 1.1, -0.25), V(x, 1.2, 1.2), V(x * 1.1, 1.45, 2.85)], () => 0.008, 20, 5), reinM, false, false));
  // cold light travelling with her
  const light = new THREE.PointLight(0x9cc8ff, 0, 30, 2); light.userData.dynamic = true;
  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });

  // ---------------------------------------------------------------- flight
  const st = { t0: -1e9, dur: 13, armed: true, path: null };
  const bez = (a, b, c, d, t) => { const u = 1 - t; return a.clone().multiplyScalar(u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };
  const start = (t, cam, fwd) => {
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
    const P = (r, u, f) => cam.clone().addScaledVector(right, r).add(V(0, u, 0)).addScaledVector(fwd, f);
    st.path = [P(70, 24, 42), P(28, 8.5, 30), P(-18, 7.5, 32), P(-80, 22, 55)];
    st.t0 = t; st.armed = false; root.visible = true;
  };
  const flight = {
    root, light, state: st,
    trigger(t, cam, fwd) { start(t, cam, fwd); },
    update(t, dt, cam, fwd, laneU, inside) {
      if (!inside && st.armed && laneU > 0.47 && laneU < 0.52) start(t, cam, fwd);
      if (laneU < 0.44 || laneU > 0.6) st.armed = true;
      const k = (t - st.t0) / st.dur;
      if (k < 0 || k > 1 || !st.path) { root.visible = false; light.intensity = 0; return; }
      root.visible = true;
      const e = k;
      const p = bez(...st.path, e), p2 = bez(...st.path, Math.min(1, e + 0.01));
      root.position.copy(p);
      const dir = p2.sub(p).normalize();
      root.rotation.set(0, Math.atan2(dir.x, dir.z), 0); root.rotateX(-Math.asin(clamp(dir.y, -1, 1)) * 0.8);
      root.rotateZ(Math.sin(e * Math.PI * 2) * 0.12);
      const sc = 1.0; root.scale.setScalar(sc);
      // cape ripples
      const pa = capeG.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = cp0[i * 3], y = cp0[i * 3 + 1]; const f = (0.9 - y) / 1.8; pa.setXYZ(i, x * (1 + f * 0.4), y * 0.3 + 0.27, -f * 1.6 + Math.sin(t * 9 - f * 8 + x * 4) * 0.12 * f); }
      pa.needsUpdate = true; capeG.computeVertexNormals();
      armR.rotation.z = Math.sin(t * 3) * 0.2; sceptre.rotation.z = Math.sin(t * 3 + 1) * 0.3;
      for (const d of deer) d.rotation.x = Math.sin(t * 8 + d.position.x) * 0.06;
      light.position.copy(p).add(V(0, 3, 0)); light.intensity = 26 * Math.sin(Math.PI * e);
      // the trail: frost from the runners and the sceptre, drifting down
      magic.now = t;
      magic.drift(root.localToWorld(V(0, 0.1, -1.2)), { n: 7, box: V(1.2, 0.3, 0.8), cols: [ICE, WHITE, SNOW], life: 5, size: 0.11, rise: -0.6 });
      magic.drift(star.getWorldPosition(new THREE.Vector3()), { n: 3, box: V(0.3, 0.3, 0.3), cols: [WHITE, ICE], life: 3, size: 0.09, rise: -0.4 });
    },
  };
  return flight;
}
