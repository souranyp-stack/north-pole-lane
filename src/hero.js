// The film's main character: an ordinary little boy of about seven, in a red duffle coat, a bobble hat
// and snow boots, walking up North Pole Lane with a lantern to meet Santa.
// Only the film uses him (window.__film, tools/cinematic.mjs); on the walk itself you are the one
// holding the lantern. His walk is solved from the ground up: each foot is planted on the snow and
// stays put while the body passes over it, and the stride is driven by distance covered rather than
// by time, so the feet never slide whatever his pace.
import * as THREE from 'three';
import { buildElf } from './elf.js';
import { MODELS, APOSE, drivenCharacter } from './characters.js';
import { buildCarriedLantern } from './lantern.js';
import { clamp, lerp, smooth } from './util.js';


export function buildHero(ctx) {
  const boy = !!MODELS.boy, elf = boy ? drivenCharacter(MODELS.boy, APOSE.boy) : buildElf(ctx.M, { seed: 5, tunic: 'red' });
  // metres for two steps, the share of a stride each foot is on the ground, and how far the body sinks
  // (and dips again each time the legs are spread) so both boots can reach the snow
  const STRIDE = boy ? 0.68 : 0.78, DUTY = boy ? 0.6 : 0.62, SINK = boy ? 0.024 : 0.012, DIP = boy ? 0.014 : 0.009, EYES = boy ? 0.2 : 0.12;
  const { root, hips, torso, neck } = elf;
  // wool, knit and corduroy: matte with a soft bloom at the edges (the generated gloss map speckles)
  if (boy) elf.model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material, p = new THREE.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.82, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.75, 0.7, 0.7), envMapIntensity: 0.9 });
    for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 16;
    o.material = p;
  });
  root.name = 'hero'; root.visible = false; ctx.scene.add(root);
  const lan = buildCarriedLantern(ctx.M); lan.root.userData.noBake = true; lan.root.visible = false; lan.root.scale.setScalar(0.92); ctx.scene.add(lan.root);
  const light = new THREE.PointLight(0xffa452, 0, 9, 2); light.userData.dynamic = true;
  const legs = elf.legs.map((L) => {
    const k = L.knee.position, f = L.foot.position;
    return { ...L, L1: Math.hypot(k.y, k.z), L2: Math.hypot(f.y, f.z), r1: Math.atan2(k.z, -k.y), r2: Math.atan2(f.z, -f.y), ankle: elf.hipsY0 + L.hip.position.y + k.y + f.y, z0: L.hip.position.z + k.z + f.z };
  });
  const st = { on: false, d: 0, walk: 0, yaw: 0, look: null, raise: 0, joy: 0, reach: 0, pos: new THREE.Vector3(), ground: null, lv: new THREE.Vector3(), lp: null, sx: 0, sz: 0, vx: 0, vz: 0 };
  // soft contact shadows: one under each shoe, fading as it lifts, and a wide faint one under him
  const blob = (w2, l) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, l).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 v; uniform float k; void main(){ float r = length(v), a = 1.0 - smoothstep(0.12, 1.0, r); gl_FragColor = vec4(0.006, 0.009, 0.03, k * a * a); }' }));
    m.renderOrder = 1; root.add(m); return m;
  };
  const under = blob(0.8, 0.8); under.material.uniforms.k.value = 0.5; under.position.y = 0.016;
  // and the long one his lantern throws behind him, away from the hand that holds it
  const cast = blob(0.8, 2.1); cast.material.uniforms.k.value = 0.62; cast.position.set(0.3, 0.02, -0.72); cast.rotation.y = -0.42;
  for (const L of legs) L.blob = blob(0.3, 0.46);
  const hand = new THREE.Vector3(), q = new THREE.Vector3(), hp = new THREE.Vector3(), e = new THREE.Euler();

  // one foot at phase p of its stride: how far ahead of the hip it is, how high, and its pitch (toe up +)
  const footAt = (p, w) => {
    const half = STRIDE * DUTY / 2;
    if (p < DUTY) {
      const s = p / DUTY, push = smooth(0.62, 1, s), strike = 1 - smooth(0, 0.16, s), pitch = 0.3 * strike - 0.62 * push;
      // on the ball of the foot as it pushes off: the ankle rises and comes forward over the toes
      return { z: (half - s * 2 * half) * w + 0.085 * (1 - Math.cos(0.62 * push)) * w, y: 0.085 * Math.sin(0.62 * push) * w + 0.012 * strike * w, pitch: pitch * w };
    }
    // swinging through: leaves and lands at the ground's own speed, so it neither drags nor stamps
    const s = (p - DUTY) / (1 - DUTY), m = -STRIDE * (1 - DUTY), a = -half, b = half, s2 = s * s, s3 = s2 * s;
    const z = (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * m + (-2 * s3 + 3 * s2) * b + (s3 - s2) * m;
    const y = 0.085 * Math.sin(0.62) * (1 - smooth(0, 0.45, s)) + 0.075 * Math.sin(Math.PI * Math.pow(s, 0.85)) + 0.012 * smooth(0.75, 1, s);
    return { z: z * w + 0.085 * (1 - Math.cos(0.62)) * (1 - smooth(0, 0.4, s)) * w, y: y * w, pitch: lerp(-0.62, 0.3, smooth(0.05, 0.85, s)) * w };
  };

  return {
    root, lantern: lan, light, state: st, elf,
    head: () => elf.headCenter.getWorldPosition(new THREE.Vector3()),
    flame: () => lan.flamePos.getWorldPosition(new THREE.Vector3()),
    hide() { st.on = false; root.visible = lan.root.visible = false; light.intensity = 0; st.lp = null; },
    // pos: where he stands (on the ground), yaw: heading, d: distance walked so far (drives the stride),
    // walk: 0 standing .. 1 walking, ground(x, z): the height underfoot
    update(t, dt, o) {
      if (!st.on) st.lp = null;
      st.on = true; root.visible = lan.root.visible = true;
      root.position.copy(o.pos); root.rotation.set(0, o.yaw, 0); st.yaw = o.yaw; st.pos.copy(o.pos);
      const w = o.walk ?? 1, ph = (o.d / STRIDE) % 1, wave2 = Math.cos(4 * Math.PI * (ph - DUTY / 2)), a = 2 * Math.PI * ph;
      const breathe = Math.sin(t * 1.7) * (1 - w);
      // the body: highest as it passes over a planted foot, leaning a touch onto that side, the
      // pelvis turning with the legs and the chest against it
      const side = Math.sin(a + 0.62);
      hips.position.set(side * 0.011 * w, elf.hipsY0 - (SINK + 0.004) * w - 0.004 + wave2 * DIP * w + breathe * 0.002, 0);
      hips.rotation.set(0, Math.cos(a) * 0.1 * w, side * 0.035 * w);
      torso.position.set(side * 0.011 * w, elf.torsoY0 - (SINK + 0.004) * w - 0.004 + wave2 * DIP * w + breathe * 0.003, torso.position.z);
      torso.rotation.set(0.055 * w + breathe * 0.008 - 0.06 * st.joy, -Math.cos(a) * 0.1 * w, -side * 0.025 * w);
      for (const L of legs) {
        const p = (ph + (L.sx > 0 ? 0 : 0.5)) % 1, f = footAt(p, w);
        // the ground under this foot, against the ground under him
        q.set(L.hip.position.x * 1.0, 0, f.z + L.z0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, o.yaw).add(o.pos);
        const gy = o.ground ? clamp(o.ground(q.x, q.z) - o.pos.y, -0.12, 0.12) : 0;
        L.blob.position.set(L.hip.position.x, gy + 0.012, f.z + L.z0 + 0.05); L.blob.material.uniforms.k.value = 0.95 * (1 - smooth(0.0, 0.09, f.y)) * (1 - 0.35 * Math.abs(f.pitch));
        const hy = hips.position.y + L.hip.position.y, Ty = L.ankle + f.y + gy - hy, Tz = f.z + L.z0 - L.hip.position.z;
        const D = Math.min(Math.hypot(Ty, Tz), (L.L1 + L.L2) * 0.9985), al = Math.atan2(Tz, -Ty);
        const b = Math.acos(clamp((L.L1 * L.L1 + D * D - L.L2 * L.L2) / (2 * L.L1 * D), -1, 1)), g = Math.acos(clamp((L.L2 * L.L2 + D * D - L.L1 * L.L1) / (2 * L.L2 * D), -1, 1));
        const th = -(al + b - L.r1), sh = -(al - g - L.r2);
        L.hip.rotation.set(th, 0, -side * 0.035 * w); L.knee.rotation.set(sh - th, 0, 0); L.foot.rotation.set(-f.pitch - sh, -hips.rotation.y * 0.6, 0);
      }
      // the lantern is held out in his right hand; the left arm swings against the left leg
      const [R, Lf] = elf.arms, sw = Math.cos(a);
      const up = st.raise;
      R.sh.rotation.set(-0.62 - 0.75 * up + wave2 * 0.02 * w, 0, R.sx * (0.3 + 0.12 * up)); R.el.rotation.set(-0.95 + 0.45 * up, 0, 0); R.wr.rotation.set(0.2, 0, 0);
      Lf.sh.rotation.set(0.46 * sw * w + 0.04, 0, Lf.sx * (0.26 + 0.02 * w)); Lf.el.rotation.set(-0.32 - (0.22 - 0.16 * sw) * w, 0, 0); Lf.wr.rotation.set(0, 0, 0);
      if (st.reach > 0) { Lf.sh.rotation.x = lerp(Lf.sh.rotation.x, -1.15, st.reach); Lf.sh.rotation.z = lerp(Lf.sh.rotation.z, 0.05, st.reach); Lf.el.rotation.x = lerp(Lf.el.rotation.x, -0.35, st.reach); }
      if (st.joy > 0) { Lf.sh.rotation.x = lerp(Lf.sh.rotation.x, -0.2, st.joy); Lf.sh.rotation.z = lerp(Lf.sh.rotation.z, 2.5 + Math.sin(t * 8) * 0.18, st.joy); Lf.el.rotation.x = lerp(Lf.el.rotation.x, -0.2, st.joy); }
      // the head stays level and looks where the story is
      let ny = Math.cos(a) * 0.05 * w, nx = -0.05 * w - breathe * 0.008;
      if (o.look) {
        hp.copy(o.look); root.updateMatrixWorld(true); root.worldToLocal(hp); hp.y -= elf.torsoY0 + neck.position.y + EYES;
        ny += clamp(Math.atan2(hp.x, hp.z), -1.15, 1.15) * 0.9; nx -= clamp(Math.atan2(hp.y, Math.hypot(hp.x, hp.z)), -0.5, 0.75) * 0.8;
      }
      const kk = st.lp ? 1 - Math.exp(-dt * 3.5) : 1;
      st.ny = lerp(st.ny ?? ny, ny, kk); st.nx = lerp(st.nx ?? nx, nx, kk);
      neck.rotation.set(st.nx, st.ny, 0);
      if (elf.hat) elf.hat.rotation.set(-0.05 + Math.sin(4 * Math.PI * ph - 1.4) * 0.045 * w + Math.sin(t * 1.3) * 0.02, 0, Math.sin(a - 0.6) * 0.06 * w + Math.sin(t * 0.9) * 0.015);
      elf.apply(); root.updateMatrixWorld(true);
      // the lantern hangs from his hand: a damped pendulum pulled about by how the hand moves
      R.hand.getWorldPosition(hand);
      if (!st.lp) { st.lp = hand.clone(); st.lv.set(0, 0, 0); st.sx = st.sz = st.vx = st.vz = 0; }
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; q.copy(hand).sub(st.lp).divideScalar(Math.max(dt, 1e-3));
      const ax = clamp((q.x - st.lv.x) / Math.max(dt, 1e-3), -6, 6), az = clamp((q.z - st.lv.z) / Math.max(dt, 1e-3), -6, 6); st.lv.copy(q); st.lp.copy(hand);
      for (let i = 0; i < n; i++) { st.vx += (-28 * st.sx - 2.2 * st.vx - ax * 2.0) * h; st.vz += (-28 * st.sz - 2.2 * st.vz - az * 2.0) * h; st.sx += st.vx * h; st.sz += st.vz * h; }
      lan.root.position.copy(hand); lan.root.rotation.set(0, 0, 0);
      lan.pivot.rotation.copy(e.set(-st.sz, o.yaw, st.sx, 'XZY'));
      lan.root.updateMatrixWorld(true);
      const fl = 0.93 + 0.05 * Math.sin(t * 11.3) + 0.03 * Math.sin(t * 23.7 + 1);
      if (lan.flame.material.uniforms && lan.flame.material.uniforms.uTime) lan.flame.material.uniforms.uTime.value = t;
      // its light sits a hand's breadth ahead of the flame, so it warms his face and the snow, not just the glove
      lan.flamePos.getWorldPosition(light.position); light.position.x += Math.sin(o.yaw) * 0.22; light.position.z += Math.cos(o.yaw) * 0.22; light.position.y += 0.34;
      light.intensity = (o.light ?? 1.7) * fl;
    },
  };
}
