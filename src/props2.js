// Reindeer pen, the footbridge over the frozen stream (with its ice and rocks), and the sleigh.
import * as THREE from 'three';
import { RB, lathe, mesh, add, tube, taperTube, lumpy, V } from './kit.js';
import { rng, merge, clamp, smooth } from './util.js';
import { snowCap, icicles, makeWreath } from './props.js';
import { lanternBody, candle, glowSprite, makeBow, hollySprig } from './lantern.js';
import { heightAt, frameAt, besidePath, streamDist, pathY, STREAM_U, LEN, nearest, rinkDist } from './terrain.js';
import { giftPaper } from './textures.js';
import { buildReindeer } from './creatures.js';

// ---------------------------------------------------------------- reindeer pen
export function buildPen(ctx, u, side) {
  const { M, scene } = ctx;
  const f = frameAt(u);
  const c = f.p.clone().addScaledVector(f.right, side);
  const yaw = Math.atan2(f.t.x, f.t.z);
  const W = 7.5, D = 5.5;
  const g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = yaw; scene.add(g);
  const r = rng(5);
  const logMat = M.bark;
  const toWorld = (x, z) => { const v = g.localToWorld(V(x, 0, z)); return heightAt(v.x, v.z); };
  g.updateMatrixWorld();
  const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  const sideIdx = side > 0 ? 3 : 1; // the long side facing the lane is x = -W/2 (left) for side > 0
  const geosRail = [], geosSnow = [];
  for (let s = 0; s < 4; s++) {
    const [x0, z0] = corners[s], [x1, z1] = corners[(s + 1) % 4];
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 2.4);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = toWorld(x, z);
      const post = mesh(lumpy(new THREE.CylinderGeometry(0.075, 0.09, 1.5, 10, 4), 0.01, 9, s * 10 + i), M.timber); post.position.set(x, y + 0.55, z); post.rotation.z = (r() - 0.5) * 0.05; g.add(post);
      const pc = snowCap(0.2, 0.2, 0.08, i + s * 7, M); pc.position.set(x, y + 1.3, z); g.add(pc);
      if (i < n) {
        const xb = x0 + (x1 - x0) * (i + 1) / n, zb = z0 + (z1 - z0) * (i + 1) / n, yb = toWorld(xb, zb);
        // gap in the fence facing the lane
        if (s === (side > 0 ? 3 : 1) && i === Math.floor(n / 2)) continue;
        for (const h of [0.55, 1.08]) {
          const a = V(x, y + h + (r() - 0.5) * 0.05, z), b = V(xb, yb + h + (r() - 0.5) * 0.05, zb);
          const m = a.clone().lerp(b, 0.5).add(V(0, -0.03, 0));
          geosRail.push(taperTube([a, m, b], () => 0.055, 10, 8));
          if (h > 1) geosSnow.push(taperTube([a.clone().add(V(0, 0.05, 0)), m.clone().add(V(0, 0.055, 0)), b.clone().add(V(0, 0.05, 0))], (t) => 0.045 * Math.sin(Math.PI * clamp(t * 1.1 - 0.05, 0, 1)) + 0.004, 12, 7));
        }
      }
    }
  }
  g.add(mesh(merge(geosRail), logMat)); g.add(mesh(merge(geosSnow), M.snow));
  // wreath on the gate post
  const wr = makeWreath(M, 0.24, 21); wr.position.set(side > 0 ? -W / 2 - 0.1 : W / 2 + 0.1, toWorld(-W / 2, 0) + 1.0, 0.55); wr.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(wr);
  // hay bale and trough
  const hy = toWorld(1.6, 1.4);
  const bale = mesh(RB(1.1, 0.5, 0.55, 0.06, 3), M.hay); bale.position.set(1.6, hy + 0.2, 1.6); bale.rotation.y = 0.4; g.add(bale);
  for (const dx of [-0.25, 0.25]) { const tw = mesh(new THREE.TorusGeometry(0.29, 0.006, 6, 30), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.9 })); tw.position.copy(bale.position); tw.rotation.y = 0.4 + Math.PI / 2; tw.translateZ(dx); tw.scale.set(1, 0.95, 1.95 / 1.0 * 0.5); g.add(tw); }
  const bs = snowCap(1.1, 0.55, 0.07, 3, M); bs.position.copy(bale.position).add(V(0, 0.25, 0)); bs.rotation.y = 0.4; g.add(bs);
  const ty = toWorld(-1.2, -1.6);
  const trough = new THREE.Group(); trough.position.set(-1.2, ty, -1.8); trough.rotation.y = -0.2; g.add(trough);
  add(trough, RB(1.6, 0.06, 0.5, 0.01), M.plank, 0, 0.4, 0);
  for (const sz of [-1, 1]) add(trough, RB(1.6, 0.28, 0.05, 0.01), M.plank, 0, 0.55, sz * 0.25);
  for (const sx of [-1, 1]) { add(trough, RB(0.05, 0.3, 0.5, 0.01), M.plank, sx * 0.78, 0.55, 0); add(trough, RB(0.08, 0.42, 0.08, 0.01), M.timber, sx * 0.7, 0.2, 0.2); add(trough, RB(0.08, 0.42, 0.08, 0.01), M.timber, sx * 0.7, 0.2, -0.2); }
  const hayIn = mesh(lumpy(new THREE.SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0.05, 20, 4), M.hay); hayIn.scale.set(2.4, 0.5, 0.75); hayIn.position.y = 0.6; trough.add(hayIn);
  // reindeer
  const p1 = g.localToWorld(V(0.6, 0, -0.2)); p1.y = heightAt(p1.x, p1.z);
  const p2 = g.localToWorld(V(-1.0, 0, 1.4)); p2.y = heightAt(p2.x, p2.z);
  ctx.reindeer = [buildReindeer(ctx, p1, yaw + (side > 0 ? -2.1 : 2.1), { seed: 3, graze: true })];
  ctx.reindeer.push(buildReindeer(ctx, p2, yaw + (side > 0 ? -1.2 : 1.2) + 0.4, { seed: 8, graze: false }));
  return g;
}

