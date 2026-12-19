// Santa: a detailed figure with shell fur (trim, beard, moustache, hair, brows, pompom), a tailored
// velvet coat, leather boots and belt, knitted gloves with fingers, and a sculpted face.
// Local frame: feet at y = 0, facing +z, about 1.84 m tall. A small rig (hips, knees, shoulders,
// elbows, wrists, neck) drives idle, wave, walk and offer (both hands forward) poses.
import * as THREE from 'three';
import { RB, lathe, mesh, add, taperTube, lumpy, V } from './kit.js';
import { clamp, lerp, smooth } from './util.js';
import { furMesh } from './fur.js';
import { sculptHead, skinMaterial } from './face.js';
import { MODELS, APOSE, drivenCharacter } from './characters.js';

const FUR = 0xf6f3ec;
// a closed ring of fur (hem, cuffs, hat brim) built on a torus so the strands have proper UVs
function furRing(R, r, { rx = 1, rz = 1, len = 0.028, den = [260, 40] } = {}) {
  const g = new THREE.TorusGeometry(R, r, 18, 96); g.rotateX(Math.PI / 2); g.scale(rx, 1, rz);
  return furMesh(g, { color: FUR, length: len * 0.7, density: new THREE.Vector2(den[0], den[1]), shells: 20, gravity: new THREE.Vector3(0, -0.9, 0.2), curl: 1.0, clump: 0.7 });
}
function furStrip(points, r, { len = 0.026, den = [40, 120] } = {}) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 64, r, 16, false);
  return furMesh(g, { color: FUR, length: len * 0.7, density: new THREE.Vector2(den[0], den[1]), shells: 20, gravity: new THREE.Vector3(0, -0.9, 0.2), curl: 1.0, clump: 0.7 });
}

function glove(M, sx) {
  // a white knitted glove: palm, four jointed fingers curled a little, thumb
  const g = new THREE.Group();
  const palm = mesh(lumpy(new THREE.SphereGeometry(0.052, 28, 20), 0.002, 40, sx + 3), M.glove); palm.scale.set(0.95, 1.2, 0.55); palm.position.y = -0.05; g.add(palm);
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * 0.022, L = [0.034, 0.04, 0.038, 0.03][k];
    const f1 = new THREE.Group(); f1.position.set(x, -0.105, 0.004); f1.rotation.x = 0.25; g.add(f1);
    const p1 = mesh(new THREE.CapsuleGeometry(0.0115, L, 4, 12), M.glove); p1.position.y = -L / 2; f1.add(p1);
    const f2 = new THREE.Group(); f2.position.y = -L; f2.rotation.x = 0.45; f1.add(f2);
    const p2 = mesh(new THREE.CapsuleGeometry(0.0105, L * 0.75, 4, 12), M.glove); p2.position.y = -L * 0.38; f2.add(p2);
  }
  const th = new THREE.Group(); th.position.set(-sx * 0.045, -0.055, 0.02); th.rotation.set(0.3, 0, sx * 0.85); g.add(th);
  const t1 = mesh(new THREE.CapsuleGeometry(0.013, 0.035, 4, 12), M.glove); t1.position.y = -0.02; th.add(t1);
  const t2 = mesh(new THREE.CapsuleGeometry(0.012, 0.025, 4, 12), M.glove); t2.position.set(0, -0.05, 0.006); t2.rotation.x = 0.4; th.add(t2);
  return g;
}

