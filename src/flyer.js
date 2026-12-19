// Santa's sleigh in the sky: Santa (the sculpted model, seated, reins in hand) in a copy of the
// lane's red sleigh, drawn by four galloping reindeer, circling wherever you are on the lane all
// walk long, high over the trees and now and then swooping low past you, trailing gold, his sleigh
// bells louder as it nears. He waves every so often.
import * as THREE from 'three';
import { buildSanta } from './santa.js';
import { flyingReindeer } from './creatures.js';
import { GOLD, WARM, WHITE } from './magic.js';
import { V } from './kit.js';
import { glowSprite } from './lantern.js';
import { clamp, smooth } from './util.js';
import { heightAt } from './terrain.js';

export function buildSantaFlight(ctx, sleighProto, magic, sound, { clearance = null, obstacles = [] } = {}) {
  const { scene, M } = ctx;
  const root = new THREE.Group(); root.userData.noBake = true; scene.add(root);
  const body = new THREE.Group(); root.add(body);                    // pitch and bank live here
  // the sleigh: the lane's sleigh copied without its light, its front (+x) turned to face +z
  const sl = sleighProto.clone(true);
  sl.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  for (const L of [...sl.children]) if (L.isLight) sl.remove(L);
  sl.position.set(0, 0, 0); sl.rotation.set(0, -Math.PI / 2, 0); body.add(sl);
  // Santa on the front cushion, holding the reins
  const santa = buildSanta(M, { flying: true });
  santa.root.position.set(0, 0.2, 0.22); body.add(santa.root);
  santa.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  santa.state.sit = 1; santa.state.offer = 0.55;
  // the team: two pairs ahead of the sleigh and Rudolph out in front on his own, each pair a little
  // out of step with the one ahead, so the gallop ripples down the team rather than moving as one
  const SLOTS = [[-0.5, 0.3, 2.5], [0.5, 0.3, 2.5], [-0.5, 0.38, 4.4], [0.5, 0.38, 4.4], [0, 0.46, 6.35]];
  const team = [];
  SLOTS.forEach(([x, y, z], i) => {
    const r = flyingReindeer(); if (!r) return;
    r.root.scale.setScalar(0.82);
    r.root.position.set(x, y, z);
    body.add(r.root); team.push({ r, y0: y, ph: (i >> 1) * 0.9 + (i % 2) * 0.28 + (i === 4 ? 0.5 : 0), k: i * 1.7, rate: 7.5 * (0.97 + (i % 3) * 0.025) });
  });
  // Rudolph leads, his nose glowing red
  const rud = team[4];
  if (rud && rud.r.bones.Nose) {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.25, 0.2), toneMapped: false }));
    rud.r.bones.Nose.add(nose);
    const ng = glowSprite(0xff3020, 0.9, 1.0); rud.r.bones.Nose.add(ng);
  }
  const reinMat = new THREE.MeshStandardMaterial({ color: 0x6a1410, roughness: 0.5, metalness: 0.1 });
  // the harness: a leather collar with gold bells round each reindeer's chest (on its chest bone, so
  // it moves with the gallop), a pole from the sleigh between the pairs with a cross-strap to each
  // collar, and side traces from every collar back to the reindeer behind or to the sleigh's dash.
  // The straps are re-aimed between their anchors every frame the sleigh is on screen.
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a120c, roughness: 0.55, metalness: 0.05 });
  const goldM = M.gold || new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: 1, roughness: 0.25 });
  const anchors = [];
  for (const m of team) {
    const r = m.r; r.root.updateMatrixWorld(true);
    const collar = new THREE.Group();
    // chest just behind the neck, in the model's frame (+z forward, metres before the 0.82 scale)
    collar.position.set(0, 1.02, 0.36); collar.rotation.x = -0.55; r.root.add(collar);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 28), leather); band.rotation.x = Math.PI / 2; band.scale.set(1, 1.25, 1); collar.add(band);
    for (let k = -1; k <= 1; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), goldM); b.position.set(k * 0.09, -0.2 + Math.abs(k) * 0.03, 0.06); collar.add(b); }
    const outer = new THREE.Object3D(), inner = new THREE.Object3D();
    const side = r.root.position.x > 0.1 ? 1 : -1;     // (the lead: outer = his left, inner = his right)
    outer.position.set(side * 0.19, -0.04, -0.02); inner.position.set(-side * 0.19, -0.04, -0.02); collar.add(outer, inner);
    r.root.updateMatrixWorld(true); (r.bones.Spine1 || r.bones.Spine || r.root).attach(collar);
    const z = r.root.position.z;
    anchors.push({ outer, inner, side, role: z > 5.5 ? 'lead' : z > 3.5 ? 'front' : 'rear' });
  }
  const strapGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1); strapGeo.translate(0, 0.5, 0);
  const straps = [];
  const strap = (rad, mat) => { const s0 = new THREE.Mesh(strapGeo, mat); s0.castShadow = false; s0.userData.r = rad; body.add(s0); straps.push(s0); return s0; };
  const Yax = new THREE.Vector3(0, 1, 0), sa = new THREE.Vector3(), sb = new THREE.Vector3(), sd = new THREE.Vector3();
  const aim = (m, a, b) => { sd.copy(b).sub(a); const len = sd.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Yax, sd.divideScalar(len || 1)); m.scale.set(m.userData.r, len, m.userData.r); };
  const pole = strap(0.035, M.timber || leather);
  const DASH = [V(-0.42, 0.62, 1.15), V(0.42, 0.62, 1.15)], POLE0 = V(0, 0.5, 1.2);
  const harness = anchors.map((a) => ({ a, trace: strap(0.014, leather), cross: strap(0.012, leather) }));
  const wp = new THREE.Vector3(), lp2 = new THREE.Vector3();
  const local = (o, out) => body.worldToLocal(o.getWorldPosition(out));
  const updateHarness = () => {
    body.updateMatrixWorld(true);
    const fr = harness.filter((h) => h.a.role === 'front'), rr = harness.filter((h) => h.a.role === 'rear'), ld = harness.find((h) => h.a.role === 'lead');
    // the pole runs to the middle of the front pair
    local(fr[0].a.inner, sa); local(fr[fr.length - 1].a.inner, sb); const tip = sa.add(sb).multiplyScalar(0.5);
    aim(pole, POLE0, tip);
    for (const h of harness) {
      if (h.a.role === 'lead') continue;
      local(h.a.inner, wp); lp2.set(0, POLE0.y + (tip.y - POLE0.y) * ((wp.z - POLE0.z) / (tip.z - POLE0.z)), wp.z); aim(h.cross, wp, lp2);
      local(h.a.outer, wp);
      if (h.a.role === 'front') { const back = rr.find((q) => q.a.side === h.a.side); local(back.a.outer, sb); aim(h.trace, wp, sb); }
      else aim(h.trace, wp, DASH[h.a.side > 0 ? 1 : 0]);
    }
    // Rudolph's traces run back to the front pair
    if (ld) {
      const fl = fr.find((q) => q.a.side < 0), frr = fr.find((q) => q.a.side > 0);
      local(ld.a.outer, wp); local(fl.a.outer, sb); aim(ld.trace, wp, sb);
      local(ld.a.inner, wp); local(frr.a.outer, sb); aim(ld.cross, wp, sb);
    }
  };
  for (const sx of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(sx * 0.18, 1.2, 0.75), V(sx * 0.35, 1.3, 1.7), V(sx * 0.5, 1.45, 2.9), V(sx * 0.5, 1.5, 4.8)]);
    body.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.012, 5, false), reinMat));
  }

  // the flight: a loop around a centre that follows you along the lane, a little ahead so he crosses
  // your view often; height rolls between high passes and low swoops
  const centre = new THREE.Vector3(), tmp = new THREE.Vector3(), prev = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let started = false, phase = 0, lastBell = -1, lastSpark = -1, nextWave = 6, waveT0 = -99;
  const frm = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
  const RX = 32, RZ = 46, PERIOD = 40;
  const pathAt = (a, out) => {
    // the loop's far end is well ahead of you and its near end just behind you, so he crosses your
    // view on both sides and passes overhead; once a lap he dives low on the left
    const swoop = Math.pow(Math.max(0, Math.cos(a + 1.9)), 6);
    return out.set(centre.x + Math.sin(a) * RX, centre.y + 15 + 4 * Math.sin(2 * a + 1) - 7 * swoop, centre.z - 36 + Math.cos(a) * RZ);
  };
  // the finale's pass: a sweep across your view, from far left over the tree's star to the right,
  // blended in from the loop and back out (a quadratic curve through the point just over the star)
  let pass = null, over = null, lastYaw = null, bankS = 0, rollS = 0, overSound = false, liftS = 0;
  const hd = new THREE.Vector3();
  // the close flyover: down the lane toward you, over your head a few metres up, and away behind
  const overAt = (s, out) => {
    // time is warped so it slows to ~60% speed as it crosses over you, quicker before and after
    const k0 = clamp(s / over.dur, 0, 1), k = clamp(k0 - 0.06 * Math.sin(2 * Math.PI * (k0 - over.kOver)), 0, 1);
    over.curve.getPointAt(k, out);
    return out.add(sd.copy(over.camNow).sub(over.cam0).multiplyScalar(Math.sin(Math.PI * Math.min(1, k * 1.1)) * 0.9));
  };
  const passAt = (s, out) => {
    const k = clamp(s / pass.dur, 0, 1), a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k;
    return out.set(0, 0, 0).addScaledVector(pass.A, a).addScaledVector(pass.P1, b).addScaledVector(pass.B, c);
  };
  const lp = new THREE.Vector3(), pp = new THREE.Vector3();
  const placeAt = (ph, tt, out) => {
    pathAt(ph, out);
    if (over) { const s = tt - over.t0; if (s >= 0 && s <= over.dur + 2.5) { const w = 1 - smooth(over.dur, over.dur + 2.5, s); return out.lerp(overAt(Math.min(s, over.dur), pp), w); } }
    if (!pass) return out;
    const s = tt - pass.t0; if (s < 0 || s > pass.dur) return out;
    const w = smooth(0, 1.6, s) * (1 - smooth(pass.dur - 1.6, pass.dur, s));
    return out.lerp(passAt(s, pp), w);
  };
  return {
    root, santa,
    // the overhead pass: from wherever the sleigh is on its loop it swings out ahead of you, comes
    // down the lane from the right, crosses about 4.6 m up and 3 m to your right, curving round you
    // so the sleigh banks toward you (its seat tips into view: Santa, not just the runners), and
    // climbs away to your left over the forest (not back toward the gate).
    // kind 'cross': a wide arc across the sky ahead of you instead, Santa in profile
    overhead(t0, camPos, fwd, force = false, fromAhead = false, kind = 'over') {
      if (!force && over && t0 < over.t0 + over.dur + 2.5) return false;
      const f = fwd.clone().setY(0).normalize(), r = new THREE.Vector3(-f.z, 0, f.x), here = new THREE.Vector3();
      pathAt(phase, here);
      // (for the film: start from a fixed point far ahead, so the timing is always the same)
      if (fromAhead) here.copy(camPos).addScaledVector(f, 110).addScaledVector(r, kind === 'cross' ? -90 : 28).add(V(0, 30, 0));
      const at = (x, y, side = 0) => camPos.clone().addScaledVector(f, x).addScaledVector(r, side).add(V(0, y, 0));
      // (the film's 'far': small against the mountains and the moon, right across the frame)
      const pts = kind === 'far'
        ? [at(74, 17, -78), at(64, 12.5, -44), at(58, 11, -14), at(58, 11.5, 14), at(64, 15, 44), at(78, 22, 86)]
        : kind === 'cross'
        ? [here.clone(), at(70, 26, -75), at(40, 17, -34), at(27, 12.5, 0), at(33, 15, 32), at(62, 24, 72), at(90, 32, 100)]
        : [here.clone(), at(75, 20, 14), at(40, 10, 8), at(14, 4.8, 5.0), at(0, 3.6, 4.4), at(-7, 5.6, 1.0), at(-12, 11, -10), at(-12, 22, -30)];
      const mid = kind === 'over' ? 4 : 3;
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      over = { t0, kind, curve, dur: curve.getLength() / (kind === 'over' ? 23 : kind === 'far' ? 15 : 20), cam0: camPos.clone(), camNow: camPos.clone(), kOver: 0 };
      // the moment it is closest, for the whoosh and the wave
      let best = 1e9; for (let i = 0; i <= 200; i++) { const p = curve.getPointAt(i / 200); const d = p.distanceTo(pts[mid]); if (d < best) { best = d; over.kOver = i / 200; } }
      overSound = false;
      return true;
    },
    // the film cuts from place to place: bring the loop to wherever we are now, at a given point of it
    cue(a) { started = false; over = null; pass = null; lastYaw = null; liftS = 0; if (a !== undefined) phase = a; },
    // where the overhead pass is, for the camera to glance up at (null when not passing)
    debug() { return { lift: +liftS.toFixed(2), roll: +rollS.toFixed(2), y: +root.position.y.toFixed(1) }; },
    overheadTimes() { return over ? { dur: over.dur, at: over.kOver * over.dur } : null; },
    overheadInfo(t) { if (!over) return null; const s = t - over.t0; if (s < 0 || s > over.dur) return null; return { s, k: s / over.dur, kOver: over.kOver, pos: root.position, kind: over.kind }; },
    pass(t0, top, camPos) {
      const f = new THREE.Vector3(top.x - camPos.x, 0, top.z - camPos.z).normalize(), right = new THREE.Vector3(-f.z, 0, f.x);
      // far enough behind the tree that, seen from the plaza, he crosses just above the star
      const A = top.clone().addScaledVector(right, -55).addScaledVector(f, 26).add(V(0, 5, 0));
      const C = top.clone().addScaledVector(f, 11).add(V(0, 1.6, 0));
      const B = top.clone().addScaledVector(right, 55).addScaledVector(f, 8).add(V(0, 8, 0));
      pass = { t0, dur: 8, A, B, P1: C.clone().multiplyScalar(2).sub(A.clone().add(B).multiplyScalar(0.5)) };
    },
    update(t, dt, camPos, inside) {
      root.visible = !inside;
      if (inside) return;
      // the circle's centre drifts along with you
      tmp.set(camPos.x, camPos.y, camPos.z);
      if (!started) { centre.copy(tmp); started = true; } else centre.lerp(tmp, 1 - Math.exp(-dt * 0.25));
      phase += dt * (Math.PI * 2 / PERIOD);
      const dA = 0.01 / (Math.PI * 2 / PERIOD);
      placeAt(phase, t, root.position); placeAt(phase + 0.01, t + dA, prev);
      const passing = (pass && t > pass.t0 && t < pass.t0 + pass.dur) || (over && t > over.t0 && t < over.t0 + over.dur);
      if (over) { over.camNow.copy(camPos); const s = t - over.t0; if (!overSound && s > over.kOver * over.dur - 0.35 && s < over.dur) { overSound = true; if (over.kind === 'over') sound.fx('show', 'flyover'); } }
      // keep clear of the scenery: the sleigh, Rudolph out in front and a point further along must all
      // be above the tree canopies (within a metre of the path), the ground and the big buildings;
      // it climbs early and settles back slowly, so it never bumps up and down over the treetops
      {
        hd.copy(prev).sub(root.position).setY(0).normalize();
        let need = -1e9;
        // where it is (sleigh and Rudolph, 6.5 m ahead of it) and where its path takes it next
        const fut = [0.3, 0.65].map((d) => placeAt(phase + d * (Math.PI * 2 / PERIOD), t + d, new THREE.Vector3()));
        const probes = [[root.position.x, root.position.z], [root.position.x + hd.x * 6.5, root.position.z + hd.z * 6.5], ...fut.map((p) => [p.x, p.z])];
        for (const [x, z] of probes) {
          need = Math.max(need, heightAt(x, z) + 3.2);
          if (clearance) need = Math.max(need, clearance(x, z, 1.1) + 2.4);
          for (const o of obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + 1.5) need = Math.max(need, o.top + 2.5);
        }
        const want = Math.max(0, need - root.position.y);
        liftS += (want - liftS) * (1 - Math.exp(-dt * (want > liftS ? 4 : 0.7)));
        root.position.y += liftS; prev.y += liftS;
      }
      const dir = prev.sub(root.position); const yaw = Math.atan2(dir.x, dir.z), pitch = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
      // banking: lean into the turn by how fast the heading is changing, eased
      const dy = lastYaw === null ? 0 : Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)); lastYaw = yaw;
      bankS += (clamp(-dy / Math.max(dt, 1e-3) * 0.9, -0.6, 0.6) - bankS) * (1 - Math.exp(-dt * 2.2));
      // in a flyover he rolls the sleigh toward you as he passes, so you see into it: Santa in his
      // seat rather than the runners
      let show = 0;
      if (over && over.kind === 'over') { const kk = (t - over.t0) / over.dur; show = smooth(over.kOver - 0.28, over.kOver - 0.06, kk) * (1 - smooth(over.kOver + 0.04, over.kOver + 0.22, kk)); }
      const lx = Math.cos(yaw), lz = -Math.sin(yaw), side = Math.sign((camPos.x - root.position.x) * lx + (camPos.z - root.position.z) * lz) || 1;
      rollS += (-side * 0.62 * show - rollS) * (1 - Math.exp(-dt * 3.5));
      const bank = bankS + rollS;
      root.rotation.set(0, yaw, 0);
      // only pose the team and Santa when the sleigh is on screen
      ctx.camera.updateMatrixWorld(); frm.setFromProjectionMatrix(pm.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse));
      const seen = frm.intersectsSphere(sph.set(root.position, 9)); body.rotation.set(pitch * 0.8 + Math.sin(t * 1.3) * 0.03, 0, bank + Math.sin(t * 0.9) * 0.04);
      for (const m of team) {
        m.ph += dt * m.rate; if (seen) m.r.step(t, m.ph);
        // each stride lifts and pitches the body (up as the hind legs drive, nose down as the forelegs
        // reach), with a slow roll of its own
        m.r.root.position.y = m.y0 + Math.sin(m.ph - 0.6) * 0.055;
        m.r.root.rotation.set(Math.sin(m.ph + 0.9) * 0.045, Math.sin(t * 0.7 + m.k) * 0.025, Math.sin(t * 0.9 + m.k) * 0.03);
      }
      if (seen) updateHarness();
      // Santa waves now and then, otherwise holds the reins
      if (t > nextWave) { waveT0 = t; nextWave = t + 9 + Math.random() * 6; }
      if (pass && t > pass.t0 && t < pass.t0 + pass.dur && t - pass.t0 > 3.2 && waveT0 < pass.t0) waveT0 = t; // he waves as he passes over the star
      if (over && t > over.t0 && t - over.t0 > over.kOver * over.dur - 1.6 && waveT0 < over.t0) waveT0 = t;   // and as he flies over you
      santa.state.wave = smooth(0, 0.4, t - waveT0) * (1 - smooth(2.6, 3.2, t - waveT0));
      santa.state.look.copy(camPos);
      if (seen) santa.update(t, dt);
      // gold dust from the runners
      if (t - lastSpark > 0.06) {
        lastSpark = t; magic.now = t;
        magic.drift(body.localToWorld(V(0, 0.15, -1.2)), { n: passing ? 10 : 4, box: V(1.0, 0.2, 0.6), cols: [GOLD, WARM, WHITE], life: passing ? 3.4 : 2.6, size: passing ? 0.15 : 0.12, rise: -0.4 });
      }
      // sleigh bells, louder as he comes near, panned to his side
      const d = root.position.distanceTo(camPos);
      if (d < 95 && t - lastBell > 0.26) {
        lastBell = t;
        const loud = clamp(1 - d / 95, 0, 1) ** 1.5;
        const side = tmp.copy(root.position).sub(camPos).normalize();
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(ctx.camera.quaternion);
        sound.fx('sleighPass', 0.02 + loud * 0.12, clamp(side.dot(right), -0.9, 0.9));
      }
    },
  };
}
