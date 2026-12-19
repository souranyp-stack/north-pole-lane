// Characters built from lathes and tapered tubes: reindeer (fur, velvet antlers, bell collar)
// and life-size nutcracker guards. Each reacts to the lantern.
import * as THREE from 'three';
import { MODELS, boneRig } from './characters.js';
import { RB, lathe, mesh, add, taperTube, lumpy, V } from './kit.js';
import { rng, merge, clamp } from './util.js';
import { snowCap } from './props.js';
import { hollySprig, makeBow } from './lantern.js';

const along = (g) => { g.rotateX(Math.PI / 2); return g; }; // lathe Y axis -> +Z

function antler(M, s, seed) {
  const r = rng(seed);
  const main = [V(0, 0, 0), V(s * 0.1, 0.22, -0.1), V(s * 0.24, 0.46, -0.08), V(s * 0.3, 0.7, 0.06), V(s * 0.24, 0.88, 0.22)];
  const geos = [taperTube(main, (t) => 0.03 * (1 - t * 0.72), 20, 9)];
  const c = new THREE.CatmullRomCurve3(main);
  const tines = [[0.12, V(s * 0.02, 0.12, 0.22)], [0.42, V(s * 0.08, 0.2, 0.1)], [0.62, V(s * 0.02, 0.18, -0.06)], [0.8, V(s * 0.1, 0.16, 0.0)], [0.9, V(-s * 0.02, 0.12, 0.1)]];
  for (const [t, d] of tines) {
    const p = c.getPointAt(t); const q = p.clone().add(d.clone().multiplyScalar(0.9 + r() * 0.3));
    const m = p.clone().lerp(q, 0.5).add(V(0, 0.02, 0));
    geos.push(taperTube([p, m, q], (k) => 0.018 * (1 - t * 0.5) * (1 - k * 0.75), 8, 7));
    geos.push(new THREE.SphereGeometry(0.004, 6, 4).translate(q.x, q.y, q.z));
  }
  return mesh(merge(geos), M.antler);
}