export function buildSanta(M, { flying = false } = {}) {
  if (MODELS.santa) return buildSantaModel({ flying });
  const root = new THREE.Group();
  const rig = {};
  // ---- legs: velvet trousers tucked into knee boots with a folded leather cuff and a stitched sole
  const hips = new THREE.Group(); hips.position.y = 0.9; root.add(hips); rig.hips = hips;
  rig.legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.12, 0, 0); hips.add(hip);
    hip.add(mesh(lathe([[0.115, 0.02], [0.12, -0.08], [0.105, -0.3], [0.09, -0.44]], 32), M.suit));
    const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
    knee.add(mesh(lathe([[0.09, 0.02], [0.088, -0.06]], 32), M.suit));
    const boot = new THREE.Group(); boot.position.y = -0.02; knee.add(boot);
    boot.add(mesh(lathe([[0.096, 0.02], [0.094, -0.15], [0.078, -0.3], [0.072, -0.36], [0.082, -0.43], [0.0, -0.44]], 40), M.bootLeather));
    boot.add(mesh(lathe([[0.104, 0.06], [0.11, 0.0], [0.098, -0.03]], 40), M.bootLeather));
    const toe = mesh(new THREE.SphereGeometry(0.085, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), M.bootLeather); toe.scale.set(1.0, 0.75, 1.9); toe.position.set(0, -0.44, 0.06); boot.add(toe);
    const sole = mesh(RB(0.17, 0.035, 0.34, 0.014), M.paintBlack); sole.position.set(0, -0.455, 0.06); boot.add(sole);
    const heel = mesh(RB(0.15, 0.04, 0.09, 0.01), M.paintBlack); heel.position.set(0, -0.46, -0.06); boot.add(heel);
    rig.legs.push({ hip, knee, sx });
  }
  // ---- torso: a tailored coat, gentle belly, flared skirt, fur hem and placket, belt
  const torso = new THREE.Group(); torso.position.y = 0.9; root.add(torso); rig.torso = torso;
  // a round belly that peaks just above the belt, sloping shoulders
  const coat = mesh(lathe([[0.315, -0.26], [0.322, -0.18], [0.332, -0.08], [0.348, 0.0], [0.358, 0.08], [0.352, 0.18], [0.325, 0.3], [0.285, 0.4], [0.225, 0.48], [0.15, 0.55], [0.07, 0.6], [0, 0.61]], 160), M.suit);
  coat.scale.set(0.9, 1, 0.82); torso.add(coat);
  // drape: soft vertical folds hang from the belt and deepen toward the hem; gentle pulls across the chest
  { const g = coat.geometry, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
      if (r < 1e-4) continue;
      const skirt = smooth(-0.03, -0.25, y), chest = smooth(0.15, 0.3, y) * (1 - smooth(0.38, 0.5, y));
      const fold = Math.sin(a * 11 + 1.3 * Math.sin(a * 3)) * 0.6 + Math.sin(a * 23 + 2) * 0.25;
      const pull = Math.sin(a * 7 + y * 30) * 0.4;
      const k = 1 + (fold * 0.016 * skirt + pull * 0.004 * chest) / 0.34;
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    g.computeVertexNormals(); }
  const hem = furRing(0.318, 0.045, { rx: 0.9, rz: 0.82 }); hem.position.y = -0.255; torso.add(hem);
  torso.add(furStrip([V(0, -0.24, 0.262), V(0, -0.05, 0.284), V(0, 0.12, 0.296), V(0, 0.3, 0.271), V(0, 0.45, 0.21), V(0, 0.55, 0.13)], 0.032, { den: [30, 140] }));
  const belt = mesh(new THREE.CylinderGeometry(0.338, 0.338, 0.085, 72, 1, true), M.bootLeather); belt.scale.set(0.9, 1, 0.83); torso.add(belt);
  for (const y of [-0.035, 0.035]) { const s = mesh(new THREE.TorusGeometry(0.339, 0.0016, 4, 120), new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.8 })); s.rotation.x = Math.PI / 2; s.scale.set(0.9, 0.83, 1); s.position.y = y; torso.add(s); }
  const bk = new THREE.Group(); bk.position.set(0, 0.0, 0.287); torso.add(bk);
  const fr = new THREE.Shape(); fr.moveTo(-0.065, -0.055); fr.lineTo(0.065, -0.055); fr.lineTo(0.065, 0.055); fr.lineTo(-0.065, 0.055); fr.lineTo(-0.065, -0.055);
  const hl = new THREE.Path(); hl.moveTo(-0.045, -0.035); hl.lineTo(0.045, -0.035); hl.lineTo(0.045, 0.035); hl.lineTo(-0.045, 0.035); hl.lineTo(-0.045, -0.035); fr.holes.push(hl);
  bk.add(mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3 }), M.brassPolished));
  add(bk, RB(0.01, 0.075, 0.01, 0.003), M.brassPolished, -0.012, 0, 0.013);
  // ---- arms: slim sleeves flaring to fur cuffs; gloves
  rig.arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.265, 0.45, 0); torso.add(sh);
    sh.add(mesh(new THREE.SphereGeometry(0.106, 32, 24), M.suit));
    // full velvet sleeves that bunch into soft rings at the elbow and above the cuff
    sh.add(mesh(taperTube([V(0, 0, 0), V(sx * 0.012, -0.15, 0), V(0, -0.3, 0)], (t) => 0.097 - t * 0.012 + Math.sin(t * 38) * 0.0035 * smooth(0.6, 1, t), 40, 28), M.suit));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(mesh(new THREE.SphereGeometry(0.086, 28, 20), M.suit));
    el.add(mesh(taperTube([V(0, 0, 0), V(0, -0.12, 0.008), V(0, -0.24, 0)], (t) => 0.083 + t * 0.014 + Math.sin(t * 44 + 1) * 0.004 * smooth(0.55, 1, t) + Math.sin(t * 30) * 0.003 * (1 - smooth(0, 0.25, t)), 40, 28), M.suit));
    const cf = furRing(0.088, 0.032, { len: 0.024, den: [170, 32] }); cf.position.y = -0.245; el.add(cf);
    const wr = new THREE.Group(); wr.position.y = -0.27; el.add(wr);
    wr.add(glove(M, sx));
    rig.arms.push({ sh, el, wr, sx });
  }
  // ---- head and face
  const neck = new THREE.Group(); neck.position.set(0, 0.58, 0.0); torso.add(neck); rig.neck = neck;
  const head = new THREE.Group(); head.position.y = 0.16; neck.add(head); rig.head = head;
  // sculpted face: brow ridge, deep-set kind eyes, a round jolly nose, apple cheeks, full lower face
  const S2 = [];
  for (const sx of [-1, 1]) S2.push([sx * 0.36, 0.17, 0.13, 0.09, -0.075], [sx * 0.33, 0.33, 0.2, 0.07, 0.05], [sx * 0.46, -0.06, 0.17, 0.13, 0.1], [sx * 0.34, 0.05, 0.1, 0.04, 0.025], [sx * 0.13, -0.12, 0.07, 0.05, 0.07], [sx * 0.62, 0.05, 0.12, 0.2, -0.03]);
  S2.push([0, 0.04, 0.08, 0.16, 0.12], [0, -0.085, 0.13, 0.1, 0.3], [0, -0.13, 0.09, 0.05, 0.06], [0, 0.45, 0.5, 0.25, 0.02], [0, -0.42, 0.25, 0.1, 0.035], [0, -0.37, 0.22, 0.022, -0.02], [0, -0.64, 0.2, 0.15, 0.05]);
  const P2 = [];
  for (const sx of [-1, 1]) P2.push([sx * 0.46, -0.06, 0.2, 0.15, 0xe0857a, 0.55], [sx * 0.36, 0.17, 0.12, 0.08, 0xc08f84, 0.35], [sx * 0.6, 0.3, 0.25, 0.25, 0xe9b9a6, 0.2]);
  P2.push([0, -0.07, 0.13, 0.12, 0xe2847c, 0.55], [0, -0.41, 0.16, 0.045, 0xb4574f, 0.65]);
  const face = sculptHead({ r: 0.105, scale: [0.92, 1.1, 1.0], strokes: S2, paint: P2, skin: 0xf1c9b6 });
  const skinM = skinMaterial(M);
  const skull = mesh(face.geometry, skinM); head.add(skull);
  for (const sx of [-1, 1]) {
    const ear = mesh(lumpy(new THREE.SphereGeometry(0.026, 20, 14), 0.002, 50, sx), skinM); ear.scale.set(0.4, 0.9, 0.7); ear.position.set(sx * 0.094, -0.01, -0.005); head.add(ear);
    // eye: sclera, iris, pupil, clear cornea, lids, set into the sculpted socket
    const eye = new THREE.Group(); eye.position.copy(face.at(sx * 0.36, 0.17, -0.01)); head.add(eye);
    eye.add(mesh(new THREE.SphereGeometry(0.0135, 28, 20), M.sclera));
    const iris = mesh(new THREE.CircleGeometry(0.0072, 32), M.iris); iris.position.z = 0.0128; eye.add(iris);
    const pup = mesh(new THREE.CircleGeometry(0.0033, 24), M.eye); pup.position.z = 0.0131; eye.add(pup);
    const cornea = mesh(new THREE.SphereGeometry(0.0082, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.4), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.0, transparent: true, opacity: 0.15, clearcoat: 1, depthWrite: false })); cornea.rotation.x = Math.PI / 2; cornea.position.z = 0.0085; eye.add(cornea);
    const upper = mesh(new THREE.SphereGeometry(0.0145, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), skinM); upper.rotation.x = 0.35; eye.add(upper);
    eye.add(mesh(new THREE.SphereGeometry(0.0142, 24, 8, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), skinM));
    // a crease of laughter lines at the outer corner
    for (let k = 0; k < 3; k++) { const ln = mesh(new THREE.TorusGeometry(0.012 + k * 0.004, 0.0009, 4, 12, 0.7), new THREE.MeshStandardMaterial({ color: 0xc89384, roughness: 0.7 })); ln.position.set(sx * 0.012, -0.002, -0.004); ln.rotation.set(0, sx * 0.9, sx > 0 ? -0.35 : Math.PI + 0.35); eye.add(ln); }
    const bg = new THREE.SphereGeometry(0.03, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.4); bg.scale(1.25, 0.32, 0.55);
    const bw = furMesh(bg, { color: FUR, length: 0.012, density: new THREE.Vector2(90, 40), shells: 12, gravity: new THREE.Vector3(sx * 0.6, -0.3, 0.3) }); bw.position.set(sx * 0.035, 0.048, 0.1); bw.rotation.z = -sx * 0.12; head.add(bw);
  }
  // spectacles: fine gold wire, small oval lenses low on the nose
  const specs = new THREE.Group(); specs.position.set(0, 0.008, 0.121); head.add(specs);
  const lensM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.1, clearcoat: 1, depthWrite: false });
  for (const sx of [-1, 1]) {
    const rim = mesh(new THREE.TorusGeometry(0.017, 0.0012, 6, 40), M.gold); rim.scale.set(1.15, 0.85, 1); rim.position.x = sx * 0.031; specs.add(rim);
    const lens = mesh(new THREE.CircleGeometry(0.017, 32), lensM, false, false); lens.scale.set(1.15, 0.85, 1); lens.position.x = sx * 0.031; specs.add(lens);
    const arm = mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.11, 6), M.gold); arm.rotation.x = Math.PI / 2; arm.position.set(sx * 0.052, 0.006, -0.055); arm.rotation.y = sx * 0.08; specs.add(arm);
  }
  const br2 = mesh(new THREE.TorusGeometry(0.0085, 0.0011, 6, 16, Math.PI), M.gold); br2.position.y = 0.003; specs.add(br2);
  // moustache: two swept wings of fur
  for (const sx of [-1, 1]) {
    const mg = taperTube([V(0, 0, 0), V(sx * 0.025, -0.006, -0.002), V(sx * 0.05, -0.012, -0.012), V(sx * 0.066, -0.004, -0.026)], (t) => 0.014 * (1 - t * 0.6) + 0.003, 20, 14);
    const mu = furMesh(mg, { color: FUR, length: 0.012, density: new THREE.Vector2(60, 50), shells: 14, gravity: new THREE.Vector3(sx * 0.8, -0.6, 0) }); mu.position.set(0, -0.032, 0.112); head.add(mu);
  }
  // beard: a sculpted surface from the sideburns, under the moustache, swelling over the jaw and
  // tapering to a rounded point on the chest; combed fur falls downward
  const bgeo = (() => {
    const NA = 48, NV = 36, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) {
      const a = (i / NA - 0.5) * Math.PI * 1.25, v = j / NV, ca = Math.abs(a) / (Math.PI * 0.625);
      const yTop = -0.046 + Math.pow(ca, 1.6) * 0.075;              // mouth line, rising to the sideburns
      const yBot = -0.27 + Math.pow(ca, 1.4) * 0.13;                // long in front, shorter at the sides
      const y = yTop + (yBot - yTop) * v;
      const bulge = 0.03 * Math.sin(Math.PI * Math.min(1, v * 1.3)) + 0.012;
      const taper = 1 - Math.pow(v, 2.2) * 0.75;                     // narrows to the point
      const r = (0.098 + bulge) * taper;
      pos.push(Math.sin(a) * r * 0.98, y, Math.cos(a) * r * (0.92 + 0.15 * v) + 0.006 * v);
      uv.push(i / NA, 1 - v);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NA; i++) { const k = j * (NA + 1) + i; idx.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const beard = furMesh(bgeo, { color: FUR, length: 0.026, density: new THREE.Vector2(120, 110), shells: 24, gravity: new THREE.Vector3(0, -1.8, 0.25), curl: 1.4, clump: 1.0, rootDark: 0.62 });
  beard.position.set(0, 0.0, 0.0); head.add(beard);
  const hgeo = new THREE.SphereGeometry(0.11, 48, 32, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.32, Math.PI * 0.42);
  head.add(furMesh(hgeo, { color: FUR, length: 0.026, density: new THREE.Vector2(120, 80), shells: 18, gravity: new THREE.Vector3(0, -1.2, -0.2), curl: 1.0 }));
  // ---- hat: velvet cone flopping to one side, fur brim, fur pompom
  const hat = new THREE.Group(); hat.position.y = 0.086; head.add(hat); rig.hat = hat;
  const hatPts = [V(0, 0, 0), V(0.0, 0.1, -0.015), V(0.035, 0.2, -0.04), V(0.11, 0.25, -0.06), V(0.19, 0.2, -0.075), V(0.22, 0.1, -0.08)];
  hat.add(mesh(taperTube(hatPts, (t) => 0.118 * Math.pow(1 - t, 0.85) + 0.012, 48, 28), M.suit));
  hat.add(furRing(0.118, 0.036, { len: 0.03, den: [220, 36] }));
  const pom = new THREE.Group(); pom.position.copy(hatPts[5]).add(V(0.008, -0.03, 0)); hat.add(pom); rig.pom = pom;
  pom.add(furMesh(new THREE.SphereGeometry(0.034, 32, 24), { color: FUR, length: 0.016, density: new THREE.Vector2(90, 60), shells: 16, gravity: new THREE.Vector3(0, -0.3, 0), curl: 1.4 }));
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.castShadow !== false) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------------------------------------------------------------- poses
  const st = { wave: 0, offer: 0, walk: 0, phase: 0, look: new THREE.Vector3(0, 1.7, 3) };
  rig.state = st;
  rig.update = (t, dt) => {
    const { wave, offer, walk } = st;
    st.phase += dt * walk * 6.0;
    const ph = st.phase;
    torso.scale.set(1, 1 + Math.sin(t * 1.6) * 0.005, 1);
    for (const L of rig.legs) {
      const s = Math.sin(ph + (L.sx > 0 ? 0 : Math.PI));
      L.hip.rotation.x = -s * 0.42 * walk;
      L.knee.rotation.x = Math.max(0, Math.sin(ph + (L.sx > 0 ? 0 : Math.PI) - 1.2)) * 0.65 * walk;
    }
    hips.position.y = 0.9 + Math.abs(Math.cos(ph)) * 0.018 * walk;
    torso.position.y = hips.position.y; torso.rotation.z = Math.sin(ph) * 0.025 * walk;
    const [A, B] = rig.arms;
    const rest = (arm) => { arm.sh.rotation.set(0.05, 0, arm.sx * 0.2); arm.el.rotation.set(-0.35, 0, -arm.sx * 0.12); arm.wr.rotation.set(0.1, 0, 0); };
    rest(A); rest(B);
    A.sh.rotation.x += Math.sin(ph) * 0.3 * walk; B.sh.rotation.x -= Math.sin(ph) * 0.3 * walk;
    if (wave > 0) {
      B.sh.rotation.x = lerp(B.sh.rotation.x, -0.25, wave); B.sh.rotation.z = lerp(B.sh.rotation.z, 2.45, wave);
      B.el.rotation.x = lerp(B.el.rotation.x, 0, wave); B.el.rotation.z = lerp(B.el.rotation.z, 0.5 + Math.sin(t * 7) * 0.35, wave);
      B.wr.rotation.z = Math.sin(t * 7 + 0.6) * 0.25 * wave;
    }
    if (offer > 0) {
      for (const arm of [A, B]) {
        arm.sh.rotation.x = lerp(arm.sh.rotation.x, -0.95, offer); arm.sh.rotation.z = lerp(arm.sh.rotation.z, arm.sx * 0.08, offer);
        arm.el.rotation.x = lerp(arm.el.rotation.x, -0.65, offer); arm.el.rotation.z = lerp(arm.el.rotation.z, -arm.sx * 0.42, offer);
        arm.wr.rotation.x = lerp(0.1, -0.3, offer);
      }
    }
    const lp = root.worldToLocal(st.look.clone());
    const dx = lp.x, dz = lp.z, dy = lp.y - 1.66;
    neck.rotation.y = clamp(Math.atan2(dx, dz), -0.7, 0.7) * 0.8;
    neck.rotation.x = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.3, 0.3) * 0.7 + Math.sin(t * 2.1) * 0.015;
    pom.position.y = hatPts[5].y - 0.03 + Math.sin(t * 3 + ph) * 0.005;
  };
  rig.handsAnchor = new THREE.Object3D(); torso.add(rig.handsAnchor);
  rig.handsAnchor.position.set(0, 0.16, 0.55);
  rig.root = root;
  window.__santaHead = () => head.localToWorld(new THREE.Vector3(0, 0, 0));
  return rig;
}

