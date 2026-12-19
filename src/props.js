// Props along the lane. Every builder takes the shared context:
//   ctx = { M, scene, reactor, anim: [], lights: [], pools: [] }
// pools are warm light pools painted into the ground shader (cheap lights for small candles).
import * as THREE from 'three';
import { MODELS } from './characters.js';
import { RB, lathe, mesh, add, tube, taperTube, lumpy, signTex, V } from './kit.js';
import { rng, merge, catenary, smooth, clamp } from './util.js';
import { lanternBody, candle, glowSprite, makeBow, hollySprig, hollyLeafGeometry } from './lantern.js';
import { heightAt, frameAt, besidePath } from './terrain.js';
import { giftPaper } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const ease = (x) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------- small shared pieces
export function snowCap(w, d, h = 0.12, seed = 1, M) {
  const g = lumpy(new THREE.SphereGeometry(0.5, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), 0.05, 7, seed);
  // flatten the dome into a pillow: steep sides, soft top, slight overhang
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = Math.pow(Math.max(0, y) / 0.5, 0.45); p.setY(i, k * 0.5); }
  g.computeVertexNormals();
  const m = mesh(g, M.snow); m.scale.set(w * 1.1, h * 1.6, d * 1.1); return m;
}

export function icicles(M, a, b, n, maxLen = 0.35, seed = 1) {
  const r = rng(seed); const geos = [];
  for (let i = 0; i < n; i++) {
    const t = (i + r() * 0.8) / n; const p = a.clone().lerp(b, t);
    const L = maxLen * (0.2 + Math.pow(r(), 1.6) * 0.8), R = 0.008 + L * 0.06;
    const g = lathe([[R * 0.9, 0], [R, -L * 0.08], [R * 0.7, -L * 0.4], [R * 0.35, -L * 0.75], [0.0005, -L]], 7);
    g.translate(p.x, p.y, p.z); geos.push(g);
  }
  const m = mesh(merge(geos), M.icicle, false, false); return m;
}

export function makeWreath(M, R = 0.35, seed = 1) {
  const r = rng(seed);
  const g = new THREE.Group();
  add(g, new THREE.TorusGeometry(R, R * 0.2, 12, 48), new THREE.MeshStandardMaterial({ color: 0x0d2414, roughness: 0.9 }));
  // needle sprays all round the ring
  const n = Math.round(1400 * R / 0.35);
  const ng = new THREE.CylinderGeometry(0.0015, 0.004, 1, 3); ng.translate(0, 0.5, 0);
  const im = new THREE.InstancedMesh(ng, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, b = r() * Math.PI * 2;
    const ctr = new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0);
    const nrm = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b) * 1.2).normalize();
    o.position.copy(ctr).addScaledVector(nrm, R * 0.12);
    const dir = nrm.clone().add(new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(0.8 + r() * 0.4)).normalize();
    o.quaternion.setFromUnitVectors(UP, dir);
    o.scale.set(1, R * (0.22 + r() * 0.14), 1);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setRGB(0.05 + r() * 0.04, 0.16 + r() * 0.1, 0.07 + r() * 0.04));
  }
  im.castShadow = true; g.add(im);
  // berries, pinecones, baubles, bow
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + r(); const s = hollySprig(M, R / 0.35 * 1.1, seed * 10 + i);
    s.position.set(Math.cos(a) * R, Math.sin(a) * R, R * 0.16); s.rotation.z = a - Math.PI / 2; g.add(s);
  }
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.85 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.4; const pc = new THREE.Group();
    for (let k = 0; k < 7; k++) add(pc, new THREE.ConeGeometry(0.022 * (1 - k * 0.1), 0.012, 9, 1, true), coneMat, 0, -k * 0.009, 0, Math.PI, 0, 0);
    pc.scale.setScalar(R / 0.35); pc.position.set(Math.cos(a) * R, Math.sin(a) * R, R * 0.18); pc.rotation.z = a; g.add(pc);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 1.1; add(g, new THREE.SphereGeometry(R * 0.07, 20, 14), i % 2 ? M.baubleGold : M.baubleRed, Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, R * 0.15); }
  const bow = makeBow(M.velvetRed, R * 0.75); bow.position.set(0, -R * 1.0, R * 0.22); g.add(bow);
  return g;
}

