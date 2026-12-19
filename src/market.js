// A small Christmas market on the right of the lane, gathered round the hot cocoa cauldron: four
// wooden chalets (ornaments; gingerbread and sweets; hot chocolate; wooden toys), each with plank
// walls, a serving counter under a propped-up shutter, a snowy gable roof with icicles, a string of
// warm bulbs along the eave, a carved sign, garland and bows on the counter, a lantern at the corner,
// a warm glow inside and an elf behind the counter. Small things keep it alive: steam off the
// chocolate pot and smoke from its stovepipe, baubles turning on their threads, the elves at work
// and waving when you come near. Its show: the chalets light up one after another, the bulbs chase,
// the elves wave together, the pot puffs and gold dust drifts through the market.
import * as THREE from 'three';
import { mesh, add, RB, V, signTex, lathe, tube } from './kit.js';
import { besidePath, frameAt, heightAt } from './terrain.js';
import { snowCap, icicles, makeWreath } from './props.js';
import { garland } from './props2.js';
import { lanternBody, candle, glowSprite, makeBow } from './lantern.js';
import { roomGlow } from './textures.js';
import { buildElf } from './elf.js';
import { GOLD, WARM, WHITE, RED, GREEN } from './magic.js';
import { smooth, rng, catenary } from './util.js';

const bump = (s, a, b, e = 0.25) => smooth(a, a + (b - a) * e, s) * (1 - smooth(b - (b - a) * e, b, s));

let PUFF = null;
function puffTex() {
  if (PUFF) return PUFF;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = rng(31);
  for (let i = 0; i < 14; i++) { const x = 64 + (r() - 0.5) * 40, y = 64 + (r() - 0.5) * 40, rr = 18 + r() * 28; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  return (PUFF = new THREE.CanvasTexture(c));
}
function puffs(parent, n, color = 0xeef0f5) {
  return Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, depthWrite: false, opacity: 0 })); parent.add(s); return { s, ph: i / n, seed: i * 1.7 }; });
}

const W = 2.6, D = 1.9, H = 2.2, RIDGE = 3.15;
const SIGNS = { ornaments: ['Christmas Ornaments', 'hand-blown glass'], sweets: ['Gingerbread & Sweets', 'baked this morning'], cocoa: ['Hot Chocolate', 'with marshmallows'], toys: ['Wooden Toys', 'made by the elves'] };