// ---------------------------------------------------------------- bridge over the frozen stream
export const BRIDGE_HALF = 6.2; // metres either side of the stream crossing
export function bridgeLift(u) {
  const d = (u - STREAM_U) * LEN; // metres along the lane from the crossing
  const t = clamp((d + BRIDGE_HALF) / (2 * BRIDGE_HALF), 0, 1);
  if (t <= 0 || t >= 1) return 0;
  return 0.12 + Math.sin(Math.PI * t) * 0.42;
}
export function buildBridge(ctx) {
  const { M, scene, reactor } = ctx;
  const g = new THREE.Group(); scene.add(g);
  const r = rng(12);
  const N = 52, half = BRIDGE_HALF;
  const deckPts = [], leftRail = [], rightRail = [];
  const plankGeo = RB(2.7, 0.06, 0.2, 0.012, 2);
  const planks = [];
  for (let i = 0; i <= N; i++) {
    const d = -half + i / N * 2 * half, u = STREAM_U + d / LEN;
    const f = frameAt(u);
    const y = pathY(u) + bridgeLift(u) + (i === 0 || i === N ? 0.1 : 0);
    const p = f.p.clone(); p.y = y;
    deckPts.push(p);
    const pl = mesh(plankGeo, M.plank); pl.position.copy(p).add(V(0, -0.03, 0)); pl.lookAt(p.clone().add(f.t)); pl.rotateX(-Math.atan2(bridgeLift(u + 0.001) - bridgeLift(u), 0.001 * LEN)); pl.rotateZ((r() - 0.5) * 0.02); pl.position.y += (r() - 0.5) * 0.008; pl.translateX((r() - 0.5) * 0.05);
    g.add(pl); planks.push(pl);
    leftRail.push(p.clone().addScaledVector(f.right, -1.35)); rightRail.push(p.clone().addScaledVector(f.right, 1.35));
  }
  // stringers under the deck
  for (const off of [-1.1, 0, 1.1]) {
    const pts = deckPts.filter((_, i) => i % 4 === 0).map((p, k) => { const f = frameAt(STREAM_U + (-half + k * 4 / N * 2 * half) / LEN); return p.clone().addScaledVector(f.right, off).add(V(0, -0.17, 0)); });
    g.add(mesh(taperTube(pts, () => 0.09, 40, 8), M.timber));
  }
  // piles in the stream
  const mid = frameAt(STREAM_U);
  for (const off of [-1.1, 1.1]) for (const dd of [-1.6, 1.6]) {
    const p = frameAt(STREAM_U + dd / LEN).p.clone().addScaledVector(mid.right, off);
    const top = pathY(STREAM_U) + bridgeLift(STREAM_U + dd / LEN) - 0.2, bot = heightAt(p.x, p.z) - 0.3;
    const pile = mesh(lumpy(new THREE.CylinderGeometry(0.13, 0.15, top - bot, 12, 6), 0.012, 8, off * 3 + dd), M.timber); pile.position.set(p.x, (top + bot) / 2, p.z); g.add(pile);
  }
  // posts and rails with garland and lights
  const railGeo = [], snowGeo = [];
  const postIdx = []; for (let i = 0; i <= N; i += 6) postIdx.push(i);
  const garlandBulbs = [];
  for (const [rail, sgn] of [[leftRail, -1], [rightRail, 1]]) {
    const tops = [];
    for (const i of postIdx) {
      const p = rail[i]; const post = mesh(RB(0.12, 1.15, 0.12, 0.015), M.timber); post.position.copy(p).add(V(0, 0.5, 0)); g.add(post);
      const cap = mesh(new THREE.ConeGeometry(0.1, 0.1, 4), M.timber); cap.position.copy(p).add(V(0, 1.12, 0)); cap.rotation.y = Math.PI / 4; g.add(cap);
      const sc = snowCap(0.17, 0.17, 0.07, i, M); sc.position.copy(p).add(V(0, 1.16, 0)); g.add(sc);
      tops.push(p.clone().add(V(0, 1.0, 0)));
    }
    railGeo.push(taperTube(tops, () => 0.045, 80, 8));
    snowGeo.push(taperTube(tops.map((q) => q.clone().add(V(0, 0.05, 0))), (t) => 0.035 + 0.01 * Math.sin(t * 40), 120, 7));
    const mid2 = rail.map((q) => q.clone().add(V(0, 0.48, 0))).filter((_, i) => i % 2 === 0);
    railGeo.push(taperTube(mid2, () => 0.035, 80, 7));
    // garland swags between posts
    for (let k = 0; k < tops.length - 1; k++) {
      const a = tops[k], b = tops[k + 1];
      const pts = []; for (let j = 0; j <= 12; j++) { const t = j / 12; pts.push(a.clone().lerp(b, t).add(V(0, -Math.sin(Math.PI * t) * 0.22, 0))); }
      garlandBulbs.push(...pts.filter((_, j) => j % 2 === 1).map((p) => p.clone().add(V(0, -0.04, 0))));
      g.add(garland(M, pts, 0.07, k * 7 + (sgn > 0 ? 100 : 0)));
    }
  }
  g.add(mesh(merge(railGeo), M.timber)); g.add(mesh(merge(snowGeo), M.snow));
  // snow drifted along the deck edges
  for (const off of [-1.25, 1.25]) {
    const pts = deckPts.map((p, i) => { const f = frameAt(STREAM_U + (-half + i / N * 2 * half) / LEN); return p.clone().addScaledVector(f.right, off).add(V(0, 0.0, 0)); });
    g.add(mesh(lumpy(taperTube(pts, (t) => 0.1 + 0.04 * Math.sin(t * 50), 120, 8), 0.02, 9, off > 0 ? 3 : 4), M.snow));
  }
  // garland bulbs
  const bg = new THREE.SphereGeometry(0.02, 10, 8);
  const im = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), garlandBulbs.length);
  const o = new THREE.Object3D();
  garlandBulbs.forEach((p, i) => { o.position.copy(p); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  g.add(im);
  const c = new THREE.Color(), warm = new THREE.Color(1, 0.62, 0.25);
  const setL = (lv, t) => { garlandBulbs.forEach((p, i) => { const on = clamp(lv * 1.4 - (i / garlandBulbs.length) * 0.4, 0, 1); c.copy(warm).multiplyScalar(0.04 + on * (2.4 + 0.4 * Math.sin(t * 2.4 + i))); im.setColorAt(i, c); }); im.instanceColor.needsUpdate = true; };
  setL(0, 0);
  reactor.add(frameAt(STREAM_U).p.clone().add(V(0, 1.2, 0)), { radius: 4, latch: true, rise: 0.9, update: setL });
  // ice ribbon along the stream bed
  const iceG = new THREE.PlaneGeometry(150, 6.4, 300, 8); iceG.rotateX(-Math.PI / 2);
  const ip = iceG.attributes.position;
  for (let i = 0; i < ip.count; i++) {
    const x = ip.getX(i) + mid.p.x, w = ip.getZ(i);
    const zc = -streamDist(x, 0);
    const z = zc + w;
    ip.setXYZ(i, x, heightAt(x, zc) + 0.16, z);
  }
  iceG.computeVertexNormals();
  const uv = iceG.attributes.uv; for (let i = 0; i < ip.count; i++) uv.setXY(i, ip.getX(i) / 6, ip.getZ(i) / 6);
  const ice = mesh(iceG, M.ice, false, true); scene.add(ice);
  // rocks and frozen reeds along the banks
  const rockG = [], rockSnow = [], reeds = [];
  for (let i = 0; i < 70; i++) {
    const x = mid.p.x + (r() - 0.5) * 70, sideB = r() < 0.5 ? -1 : 1;
    const zc = -streamDist(x, 0), z = zc + sideB * (2.0 + r() * 1.4);
    const [, dd] = nearest(x, z); if (Math.abs(dd) < 1.8 || rinkDist(x, z) < 1.25) continue;
    const s = 0.15 + Math.pow(r(), 2) * 0.55;
    const y = heightAt(x, z);
    const rg = lumpy(lumpy(new THREE.IcosahedronGeometry(s, 4), s * 0.3, 1.6 / s, i), s * 0.08, 6 / s, i + 3); rg.scale(1 + r() * 0.4, 0.55 + r() * 0.3, 1 + r() * 0.4); rg.rotateY(r() * 6); rg.translate(x, y + s * 0.15, z); rockG.push(rg);
    const sg = lumpy(new THREE.SphereGeometry(s * 0.8, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), s * 0.1, 4 / s, i + 50); sg.scale(1, 0.35, 1); sg.translate(x, y + s * 0.42, z); rockSnow.push(sg);
    if (r() < 0.6) for (let k = 0; k < 5; k++) { const rx = x + (r() - 0.5) * 0.8, rz = z + (r() - 0.5) * 0.5, h = 0.5 + r() * 0.7, ry = heightAt(rx, rz); reeds.push(taperTube([V(rx, ry - 0.1, rz), V(rx + (r() - 0.5) * 0.1, ry + h * 0.6, rz), V(rx + (r() - 0.5) * 0.2, ry + h, rz + (r() - 0.5) * 0.1)], (t) => 0.008 * (1 - t * 0.6), 6, 4)); if (r() < 0.5) { const hd = new THREE.CapsuleGeometry(0.018, 0.1, 3, 6); hd.translate(rx, ry + h * 0.85, rz); reeds.push(hd); } }
  }
  scene.add(mesh(merge(rockG), M.stoneDark), mesh(merge(rockSnow), M.snow), mesh(merge(reeds), new THREE.MeshStandardMaterial({ color: 0x6a5232, roughness: 0.85 })));
  return g;
}

// garland: a fat rope of instanced needle sprays along a curve
export function garland(M, pts, R = 0.07, seed = 1) {
  const r = rng(seed);
  const c = new THREE.CatmullRomCurve3(pts); const L = c.getLength();
  const n = Math.round(L * 260);
  const ng = new THREE.CylinderGeometry(0.0015, 0.004, 1, 3); ng.translate(0, 0.5, 0);
  const im = new THREE.InstancedMesh(ng, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), n);
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const t = r(); const p = c.getPointAt(t), tg = c.getTangentAt(t);
    const rnd = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    const out = rnd.clone().sub(tg.clone().multiplyScalar(rnd.dot(tg))).normalize();
    o.position.copy(p).addScaledVector(out, R * 0.2);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out.clone().addScaledVector(tg, 0.6).normalize());
    o.scale.set(1, R * (0.9 + r() * 0.7), 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, col.setRGB(0.05 + r() * 0.04, 0.15 + r() * 0.1, 0.07 + r() * 0.03));
  }
  im.castShadow = true;
  const g = new THREE.Group(); g.add(im);
  g.add(mesh(new THREE.TubeGeometry(c, Math.round(L * 10), R * 0.35, 6, false), new THREE.MeshStandardMaterial({ color: 0x0c2414, roughness: 0.9 })));
  return g;
}