// ---------------------------------------------------------------- the gate
export function buildGate(ctx, u) {
  const { M, scene, reactor, anim } = ctx;
  const f = frameAt(u);
  const g = new THREE.Group(); g.position.copy(f.p); g.lookAt(f.p.clone().add(f.t)); g.rotateY(Math.PI); // local -z = travel
  scene.add(g);
  const W = 3.4; // opening
  // the festival gatehouse (a sculpted model): red towers with onion domes, a stone arch over the
  // iron gate, snow on every roof. Without it, stone pillars and a candy-cane arch.
  const house = MODELS.gatehouse ? fitGatehouse(ctx, g) : null;
  for (const sx of [-1, 1]) {
    if (house) {
      for (let i = 0; i < 4; i++) {
        const wx = sx * (8.3 + i * 1.6), h = 0.95 - i * 0.06 + Math.sin(i * 3) * 0.05;
        const wall = mesh(RB(1.62, h, 0.55, 0.03), M.stone); wall.position.set(wx, h / 2 - 0.15, -0.4); wall.rotation.y = Math.sin(i * 1.7) * 0.03; g.add(wall);
        const sc2 = snowCap(1.62, 0.55, 0.16, 20 + i, M); sc2.position.set(wx, h - 0.15, -0.4); g.add(sc2);
      }
      continue;
    }
    const pil = new THREE.Group(); pil.position.set(sx * (W / 2 + 0.45), 0, 0); g.add(pil);
    const body = mesh(RB(0.8, 2.6, 0.8, 0.03), M.stone); body.position.y = 1.2; pil.add(body);
    const plinth = mesh(RB(0.95, 0.35, 0.95, 0.04), M.stoneDark); plinth.position.y = 0.05; pil.add(plinth);
    const cap = mesh(RB(1.0, 0.16, 1.0, 0.04), M.stoneDark); cap.position.y = 2.58; pil.add(cap);
    const sc = snowCap(1.0, 1.0, 0.22, 3 + sx, M); sc.position.y = 2.66; pil.add(sc);
    pil.add(icicles(M, V(-0.5, 2.5, 0.5), V(0.5, 2.5, 0.5), 9, 0.3, 5 + sx));
    // lantern on the pillar (lit from the start)
    const lb = lanternBody(M, { h: 0.42, r: 0.13, seed: 11 + sx }); lb.position.y = 2.7; pil.add(lb);
    const cd = candle(M, { h: 0.1, r: 0.028 }); cd.position.y = lb.position.y + lb.userData.y0; pil.add(cd);
    const gl = glowSprite(0xffa050, 0.9, 1.1); gl.position.y = cd.position.y + 0.12; pil.add(gl);
    lb.userData.frostMat.emissiveIntensity = 0.5;
    anim.push((t) => { cd.userData.flame.material.uniforms.uTime.value = t + sx; gl.material.opacity = 0.85 + Math.sin(t * 11 + sx) * 0.08; });
    // wreath on the face
    const wr = makeWreath(M, 0.3, 4 + sx); wr.position.set(0, 1.55, 0.43); pil.add(wr);
    // low stone wall running off into the trees
    for (let i = 0; i < 5; i++) {
      const wx = sx * (W / 2 + 1.25 + i * 1.6);
      const h = 0.95 - i * 0.06 + Math.sin(i * 3) * 0.05;
      const wall = mesh(RB(1.62, h, 0.55, 0.03), M.stone); wall.position.set(wx, h / 2 - 0.15, 0); wall.rotation.y = Math.sin(i * 1.7) * 0.03; g.add(wall);
      const sc2 = snowCap(1.62, 0.55, 0.16, 20 + i, M); sc2.position.set(wx, h - 0.15, 0); g.add(sc2);
    }
  }
  let am = null;
  if (house) am = house.arch;
  else {
  // candy-cane arch
  const arch = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; arch.push(V(Math.cos(a) * (W / 2 + 0.45), 2.8 + Math.sin(a) * 1.25, 0)); }
  const archMat = M.candy.clone();
  for (const k of ['map', 'roughnessMap', 'normalMap']) { archMat[k] = M.candy[k].clone(); archMat[k].repeat.set(26, 1); archMat[k].needsUpdate = true; }
  am = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 160, 0.11, 32, false), archMat); g.add(am);
  // the arch ends in candy-cane hooks resting on the pillar lanterns' caps
  for (const sx of [-1, 1]) { const cap = mesh(new THREE.SphereGeometry(0.115, 24, 16), archMat); cap.position.set(sx * (W / 2 + 0.45), 2.8, 0); g.add(cap); }
  // snow lying along the top of the arch
  const sarch = arch.map((p) => p.clone().add(V(0, 0.1, 0)));
  g.add(mesh(taperTube(sarch, (t) => 0.075 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.15 - 0.07))) + 0.005, 60, 10), M.snow));
  }
  // hanging sign
  const st = signTex(['NORTH POLE', 'Santa’s Workshop · 1 mile'], { w: 1024, h: 320, bg: '#16351f', fg: '#e8c36a', font: 'bold 118px Georgia' });
  st.map.repeat.set(1, 1);
  const signMat = new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 2, roughness: 0.55, clearcoat: 0.4 });
  const sign = new THREE.Group(); sign.position.set(0, house ? 4.6 : 3.55, house ? 1.2 : 0); g.add(sign);
  const board = mesh(RB(2.2, 0.7, 0.07, 0.02), [M.timber, M.timber, M.timber, M.timber, signMat, M.timber]);
  board.material = [M.timber, M.timber, M.timber, M.timber, signMat, signMat];
  board.position.y = -0.55; sign.add(board);
  for (const sx of [-0.8, 0.8]) { const ch = tube([V(sx, house ? 0.45 : 0.5, 0), V(sx, -0.2, 0)], 0.012, M.iron, 6, 6); sign.add(ch); }
  const bsn = snowCap(2.2, 0.08, 0.06, 9, M); bsn.position.y = -0.2; sign.add(bsn);
  const hs = hollySprig(M, 2.2, 31); hs.position.set(-0.95, -0.28, 0.06); sign.add(hs);
  anim.push((t) => { sign.rotation.z = Math.sin(t * 0.7) * 0.012; sign.rotation.x = Math.sin(t * 0.53) * 0.02; });
  // wrought-iron gate leaves that swing open as you approach
  const leaves = [];
  for (const sx of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(sx * W / 2, 0, 0); g.add(hinge);
    const leaf = new THREE.Group(); leaf.position.x = -sx * W / 4; hinge.add(leaf);
    const lw = W / 2 - 0.04;
    const ironM = M.iron;
    add(leaf, RB(lw, 0.05, 0.04, 0.01), ironM, 0, 0.18, 0);
    add(leaf, RB(lw, 0.05, 0.04, 0.01), ironM, 0, 1.95, 0);
    add(leaf, RB(lw, 0.04, 0.035, 0.01), ironM, 0, 1.1, 0);
    for (let i = 0; i <= 9; i++) {
      const x = -lw / 2 + i / 9 * lw; const top = 2.05 + Math.sin(i / 9 * Math.PI * (sx > 0 ? 1 : 1)) * 0.0 + (sx > 0 ? (1 - i / 9) : i / 9) * 0.35;
      add(leaf, new THREE.CylinderGeometry(0.014, 0.014, top - 0.1, 8), ironM, x, 0.1 + (top - 0.1) / 2, 0);
      const sp = mesh(new THREE.ConeGeometry(0.03, 0.1, 8), M.gold); sp.position.set(x, top + 0.05, 0); leaf.add(sp);
    }
    // scrolls between the rails
    for (let i = 0; i < 4; i++) {
      const cx = -lw / 2 + (i + 0.5) / 4 * lw; const pts = [];
      for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 3.2; const rr = 0.13 * (1 - k / 48); pts.push(V(cx + Math.cos(a) * rr, 1.45 + Math.sin(a) * rr, 0)); }
      leaf.add(tube(pts, 0.008, ironM, 60, 6));
    }
    const wr = makeWreath(M, 0.27, 8 + sx); wr.position.set(0, 1.45, 0.06); leaf.add(wr);
    leaves.push([hinge, sx]);
  }
  ctx.gate = { u, leaves, group: g };
  return { group: g, arch: am, sign, spread: house ? 5.6 : 2.15, top: house ? 10.2 : 4.1 };
}