export function buildReindeer(ctx, pos, yaw, { seed = 1, graze = true } = {}) {
  if (MODELS.reindeer) return buildReindeerModel(ctx, pos, yaw, { seed, graze });
  const { M, scene, reactor } = ctx;
  const r = rng(seed);
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = yaw; scene.add(g);
  const fur = M.fur, pale = M.furPale;
  const dark = M.fur.clone(); dark.color = new THREE.Color(0.55, 0.5, 0.48);
  // torso: deep chest, lifted belly, sloping rump; taller than wide
  const torso = mesh(along(lathe([[0, -0.74], [0.15, -0.71], [0.25, -0.6], [0.29, -0.42], [0.3, -0.15], [0.31, 0.12], [0.33, 0.34], [0.32, 0.52], [0.24, 0.66], [0.12, 0.73], [0, 0.75]], 56)), fur);
  torso.scale.set(0.76, 1.12, 0.9); torso.position.set(0, 1.02, 0); g.add(torso);
  // withers hump and shoulder masses so it is not a tube
  const hump = mesh(lumpy(new THREE.SphereGeometry(0.22, 28, 18), 0.012, 14, seed), fur); hump.scale.set(0.8, 0.8, 1.5); hump.position.set(0, 1.27, 0.34); g.add(hump);
  for (const sx of [-1, 1]) {
    const sh = mesh(new THREE.SphereGeometry(0.16, 24, 16), fur); sh.scale.set(0.55, 1.15, 1.0); sh.position.set(sx * 0.15, 0.98, 0.44); g.add(sh);
    const th = mesh(new THREE.SphereGeometry(0.18, 24, 16), fur); th.scale.set(0.55, 1.2, 1.0); th.position.set(sx * 0.15, 0.98, -0.5); g.add(th);
  }
  // pale belly, rump patch and short tail
  const belly = mesh(lumpy(new THREE.SphereGeometry(0.26, 32, 16), 0.01, 18, seed + 1), pale); belly.scale.set(0.62, 0.4, 1.7); belly.position.set(0, 0.8, 0.0); g.add(belly);
  const rump = mesh(lumpy(new THREE.SphereGeometry(0.22, 32, 20), 0.015, 12, seed), pale); rump.scale.set(0.62, 0.85, 0.4); rump.position.set(0, 1.08, -0.63); g.add(rump);
  const tail = mesh(lathe([[0.05, 0], [0.06, 0.06], [0.04, 0.12], [0, 0.15]], 16), pale); tail.position.set(0, 1.2, -0.76); tail.rotation.x = -2.3; g.add(tail);
  // legs: thick upper muscle, slim cannon bones, fetlock tufts, wide split hooves
  const legs = [];
  const leg = (x, z, front) => {
    const pts = front
      ? [V(x, 1.0, z), V(x, 0.72, z - 0.03), V(x * 0.95, 0.44, z + 0.02), V(x * 0.93, 0.14, z + 0.03), V(x * 0.93, 0.05, z + 0.07)]
      : [V(x, 1.04, z), V(x * 1.02, 0.74, z + 0.12), V(x * 0.97, 0.48, z - 0.16), V(x * 0.93, 0.15, z - 0.08), V(x * 0.93, 0.05, z - 0.04)];
    const rf = front ? (t) => (t < 0.32 ? 0.105 - t * 0.12 : t < 0.5 ? 0.066 - (t - 0.32) * 0.12 : 0.042 - (t - 0.5) * 0.012)
      : (t) => (t < 0.3 ? 0.125 - t * 0.12 : t < 0.5 ? 0.085 - (t - 0.3) * 0.2 : 0.044 - (t - 0.5) * 0.012);
    g.add(mesh(taperTube(pts, rf, 30, 14), dark));
    for (const hx of [-0.022, 0.022]) { const hoof = mesh(lathe([[0.034, 0], [0.036, 0.02], [0.03, 0.06], [0.02, 0.075], [0, 0.078]], 14), M.hoof); hoof.position.copy(pts[4]).add(V(hx, -0.05, 0.015)); hoof.scale.set(0.8, 1, 1.35); g.add(hoof); }
    const tuft = mesh(lumpy(new THREE.SphereGeometry(0.052, 14, 10), 0.014, 30, x * 10 + z), pale); tuft.position.copy(pts[3]).add(V(0, 0.0, 0)); tuft.scale.set(0.95, 1.35, 1.05); g.add(tuft);
    legs.push(pts);
  };
  leg(0.15, 0.45, true); leg(-0.15, 0.45, true); leg(0.15, -0.5, false); leg(-0.15, -0.5, false);
  // neck + head on a pivot at the withers
  const nk = new THREE.Group(); nk.position.set(0, 1.2, 0.52); g.add(nk);
  const neckPts = [V(0, -0.1, -0.1), V(0, 0.14, 0.1), V(0, 0.36, 0.26), V(0, 0.5, 0.36)];
  const neckM = mesh(taperTube(neckPts, (t) => 0.23 - t * 0.1, 20, 18), fur); neckM.scale.x = 0.85; nk.add(neckM);
  // shaggy pale mane under the throat
  const mane = mesh(lumpy(taperTube([V(0, -0.2, 0.04), V(0, 0.0, 0.18), V(0, 0.2, 0.3), V(0, 0.36, 0.36)], (t) => 0.19 - t * 0.09, 20, 16), 0.035, 20, seed + 3), pale); mane.position.set(0, -0.03, 0.035); mane.scale.x = 0.8; nk.add(mane);
  // collar with bells
  const collar = mesh(new THREE.TorusGeometry(0.19, 0.025, 10, 40), M.leather); collar.position.set(0, 0.05, 0.08); collar.rotation.x = Math.PI / 2 - 0.65; collar.scale.set(0.85, 1.1, 1); nk.add(collar);
  const bells = [];
  for (let i = 0; i < 5; i++) {
    const a = -1.1 + i * 0.55; const bg = new THREE.Group();
    bg.position.set(Math.sin(a) * 0.17, 0.05 - Math.cos(a) * 0.02 - 0.03, 0.08 + Math.cos(a) * 0.17 * 0.9); nk.add(bg);
    const b = mesh(new THREE.SphereGeometry(0.032, 20, 14), M.gold); b.position.y = -0.035; bg.add(b);
    const slit = mesh(new THREE.BoxGeometry(0.066, 0.004, 0.012), M.paintBlack); slit.position.y = -0.045; bg.add(slit);
    bells.push(bg);
  }
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.36); nk.add(head);
  const skull = mesh(along(lathe([[0, -0.08], [0.09, -0.07], [0.125, 0.0], [0.125, 0.09], [0.105, 0.19], [0.082, 0.29], [0.072, 0.36], [0.058, 0.41], [0, 0.43]], 40)), fur);
  skull.scale.set(0.82, 1, 1); skull.rotation.x = 0.5; head.add(skull);
  const muzzleDir = new THREE.Vector3(0, -Math.sin(0.5), Math.cos(0.5));
  const nose = mesh(new THREE.SphereGeometry(0.05, 20, 14), M.nose); nose.scale.set(1.1, 0.8, 0.8); nose.position.copy(muzzleDir).multiplyScalar(0.41); head.add(nose);
  const chin = mesh(new THREE.SphereGeometry(0.05, 16, 12), pale); chin.position.copy(muzzleDir).multiplyScalar(0.28).add(V(0, -0.045, 0)); head.add(chin);
  for (const sx of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.024, 20, 14), M.eye); eye.position.set(sx * 0.092, 0.05, 0.07); head.add(eye);
    const lid = mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 20), fur); lid.position.copy(eye.position); lid.rotation.y = sx * 1.2; head.add(lid);
    const ear = new THREE.Group(); ear.position.set(sx * 0.09, 0.08, -0.05); ear.rotation.set(-0.3, sx * 0.4, sx * -1.0); head.add(ear);
    const eg = lathe([[0, 0], [0.035, 0.02], [0.04, 0.07], [0.025, 0.12], [0, 0.14]], 14); const em = mesh(eg, fur); em.scale.set(1, 1, 0.45); ear.add(em);
    const inner = mesh(eg, pale); inner.scale.set(0.7, 0.85, 0.2); inner.position.z = 0.012; ear.add(inner);
    const ant = antler(M, sx, seed * 3 + sx); ant.position.set(sx * 0.05, 0.1, -0.02); ant.rotation.set(-0.15, 0, sx * -0.15); head.add(ant);
  }
  // breath puffs
  const puffs = [];
  const pm = new THREE.SpriteMaterial({ map: puffTex(), color: 0x9aa6bc, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(pm.clone()); head.add(s); puffs.push(s); }
  const target = new THREE.Vector3();
  const basePitch = graze ? 1.05 : 0.1;
  nk.rotation.x = basePitch;
  reactor.add(g.localToWorld(V(0, 1.4, 0.8)), { radius: 1.2, rise: 1.6, fall: 0.35, update: (lv, t) => {
    ctx.camera.getWorldPosition(target);
    const loc = g.worldToLocal(target.clone());
    const yaw2 = clamp(Math.atan2(loc.x, loc.z - 0.8), -0.9, 0.9);
    const idle = graze ? Math.sin(t * 0.9 + seed) * 0.05 : Math.sin(t * 0.5 + seed) * 0.04;
    nk.rotation.x = basePitch * (1 - lv) + (-0.15) * lv + idle * (1 - lv);
    nk.rotation.y = yaw2 * lv * 0.8 + Math.sin(t * 0.3 + seed) * 0.1 * (1 - lv);
    head.rotation.z = Math.sin(t * 1.1) * 0.05 * lv;
    bells.forEach((b, i) => { b.rotation.x = Math.sin(t * 9 + i) * 0.25 * lv; b.rotation.z = Math.cos(t * 7 + i * 2) * 0.2 * lv; });
    puffs.forEach((p, i) => { const k = (t * 0.45 + i / 4 + seed * 0.1) % 1; p.position.copy(muzzleDir).multiplyScalar(0.42 + k * 0.35).add(V(0, -0.05 + k * 0.12, 0)); p.scale.setScalar(0.08 + k * 0.32); p.material.opacity = (1 - k) * k * 1.4 * (0.35 + lv * 0.65); });
  } });
  void r;
  return g;
}

function puffTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32); grd.addColorStop(0, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- nutcracker guard (about 2.5 m)
export function buildNutcracker(ctx, pos, yaw, seed = 1) {
  const { M, scene, reactor } = ctx;
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = yaw; scene.add(g);
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf0cfae, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2, normalMap: M.tex.lacquer.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  const cheek = new THREE.MeshPhysicalMaterial({ color: 0xd9706a, roughness: 0.4, clearcoat: 0.7 });
  // plinth
  add(g, RB(0.85, 0.24, 0.75, 0.03), M.paintGreen, 0, 0.12, 0);
  add(g, RB(0.89, 0.04, 0.79, 0.01), M.gold, 0, 0.25, 0);
  const sc = snowCap(0.85, 0.75, 0.06, seed, M); sc.position.set(0, 0.26, 0); sc.scale.y = 0.04; g.add(sc);
  // legs: short and sturdy, black boots, white breeches
  for (const sx of [-1, 1]) {
    const boot = mesh(lathe([[0, 0], [0.15, 0], [0.16, 0.04], [0.145, 0.08], [0.14, 0.42], [0.155, 0.46], [0, 0.46]], 32), M.paintBlack); boot.position.set(sx * 0.15, 0.27, 0.02); g.add(boot);
    const toe = mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.paintBlack); toe.scale.set(1, 0.55, 1.45); toe.position.set(sx * 0.15, 0.27, 0.1); g.add(toe);
    add(g, new THREE.CylinderGeometry(0.155, 0.145, 0.34, 32), M.paintWhite, sx * 0.15, 0.88, 0);
  }
  // jacket: flared coat with tails, gold trim at the hem
  const jacket = mesh(lathe([[0.43, 0], [0.41, 0.08], [0.37, 0.2], [0.36, 0.36], [0.37, 0.52], [0.35, 0.64], [0.26, 0.72], [0.12, 0.75], [0, 0.75]], 56), M.paintRed); jacket.position.y = 1.0; jacket.scale.z = 0.82; g.add(jacket);
  const hem = mesh(new THREE.TorusGeometry(0.425, 0.018, 8, 56), M.gold); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.82; hem.position.y = 1.01; g.add(hem);
  const belt = mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 56), M.paintWhite); belt.position.y = 1.24; belt.scale.z = 0.83; g.add(belt);
  add(g, RB(0.13, 0.1, 0.03, 0.01), M.gold, 0, 1.24, 0.31);
  // white cross belt
  const cb = mesh(new THREE.BoxGeometry(0.07, 0.75, 0.02), M.paintWhite); cb.position.set(0, 1.45, 0.3); cb.rotation.z = 0.62; g.add(cb);
  for (let i = 0; i < 4; i++) { const y = 1.36 + i * 0.085; add(g, RB(0.3 - i * 0.02, 0.022, 0.02, 0.008), M.gold, 0, y, 0.302 - i * 0.002); for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.021, 12, 8), M.gold, sx * (0.16 - i * 0.01), y, 0.305); }
  const collarG = mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 32), M.gold); collarG.position.y = 1.76; g.add(collarG);
  // epaulettes with fringe
  for (const sx of [-1, 1]) {
    const ep = mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.035, 32), M.gold); ep.position.set(sx * 0.33, 1.68, 0); ep.rotation.z = sx * -0.35; g.add(ep);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.009, 0.009, 0.09, 5), M.gold, sx * 0.33 + Math.cos(a) * 0.12, 1.62, Math.sin(a) * 0.12); }
  }
  // arms (right arm salutes)
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.42, 1.64, 0); g.add(sh);
    const up = mesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 20), M.paintRed); up.position.y = -0.18; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.36; sh.add(el);
    const lo = mesh(new THREE.CapsuleGeometry(0.078, 0.24, 6, 20), M.paintRed); lo.position.y = -0.15; el.add(lo);
    add(el, new THREE.CylinderGeometry(0.088, 0.088, 0.06, 24), M.gold, 0, -0.29, 0);
    const glove = mesh(lumpy(new THREE.SphereGeometry(0.08, 20, 16), 0.008, 30, sx), M.paintWhite); glove.scale.set(0.9, 1.1, 0.8); glove.position.y = -0.37; el.add(glove);
    arms.push({ sh, el });
  }
  // candy-cane staff in the left hand
  const staff = new THREE.Group(); staff.position.set(0, -0.38, 0.05); arms[0].el.add(staff);
  const cpts = [V(0, -1.15, 0)]; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; cpts.push(V(-0.12 + Math.cos(a) * 0.12, 0.45 + Math.sin(a) * 0.12, 0)); }
  cpts.splice(1, 0, V(0, 0.4, 0));
  const cg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cpts.slice(0, 1).concat(cpts.slice(1))), 80, 0.035, 16, false);
  staff.add(mesh(cg, M.candy));
  arms[0].sh.rotation.set(-0.25, 0, -0.12); arms[0].el.rotation.x = -0.9;
  // head
  const head = new THREE.Group(); head.position.y = 1.8; g.add(head);
  head.add(mesh(lathe([[0, 0], [0.17, 0.01], [0.2, 0.08], [0.205, 0.22], [0.195, 0.31], [0.18, 0.36], [0, 0.36]], 56), skin));
  // white hair down the back and sides
  const hair = mesh(lumpy(new THREE.SphereGeometry(0.22, 32, 20, Math.PI * 0.15, Math.PI * 1.7, 0.3, 1.6), 0.02, 25, seed + 2), M.furPale); hair.position.set(0, 0.2, -0.02); hair.rotation.y = Math.PI; hair.scale.set(1.05, 1.0, 1.0); head.add(hair);
  for (const sx of [-1, 1]) {
    const ck = mesh(new THREE.SphereGeometry(0.05, 16, 12), cheek); ck.scale.set(1, 0.8, 0.4); ck.position.set(sx * 0.12, 0.17, 0.16); head.add(ck);
    const ew = mesh(new THREE.SphereGeometry(0.034, 18, 12), M.paintWhite); ew.scale.set(1, 0.8, 0.5); ew.position.set(sx * 0.075, 0.25, 0.18); head.add(ew);
    const ey = mesh(new THREE.SphereGeometry(0.019, 16, 12), M.eye); ey.position.set(sx * 0.075, 0.252, 0.196); head.add(ey);
    const br = mesh(new THREE.CapsuleGeometry(0.016, 0.07, 4, 10), M.furPale); br.rotation.z = Math.PI / 2 + sx * 0.25; br.position.set(sx * 0.08, 0.3, 0.18); head.add(br);
    const mu = mesh(taperTube([V(0, 0, 0), V(sx * 0.07, -0.01, 0.0), V(sx * 0.14, 0.03, -0.03)], (t) => 0.032 * (1 - t * 0.6), 10, 10), M.furPale); mu.position.set(0, 0.135, 0.2); head.add(mu);
  }
  const noseN = mesh(new THREE.SphereGeometry(0.04, 18, 14), skin); noseN.scale.set(0.9, 1.1, 1.1); noseN.position.set(0, 0.19, 0.205); head.add(noseN);
  // jaw with teeth: drops when he chomps
  const jaw = new THREE.Group(); jaw.position.set(0, 0.09, 0.12); head.add(jaw);
  add(jaw, RB(0.16, 0.06, 0.1, 0.02), skin, 0, -0.02, 0.02);
  for (let i = 0; i < 6; i++) add(jaw, RB(0.02, 0.025, 0.012, 0.004), M.paintWhite, (i - 2.5) * 0.024, 0.015, 0.075);
  const mouth = mesh(RB(0.15, 0.04, 0.04, 0.01), new THREE.MeshStandardMaterial({ color: 0x3a0808, roughness: 0.8 })); mouth.position.set(0, 0.095, 0.15); head.add(mouth);
  const beard = mesh(lumpy(new THREE.SphereGeometry(0.17, 32, 20, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), 0.025, 22, seed), M.furPale); beard.position.set(0, 0.0, 0.02); beard.scale.set(1.05, 1.7, 0.85); jaw.add(beard);
  // busby hat with plume and badge
  const hat = new THREE.Group(); hat.position.y = 0.33; head.add(hat);
  hat.add(mesh(lathe([[0, 0], [0.215, 0], [0.225, 0.05], [0.235, 0.46], [0.225, 0.5], [0, 0.5]], 56), M.feltBlack));
  add(hat, new THREE.CylinderGeometry(0.22, 0.22, 0.055, 56), M.gold, 0, 0.03, 0);
  const visor = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32, 1, false, -0.9, 1.8), M.paintBlack); visor.position.set(0, 0.0, 0.06); visor.rotation.x = 0.25; hat.add(visor);
  const badge = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 6), M.gold); badge.rotation.x = Math.PI / 2; badge.position.set(0, 0.24, 0.232); hat.add(badge);
  const plume = mesh(lumpy(new THREE.SphereGeometry(0.06, 16, 12), 0.01, 30, 2), M.velvetRed); plume.scale.set(0.8, 2.2, 0.8); plume.position.set(0.12, 0.55, 0.1); hat.add(plume);
  const hsnow = snowCap(0.4, 0.4, 0.06, seed + 4, M); hsnow.position.y = 0.5; hat.add(hsnow);
  reactor.add(g.localToWorld(V(0, 1.9, 0.2)), { radius: 1.0, rise: 2.4, fall: 0.6, update: (lv, t) => {
    const R = arms[1];
    R.sh.rotation.z = lv * 1.45; R.sh.rotation.x = -lv * 0.35; R.el.rotation.z = lv * 1.75; R.el.rotation.x = -lv * 0.3;
    jaw.position.y = 0.09 - lv * 0.035 * Math.max(0, Math.sin(t * 6));
    head.rotation.y = Math.sin(t * 0.6 + seed) * 0.03;
  } });
  return g;
}