function chalet(ctx, kind, seed) {
  const { M } = ctx;
  const g = new THREE.Group(), r = rng(seed);
  const wallM = M.plank, frame = M.timber;
  add(g, RB(W + 0.34, 0.18, D + 0.34, 0.03), frame, 0, 0.09, 0);
  add(g, RB(W, H, 0.1, 0.02), wallM, 0, H / 2 + 0.18, -D / 2);
  for (const sx of [-1, 1]) add(g, RB(0.1, H, D, 0.02), wallM, sx * W / 2, H / 2 + 0.18, 0);
  // the front: a low counter wall, the counter, a header, corner posts
  add(g, RB(W, 0.86, 0.1, 0.02), wallM, 0, 0.18 + 0.43, D / 2);
  add(g, RB(W + 0.22, 0.07, 0.46, 0.02), M.walnut || frame, 0, 1.08, D / 2 + 0.1);
  add(g, RB(W, 0.32, 0.1, 0.02), wallM, 0, H + 0.18 - 0.16, D / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, RB(0.15, H + 0.05, 0.15, 0.02), frame, sx * (W / 2 + 0.02), (H + 0.05) / 2 + 0.18, sz * (D / 2 + 0.02));
  // the shutter, propped open as an awning, snow on it
  const aw = new THREE.Group(); aw.position.set(0, H + 0.02, D / 2 + 0.04); aw.rotation.x = -1.18; g.add(aw);
  add(aw, RB(W + 0.1, 0.05, 0.8, 0.01), frame, 0, 0, 0.4);
  const asn = snowCap(W + 0.1, 0.8, 0.07, seed + 3, M); asn.position.set(0, 0.03, 0.4); aw.add(asn);
  for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.86, 6), M.iron, sx * (W / 2 - 0.1), H - 0.25, D / 2 + 0.38, 1.0, 0, 0);
  // gable roof with a deep overhang under thick snow, the gables filled
  const half = W / 2 + 0.42, rise = RIDGE - H - 0.18, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
  for (const sx of [-1, 1]) {
    const rp = new THREE.Group(); rp.position.set(sx * half / 2, H + 0.18 + rise / 2 + 0.04, 0); rp.rotation.z = -sx * ang; g.add(rp);
    rp.add(mesh(RB(slope + 0.06, 0.08, D + 0.7, 0.02), frame));
    const sn = snowCap(slope + 0.1, D + 0.74, 0.2, seed + 10 + sx, M); sn.position.y = 0.06; rp.add(sn);
  }
  const tri = new THREE.Shape(); tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, rise); tri.closePath();
  for (const sz of [-1, 1]) { const gm = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }), wallM); gm.position.set(0, H + 0.18, sz * D / 2 - (sz > 0 ? 0.04 : 0.04)); g.add(gm); }
  g.add(icicles(M, V(-half + 0.1, H + 0.12, D / 2 + 0.36), V(half - 0.1, H + 0.12, D / 2 + 0.36), 12, 0.22, seed + 20));
  // carved sign on the front gable
  const st = signTex(SIGNS[kind], { w: 1400, h: 330, bg: '#3a2414', fg: '#efc867', font: ['italic bold 118px Georgia', 'italic 62px Georgia'], wood: true });
  const sm = new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 2, roughness: 0.5, clearcoat: 0.35 });
  const sign = mesh(RB(2.0, 0.47, 0.06, 0.02), [M.goldLeaf, M.goldLeaf, M.goldLeaf, M.goldLeaf, sm, frame]); sign.position.set(0, H + 0.66, D / 2 + 0.38); g.add(sign);
  // a warm glow inside, garland along the counter with bows
  const glow = mesh(new THREE.PlaneGeometry(W - 0.25, 1.15), new THREE.MeshBasicMaterial({ map: roomGlow({ seed: 500 + seed, curtain: '#5a1a12' }), color: new THREE.Color(0.85, 0.66, 0.48) }), false, false);
  glow.position.set(0, 1.55, -D / 2 + 0.07); g.add(glow);
  const gp = []; for (let i = 0; i <= 10; i++) { const t = i / 10; gp.push(V(-W / 2 - 0.08 + t * (W + 0.16), 1.02 - Math.sin(t * Math.PI * 3) ** 2 * 0.12, D / 2 + 0.34)); }
  g.add(garland(M, gp, 0.06, seed + 40));
  for (const x of [-W / 2 - 0.05, 0, W / 2 + 0.05]) { const b = makeBow(M.velvetRed, 0.2); b.position.set(x, 1.03, D / 2 + 0.36); g.add(b); }
  // shelves at the back
  for (const y of [1.25, 1.75]) add(g, RB(W - 0.3, 0.04, 0.3, 0.01), frame, 0, y, -D / 2 + 0.22);
  // the eave bulbs (returned, so every chalet shares one instanced mesh)
  const bulbs = [];
  const a0 = V(-half + 0.05, H + 0.14, D / 2 + 0.38), a1 = V(half - 0.05, H + 0.14, D / 2 + 0.38);
  for (const p of catenary(a0, a1, 0.12, 14)) bulbs.push(p);
  // a lantern hanging at the front corner
  const lx = W / 2 + 0.12;
  // (it hangs from a hook on a pivot, so it can sway a little)
  const piv = new THREE.Group(); piv.position.set(lx, 2.25, D / 2 + 0.2); g.add(piv);   // (the bake merges its parts inside the pivot)
  const lb = lanternBody(M, { h: 0.26, r: 0.08, seed: seed + 60 }); lb.position.set(0, -0.63, 0); piv.add(lb); lb.userData.frostMat.emissiveIntensity = 0.5;
  const cd = candle(M, { h: 0.07, r: 0.018 }); cd.position.set(0, -0.63 + lb.userData.y0, 0); piv.add(cd);
  const lg = glowSprite(0xffa050, 0.6, 0.9); lg.position.set(0, -0.53, 0); piv.add(lg);
  add(piv, new THREE.CylinderGeometry(0.01, 0.01, 0.4, 6), M.iron, 0, -0.2, 0);
  return { g, bulbs, glow, candle: cd, lglow: lg, lantern: piv };
}