// The gatehouse model scaled so its arch (4 m wide, 5 m high) clears the gate, with a rope of warm
// bulbs around the arch stones (their material is what the gate show lights up), lanterns by the
// tower doors and a warm light in the passage (in the light pool).
function fitGatehouse(ctx, g) {
  const { M, lights, anim } = ctx;
  const S = 1.3;
  const m = MODELS.gatehouse.scene.clone(true);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.envMapIntensity = 0.9; } });
  m.scale.setScalar(S); m.position.y = -0.06; g.add(m);
  // bulbs over the arch stones: up one jamb, round the arch, down the other
  const pts = [], R = 2.62, CY = 2.3 * S, ZF = 1.5 * S + 0.05;
  for (let y = 0.5; y < CY; y += 0.3) pts.push(V(-R, y, ZF));
  for (let i = 0; i <= 26; i++) { const a = Math.PI - i / 26 * Math.PI; pts.push(V(Math.cos(a) * R, CY + Math.sin(a) * R, ZF + Math.sin(a) * 0.1)); }
  for (let y = CY - 0.3; y > 0.4; y -= 0.3) pts.push(V(R, y, ZF));
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, emissive: new THREE.Color(1, 0.62, 0.3), emissiveIntensity: 0, roughness: 0.3 });
  bulbMat.userData.base = 1.6; bulbMat.userData.keepColor = true;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), bulbMat, pts.length);
  const o = new THREE.Object3D(); pts.forEach((p, i) => { o.position.copy(p); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); });
  bulbs.castShadow = false; g.add(bulbs);
  // lanterns by the tower doors
  for (const sx of [-1, 1]) {
    const lb = lanternBody(M, { h: 0.36, r: 0.11, seed: 41 + sx }); lb.position.set(sx * 4.3, 1.9, 2.75); g.add(lb);
    const cd = candle(M, { h: 0.09, r: 0.025 }); cd.position.set(sx * 4.3, 1.9 + lb.userData.y0, 2.75); g.add(cd);
    lb.userData.frostMat.emissiveIntensity = 0.5;
    const gl = glowSprite(0xffa050, 0.9, 1.0); gl.position.set(sx * 4.3, 2.05, 2.75); g.add(gl);
    anim.push((t) => { cd.userData.flame.material.uniforms.uTime.value = t + sx * 3; });
  }
  const inner = new THREE.PointLight(0xffa860, 3.0, 9, 2); inner.position.set(0, 3.6, 0.5); g.add(inner); lights.push(inner);
  return { arch: bulbs, model: m };
}

// ---------------------------------------------------------------- lantern stakes along the lane
export function buildStakeLanterns(ctx, list) {
  const { M, scene, reactor, anim, pools } = ctx;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  for (const [u, side, seed] of list) {
    const pos = besidePath(u, side);
    const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
    const f = frameAt(u); g.rotation.y = Math.atan2(f.t.x, f.t.z) + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    // shepherd's hook
    const H = 1.15; const hook = [V(0, -0.2, 0), V(0, H * 0.7, 0), V(0, H, 0), V(0.08, H + 0.1, 0), V(0.2, H + 0.08, 0), V(0.24, H - 0.02, 0)];
    g.add(tube(hook, 0.011, M.iron, 40, 8));
    const L = new THREE.Group(); L.position.set(0.24, H - 0.06, 0); g.add(L);
    const lb = lanternBody(M, { h: 0.2, r: 0.055, seed, glassMat }); lb.position.y = -lb.userData.top + 0.02; L.add(lb);
    const cd = candle(M, { h: 0.045, r: 0.014, mat: seed % 3 === 0 ? M.waxRed : M.wax }); cd.position.y = lb.position.y + lb.userData.y0; L.add(cd);
    const gl = glowSprite(0xffa050, 0.5, 1.0); gl.position.y = cd.position.y + 0.06; L.add(gl);
    const fl = cd.userData.flame; fl.scale.setScalar(0.001);
    const sn = snowCap(0.13, 0.13, 0.03, seed, M); sn.position.y = lb.position.y + lb.userData.y1 + 0.03; L.add(sn);
    // mound of snow at the foot
    const mound = mesh(lumpy(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0.05, 9, seed), M.snow); mound.scale.y = 0.4; g.add(mound);
    const wp = new THREE.Vector3(); L.getWorldPosition(wp);
    const pool = { pos: V(wp.x, pos.y, wp.z), level: 0 }; pools.push(pool);
    gl.material.opacity = 0;
    reactor.add(wp, { radius: 0.5, latch: true, rise: 2.2, update: (lv, t) => {
      const fl2 = lv * (0.92 + 0.08 * Math.sin(t * 13 + seed));
      fl.scale.setScalar(Math.max(0.001, lv)); fl.material.uniforms.uTime.value = t + seed;
      gl.material.opacity = fl2; lb.userData.frostMat.emissiveIntensity = lv * 0.6; pool.level = fl2;
    } });
  }
}

