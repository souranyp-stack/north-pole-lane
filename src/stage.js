// Two more festival attractions:
//  - the elf choir: an octagonal bandstand with white posts, a red roof under deep snow, bulbs along
//    the eaves and footlights, a lit fir behind it, and seven carolers (one rigged Tripo model,
//    assets/caroler.glb) in two rows holding songbooks. At rest they breathe and read; their show is
//    "Deck the Halls" (carol.js): the tree lights climb, they lift their books and sing, swaying on
//    the beat and lifting their heads on the long notes, golden motes rising as they sing; the star
//    bursts on the last chord and they bow.
//  - the wish tree: an old bare tree hung with glowing glass orbs and paper wish cards on red
//    ribbons. Its show: the orbs light in a wave from the trunk out, a dozen cards slip free one by
//    one and spiral up into the sky trailing gold, and fresh cards fade in on the branches.
import * as THREE from 'three';
import { MODELS, boneRig } from './characters.js';
import { mesh, add, RB, V, taperTube, signTex, lumpy } from './kit.js';
import { besidePath, frameAt, heightAt } from './terrain.js';
import { glowSprite, makeBow } from './lantern.js';
import { snowCap } from './props.js';
import { facetedStar } from './tree.js';
import { GOLD, WHITE, WARM, RED, GREEN, ICE, PINK } from './magic.js';
import { smooth, rng, catenary, merge } from './util.js';
import { CAROL, carolAt } from './carol.js';

const bump = (s, a, b, e = 0.25) => smooth(a, a + (b - a) * e, s) * (1 - smooth(b - (b - a) * e, b, s));

