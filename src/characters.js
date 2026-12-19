// Santa and the elves as sculpted, textured models: made from pictures with Tripo 3.1 on Fil, then
// stood up, decimated, rigged and skinned in Blender (tools/blender: normalize.py, rig.py and the
// joints measured for each). They're loaded once and cloned for every elf.
//
// The scene's poses (walk, wave, offer the present, run, stir, skate) were written for a rig of plain
// groups: hips, legs (hip, knee, foot), torso, arms (shoulder, elbow, wrist), neck, head and hat,
// each turned in its own frame with the character standing straight, arms hanging. A driven
// character keeps exactly that rig, invisible, with its joints placed where the model's are (the
// arms let down from the model's A-pose), runs the same pose code on it, and then copies each
// joint's turn onto the matching bone. Anything attached to a joint (a lantern in a hand, skate
// blades, a scarf, the present) follows the model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const MODELS = { santa: null, elf: null, reindeer: null, fir0: null, fir1: null, train: null, machine: null, gatehouse: null, gingerHouse: null, gingerMan: null, caroler: null, boy: null, elfHd: null };   // (boy and elfHd: the film's close-ups only)
export const APOSE = { santa: THREE.MathUtils.degToRad(35.4), elf: THREE.MathUtils.degToRad(35), boy: THREE.MathUtils.degToRad(33.9) };

export async function loadCharacters(base = './assets/', extra = {}) {
  const L = new GLTFLoader();
  const names = { santa: 'santa', elf: 'elf', reindeer: 'reindeer', fir0: 'fir_lod0', fir1: 'fir_lod1', train: 'train', machine: 'machine', gatehouse: 'gatehouse', gingerHouse: 'ginger_house', gingerMan: 'ginger_man', caroler: 'caroler', ...extra };
  const got = await Promise.all(Object.values(names).map((n) => L.loadAsync(base + n + '.glb').catch((e) => { console.warn('no model', n, e); return null; })));
  Object.keys(names).forEach((k, i) => { MODELS[k] = got[i]; });
  return MODELS;
}