// ---------------------------------------------------------------- string lights zig-zagging over the lane
const BULB_COLS = [0xff2a1a, 0x18ff50, 0xffb020, 0x2a6cff, 0xfff0d0, 0xff40a0];
export function buildStringLights(ctx, u0, u1, n, keepOff = []) {
  const { M, scene, reactor } = ctx;
  const posts = [];
  const pg = new THREE.CylinderGeometry(0.07, 0.09, 3.6, 10);
  for (let i = 0; i <= n; i++) {
    const u = u0 + (u1 - u0) * i / n, zig = (i % 2 ? 1 : -1) * 2.25;
    // a post that would stand in someone's way (the train's track) goes on the other side of the lane
    let p = besidePath(u, zig); if (keepOff.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r)) p = besidePath(u, -zig);
    const post = mesh(pg, M.timber); post.position.copy(p).add(V(0, 1.6, 0)); post.rotation.z = (i % 2 ? -1 : 1) * 0.03; scene.add(post);
    const sc = snowCap(0.2, 0.2, 0.07, i, M); sc.position.copy(p).add(V(0, 3.42, 0)); scene.add(sc);
    posts.push(p.clone().add(V(0, 3.3, 0)));
  }
  const bulbGeo = lathe([[0, 0], [0.018, 0.008], [0.026, 0.03], [0.022, 0.05], [0.01, 0.062], [0, 0.064]], 14);
  bulbGeo.rotateX(Math.PI); // hang down
  const capGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.022, 10);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x0b1a0d, roughness: 0.6 });
  for (let i = 0; i < n; i++) {
    const pts = catenary(posts[i], posts[i + 1], 0.75, 40);
    const wire = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.006, 4, false), wireMat, false); scene.add(wire);
    const count = 16;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const im = new THREE.InstancedMesh(bulbGeo, mat, count);
    const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x173a20, roughness: 0.4 }), count);
    const o = new THREE.Object3D(); const cols = [];
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let k = 0; k < count; k++) {
      const p = curve.getPointAt((k + 0.5) / count);
      o.position.copy(p).add(V(0, -0.012, 0)); o.rotation.set((k % 3 - 1) * 0.2, 0, (k % 2 - 0.5) * 0.3); o.updateMatrix();
      im.setMatrixAt(k, o.matrix);
      o.position.y += 0.012; o.updateMatrix(); caps.setMatrixAt(k, o.matrix);
      cols.push(new THREE.Color(BULB_COLS[(k + i * 3) % BULB_COLS.length]));
    }
    scene.add(im, caps);
    const mid = curve.getPointAt(0.5);
    const c = new THREE.Color();
    const setLevel = (lv, t) => {
      for (let k = 0; k < count; k++) {
        const on = clamp(lv * 1.6 - k / count * 0.6, 0, 1);
        const tw = 0.85 + 0.15 * Math.sin(t * 2 + k * 1.7);
        c.copy(cols[k]).multiplyScalar(0.035 + on * 2.6 * tw).add(new THREE.Color(0.02, 0.02, 0.025));
        im.setColorAt(k, c);
      }
      im.instanceColor.needsUpdate = true;
    };
    setLevel(0, 0);
    reactor.add(mid, { radius: 3, latch: true, rise: 1.2, update: setLevel });
  }
  return { posts };
}