// ---------------------------------------------------------------- Santa as the sculpted model
// Same poses as above on the model's own skeleton (see characters.js).
function buildSantaModel({ flying = false } = {}) {
  const rig = drivenCharacter(MODELS.santa, APOSE.santa);
  const { root, hips, torso, neck } = rig;
  const st = { wave: 0, offer: 0, walk: 0, phase: 0, sit: 0, look: new THREE.Vector3(0, 1.7, 3) };
  rig.state = st;
  const headY = rig.head.getWorldPosition(new THREE.Vector3()).y + 0.08;
  rig.update = (t, dt) => {
    const { wave, offer, walk } = st;
    st.phase += dt * walk * 6.0;
    const ph = st.phase;
    for (const L of rig.legs) {
      const s = Math.sin(ph + (L.sx > 0 ? 0 : Math.PI));
      L.hip.rotation.x = -s * 0.42 * walk;
      L.knee.rotation.x = Math.max(0, Math.sin(ph + (L.sx > 0 ? 0 : Math.PI) - 1.2)) * 0.65 * walk;
      L.foot.rotation.x = -L.knee.rotation.x * 0.4;
    }
    const bob = Math.abs(Math.cos(ph)) * 0.018 * walk;
    hips.position.y = rig.hipsY0 + bob; torso.position.y = rig.torsoY0 + bob;
    torso.rotation.set(Math.sin(t * 1.6) * 0.008, Math.sin(ph) * 0.04 * walk, Math.sin(ph) * 0.025 * walk);
    const [A, B] = rig.arms;
    // his arms rest out from his round belly, not through it
    const rest = (arm) => { arm.sh.rotation.set(0.05, 0, arm.sx * 0.42); arm.el.rotation.set(-0.3, 0, -arm.sx * 0.1); arm.wr.rotation.set(0.1, 0, 0); };
    rest(A); rest(B);
    A.sh.rotation.x += Math.sin(ph) * 0.3 * walk; B.sh.rotation.x -= Math.sin(ph) * 0.3 * walk;
    if (wave > 0) {
      B.sh.rotation.x = lerp(B.sh.rotation.x, -0.25, wave); B.sh.rotation.z = lerp(B.sh.rotation.z, 2.45, wave);
      B.el.rotation.x = lerp(B.el.rotation.x, 0, wave); B.el.rotation.z = lerp(B.el.rotation.z, 0.5 + Math.sin(t * 7) * 0.35, wave);
      B.wr.rotation.z = Math.sin(t * 7 + 0.6) * 0.25 * wave;
    }
    if (offer > 0) {
      for (const arm of [A, B]) {
        const k = arm === B ? offer * (1 - wave) : offer; // the waving hand lets go; the other keeps hold
        arm.sh.rotation.x = lerp(arm.sh.rotation.x, -1.0, k); arm.sh.rotation.z = lerp(arm.sh.rotation.z, arm.sx * 0.3, k);
        arm.el.rotation.x = lerp(arm.el.rotation.x, -0.55, k); arm.el.rotation.z = lerp(arm.el.rotation.z, -arm.sx * 0.5, k);
        arm.wr.rotation.x = lerp(arm.wr.rotation.x, -0.3, k);
      }
    }
    const lp = root.worldToLocal(st.look.clone());
    const dx = lp.x, dz = lp.z, dy = lp.y - headY;
    neck.rotation.y = clamp(Math.atan2(dx, dz), -0.7, 0.7) * 0.45;
    rig.head.rotation.y = clamp(Math.atan2(dx, dz), -0.7, 0.7) * 0.35;
    neck.rotation.x = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.3, 0.3) * 0.7 + Math.sin(t * 2.1) * 0.015;
    if (rig.hat) rig.hat.rotation.set(Math.sin(t * 1.3 + ph) * 0.03 - bob * 2, 0, Math.sin(t * 1.1) * 0.04 + Math.sin(ph) * 0.06 * walk);
    if (st.sit > 0) {
      // seated in the sleigh: thighs forward, shins down, leaning back a little against the wind
      for (const L of rig.legs) { L.hip.rotation.set(lerp(L.hip.rotation.x, -1.45, st.sit), 0, L.sx * 0.12 * st.sit); L.knee.rotation.x = lerp(L.knee.rotation.x, 1.45, st.sit); L.foot.rotation.x = -0.1 * st.sit; }
      hips.position.y = rig.hipsY0 - 0.02 * st.sit; torso.rotation.x -= 0.1 * st.sit;
    }
    rig.apply();
  };
  rig.handsAnchor = new THREE.Object3D(); torso.add(rig.handsAnchor);
  rig.handsAnchor.position.set(0, 1.08 - rig.torsoY0, 0.62);
  if (!flying) window.__santaHead = () => rig.headCenter.getWorldPosition(new THREE.Vector3());
  root.userData.noBake = true;
  rig.update(0, 0);
  return rig;
}
