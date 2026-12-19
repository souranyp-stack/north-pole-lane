// An elf, about 1.1 m tall: pointed felt hat with a bell, pointed ears, auburn hair (shell fur), rosy
// cheeks and freckles, green felt tunic with a zig-zag hem and gold buttons, a belt, striped knit
// stockings, curled shoes with bells, knitted mittens. A rig with run, stir and wave poses.
import * as THREE from 'three';
import { RB, lathe, mesh, add, taperTube, lumpy, V } from './kit.js';
import { clamp, lerp } from './util.js';
import { furMesh } from './fur.js';
import { sculptHead, skinMaterial } from './face.js';
import { MODELS, APOSE, drivenCharacter } from './characters.js';
import { smooth } from './util.js';

export function buildElf(M, { seed = 1, tunic = 'green', close = false } = {}) {
  if (MODELS.elf) return buildElfModel(tunic, close);
  const root = new THREE.Group(); const rig = { root };
  const cloth = tunic === 'green' ? M.elfGreen : M.elfRed, trim = tunic === 'green' ? M.elfRed : M.elfGreen;
  const hips = new THREE.Group(); hips.position.y = 0.52; root.add(hips); rig.hips = hips;
  rig.legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.07, 0, 0); hips.add(hip);
    hip.add(mesh(taperTube([V(0, 0, 0), V(0, -0.13, 0.005), V(0, -0.25, 0)], (t) => 0.052 - t * 0.012, 12, 16), M.stripe));
    const knee = new THREE.Group(); knee.position.y = -0.25; hip.add(knee);
    knee.add(mesh(taperTube([V(0, 0, 0), V(0, -0.11, -0.005), V(0, -0.22, 0)], (t) => 0.04 - t * 0.008, 12, 16), M.stripe));
    const foot = new THREE.Group(); foot.position.y = -0.23; knee.add(foot);
    // curled pointed shoe with a bell on the tip
    const shoe = mesh(taperTube([V(0, 0.0, -0.035), V(0, -0.02, 0.03), V(0, -0.02, 0.1), V(0, 0.02, 0.16), V(0, 0.07, 0.15), V(0, 0.08, 0.12)], (t) => 0.042 * (1 - t * 0.85) + 0.004, 24, 14), M.elfRed); foot.add(shoe);
    const bell = mesh(new THREE.SphereGeometry(0.013, 14, 10), M.gold); bell.position.set(0, 0.075, 0.115); foot.add(bell);
    add(foot, RB(0.07, 0.012, 0.14, 0.005), M.paintBlack, 0, -0.04, 0.04);
    rig.legs.push({ hip, knee, foot, sx });
  }
  const torso = new THREE.Group(); torso.position.y = 0.52; root.add(torso); rig.torso = torso;
  // felt tunic: shaped shoulders, soft folds falling from the belt, a deep zig-zag hem with a bell on each point
  const cream = new THREE.MeshPhysicalMaterial({ map: cloth.map, normalMap: cloth.normalMap, roughnessMap: cloth.roughnessMap, color: 0xf1e8d6, sheen: 0.8, sheenColor: new THREE.Color(1, 1, 0.95), sheenRoughness: 0.6, roughness: 0.92 });
  const HEMN = 10;
  const tun = new THREE.LatheGeometry([[0.13, -0.15], [0.152, -0.1], [0.156, -0.04], [0.15, 0.02], [0.146, 0.1], [0.14, 0.18], [0.126, 0.24], [0.098, 0.285], [0.055, 0.312], [0, 0.32]].map(([r, y]) => new THREE.Vector2(r, y)), 160);
  { const p = tun.attributes.position; for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z); if (rr < 1e-4) continue;
      const fold = smooth(0.0, -0.14, y) * (Math.sin(a * 9 + 0.7 * Math.sin(a * 2)) * 0.009 + Math.sin(a * 17) * 0.003);
      const k = 1 + fold / rr; p.setX(i, x * k); p.setZ(i, z * k);
      if (y < -0.14) { const ph = ((a / (Math.PI * 2) * HEMN) % 1 + 1) % 1; p.setY(i, y - Math.abs(ph - 0.5) * 0.11); }
    } tun.computeVertexNormals(); }
  const tunic2 = mesh(tun, cloth); tunic2.scale.z = 0.85; torso.add(tunic2);
  // contrast piping along the hem points and a bell hanging from each one
  { const hp = []; for (let i = 0; i <= HEMN * 8; i++) { const a = i / (HEMN * 8) * Math.PI * 2, ph = ((a / (Math.PI * 2) * HEMN) % 1 + 1) % 1; hp.push(V(Math.cos(a) * 0.132, -0.152 - Math.abs(ph - 0.5) * 0.11, Math.sin(a) * 0.132 * 0.85)); }
    torso.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp, true), HEMN * 16, 0.006, 6, true), trim));
    for (let i = 0; i < HEMN; i++) { const a = (i + 0.0) / HEMN * Math.PI * 2; const b = mesh(lathe([[0, 0], [0.008, -0.002], [0.011, -0.012], [0.013, -0.02], [0, -0.021]], 14), M.gold); b.position.set(Math.cos(a) * 0.134, -0.21, Math.sin(a) * 0.134 * 0.85); torso.add(b); } }
  // leather belt with saddle stitching and a brass buckle
  const belt = mesh(new THREE.CylinderGeometry(0.153, 0.153, 0.036, 96, 1, true), M.leatherBrown); belt.scale.z = 0.86; belt.position.y = 0.0; torso.add(belt);
  for (const y of [-0.012, 0.012]) { const st2 = mesh(new THREE.TorusGeometry(0.1535, 0.0009, 4, 160), new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 0.8 })); st2.rotation.x = Math.PI / 2; st2.scale.set(1, 0.86, 1); st2.position.y = y; torso.add(st2); }
  { const fr = new THREE.Shape(); fr.moveTo(-0.026, -0.024); fr.lineTo(0.026, -0.024); fr.lineTo(0.026, 0.024); fr.lineTo(-0.026, 0.024); fr.closePath();
    const hl = new THREE.Path(); hl.moveTo(-0.016, -0.014); hl.lineTo(0.016, -0.014); hl.lineTo(0.016, 0.014); hl.lineTo(-0.016, 0.014); hl.closePath(); fr.holes.push(hl);
    const bk = mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), M.gold); bk.position.set(0, 0, 0.131); torso.add(bk); }
  // domed brass buttons with a rim
  for (let i = 0; i < 3; i++) { const y = 0.08 + i * 0.058, z = [0.129, 0.125, 0.12][i]; add(torso, new THREE.SphereGeometry(0.01, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.gold, 0, y, z, Math.PI / 2, 0, 0); add(torso, new THREE.TorusGeometry(0.0105, 0.0022, 6, 18), M.gold, 0, y, z); }
  // pointed felt collar: eight petals lying over the shoulders
  { const pet = new THREE.Shape(); pet.moveTo(-0.032, 0); pet.quadraticCurveTo(-0.022, 0.05, 0, 0.078); pet.quadraticCurveTo(0.022, 0.05, 0.032, 0); pet.closePath();
    const pg = new THREE.ExtrudeGeometry(pet, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 10 });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; const pv = new THREE.Group(); pv.position.set(Math.sin(a) * 0.05, 0.322, Math.cos(a) * 0.043); pv.rotation.set(0, a, 0); torso.add(pv); const pm = mesh(pg, trim); pm.rotation.x = Math.PI / 2 + 0.7; pv.add(pm);
      const bell = mesh(new THREE.SphereGeometry(0.006, 10, 8), M.gold); bell.position.set(0, -Math.sin(0.7) * 0.08 - 0.006, Math.cos(0.7) * 0.08 + 0.004); pv.add(bell); }
    // neck and a rolled cream felt collar
    add(torso, new THREE.CylinderGeometry(0.04, 0.046, 0.12, 24), M.skin, 0, 0.36, 0);
    add(torso, new THREE.TorusGeometry(0.05, 0.014, 12, 36), cream, 0, 0.33, 0, Math.PI / 2, 0, 0); }
  // arms with mittens
  rig.arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.14, 0.24, 0); torso.add(sh);
    sh.add(mesh(new THREE.SphereGeometry(0.046, 24, 16), cloth));
    sh.add(mesh(taperTube([V(0, 0, 0), V(sx * 0.01, -0.09, 0), V(0, -0.17, 0)], (t) => 0.046 - t * 0.01 + Math.sin(t * 34) * 0.0025 * smooth(0.5, 1, t), 28, 20), cloth));
    const el = new THREE.Group(); el.position.y = -0.17; sh.add(el);
    el.add(mesh(new THREE.SphereGeometry(0.036, 18, 12), cloth));
    el.add(mesh(taperTube([V(0, 0, 0), V(0, -0.08, 0.005), V(0, -0.145, 0)], (t) => 0.035 + t * 0.012 + Math.sin(t * 40 + 1) * 0.003 * smooth(0.4, 1, t), 28, 20), cloth));
    add(el, new THREE.TorusGeometry(0.046, 0.008, 8, 24), trim, 0, -0.142, 0, Math.PI / 2, 0, 0);
    const mit = mesh(lumpy(new THREE.SphereGeometry(0.032, 18, 14), 0.002, 40, sx), M.elfRed); mit.scale.set(0.9, 1.2, 0.7); mit.position.y = -0.19; el.add(mit);
    const th = mesh(new THREE.CapsuleGeometry(0.011, 0.02, 4, 8), M.elfRed); th.position.set(-sx * 0.025, -0.18, 0.012); th.rotation.z = sx * 0.6; el.add(th);
    rig.arms.push({ sh, el, sx, hand: mit });
  }
  // head
  const neck = new THREE.Group(); neck.position.y = 0.31; torso.add(neck); rig.neck = neck;
  const head = new THREE.Group(); head.position.y = 0.1; neck.add(head);
  // sculpted face: round apple cheeks, a small upturned button nose, big bright eyes, freckles
  const ES = [], EP = [];
  for (const sx of [-1, 1]) {
    ES.push([sx * 0.38, 0.13, 0.13, 0.09, -0.05], [sx * 0.36, 0.3, 0.2, 0.06, 0.03], [sx * 0.42, -0.14, 0.2, 0.16, 0.12], [sx * 0.12, -0.08, 0.06, 0.04, 0.05], [sx * 0.24, -0.4, 0.06, 0.05, 0.03]);
    EP.push([sx * 0.44, -0.14, 0.2, 0.15, 0xe9867e, 0.7], [sx * 0.38, 0.13, 0.12, 0.08, 0xd9a596, 0.25]);
    for (let k = 0; k < 9; k++) EP.push([sx * (0.2 + (k % 3) * 0.08 + ((k * 37) % 7) * 0.006), -0.02 - Math.floor(k / 3) * 0.06, 0.018, 0.018, 0xb86c4c, 0.75]);
  }
  ES.push([0, 0.02, 0.06, 0.12, 0.05], [0, -0.06, 0.1, 0.08, 0.2], [0, -0.03, 0.06, 0.04, 0.06], [0, -0.44, 0.2, 0.07, 0.025], [0, -0.62, 0.16, 0.12, 0.03]);
  EP.push([0, -0.06, 0.1, 0.08, 0xea8a80, 0.6], [0, -0.42, 0.13, 0.04, 0xc0605a, 0.55]);
  const face = sculptHead({ r: 0.1, scale: [0.95, 1.0, 0.95], strokes: ES, paint: EP, skin: 0xf4d0bd });
  const skinM = skinMaterial(M, { sheen: 0.5 });
  const skull = mesh(face.geometry, skinM); head.add(skull);
  for (const sx of [-1, 1]) {
    // pointed ears with an inner fold
    const ear = mesh(taperTube([V(0, 0, 0), V(sx * 0.04, 0.025, -0.01), V(sx * 0.08, 0.07, -0.025)], (t) => 0.022 * (1 - t) + 0.002, 20, 14), skinM); ear.scale.set(1, 1, 0.45); ear.position.set(sx * 0.088, 0.0, -0.005); head.add(ear);
    const inner = mesh(taperTube([V(0, 0, 0.004), V(sx * 0.035, 0.022, -0.004), V(sx * 0.065, 0.055, -0.016)], (t) => 0.011 * (1 - t) + 0.001, 16, 8), new THREE.MeshPhysicalMaterial({ color: 0xe39a8a, roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color(1, 0.6, 0.5) })); inner.scale.set(1, 1, 0.4); inner.position.set(sx * 0.09, 0.0, 0.002); head.add(inner);
    const eye = new THREE.Group(); eye.position.copy(face.at(sx * 0.38, 0.13, -0.02)); head.add(eye);
    eye.add(mesh(new THREE.SphereGeometry(0.015, 24, 16), M.sclera));
    const iris = mesh(new THREE.CircleGeometry(0.0098, 28), new THREE.MeshStandardMaterial({ color: 0x3a2a14, roughness: 0.35 })); iris.position.z = 0.0142; eye.add(iris);
    const pup = mesh(new THREE.CircleGeometry(0.0048, 18), M.eye); pup.position.z = 0.0144; eye.add(pup);
    const hl = mesh(new THREE.CircleGeometry(0.0019, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2) }), false, false); hl.position.set(0.003, 0.003, 0.0147); eye.add(hl);
    const lid = mesh(new THREE.SphereGeometry(0.0158, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), skinM); lid.rotation.x = 0.3; eye.add(lid);
    const lash = mesh(new THREE.TorusGeometry(0.0152, 0.0011, 4, 20, Math.PI * 0.8), new THREE.MeshStandardMaterial({ color: 0x3a1a0c, roughness: 0.6 })); lash.rotation.set(-0.95, 0, Math.PI * 0.1); eye.add(lash);
    const brow = mesh(taperTube([V(-sx * 0.014, -0.002, 0), V(0, 0.004, 0.002), V(sx * 0.016, 0.0, -0.002)], (t) => 0.003 * (1 - Math.abs(t - 0.4)) + 0.001, 12, 8), new THREE.MeshStandardMaterial({ color: 0x8a4220, roughness: 0.85 })); brow.position.copy(face.at(sx * 0.36, 0.33, -0.06)); head.add(brow);
  }
  const smile = mesh(new THREE.TorusGeometry(0.024, 0.0026, 8, 28, Math.PI * 0.75), new THREE.MeshStandardMaterial({ color: 0x7a2420, roughness: 0.5 })); smile.rotation.z = Math.PI * 1.1; smile.position.copy(face.at(0, -0.36, -0.02)); head.add(smile);
  for (const sx of [-1, 1]) { const dim = mesh(new THREE.SphereGeometry(0.004, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc87a6a, roughness: 0.6 })); dim.position.copy(face.at(sx * 0.27, -0.4, 0.02)); head.add(dim); }
  // auburn hair tufts under the hat
  const hg = new THREE.SphereGeometry(0.104, 40, 24, Math.PI * 0.9, Math.PI * 1.2, Math.PI * 0.28, Math.PI * 0.35);
  head.add(furMesh(hg, { color: 0xa0522d, rootDark: 0.5, length: 0.02, density: new THREE.Vector2(90, 50), shells: 14, gravity: new THREE.Vector3(0, -1.0, 0), curl: 1.6, clump: 1.2 }));
  // hat: a long felt cone that flops back, white trim band, a bell
  const hat = new THREE.Group(); hat.position.y = 0.05; head.add(hat); rig.hat = hat;
  const hp = [V(0, 0, 0), V(0, 0.1, -0.02), V(0, 0.2, -0.07), V(0, 0.26, -0.16), V(0, 0.24, -0.25)];
  hat.add(mesh(taperTube(hp, (t) => 0.105 * (1 - t) + 0.006, 32, 22), cloth));
  add(hat, new THREE.TorusGeometry(0.104, 0.017, 14, 64), cream, 0, 0.0, 0, Math.PI / 2, 0, 0);
  const hb = mesh(new THREE.SphereGeometry(0.018, 14, 10), M.gold); hb.position.copy(hp[4]).add(V(0, -0.02, 0)); hat.add(hb); rig.hatBell = hb;
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const st = { run: 0, stir: 0, wave: 0, phase: 0, look: null };
  rig.state = st;
  rig.update = (t, dt) => {
    st.phase += dt * (st.run > 0 ? 11 * st.run : 0);
    const ph = st.phase, run = st.run;
    // run: legs swing, knees fold, arms pump, bounce, lean forward, hat flops
    for (const L of rig.legs) {
      const s = Math.sin(ph + (L.sx > 0 ? 0 : Math.PI));
      L.hip.rotation.x = -s * 0.85 * run;
      L.knee.rotation.x = Math.max(0, -Math.sin(ph + (L.sx > 0 ? 0 : Math.PI) + 0.6)) * 1.4 * run;
      L.foot.rotation.x = s * 0.3 * run;
    }
    hips.position.y = 0.52 + Math.abs(Math.sin(ph)) * 0.05 * run;
    torso.position.y = hips.position.y; torso.rotation.x = 0.22 * run; torso.rotation.y = Math.sin(ph) * 0.12 * run;
    const [A, B] = rig.arms;
    for (const arm of [A, B]) { const s = Math.sin(ph + (arm.sx > 0 ? Math.PI : 0)); arm.sh.rotation.set(s * 0.9 * run, 0, arm.sx * (0.18 + 0.1 * (1 - run))); arm.el.rotation.set(-0.5 - 0.9 * run, 0, 0); }
    if (st.stir > 0) { // both hands on the paddle, stirring in circles
      const a = t * 2.2;
      for (const arm of [A, B]) { arm.sh.rotation.x = lerp(arm.sh.rotation.x, -0.9 + Math.sin(a) * 0.25, st.stir); arm.sh.rotation.z = lerp(arm.sh.rotation.z, -arm.sx * 0.25 + Math.cos(a) * 0.15, st.stir); arm.el.rotation.x = lerp(arm.el.rotation.x, -0.7, st.stir); }
      torso.rotation.y = Math.sin(a) * 0.15 * st.stir; torso.rotation.x = 0.12 * st.stir;
    }
    if (st.wave > 0) { B.sh.rotation.z = lerp(B.sh.rotation.z, 2.6, st.wave); B.sh.rotation.x = lerp(B.sh.rotation.x, -0.2, st.wave); B.el.rotation.x = lerp(B.el.rotation.x, 0, st.wave); B.el.rotation.z = (0.5 + Math.sin(t * 9) * 0.4) * st.wave; }
    if (st.look) { const lp = root.worldToLocal(st.look.clone()); neck.rotation.y = clamp(Math.atan2(lp.x, lp.z), -1.2, 1.2) * 0.9; }
    else neck.rotation.y = 0;
    hat.rotation.x = -0.15 - Math.sin(ph * 2) * 0.12 * run; hat.rotation.z = Math.sin(ph) * 0.15 * run;
  };
  rig.paddleAnchor = new THREE.Object3D(); torso.add(rig.paddleAnchor); rig.paddleAnchor.position.set(0, 0.1, 0.32);
  return rig;
}