// ---------------------------------------------------------------- snowman
export function buildSnowman(ctx, u, side) {
  const { M, scene, reactor } = ctx;
  const pos = besidePath(u, side);
  const g = new THREE.Group(); g.position.copy(pos).add(V(0, -0.08, 0)); scene.add(g);
  { const q = frameAt(u - 6 / 156).p; g.rotation.y = Math.atan2(q.x - pos.x, q.z - pos.z); }
  const snowM = ctx.snowSparkle || M.snowSoft;
  const ball = (r, y, seed) => { const m = mesh(lumpy(lumpy(new THREE.SphereGeometry(r, 96, 64), r * 0.06, 3.2 / r, seed), r * 0.018, 11 / r, seed + 9), snowM); m.position.y = y; return m; };
  g.add(ball(0.56, 0.48, 1));
  const mid = ball(0.42, 1.18, 2); g.add(mid);
  const base = mesh(lumpy(new THREE.SphereGeometry(0.95, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), 0.08, 5, 4), M.snow); base.scale.y = 0.28; g.add(base);
  // coal buttons
  for (let i = 0; i < 3; i++) { const b = mesh(lumpy(new THREE.IcosahedronGeometry(0.035, 2), 0.008, 30, i), M.coal); const a = 0.55 - i * 0.28; b.position.set(0, 1.18 + Math.sin(a) * 0.41, Math.cos(a) * 0.41); g.add(b); }
  // head on a pivot so it can turn to look at you
  const neck = new THREE.Group(); neck.position.y = 1.55; g.add(neck);
  const head = ball(0.3, 0.2, 3); neck.add(head);
  for (const sx of [-1, 1]) { const e = mesh(lumpy(new THREE.IcosahedronGeometry(0.032, 2), 0.007, 30, sx + 5), M.coal); e.position.set(sx * 0.1, 0.3, 0.26); neck.add(e); }
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.17; const c = mesh(lumpy(new THREE.IcosahedronGeometry(0.018, 1), 0.005, 40, i + 9), M.coal); c.position.set(Math.sin(a) * 0.14, 0.13 - Math.cos(a) * 0.04 + 0.04, 0.27 - Math.abs(a) * 0.04); neck.add(c); }
  const nose = mesh(lathe([[0.038, 0], [0.036, 0.04], [0.028, 0.1], [0.018, 0.16], [0.006, 0.21], [0, 0.225]], 18), M.carrot); nose.rotation.x = Math.PI / 2 - 0.12; nose.position.set(0, 0.22, 0.27); neck.add(nose);
  // top hat
  const hat = new THREE.Group(); hat.position.set(0, 0.45, 0); hat.rotation.z = 0.12; neck.add(hat);
  hat.add(mesh(lathe([[0, 0], [0.26, 0], [0.27, 0.012], [0.2, 0.022], [0.18, 0.03], [0.175, 0.32], [0.185, 0.33], [0, 0.33]], 48), M.feltBlack));
  add(hat, new THREE.CylinderGeometry(0.18, 0.178, 0.06, 48, 1, true), M.velvetRed, 0, 0.065, 0);
  const hs = hollySprig(M, 1.4, 41); hs.position.set(0.13, 0.08, 0.12); hs.rotation.set(0.3, 0.8, 0); hat.add(hs);
  const hsn = snowCap(0.36, 0.36, 0.05, 2, M); hsn.position.y = 0.33; hat.add(hsn);
  // knit scarf
  const scarf = mesh(new THREE.TorusGeometry(0.29, 0.065, 16, 48), M.knitRed); scarf.rotation.x = Math.PI / 2; scarf.scale.set(1, 1, 0.8); scarf.position.y = 1.53; g.add(scarf);
  const tail = mesh(RB(0.14, 0.55, 0.035, 0.015, 2), M.knitRed); tail.position.set(0.16, 1.28, 0.3); tail.rotation.set(0.15, 0, 0.2); g.add(tail);
  for (let i = 0; i < 7; i++) add(g, new THREE.CylinderGeometry(0.006, 0.004, 0.06, 5), M.knitRed, 0.16 + (i - 3) * 0.018 + 0.05 * 0.2, 1.0 - 0.0, 0.33);
  // stick arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.36, 1.28, 0); g.add(sh);
    const pts = [V(0, 0, 0), V(sx * 0.25, 0.08, 0.02), V(sx * 0.5, 0.22, 0.05), V(sx * 0.7, 0.38, 0.02)];
    sh.add(mesh(taperTube(pts, (t) => 0.02 * (1 - t * 0.6), 16, 7), M.twig));
    for (let k = 0; k < 3; k++) { const b = pts[2].clone().lerp(pts[3], k * 0.4); sh.add(mesh(taperTube([b, b.clone().add(V(sx * 0.1, 0.07 + k * 0.03, (k - 1) * 0.06))], (t) => 0.008 * (1 - t * 0.7), 6, 5), M.twig)); }
    // mitten on the waving hand
    if (sx > 0) { const mt = mesh(lumpy(new THREE.SphereGeometry(0.06, 20, 14), 0.01, 20, 3), M.knitGreen); mt.scale.set(1, 1.25, 0.7); mt.position.copy(pts[3]).add(V(0.02, 0.04, 0)); sh.add(mt); }
    arms.push(sh);
  }
  arms[1].rotation.z = -0.35;
  const target = new THREE.Vector3();
  reactor.add(pos.clone().add(V(0, 1.5, 0)), { radius: 0.9, rise: 2.5, fall: 0.5, update: (lv, t) => {
    // look toward the camera and wave
    ctx.camera.getWorldPosition(target);
    const loc = g.worldToLocal(target.clone());
    const yaw = Math.atan2(loc.x, loc.z);
    neck.rotation.y = yaw * lv * 0.8 + Math.sin(t * 0.4) * 0.03;
    neck.rotation.z = Math.sin(t * 1.3) * 0.06 * lv;
    arms[1].rotation.z = -0.35 + lv * (0.75 + Math.sin(t * 7) * 0.35);
    arms[0].rotation.z = 0.1 - lv * 0.15;
    hat.rotation.z = 0.12 - lv * 0.08 + Math.sin(t * 7) * 0.02 * lv; hat.position.y = 0.45 + lv * 0.03 * Math.max(0, Math.sin(t * 3.5));
  } });
  return { group: g, neck, hat, arms, pos };
}

