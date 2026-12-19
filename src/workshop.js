// Santa's workshop at the end of the lane. Local frame: origin at the foot of the front door,
// +z faces the lane. The arched double doors swing open as you arrive, spilling warm light.
import * as THREE from 'three';
import { RB, lathe, mesh, add, tube, taperTube, lumpy, signTex, V } from './kit.js';
import { rng, merge, boxUV, clamp } from './util.js';
import { snowCap, icicles, makeWreath } from './props.js';
import { lanternBody, candle, glowSprite, makeBow, hollySprig } from './lantern.js';
import { garland } from './props2.js';
import { roomGlow, stainedGlassFan } from './textures.js';
import { heightAt } from './terrain.js';

const BULBS = [0xff2a1a, 0x18ff50, 0xffb020, 0x2a6cff, 0xfff0d0];

function wbox(w, h, d, s = 1) { return boxUV(new THREE.BoxGeometry(w, h, d), s); }

// snow slab on a roof plane, with a rounded lumpy overhang along the eave
function roofSnow(M, w, len, seed) {
  const g = new THREE.Group();
  const slab = mesh(lumpy(new THREE.BoxGeometry(w, 0.32, len, Math.round(w * 4), 2, Math.round(len * 4)), 0.05, 2.5, seed), M.snow); slab.position.y = 0.16; g.add(slab);
  const pts = []; for (let i = 0; i <= 40; i++) pts.push(V(-w / 2 + i / 40 * w, 0.12, len / 2));
  const roll = mesh(lumpy(taperTube(pts, (t) => 0.2 + 0.05 * Math.sin(t * 37 + seed) + 0.03 * Math.sin(t * 91), 120, 12), 0.04, 6, seed + 1), M.snow); g.add(roll);
  return g;
}

function windowUnit(M, w, h, { arch = true, glowTex, wreath = false, seed = 1, box = true, surround = true } = {}) {
  const g = new THREE.Group();
  const frameM = M.paintCream;
  const glow = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(1.9, 1.5, 1.1), toneMapped: true });
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, h - (arch ? w / 2 : 0));
  if (arch) shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); else shape.lineTo(-w / 2, h);
  shape.lineTo(-w / 2, 0);
  const sg = new THREE.ShapeGeometry(shape, 24);
  const uv = sg.attributes.uv, p = sg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  const pane = mesh(sg, glow, false, false); pane.position.z = -0.02; g.add(pane);
  // frame: outline extruded
  const outer = new THREE.Shape(shape.getPoints(48).map((q) => new THREE.Vector2(q.x * (1 + 0.16 / w), q.y * (1 + 0.1 / h) - 0.05)));
  outer.holes.push(new THREE.Path(shape.getPoints(48)));
  const fr = mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), frameM); fr.position.z = -0.06; g.add(fr);
  // a dressed-stone arch with a keystone over the window (the brick wall needs a head over each opening)
  if (M.stone && surround) {
    const R = w / 2 + 0.17, cyA = h - (arch ? w / 2 : 0) - 0.05, nV = arch ? 9 : 1;
    if (arch) for (let i = 0; i < nV; i++) {
      const a0 = i / nV * Math.PI, a1 = (i + 1) / nV * Math.PI, am = (a0 + a1) / 2, key = i === (nV - 1) / 2;
      const v = mesh(RB(key ? 0.26 : 0.2, (a1 - a0) * R * 0.94 * (key ? 1.25 : 1), key ? 0.2 : 0.14, 0.015), key ? M.stone : M.stoneDark);
      v.position.set(Math.cos(am) * (R + (key ? 0.03 : 0)), cyA + Math.sin(am) * (R + (key ? 0.03 : 0)), 0.02); v.rotation.z = am - Math.PI / 2; g.add(v);
    } else { add(g, RB(w + 0.5, 0.2, 0.14, 0.015), M.stoneDark, 0, h + 0.05, 0.02); add(g, RB(0.24, 0.3, 0.18, 0.015), M.stone, 0, h + 0.07, 0.05); }
  }
  // mullions (glazing bars)
  const mull = new THREE.BoxGeometry(0.035, h, 0.05); const tr = new THREE.BoxGeometry(w, 0.035, 0.05);
  add(g, mull, frameM, 0, h / 2, 0.0);
  for (let i = 1; i < 4; i++) add(g, tr, frameM, 0, h * i / 4, 0.0);
  // sill with snow
  add(g, RB(w + 0.35, 0.08, 0.28, 0.02), frameM, 0, -0.06, 0.08);
  const sn = snowCap(w + 0.3, 0.26, 0.09, seed, M); sn.position.set(0, -0.02, 0.09); g.add(sn);
  if (box) {
    add(g, RB(w + 0.1, 0.26, 0.26, 0.02), M.sidingGreen, 0, -0.26, 0.2);
    const gp = []; for (let i = 0; i <= 8; i++) gp.push(V(-w / 2 + i / 8 * w, -0.12 + Math.sin(i * 2) * 0.02, 0.24));
    g.add(garland(M, gp, 0.08, seed + 5));
  }
  if (wreath) { const wr = makeWreath(M, Math.min(0.3, w * 0.28), seed); wr.position.set(0, h * 0.55, 0.08); g.add(wr); }
  return g;
}