// the goods on each counter
function goods(ctx, kind, g, seed) {
  const { M } = ctx;
  const r = rng(seed), live = {};
  const top = 1.115, front = D / 2 + 0.12;
  if (kind === 'cocoa') {
    // a copper pot with a ladle, rows of mugs, a stovepipe through the roof
    const copper = M.brass.clone(); copper.color = new THREE.Color(0xb86a3a); copper.roughness = 0.32;
    const pot = mesh(lathe([[0, 0], [0.2, 0.01], [0.24, 0.08], [0.25, 0.26], [0.27, 0.3], [0.25, 0.31]], 40), copper); pot.position.set(-0.75, top, front - 0.05); g.add(pot);
    add(g, new THREE.CircleGeometry(0.235, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a1c0e, roughness: 0.25 }), -0.75, top + 0.27, front - 0.05);
    g.add(tube([V(-0.68, top + 0.2, front - 0.05), V(-0.6, top + 0.4, front - 0.05), V(-0.52, top + 0.47, front - 0.05)], 0.012, M.silver, 10, 6));
    const mugG = (() => { const cup = lathe([[0, 0], [0.045, 0], [0.05, 0.1], [0.048, 0.1]], 20); const h = new THREE.TorusGeometry(0.03, 0.009, 6, 12, Math.PI); h.rotateZ(-Math.PI / 2); h.translate(0.05, 0.05, 0); const m = cup.toNonIndexed(), hh = h.toNonIndexed(); for (const a of Object.keys(m.attributes)) if (!hh.attributes[a]) m.deleteAttribute(a); for (const a of Object.keys(hh.attributes)) if (!m.attributes[a]) hh.deleteAttribute(a); const merged = new THREE.BufferGeometry(); for (const a of Object.keys(m.attributes)) { const A = m.attributes[a], B = hh.attributes[a]; const arr = new Float32Array(A.array.length + B.array.length); arr.set(A.array); arr.set(B.array, A.array.length); merged.setAttribute(a, new THREE.BufferAttribute(arr, A.itemSize)); } merged.computeVertexNormals(); return merged; })();
    const spots = []; for (let i = 0; i < 6; i++) spots.push(V(-0.25 + i * 0.16, top, front - 0.02 + (i % 2) * 0.1));
    for (const y of [1.27, 1.77]) for (let i = 0; i < 9; i++) spots.push(V(-1.0 + i * 0.25, y, -D / 2 + 0.22));
    const mugs = new THREE.InstancedMesh(mugG, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.6 }), spots.length);
    const o = new THREE.Object3D(), cols = [0x9e1b1f, 0xf1e8d6, 0x1f5a34, 0xf1e8d6];
    spots.forEach((p, i) => { o.position.copy(p); o.rotation.y = r() * 6.28; o.updateMatrix(); mugs.setMatrixAt(i, o.matrix); mugs.setColorAt(i, new THREE.Color(cols[i % 4])); });
    g.add(mugs);
    // stovepipe on the roof, smoking
    add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.1, 14), M.iron, 0.8, RIDGE - 0.1, -0.35);
    add(g, new THREE.CylinderGeometry(0.11, 0.09, 0.12, 14), M.iron, 0.8, RIDGE + 0.48, -0.35);
    live.steam = { list: puffs(g, 7, 0xf4f0ea), at: V(-0.75, top + 0.34, front - 0.05), rise: 0.6, size: 0.25 };
    live.mugSteam = [0, 2, 4].map((i) => ({ list: puffs(g, 3, 0xf6f2ec), at: spots[i].clone().add(V(0, 0.12, 0)), rise: 0.3, size: 0.07 }));
    live.smoke = { list: puffs(g, 9, 0xb9bcc6), at: V(0.8, RIDGE + 0.56, -0.35), rise: 2.0, size: 0.5 };
  } else if (kind === 'ornaments') {
    // baubles hanging from a rod under the header, boxes of them on the counter
    add(g, new THREE.CylinderGeometry(0.015, 0.015, W - 0.2, 8), M.brass, 0, H - 0.05, D / 2 - 0.05, 0, 0, Math.PI / 2);
    const mats = [M.baubleRed, M.baubleGold, M.baubleGreen, M.baubleSilver, M.baubleMatte || M.baubleRed];
    live.baubles = [];
    for (let i = 0; i < 13; i++) {
      const piv = new THREE.Group(); piv.position.set(-W / 2 + 0.2 + i * (W - 0.4) / 12, H - 0.05, D / 2 - 0.05); g.add(piv);
      const len = 0.18 + r() * 0.3, rad = 0.045 + r() * 0.035;
      piv.add(mesh(new THREE.CylinderGeometry(0.003, 0.003, len, 4).translate(0, -len / 2, 0), M.gold, false, false));
      const b = mesh(new THREE.SphereGeometry(rad, 20, 14), mats[i % mats.length], false, true); b.position.y = -len - rad; piv.add(b);
      add(piv, new THREE.CylinderGeometry(rad * 0.3, rad * 0.3, rad * 0.35, 10), M.gold, 0, -len - 0.005, 0);
      live.baubles.push({ piv, ph: r() * 6, sp: 0.6 + r() * 0.5 });
    }
    for (let k = 0; k < 3; k++) {
      const bx = new THREE.Group(); bx.position.set(-0.8 + k * 0.75, top, front - 0.02); bx.rotation.y = (r() - 0.5) * 0.3; g.add(bx);
      add(bx, RB(0.5, 0.08, 0.3, 0.01), M.paper || M.paintCream, 0, 0.04, 0);
      for (let i = 0; i < 6; i++) add(bx, new THREE.SphereGeometry(0.05, 16, 12), mats[(i + k) % mats.length], -0.17 + (i % 3) * 0.17, 0.1, -0.07 + Math.floor(i / 3) * 0.14);
    }
    for (const y of [1.25, 1.75]) for (let i = 0; i < 7; i++) add(g, new THREE.SphereGeometry(0.06, 16, 12), mats[(i * 3 + (y > 1.5 ? 1 : 0)) % mats.length], -0.95 + i * 0.32, y + 0.08, -D / 2 + 0.22);
  } else if (kind === 'sweets') {
    // gingerbread cookies (stars and figures, iced), a glass jar of candy canes, lollipops
    const cookieM = new THREE.MeshStandardMaterial({ color: 0xa8652e, roughness: 0.78 });
    const icing = new THREE.MeshStandardMaterial({ color: 0xfbf6ee, roughness: 0.4 });
    const star = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.035 : 0.075; if (i) star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const sg = new THREE.ExtrudeGeometry(star, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); sg.rotateX(-Math.PI / 2);
    const cookies = new THREE.InstancedMesh(sg, cookieM, 26), o = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < 10; i++) { o.position.set(-0.3 + (i % 5) * 0.15, top + 0.02, front - 0.06 + Math.floor(i / 5) * 0.14); o.rotation.set(0, r() * 6, 0); o.updateMatrix(); cookies.setMatrixAt(k++, o.matrix); }
    for (const y of [1.27, 1.77]) for (let i = 0; i < 8; i++) { o.position.set(-1.0 + i * 0.28, y + 0.01, -D / 2 + 0.25); o.rotation.set(0, r() * 6, 0); o.updateMatrix(); cookies.setMatrixAt(k++, o.matrix); }
    cookies.count = k; g.add(cookies);
    const ring = new THREE.TorusGeometry(0.05, 0.004, 4, 24); ring.rotateX(Math.PI / 2);
    const rings = new THREE.InstancedMesh(ring, icing, k); for (let i = 0; i < k; i++) { const m = new THREE.Matrix4(); cookies.getMatrixAt(i, m); m.multiply(new THREE.Matrix4().makeTranslation(0, 0.024, 0)); rings.setMatrixAt(i, m); } g.add(rings);
    const jar = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 24, 1, true), M.glass, false, false); jar.position.set(0.55, top + 0.15, front - 0.04); g.add(jar);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = 0.55 + Math.cos(a) * 0.05, z = front - 0.04 + Math.sin(a) * 0.05; const c = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, top + 0.02, z), V(x, top + 0.38, z), V(x + Math.cos(a) * 0.04, top + 0.44, z + Math.sin(a) * 0.04), V(x + Math.cos(a) * 0.08, top + 0.4, z + Math.sin(a) * 0.08)]), 16, 0.012, 8), M.candy); g.add(c); }
    for (let i = 0; i < 3; i++) { const lp = new THREE.Group(); lp.position.set(0.95 + (i - 1) * 0.12, top, front - 0.05); g.add(lp); add(lp, new THREE.CylinderGeometry(0.006, 0.006, 0.28, 6), M.paintCream, 0, 0.14, 0); const d = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 24).rotateX(Math.PI / 2), [M.paintCream, [M.paintRed, M.paintGreen, M.candy][i], [M.paintRed, M.paintGreen, M.candy][i]]); d.position.y = 0.32; lp.add(d); }
  } else if (kind === 'toys') {
    // wooden toys: drums, stacked blocks, little trains, toy soldiers, a rocking horse
    const tm = [M.paintRed, M.paintGreen, M.paintBlue, M.paintCream];
    const toy = (x, y, z, i) => {
      const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = (r() - 0.5) * 0.8; g.add(t); const m = tm[i % 4];
      if (i % 4 === 0) { add(t, new THREE.CylinderGeometry(0.07, 0.07, 0.1, 18), m, 0, 0.05, 0); add(t, new THREE.TorusGeometry(0.07, 0.008, 6, 18), M.gold, 0, 0.1, 0, Math.PI / 2, 0, 0); }
      else if (i % 4 === 1) { add(t, RB(0.1, 0.1, 0.1, 0.01), m, 0, 0.05, 0); add(t, RB(0.08, 0.08, 0.08, 0.01), tm[(i + 1) % 4], 0, 0.14, 0, 0, 0.5, 0); }
      else if (i % 4 === 2) { add(t, RB(0.08, 0.08, 0.2, 0.01), m, 0, 0.06, 0); add(t, new THREE.CylinderGeometry(0.02, 0.025, 0.06, 10), M.paintBlack, 0, 0.13, 0.06); for (const sx of [-1, 1]) for (const zz of [-0.06, 0.06]) add(t, new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), M.paintBlack, sx * 0.045, 0.025, zz, 0, 0, Math.PI / 2); }
      else { add(t, new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), M.paintRed, 0, 0.1, 0); add(t, new THREE.SphereGeometry(0.026, 12, 10), M.paintCream, 0, 0.18, 0); add(t, new THREE.CylinderGeometry(0.026, 0.026, 0.06, 12), M.paintBlack, 0, 0.23, 0); add(t, new THREE.CylinderGeometry(0.032, 0.032, 0.05, 12), M.paintBlue, 0, 0.025, 0); }
    };
    for (let i = 0; i < 6; i++) toy(-0.7 + i * 0.26, top, front - 0.03 + (i % 2) * 0.08, i);
    for (const y of [1.27, 1.77]) for (let i = 0; i < 7; i++) toy(-0.95 + i * 0.32, y, -D / 2 + 0.22, i + (y > 1.5 ? 2 : 0));
    // rocking horse beside the chalet
    const rh = new THREE.Group(); rh.position.set(W / 2 + 0.55, 0.18, D / 2 + 0.2); rh.rotation.y = -0.6; g.add(rh);
    const rock = new THREE.TorusGeometry(0.42, 0.018, 6, 30, Math.PI * 0.55); rock.rotateZ(Math.PI * 1.225);
    for (const sz of [-0.09, 0.09]) add(rh, rock, M.walnut || M.timber, 0, 0.44, sz);
    add(rh, RB(0.42, 0.14, 0.14, 0.04), M.paintCream, 0, 0.36, 0);
    add(rh, RB(0.12, 0.26, 0.1, 0.03), M.paintCream, 0.2, 0.5, 0, 0, 0, -0.4);
    add(rh, RB(0.18, 0.1, 0.09, 0.03), M.paintCream, 0.3, 0.6, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(rh, new THREE.CylinderGeometry(0.02, 0.018, 0.26, 8), M.paintCream, sx * 0.14, 0.17, sz * 0.05);
    add(rh, RB(0.16, 0.04, 0.16, 0.01), M.paintRed, -0.02, 0.44, 0);
    live.horse = rh;
  }
  return live;
}