// ---------------------------------------------------------------- Victorian lamp posts
export function buildLampPost(ctx, u, side) {
  const { M, scene, anim, lights } = ctx;
  const pos = besidePath(u, side);
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  g.add(mesh(lathe([[0.2, 0], [0.2, 0.08], [0.16, 0.12], [0.16, 0.36], [0.12, 0.42], [0.09, 0.5], [0.075, 0.62], [0.06, 2.8], [0.075, 2.86], [0.075, 2.9], [0, 2.9]], 32), M.iron));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.012, 0.012, 1.9, 6), M.iron, Math.cos(a) * 0.058, 1.6, Math.sin(a) * 0.058); }
  // ladder bar
  const lad = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), M.iron); lad.rotation.z = Math.PI / 2; lad.position.y = 2.55; g.add(lad);
  for (const sx of [-0.3, 0.3]) add(g, new THREE.SphereGeometry(0.025, 12, 8), M.gold, sx, 2.55, 0);
  const lb = lanternBody(M, { h: 0.6, r: 0.19, seed: 33 }); lb.position.y = 2.9; g.add(lb);
  lb.userData.frostMat.emissiveIntensity = 0.45;
  const bulb = mesh(new THREE.SphereGeometry(0.06, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.6), toneMapped: false })); bulb.position.y = 2.9 + lb.userData.y0 + 0.17; g.add(bulb);
  const gl = glowSprite(0xffb070, 2.2, 0.9); gl.position.copy(bulb.position); g.add(gl);
  const sc = snowCap(0.42, 0.42, 0.08, 7, M); sc.position.y = 2.9 + lb.userData.y1 + 0.05; g.add(sc);
  // ironwork: four scrolled brackets from the post to the lantern, a crown and a finial
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4; const pts = [];
    for (let k = 0; k <= 24; k++) { const f = k / 24; const rr = 0.07 + Math.sin(f * Math.PI) * 0.16; pts.push(V(Math.cos(a) * rr, 2.55 + f * 0.36, Math.sin(a) * rr)); }
    g.add(tube(pts, 0.011, M.iron, 30, 6));
    const curl = []; for (let k = 0; k <= 20; k++) { const f = k / 20, ang = f * Math.PI * 1.6; curl.push(V(Math.cos(a) * (0.23 - Math.cos(ang) * 0.04 * (1 - f)), 2.72 + Math.sin(ang) * 0.04 * (1 - f), Math.sin(a) * (0.23 - Math.cos(ang) * 0.04 * (1 - f)))); }
    g.add(tube(curl, 0.008, M.iron, 24, 5));
  }
  const crown = new THREE.Group(); crown.position.y = 2.9 + lb.userData.top - 0.02; g.add(crown);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = mesh(new THREE.ConeGeometry(0.018, 0.09, 6), M.gold); sp.position.set(Math.cos(a) * 0.12, 0.04, Math.sin(a) * 0.12); crown.add(sp); }
  add(crown, new THREE.TorusGeometry(0.12, 0.012, 8, 32), M.iron, 0, 0.0, 0, Math.PI / 2, 0, 0);
  const finial = mesh(lathe([[0.03, 0], [0.04, 0.03], [0.02, 0.08], [0.035, 0.12], [0.0, 0.2]], 16), M.gold); finial.position.y = 0.03; crown.add(finial);
  // glowing gas mantle inside the glass
  const mantle = mesh(lathe([[0.0, 0], [0.035, 0.01], [0.042, 0.06], [0.03, 0.11], [0, 0.12]], 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.1, 1.7), toneMapped: false })); mantle.position.copy(bulb.position).add(V(0, -0.06, 0)); g.add(mantle);
  bulb.visible = false;
  // fluted base collar
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.012, 0.016, 0.3, 6), M.iron, Math.cos(a) * 0.15, 0.24, Math.sin(a) * 0.15); }
  const L = new THREE.PointLight(0xffb36a, 7, 18, 2); L.position.copy(bulb.position).add(V(0.95, -0.35, 0.95)); g.add(L); lights.push(L);
  const wr = makeWreath(M, 0.22, 13); wr.position.set(0, 1.9, 0.09); { const q = frameAt(u - 7 / 156).p; g.rotation.y = Math.atan2(q.x - pos.x, q.z - pos.z) + 0; } g.add(wr);
  const bow = makeBow(M.velvetRed, 0.18); bow.position.set(0, 2.35, 0.08); g.add(bow);
  anim.push((t) => { L.intensity = 7 * (0.96 + 0.04 * Math.sin(t * 9.1 + side)); });
  return { group: g, bulb, L };
}

// ---------------------------------------------------------------- the letters-to-Santa mailbox
export function buildMailbox(ctx, u, side) {
  const { M, scene, reactor } = ctx;
  const pos = besidePath(u, side);
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  { const q = frameAt(u - 7 / 156).p; g.rotation.y = Math.atan2(q.x - pos.x, q.z - pos.z) + 0; }
  g.add(mesh(lathe([[0, 0], [0.3, 0], [0.31, 0.05], [0.27, 0.1], [0.26, 1.25], [0.29, 1.3], [0.29, 1.36], [0.24, 1.4], [0.2, 1.5], [0.08, 1.56], [0, 1.57]], 48), M.paintRed));
  const band = mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.04, 48), M.gold); band.position.y = 1.15; g.add(band);
  const fin = mesh(new THREE.SphereGeometry(0.05, 20, 14), M.gold); fin.position.y = 1.6; g.add(fin);
  // plaque
  const st = signTex(['LETTERS', 'TO SANTA'], { w: 512, h: 320, bg: '#121214', fg: '#e8c36a', font: 'bold 92px Georgia' });
  const pl = mesh(new THREE.CylinderGeometry(0.266, 0.266, 0.26, 48, 1, true, -0.55, 1.1), new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 1.5, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }));
  pl.position.y = 0.78; pl.rotation.y = Math.PI / 2 - 0.0; g.add(pl);
  pl.rotation.y = 0;
  // slot and the letters sticking out
  const slot = mesh(RB(0.26, 0.045, 0.06, 0.012), M.paintBlack); slot.position.set(0, 1.0, 0.25); g.add(slot);
  const letters = [];
  const env = new THREE.BoxGeometry(0.2, 0.13, 0.004);
  const envMats = [M.paper, new THREE.MeshStandardMaterial({ color: 0xe8d2b0, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: 0xf6e9e9, roughness: 0.85 })];
  for (let i = 0; i < 4; i++) { const l = mesh(env, envMats[i % 3]); l.position.set((i - 1.5) * 0.04, 1.02, 0.27); l.rotation.set(0.2, 0, (i - 1.5) * 0.12); g.add(l); letters.push(l);
    const stamp = mesh(new THREE.PlaneGeometry(0.03, 0.035), new THREE.MeshStandardMaterial({ color: [0xb0202a, 0x1f6a3a, 0x2a4aa0][i % 3], roughness: 0.6 })); stamp.position.set(0.07, 0.04, 0.003); l.add(stamp); }
  const sc = snowCap(0.42, 0.42, 0.1, 11, M); sc.position.y = 1.5; g.add(sc);
  const hs = hollySprig(M, 1.8, 51); hs.position.set(0.1, 1.42, 0.2); g.add(hs);
  // the flag
  const flag = new THREE.Group(); flag.position.set(0.28, 1.1, 0); g.add(flag);
  const pole = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8), M.gold); pole.position.y = 0.15; flag.add(pole);
  const fl = mesh(RB(0.14, 0.09, 0.006, 0.003), M.paintGreen); fl.position.set(0.07, 0.26, 0); flag.add(fl);
  flag.rotation.z = -Math.PI / 2 - 0.0;
  reactor.add(pos.clone().add(V(0, 1.0, 0)), { radius: 0.6, rise: 2.6, fall: 0.7, update: (lv, t) => {
    flag.rotation.z = -Math.PI / 2 + lv * Math.PI / 2 + Math.sin(t * 9) * 0.04 * lv;
    letters.forEach((l, i) => { l.position.y = 1.02 + lv * (0.07 + 0.03 * Math.sin(t * 6 + i * 1.7)); l.rotation.z = (i - 1.5) * 0.12 + lv * Math.sin(t * 5 + i) * 0.15; });
  } });
  return { group: g, letters, flag, pos };
}