// ---------------------------------------------------------------- the reindeer as the sculpted model
// Tripo 3.1 model rigged in Blender (tools/blender/reindeer_joints.json): spine, a two-bone neck,
// head, nose, tail, and three bones a leg. Same behaviour as above: one grazes, the other stands; both
// lift their heads and turn to you when the lantern finds them, breathe out puffs, flick their tails;
// the one that flies in the show tucks its forelegs and stretches its hind legs (userData.fly).
function buildReindeerModel(ctx, pos, yaw, { seed, graze }) {
  const { scene, reactor } = ctx;
  const rig = boneRig(MODELS.reindeer);
  const g = rig.root, B = rig.bones;
  // where the breath comes from, in the head bone's own frame
  B.Head.updateMatrixWorld(true);
  const nose = B.Head.worldToLocal(rig.restP.Nose.clone());
  const muzzle = nose.clone().normalize();
  g.position.copy(pos); g.rotation.y = yaw; scene.add(g);
  g.userData.noBake = true; g.userData.fly = 0;
  const puffs = [];
  const pm = new THREE.SpriteMaterial({ map: puffTex(), color: 0x9aa6bc, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(pm.clone()); B.Head.add(sp); puffs.push(sp); }
  const target = new THREE.Vector3();
  const basePitch = graze ? 0.95 : 0.05;
  let fly = 0, lastT = 0;
  reactor.add(g.localToWorld(V(0, 1.4, 0.8)), { radius: 1.2, rise: 1.6, fall: 0.35, update: (lv, t) => {
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    fly += ((g.userData.fly || 0) - fly) * (1 - Math.exp(-dt * 4));
    ctx.camera.getWorldPosition(target);
    const loc = g.worldToLocal(target.clone());
    const look = clamp(Math.atan2(loc.x, loc.z - 0.8), -0.9, 0.9);
    const idle = graze ? Math.sin(t * 0.9 + seed) * 0.05 : Math.sin(t * 0.5 + seed) * 0.04;
    const pitch = (basePitch * (1 - lv) - 0.12 * lv + idle * (1 - lv)) * (1 - fly) - 0.15 * fly;
    const turn = look * lv * 0.8 + Math.sin(t * 0.3 + seed) * 0.1 * (1 - lv);
    rig.set('Neck', pitch * 0.55, turn * 0.5, 0);
    rig.set('Neck1', pitch * 0.45, turn * 0.5, 0);
    rig.set('Head', Math.sin(t * 0.7 + seed) * 0.04, 0, Math.sin(t * 1.1) * 0.05 * lv);
    rig.set('Tail', 0.25 * fly + Math.max(0, Math.sin(t * 2.3 + seed * 3)) ** 8 * 0.6, Math.sin(t * 11) * 0.25 * Math.max(0, Math.sin(t * 2.3 + seed * 3)) ** 4, 0);
    // flight: forelegs fold up under the chest, hind legs stretch out behind, a slow running beat
    const beat = Math.sin(t * 7) * 0.18 * fly;
    for (const S of ['Left', 'Right']) {
      const sg = S === 'Left' ? 1 : -1;
      rig.set(S + 'FrontUpper', -0.9 * fly + beat * sg, 0, 0); rig.set(S + 'FrontLower', 1.6 * fly, 0, 0); rig.set(S + 'FrontHoof', 0.6 * fly, 0, 0);
      rig.set(S + 'BackUpper', 0.75 * fly - beat * sg, 0, 0); rig.set(S + 'BackLower', -0.3 * fly, 0, 0); rig.set(S + 'BackHoof', 0.5 * fly, 0, 0);
    }
    rig.set('Spine', Math.sin(t * 1.4 + seed) * 0.012, 0, 0);
    rig.apply();
    puffs.forEach((p, i) => { const k = (t * 0.45 + i / 4 + seed * 0.1) % 1; p.position.copy(nose).addScaledVector(muzzle, 0.02 + k * 0.32).add(V(0, -0.04 + k * 0.1, 0)); p.scale.setScalar(0.08 + k * 0.3); p.material.opacity = (1 - k) * k * 1.4 * (0.35 + lv * 0.65) * (1 - fly); });
  } });
  return g;
}

// A reindeer for Santa's flying team: the same model, galloping through the air (no grazing, no
// lantern reactions). Returns its root and a step(t, phase) that runs the gallop.
export function flyingReindeer() {
  if (!MODELS.reindeer) return null;
  const rig = boneRig(MODELS.reindeer);
  rig.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  rig.step = (t, ph) => {
    const s = Math.sin(ph), c = Math.cos(ph);
    // a rotary gallop: forelegs reach and fold, hind legs drive back, the back flexes with it
    for (const S of ['Left', 'Right']) {
      const o = S === 'Left' ? 0 : 0.5;
      const sf = Math.sin(ph + o), cf = Math.cos(ph + o), sb = Math.sin(ph + o + 2.2), cb = Math.cos(ph + o + 2.2);
      rig.set(S + 'FrontUpper', -0.55 - 0.55 * sf, 0, 0); rig.set(S + 'FrontLower', 0.9 + 0.7 * Math.max(0, cf), 0, 0); rig.set(S + 'FrontHoof', 0.5 + 0.3 * cf, 0, 0);
      rig.set(S + 'BackUpper', 0.45 + 0.5 * sb, 0, 0); rig.set(S + 'BackLower', -0.25 - 0.45 * Math.max(0, cb), 0, 0); rig.set(S + 'BackHoof', 0.45 + 0.2 * cb, 0, 0);
    }
    rig.set('Spine', 0.06 * s, 0, 0); rig.set('Neck', -0.35 + 0.08 * c, 0, 0); rig.set('Neck1', -0.15 + 0.05 * c, 0, 0); rig.set('Head', 0.1, 0, 0);
    rig.set('Tail', 0.5 + 0.1 * s, Math.sin(t * 5) * 0.1, 0);
    rig.apply();
  };
  return rig;
}