// ---------------------------------------------------------------- Santa's sleigh
export function buildSleigh(ctx, u, side) {
  const { M, scene, reactor, lights } = ctx;
  const f = frameAt(u);
  const pos = f.p.clone().addScaledVector(f.right, side); pos.y = heightAt(pos.x, pos.z) - 0.05;
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  g.rotation.y = Math.atan2(f.t.x, f.t.z) + (side < 0 ? 0.55 : -0.55) + Math.PI;
  // side panel profile (x = along sleigh, +x forward)
  const s = new THREE.Shape();
  s.moveTo(-1.05, 0.38);
  s.bezierCurveTo(-1.18, 0.7, -1.2, 1.15, -1.05, 1.42);
  s.bezierCurveTo(-0.95, 1.55, -0.78, 1.5, -0.72, 1.35);
  s.bezierCurveTo(-0.6, 1.05, -0.35, 0.92, -0.05, 0.92);
  s.bezierCurveTo(0.35, 0.92, 0.6, 0.98, 0.78, 1.2);
  s.bezierCurveTo(0.9, 1.38, 1.12, 1.45, 1.18, 1.3);
  s.bezierCurveTo(1.24, 1.12, 1.05, 1.05, 0.98, 1.15);
  s.bezierCurveTo(0.95, 0.85, 0.95, 0.55, 0.82, 0.38);
  s.lineTo(-1.05, 0.38);
  const ext = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 24 });
  const uvA = ext.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 0.6, uvA.getY(i) * 0.6);
  const W = 0.62;
  for (const sz of [-1, 1]) { const p = mesh(ext, M.paintRed); p.rotation.y = 0; p.position.z = sz * W - 0.025; g.add(p);
    // gold scroll trim following the top edge
    const pts = s.getSpacedPoints(160).slice(0, 118).map((q) => V(q.x, q.y, sz * (W + 0.035)));
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.014, 8, false), M.gold));
    // painted gold swirl on the panel
    const sw = []; for (let k = 0; k <= 50; k++) { const a = k / 50 * Math.PI * 3; const rr = 0.18 * (1 - k / 60); sw.push(V(-0.1 + Math.cos(a) * rr * 1.6, 0.66 + Math.sin(a) * rr, sz * (W + 0.03))); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sw), 120, 0.008, 6, false), M.goldLeaf));
  }
  // floor, front dash and back
  add(g, RB(1.9, 0.05, 2 * W, 0.01), M.plank, -0.1, 0.42, 0);
  add(g, RB(0.06, 0.6, 2 * W, 0.02), M.paintRed, 0.88, 0.75, 0);
  add(g, RB(0.06, 0.95, 2 * W, 0.02), M.paintRed, -1.08, 0.88, 0);
  // seats: velvet cushions
  add(g, RB(0.6, 0.16, 2 * W - 0.04, 0.06, 4), M.velvetRed, -0.72, 0.72, 0);
  add(g, RB(0.14, 0.6, 2 * W - 0.06, 0.06, 4), M.velvetRed, -0.98, 1.05, 0);
  add(g, RB(0.5, 0.14, 2 * W - 0.04, 0.06, 4), M.velvetRed, 0.25, 0.62, 0);
  // runners
  for (const sz of [-1, 1]) {
    const rp = [V(-1.25, 0.06, 0), V(-0.6, 0.04, 0), V(0.4, 0.04, 0), V(1.0, 0.08, 0), V(1.3, 0.3, 0), V(1.38, 0.62, 0), V(1.28, 0.8, 0), V(1.12, 0.74, 0), V(1.12, 0.6, 0), V(1.22, 0.58, 0)].map((q) => q.setZ(sz * (W - 0.05)));
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 120, 0.03, 10, false), M.gold));
    const back = [V(-1.25, 0.06, 0), V(-1.38, 0.1, 0), V(-1.42, 0.2, 0), V(-1.34, 0.26, 0)].map((q) => q.setZ(sz * (W - 0.05)));
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(back), 30, 0.03, 10, false), M.gold));
    for (const x of [-0.85, -0.2, 0.5]) add(g, new THREE.CylinderGeometry(0.022, 0.022, 0.36, 10), M.gold, x, 0.22, sz * (W - 0.05));
    // strap of sleigh bells
    const strap = []; for (let k = 0; k <= 10; k++) { const t = k / 10; strap.push(V(-0.8 + t * 1.5, 0.98 - Math.sin(Math.PI * t) * 0.12 - t * 0.0, sz * (W + 0.07))); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strap), 40, 0.018, 6, false), M.leather));
  }
  const bells = [];
  for (const sz of [-1, 1]) for (let k = 1; k < 10; k += 2) {
    const t = k / 10; const b = new THREE.Group(); b.position.set(-0.8 + t * 1.5, 0.96 - Math.sin(Math.PI * t) * 0.12, sz * (W + 0.08)); g.add(b);
    add(b, new THREE.SphereGeometry(0.04, 18, 12), M.gold, 0, -0.04, 0); add(b, new THREE.BoxGeometry(0.08, 0.005, 0.014), M.paintBlack, 0, -0.05, sz * 0.03);
    bells.push(b);
  }
  // sack of toys
  const sack = new THREE.Group(); sack.position.set(-0.6, 0.78, 0); g.add(sack);
  const sackBody = mesh(lumpy(new THREE.SphereGeometry(0.5, 48, 32), 0.06, 5, 7), M.sackRed); sackBody.scale.set(0.95, 1.1, 0.95); sackBody.position.y = 0.42; sack.add(sackBody);
  const neckS = mesh(lumpy(new THREE.CylinderGeometry(0.22, 0.32, 0.25, 24, 4, true), 0.04, 8, 2), M.sackRed); neckS.position.y = 0.95; sack.add(neckS);
  const tie = mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 30), M.goldLeaf); tie.rotation.x = Math.PI / 2; tie.position.y = 0.86; sack.add(tie);
  const kinds = ['stars', 'plaid', 'dots'];
  for (let i = 0; i < 3; i++) { const pt = giftPaper(kinds[i], 40 + i); const bx = mesh(RB(0.22, 0.22, 0.2, 0.01), new THREE.MeshPhysicalMaterial({ map: pt, roughness: 0.5, clearcoat: 0.3 })); bx.position.set((i - 1) * 0.14, 1.12 + (i % 2) * 0.06, (i - 1) * 0.05); bx.rotation.set(0.3 * (i - 1), i, 0.2); sack.add(bx); const bw = makeBow(M.goldLeaf, 0.09); bw.rotation.x = -Math.PI / 2; bw.position.copy(bx.position).add(V(0, 0.12, 0)); sack.add(bw); }
  const caneP = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; caneP.push(V(0.12 + Math.cos(a) * 0.07, 1.42 + Math.sin(a) * 0.07, -0.1)); }
  sack.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.19, 0.95, -0.1), V(0.19, 1.42, -0.1), ...caneP.slice(1)]), 40, 0.025, 12, false), M.candy));
  // plaid blanket draped over the front seat
  const pl = giftPaper('plaid', 3); pl.repeat.set(2, 2);
  const blanket = new THREE.PlaneGeometry(0.75, 1.4, 20, 30); const bp = blanket.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i); const over = Math.max(0, Math.abs(y) - 0.55); bp.setXYZ(i, x, y - Math.sign(y) * over * 0.2, -over * 1.4 + Math.sin(x * 20 + y * 6) * 0.012); }
  blanket.computeVertexNormals(); blanket.rotateX(-Math.PI / 2); blanket.rotateY(Math.PI / 2);
  const bk = mesh(blanket, new THREE.MeshPhysicalMaterial({ map: pl, roughness: 0.9, sheen: 0.8, sheenColor: new THREE.Color(1, 0.6, 0.5), side: THREE.DoubleSide, normalMap: M.tex.cloth.normalMap })); bk.position.set(0.25, 0.71, 0); g.add(bk);
  // lantern on a curled post at the front
  const lp = [V(0.86, 1.0, W - 0.05), V(0.9, 1.5, W - 0.05), V(0.98, 1.68, W - 0.05), V(1.12, 1.66, W - 0.05)];
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lp), 30, 0.015, 8, false), M.gold));
  const lb = lanternBody(M, { h: 0.24, r: 0.07, seed: 61 }); lb.position.set(1.12, 1.62 - lb.userData.top, W - 0.05); g.add(lb);
  const cd = candle(M, { h: 0.055, r: 0.016 }); cd.position.copy(lb.position).add(V(0, lb.userData.y0, 0)); g.add(cd);
  const gl = glowSprite(0xffa050, 0.7, 1.1); gl.position.copy(cd.position).add(V(0, 0.07, 0)); g.add(gl);
  const L = new THREE.PointLight(0xffa860, 0, 8, 2); L.position.copy(gl.position).add(V(0.35, -0.45, 0.3)); g.add(L); lights.push(L);
  cd.userData.flame.scale.setScalar(0.001); gl.material.opacity = 0;
  // snow dusting on the seat edges and runners
  const sd = snowCap(0.6, 2 * W, 0.05, 4, M); sd.position.set(0.25, 0.7, 0); sd.scale.y = 0.03; g.add(sd);
  const sd2 = snowCap(0.22, 2 * W, 0.06, 5, M); sd2.position.set(-1.08, 1.36, 0); g.add(sd2);
  const wr = makeWreath(M, 0.2, 71); wr.position.set(-1.12, 1.0, 0); wr.rotation.y = -Math.PI / 2; g.add(wr);
  reactor.add(g.localToWorld(V(0, 1.0, 0)), { radius: 1.4, latch: true, rise: 2.0, update: (lv, t) => {
    cd.userData.flame.scale.setScalar(Math.max(0.001, lv)); cd.userData.flame.material.uniforms.uTime.value = t;
    gl.material.opacity = lv * 0.7; L.intensity = lv * (2.2 + 0.2 * Math.sin(t * 13)); lb.userData.frostMat.emissiveIntensity = lv * 0.3;
  } });
  reactor.add(g.localToWorld(V(0, 1.0, 0)), { radius: 1.4, rise: 3, fall: 0.8, update: (lv, t) => {
    bells.forEach((b, i) => { b.rotation.x = Math.sin(t * 11 + i) * 0.35 * lv; b.rotation.z = Math.cos(t * 9 + i * 1.3) * 0.3 * lv; });
    sack.rotation.z = Math.sin(t * 5) * 0.03 * lv; sack.scale.y = 1 + Math.max(0, Math.sin(t * 5)) * 0.03 * lv;
  } });
  return g;
}