// ---------------------------------------------------------------- gift pile
export function buildGifts(ctx, u, side) {
  const { M, scene, reactor, lights } = ctx;
  const pos = besidePath(u, side);
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  { const q = frameAt(u - 7 / 156).p; g.rotation.y = Math.atan2(q.x - pos.x, q.z - pos.z) + 0; }
  const kinds = ['stripes', 'dots', 'plaid', 'stars', 'kraft'];
  const ribbons = [M.velvetRed, M.goldLeaf, M.velvetGreen, M.paintWhite];
  const r = rng(77);
  const boxes = [
    [0, 0, 0, 0.75, 0.6, 0.7, 0], [0.75, 0, 0.15, 0.55, 0.45, 0.5, 1], [-0.65, 0, 0.05, 0.5, 0.7, 0.5, 2], [0.15, 0.6, 0.05, 0.5, 0.4, 0.45, 3],
    [-0.2, 0, 0.75, 0.42, 0.32, 0.42, 4], [0.5, 0, 0.8, 0.35, 0.25, 0.35, 0], [-0.62, 0.7, 0.05, 0.36, 0.3, 0.36, 1], [1.25, 0, -0.2, 0.4, 0.55, 0.4, 3],
  ];
  let star = null;
  boxes.forEach(([x, y, z, w, h, d, k], i) => {
    const pt = giftPaper(kinds[k], 10 + i); pt.repeat.set(1.5, 1.5);
    const pm = new THREE.MeshPhysicalMaterial({ map: pt, roughness: 0.55, clearcoat: k === 3 ? 0.6 : 0.15, clearcoatRoughness: 0.3, sheen: 0.2 });
    const bx = new THREE.Group(); bx.position.set(x, y, z); bx.rotation.y = (r() - 0.5) * 0.5; g.add(bx);
    const body = mesh(RB(w, h * 0.82, d, 0.012), pm); body.position.y = h * 0.41; bx.add(body);
    const lidG = new THREE.Group(); lidG.position.set(0, h * 0.82, -d / 2); bx.add(lidG);
    const lid = mesh(RB(w * 1.04, h * 0.2, d * 1.04, 0.012), pm); lid.position.set(0, h * 0.09, d / 2); lidG.add(lid);
    const rb = ribbons[i % 4];
    add(bx, new THREE.BoxGeometry(w * 1.01, h * 0.83, 0.05), rb, 0, h * 0.41, 0);
    add(bx, new THREE.BoxGeometry(0.05, h * 0.83, d * 1.01), rb, 0, h * 0.41, 0);
    add(lidG, new THREE.BoxGeometry(w * 1.05, h * 0.205, 0.052), rb, 0, h * 0.09, d / 2);
    add(lidG, new THREE.BoxGeometry(0.052, h * 0.205, d * 1.05), rb, 0, h * 0.09, d / 2);
    const bow = makeBow(rb, Math.min(w, d) * 0.45); bow.rotation.x = -Math.PI / 2 + 0.5; bow.position.set(0, h * 0.2, d / 2); lidG.add(bow);
    const sn = snowCap(w * 0.9, d * 0.9, 0.022, i, M); sn.position.set(0, h * 0.19, d / 2); lidG.add(sn);
    if (i === 0) star = { lidG, bx, h, w, d };
  });
  // the big box opens and something golden glows inside
  const inner = mesh(new THREE.PlaneGeometry(0.68, 0.62), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 0.8), toneMapped: false, transparent: true, opacity: 0 }));
  inner.rotation.x = -Math.PI / 2; inner.position.y = star.h * 0.8; star.bx.add(inner);
  const gl = glowSprite(0xffc060, 1.6, 1.2); gl.position.y = star.h + 0.15; star.bx.add(gl); gl.material.opacity = 0;
  const L = new THREE.PointLight(0xffc070, 0, 6, 2); L.position.y = star.h + 0.25; star.bx.add(L); lights.push(L);
  // sparkles rising from the open box
  const sg = new THREE.BufferGeometry(); const sp = new Float32Array(60 * 3); const sd = [];
  for (let i = 0; i < 60; i++) sd.push([r() - 0.5, r(), r() - 0.5, r()]);
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(4, 3, 1.4), size: 0.025, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  star.bx.add(sparks);
  reactor.add(pos.clone().add(V(0, 0.5, 0)), { radius: 0.9, rise: 2.0, fall: 0.5, update: (lv, t) => {
    const hop = lv * (0.95 + 0.05 * Math.sin(t * 8));
    star.lidG.rotation.x = -hop * 1.05;
    inner.material.opacity = lv; gl.material.opacity = lv * 0.9; L.intensity = lv * 3.5; sparks.material.opacity = lv;
    for (let i = 0; i < 60; i++) { const s = sd[i]; const y = ((t * (0.25 + s[3] * 0.3) + s[1]) % 1); sp[i * 3] = s[0] * 0.5 * (1 + y); sp[i * 3 + 1] = star.h + y * 1.4; sp[i * 3 + 2] = s[2] * 0.5 * (1 + y); }
    sg.attributes.position.needsUpdate = true;
  } });
  return { group: g, pos, star };
}