// The red-coated elves: the same model with its colours swapped (green felt to red, red trim to green),
// done once on the colour texture.
const RED_MATS = new Map();
function redVariant(mat) {
  if (RED_MATS.has(mat.map)) return RED_MATS.get(mat.map);
  const src = mat.map.image, w = src.width, h = src.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data, col = new THREE.Color(), hsl = {};
  for (let i = 0; i < p.length; i += 4) {
    col.setRGB(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255); col.getHSL(hsl);
    const hd = hsl.h * 360;
    if (hd > 75 && hd < 175 && hsl.s > 0.2) col.setHSL(0.985, Math.min(1, hsl.s * 1.05), hsl.l * 0.92);       // green felt to red
    else if ((hd < 10 || hd > 345) && hsl.s > 0.5 && hsl.l < 0.55) col.setHSL(0.39, hsl.s * 0.8, hsl.l * 0.85); // red trim to green
    else continue;
    p[i] = col.r * 255; p[i + 1] = col.g * 255; p[i + 2] = col.b * 255;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = mat.map.flipY; t.colorSpace = mat.map.colorSpace; t.wrapS = mat.map.wrapS; t.wrapT = mat.map.wrapT; t.anisotropy = 8;
  const m = mat.clone(); m.map = t; m.needsUpdate = true; RED_MATS.set(mat.map, m);
  return m;
}

// Build the invisible driver rig over a clone of the model. Returns the rig parts the pose code uses.
export function drivenCharacter(gltf, a0, { red = false } = {}) {
  const root = new THREE.Group();
  const model = cloneSkinned(gltf.scene); root.add(model);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      // keep culling (off-screen characters cost nothing), with a bounding sphere padded for poses
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (!o.geometry.userData.padded) { o.geometry.boundingSphere.radius *= 1.35; o.geometry.userData.padded = true; }
      if (red) o.material = redVariant(o.material);
      if (o.material) { o.material.envMapIntensity = 0.9; }
    }
  });
  root.updateMatrixWorld(true);
  const restQ = {}, restP = {}, restLocalQ = {}, restLocalP = {};
  const m = new THREE.Matrix4(), s = new THREE.Vector3();
  for (const [n, b] of Object.entries(bones)) {
    restQ[n] = new THREE.Quaternion(); restP[n] = new THREE.Vector3();
    b.matrixWorld.decompose(restP[n], restQ[n], s);                         // root sits at the origin while building
    restLocalQ[n] = b.quaternion.clone(); restLocalP[n] = b.position.clone();
  }
  const hipsParentQ = new THREE.Quaternion(); bones.Hips.parent.getWorldQuaternion(hipsParentQ);
  const hipsParentS = new THREE.Vector3(); bones.Hips.parent.getWorldScale(hipsParentS);

  // the arms let down from the A-pose: a turn about the forward axis at each shoulder
  const corr = { Left: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a0), Right: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a0) };
  const down = (S, n) => restP[n].clone().sub(restP[S + 'Arm']).applyQuaternion(corr[S]).add(restP[S + 'Arm']);
  const at = {};
  for (const n of Object.keys(bones)) at[n] = restP[n].clone();
  for (const S of ['Left', 'Right']) for (const n of ['ForeArm', 'Hand']) at[S + n] = down(S, S + n);
  // the palm: past the wrist by half a forearm, along the forearm (tail joints aren't bones in the file)
  for (const S of ['Left', 'Right']) at[S + 'HandEnd'] = at[S + 'Hand'].clone().add(at[S + 'Hand'].clone().sub(at[S + 'ForeArm']).multiplyScalar(0.9));

  const group = (parent, n, pn) => { const gp = new THREE.Group(); gp.position.copy(at[n]).sub(pn ? at[pn] : new THREE.Vector3()); parent.add(gp); return gp; };
  const rig = { root, model, bones };
  rig.hips = group(root, 'Hips');
  rig.torso = group(root, 'Spine');
  rig.legs = []; rig.arms = [];
  // sx -1 is the character's right (its -x side), +1 its left, as in the old rig
  for (const [S, sx] of [['Right', -1], ['Left', 1]]) {
    const hip = group(rig.hips, S + 'UpLeg', 'Hips'), knee = group(hip, S + 'Leg', S + 'UpLeg'), foot = group(knee, S + 'Foot', S + 'Leg');
    rig.legs.push({ hip, knee, foot, sx, S });
    const sh = group(rig.torso, S + 'Arm', 'Spine'), el = group(sh, S + 'ForeArm', S + 'Arm'), wr = group(el, S + 'Hand', S + 'ForeArm');
    const hand = new THREE.Object3D(); hand.position.copy(at[S + 'HandEnd']).sub(at[S + 'Hand']).multiplyScalar(0.5); wr.add(hand);
    rig.arms.push({ sh, el, wr, sx, S, hand });
  }
  rig.neck = group(rig.torso, 'Neck', 'Spine');
  rig.head = group(rig.neck, 'Head', 'Neck');
  if (bones.Hat) rig.hat = group(rig.head, 'Hat', 'Head');
  rig.hipsY0 = at.Hips.y; rig.torsoY0 = at.Spine.y;
  rig.headCenter = new THREE.Object3D(); rig.headCenter.position.set(0, ((at.Hat ? at.Hat.y : at.Head.y + 0.2) - at.Head.y) * 0.4, 0.02); rig.head.add(rig.headCenter);

  // which driver turns which bone, and the A-pose correction for the arm chain
  const map = { Hips: [rig.hips], Spine: [rig.torso], Neck: [rig.neck], Head: [rig.head] };
  if (rig.hat) map.Hat = [rig.hat];
  for (const L of rig.legs) { map[L.S + 'UpLeg'] = [L.hip]; map[L.S + 'Leg'] = [L.knee]; map[L.S + 'Foot'] = [L.foot]; }
  for (const A of rig.arms) { map[A.S + 'Arm'] = [A.sh, corr[A.S]]; map[A.S + 'ForeArm'] = [A.el, corr[A.S]]; map[A.S + 'Hand'] = [A.wr, corr[A.S]]; }
  const order = []; bones.Hips.traverse((o) => { if (o.isBone) order.push(o); });
  const cur = new Map(), dq = new THREE.Quaternion(), tq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  for (const b of Object.values(bones)) cur.set(b, new THREE.Quaternion());   // reused every frame
  const dpv = new THREE.Vector3(), hipsParentQi = hipsParentQ.clone().invert();
  const rootSpaceQ = (d, out) => { out.copy(d.quaternion); for (let p = d.parent; p && p !== root; p = p.parent) out.premultiply(p.quaternion); return out; };
  rig.apply = () => {
    // the hips carry the bounce: move the root bone by how far the hips driver moved
    dpv.copy(rig.hips.position).sub(at.Hips).applyQuaternion(hipsParentQi).divide(hipsParentS);
    bones.Hips.position.copy(restLocalP.Hips).add(dpv);
    for (const b of order) {
      const parentQ = b === bones.Hips ? hipsParentQ : cur.get(b.parent);
      const d = map[b.name];
      if (d) {
        rootSpaceQ(d[0], dq);
        tq.copy(dq); if (d[1]) tq.multiply(d[1]); tq.multiply(restQ[b.name]);
        b.quaternion.copy(pq.copy(parentQ).invert().multiply(tq));
        cur.get(b).copy(tq);
      } else {
        b.quaternion.copy(restLocalQ[b.name]);
        cur.get(b).copy(parentQ).multiply(b.quaternion);
      }
    }
  };
  return rig;
}