// back-row carolers wear green robes: the model's deep robe red swapped on a copy of its texture
let GREEN_MAT = null;
function greenRobe(mat) {
  if (GREEN_MAT) return GREEN_MAT;
  const src = mat.map.image, w = src.width, h = src.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data, col = new THREE.Color(), hsl = {};
  for (let i = 0; i < p.length; i += 4) {
    col.setRGB(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255); col.getHSL(hsl);
    const hd = hsl.h * 360;
    if ((hd < 10 || hd > 340) && hsl.s > 0.35 && hsl.l < 0.42) { col.setHSL(0.38, hsl.s * 0.75, hsl.l * 0.95); p[i] = col.r * 255; p[i + 1] = col.g * 255; p[i + 2] = col.b * 255; }
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = mat.map.flipY; t.colorSpace = mat.map.colorSpace; t.wrapS = mat.map.wrapS; t.wrapT = mat.map.wrapT; t.anisotropy = 8;
  GREEN_MAT = mat.clone(); GREEN_MAT.map = t; GREEN_MAT.needsUpdate = true;
  return GREEN_MAT;
}

// ---------------------------------------------------------------- the elf choir
export function buildChoir(ctx, u, side, magic) {
  const { M, scene, anim, reactor, lights } = ctx;
  const c = besidePath(u, side); c.y = heightAt(c.x, c.z);
  const f = frameAt(u);
  const g = new THREE.Group(); g.position.copy(c); scene.add(g);
  g.rotation.y = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side)) + Math.sign(side) * 0.4;
  const R = 2.7, PH = 0.42, POST = 2.75, TOP = PH + POST;
  // the bandstand: octagonal deck on a stone base, white posts, a ring beam, a red roof under snow
  const base = new THREE.CylinderGeometry(R + 0.08, R + 0.16, PH, 8, 1); base.rotateY(Math.PI / 8);
  add(g, base, M.stone, 0, PH / 2 - 0.05, 0);
  const deck = new THREE.CylinderGeometry(R, R, 0.08, 8, 1); deck.rotateY(Math.PI / 8); add(g, deck, M.plank, 0, PH, 0);
  for (let i = 0; i < 2; i++) add(g, RB(1.6, 0.17, 0.36, 0.02), M.stone, 0, 0.085 + i * 0.17 - 0.02, R + 0.28 - i * 0.3);
  const riser = RB(4.2, 0.32, 1.05, 0.03); add(g, riser, M.plank, 0, PH + 0.16, -1.05);
  const postTops = [];
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2, x = Math.sin(a) * (R - 0.15), z = Math.cos(a) * (R - 0.15);
    add(g, new THREE.CylinderGeometry(0.075, 0.09, POST, 14), M.paintCream, x, PH + POST / 2, z);
    add(g, RB(0.24, 0.12, 0.24, 0.02), M.paintCream, x, PH + 0.06, z);
    // a scrolled bracket under the eave
    add(g, RB(0.05, 0.3, 0.05, 0.01), M.paintCream, x * 0.93, TOP - 0.2, z * 0.93, 0, a, 0.5 * 0);
    postTops.push(V(x, TOP - 0.05, z));
  }
  const ring = new THREE.TorusGeometry(R - 0.15, 0.07, 8, 8); ring.rotateX(Math.PI / 2); ring.rotateY(Math.PI / 8); add(g, ring, M.paintCream, 0, TOP, 0);
  // low railing at the sides and back (the front stays open)
  for (let i = 0; i < 8; i++) {
    if (i === 0 || i === 7) continue;
    const a0 = (i + 0.5) / 8 * Math.PI * 2, a1 = (i + 1.5) / 8 * Math.PI * 2;
    const p0 = V(Math.sin(a0) * (R - 0.15), 0, Math.cos(a0) * (R - 0.15)), p1 = V(Math.sin(a1) * (R - 0.15), 0, Math.cos(a1) * (R - 0.15));
    if (i === 6) continue;
    const mid = p0.clone().lerp(p1, 0.5), len = p0.distanceTo(p1), ang = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    add(g, RB(0.06, 0.06, len, 0.01), M.paintCream, mid.x, PH + 0.75, mid.z, 0, ang, 0);
    for (let k = 1; k < 6; k++) { const q = p0.clone().lerp(p1, k / 6); add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6), M.paintCream, q.x, PH + 0.38, q.z); }
  }
  const roof = new THREE.ConeGeometry(R + 0.45, 1.5, 8, 1, true); roof.rotateY(Math.PI / 8);
  const roofM = M.paintRed.clone(); roofM.side = THREE.DoubleSide;
  add(g, roof, roofM, 0, TOP + 0.75, 0);
  const snowRoof = lumpy(new THREE.ConeGeometry(R + 0.5, 1.35, 32, 6, true), 0.06, 2.2, 7); snowRoof.rotateY(0.2);
  add(g, snowRoof, M.snow, 0, TOP + 0.9, 0);
  add(g, new THREE.SphereGeometry(0.13, 18, 12), M.gold, 0, TOP + 1.62, 0);
  add(g, new THREE.ConeGeometry(0.05, 0.4, 10), M.gold, 0, TOP + 1.9, 0);
  // bulbs swagged along the eaves and a row of footlights along the deck's front edge
  const bulbPts = [];
  for (let i = 0; i < 8; i++) { const pts = catenary(postTops[i], postTops[(i + 1) % 8], 0.22, 8); for (let k = 1; k < pts.length; k++) bulbPts.push(pts[k].clone().multiplyScalar(1.04).setY(pts[k].y)); }
  const NF = 9; for (let i = 0; i < NF; i++) bulbPts.push(V(-1.4 + i / (NF - 1) * 2.8, PH + 0.08, R - 0.32));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bulbPts.length);
  { const o = new THREE.Object3D(); bulbPts.forEach((p, i) => { o.position.copy(p); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); }); }
  bulbs.castShadow = false; g.add(bulbs);
  const front = new THREE.PointLight(0xffc27a, 2.0, 9, 2); front.position.set(0, PH + 1.7, R + 0.2); g.add(front); lights.push(front);
  // a lit fir behind the bandstand with a star
  let treeLights = null, star = null, starMat = null;
  const TH = 6.2;
  if (MODELS.fir0) {
    const fir = MODELS.fir0.scene.clone(true); fir.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(fir), s = TH / (box.max.y - box.min.y); fir.scale.setScalar(s);
    const tz = -R - 1.6; fir.position.set(0, -box.min.y * s - 0.1, tz); g.add(fir);
    const rad = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * s * 0.42;
    const NT = 150, r = rng(77), o = new THREE.Object3D();
    treeLights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NT);
    treeLights.userData.h = [];
    for (let i = 0; i < NT; i++) {
      const k = i / NT, y = 0.9 + k * (TH - 1.5), a = k * Math.PI * 2 * 9 + r() * 0.4, rr = rad * (1 - k) * 0.95 + 0.12;
      o.position.set(Math.sin(a) * rr, y, tz + Math.cos(a) * rr); o.updateMatrix(); treeLights.setMatrixAt(i, o.matrix); treeLights.userData.h.push(k);
    }
    treeLights.castShadow = false; g.add(treeLights);
    starMat = new THREE.MeshPhysicalMaterial({ color: 0xe8b85c, metalness: 1, roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(1, 0.75, 0.35), emissiveIntensity: 0.4 });
    star = mesh(facetedStar(0.34, 0.14, 0.1), starMat); star.position.set(0, TH - 0.05, tz); g.add(star);
    const sg = glowSprite(0xffc070, 1.4, 0.8); sg.position.copy(star.position); g.add(sg); star.userData.glow = sg;
  }
  // a board on a post by the steps
  {
    const st = signTex(['ELF CHOIR', 'carols every night'], { w: 1024, h: 360, bg: '#173b28', fg: '#e8c36a', font: 'bold 120px Georgia' });
    const sm = new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 2, roughness: 0.55, clearcoat: 0.4 });
    const sgn = new THREE.Group(); sgn.position.set(2.9, 0, R + 0.9); sgn.rotation.y = -0.5; g.add(sgn);
    add(sgn, RB(0.08, 1.3, 0.08, 0.01), M.timber, 0, 0.6, 0);
    const b = mesh(RB(1.1, 0.4, 0.05, 0.01), [M.timber, M.timber, M.timber, M.timber, sm, M.timber]); b.position.set(0, 1.3, 0.05); sgn.add(b);
    const sn = snowCap(1.1, 0.06, 0.04, 77, M); sn.position.set(0, 1.5, 0.05); sgn.add(sn);
  }
  // the carolers: three in front on the deck, four behind on the riser, each with a songbook
  const singers = [];
  const bookMat = M.velvetRed || M.paintRed, pageMat = new THREE.MeshStandardMaterial({ color: 0xf3ead6, roughness: 0.8 });
  if (MODELS.caroler) {
    const spots = [[-1.1, PH, 0.55, 0], [0, PH, 0.75, 0], [1.1, PH, 0.55, 0], [-1.65, PH + 0.32, -1.0, 1], [-0.55, PH + 0.32, -1.1, 1], [0.55, PH + 0.32, -1.1, 1], [1.65, PH + 0.32, -1.0, 1]];
    spots.forEach(([x, y, z, row], i) => {
      const rig = boneRig(MODELS.caroler);
      if (row) rig.model.traverse((o) => { if (o.isSkinnedMesh) o.material = greenRobe(o.material); });
      rig.root.position.set(x, y, z); rig.root.rotation.y = -x * 0.12; rig.root.scale.setScalar(1 + (i % 3 - 1) * 0.035); g.add(rig.root);
      const book = new THREE.Group(); book.userData.noBake = true; g.add(book);
      for (const sx of [-1, 1]) { const cv = mesh(RB(0.1, 0.14, 0.012, 0.004), bookMat); cv.position.set(sx * 0.05, 0, 0); cv.rotation.y = -sx * 0.35; book.add(cv); const pg = mesh(RB(0.092, 0.13, 0.008, 0.002), pageMat); pg.position.set(sx * 0.048, 0, 0.012); pg.rotation.y = -sx * 0.35; book.add(pg); }
      const rr = rng(900 + i);
      // each singer their own: how much they sway, how far behind the beat, when they turn a page
      singers.push({ rig, book, ph: i * 0.37, x, row, L: rig.bones.LeftHand, Rh: rig.bones.RightHand, head: rig.bones.Head, amp: 0.7 + rr() * 0.55, lag: rr() * 0.22, bowLag: rr() * 0.3, page: 4 + rr() * 8, pageT: -9, glance: rr() * 6 });
    });
  }
  const state = { showT: -99, boost: 0, lastNote: null };
  const DUR = 1.2 + CAROL.seconds + 3.4;
  const item = reactor.add(c.clone().add(V(0, 1.6, 0)), { radius: 3.2, rise: 1.4, fall: 0.5, update: (lv) => { state.boost = lv; } });
  const tc = new THREE.Color(), hl = new THREE.Vector3(), hr = new THREE.Vector3(), hp = new THREE.Vector3();
  const bcol = [new THREE.Color(1, 0.7, 0.35), new THREE.Color(1, 0.3, 0.25), new THREE.Color(1, 0.7, 0.35), new THREE.Color(0.35, 1, 0.45)];
  const tcol = [new THREE.Color(1, 0.75, 0.35), new THREE.Color(1, 0.25, 0.2), new THREE.Color(0.35, 0.6, 1), new THREE.Color(0.3, 1, 0.45), new THREE.Color(1, 0.75, 0.35)];
  anim.push((t, dt) => {
    const s = t - state.showT, on = s >= 0 && s < DUR;
    const lit = on ? smooth(0, 1.2, s) * (1 - smooth(DUR - 1.2, DUR, s)) : 0;
    const song = on ? carolAt(s - 1.2) : null;
    const beat = song ? song.beat : 0;
    for (let i = 0; i < bulbPts.length; i++) {
      const foot = i >= bulbPts.length - NF;
      const k = (foot ? 0.5 + lit * 2.2 : 1.1 + state.boost * 0.4 + lit * 0.8) * (song && !foot ? 0.85 + 0.25 * Math.max(0, Math.cos(beat * Math.PI + i)) : 1);
      tc.copy(bcol[i % 4]).multiplyScalar(k); bulbs.setColorAt(i, tc);
    }
    bulbs.instanceColor.needsUpdate = true;
    front.intensity = 2 + state.boost * 1.2 + lit * 4.5;
    if (treeLights) {
      // the tree lights climb from the foot of the tree as the show begins, then twinkle on the beat
      const climb = on ? smooth(0, 1.6, s) : 0, end = on ? bump(s, DUR - 3.4, DUR, 0.2) : 0;
      for (let i = 0; i < treeLights.count; i++) {
        const h = treeLights.userData.h[i], onK = on ? smooth(h - 0.05, h + 0.05, climb * 1.1) : 0;
        const tw = song ? 0.75 + 0.35 * Math.sin(beat * Math.PI * 0.5 + i * 1.7) : 0.85 + 0.15 * Math.sin(t * 1.3 + i);
        tc.copy(tcol[i % 5]).multiplyScalar(0.35 + state.boost * 0.3 + onK * (1.6 * tw) + end * 1.5); treeLights.setColorAt(i, tc);
      }
      treeLights.instanceColor.needsUpdate = true;
      starMat.emissiveIntensity = 0.4 + lit * 0.8 + end * 3; star.rotation.y += dt * (0.2 + end * 4);
      star.userData.glow.material.opacity = 0.5 + lit * 0.4 + end * 0.8;
    }
    // the singers: only posed when someone is near enough to see them
    if (!singers.length || (ctx.camera && ctx.camera.position.distanceTo(c) > 60)) return;
    const sing = !!song, held = song && song.held ? smooth(0, 0.35, song.into) : 0;
    const bow = on ? bump(s, DUR - 3.0, DUR - 0.4, 0.3) : 0;
    const lift = on ? smooth(0.2, 1.1, s) * (1 - smooth(DUR - 3.2, DUR - 2.6, s)) : 0;
    const newNote = song && song.note !== state.lastNote; state.lastNote = song ? song.note : null;
    const camNear = ctx.camera && ctx.camera.position.distanceTo(c) < 16;
    for (const p of singers) {
      const r = p.rig, br = Math.sin(t * 1.6 + p.ph);
      // the score as this singer hears it: a touch behind the beat
      const sb = song ? song.beat - p.lag : 0;
      const sway = sing ? Math.sin(sb * Math.PI * 0.5 + p.row * 0.4) * 0.045 * p.amp : br * 0.012;
      // a breath before each phrase (beats 0, 16, 32): chest up, chin up
      const toPhrase = song ? (16 - (sb % 16)) % 16 : 99, breath = song ? Math.exp(-Math.pow((toPhrase - 0.5) / 0.45, 2)) : 0;
      // a small nod as each note begins, easing off
      const intoNote = song ? Math.max(0, sb - song.note.t) : 9, nod = sing ? Math.exp(-intoNote * 5) * 0.035 * p.amp : 0;
      const bowP = on ? bump(s - p.bowLag, DUR - 3.0, DUR - 0.4, 0.3) : 0;
      // at rest they read, turn a page now and then, and glance up if you are close
      if (!on && t > p.pageT + p.page) { p.pageT = t; p.page = 6 + Math.random() * 7; }
      const turn = !on ? bump(t - p.pageT, 0, 0.9, 0.35) : 0;
      const glance = !on && camNear ? smooth(0.6, 0.9, Math.sin(t * 0.21 + p.glance)) : 0;
      r.set('Hips', 0, 0, sway * 0.6);
      r.set('Spine', bowP * 0.55 + br * 0.01 - breath * 0.04, 0, sway * 0.5);
      r.set('Spine1', bowP * 0.25 - held * 0.05 - breath * 0.05, 0, sway * 0.3);
      // reading the book at rest; chin up to sing, higher on the long notes
      r.set('Head', 0.28 * (1 - lift) * (1 - glance * 0.8) - lift * (0.06 + held * 0.16 + breath * 0.05) + nod + Math.sin(t * 0.7 + p.ph) * 0.02, Math.sin(t * 0.31 + p.ph * 3) * 0.12 * (1 - lift) + glance * Math.sign(-p.x || 1) * 0.15, sway * 0.6);
      r.set('Hat', 0, 0, -sway * 1.2);
      // both hands hold the book before the chest, a little higher while singing and on long notes;
      // turning a page, the right hand sweeps across
      const up = 0.12 + lift * 0.14 + held * 0.05 + breath * 0.03;
      r.set('LeftArm', -up, -0.5, 0); r.set('RightArm', -up - turn * 0.12, 0.5 + turn * 0.35, 0);
      r.set('LeftForeArm', -1.02 - lift * 0.14 - held * 0.06, 0, 0); r.set('RightForeArm', -1.02 - lift * 0.14 - held * 0.06 - turn * 0.2, turn * 0.25, 0);
      r.apply();
      r.root.updateMatrixWorld(true);
      p.L.getWorldPosition(hl); p.Rh.getWorldPosition(hr);
      hp.copy(hl).add(hr).multiplyScalar(0.5); g.worldToLocal(hp);
      p.book.position.copy(hp).add(V(0, 0.05, 0.03)); p.book.rotation.set(-0.5 - lift * 0.2 + breath * 0.05, r.root.rotation.y, turn * 0.12);
      // golden motes rise as each new note begins
      if (newNote && magic && Math.random() < 0.6) { p.head.getWorldPosition(hl); hl.y += 0.12; magic.now = t; magic.drift(hl, { n: 2, box: V(0.15, 0.1, 0.15), cols: [GOLD, WARM, WHITE], life: 1.8, size: 0.035, rise: 0.55 }); }
    }
  });
  return {
    group: g, pos: c, items: [item], dur: DUR,
    focus: g.localToWorld(V(0, 1.5, 0.6)),
    starWorld: () => (star ? star.getWorldPosition(new THREE.Vector3()) : g.localToWorld(V(0, TH, -R - 1.6))),
    show(t) { state.showT = t; },
  };
}