// ---------------------------------------------------------------- the North Pole
export function buildNorthPole(ctx, pos) {
  const { M, scene, reactor, lights } = ctx;
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  const pm = M.candyPole.clone(); pm.map = M.candyPole.map.clone(); pm.map.repeat.set(1, 3); pm.map.needsUpdate = true;
  const pole = mesh(new THREE.CylinderGeometry(0.17, 0.19, 4.6, 48, 1), pm); pole.position.y = 2.3; g.add(pole);
  g.add(mesh(lathe([[0.34, 0], [0.34, 0.12], [0.26, 0.2], [0.22, 0.26], [0.19, 0.3], [0, 0.3]], 48), M.gold));
  const collar = mesh(lathe([[0.17, 0], [0.24, 0.04], [0.24, 0.1], [0.18, 0.16]], 48), M.gold); collar.position.y = 4.55; g.add(collar);
  const ball = mesh(new THREE.SphereGeometry(0.42, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xf0c160, metalness: 1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 })); ball.position.y = 5.05; g.add(ball);
  const sc = snowCap(0.62, 0.62, 0.12, 5, M); sc.position.y = 5.38; g.add(sc);
  const drift = mesh(lumpy(new THREE.SphereGeometry(1.2, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0.12, 3, 8), M.snow); drift.scale.y = 0.25; g.add(drift);
  // direction signs
  const signs = [['WORKSHOP', 0.2, 3.5], ['REINDEER STABLES', 2.4, 3.15], ['MAIL ROOM', -1.9, 2.8], ['TOY SHOP', 3.6, 2.45]];
  for (const [txt, ang, y] of signs) {
    const st = signTex([txt], { w: 1024, h: 200, bg: '#e9dfc8', fg: '#7a1418', font: 'bold 104px Georgia', border: false });
    const sm = new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 1.5, roughness: 0.6, clearcoat: 0.2 });
    const arm = new THREE.Group(); arm.position.y = y; arm.rotation.y = ang; g.add(arm);
    // arrow-shaped board
    const s = new THREE.Shape(); s.moveTo(0.18, -0.13); s.lineTo(1.35, -0.13); s.lineTo(1.55, 0); s.lineTo(1.35, 0.13); s.lineTo(0.18, 0.13); s.lineTo(0.18, -0.13);
    const eg = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    eg.translate(0, 0, -0.0225);
    const uv = eg.attributes.uv, p = eg.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = (p.getX(i) - 0.18) / 1.37; uv.setXY(i, p.getZ(i) < -0.01 ? 1 - k : k, (p.getY(i) + 0.13) / 0.26); }
    const b = mesh(eg, sm); arm.add(b);
    const sn = snowCap(1.3, 0.06, 0.03, 3, M); sn.position.set(0.85, 0.13, 0); arm.add(sn);
  }
  // spiral of bulbs that light up the pole when the beam finds it
  const n = 46; const bg = new THREE.SphereGeometry(0.022, 12, 8);
  const bm = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n);
  const o = new THREE.Object3D(); const cols = [];
  for (let i = 0; i < n; i++) { const t = i / n, a = t * Math.PI * 2 * 5.5; o.position.set(Math.cos(a) * 0.2, 0.4 + t * 4.1, Math.sin(a) * 0.2); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); cols.push(new THREE.Color(i % 2 ? 0xfff0c8 : 0xffb040)); }
  g.add(bm);
  const L = new THREE.PointLight(0xffc880, 0, 10, 2); L.position.y = 4.4; g.add(L); lights.push(L);
  const c = new THREE.Color();
  reactor.add(pos.clone().add(V(0, 3, 0)), { radius: 1.6, latch: true, rise: 1.0, update: (lv, t) => {
    for (let i = 0; i < n; i++) { const on = clamp(lv * 1.5 - (i / n) * 0.5, 0, 1); c.copy(cols[i]).multiplyScalar(0.04 + on * (2.2 + 0.6 * Math.sin(t * 3 - i * 0.4))); bm.setColorAt(i, c); }
    bm.instanceColor.needsUpdate = true; L.intensity = lv * 6;
  } });
  return { group: g, ball };
}

export function present(M, w, h, d, kind, ribbon, seed) {
  const g = new THREE.Group();
  const pt = giftPaper(kind, seed); pt.repeat.set(1.3, 1.3);
  const pm = new THREE.MeshPhysicalMaterial({ map: pt, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.3 });
  add(g, RB(w, h, d, 0.01), pm, 0, h / 2, 0);
  add(g, new THREE.BoxGeometry(w * 1.01, h * 1.01, 0.04), ribbon, 0, h / 2, 0);
  add(g, new THREE.BoxGeometry(0.04, h * 1.01, d * 1.01), ribbon, 0, h / 2, 0);
  const b = makeBow(ribbon, Math.min(w, d) * 0.45); b.rotation.x = -Math.PI / 2 + 0.5; b.position.y = h + 0.02; g.add(b);
  const sn = snowCap(w * 0.85, d * 0.85, 0.02, seed, M); sn.position.y = h; g.add(sn);
  return g;
}