// A plain bone rig for models without a matching code-built rig (the reindeer): set(name, x, y, z)
// turns a bone about its own joint by Euler angles in the model's frame (+z forward, +y up), on top
// of whatever its parent bones do; apply() writes every bone.
export function boneRig(gltf) {
  const root = new THREE.Group();
  const model = cloneSkinned(gltf.scene); root.add(model);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  root.updateMatrixWorld(true);
  const restQ = {}, restQi = {}, restP = {}, s = new THREE.Vector3();
  for (const [n, b] of Object.entries(bones)) { restQ[n] = new THREE.Quaternion(); restP[n] = new THREE.Vector3(); b.matrixWorld.decompose(restP[n], restQ[n], s); restQi[n] = restQ[n].clone().invert(); }
  const top = Object.values(bones).find((b) => !b.parent.isBone);
  const topParentQ = new THREE.Quaternion(); top.parent.getWorldQuaternion(topParentQ);
  const order = []; top.traverse((o) => { if (o.isBone) order.push(o); });
  const delta = {}, cur = new Map(), e = new THREE.Euler(), tq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  for (const b of order) cur.set(b, new THREE.Quaternion());
  return {
    root, model, bones, restP,
    set(name, x, y = 0, z = 0) { if (bones[name]) (delta[name] ||= new THREE.Quaternion()).setFromEuler(e.set(x, y, z)); },
    apply() {
      for (const b of order) {
        const pb = b.parent.isBone ? b.parent : null;
        // follow the parent's turn, then add this bone's own: Cur(parent) · Rest(parent)⁻¹ · Δ · Rest(b)
        if (pb) tq.copy(cur.get(pb)).multiply(restQi[pb.name]); else tq.identity();
        if (delta[b.name]) tq.multiply(delta[b.name]);
        tq.multiply(restQ[b.name]);
        b.quaternion.copy(pq.copy(pb ? cur.get(pb) : topParentQ).invert().multiply(tq));
        cur.get(b).copy(tq);
      }
    },
  };
}

// the first mesh of a static model, its transform baked into the geometry (for instancing)
export function staticMesh(gltf) {
  let m = null; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh && !m) m = o; });
  const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); g.computeBoundingSphere();
  return { geometry: g, material: m.material };
}
