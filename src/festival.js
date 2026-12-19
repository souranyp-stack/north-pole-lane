// Two festival stations along the lane, both sculpted Tripo 3.1 models (assets/train.glb,
// assets/machine.glb):
//  - the North Pole Express: a red and gold toy locomotive with a tender of presents, circling a loop
//    of track in a snowy clearing, puffing smoke, its headlamp sweeping the snow. Its show: a whistle,
//    a burst of steam, a dash at full speed with presents fountaining from the tender.
//  - the present machine: a red-lacquer and brass contraption in a ring of lamps, steam curling from
//    its candy-stripe chimney, a wrapped present riding out on its conveyor now and then. Its show: it
//    shudders and roars, presents pour out one after another, sparks fly from the hopper.
import * as THREE from 'three';
import { MODELS } from './characters.js';
import { mesh, add, RB, V, signTex } from './kit.js';
import { besidePath, frameAt, heightAt } from './terrain.js';
import { giftPaper, roomGlow } from './textures.js';
import { snowCap } from './props.js';
import { buildElf } from './elf.js';
import { makeBow, glowSprite } from './lantern.js';
import { GOLD, WHITE, WARM, RED, GREEN, SNOW } from './magic.js';
import { clamp, smooth, rng } from './util.js';

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = rng(13);
  for (let i = 0; i < 16; i++) { const x = 64 + (r() - 0.5) * 44, y = 64 + (r() - 0.5) * 44, rr = 18 + r() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c);
}
const PUFF = { t: null };
const puffTex = () => PUFF.t || (PUFF.t = puffTexture());

// a column of soft puffs rising from a point (smoke or steam), driven by k in [0,1) per puff
function puffColumn(parent, n, color) {
  const list = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, depthWrite: false, opacity: 0 })); parent.add(s); list.push({ s, ph: i / n, seed: Math.random() * 9 }); }
  return list;
}

function modelClone(gltf) {
  const m = gltf.scene.clone(true);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.9; } });
  return m;
}

// a small wrapped present (box, ribbons, bow) for the tender's fountain and the conveyor
function smallPresent(M, i, size = 0.22) {
  const kinds = ['stripes', 'dots', 'stars', 'plaid', 'kraft'];
  const g = new THREE.Group();
  const paper = new THREE.MeshPhysicalMaterial({ map: giftPaper(kinds[i % kinds.length], 70 + i), roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const h = size * (0.7 + (i % 3) * 0.15);
  g.add(mesh(RB(size, h, size * 0.9, 0.012), paper));
  const rib = i % 2 ? M.goldLeaf : M.velvetRed;
  add(g, RB(size + 0.006, h + 0.006, 0.03, 0.004), rib, 0, 0, 0); add(g, RB(0.03, h + 0.006, size * 0.9 + 0.006, 0.004), rib, 0, 0, 0);
  const b = makeBow(rib, size * 0.42); b.position.y = h / 2 + 0.01; b.rotation.x = -Math.PI / 2; g.add(b);
  return g;
}

// The connected pieces of a mesh (vertices at the same spot count as joined), each as a geometry of its
// own sharing the vertex data, with its bounds.
function looseParts(geo) {
  const P = geo.attributes.position, I = geo.index, id = new Uint32Array(P.count), up = [], seen = new Map();
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; let w = seen.get(k); if (w === undefined) { w = up.length; up.push(w); seen.set(k, w); } id[i] = w; }
  const root = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
  for (let t = 0; t < I.count; t += 3) for (const q of [1, 2]) { const a = root(id[I.getX(t)]), b = root(id[I.getX(t + q)]); if (a !== b) up[b] = a; }
  const by = new Map();
  for (let t = 0; t < I.count; t += 3) { const r = root(id[I.getX(t)]); let l = by.get(r); if (!l) by.set(r, l = []); l.push(I.getX(t), I.getX(t + 1), I.getX(t + 2)); }
  return [...by.values()].map((list) => {
    const g = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]);
    g.setIndex(list); const box = new THREE.Box3(), v = new THREE.Vector3(); for (const i of list) box.expandByPoint(v.fromBufferAttribute(P, i));
    g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return { geometry: g, box, mid: box.getCenter(new THREE.Vector3()) };
  });
}