function bulbString(group, pts, cols, n, offset = 0) {
  const c = new THREE.CatmullRomCurve3(pts);
  const bulbGeo = lathe([[0, 0], [0.03, 0.012], [0.042, 0.05], [0.035, 0.085], [0.016, 0.105], [0, 0.11]], 12); bulbGeo.rotateX(Math.PI);
  const im = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n);
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { o.position.copy(c.getPointAt((i + 0.5) / n)); o.rotation.set(0, 0, Math.sin(i * 2.3) * 0.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(cols[(i + offset) % cols.length]).multiplyScalar(2.4)); }
  group.add(im);
  group.add(mesh(new THREE.TubeGeometry(c, n * 3, 0.008, 4, false), new THREE.MeshStandardMaterial({ color: 0x0a160c, roughness: 0.6 }), false));
  return im;
}

export function buildWorkshop(ctx, origin) {
  const { M, scene, anim, lights } = ctx;
  const g = new THREE.Group(); g.position.copy(origin); scene.add(g);
  const r = rng(99);
  const glowT = [0, 1, 2, 3].map((i) => roomGlow({ seed: 191 + i, curtain: i % 2 ? '#1d4a30' : '#7a1a1a' }));
  const stoneR = (rx, ry) => { const m = M.stone.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { m[k] = M.stone[k].clone(); m[k].repeat.set(rx, ry); m[k].needsUpdate = true; } return m; };
  const sidingR = (rx, ry) => { const m = M.siding.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { m[k] = M.siding[k].clone(); m[k].repeat.set(rx, ry); m[k].needsUpdate = true; } return m; };
  const brickR = (rx, ry) => { const m = M.brickRed.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { m[k] = M.brickRed[k].clone(); m[k].repeat.set(rx, ry); m[k].needsUpdate = true; } return m; };
  const st = stoneR(0.33, 0.33), sd = brickR(0.444, 0.444);

  // ---- main hall: 20 wide, 12 deep, walls 6 high (1.4 m stone plinth)
  const HW = 20, HD = 12, WH = 7.8;
  const EW = 7.6, ED = 2.4, EH = 9.4, EGH = 4.4; // the projecting entrance
  // walls are separate slabs so the hall is hollow, with an opening behind the entrance porch
  const T = 0.3, GAP = 3.2;
  // the stone plinth juts 10 cm outward only, never into the room
  const slab = (w, d, x, z, ox, oz) => { add(g, wbox(w + Math.abs(ox) * 2, 1.4, d + Math.abs(oz) * 2), st, x + ox, 0.5, z + oz); add(g, wbox(w - 0.02, WH - 1.4, d), sd, x, 1.4 + (WH - 1.4) / 2 - 0.2, z); };
  slab(HW, T, 0, -HD + T / 2, 0, -0.1);
  for (const sx of [-1, 1]) { slab(T, HD, sx * (HW / 2 - T / 2), -HD / 2, sx * 0.1, 0); slab(HW / 2 - GAP, T, sx * (GAP + (HW / 2 - GAP) / 2), -T / 2, 0, 0.1); }
  // over the opening, a lintel of siding up to the roof
  add(g, wbox(GAP * 2, WH - 5.4, T), sd, 0, 5.4 + (WH - 5.4) / 2 - 0.2, -T / 2);
  // gable ends
  const gab = new THREE.Shape(); gab.moveTo(-HD / 2, 0); gab.lineTo(HD / 2, 0); gab.lineTo(0, 4.6); gab.lineTo(-HD / 2, 0);
  for (const sx of [-1, 1]) { const gg = boxUV(new THREE.ExtrudeGeometry(gab, { depth: 0.3, bevelEnabled: false })); const gm = mesh(gg, sd); gm.rotation.y = Math.PI / 2; gm.position.set(sx * (HW / 2 - 0.2) - 0.15 * (sx > 0 ? 1 : -1) + (sx > 0 ? 0 : 0.3), WH - 0.2, -HD / 2); g.add(gm); }
  // corner boards
  // dressed-stone quoins at the corners, alternating long and short so they tooth into the brick
  const quoins = (x, z, sx, sz, y0, y1) => { const n = Math.floor((y1 - y0) / 0.42); for (let k = 0; k < n; k++) { const long = k % 2 === 0, y = y0 + (k + 0.5) * (y1 - y0) / n;
    const L1 = long ? 0.62 : 0.38, L2 = long ? 0.38 : 0.62, hh = (y1 - y0) / n - 0.035, m = k % 3 === 1 ? M.stoneDark : M.stone;
    add(g, RB(L1, hh, 0.16, 0.02), m, x - sx * L1 / 2 + sx * 0.11, y, z + sz * 0.03);
    add(g, RB(0.16, hh, L2, 0.02), m, x + sx * 0.03, y, z - sz * L2 / 2 + sz * 0.11); } };
  for (const sx of [-1, 1]) { quoins(sx * HW / 2, 0.0, sx, 1, 1.25, WH - 0.25); quoins(sx * HW / 2, -HD, sx, -1, 1.25, WH - 0.25); quoins(sx * EW / 2, ED, sx, 1, 1.25, EH - 0.3); }
  // a projecting stone band between the floors and a dentil cornice under the front eave
  for (const sx of [-1, 1]) {
    const x0 = sx * EW / 2, x1 = sx * HW / 2, cx = (x0 + x1) / 2, ww = Math.abs(x1 - x0) + 0.1;
    add(g, RB(ww, 0.2, 0.22, 0.02), M.stone, cx, 3.95, 0.12); add(g, RB(ww, 0.06, 0.28, 0.015), M.stoneDark, cx, 3.83, 0.13);
    add(g, RB(ww, 0.16, 0.2, 0.02), M.paintCream, cx, WH - 0.42, 0.12); add(g, RB(ww, 0.1, 0.34, 0.02), M.paintCream, cx, WH - 0.3, 0.16);
    for (let k = 0; k < Math.floor(ww / 0.2); k++) add(g, new THREE.BoxGeometry(0.09, 0.12, 0.12), M.paintCream, Math.min(x0, x1) + 0.12 + k * 0.2, WH - 0.55, 0.12);
  }
  // main roof planes
  const rise = 4.6, run = HD / 2, slope = Math.atan2(rise, run), rlen = Math.hypot(rise, run) + 1.0;
  for (const sz of [1, -1]) {
    const rp = new THREE.Group(); rp.position.set(0, WH - 0.2 + rise / 2 - 0.1, -HD / 2 + sz * run / 2 + sz * 0.3); rp.rotation.x = sz * slope; g.add(rp);
    const deck = mesh(RB(HW + 1.2, 0.25, rlen, 0.03), M.timber); rp.add(deck);
    // fascia board along the eave
    add(rp, RB(HW + 1.25, 0.32, 0.08, 0.02), M.paintCream, 0, -0.05, rlen / 2);
    const sn = roofSnow(M, HW + 1.3, rlen, 7 + sz); sn.position.y = 0.12; rp.add(sn);
    if (sz > 0) for (const dx of [-7.0, 7.0]) {
      // a dormer standing upright out of the front roof: siding, trim, its own little snowy gable, a lit window
      const dm = new THREE.Group(); dm.position.set(dx, 0.1, -0.2); dm.rotation.x = -slope; rp.add(dm);
      add(dm, wbox(1.6, 1.9, 2.0), sd, 0, 0.75, -0.2);
      const tri = new THREE.Shape(); tri.moveTo(-1.0, 0); tri.lineTo(1.0, 0); tri.lineTo(0, 0.9); tri.closePath();
      const rg = new THREE.ExtrudeGeometry(tri, { depth: 2.2, bevelEnabled: false }); rg.translate(0, 1.7, -1.3); dm.add(mesh(rg, M.timber));
      const ds = snowCap(2.0, 2.3, 0.45, dx > 0 ? 41 : 42, M); ds.position.set(0, 1.95, -0.2); ds.scale.y = 0.7; dm.add(ds);
      add(dm, RB(1.7, 0.1, 0.12, 0.02), M.paintCream, 0, 1.72, 0.85);
      const wu = windowUnit(M, 0.8, 1.15, { glowTex: glowT[dx > 0 ? 3 : 0], seed: 330 + dx, box: false, surround: false }); wu.position.set(0, 0.35, 0.82); dm.add(wu);
      dm.add(icicles(M, V(-0.95, 1.68, 0.92), V(0.95, 1.68, 0.92), 8, 0.35, dx > 0 ? 61 : 62));
    }
  }
  // ridge snow roll
  { const pts = []; for (let i = 0; i <= 30; i++) pts.push(V(-HW / 2 - 0.6 + i / 30 * (HW + 1.2), WH + rise + 0.3, -HD / 2)); g.add(mesh(lumpy(taperTube(pts, () => 0.3, 80, 10), 0.06, 4, 3), M.snow)); }
  // eave icicles and colored bulbs along the front eave (but around the cross gable)
  const eaveY = WH - 0.2 - 0.05, eaveZ = 0.75;
  for (const [x0, x1] of [[-HW / 2 - 0.5, -3.6], [3.6, HW / 2 + 0.5]]) {
    g.add(icicles(M, V(x0, eaveY - 0.1, eaveZ), V(x1, eaveY - 0.1, eaveZ), Math.round((x1 - x0) * 5), 0.65, x0 > 0 ? 3 : 4));
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(x0 + (x1 - x0) * t, eaveY - 0.12 - Math.sin(t * Math.PI * 4) ** 2 * 0.12, eaveZ + 0.06)); }
    bulbString(g, pts, BULBS, Math.round((x1 - x0) * 3.2));
  }
  // ---- projecting entrance with its own gable
  const DW = 3.3, DH = 4.7;
  // front wall with the arched doorway cut out, side walls, stone plinth either side of the door
  {
    const fw = new THREE.Shape(); fw.moveTo(-EW / 2, -0.2); fw.lineTo(EW / 2, -0.2); fw.lineTo(EW / 2, EH - 0.2); fw.lineTo(-EW / 2, EH - 0.2); fw.lineTo(-EW / 2, -0.2);
    const hole = new THREE.Path(); const hw = DW / 2 + 0.02;
    hole.moveTo(-hw, -0.2); hole.lineTo(-hw, DH - hw); hole.absarc(0, DH - hw, hw, Math.PI, 0, true); hole.lineTo(hw, -0.2); hole.lineTo(-hw, -0.2);
    fw.holes.push(hole);
    const fg = boxUV(new THREE.ExtrudeGeometry(fw, { depth: 0.3, bevelEnabled: false, curveSegments: 24 }));
    const fm = mesh(fg, sd); fm.position.z = ED - 0.3; g.add(fm);
    for (const sx of [-1, 1]) {
      add(g, wbox(0.3, EH, ED), sd, sx * (EW / 2 - 0.15), EH / 2 - 0.2, ED / 2);
      const pw = EW / 2 - hw - 0.1;
      add(g, wbox(pw, 1.4, 0.4), st, sx * (hw + 0.1 + pw / 2), 0.5, ED - 0.12);
    }
  }
  const eg = new THREE.Shape(); eg.moveTo(-EW / 2, 0); eg.lineTo(EW / 2, 0); eg.lineTo(0, EGH); eg.lineTo(-EW / 2, 0);
  const egm = mesh(boxUV(new THREE.ExtrudeGeometry(eg, { depth: ED + HD / 2, bevelEnabled: false })), sd); egm.position.set(0, EH - 0.2, -HD / 2); g.add(egm);
  const eslope = Math.atan2(EGH, EW / 2), elen = Math.hypot(EGH, EW / 2) + 0.9;
  for (const sx of [-1, 1]) {
    const rp = new THREE.Group(); rp.position.set(sx * (EW / 4 + 0.25), EH - 0.2 + EGH / 2 - 0.05, ED / 2 - HD / 4 + 0.15); rp.rotation.set(0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0); rp.rotateX(-eslope); g.add(rp);
    rp.add(mesh(RB(ED + HD / 2 + 0.9, 0.25, elen, 0.03), M.timber));
    const sn = roofSnow(M, ED + HD / 2 + 1.0, elen, 20 + sx); sn.position.y = 0.12; rp.add(sn);
    // bargeboard with scalloped trim on the front gable edge
    const a = V(0, EH - 0.2 + EGH + 0.05, ED + 0.45), b = V(sx * (EW / 2 + 0.55), EH - 0.2 - 0.35, ED + 0.45);
    const bb = mesh(RB(0.08, 0.32, a.distanceTo(b), 0.02), M.paintCream); bb.position.copy(a).lerp(b, 0.5); bb.lookAt(b); g.add(bb);
    const lp = []; for (let i = 0; i <= 14; i++) lp.push(a.clone().lerp(b, i / 14).add(V(0, -0.22 - Math.sin(i / 14 * Math.PI * 7) ** 2 * 0.06, 0.08)));
    bulbString(g, lp, BULBS, 22, sx > 0 ? 2 : 0);
    g.add(icicles(M, b.clone().add(V(-sx * 0.2, -0.05, -0.1)), b.clone().add(V(-sx * 0.2, -0.05, -ED - 0.6)), 10, 0.5, 30 + sx));
  }
  // oculus window in the gable
  const ocu = new THREE.Group(); ocu.position.set(0, EH + 1.45, ED + 0.04); g.add(ocu);
  add(ocu, new THREE.CircleGeometry(0.6, 48), new THREE.MeshBasicMaterial({ map: glowT[1], color: new THREE.Color(1.8, 1.4, 1.0) }), 0, 0, 0, 0, 0, 0, false);
  add(ocu, new THREE.TorusGeometry(0.62, 0.07, 12, 48), M.paintCream, 0, 0, 0.03);
  for (let i = 0; i < 4; i++) add(ocu, new THREE.BoxGeometry(1.2, 0.03, 0.04), M.paintCream, 0, 0, 0.03, 0, 0, i * Math.PI / 4);
  const ow = makeWreath(M, 0.75, 81); ow.position.z = 0.1; ocu.add(ow);
  // ---- doorway: stone arch, double doors on hinges, warm room behind
  const archG = new THREE.Group(); archG.position.set(0, 0, ED + 0.02); g.add(archG);
  const vous = 15;
  for (let i = 0; i < vous; i++) {
    const a0 = i / vous * Math.PI, a1 = (i + 1) / vous * Math.PI, am = (a0 + a1) / 2;
    const v = mesh(RB(0.42, (a1 - a0) * (DW / 2 + 0.22) * 0.96, 0.34, 0.03), i === 7 ? M.stone : M.stoneDark);
    v.position.set(Math.cos(am) * (DW / 2 + 0.22), DH - DW / 2 + Math.sin(am) * (DW / 2 + 0.22), 0.06); v.rotation.z = am; archG.add(v);
  }
  for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) { const jb = mesh(RB(0.44, (DH - DW / 2) / 6 * 0.95, 0.34, 0.03), k % 2 ? M.stone : M.stoneDark); jb.position.set(sx * (DW / 2 + 0.22), (k + 0.5) * (DH - DW / 2) / 6, 0.06); archG.add(jb); }
  for (let k = 0; k < 3; k++) { const stp = mesh(RB(DW + 1.6 + k * 0.9, 0.17, 0.9 + k * 0.6, 0.04), M.stoneDark); stp.position.set(0, 0.1 - k * 0.15, ED + 0.45 + k * 0.3); g.add(stp); }
  const stepSnow = snowCap(DW + 2.4, 0.4, 0.06, 4, M); stepSnow.position.set(-1.6, 0.03, ED + 1.4); stepSnow.scale.set(0.9, 0.06, 0.4); g.add(stepSnow);
  // doors
  const doorShape = (sx) => {
    const s = new THREE.Shape(); const hw = DW / 2;
    s.moveTo(0, 0); s.lineTo(sx * hw, 0); s.lineTo(sx * hw, DH - hw); s.lineTo(0, DH - hw);
    s.lineTo(0, 0); return s;
  };
  const doors = [];
  for (const sx of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(sx * DW / 2, 0, ED - 0.05); g.add(hinge);
    const leaf = new THREE.Group(); leaf.position.x = -sx * DW / 2; hinge.add(leaf);
    const dg = new THREE.ExtrudeGeometry(doorShape(sx), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 16 });
    const uv = dg.attributes.uv, p = dg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / DW + 0.5, p.getY(i) / DW);
    const lacquer = M.paintGreen.clone(); lacquer.color = new THREE.Color(0x123d27); lacquer.clearcoat = 1; lacquer.clearcoatRoughness = 0.06;
    leaf.add(mesh(dg, lacquer));
    // carved raised panels with a gilt bead, a small top panel, and a brass kick plate
    const lw = DW / 2, LH = DH - lw;
    for (const [py, ph] of [[0.35 + (LH - 0.9) * 0.55 / 2, (LH - 0.9) * 0.55], [0.35 + (LH - 0.9) * 0.55 + 0.2 + (LH - 0.9) * 0.45 / 2, (LH - 0.9) * 0.45]]) {
      const pnl = mesh(RB(lw - 0.36, ph, 0.05, 0.03), lacquer); pnl.position.set(sx * lw / 2, py, 0.13); leaf.add(pnl);
      for (const [dx, dy, ww, hh] of [[0, ph / 2 + 0.02, lw - 0.3, 0.025], [0, -ph / 2 - 0.02, lw - 0.3, 0.025], [(lw - 0.3) / 2, 0, 0.025, ph + 0.065], [-(lw - 0.3) / 2, 0, 0.025, ph + 0.065]]) add(leaf, RB(ww, hh, 0.03, 0.008), M.goldLeaf, sx * lw / 2 + dx, py + dy, 0.135);
    }
    add(leaf, RB(lw - 0.12, 0.22, 0.02, 0.006), M.brassPolished, sx * lw / 2, 0.14, 0.13);
    // iron strap hinges with fleur ends, studs, ring pull
    for (const y of [0.55, LH - 0.45]) for (let k = 0; k < 3; k++) add(leaf, new THREE.SphereGeometry(0.02, 10, 8), M.brassPolished, sx * (0.12 + k * 0.08), y, 0.13);
    // a brass lion-ring knocker and a long brass pull
    const ring = mesh(new THREE.TorusGeometry(0.1, 0.016, 10, 36), M.brassPolished); ring.position.set(sx * 0.22, 1.7, 0.2); leaf.add(ring);
    add(leaf, new THREE.SphereGeometry(0.07, 20, 14), M.brassPolished, sx * 0.22, 1.82, 0.16);
    add(leaf, new THREE.CylinderGeometry(0.018, 0.018, 0.9, 12), M.brassPolished, sx * 0.1, 1.2, 0.19);
    for (const y of [0.78, 1.62]) add(leaf, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), M.brassPolished, sx * 0.1, y, 0.16, Math.PI / 2, 0, 0);
    const wr = makeWreath(M, 0.42, 90 + sx); wr.position.set(sx * lw / 2, LH - 0.85, 0.2); leaf.add(wr);
    doors.push([hinge, sx]);
  }
  // stained-glass fanlight in the arch above the doors
  {
    const hw = DW / 2, yb = DH - hw;
    const ft = stainedGlassFan({ seed: 401 });
    const fg2 = new THREE.CircleGeometry(hw, 48, 0, Math.PI); const fu = fg2.attributes.uv, fp = fg2.attributes.position; for (let i = 0; i < fp.count; i++) fu.setXY(i, fp.getX(i) / (2 * hw) + 0.5, fp.getY(i) / (2 * hw));
    const fan = mesh(fg2, new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color(1.35, 1.12, 0.85), side: THREE.DoubleSide }), false, false); fan.position.set(0, yb, ED - 0.1); g.add(fan);
    add(g, RB(DW + 0.06, 0.12, 0.2, 0.02), M.goldLeaf, 0, yb, ED - 0.08);
  }
  // porch: white fluted columns wrapped in garland and ribbon under a snowy pediment with a lantern
  {
    const px = DW / 2 + 1.2, pz = ED + 1.55, ph = 4.3;
    for (const sx of [-1, 1]) {
      const col = new THREE.Group(); col.position.set(sx * px, 0.1, pz); g.add(col);
      col.add(mesh(RB(0.62, 0.3, 0.62, 0.04), M.stoneDark));
      const prof = [[0.27, 0.15], [0.27, 0.3], [0.22, 0.36], [0.2, 0.45]]; for (let k = 0; k <= 12; k++) prof.push([0.2 - k * 0.004, 0.45 + k / 12 * (ph - 1.0)]); prof.push([0.21, ph - 0.5], [0.27, ph - 0.38], [0.3, ph - 0.3], [0.3, ph - 0.2], [0, ph - 0.2]);
      const shaft = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 48);
      { const p = shaft.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); if (y > 0.5 && y < ph - 0.6) { const a = Math.atan2(z, x), k = 1 - 0.035 * Math.pow(Math.abs(Math.cos(a * 12)), 6); p.setX(i, x * k); p.setZ(i, z * k); } } shaft.computeVertexNormals(); }
      col.add(mesh(shaft, M.paintWhite));
      // garland spiralling up, a red ribbon spiralling the other way
      const gp = [], rp2 = []; for (let k = 0; k <= 40; k++) { const f = k / 40, a = f * Math.PI * 5; gp.push(V(Math.cos(a) * 0.24, 0.5 + f * (ph - 1.2), Math.sin(a) * 0.24)); rp2.push(V(Math.cos(-a + 1.5) * 0.215, 0.5 + f * (ph - 1.2), Math.sin(-a + 1.5) * 0.215)); }
      col.add(garland(M, gp, 0.07, 160 + sx)); col.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp2), 160, 0.02, 6, false), M.velvetRed));
      const urn = new THREE.Group(); urn.position.set(sx * 0.85, -0.1, 0.2); col.add(urn);
      urn.add(mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.08], [0.15, 0.2], [0.24, 0.42], [0.26, 0.48], [0, 0.48]], 32), M.iron));
      const pt = mesh(lumpy(new THREE.SphereGeometry(0.32, 20, 14), 0.06, 8, sx + 30), M.velvetRed); pt.scale.set(1, 0.7, 1); pt.position.y = 0.62; urn.add(pt);
    }
    // pediment canopy
    const canopy = new THREE.Group(); canopy.position.set(0, ph + 0.05, pz - 0.7); g.add(canopy);
    add(canopy, RB(2 * px + 0.9, 0.3, 2.1, 0.04), M.paintWhite, 0, 0, 0);
    const tri = new THREE.Shape(); tri.moveTo(-px - 0.45, 0); tri.lineTo(px + 0.45, 0); tri.lineTo(0, 1.25); tri.closePath();
    const pg = new THREE.ExtrudeGeometry(tri, { depth: 2.1, bevelEnabled: false }); pg.translate(0, 0.15, -1.05);
    canopy.add(mesh(pg, M.paintWhite));
    const tsn = snowCap(2 * px + 1.0, 2.2, 0.35, 12, M); tsn.position.y = 0.2; tsn.scale.y = 0.6; canopy.add(tsn);
    const pw = makeWreath(M, 0.42, 170); pw.position.set(0, 0.62, 1.06); canopy.add(pw);
    const hl = lanternBody(M, { h: 0.55, r: 0.16, seed: 77 }); hl.position.set(0, -0.2 - hl.userData.top, 0.2); canopy.add(hl); hl.userData.frostMat.emissiveIntensity = 0.9;
    canopy.add(tube([V(0, -0.15, 0.2), V(0, -0.22, 0.2)], 0.01, M.iron, 2, 6));
    const hc = candle(M, { h: 0.12, r: 0.03 }); hc.position.copy(hl.position).add(V(0, hl.userData.y0, 0)); canopy.add(hc);
    const hg = glowSprite(0xffa050, 1.2, 1.0); hg.position.copy(hc.position).add(V(0, 0.15, 0)); canopy.add(hg);
    anim.push((t) => { hc.userData.flame.material.uniforms.uTime.value = t * 0.9 + 3; });
    bulbString(canopy, [V(-px - 0.45, 0.12, 1.1), V(0, 1.33, 1.1), V(px + 0.45, 0.12, 1.1)], BULBS, 26, 3);
  }
  // the sign
  const sgt = signTex(['SANTA’S WORKSHOP'], { w: 2048, h: 320, bg: '#173b28', fg: '#efc867', font: 'bold 150px Georgia' });
  const sgm = new THREE.MeshPhysicalMaterial({ map: sgt.map, bumpMap: sgt.bumpMap, bumpScale: 3, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const board = mesh(RB(4.4, 0.7, 0.1, 0.03), [M.timber, M.timber, M.timber, M.timber, sgm, M.timber]); board.position.set(0, 6.4, ED + 0.16); g.add(board);
  board.material = [M.goldLeaf, M.goldLeaf, M.goldLeaf, M.goldLeaf, sgm, M.timber];
  const bsn = snowCap(4.4, 0.14, 0.08, 5, M); bsn.position.set(0, 6.75, ED + 0.16); g.add(bsn);
  const hs1 = hollySprig(M, 3, 3); hs1.position.set(-2.05, 6.6, ED + 0.24); g.add(hs1);
  const hs2 = hollySprig(M, 3, 4); hs2.position.set(2.05, 6.6, ED + 0.24); hs2.rotation.y = Math.PI; g.add(hs2);
  // garland swag over the door with bows
  { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20, a = t * Math.PI; pts.push(V(-Math.cos(a) * (DW / 2 + 0.55), DH - DW / 2 + Math.sin(a) * (DW / 2 + 0.55) + 0.05, ED + 0.3)); } g.add(garland(M, pts, 0.13, 55)); }
  for (const sx of [-1, 0, 1]) { const b = makeBow(M.velvetRed, 0.32); b.position.set(sx * (DW / 2 + 0.5) * (sx ? 1 : 0), sx ? DH - DW / 2 : DH + 0.6, ED + 0.42); g.add(b); }
  // wall lanterns beside the door
  for (const sx of [-1, 1]) {
    const br = tube([V(sx * 2.7, 2.9, ED + 0.02), V(sx * 2.7, 3.15, ED + 0.3), V(sx * 2.7, 3.15, ED + 0.45)], 0.025, M.iron, 16, 8); g.add(br);
    const lb = lanternBody(M, { h: 0.5, r: 0.15, seed: 70 + sx }); lb.position.set(sx * 2.7, 3.12 - lb.userData.top, ED + 0.45); g.add(lb);
    lb.userData.frostMat.emissiveIntensity = 0.9;
    const cd = candle(M, { h: 0.12, r: 0.03 }); cd.position.copy(lb.position).add(V(0, lb.userData.y0, 0)); g.add(cd);
    const gl = glowSprite(0xffa050, 1.2, 1.0); gl.position.copy(cd.position).add(V(0, 0.14, 0)); g.add(gl);
    anim.push((t) => { cd.userData.flame.material.uniforms.uTime.value = t * 1.1 + sx; });
  }
  const doorL = new THREE.PointLight(0xffa860, 8, 16, 2); doorL.position.set(0, 3.4, ED + 2.6); g.add(doorL); lights.push(doorL);
  // ground floor windows
  const wins = [[-6.3, 1.7, 1.3, 2.1, true], [-3.9 - 0.4, 1.7, 1.1, 2.1, false], [4.3, 1.7, 1.1, 2.1, false], [6.3, 1.7, 1.3, 2.1, true], [-8.6, 1.7, 1.1, 2.1, false], [8.6, 1.7, 1.1, 2.1, false]];
  wins.forEach(([x, y, w, h, wr], i) => { const wu = windowUnit(M, w, h, { glowTex: glowT[i % 4], wreath: wr, seed: 200 + i }); wu.position.set(x, y, 0.1); g.add(wu); });
  // upper windows on the hall
  [-8.6, -6.3, -4.6, 4.6, 6.3, 8.6].forEach((x, i) => { const wu = windowUnit(M, 1.0, 1.65, { glowTex: glowT[(i + 2) % 4], seed: 300 + i, box: true, wreath: i === 1 || i === 4 }); wu.position.set(x, 4.55, 0.1); g.add(wu); });
  [-1.7, 1.7].forEach((x, i) => { const wu = windowUnit(M, 0.9, 1.5, { glowTex: glowT[i], seed: 320 + i, box: true }); wu.position.set(x, 7.45, ED + 0.1); g.add(wu); });
  const winL = [new THREE.PointLight(0xffa050, 4, 9, 2), new THREE.PointLight(0xffa050, 4, 9, 2)];
  winL[0].position.set(-6, 2.6, 1.6); winL[1].position.set(6, 2.6, 1.6); winL.forEach((l) => { g.add(l); lights.push(l); });
  // ---- round tower on the left with a conical snowy roof
  const tw = new THREE.Group(); tw.position.set(-HW / 2 - 1.4, 0, -2.4); g.add(tw);
  const tst = stoneR(1.6, 1.4);
  add(tw, new THREE.CylinderGeometry(2.7, 2.9, 14, 48, 1), tst, 0, 6.5, 0);
  add(tw, new THREE.CylinderGeometry(2.95, 2.95, 0.3, 48), M.stoneDark, 0, 13.55, 0);
  const cone = mesh(new THREE.ConeGeometry(3.4, 6.2, 48, 6), M.timber); cone.position.y = 16.8; tw.add(cone);
  const coneSnow = mesh(lumpy(new THREE.ConeGeometry(3.5, 6.3, 64, 12, true), 0.06, 3, 17), M.snow); coneSnow.position.y = 16.88; tw.add(coneSnow);
  const fin = mesh(lathe([[0.12, 0], [0.08, 0.3], [0.05, 0.9], [0, 1.0]], 16), M.gold); fin.position.y = 19.9; tw.add(fin);
  const ball = mesh(new THREE.SphereGeometry(0.16, 20, 14), M.gold); ball.position.y = 20.2; tw.add(ball);
  tw.add(icicles(M, V(-2.6, 13.4, 1.7), V(2.6, 13.4, 1.7), 16, 0.6, 77));
  for (const [a, y] of [[0.35, 3.2], [-0.15, 6.8], [0.55, 9.4], [0.1, 11.6]]) { const wu = windowUnit(M, 0.8, 1.5, { glowTex: glowT[2], seed: 400 + y, box: false, surround: false }); wu.position.set(Math.sin(a) * 2.78, y, Math.cos(a) * 2.78); wu.rotation.y = a; tw.add(wu); }
  // tower string lights spiralling
  { const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * Math.PI * 2 * 0.9 - 1.6; pts.push(V(Math.sin(a) * 2.95, 13.4 - Math.abs(Math.sin(t * Math.PI * 6)) * 0.25, Math.cos(a) * 2.95)); } bulbString(tw, pts, BULBS, 60, 1); }
  // ---- chimneys and smoke
  const smokes = [];
  for (const [x, z] of [[5.5, -7.8], [-4.5, -4.2]]) {
    add(g, wbox(1.2, 4.2, 1.2), stoneR(0.5, 0.5), x, WH + 3.4, z);
    add(g, RB(1.45, 0.22, 1.45, 0.03), M.stoneDark, x, WH + 5.55, z);
    const cs = snowCap(1.45, 1.45, 0.12, x, M); cs.position.set(x, WH + 5.66, z); g.add(cs);
    smokes.push(V(x, WH + 5.8, z));
  }
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const gg = c.getContext('2d'); for (let i = 0; i < 18; i++) { const x = 64 + (r() - 0.5) * 40, y = 64 + (r() - 0.5) * 40, rr = 20 + r() * 30; const gr = gg.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const puffs = [];
  for (const s of smokes) for (let i = 0; i < 14; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x8b95ab, transparent: true, depthWrite: false, opacity: 0.5 })); g.add(sp); puffs.push([sp, s, i / 14, r()]); }
  anim.push((t) => { for (const [sp, s, ph, rr] of puffs) { const k = (t * 0.05 + ph) % 1; sp.position.set(s.x + k * 5 + Math.sin(t * 0.3 + rr * 9) * 0.4 * k, s.y + k * 7, s.z - k * 1.5); sp.scale.setScalar(0.8 + k * 5); sp.material.opacity = Math.sin(k * Math.PI) * 0.45; sp.material.rotation = rr * 6 + k; } });
  // snow drifts banked against the walls
  for (let i = 0; i < 14; i++) { const x = -HW / 2 + 0.5 + i / 13 * (HW - 1); if (Math.abs(x) < 3.8) continue; const d = mesh(lumpy(new THREE.SphereGeometry(1.0, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0.1, 3, i), M.snow); d.scale.set(1.2, 0.45 + r() * 0.2, 0.7); d.position.set(x, -0.1, 0.4); g.add(d); }
  // seat the building on the terrain: lower slightly so foundations bury in snow
  g.position.y = heightAt(origin.x, origin.z + 3) - 0.08;
  ctx.workshop = {
    setOpen(k, t) {
      const e = k * k * (3 - 2 * k);
      for (const [h, sx] of doors) h.rotation.y = -sx * e * 1.35;
    },
  };
  ctx.workshop.setOpen(0, 0);
  ctx.workshop.group = g; ctx.workshop.ED = ED;
  return g;
}