// ---------------------------------------------------------------- the wish tree
function cardTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d'); const r = rng(5);
  g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(120,90,50,${r() * 0.05})`; g.fillRect(r() * 256, r() * 384, 2, 2); }
  g.strokeStyle = '#b8862e'; g.lineWidth = 6; g.strokeRect(12, 12, 232, 360);
  g.fillStyle = '#7a1a1a'; g.beginPath(); g.arc(128, 40, 12, 0, Math.PI * 2); g.fill();
  // handwriting: loose looping strokes in dark ink
  g.strokeStyle = 'rgba(40,40,70,0.85)'; g.lineWidth = 3.2; g.lineCap = 'round';
  for (let line = 0; line < 6; line++) {
    const y = 100 + line * 42; let x = 34; g.beginPath(); g.moveTo(x, y);
    while (x < 210 - (line === 5 ? 70 : 0)) { const w = 6 + r() * 9; g.quadraticCurveTo(x + w * 0.5, y - 10 - r() * 12, x + w, y + (r() - 0.5) * 4); x += w; if (r() < 0.15) { x += 10; g.moveTo(x, y); } }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildWishTree(ctx, u, side, magic) {
  const { M, scene, anim, reactor, lights } = ctx;
  const c = besidePath(u, side); c.y = heightAt(c.x, c.z);
  const g = new THREE.Group(); g.position.copy(c); scene.add(g);
  const r = rng(404);
  // an old broad tree: a thick leaning trunk that forks into limbs, twigs at the ends
  const barkGeo = [], snowGeo = [], tips = [], limbs = [];
  const grow = (p0, dir, len, rad, depth) => {
    const pts = [p0.clone()]; let p = p0.clone(), d = dir.clone();
    for (let i = 1; i <= 4; i++) { d.add(V((r() - 0.5) * 0.35, (r() - 0.45) * 0.2, (r() - 0.5) * 0.35)).normalize(); p = p.clone().addScaledVector(d, len / 4); pts.push(p); }
    if (depth <= 1) limbs.push({ pts, rad, depth });
    barkGeo.push(taperTube(pts, (t) => rad * (1 - t * 0.55), 12, depth < 2 ? 12 : 7));
    if (depth < 2 && d.y > -0.2) { const sp = pts.map((q) => q.clone().add(V(0, rad * 0.75, 0))); snowGeo.push(taperTube(sp, (t) => rad * 0.55 * (1 - t * 0.7) * Math.min(1, t * 6), 10, 6)); }
    if (depth >= 3) { tips.push({ p: p.clone(), d: d.clone() }); return; }
    const n = depth === 0 ? 4 : 3;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + r() * 0.8, out = V(Math.cos(a), 0, Math.sin(a));
      const nd = d.clone().multiplyScalar(0.55).addScaledVector(out, 0.75).add(V(0, depth === 0 ? 0.35 : 0.15, 0)).normalize();
      const from = pts[Math.min(4, 3 + (k % 2))];
      grow(from, nd, len * (0.62 + r() * 0.15), rad * 0.58, depth + 1);
      // hanging points along the limb too
      if (depth >= 1) tips.push({ p: from.clone().lerp(pts[2], 0.3 + r() * 0.4), d: nd });
    }
  };
  grow(V(0, -0.3, 0), V(0.08, 1, -0.05).normalize(), 3.2, 0.34, 0);
  const bark = mesh(merge(barkGeo), M.bark); g.add(bark);
  g.add(mesh(merge(snowGeo), M.snow));
  // roots flaring into the snow, and a snow mound
  const roots = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + r(); roots.push(taperTube([V(0, 0.5, 0), V(Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5), V(Math.cos(a) * 1.0, -0.15, Math.sin(a) * 1.0)], (t) => 0.2 * (1 - t * 0.8), 10, 8)); }
  g.add(mesh(merge(roots), M.bark));
  const mound = lumpy(new THREE.SphereGeometry(1.4, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0.08, 2, 9); mound.scale(1, 0.18, 1); add(g, mound, M.snow, 0, -0.08, 0);
  // what hangs from it: wish cards on red ribbons with a little bow, and delicate ornaments on gold
  // cords (soft glowing orbs, small glass baubles, tiny gold stars)
  tips.sort(() => r() - 0.5);
  const hangs = tips.filter((q) => q.p.y > 1.6).slice(0, 64);
  const orbsAt = [], cardsAt = [], glassAt = [];
  hangs.forEach((q, i) => { const len = 0.22 + r() * 0.36; const h = { top: q.p.clone(), len, ph: r() * 6, seed: i, star: i % 10 === 7 }; ((i % 5) % 2 === 0 ? cardsAt : i % 5 === 1 ? orbsAt : glassAt).push(h); });
  const orbCols = [new THREE.Color(1, 0.75, 0.4), new THREE.Color(1, 0.6, 0.45), new THREE.Color(1, 0.85, 0.55), new THREE.Color(0.95, 0.7, 0.5), new THREE.Color(1, 0.9, 0.6)];
  const orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), orbsAt.length); orbs.castShadow = false; g.add(orbs);
  const glassCols = [0x9e1b1f, 0x1f5a34, 0xd8b45a, 0xc8d4e8, 0x7a1a3a];
  const glassG = new THREE.SphereGeometry(0.045, 18, 14), starG = facetedStar(0.06, 0.025, 0.02);
  const glass = new THREE.InstancedMesh(glassG, new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.2 }), glassAt.filter((h) => !h.star).length);
  const stars = new THREE.InstancedMesh(starG, M.gold, Math.max(1, glassAt.filter((h) => h.star).length));
  glass.castShadow = stars.castShadow = false; g.add(glass, stars);
  { let a = 0; glassAt.forEach((h) => { if (!h.star) glass.setColorAt(a++, new THREE.Color(glassCols[h.seed % 5])); }); }
  const cardTex = cardTexture();
  const cardMat = new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.85, side: THREE.DoubleSide, emissiveMap: cardTex, emissive: 0xffd9a0, emissiveIntensity: 0.12 });
  const cardGeo = new THREE.PlaneGeometry(0.17, 0.25); cardGeo.translate(0, -0.125, 0);
  const cards = new THREE.InstancedMesh(cardGeo, cardMat, cardsAt.length); cards.castShadow = false; g.add(cards);
  // ribbons (flat red strips) for the cards, fine gold cords for the ornaments, a bow on each card
  const ribG = new THREE.BoxGeometry(1, 1, 1); ribG.translate(0, -0.5, 0);
  const ribbons = new THREE.InstancedMesh(ribG, M.velvetRed, cardsAt.length), cords = new THREE.InstancedMesh(ribG, M.gold, orbsAt.length + glassAt.length);
  const bowG = merge([new THREE.TorusGeometry(0.02, 0.007, 6, 12).rotateY(0.5).translate(-0.018, 0, 0), new THREE.TorusGeometry(0.02, 0.007, 6, 12).rotateY(-0.5).translate(0.018, 0, 0), new THREE.SphereGeometry(0.009, 8, 6)]);
  const bows = new THREE.InstancedMesh(bowG, M.velvetRed, cardsAt.length);
  ribbons.castShadow = cords.castShadow = bows.castShadow = false; g.add(ribbons, cords, bows);
  // a string of warm fairy lights spiralling up the trunk and along the main limbs, and red bows
  // tied on the limbs
  const fairy = [];
  for (const L of limbs) {
    const curve = new THREE.CatmullRomCurve3(L.pts), n = Math.round(curve.getLength() * (L.depth ? 9 : 12)), turns = curve.getLength() * (L.depth ? 1.4 : 1.8);
    for (let i = 0; i < n; i++) {
      const k = i / n, p = curve.getPointAt(k), tg = curve.getTangentAt(k), a = k * turns * Math.PI * 2;
      const side1 = new THREE.Vector3(0, 1, 0).cross(tg).normalize(); if (side1.lengthSq() < 0.1) side1.set(1, 0, 0);
      const side2 = tg.clone().cross(side1).normalize(), rr = L.rad * (1 - k * 0.55) * 1.08 + 0.012;
      fairy.push({ p: p.clone().addScaledVector(side1, Math.cos(a) * rr).addScaledVector(side2, Math.sin(a) * rr), h: p.y, ph: r() * 6 });
    }
    if (L.depth === 1) { const bp = curve.getPointAt(0.45); const b = makeBow(M.velvetRed, 0.2); b.position.copy(bp).add(V(0, L.rad * 0.9, 0)); b.lookAt(b.position.clone().add(V(bp.x, 0, bp.z).normalize())); g.add(b); }
  }
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), fairy.length);
  { const oo = new THREE.Object3D(); fairy.forEach((f, i) => { oo.position.copy(f.p); oo.updateMatrix(); fl.setMatrixAt(i, oo.matrix); }); }
  fl.castShadow = false; g.add(fl);
  const fhMax = Math.max(...fairy.map((f) => f.h));
  // a lantern light under the boughs (in the pool), and a little sign
  const glow = new THREE.PointLight(0xffc488, 2.0, 9, 2); glow.position.set(0, 2.6, 0.8); g.add(glow); lights.push(glow);
  {
    const f = frameAt(u);
    const st = signTex(['THE WISH TREE', 'hang a wish · watch it fly'], { w: 1024, h: 360, bg: '#3a2414', fg: '#efc867', font: 'bold 104px Georgia' });
    const sm = new THREE.MeshPhysicalMaterial({ map: st.map, bumpMap: st.bumpMap, bumpScale: 2, roughness: 0.55, clearcoat: 0.4 });
    const sgn = new THREE.Group(); const sp = besidePath(u, side - 3.2, -2.6); sgn.position.copy(sp).sub(c); g.add(sgn);
    sgn.rotation.y = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side)) + 0.4;
    add(sgn, RB(0.08, 1.2, 0.08, 0.01), M.timber, 0, 0.55, 0);
    const b = mesh(RB(1.05, 0.38, 0.05, 0.01), [M.timber, M.timber, M.timber, M.timber, sm, M.timber]); b.position.set(0, 1.2, 0.05); sgn.add(b);
    const sn = snowCap(1.05, 0.06, 0.04, 78, M); sn.position.set(0, 1.4, 0.05); sgn.add(sn);
  }
  const state = { showT: -99, boost: 0 };
  const DUR = 10.5;
  const item = reactor.add(c.clone().add(V(0, 2.6, 0)), { radius: 3.5, rise: 1.3, fall: 0.5, update: (lv) => { state.boost = lv; } });
  // a dozen cards fly in the show, one every 0.45 s from 1 s in
  const flyers = cardsAt.map((_, i) => i).sort(() => r() - 0.5).slice(0, 12);
  const flyIdx = new Map(flyers.map((ci, k) => [ci, k]));
  const o = new THREE.Object3D(), tc = new THREE.Color(), q = new THREE.Vector3(), end = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), lastTrail = new Float32Array(cardsAt.length);
  cardsAt.map((_, i) => i).filter((i) => !flyIdx.has(i)).slice(0, 5).forEach((i) => { cardsAt[i].flutter = true; });
  let near = true;
  anim.push((t, dt) => {
    // stays still (and cheap) unless someone is near
    g.getWorldPosition(q); const cam = ctx.camera; near = !cam || cam.position.distanceTo(q) < 55; if (!near) return;
    const s = t - state.showT, on = s >= 0 && s < DUR;
    // the illumination: every 9 s a slow wave of light climbs the trunk, runs out along the limbs and
    // lights the ornaments as it passes (much brighter in the show)
    const waveAt = (hgt) => { const ph = ((t / 9 - hgt / 7) % 1 + 1) % 1; return Math.exp(-Math.pow((ph - 0.5) / 0.07, 2)); };
    fairy.forEach((f, i) => { tc.setRGB(1, 0.72, 0.38).multiplyScalar(1.05 + 0.15 * Math.sin(t * 2.3 + f.ph) + state.boost * 0.3 + waveAt(f.h) * 1.1 + (on ? bump(s, 0.2 + (f.h / fhMax) * 1.2, DUR, 0.15) * 1.3 : 0)); fl.setColorAt(i, tc); });
    fl.instanceColor.needsUpdate = true;
    const cordTo = (im, i, top, end, w) => { q.copy(end).sub(top); const len = q.length(); o.position.copy(top); o.quaternion.setFromUnitVectors(DOWN, q.normalize()); o.scale.set(w, len, w * 0.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix); };
    let ci = 0, gi = 0, si = 0;
    const hangOrn = (h, i, im, k) => {
      const sw = Math.sin(t * 1.1 + h.ph) * 0.045, sz = Math.cos(t * 0.9 + h.ph) * 0.035;
      end.copy(h.top).add(V(sw, -h.len, sz)); cordTo(cords, ci++, h.top, end, 0.004);
      o.position.copy(end); o.quaternion.identity(); o.rotation.set(0, t * 0.4 + h.ph, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(k, o.matrix);
      return end.y;
    };
    orbsAt.forEach((h, i) => {
      const y = hangOrn(h, i, orbs, i);
      const dist = h.top.length() / 5, show = on ? bump(s, 0.3 + dist * 0.8, 3.0 + dist * 0.8 + 4, 0.2) : 0;
      tc.copy(orbCols[i % 5]).multiplyScalar(0.95 + state.boost * 0.5 + show * 1.6 + waveAt(y) * 0.9 + 0.1 * Math.sin(t * 2 + h.ph)); orbs.setColorAt(i, tc);
    });
    glassAt.forEach((h) => { if (h.star) hangOrn(h, 0, stars, si++); else hangOrn(h, 0, glass, gi++); });
    cardsAt.forEach((h, i) => {
      const k = flyIdx.get(i);
      let fly = 0, back = 1;
      if (on && k !== undefined) { const t0 = 1.0 + k * 0.45; fly = Math.max(0, s - t0); back = smooth(DUR - 1.6, DUR, s); }
      // a few cards catch the wind: gusts lift and turn them more than the rest
      const gust = h.flutter ? (0.5 + 0.5 * Math.sin(t * 0.37 + h.ph)) * (0.6 + 0.4 * Math.sin(t * 1.13 + h.ph * 2)) : 0;
      const sw = Math.sin(t * 1.3 + h.ph) * (0.06 + gust * 0.1);
      if (fly > 0 && back < 0.01) {
        // up and away in a widening spiral, turning over, shrinking into a spark
        const a = fly * 2.2 + h.ph, rad = 0.25 + fly * 0.35;
        q.copy(h.top).add(V(Math.cos(a) * rad, -h.len + fly * fly * 0.22 + fly * 0.45, Math.sin(a) * rad));
        o.position.copy(q); o.rotation.set(Math.sin(fly * 3) * 0.6, fly * 4, Math.cos(fly * 2.5) * 0.4); o.scale.setScalar(Math.max(0, 1 - smooth(4.2, 5.2, fly)));
        if (magic && t - lastTrail[i] > 0.06 && fly < 5.2) { lastTrail[i] = t; magic.now = t; const w = g.localToWorld(q.clone()); magic.drift(w, { n: 4, box: V(0.08, 0.08, 0.08), cols: [GOLD, WARM, WHITE], life: 1.4, size: 0.045, rise: -0.08 }); if (fly > 5.0 && fly < 5.07) magic.burst(w, { n: 30, speed: 1.0, cols: [GOLD, WHITE, PINK], life: 1.2, size: 0.04, gravity: 0.2 }); }
        o.updateMatrix(); cards.setMatrixAt(i, o.matrix);
        // its ribbon and bow stay tied to the branch
        cordTo(ribbons, i, h.top, end.copy(h.top).add(V(0, -h.len * 0.5, 0)), 0.014);
        o.position.copy(end); o.rotation.set(0, h.ph, 0); o.scale.setScalar(1); o.updateMatrix(); bows.setMatrixAt(i, o.matrix);
      } else {
        q.copy(h.top).add(V(sw, -h.len + gust * 0.05, Math.cos(t + h.ph) * (0.03 + gust * 0.06)));
        o.position.copy(q); o.rotation.set(gust * 0.5 * Math.sin(t * 2.3 + h.ph), h.ph + Math.sin(t * 0.8 + h.ph) * (0.4 + gust * 0.9), sw * 0.8);
        o.scale.setScalar(k !== undefined && on ? smooth(DUR - 1.6, DUR, s) : 1);
        o.updateMatrix(); cards.setMatrixAt(i, o.matrix);
        cordTo(ribbons, i, h.top, q, 0.014);
        o.position.copy(q).add(V(0, 0.005, 0)); o.rotation.set(0, h.ph + Math.sin(t * 0.8 + h.ph) * (0.4 + gust * 0.9), 0); o.scale.setScalar(1); o.updateMatrix(); bows.setMatrixAt(i, o.matrix);
      }
    });
    for (const im of [orbs, glass, stars, cards, ribbons, cords, bows]) im.instanceMatrix.needsUpdate = true;
    orbs.instanceColor.needsUpdate = true;
    cardMat.emissiveIntensity = 0.12 + state.boost * 0.15 + (on ? bump(s, 0.5, DUR, 0.2) * 0.35 : 0);
    glow.intensity = 2 + state.boost * 1.2 + (on ? bump(s, 0.3, DUR) * 3.5 : 0);
  });
  return {
    group: g, pos: c, items: [item], dur: DUR,
    focus: c.clone().add(V(0, 2.6, 0)),
    crownWorld: () => c.clone().add(V(0, 5.2, 0)),
    show(t) { state.showT = t; },
  };
}

export function stageShows(choir, wish, U) {
  const R = {};
  if (choir) R.choir = { u: U.choir, lead: 0.035, focus: choir.focus, radius: 3.4, items: choir.items, dur: choir.dur,
    play(m, t) {
      choir.show(t);
      m.flash(choir.focus.clone().add(V(0, 0.5, 0)), { color: 0xffc27a, peak: 5, dur: choir.dur - 2, delay: 0.4 });
      // the last chord: the star bursts and gold rains over the bandstand
      const end = 1.2 + CAROL.seconds;
      m.burst(choir.starWorld(), { n: 300, speed: 3.2, cols: [GOLD, WHITE, RED, GREEN], delay: end, life: 2.2, size: 0.06, ring: true, gravity: 0.3 });
      m.drift(choir.focus.clone().add(V(0, 3.2, 0)), { n: 260, box: V(6, 1, 6), cols: [GOLD, WARM], life: 4, size: 0.045, delay: end + 0.2, rise: -0.4 });
    } };
  if (wish) R.wish = { u: U.wish, lead: 0.035, focus: wish.focus, radius: 3.5, items: wish.items, dur: wish.dur,
    play(m, t) {
      wish.show(t);
      m.drift(wish.focus.clone(), { n: 160, box: V(5, 2.5, 5), cols: [GOLD, PINK, ICE], life: 4, size: 0.04, rise: 0.3, delay: 0.3 });
      m.burst(wish.crownWorld().add(V(0, 3.5, 0)), { n: 240, speed: 2.4, cols: [GOLD, WHITE, PINK], delay: 6.4, life: 2.0, size: 0.055, ring: true, gravity: 0.2 });
      m.flash(wish.focus.clone().add(V(0, 0.4, 1)), { color: 0xffc488, peak: 6, dur: 7, delay: 0.3 });
    } };
  return R;
}