// ---------------------------------------------------------------- the elf as the sculpted model
// Same poses as above on the model's own skeleton (see characters.js); a red-coated elf swaps colours.
function buildElfModel(tunic, close) {
  const rig = drivenCharacter((close && MODELS.elfHd) || MODELS.elf, APOSE.elf, { red: tunic === 'red' });
  const { root, hips, torso, neck } = rig;
  const st = { run: 0, stir: 0, wave: 0, hammer: 0, wrap: 0, pace: 1, phase: 0, look: null };
  rig.state = st;
  rig.update = (t, dt) => {
    st.phase += dt * (st.run > 0 ? 10.5 * (st.cadence ?? 1) * Math.min(1, st.run * 1.4) : 0);
    const ph = st.phase, run = st.run;
    // a running gait rather than a toy's swing: each leg reaches forward with the knee folding high
    // on the recovery, strikes, rolls through and pushes off; the pelvis turns and dips with the legs,
    // the chest turns against it, bent elbows swing opposite the legs, the head stays level, and the
    // hat follows a beat late
    for (const L of rig.legs) {
      const a = ph + (L.sx > 0 ? 0 : Math.PI), s = Math.sin(a), c = Math.cos(a);
      const swing = Math.max(0, c);                                    // foot travelling forward
      L.hip.rotation.set((-0.72 * s - 0.12) * run, 0, L.sx * 0.03 * run);
      L.knee.rotation.set((0.18 + 1.25 * Math.pow(swing, 1.3) + 0.22 * Math.max(0, -s) * (1 - swing)) * run, 0, 0);
      L.foot.rotation.set((0.32 * Math.sin(a - 0.9) - 0.1 * swing) * run, 0, 0);
    }
    const bounce = (0.5 - 0.5 * Math.cos(2 * ph)) * 0.045 * run;      // up at each push-off, twice a stride
    hips.position.y = rig.hipsY0 + bounce - 0.02 * run;
    hips.rotation.set(0, Math.sin(ph) * 0.14 * run, Math.sin(ph) * 0.05 * run);
    torso.position.y = rig.torsoY0 + bounce - 0.02 * run;
    torso.rotation.set(0.2 * run + Math.cos(2 * ph) * 0.03 * run, -Math.sin(ph) * 0.2 * run, -Math.sin(ph) * 0.03 * run);
    const [A, B] = rig.arms;
    for (const arm of [A, B]) {
      const a = ph + (arm.sx > 0 ? Math.PI : 0), s = Math.sin(a), c = Math.cos(a);
      arm.sh.rotation.set((-0.7 * s - 0.05) * run, 0, arm.sx * (0.32 + 0.06 * run + 0.05 * Math.max(0, c) * run));
      arm.el.rotation.set(-0.35 - (1.05 + 0.25 * c) * run, 0, 0);
      arm.wr.rotation.set(0.15 * run, 0, 0);
    }
    if (st.stir > 0) {
      const a = t * 2.2;
      for (const arm of [A, B]) { arm.sh.rotation.x = lerp(arm.sh.rotation.x, -0.9 + Math.sin(a) * 0.25, st.stir); arm.sh.rotation.z = lerp(arm.sh.rotation.z, -arm.sx * 0.15 + Math.cos(a) * 0.15, st.stir); arm.el.rotation.x = lerp(arm.el.rotation.x, -0.7, st.stir); }
      torso.rotation.y = Math.sin(a) * 0.15 * st.stir; torso.rotation.x = 0.12 * st.stir;
    }
    if (st.wave > 0) { B.sh.rotation.z = lerp(B.sh.rotation.z, 2.6, st.wave); B.sh.rotation.x = lerp(B.sh.rotation.x, -0.2, st.wave); B.el.rotation.x = lerp(B.el.rotation.x, 0, st.wave); B.el.rotation.z = (0.5 + Math.sin(t * 9) * 0.4) * st.wave; }
    // at the workbench: hammering (right arm swings down on the beat, left steadies the toy) or
    // wrapping (both hands working in front); pace speeds them up in the factory's show
    if (st.hammer > 0) {
      const b = Math.pow(Math.max(0, Math.sin(t * 5.2 * st.pace)), 3);
      A.sh.rotation.set(lerp(A.sh.rotation.x, -1.5 + b * 0.9, st.hammer), 0, lerp(A.sh.rotation.z, -0.15, st.hammer)); A.el.rotation.set(lerp(A.el.rotation.x, -0.9 + b * 0.5, st.hammer), 0, 0);
      B.sh.rotation.set(lerp(B.sh.rotation.x, -0.75, st.hammer), 0, lerp(B.sh.rotation.z, 0.25, st.hammer)); B.el.rotation.set(lerp(B.el.rotation.x, -0.8, st.hammer), 0, 0);
      torso.rotation.x = lerp(torso.rotation.x, 0.25 + b * 0.06, st.hammer);
    }
    if (st.wrap > 0) {
      const a2 = t * 3.1 * st.pace;
      for (const arm of [A, B]) { arm.sh.rotation.set(lerp(arm.sh.rotation.x, -0.85 + Math.sin(a2 + (arm.sx > 0 ? 1.5 : 0)) * 0.22, st.wrap), 0, lerp(arm.sh.rotation.z, -arm.sx * 0.1 + Math.cos(a2) * 0.1 * arm.sx, st.wrap)); arm.el.rotation.set(lerp(arm.el.rotation.x, -0.9 + Math.cos(a2 + arm.sx) * 0.2, st.wrap), 0, 0); }
      torso.rotation.x = lerp(torso.rotation.x, 0.2, st.wrap); torso.rotation.y = Math.sin(a2 * 0.5) * 0.08 * st.wrap;
    }
    // keep the head level and facing ahead while the chest turns and leans
    neck.rotation.set(-0.17 * run, Math.sin(ph) * 0.17 * run, 0);
    if (st.look) { const lp = root.worldToLocal(st.look.clone()); neck.rotation.y = clamp(Math.atan2(lp.x, lp.z), -1.2, 1.2) * 0.9; }
    if (rig.hat) { rig.hat.rotation.set(-0.22 * run + Math.sin(2 * ph - 1.1) * 0.12 * run + Math.sin(t * 1.7) * 0.03, 0, Math.sin(ph - 0.7) * 0.16 * run); }
    rig.apply();
  };
  rig.paddleAnchor = new THREE.Object3D(); torso.add(rig.paddleAnchor); rig.paddleAnchor.position.set(0, 0.1, 0.32);
  root.userData.noBake = true;
  rig.update(0, 0);
  return rig;
}