export function buildMarket(ctx, list, magic) {
  const { M, scene, anim, reactor, lights } = ctx;
  const stalls = [], allBulbs = [];
  list.forEach(([u, side, kind, turn], i) => {
    const c = besidePath(u, side); c.y = heightAt(c.x, c.z);
    const f = frameAt(u);
    const root = new THREE.Group(); root.position.copy(c); scene.add(root);
    root.rotation.y = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side)) + turn;
    const ch = chalet(ctx, kind, 700 + i * 37); root.add(ch.g);
    const live = goods(ctx, kind, ch.g, 900 + i * 17);
    root.updateMatrixWorld(true);
    for (const p of ch.bulbs) allBulbs.push(root.localToWorld(p.clone()));
    const light = new THREE.PointLight(0xffb060, 2.4, 7, 2); light.position.set(0, 1.7, D / 2 + 0.6); root.add(light); lights.push(light);
    // the vendor behind the counter
    const elf = buildElf(M, { seed: 40 + i, tunic: i % 2 ? 'red' : 'green' });
    elf.root.position.set(0.25 * (i % 2 ? -1 : 1), 0.56, D / 2 - 0.55); root.add(elf.root); elf.root.userData.noBake = true;
    if (kind === 'cocoa') { elf.root.position.x = -0.55; elf.root.rotation.y = -0.35; elf.state.stir = 1; }
    if (kind === 'toys') elf.state.wrap = 1;
    stalls.push({ root, kind, light, elf, live, glow: ch.glow, candle: ch.candle, lglow: ch.lglow, lantern: ch.lantern, k: i, pos: c, waveT0: -99, nextWave: 3 + i * 2.5 });
  });
  // one instanced string of bulbs for every chalet's eave
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), allBulbs.length);
  { const o = new THREE.Object3D(); allBulbs.forEach((p, i) => { o.position.copy(p).add(V(0, -0.03, 0)); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); }); }
  bulbs.castShadow = false; scene.add(bulbs);
  const bcol = [new THREE.Color(1, 0.72, 0.38), new THREE.Color(1, 0.72, 0.38), new THREE.Color(1, 0.3, 0.25), new THREE.Color(1, 0.72, 0.38), new THREE.Color(0.35, 0.95, 0.5)];
  // a signpost at the market's near end
  {
    const [u, side] = list[0];
    const p = besidePath(u - 4.2 / 226, side - 2.6); const f = frameAt(u);
    const sp = new THREE.Group(); sp.position.copy(p); sp.rotation.y = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side)) + 0.55; scene.add(sp);
    for (const sx of [-0.7, 0.7]) add(sp, RB(0.12, 2.3, 0.12, 0.02), M.timber, sx, 1.1, 0);
    const st = signTex(['CHRISTMAS MARKET'], { w: 1600, h: 260, bg: '#173b28', fg: '#efc867', font: 'bold 130px Georgia' });
    const sm = new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 2, roughness: 0.5, clearcoat: 0.4 });
    const b = mesh(RB(1.75, 0.34, 0.06, 0.02), [M.goldLeaf, M.goldLeaf, M.goldLeaf, M.goldLeaf, sm, M.timber]); b.position.set(0, 2.08, 0.04); sp.add(b);
    const sn = snowCap(1.8, 0.1, 0.06, 81, M); sn.position.set(0, 2.27, 0.04); sp.add(sn);
    const wr = makeWreath(M, 0.2, 82); wr.position.set(0, 1.62, 0.08); sp.add(wr);
  }
  // customers: three elves browsing, each keeping to its own distance from the counters so they don't
  // walk through one another; they stroll to a stall, stand looking over the goods for a while, then
  // wander on to another one nobody else is heading for. One has a mug of chocolate and sips it.
  const custs = [0, 1, 2].map((i) => {
    const e = buildElf(M, { seed: 70 + i, tunic: i % 2 ? 'green' : 'red' });
    e.root.userData.noBake = true; scene.add(e.root);
    const c = { e, i, lane: [1.15, 1.7, 2.25][i], at: [0, 2, 3][i], mode: 'browse', t0: 0, wait: 2 + i * 2.5, pos: new THREE.Vector3(), yaw: 0, sip: 0, goal: null };
    if (i === 1) {
      const mug = new THREE.Group(); e.arms[1].hand.add(mug); mug.position.set(0, -0.01, 0.035);
      add(mug, new THREE.CylinderGeometry(0.035, 0.03, 0.08, 16), M.paintRed, 0, 0, 0);
      add(mug, new THREE.CircleGeometry(0.031, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a1c0e, roughness: 0.3 }), 0, 0.035, 0);
      c.mug = mug; c.mugSteam = puffs(scene, 3, 0xf6f2ec);
    }
    return c;
  });
  const standAt = (c, k) => { const st = stalls[k]; const p = st.root.localToWorld(V((c.i - 1) * 0.35, 0, D / 2 + c.lane)); p.y = heightAt(p.x, p.z); return p; };
  for (const c of custs) { c.pos.copy(standAt(c, c.at)); c.goal = c.pos.clone(); }
  const cw = new THREE.Vector3(), cl = new THREE.Vector3();
  const updateCustomers = (t, dt) => {
    for (const c of custs) {
      const e = c.e;
      if (c.mode === 'browse') {
        if (t - c.t0 > c.wait) {
          // somewhere nobody else is at or heading for
          const taken = new Set(custs.filter((o) => o !== c).map((o) => o.at));
          const free = stalls.map((_, k) => k).filter((k) => k !== c.at && !taken.has(k));
          if (free.length) { c.at = free[Math.floor(Math.random() * free.length)]; c.goal = standAt(c, c.at); c.mode = 'walk'; }
          else c.t0 = t;
        }
      } else {
        cw.copy(c.goal).sub(c.pos); cw.y = 0; const d = cw.length();
        if (d < 0.06) { c.mode = 'browse'; c.t0 = t; c.wait = 4 + Math.random() * 4; }
        else c.pos.addScaledVector(cw.normalize(), Math.min(d, 0.55 * dt * smooth(0, 0.6, d + 0.2)));
        c.pos.y = heightAt(c.pos.x, c.pos.z);
      }
      // face where they are going, or the stall they are browsing
      const st = stalls[c.at];
      const tgt = c.mode === 'walk' ? Math.atan2(cw.x, cw.z) : Math.atan2(st.root.position.x - c.pos.x, st.root.position.z - c.pos.z);
      let dyaw = tgt - c.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); c.yaw += dyaw * (1 - Math.exp(-dt * 3));
      e.root.position.copy(c.pos); e.root.rotation.y = c.yaw;
      e.state.run += ((c.mode === 'walk' ? 0.32 : 0) - e.state.run) * (1 - Math.exp(-dt * 4));
      e.state.look = c.mode === 'browse' ? st.root.localToWorld(cl.set(Math.sin(t * 0.3 + c.i) * 0.6, 1.15, D / 2 + 0.1)) : null;
      e.update(t, dt);
      // the one with the mug lifts it for a sip now and then while browsing
      if (c.mug) {
        const ph = (t * 0.16 + 0.3) % 1, want = c.mode === 'browse' ? smooth(0.0, 0.08, ph) * (1 - smooth(0.2, 0.28, ph)) : 0;
        c.sip += (want - c.sip) * (1 - Math.exp(-dt * 5));
        const B = e.arms[1];
        B.sh.rotation.x += (-0.55 - B.sh.rotation.x) * 0.9 - c.sip * 0.75; B.el.rotation.x = -1.2 - c.sip * 0.5;
        e.apply();
        c.mug.getWorldPosition(cw);
        for (const p of c.mugSteam) { const k = (t * 0.3 + p.ph) % 1; p.s.position.set(cw.x + Math.sin(p.seed + k * 3) * 0.03, cw.y + 0.06 + k * 0.28, cw.z); p.s.scale.setScalar(0.05 + k * 0.1); p.s.material.opacity = Math.sin(Math.PI * k) * 0.3 * (1 - c.sip); p.s.visible = true; }
      }
    }
  };
  const center = stalls[Math.floor(stalls.length / 2)].pos.clone().lerp(stalls[Math.floor(stalls.length / 2) - 1].pos, 0.5);
  const state = { showT: -99, boost: 0 };
  const DUR = 7.5;
  const item = reactor.add(center.clone().add(V(0, 1.4, 0)), { radius: 4.5, rise: 1.2, fall: 0.5, update: (lv) => { state.boost = lv; } });
  const tc = new THREE.Color(), cam = ctx.camera;
  anim.push((t, dt) => {
    const near = !cam || cam.position.distanceTo(center) < 55;
    const s = t - state.showT, on = s >= 0 && s < DUR;
    for (let i = 0; i < allBulbs.length; i++) {
      const chase = on ? Math.pow(Math.max(0, Math.sin(t * 8 - i * 0.45)), 3) * bump(s, 0.5, DUR, 0.15) : 0;
      tc.copy(bcol[i % 5]).multiplyScalar(1.15 + 0.12 * Math.sin(t * 1.7 + i) + state.boost * 0.4 + chase * 2.2); bulbs.setColorAt(i, tc);
    }
    bulbs.instanceColor.needsUpdate = true;
    if (near) updateCustomers(t, dt);
    for (const c of custs) { c.e.root.visible = near; if (!near && c.mugSteam) for (const p of c.mugSteam) p.s.visible = false; }
    for (const st of stalls) for (const P of [st.live.steam, st.live.smoke, ...(st.live.mugSteam || [])]) if (P && P !== st.live.smoke) for (const p of P.list) p.s.visible = near;
    for (const st of stalls) {
      // each chalet lights up in turn in the show
      const wake = on ? bump(s, 0.2 + st.k * 0.45, DUR, 0.2) : 0;
      st.light.intensity = 2.4 + state.boost * 1.0 + wake * 3.5 + Math.sin(t * 9 + st.k) * 0.08;
      st.glow.material.color.setRGB(0.85 + wake * 0.6, 0.66 + wake * 0.45, 0.48 + wake * 0.25);
      st.candle.userData.flame.material.uniforms.uTime.value = t + st.k;
      st.lglow.material.opacity = 0.85 + Math.sin(t * 11 + st.k) * 0.08;
      if (!near) continue;
      // the vendors: at work, waving now and then (and all together in the show)
      const e = st.elf;
      if (t > st.nextWave) { st.waveT0 = t; st.nextWave = t + 7 + Math.random() * 6; }
      const wv = Math.max(smooth(0, 0.4, t - st.waveT0) * (1 - smooth(2.2, 2.8, t - st.waveT0)), on ? bump(s, 1.0, 4.2, 0.2) : 0);
      e.state.wave = wv; e.state.pace = on ? 1.8 : 1;
      // quiet work at the counter: tidying the sweets, polishing a bauble
      if (st.kind === 'sweets') { e.state.wrap = 0.32; e.state.pace = 0.55; }
      if (st.kind === 'ornaments') e.state.stir = 0.28 + 0.1 * Math.sin(t * 0.4);
      // they look up at you as you come near, otherwise down at their work
      const dv = cam ? cam.position.distanceTo(st.pos) : 99;
      e.state.look = dv < 14 ? (st.lookAt ||= new THREE.Vector3()).copy(cam.position) : (st.lookDown ||= st.root.localToWorld(V(0, 1.0, D / 2 + 0.3)));
      e.update(t, dt);
      st.lantern.rotation.z = Math.sin(t * 0.9 + st.k * 1.3) * 0.035; st.lantern.rotation.x = Math.sin(t * 0.7 + st.k) * 0.025;
      const L = st.live;
      if (L.baubles) for (const b of L.baubles) { b.piv.rotation.z = Math.sin(t * b.sp + b.ph) * 0.06; b.piv.rotation.y += dt * (0.3 + (on ? 2.5 : 0)) * (b.ph > 3 ? 1 : -1); }
      for (const P of [L.steam, L.smoke, ...(L.mugSteam || [])]) if (P) for (const p of P.list) {
        const k = (t * (P === L.steam ? 0.35 + (on ? 0.4 : 0) : P === L.smoke ? 0.18 : 0.28) + p.ph) % 1;
        p.s.position.set(P.at.x + Math.sin(p.seed + k * 2.5) * 0.12 * k + k * 0.25, P.at.y + k * P.rise, P.at.z + Math.cos(p.seed) * 0.08 * k);
        p.s.scale.setScalar(P.size * (0.6 + k * 1.6)); p.s.material.opacity = Math.sin(Math.PI * k) * (P === L.steam ? 0.45 + (on ? 0.25 : 0) : P === L.smoke ? 0.3 : 0.32);
      }
      if (L.horse) L.horse.rotation.z = Math.sin(t * 1.4) * 0.08 * (on ? 1.8 : 0.4);
    }
  });
  return {
    items: [item], focus: center.clone().add(V(0, 1.5, 0)), center, dur: DUR, stalls,
    show(t) { state.showT = t; },
  };
}

export function marketShow(market, u) {
  return { market: { u, lead: 0.035, focus: market.focus, radius: 5, items: market.items, dur: market.dur,
    play(m, t) {
      market.show(t);
      m.drift(market.center.clone().add(V(0, 2.2, 0)), { n: 260, box: V(12, 2.5, 6), cols: [GOLD, WARM, WHITE], life: 4.5, size: 0.04, rise: -0.15, delay: 0.6 });
      for (const st of market.stalls) m.burst(st.root.localToWorld(V(0, 3.1, D / 2 + 0.4)), { n: 70, speed: 1.6, cols: [GOLD, RED, GREEN, WHITE], delay: 0.25 + st.k * 0.45, life: 1.4, size: 0.04, gravity: 0.8 });
      m.flash(market.focus.clone().add(V(0, 0.6, 2)), { color: 0xffb070, peak: 6, dur: 5, delay: 0.4 });
    } } };
}