// ---------------------------------------------------------------- the North Pole Express
export function buildTrain(ctx, u, side) {
  const { M, scene, anim, reactor, lights } = ctx;
  const c = besidePath(u, side); c.y = heightAt(c.x, c.z);
  const g = new THREE.Group(); g.position.copy(c); g.userData.noBake = true; scene.add(g);
  const f = frameAt(u);
  const R = 3.6;
  // track: a ring of gravel ballast, timber sleepers and two steel rails, dusted with snow at the edges
  const ballast = mesh(new THREE.RingGeometry(R - 0.62, R + 0.62, 128, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ ...M.rep(M.tex.stone, 6, 1), color: 0x6c6460, roughness: 0.95 }), false, true);
  ballast.position.y = 0.035; g.add(ballast);
  const nS = 72, sl = new THREE.InstancedMesh(RB(0.86, 0.07, 0.16, 0.012), M.timber, nS); const o = new THREE.Object3D();
  for (let i = 0; i < nS; i++) { const a = i / nS * Math.PI * 2; o.position.set(Math.cos(a) * R, 0.07, Math.sin(a) * R); o.rotation.set(0, -a, 0); o.updateMatrix(); sl.setMatrixAt(i, o.matrix); }
  sl.castShadow = sl.receiveShadow = true; g.add(sl);
  const railM = new THREE.MeshPhysicalMaterial({ color: 0xb8bcc4, metalness: 1, roughness: 0.28, clearcoat: 0.2 });
  for (const dr of [-0.3, 0.3]) { const rl = mesh(new THREE.TorusGeometry(R + dr, 0.028, 8, 220), railM); rl.rotation.x = Math.PI / 2; rl.position.y = 0.13; g.add(rl); }
  // a little station across the loop from the lane: lamp posts and a hanging sign facing you
  const toLane = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side));
  const st = new THREE.Group(); st.position.set(-Math.sin(toLane) * -0.1, 0, 0); st.rotation.y = toLane; g.add(st);
  const sgn = signTex(['NORTH POLE EXPRESS', 'all aboard!'], { w: 1024, h: 340, bg: '#173b28', fg: '#efc867', font: ['bold 92px Georgia', 'italic 64px Georgia'] });
  const signM = new THREE.MeshPhysicalMaterial({ map: sgn.map, bumpMap: sgn.bumpMap, bumpScale: 3, roughness: 0.45, clearcoat: 0.5 });
  const board = mesh(RB(2.2, 0.72, 0.08, 0.03), [M.goldLeaf, M.goldLeaf, M.goldLeaf, M.goldLeaf, signM, M.timber]); board.position.set(0, 2.35, -(R + 1.45)); st.add(board);
  for (const sx of [-1, 1]) {
    add(st, new THREE.CylinderGeometry(0.06, 0.08, 2.7, 16), M.iron, sx * 1.2, 1.35, -(R + 1.45));
    add(st, new THREE.SphereGeometry(0.09, 16, 10), M.gold, sx * 1.2, 2.75, -(R + 1.45));
    const gl = glowSprite(0xffb060, 0.9, 0.9); gl.position.set(sx * 1.2, 2.86, -(R + 1.45)); st.add(gl);
  }
  // (its edge 0.8 m outside the rails: the loco's corners swing out to 0.75 m on this tight loop)
  const plat = mesh(RB(3.0, 0.22, 1.1, 0.03), M.plank, false, true); plat.position.set(0, 0.11, -(R + 1.35)); st.add(plat);
  // the station hut beside the platform: plank walls, two lit windows, a snowy gable roof and a lamp
  {
    const hut = new THREE.Group(); hut.position.set(2.7, 0, -(R + 1.95)); st.add(hut);
    add(hut, RB(2.2, 2.2, 1.7, 0.03), M.sidingGreen, 0, 1.1, 0);
    add(hut, RB(2.3, 0.2, 1.8, 0.03), M.stoneDark, 0, 0.1, 0);
    for (const sz of [-1, 1]) { const rp = new THREE.Group(); rp.position.set(0, 2.55, sz * 0.48); rp.rotation.x = sz * 0.62; hut.add(rp); add(rp, RB(2.6, 0.1, 1.25, 0.02), M.paintRed, 0, 0, 0); const sn = snowCap(2.6, 1.2, 0.16, 50 + sz, M); sn.position.y = 0.06; rp.add(sn); }
    const tri = new THREE.Shape(); tri.moveTo(-0.86, 0); tri.lineTo(0.86, 0); tri.lineTo(0, 0.62); tri.closePath();
    for (const sx of [-1, 1]) { const gm = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), M.sidingGreen); gm.rotation.y = Math.PI / 2; gm.position.set(sx * 1.05 - 0.05, 2.2, 0); hut.add(gm); }
    for (const x of [-0.5, 0.5]) {
      const win = mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshBasicMaterial({ map: roomGlow({ seed: 400 + x * 10 }), color: new THREE.Color(1.8, 1.4, 1.0) }), false, false); win.position.set(x, 1.35, 0.86); hut.add(win);
      add(hut, RB(0.74, 0.9, 0.06, 0.02), M.paintCream, x, 1.35, 0.84); add(hut, RB(0.8, 0.07, 0.16, 0.02), M.paintCream, x, 0.88, 0.9);
      const sb = snowCap(0.76, 0.16, 0.06, 60 + x * 10, M); sb.position.set(x, 0.93, 0.9); hut.add(sb);
    }
    const wr = makeWreathLite(M); wr.position.set(0, 2.0, 0.88); hut.add(wr);
    const hl = glowSprite(0xffb060, 0.8, 0.9); hl.position.set(0, 2.15, 1.0); hut.add(hl);
  }
  const lampL = new THREE.PointLight(0xffb060, 3, 9, 2); lampL.position.set(0, 2.6, -(R + 0.8)); st.add(lampL); lights.push(lampL);
  // the train itself
  // engine and tender are two cars coupled by a drawbar, each set on the rails by its own wheels: as
  // one stiff piece on this tight loop the tender hung outside the track. The axles that are loose in
  // the model roll, and the one under the engine's nose swings in with the curve.
  const S = 1.3, train = new THREE.Group(), tender = new THREE.Group(); g.add(train, tender);
  const E0 = 0.19 * S, T0 = -0.84 * S, GAP = 0.13;       // each car's middle over its wheels; the extra room at the coupling
  const axles = [], rods = [], PIN = { y: -0.0505 * S, z: -0.04 * S }, RIM = 0.172 * S;
  // the engine's running gear, cut free of the body by where it sits: four driving wheels that turn,
  // and on each side the rods: round with the crank at the wheels, straight back and forth at the piston
  const runningGear = (geo, mat) => {
    const I = geo.index, P = geo.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
    const wheels = [[-1, -0.169], [1, -0.169], [-1, 0.196], [1, 0.196]].map(([sx, z]) => ({ sx, z: z * S, list: [] })), rod = { '-1': [], 1: [] }, rest = [];
    for (let t = 0; t < I.count; t += 3) {
      const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; q.set(0, 0, 0); for (const i of v) q.add(a.fromBufferAttribute(P, i)); q.divideScalar(3 * S);
      const sx = Math.sign(q.x), x = Math.abs(q.x);
      const w = x > 0.172 && x < 0.264 && wheels.find((k) => k.sx === sx && Math.hypot(q.y - 0.172, q.z - k.z / S) < 0.178);
      if (w) w.list.push(...v);
      else if (x >= 0.262 && q.y > 0.075 && q.y < 0.215 && q.z > -0.24 && q.z < 0.45) rod[sx].push(...v);
      else rest.push(...v);
    }
    const part = (list) => { const g2 = new THREE.BufferGeometry(); for (const n in geo.attributes) g2.setAttribute(n, geo.attributes[n]); g2.setIndex(list); const bx = new THREE.Box3(); for (const i of list) bx.expandByPoint(b.fromBufferAttribute(P, i)); g2.boundingBox = bx; g2.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); return g2; };
    train.add(mesh(part(rest), mat));
    for (const w of wheels) { const ax = new THREE.Group(), me = mesh(part(w.list), mat); ax.position.set(0, RIM, w.z); me.position.set(0, -RIM, -w.z); ax.add(me); add(ax, new THREE.SphereGeometry(0.044 * S, 24, 16).scale(0.36, 1, 1), M.gold, w.sx * 0.249 * S, 0, 0); train.add(ax); axles.push({ ax, r: RIM }); }
    for (const sx of [-1, 1]) {
      // its own compact copy of the vertices: they move every frame
      const list = rod[sx], map = new Map(), g3 = new THREE.BufferGeometry(); for (const i of list) if (!map.has(i)) map.set(i, map.size);
      for (const n in geo.attributes) { const A = geo.attributes[n], out = new Float32Array(map.size * A.itemSize); for (const [i, k] of map) for (let c = 0; c < A.itemSize; c++) out[k * A.itemSize + c] = A.getComponent(i, c); g3.setAttribute(n, new THREE.BufferAttribute(out, A.itemSize)); }
      g3.setIndex(list.map((i) => map.get(i))); g3.computeBoundingSphere(); g3.boundingSphere.radius += 0.13 * S;
      const me = mesh(g3, mat); train.add(me); rods.push({ p: g3.attributes.position, y0: Float32Array.from({ length: map.size }, (_, k) => g3.attributes.position.getY(k)), z0: Float32Array.from({ length: map.size }, (_, k) => g3.attributes.position.getZ(k)) });
    }
  };
  let nose = null, crank = 0;
  {
    let src = null; MODELS.train.scene.updateMatrixWorld(true); MODELS.train.scene.traverse((q) => { if (q.isMesh) src = q; });
    src.material.envMapIntensity = 0.9;
    const geo = src.geometry.clone().applyMatrix4(src.matrixWorld).scale(S, S, S);
    for (const part of looseParts(geo)) {
      const car = part.mid.z < -0.5 * S ? tender : train, me = mesh(part.geometry, src.material);
      if (part.box.max.y < 0.25 * S) {
        const ax = new THREE.Group(), r = (part.box.max.y - part.box.min.y) / 2; ax.position.copy(part.mid); me.position.copy(part.mid).negate(); ax.add(me); car.add(ax); axles.push({ ax, r });
        if (car === train) nose = { ax, z: part.mid.z, x: part.mid.x };
      } else if (car === train) runningGear(part.geometry, src.material); else car.add(me);
    }
    const bar = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 12).rotateX(Math.PI / 2), M.iron); bar.position.set(0, 0.3 * S, -0.47 * S - GAP / 2); train.add(bar);
  }
  const REACH = E0 - T0 + GAP;
  const wheelIn = (d) => d * d / (2 * R);                // how far the curve has swung in, d along from a car's middle
  const head = new THREE.PointLight(0xffe0a0, 0, 10, 2); head.position.set(0, 1.1, 1.6); train.add(head); head.userData.dynamic = true; lights.push(head);
  const beam = glowSprite(0xffe8b0, 0.7, 1.0); beam.position.set(0, 1.12, 1.55); train.add(beam);
  const smoke = puffColumn(g, 14, 0xc6cbd6);
  const cocks = puffColumn(g, 10, 0xeef1f6);   // steam hissing from the cylinders while it stands
  // presents for the show's fountain, parked in the tender until then
  const gifts = Array.from({ length: 8 }, (_, i) => { const p = smallPresent(M, i, 0.18); p.visible = false; g.add(p); return { p, i }; });
  const focus = c.clone().add(V(0, 1.2, 0));
  // the stop at the station: the point of the loop in front of the sign
  const aStop = Math.atan2(-Math.cos(toLane), -Math.sin(toLane)); // the far side, in front of the platform
  // a small state machine, so the show has a beginning, a middle and an end and never retriggers itself:
  // loop (circling) → arrive (hurries round to the station and brakes) → stopped (steam, bell)
  // → depart (whistle, presents fly from the tender, a dash) → loop
  const state = { a: aStop + 2.2, speed: 0.5, cruise: 0.5, boost: 0, mode: 'loop', t0: 0, a0: 0, d: 0, T: 1, m: null, sound: () => {} };
  const stack = new THREE.Vector3(), tmp = new THREE.Vector3();
  const item = reactor.add(c.clone().add(V(0, 1.0, 0)), { radius: 2.6, rise: 2, fall: 0.5, update: (lv) => { state.boost = lv; } });
  const wrap = (x) => ((x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  anim.push((t, dt) => {
    const a0 = state.a;
    // the clock was set back (the warm-up at load runs every show once): carry on round the loop
    if (t < state.t0) Object.assign(state, { mode: 'loop', t0: t });
    if (state.mode === 'arrive') {
      // a cubic that starts at the speed it was going, picks up pace and brakes evenly to a stand at
      // the platform (no lurch as it begins)
      const x = clamp((t - state.t0) / state.T, 0, 1), m0 = state.v0 * state.T / (state.d * R);
      state.a = state.a0 + state.d * ((x * x * x - 2 * x * x + x) * m0 + (3 * x * x - 2 * x * x * x));
      if (x >= 1) {
        state.mode = 'stopped'; state.t0 = t; state.sound('trainStop');
        if (state.m) { const m = state.m; m.now = t; m.burst(train.localToWorld(V(0, 0.3, 0.2)), { n: 140, speed: 1.1, up: 0.2, cols: [WHITE, SNOW], life: 2.4, size: 0.1, gravity: -0.15, drag: 1.4 }); m.burst(train.localToWorld(V(0, 1.3, 0.75)), { n: 90, speed: 0.8, up: 1.8, cols: [WHITE], life: 2.6, size: 0.12, gravity: -0.3, drag: 1.2 }); }
      }
    } else if (state.mode === 'stopped') {
      if (t - state.t0 > 3.2) {
        state.mode = 'depart'; state.t0 = t; state.sound('trainDepart');
        if (state.m) { const m = state.m; m.now = t; m.fountain(tender.localToWorld(V(0, 1.2, -0.9)), { n: 200, speed: 3.4, spread: 0.6, cols: [GOLD, RED, GREEN, WHITE], dur: 2.4, delay: 0.3, life: 1.6, size: 0.05 }); m.spiral(focus.clone().add(V(0, -1.1, 0)), { n: 260, radius: R, height: 0.6, dur: 3, turns: 1.2, cols: [GOLD, WARM], delay: 0.8, size: 0.05, life: 1.6 }); }
      }
    } else {
      const s = t - state.t0;
      const target = state.mode === 'depart' ? 0.4 + 2.6 * smooth(0.2, 1.8, s) * (1 - smooth(4, 7.5, s)) : state.cruise + state.boost * 0.15;
      state.speed += (target - state.speed) * (1 - Math.exp(-dt * (state.mode === 'depart' ? 2.5 : 1.5)));
      state.a += state.speed * dt / R;
      if (state.mode === 'depart' && s > 7.5) state.mode = 'loop';
    }
    const a = state.a, v = Math.abs(state.a - a0) / Math.max(dt, 1e-3) * R; // m/s, for smoke and wheels
    const busy = state.mode !== 'loop';
    // the model's nose (+z) follows the track's tangent; a little rock on the joints
    const seat = (car, ang, z0, out) => {
      const r = R - out; car.rotation.set(0, -ang, Math.sin(t * 9 + z0) * 0.006 * Math.min(1, v));
      car.position.set(Math.cos(ang) * r + Math.sin(ang) * z0, 0.152 + Math.abs(Math.sin(ang * 36)) * 0.004 * Math.min(1, v), Math.sin(ang) * r - Math.cos(ang) * z0);
    };
    const aE = a + E0 / R;
    seat(train, aE, E0, wheelIn(0.6) / 2); seat(tender, aE - REACH / R, T0, 0);
    for (const q of axles) q.ax.rotation.x += (state.a - a0) * R / q.r;
    crank += (state.a - a0) * R / RIM;
    { const cs = Math.cos(crank), sn = Math.sin(crank), dy = PIN.y * cs - PIN.z * sn - PIN.y, dz = PIN.y * sn + PIN.z * cs - PIN.z;   // how far the crank pin has gone round
      for (const k of rods) { for (let i = 0; i < k.y0.length; i++) { k.p.setY(i, k.y0[i] + dy * (1 - smooth(0.2 * S, 0.43 * S, k.z0[i]))); k.p.setZ(i, k.z0[i] + dz); } k.p.needsUpdate = true; } }
    if (nose) { const d = nose.z - E0; nose.ax.position.x = nose.x - (wheelIn(d) - wheelIn(0.6) / 2); }
    head.intensity = 2.2 + state.boost * 2 + (busy ? 2 : 0);
    // smoke from the stack; at the stop it billows white steam
    stack.set(0, 1.18 * 1.3, 0.75 * 1.3); train.localToWorld(stack); g.worldToLocal(stack);
    const steamy = state.mode === 'stopped' ? 1 : 0;
    for (const p of smoke) {
      const k = (t * (0.32 + v * 0.12 + steamy * 0.3) + p.ph) % 1;
      if (k < 0.02) p.origin = stack.clone();
      const or = p.origin || stack;
      p.s.position.set(or.x + Math.sin(p.seed + k * 3) * (0.3 + steamy * 0.6) * k, or.y + k * (2.2 + v * 0.4), or.z + Math.cos(p.seed) * (0.3 + steamy * 0.6) * k);
      p.s.scale.setScalar(0.35 + k * (1.6 + steamy * 1.4 + (busy ? 0.6 : 0)));
      p.s.material.opacity = Math.sin(Math.PI * k) * (0.42 + steamy * 0.35);
    }
    // at the platform (and pulling away) steam hisses out low from the cylinders either side
    {
      const sk = state.mode === 'stopped' ? smooth(0, 0.4, t - state.t0) : state.mode === 'depart' ? 1 - smooth(0.4, 1.8, t - state.t0) : 0;
      cocks.forEach((p, i) => {
        const side = i % 2 ? 1 : -1, k = (t * 0.9 + p.ph) % 1;
        tmp.set(side * (0.5 + k * 0.7), 0.28 + k * 0.35, 1.05 - k * 0.2); train.localToWorld(tmp); g.worldToLocal(tmp);
        p.s.position.copy(tmp); p.s.scale.setScalar(0.2 + k * 0.7); p.s.material.opacity = Math.sin(Math.PI * k) * 0.5 * sk; p.s.visible = sk > 0.005;
      });
    }
    // presents leap out of the tender as it departs
    const s = state.mode === 'depart' ? t - state.t0 : -1;
    for (const q of gifts) {
      const ks = (s - 0.3 - q.i * 0.3) / 1.6;
      if (s < 0 || ks < 0 || ks > 1) { q.p.visible = false; continue; }
      if (!q.p.visible) { q.from = V(0, 1.05, -0.9); tender.localToWorld(q.from); g.worldToLocal(q.from); q.dir = V(Math.sin(q.i * 2.4), 0, Math.cos(q.i * 2.4)); q.p.visible = true; }
      q.p.position.copy(q.from).addScaledVector(q.dir, ks * 1.6); q.p.position.y += Math.sin(Math.PI * ks) * 1.6 - ks * 0.4;
      q.p.rotation.set(ks * 6, ks * 4 + q.i, ks * 3); q.p.scale.setScalar(1 - smooth(0.85, 1, ks));
    }
  });
  return {
    group: g, pos: c, items: [item], focus, cars: [train, tender],
    set onSound(f) { state.sound = f; },
    // the film places the train where a shot needs it, and sets how fast it runs round the loop
    cue(a, v) { Object.assign(state, { mode: 'loop', a, speed: v, cruise: v, t0: -99 }); },
    // start the arrival: hurry round to the station (at least a quarter lap) and brake to a stop there
    show(t, m) {
      if (state.mode !== 'loop') return;
      let d = Math.atan2(Math.sin(aStop - state.a), Math.cos(aStop - state.a)); d = ((d % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (d * R < 7) d += Math.PI * 2;
      Object.assign(state, { mode: 'arrive', t0: t, a0: state.a, d, T: 2.2 + d * R / 2.6, v0: state.speed, m });
    },
    tenderWorld: () => { tmp.set(0, 1.4, -1.15); return tender.localToWorld(tmp.clone()); },
    stackWorld: () => { tmp.set(0, 1.6, 1.0); return train.localToWorld(tmp.clone()); },
  };
}

// ---------------------------------------------------------------- the present machine
export function buildMachine(ctx, u, side) {
  const { M, scene, anim, reactor, lights } = ctx;
  const c = besidePath(u, side); c.y = heightAt(c.x, c.z);
  const f = frameAt(u);
  const g = new THREE.Group(); g.position.copy(c); g.userData.noBake = true; scene.add(g);
  // face the lane, turned a little toward someone walking up
  const toLane = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side)) + Math.sign(side) * 0.45;
  g.rotation.y = toLane;
  const body = new THREE.Group(); g.add(body);
  body.add(modelClone(MODELS.machine));
  // a warm glow inside the arch, a lamp over it, a snowy platform of planks
  // the arch light joins the scene's light pool (a fixed light, so the pool takes its world position)
  const arch = new THREE.PointLight(0xffa860, 0.7, 3, 2); arch.position.set(-0.21, 0.6, 0.55); body.add(arch); lights.push(arch);
  const archGlow = glowSprite(0xffb070, 0.45, 0.35); archGlow.position.set(-0.21, 0.55, 0.32); body.add(archGlow);
  const fac = buildToyFactory(ctx, g);
  const lampL = fac.light;
  // a pile of finished presents beside the conveyor
  for (let i = 0; i < 7; i++) { const p = smallPresent(M, i + 10, 0.26 + (i % 3) * 0.05); p.position.set(-0.75 + (i % 3) * 0.32 + (i > 3 ? 0.15 : 0), 0.13 + (i > 3 ? 0.24 : 0.06), 1.55 + (i % 2) * 0.25); p.rotation.y = i * 1.3; g.add(p); }
  // presents riding out along the conveyor, then hopping onto the pile
  const riders = Array.from({ length: 7 }, (_, i) => { const p = smallPresent(M, i + 20, 0.2); p.visible = false; body.add(p); return { p, t0: -99, i }; });
  const steam = puffColumn(g, 12, 0xe6e9ef);
  const state = { showT: -99, boost: 0, next: 0, ri: 0 };
  const item = reactor.add(c.clone().add(V(0, 1.4, 0)), { radius: 2.2, rise: 2, fall: 0.5, update: (lv) => { state.boost = lv; } });
  const chimney = new THREE.Vector3();
  anim.push((t, dt) => {
    const s = t - state.showT, inShow = s >= 0 && s < 6.5;
    // it shudders while it works hard
    const shake = inShow ? (1 - smooth(5.5, 6.5, s)) * smooth(0, 0.4, s) : 0;
    body.position.set(Math.sin(t * 47) * 0.012 * shake, Math.abs(Math.sin(t * 31)) * 0.02 * shake, Math.cos(t * 41) * 0.01 * shake);
    body.rotation.z = Math.sin(t * 23) * 0.008 * shake;
    arch.intensity = 0.6 + state.boost * 0.8 + shake * 2.2 + Math.sin(t * 13) * 0.1;
    fac.update(t, dt, shake, state.boost);
    // a present every few seconds, every third of a second in the show
    const every = inShow ? 0.36 : 3.6;
    if (t > state.next) { const r = riders[state.ri++ % riders.length]; r.t0 = t; r.p.visible = true; state.next = t + every; }
    for (const r of riders) {
      const k = (t - r.t0) / (inShow ? 1.4 : 2.6);
      if (k < 0 || k > 1) { r.p.visible = false; continue; }
      // out of the arch, along the belt, then a hop forward onto the pile
      const along = smooth(0, 0.75, k), hop = smooth(0.72, 1, k);
      r.p.position.set(-0.21, 0.32 + Math.sin(Math.PI * hop) * 0.45 - hop * 0.15, 0.3 + along * 0.85 + hop * 0.55);
      r.p.rotation.set(hop * 2.5, r.i + hop * 3, 0);
      r.p.scale.setScalar(smooth(0, 0.08, k) * (1 - smooth(0.92, 1, k)));
    }
    chimney.copy(fac.stackTop);
    for (const p of steam) {
      const k = (t * (0.35 + shake * 0.5) + p.ph) % 1;
      p.s.position.set(chimney.x + Math.sin(p.seed + k * 2.5) * 0.25 * k, chimney.y + k * (1.8 + shake * 2), chimney.z + Math.cos(p.seed) * 0.2 * k);
      p.s.scale.setScalar(0.25 + k * (1.2 + shake * 1.5));
      p.s.material.opacity = Math.sin(Math.PI * k) * (0.38 + shake * 0.35);
    }
  });
  return {
    group: g, pos: c, items: [item], focus: c.clone().add(V(0, 1.6, 0)),
    show(t) { state.showT = t; },
    hopperWorld: () => body.localToWorld(V(-0.35, 2.85, -0.4)),
    conveyorWorld: () => body.localToWorld(V(-0.21, 0.5, 1.0)),
  };
}

// the shows for both stations, in the form shows.js uses
export function festivalShows(train, machine, U) {
  const R = {};
  if (train) R.train = { u: U.train, lead: 0.05, focus: train.focus, radius: 3.2, items: train.items, dur: 12,
    play(m, t) {
      // the train runs its own arrive → stop → depart sequence (with its own sounds and sparks)
      train.show(t, m);
      m.flash(train.focus.clone().add(V(0, 2, 0)), { peak: 5, dur: 3, delay: 0.2 });
    } };
  if (machine) R.machine = { u: U.machine, lead: 0.04, focus: machine.focus, radius: 2.4, items: machine.items, dur: 6.5,
    play(m, t) {
      machine.show(t);
      m.fountain(machine.hopperWorld(), { n: 260, speed: 3.2, spread: 0.5, cols: [GOLD, WHITE, RED, GREEN], dur: 4.5, delay: 0.5, life: 1.5, size: 0.05 });
      m.burst(machine.conveyorWorld(), { n: 90, speed: 1.4, cols: [GOLD, WARM], delay: 0.8, life: 1.2, size: 0.04, gravity: 0.6 });
      m.burst(machine.focus.clone().add(V(0, 2.4, 0)), { n: 220, speed: 2.8, cols: [GOLD, WHITE, RED, GREEN], delay: 5.2, ring: true, life: 2.0, size: 0.06, gravity: 0.2 });
      m.flash(machine.focus.clone().add(V(0, 0.5, 1.5)), { peak: 7, dur: 5, delay: 0.3, color: 0xffb070 });
    } };
  return R;
}

// ---------------------------------------------------------------- Santa's toy factory
// A timber shed open to the lane around the present machine: plank walls with lit windows, a snowy
// gabled roof with a copper stack for the machine's steam, brass gears turning on the back wall, a
// toy line feeding the machine (wooden toys riding a belt), two elves at work (one hammering at the
// bench, one wrapping by the pile), a string of bulbs along the eave and a carved sign.
// update(t, dt, show 0..1, lit 0..1) runs it; in the show everything speeds up and the bulbs chase.
function gearGeometry(r, teeth, depth = 0.08) {
  const sh = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = i % 4, rr = k === 1 || k === 2 ? r : r * 0.86; if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true); sh.holes.push(hole);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.17, 0, Math.PI * 2, true); sh.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2); return g;
}
function buildToyFactory(ctx, g) {
  const { M, lights } = ctx;
  const W = 7.8, Z0 = -2.5, Z1 = 3.3, EAVE = 3.1, RIDGE = 4.7, ZR = 0.4;
  const f = new THREE.Group(); g.add(f);
  // floor of planks, walls of boards, posts and beams
  add(f, RB(W, 0.14, Z1 - Z0, 0.03), M.plank, 0, 0.0, (Z0 + Z1) / 2);
  const wallM = M.plank;
  add(f, RB(W, EAVE, 0.16, 0.02), wallM, 0, EAVE / 2, Z0);
  for (const sx of [-1, 1]) {
    add(f, RB(0.16, EAVE, Z1 - Z0 - 1.2, 0.02), wallM, sx * W / 2, EAVE / 2, (Z0 + Z1) / 2 - 0.6);
    // gable above the side wall
    const tri = new THREE.Shape(); tri.moveTo(Z0, 0); tri.lineTo(Z1, 0); tri.lineTo(ZR, RIDGE - EAVE); tri.closePath();
    const gg = new THREE.ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: false }); const gm = mesh(gg, wallM); gm.rotation.y = -Math.PI / 2; gm.position.set(sx * W / 2 + 0.08, EAVE, 0); f.add(gm);
    // two warm windows each side
    for (const z of [-1.3, 0.9]) {
      const win = mesh(new THREE.PlaneGeometry(0.8, 1.0), new THREE.MeshBasicMaterial({ map: roomGlow({ seed: 300 + z * 10 + sx }), color: new THREE.Color(1.7, 1.35, 0.95) }), false, false);
      win.position.set(sx * (W / 2 + 0.09), 1.75, z); win.rotation.y = sx * Math.PI / 2; f.add(win);
      add(f, RB(0.1, 1.18, 0.98, 0.02), M.paintCream, sx * (W / 2 + 0.06), 1.75, z);
      const sn = snowCap(1.0, 0.24, 0.07, 9 + z, M); sn.position.set(sx * (W / 2 + 0.12), 2.3, z); sn.rotation.y = Math.PI / 2; f.add(sn);
    }
    add(f, RB(0.24, EAVE + 0.1, 0.24, 0.03), M.timber, sx * (W / 2 - 0.05), (EAVE + 0.1) / 2, Z1 - 0.1);
  }
  add(f, RB(W + 0.2, 0.3, 0.28, 0.03), M.timber, 0, EAVE - 0.05, Z1 - 0.1);
  // roof: two slopes of boards under thick snow, overhanging the walls
  for (const [za, zb] of [[Z0 - 0.4, ZR], [ZR, Z1 + 0.5]]) {
    const ya = za < ZR ? EAVE - 0.25 : RIDGE, yb = za < ZR ? RIDGE : EAVE - 0.25;
    const len = Math.hypot(zb - za, yb - ya), mid = V(0, (ya + yb) / 2 + 0.1, (za + zb) / 2), ang = Math.atan2(yb - ya, zb - za);
    const rp = new THREE.Group(); rp.position.copy(mid); rp.rotation.x = -ang; f.add(rp);
    rp.add(mesh(RB(W + 0.9, 0.14, len, 0.02), M.timber));
    const sn = snowCap(W + 1.0, len + 0.05, 0.28, za < ZR ? 21 : 22, M); sn.position.y = 0.08; rp.add(sn);
  }
  // copper stack on the roof for the machine's steam
  add(f, new THREE.CylinderGeometry(0.16, 0.2, 1.1, 16), M.brassDark, 0.16, RIDGE - 0.1, -0.7);
  add(f, new THREE.CylinderGeometry(0.24, 0.2, 0.14, 16), M.brass, 0.16, RIDGE + 0.48, -0.7);
  const stackTop = V(0.16, RIDGE + 0.6, -0.7);
  // carved sign on the front beam
  const sgt = signTex(["SANTA'S TOY FACTORY"], { w: 1600, h: 260, bg: '#3a2414', fg: '#efc867', font: 'bold 130px Georgia' });
  const signM = new THREE.MeshPhysicalMaterial({ map: sgt.map, bumpMap: sgt.bumpMap, bumpScale: 3, roughness: 0.5, clearcoat: 0.4 });
  const board = mesh(RB(3.6, 0.58, 0.08, 0.03), [M.goldLeaf, M.goldLeaf, M.goldLeaf, M.goldLeaf, signM, M.timber]); board.position.set(0, EAVE + 0.55, Z1 + 0.06); f.add(board);
  // brass gears meshing on the back wall
  // polished brass reflects only a dark room, so the gears get a warm sheen of their own
  const gearM = [M.brass, M.gold].map((m) => { const c = m.clone(); c.emissive = new THREE.Color(0xb07a30); c.emissiveIntensity = 0.22; c.roughness = 0.38; return c; });
  const gears = [[0.72, 18, -2.2, 2.0], [0.42, 10, -1.07, 2.32], [0.55, 14, 1.9, 2.1], [0.32, 8, 2.82, 2.55]].map(([r, n, x, y], i) => {
    const m = mesh(gearGeometry(r, n), gearM[i % 2]); m.position.set(x, y, Z0 + 0.14); f.add(m);
    add(f, new THREE.CylinderGeometry(0.06, 0.06, 0.2, 12), M.iron, x, y, Z0 + 0.14, Math.PI / 2, 0, 0);
    return { m, w: (i % 2 ? -1 : 1) / r };
  });
  // the toy line: a belt along the left wall running to the machine, wooden toys riding it
  const beltTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#1c1a18'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#2c2925'; for (let i = 0; i < 16; i++) x.fillRect(0, i * 16, 64, 5); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 4); return t; })();
  const beltM = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8 });
  const BX = -2.75, BZA = 2.6, BZB = -0.6, BY = 0.82;
  add(f, RB(0.62, 0.12, BZA - BZB, 0.03), M.timber, BX, BY - 0.08, (BZA + BZB) / 2);
  const belt = mesh(new THREE.PlaneGeometry(0.5, BZA - BZB).rotateX(-Math.PI / 2), beltM, false, true); belt.position.set(BX, BY - 0.015, (BZA + BZB) / 2); f.add(belt);
  for (const z of [BZA - 0.2, (BZA + BZB) / 2, BZB + 0.2]) for (const dx of [-0.26, 0.26]) add(f, RB(0.07, BY - 0.1, 0.07, 0.01), M.timber, BX + dx, (BY - 0.1) / 2, z);
  for (let k = 0; k < 9; k++) add(f, new THREE.CylinderGeometry(0.035, 0.035, 0.56, 10), M.silver, BX, BY - 0.06, BZB + 0.15 + k * (BZA - BZB - 0.3) / 8, 0, 0, Math.PI / 2);
  // little wooden toys: drums, blocks, toy trains
  const toyMats = [M.paintRed, M.paintGreen, M.paintBlue, M.paintCream];
  const makeToy = (i) => {
    const t = new THREE.Group(), k = i % 3, m = toyMats[i % 4];
    if (k === 0) { add(t, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 18), m, 0, 0.07, 0); add(t, new THREE.TorusGeometry(0.11, 0.012, 6, 18), M.gold, 0, 0.14, 0, Math.PI / 2, 0, 0); add(t, new THREE.TorusGeometry(0.11, 0.012, 6, 18), M.gold, 0, 0.0, 0, Math.PI / 2, 0, 0); }
    else if (k === 1) { add(t, RB(0.17, 0.17, 0.17, 0.02), m, 0, 0.085, 0); add(t, RB(0.12, 0.12, 0.12, 0.02), toyMats[(i + 1) % 4], 0.0, 0.23, 0, 0, 0.6, 0); }
    else { add(t, RB(0.12, 0.12, 0.26, 0.02), m, 0, 0.1, 0); add(t, new THREE.CylinderGeometry(0.03, 0.035, 0.08, 10), M.paintBlack, 0, 0.2, 0.08); for (const sx of [-1, 1]) for (const z of [-0.08, 0.08]) add(t, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), M.paintBlack, sx * 0.065, 0.04, z, 0, 0, Math.PI / 2); }
    t.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
    return t;
  };
  const toys = Array.from({ length: 6 }, (_, i) => { const t = makeToy(i); f.add(t); return { t, k: i / 6 }; });
  // two elves at work
  const hammerer = buildElf(M, { tunic: 'green' }); hammerer.root.position.set(BX + 0.7, 0.07, 2.1); hammerer.root.rotation.y = -Math.PI / 2; f.add(hammerer.root);
  hammerer.state.hammer = 1;
  const bench = new THREE.Group(); bench.position.set(BX + 0.05, 0, 2.1); f.add(bench);
  add(bench, RB(0.7, 0.08, 0.9, 0.02), M.walnut || M.timber, 0, 0.62, 0); for (const [x, z] of [[-0.3, -0.38], [0.3, -0.38], [-0.3, 0.38], [0.3, 0.38]]) add(bench, RB(0.06, 0.6, 0.06, 0.01), M.timber, x, 0.3, z);
  const benchToy = makeToy(1); benchToy.position.set(0.1, 0.66, 0); bench.add(benchToy);
  const wrapper = buildElf(M, { tunic: 'red' }); wrapper.root.position.set(1.55, 0.07, 1.15); wrapper.root.rotation.y = -1.9; f.add(wrapper.root);
  wrapper.state.wrap = 1;
  const wtable = new THREE.Group(); wtable.position.set(0.95, 0, 1.0); f.add(wtable);
  add(wtable, RB(0.8, 0.07, 0.6, 0.02), M.timber, 0, 0.58, 0); for (const [x, z] of [[-0.34, -0.25], [0.34, -0.25], [-0.34, 0.25], [0.34, 0.25]]) add(wtable, RB(0.05, 0.56, 0.05, 0.01), M.timber, x, 0.28, z);
  const spool = new THREE.Group(); spool.position.set(-0.2, 0.68, 0); wtable.add(spool); add(spool, new THREE.CylinderGeometry(0.07, 0.07, 0.12, 16), M.velvetRed, 0, 0, 0, Math.PI / 2, 0, 0);
  // bulbs along the eave
  const NB = 28, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NB);
  const ob = new THREE.Object3D(), bcol = [new THREE.Color(1, 0.75, 0.35), new THREE.Color(1, 0.2, 0.15), new THREE.Color(0.25, 1, 0.4), new THREE.Color(0.3, 0.55, 1)], tc = new THREE.Color();
  for (let i = 0; i < NB; i++) { const x = -W / 2 - 0.3 + i / (NB - 1) * (W + 0.6); ob.position.set(x, EAVE - 0.28 - Math.sin((i % 7) / 7 * Math.PI) * 0.12, Z1 + 0.32); ob.updateMatrix(); bulbs.setMatrixAt(i, ob.matrix); bulbs.setColorAt(i, bcol[i % 4]); }
  f.add(bulbs);
  // warm light inside (joins the pool, so it costs nothing when far)
  const light = new THREE.PointLight(0xffb060, 3.2, 10, 2); light.position.set(0, 2.5, 1.2); f.add(light); lights.push(light);
  f.traverse((o) => { if (o.isMesh && !o.userData.keep) o.receiveShadow = true; });
  let beltOff = 0;
  return {
    light, stackTop,
    update(t, dt, show, lit) {
      const pace = 1 + show * 2.2;
      hammerer.state.pace = wrapper.state.pace = pace;
      hammerer.update(t, dt); wrapper.update(t, dt);
      for (const gr of gears) gr.m.rotation.z += dt * gr.w * 0.35 * pace;
      beltOff += dt * 0.25 * pace; beltTex.offset.y = -beltOff;
      for (const ty of toys) {
        ty.k = (ty.k + dt * 0.07 * pace) % 1;
        ty.t.position.set(BX, BY, BZA - 0.15 - ty.k * (BZA - BZB - 0.2)); ty.t.rotation.y = ty.k * 0.3;
        ty.t.scale.setScalar(smooth(0, 0.05, ty.k) * (1 - smooth(0.93, 1, ty.k)));
      }
      spool.rotation.x += dt * 2 * pace;
      // the bulbs glow softly; in the show they chase
      for (let i = 0; i < NB; i++) { const ch = show > 0.05 ? 0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(t * 9 - i * 0.6)), 4) : 0.75 + 0.25 * Math.sin(t * 0.8 + i); tc.copy(bcol[i % 4]).multiplyScalar(ch * (1.6 + show * 1.4)); bulbs.setColorAt(i, tc); }
      bulbs.instanceColor.needsUpdate = true;
      light.intensity = 3.2 + lit * 1.2 + show * 3.5;
    },
  };
}

function makeWreathLite(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 28), M.holly));
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(g, new THREE.SphereGeometry(0.025, 8, 6), M.berry, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.05); }
  const b = makeBow(M.velvetRed, 0.16); b.position.set(0, -0.2, 0.05); g.add(b);
  return g;
}
