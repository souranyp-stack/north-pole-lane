// Furnishing Santa's living room so it feels lived in (workshop-local metres: floor y = 0, back wall
// at z = BACK, side walls at x = ±HWI): floor-to-ceiling bookcases of well-used books in the back
// corners with a brass rail and a library ladder; heavy velvet drapes with tie-backs and a pelmet on
// both windows; a rocking chair with a knitted throw and a basket of knitting by the tree; a footstool
// with slippers before Santa's armchair and a side table with milk, cookies and a note; a log rack, a
// stack of wrapped presents and an overflowing sack beside the hearth; reading lamps by the books;
// a grandfather clock with a swinging pendulum; and firelight flickering across the floor.
import * as THREE from 'three';
import { RB, mesh, add, lathe, tube, lumpy, signTex, V } from './kit.js';
import { rng } from './util.js';
import { present } from './props.js';
import { makeBow } from './lantern.js';

export function dressLivingRoom(ctx, g, { BACK, HWI, CEIL }) {
  const { M, anim, lights } = ctx;
  const r = rng(808);
  const wood = M.walnut, dark = M.timber;

  // ---- bookcases in the back corners
  const books = [], bands = [];
  const tones = [0x5a1a14, 0x1f3a2a, 0x2a2440, 0x6a4a28, 0x3a1e12, 0x7a5a30, 0x203040, 0x4a1a2a, 0x2e2a22, 0x8a6a3a];
  for (const sx of [-1, 1]) {
    const bc = new THREE.Group(); bc.position.set(sx * 7.95, 0, BACK + 0.24); g.add(bc);
    const BW = 2.5, BH = CEIL - 0.45, BD = 0.42;
    add(bc, RB(BW + 0.12, BH, 0.05, 0.01), wood, 0, BH / 2, -BD / 2 + 0.03);
    for (const x of [-BW / 2, BW / 2]) add(bc, RB(0.07, BH, BD, 0.01), wood, x, BH / 2, 0);
    add(bc, RB(BW + 0.26, 0.16, BD + 0.1, 0.02), wood, 0, BH + 0.06, 0.02);           // cornice
    add(bc, RB(BW + 0.14, 0.14, BD + 0.04, 0.02), wood, 0, 0.07, 0.01);               // plinth
    const shelves = [0.14, 0.78, 1.38, 1.98, 2.58, 3.18, 3.78, 4.38].filter((y) => y < BH - 0.3);
    for (const y of shelves) add(bc, RB(BW - 0.04, 0.035, BD - 0.02, 0.005), wood, 0, y, 0);
    // books: leaning runs, the odd stack lying flat, a few gaps with a trinket
    for (const y0 of shelves.slice(0, -1).map((y) => y + 0.02)) {
      let x = -BW / 2 + 0.06;
      while (x < BW / 2 - 0.08) {
        if (r() < 0.07) { // a trinket: a candle, a little globe, a brass clock
          const k = r();
          if (k < 0.4) add(bc, new THREE.CylinderGeometry(0.035, 0.035, 0.18, 12), M.wax || M.paintCream, x + 0.06, y0 + 0.09, 0.02);
          else if (k < 0.7) { add(bc, new THREE.SphereGeometry(0.07, 18, 12), M.paintBlue, x + 0.07, y0 + 0.14, 0.02); add(bc, new THREE.CylinderGeometry(0.03, 0.05, 0.06, 12), M.brass, x + 0.07, y0 + 0.03, 0.02); }
          else { add(bc, RB(0.12, 0.14, 0.07, 0.02), M.brass, x + 0.07, y0 + 0.07, 0.02); }
          x += 0.17; continue;
        }
        if (r() < 0.06) { // a stack lying flat
          for (let k = 0; k < 3 + Math.floor(r() * 3); k++) books.push({ p: V(sx * 7.95 + x + 0.12, y0 + 0.022 + k * 0.045, BACK + 0.24 - 0.02), s: V(0.22 + r() * 0.04, 0.04, 0.17 + r() * 0.05), rot: V(0, r() * 0.3 - 0.15, 0), c: tones[Math.floor(r() * tones.length)] });
          x += 0.28; continue;
        }
        const h = 0.2 + r() * 0.16, t = 0.025 + r() * 0.035, dpth = 0.15 + r() * 0.08, lean = r() < 0.08 ? 0.25 : (r() - 0.5) * 0.04;
        books.push({ p: V(sx * 7.95 + x + t / 2 + Math.sin(lean) * h / 2, y0 + Math.cos(lean) * h / 2, BACK + 0.24 - 0.16 + dpth / 2), s: V(t, h, dpth), rot: V(0, 0, -lean), c: tones[Math.floor(r() * tones.length)] });
        if (r() < 0.45) bands.push(books[books.length - 1]);
        x += t + 0.002 + Math.abs(Math.sin(lean)) * h;
      }
    }
    // a brass rail along the top and a library ladder leaning on it (right case only)
    add(bc, new THREE.CylinderGeometry(0.014, 0.014, BW, 10), M.brass, 0, BH - 0.35, BD / 2 + 0.12, 0, 0, Math.PI / 2);
    if (sx > 0) {
      const lad = new THREE.Group(); lad.position.set(-0.55, 0, BD / 2 + 0.45); lad.rotation.x = -0.2; bc.add(lad);
      for (const lx of [-0.22, 0.22]) add(lad, RB(0.05, BH - 0.3, 0.05, 0.01), wood, lx, (BH - 0.3) / 2, 0);
      for (let k = 0; k < 11; k++) add(lad, new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8), wood, 0, 0.3 + k * 0.36, 0, 0, 0, Math.PI / 2);
    }
  }
  const bookG = new THREE.BoxGeometry(1, 1, 1);
  const bookM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, emissive: new THREE.Color(0.11, 0.07, 0.045) });   // a little warm bounce
  const bi = new THREE.InstancedMesh(bookG, bookM, books.length), bb = new THREE.InstancedMesh(bookG, M.goldLeaf, bands.length * 2);
  { const o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    books.forEach((b, i) => { o.position.copy(b.p); o.rotation.set(b.rot.x, b.rot.y, b.rot.z); o.scale.copy(b.s); o.updateMatrix(); bi.setMatrixAt(i, o.matrix); bi.setColorAt(i, c.set(b.c).multiplyScalar(1.1 + r() * 0.45)); });
    for (const b of bands) for (const f of [0.78, 0.86]) { o.position.copy(b.p).add(V(0, (f - 0.5) * b.s.y, b.s.z / 2 + 0.001)); o.rotation.set(b.rot.x, b.rot.y, b.rot.z); o.scale.set(b.s.x * 1.02, 0.008, 0.004); o.updateMatrix(); bb.setMatrixAt(k++, o.matrix); }
    bb.count = k; }
  bi.castShadow = bb.castShadow = false; bi.receiveShadow = true; g.add(bi, bb);

  // ---- velvet drapes on the two windows (x = ±4.4): pleated panels to the floor, gathered by
  // tie-backs, under a pelmet on a brass rod
  const drape = (w, h, gather, seed) => {
    const geo = new THREE.PlaneGeometry(w, h, 24, 40), p = geo.attributes.position, rr = rng(seed);
    const ph = rr() * 6;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), v = (y + h / 2) / h;          // 0 at the floor, 1 at the rod
      // gathered toward the outer edge at the tie-back height, flaring below it
      const tie = Math.exp(-Math.pow((v - 0.42) / 0.13, 2));
      const nx = x * (1 - gather * tie) + gather * tie * (w / 2) * Math.sign(gather);
      const pleat = Math.sin((x / w) * Math.PI * 9 + ph) * 0.045 * (1 - tie * 0.6) + Math.sin((x / w) * 31) * 0.008;
      p.setXYZ(i, nx, y, pleat + (1 - v) * 0.03);
    }
    geo.computeVertexNormals(); return geo;
  };
  const velvet = M.velvetRed.clone(); velvet.side = THREE.DoubleSide;
  for (const sx of [-1, 1]) {
    const wx = sx * 4.4, z = BACK + 0.2, top = 4.05;
    for (const side of [-1, 1]) {
      const d = mesh(drape(0.95, top, side * 0.45, 30 + sx * 3 + side), velvet); d.position.set(wx + side * 0.95, top / 2, z); g.add(d);
      add(g, new THREE.TorusGeometry(0.06, 0.018, 8, 16), M.goldLeaf, wx + side * 1.18, top * 0.42, z + 0.07);
      const tb = tube([V(wx + side * 0.95, top * 0.42, z + 0.06), V(wx + side * 1.12, top * 0.42 - 0.03, z + 0.08), V(wx + side * 1.18, top * 0.42, z + 0.07)], 0.014, M.goldLeaf, 12, 6); g.add(tb);
    }
    add(g, new THREE.CylinderGeometry(0.02, 0.02, 2.9, 10), M.brass, wx, top + 0.02, z + 0.05, 0, 0, Math.PI / 2);
    for (const e of [-1, 1]) add(g, new THREE.SphereGeometry(0.045, 14, 10), M.brass, wx + e * 1.47, top + 0.02, z + 0.05);
    add(g, RB(2.8, 0.36, 0.14, 0.03), velvet, wx, top + 0.2, z + 0.1);
    add(g, RB(2.84, 0.05, 0.16, 0.01), M.goldLeaf, wx, top + 0.02, z + 0.1);
  }

  // ---- rocking chair with a knitted throw, and a knitting basket, by the tree
  {
    const rc = new THREE.Group(); rc.position.set(-3.1, 0, -9.3); rc.rotation.y = 0.75; g.add(rc);
    const rock = new THREE.TorusGeometry(1.0, 0.025, 6, 40, Math.PI * 0.34); rock.rotateZ(Math.PI * 1.33); rock.rotateY(Math.PI / 2);
    for (const sx of [-0.24, 0.24]) add(rc, rock, wood, sx, 1.03, 0.0);
    add(rc, RB(0.56, 0.05, 0.5, 0.02), wood, 0, 0.46, 0.0);
    for (const sx of [-0.25, 0.25]) for (const sz of [-0.22, 0.22]) add(rc, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), wood, sx, 0.27, sz);
    for (const sx of [-0.25, 0.25]) add(rc, RB(0.05, 0.9, 0.05, 0.01), wood, sx, 0.9, -0.24, -0.15, 0, 0);
    for (let k = 0; k < 5; k++) add(rc, RB(0.03, 0.7, 0.02, 0.005), wood, -0.16 + k * 0.08, 0.92, -0.25, -0.15, 0, 0);
    add(rc, RB(0.6, 0.08, 0.06, 0.02), wood, 0, 1.35, -0.31, -0.15, 0, 0);
    for (const sx of [-0.28, 0.28]) add(rc, RB(0.05, 0.04, 0.44, 0.01), wood, sx, 0.7, 0.0);
    const throwG = lumpy(new THREE.BoxGeometry(0.5, 0.03, 0.9, 10, 1, 18), 0.02, 6, 3); const tp = throwG.attributes.position;
    for (let i = 0; i < tp.count; i++) { const z = tp.getZ(i); if (z > 0.1) { tp.setY(i, tp.getY(i) - (z - 0.1) * 0.9); tp.setZ(i, 0.1 + (z - 0.1) * 0.35); } }
    throwG.computeVertexNormals();
    const th = mesh(throwG, M.knitRed); th.position.set(0.02, 1.0, -0.22); th.rotation.x = -1.35; rc.add(th);
    anim.push((t) => { rc.rotation.x = Math.sin(t * 0.9) * 0.025; });
    const bk = new THREE.Group(); bk.position.set(-2.35, 0, -8.75); g.add(bk);
    add(bk, lathe([[0, 0], [0.2, 0.0], [0.24, 0.24], [0.25, 0.26]], 28), M.hay || M.burlap, 0, 0, 0);
    for (const [x, z, m] of [[0.06, 0.05, M.knitRed], [-0.07, 0.02, M.knitGreen], [0.0, -0.08, M.paintCream]]) add(bk, new THREE.SphereGeometry(0.085, 16, 12), m, x, 0.26, z);
    for (const sx of [-1, 1]) add(bk, new THREE.CylinderGeometry(0.006, 0.006, 0.42, 6), M.silver, sx * 0.03, 0.38, -0.02, 0.4 * sx, 0, 0.3);
  }

  // ---- a footstool with slippers before Santa's armchair, and a side table with milk and cookies
  {
    const fs = new THREE.Group(); fs.position.set(2.55, 0, -7.95); fs.rotation.y = -0.55; g.add(fs);
    add(fs, RB(0.6, 0.2, 0.42, 0.06), M.velvetRed, 0, 0.3, 0);
    for (const sx of [-0.24, 0.24]) for (const sz of [-0.16, 0.16]) add(fs, new THREE.CylinderGeometry(0.025, 0.018, 0.22, 10), wood, sx, 0.1, sz);
    for (const sx of [-0.1, 0.1]) { const sl = new THREE.Group(); sl.position.set(sx, 0, 0.45); sl.rotation.y = sx * 1.5; fs.add(sl); add(sl, RB(0.11, 0.05, 0.27, 0.025), M.velvetRed, 0, 0.025, 0); add(sl, RB(0.1, 0.045, 0.12, 0.022), M.furWhite, 0, 0.06, 0.05); }
    const st = new THREE.Group(); st.position.set(4.55, 0, -9.85); g.add(st);
    add(st, new THREE.CylinderGeometry(0.33, 0.33, 0.04, 32), wood, 0, 0.68, 0);
    add(st, lathe([[0.04, 0], [0.05, 0.3], [0.035, 0.5], [0.06, 0.66]], 16), wood, 0, 0, 0);
    add(st, lathe([[0, 0], [0.2, 0.01], [0.18, 0.02]], 24), wood, 0, 0.0, 0);
    // a plate of iced cookies, a glass of milk, a note
    add(st, lathe([[0, 0], [0.14, 0], [0.16, 0.015], [0.155, 0.018]], 28), M.paintCream, -0.08, 0.705, 0.04);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; add(st, new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), new THREE.MeshStandardMaterial({ color: 0xb4783e, roughness: 0.8 }), -0.08 + Math.cos(a) * 0.07, 0.725 + (k % 2) * 0.012, 0.04 + Math.sin(a) * 0.07, 0.1, 0, 0.1); }
    const milk = mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 18), new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.25 })); milk.position.set(0.15, 0.75, -0.06); st.add(milk);
    add(st, new THREE.CylinderGeometry(0.039, 0.033, 0.14, 18, 1, true), M.glass, 0.15, 0.77, -0.06);
    const nt = signTex(['For Santa'], { w: 512, h: 256, bg: '#f4ecd8', fg: '#7a1418', font: 'italic 90px Georgia', border: false });
    const note = mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: nt.map, roughness: 0.9 })); note.rotation.x = -Math.PI / 2; note.rotation.z = 0.4; note.position.set(0.06, 0.703, 0.17); st.add(note);
  }

  // ---- beside the hearth: a log rack, a stack of presents, an overflowing sack
  {
    const lr = new THREE.Group(); lr.position.set(-2.55, 0, BACK + 0.4); g.add(lr);
    for (const sx of [-0.35, 0.35]) lr.add(tube([V(sx, 0, 0), V(sx, 0.55, 0), V(sx * 0.9, 0.62, 0)], 0.015, M.iron, 12, 6));
    add(lr, RB(0.74, 0.025, 0.3, 0.005), M.iron, 0, 0.05, 0);
    for (let k = 0; k < 9; k++) { const row = k < 4 ? 0 : k < 7 ? 1 : 2, col = k < 4 ? k : k < 7 ? k - 4 : k - 7; const lg = mesh(new THREE.CylinderGeometry(0.075 + r() * 0.02, 0.08, 0.5, 12), M.bark); lg.rotation.x = Math.PI / 2; lg.position.set(-0.24 + col * 0.16 + row * 0.08, 0.13 + row * 0.14, 0); lr.add(lg); add(lr, new THREE.CircleGeometry(0.075, 12), M.logEnd || M.timber, lg.position.x, lg.position.y, 0.251); }
    const kinds = ['stripes', 'dots', 'plaid', 'stars', 'kraft'], rib = [M.velvetRed, M.goldLeaf, M.velvetGreen, M.paintWhite];
    const pile = new THREE.Group(); pile.position.set(2.55, 0, BACK + 0.55); g.add(pile);
    [[0, 0, 0, 0.55, 0.38, 0.5], [0.05, 0.38, 0.02, 0.42, 0.3, 0.38], [-0.02, 0.68, 0.0, 0.3, 0.24, 0.28], [0.55, 0, 0.1, 0.34, 0.26, 0.32], [-0.5, 0, 0.12, 0.3, 0.42, 0.3]].forEach(([x, y, z, w, h, d], i) => { const p = present(M, w, h, d, kinds[i % 5], rib[i % 4], 300 + i); p.position.set(x, y, z); p.rotation.y = (r() - 0.5) * 0.6; pile.add(p); });
    const sack = new THREE.Group(); sack.position.set(3.25, 0, -9.95); sack.rotation.y = -0.5; g.add(sack);
    const sg = lumpy(new THREE.SphereGeometry(0.45, 32, 20), 0.05, 3.5, 11); sg.scale(1, 1.15, 0.9); sg.translate(0, 0.45, 0);
    sack.add(mesh(sg, M.sackRed));
    add(sack, new THREE.TorusGeometry(0.2, 0.025, 8, 24), M.goldLeaf, 0, 0.9, 0, Math.PI / 2, 0, 0);
    for (let i = 0; i < 3; i++) { const p = present(M, 0.2 + i * 0.03, 0.18, 0.18, kinds[(i + 2) % 5], rib[(i + 1) % 4], 330 + i); p.position.set(-0.1 + i * 0.1, 0.92 + (i % 2) * 0.05, (i - 1) * 0.05); p.rotation.set(0.3 * (i - 1), i, 0.2); sack.add(p); }
    const teddyHead = mesh(new THREE.SphereGeometry(0.09, 16, 12), M.fur || M.leatherBrown); teddyHead.position.set(0.18, 1.0, 0.1); sack.add(teddyHead);
  }

  // ---- a reading lamp by each bookcase: a brass stand and a pleated fabric shade, glowing
  for (const sx of [-1, 1]) {
    const fl = new THREE.Group(); fl.position.set(sx * 6.35, 0, BACK + 0.85); g.add(fl);
    add(fl, lathe([[0, 0], [0.17, 0.0], [0.16, 0.03], [0.03, 0.05]], 24), M.brass, 0, 0, 0);
    add(fl, new THREE.CylinderGeometry(0.014, 0.014, 1.55, 10), M.brass, 0, 0.8, 0);
    const shadeM = new THREE.MeshStandardMaterial({ color: 0xf0d6a8, roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color(1, 0.62, 0.3), emissiveIntensity: 0.55 });
    const sg = new THREE.CylinderGeometry(0.16, 0.26, 0.32, 24, 1, true); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 18) * 0.03; p.setX(i, x * k); p.setZ(i, z * k); } sg.computeVertexNormals(); }
    add(fl, sg, shadeM, 0, 1.62, 0);
    const L = new THREE.PointLight(0xffb468, 7.0, 7.5, 2); L.position.set(sx * 6.35, 1.45, BACK + 0.85); g.add(L); lights.push(L);
  }

  // ---- a grandfather clock on the right wall near the door, its pendulum swinging
  {
    const gc = new THREE.Group(); gc.position.set(HWI - 0.3, 0, -1.9); gc.rotation.y = -Math.PI / 2; g.add(gc);
    add(gc, RB(0.62, 0.32, 0.4, 0.02), wood, 0, 0.16, 0);
    add(gc, RB(0.46, 1.25, 0.32, 0.02), wood, 0, 0.95, 0);
    add(gc, RB(0.6, 0.62, 0.38, 0.02), wood, 0, 1.88, 0);
    add(gc, RB(0.66, 0.12, 0.42, 0.02), wood, 0, 2.24, 0);
    const crown = new THREE.Shape(); crown.moveTo(-0.3, 0); crown.quadraticCurveTo(0, 0.34, 0.3, 0); crown.lineTo(-0.3, 0);
    const cm = mesh(new THREE.ExtrudeGeometry(crown, { depth: 0.36, bevelEnabled: false }), wood); cm.position.set(0, 2.3, -0.18); gc.add(cm);
    const fc = document.createElement('canvas'); fc.width = fc.height = 256; { const x = fc.getContext('2d'); x.fillStyle = '#efe4c8'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.strokeStyle = '#2a1d10'; x.lineWidth = 4; x.beginPath(); x.arc(128, 128, 116, 0, 7); x.stroke(); x.fillStyle = '#2a1d10'; x.font = '26px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i / 12 * Math.PI * 2; x.fillText(n, 128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); }); x.lineWidth = 6; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + 50, 128 - 30); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 - 20, 128 - 82); x.stroke(); }
    const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
    add(gc, new THREE.CircleGeometry(0.22, 40), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.6 }), 0, 1.9, 0.196);
    add(gc, new THREE.TorusGeometry(0.225, 0.015, 8, 40), M.brass, 0, 1.9, 0.2);
    add(gc, new THREE.PlaneGeometry(0.3, 0.95), M.glass, 0, 0.95, 0.165);
    const pend = new THREE.Group(); pend.position.set(0, 1.5, 0.1); gc.add(pend);
    add(pend, new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), M.brass, 0, -0.375, 0);
    add(pend, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24), M.brass, 0, -0.8, 0, Math.PI / 2, 0, 0);
    anim.push((t) => { pend.rotation.z = Math.sin(t * Math.PI) * 0.12; });
  }

  // ---- firelight across the floor before the hearth, flickering with the fire
  {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const gr = x.createRadialGradient(128, 60, 0, 128, 60, 200); gr.addColorStop(0, 'rgba(255,150,70,0.85)'); gr.addColorStop(0.4, 'rgba(255,120,50,0.3)'); gr.addColorStop(1, 'rgba(255,100,40,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
    const glow = mesh(new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2), mat, false, false); glow.position.set(0, 0.04, BACK + 2.6); g.add(glow);
    const spill = new THREE.PointLight(0xff8a40, 3.2, 7, 2); spill.position.set(0, 0.55, BACK + 1.6); g.add(spill); lights.push(spill);
    anim.push((t) => { const f = 0.8 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 13.1 + 1) + 0.05 * Math.sin(t * 23.7); mat.opacity = 0.42 * f; spill.intensity = 3.2 * f; });
  }
}
