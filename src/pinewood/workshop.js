// World A: the toymaker's workshop on Christmas Eve.
// Everything here is modelled from primitives, lathes, extrusions and instancing.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, merge, place, boxUV, flicker, catenary, LOOP } from './util.js';
import { GA, RA, WA, WIN_W, WIN_H, portalMaterial } from './portal.js';
import { windowFrameGeometry, glassMaterial, FRAME } from './windowframe.js';
import { buildFir, dressTree, starGeometry, facetedStar } from './tree.js';
import { makeSnow } from './snow.js';
import { buildFire } from './fire.js';
import { buildStreet } from './street.js';
import { giftPaper, labelTextures, frostTexture } from './textures.js';

const DESK_Y = 0.78;
const RB_ = (w, h, d, r = 0.01, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);
const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const at = (o, v) => { o.position.copy(v); return o; };
const mesh = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };

export function buildWorkshop(M, opts = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const r = rng(77);
  const anim = [];   // functions of t
  const W = 2.6, D = 2.4, Hc = 2.85;

  // ------------------------------------------------------------ room shell
  const floorG = new THREE.PlaneGeometry(W * 2, D * 2); floorG.rotateX(-Math.PI / 2);
  const fuv = floorG.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * W * 2 / 1.3, fuv.getY(i) * D * 2 / 1.3);
  scene.add(mesh(floorG, M.floor, false, true));

  const wallMat = M.plaster;
  const wallWithHole = (w, h, hole) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    if (hole) { const p = new THREE.Path(); p.moveTo(hole[0], hole[1]); p.lineTo(hole[2], hole[1]); p.lineTo(hole[2], hole[3]); p.lineTo(hole[0], hole[3]); p.closePath(); s.holes.push(p); }
    const g = new THREE.ShapeGeometry(s, 4);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6);
    return g;
  };
  // back wall (z = -D) with a window
  const bw = { x0: -0.78, x1: 0.78, y0: 1.0, y1: 2.32 };
  const back = mesh(wallWithHole(W * 2, Hc, [bw.x0, bw.y0, bw.x1, bw.y1]), wallMat, true, true); back.position.z = -D; scene.add(back);
  // front wall (z = +D) with the shop window, facing inward
  const fw = [WA.x - WIN_W / 2 - FRAME, WA.y - WIN_H / 2 - FRAME, WA.x + WIN_W / 2 + FRAME, WA.y + WIN_H / 2 + FRAME];
  const front = mesh(wallWithHole(W * 2, Hc, fw), wallMat, true, true); front.rotation.y = Math.PI; front.position.z = D; scene.add(front);
  // and its outer face, so the room is closed when seen from the street
  const frontOut = mesh(wallWithHole(W * 2, Hc, fw), M.paintGreen, false, false); frontOut.position.z = D + 0.2; scene.add(frontOut);
  const left = mesh(wallWithHole(D * 2, Hc), wallMat, false, true); left.rotation.y = Math.PI / 2; left.position.x = -W; scene.add(left);
  const right = mesh(wallWithHole(D * 2, Hc), wallMat, false, true); right.rotation.y = -Math.PI / 2; right.position.x = W; scene.add(right);
  const ceil = new THREE.PlaneGeometry(W * 2, D * 2); ceil.rotateX(Math.PI / 2);
  const cm = mesh(ceil, M.plaster, false, true); cm.position.y = Hc; scene.add(cm);

  // window reveals (wall thickness) for both openings
  const reveal = [];
  const rv = (x0, y0, x1, y1, zA, zB) => {
    const d = Math.abs(zB - zA), zc = (zA + zB) / 2;
    reveal.push(place(new THREE.BoxGeometry(x1 - x0, 0.02, d), (x0 + x1) / 2, y0 - 0.01, zc));
    reveal.push(place(new THREE.BoxGeometry(x1 - x0, 0.02, d), (x0 + x1) / 2, y1 + 0.01, zc));
    reveal.push(place(new THREE.BoxGeometry(0.02, y1 - y0, d), x0 - 0.01, (y0 + y1) / 2, zc));
    reveal.push(place(new THREE.BoxGeometry(0.02, y1 - y0, d), x1 + 0.01, (y0 + y1) / 2, zc));
  };
  rv(bw.x0, bw.y0, bw.x1, bw.y1, -D, -D - 0.25);
  rv(fw[0], fw[1], fw[2], fw[3], D, D + 0.2);
  scene.add(mesh(boxUV(merge(reveal), 1.2), M.paintCream, true, true));

  // wainscot: rail, panels and baseboard around the room
  const wain = [];
  const panelRun = (len, cx, cz, ry) => {
    const g = [];
    g.push(place(new THREE.BoxGeometry(len, 0.9, 0.025), 0, 0.45, 0));
    g.push(place(RB_(len, 0.06, 0.05, 0.012), 0, 0.92, 0.012));
    g.push(place(RB_(len, 0.14, 0.04, 0.006), 0, 0.07, 0.01));
    const n = Math.max(1, Math.round(len / 0.62));
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * (len / n);
      g.push(place(RB_(len / n - 0.12, 0.56, 0.03, 0.01), x, 0.5, 0.012));
    }
    const m = merge(g); place(m, cx, 0, cz, 0, ry, 0); wain.push(m);
  };
  panelRun(W * 2, 0, -D + 0.013, 0);
  panelRun(D * 2, W - 0.013, 0, -Math.PI / 2);
  panelRun(2.75, -W + 0.013, 1.025, Math.PI / 2);   // left wall, in front of the chimney breast
  panelRun(W - 1.03, -(W + 1.03) / 2, D - 0.013, Math.PI);
  panelRun(W - 1.03, (W + 1.03) / 2, D - 0.013, Math.PI);
  void 0;
  scene.add(mesh(boxUV(merge(wain), 1), M.paintGreen, true, true));

  // ceiling beams
  const beams = [];
  for (const z of [-1.75, -0.55, 0.65, 1.85]) beams.push(place(RB_(W * 2, 0.2, 0.17, 0.02), 0, Hc - 0.1, z));
  scene.add(mesh(boxUV(merge(beams), 0.6), M.walnutBox(1), true, true));

  // ------------------------------------------------------------ windows
  const frameMat = M.paintGreen;
  const shopFrame = mesh(boxUV(windowFrameGeometry(), 1), frameMat, true, true);
  shopFrame.position.copy(WA); scene.add(shopFrame);
  const shopGlassMat = glassMaterial();
  const shopGlass = new THREE.Mesh(new THREE.PlaneGeometry(WIN_W, WIN_H), shopGlassMat);
  shopGlass.position.copy(WA); shopGlass.rotation.y = Math.PI; scene.add(shopGlass);

  // back window: frame, sash bars, glass with frosted corners, a snowy night beyond
  const bwF = [];
  const bwc = [(bw.x0 + bw.x1) / 2, (bw.y0 + bw.y1) / 2], bwW = bw.x1 - bw.x0, bwH = bw.y1 - bw.y0;
  bwF.push(place(RB_(bwW + 0.16, 0.08, 0.12, 0.01), bwc[0], bw.y1 + 0.04, -D + 0.02));
  bwF.push(place(RB_(bwW + 0.3, 0.05, 0.24, 0.012), bwc[0], bw.y0 - 0.025, -D + 0.06));   // sill
  bwF.push(place(RB_(0.08, bwH, 0.12, 0.01), bw.x0 - 0.04, bwc[1], -D + 0.02));
  bwF.push(place(RB_(0.08, bwH, 0.12, 0.01), bw.x1 + 0.04, bwc[1], -D + 0.02));
  bwF.push(place(RB_(0.035, bwH, 0.05), bwc[0], bwc[1], -D - 0.1));
  for (const y of [-bwH / 6, bwH / 6]) bwF.push(place(RB_(bwW, 0.035, 0.05), bwc[0], bwc[1] + y, -D - 0.1));
  scene.add(mesh(boxUV(merge(bwF), 1), M.paintCream, true, true));
  // frost ferns grown in from the edges of each pane, and the glass itself catching the room
  const frost = frostTexture({ w: 1024, h: Math.round(1024 * bwH / bwW), cols: 2, rows: 3, seed: 5 });
  const bGlass = new THREE.Mesh(new THREE.PlaneGeometry(bwW, bwH), new THREE.MeshStandardMaterial({ color: 0xdfe8f4, roughness: 0.45, transparent: true, alphaMap: frost, opacity: 0.82, depthWrite: false, emissive: new THREE.Color(0.02, 0.025, 0.035) }));
  bGlass.position.set(bwc[0], bwc[1], -D - 0.11); scene.add(bGlass);
  const bGlassR = new THREE.Mesh(new THREE.PlaneGeometry(bwW, bwH), glassMaterial()); bGlassR.material.envMapIntensity = 0.35;
  bGlassR.position.set(bwc[0], bwc[1], -D - 0.105); scene.add(bGlassR);
  // the town below the hill, in 3D (src/street.js)
  const street = buildStreet(M, anim); scene.add(street.group);
  // night air over the town: only things beyond the room (> 12 m) fade into it
  scene.fog = new THREE.Fog(new THREE.Color(0.022, 0.032, 0.06), 12, 190);
  const outSnow = makeSnow({ count: 2200, center: new THREE.Vector3(0, 0, -4.4), radius: 1.8, bottom: 0, height: 3.4, size: 0.012, speed: 0.5, sway: 0.12, color: new THREE.Color(0.5, 0.55, 0.66), seed: 3 });
  scene.add(outSnow.points); anim.push((t) => outSnow.set(t));
  // snow on the outer sill
  const sillSnow = mesh(RB_(bwW + 0.2, 0.06, 0.2, 0.025), M.snow, false, true); sillSnow.position.set(bwc[0], bw.y0 - 0.02, -D - 0.32); scene.add(sillSnow);

  // fairy lights draped across the back window
  const fairy = [];
  const addString = (pts, every = 1) => { pts.forEach((p, i) => { if (i % every === 0) fairy.push(p); }); return pts; };
  const s1 = catenary(new THREE.Vector3(bw.x0 - 0.15, bw.y1 + 0.12, -D + 0.08), new THREE.Vector3(bw.x1 + 0.15, bw.y1 + 0.12, -D + 0.08), 0.22, 28);
  addString(s1);
  const s2 = catenary(new THREE.Vector3(bw.x0 - 0.15, bw.y1 + 0.12, -D + 0.08), new THREE.Vector3(bw.x0 - 0.62, Hc - 0.2, -D + 0.08), 0.08, 12); addString(s2);
  const s3 = catenary(new THREE.Vector3(bw.x1 + 0.15, bw.y1 + 0.12, -D + 0.08), new THREE.Vector3(bw.x1 + 0.62, Hc - 0.2, -D + 0.08), 0.08, 12); addString(s3);
  for (const s of [s1, s2, s3]) scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), 60, 0.0018, 4), M.iron, false, false));

  // ------------------------------------------------------------ fireplace on the left wall
  const fx = -W, fd = 0.42, fz0 = -2.25, fz1 = -0.35, fzc = (fz0 + fz1) / 2;
  const op = { z0: fzc - 0.38, z1: fzc + 0.38, y0: 0.13, y1: 0.92 };
  const brk = [];
  const bxw = (x0, x1, y0, y1, z0, z1) => brk.push(place(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  bxw(fx, fx + fd, 0, Hc, fz0, op.z0);
  bxw(fx, fx + fd, 0, Hc, op.z1, fz1);
  bxw(fx, fx + fd, op.y1, Hc, op.z0, op.z1);
  bxw(fx, fx + fd, 0, op.y0, op.z0, op.z1);
  scene.add(mesh(boxUV(merge(brk), 1), M.brick, true, true));
  // firebox: splayed sooty side walls, back and smoke shelf, set inside the opening so no face
  // shares a plane with the brickwork around it
  {
    const sootMat = M.brickSoot.clone(); sootMat.color = new THREE.Color(0.075, 0.065, 0.06);
    const quad = (A, B, C, D) => {
      // A-B bottom edge, D-C top edge; UVs in metres so the bricks keep their size
      const g = new THREE.BufferGeometry();
      const wdt = A.distanceTo(B), hgt = A.distanceTo(D);
      g.setAttribute('position', new THREE.Float32BufferAttribute([...A.toArray(), ...B.toArray(), ...C.toArray(), ...A.toArray(), ...C.toArray(), ...D.toArray()], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, wdt, 0, wdt, hgt, 0, 0, wdt, hgt, 0, hgt], 2));
      g.computeVertexNormals();
      return g;
    };
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const xf = fx + fd - 0.004, xb = fx + 0.035, sp = 0.13, yb = op.y0 + 0.003, yt = op.y1 - 0.003;
    const zf0 = op.z0 + 0.003, zf1 = op.z1 - 0.003, zb0 = op.z0 + sp, zb1 = op.z1 - sp;
    const fbParts = [
      quad(V3(xb, yb, zb0), V3(xb, yb, zb1), V3(xb + 0.06, yt, zb1), V3(xb + 0.06, yt, zb0)),   // back, leaning in toward the top
      quad(V3(xf, yb, zf0), V3(xb, yb, zb0), V3(xb + 0.06, yt, zb0), V3(xf, yt, zf0)),          // left side
      quad(V3(xb, yb, zb1), V3(xf, yb, zf1), V3(xf, yt, zf1), V3(xb + 0.06, yt, zb1)),          // right side
      quad(V3(xb + 0.06, yt, zb0), V3(xb + 0.06, yt, zb1), V3(xf, yt, zf1), V3(xf, yt, zf0)),   // smoke shelf
      quad(V3(xf, yb, zf1), V3(xf, yb, zf0), V3(xb, yb, zb0), V3(xb, yb, zb1)),                 // floor
    ];
    const fbm = mesh(merge(fbParts), sootMat, false, true); fbm.material.side = THREE.DoubleSide; scene.add(fbm);
  }
  // hearth and mantel
  const hearth = mesh(boxUV(RB_(0.48, 0.1, 2.05, 0.012), 1), new THREE.MeshStandardMaterial({ color: 0x5a554e, roughness: 0.7, normalMap: M.tex.plaster.normalMap, roughnessMap: M.tex.plaster.roughnessMap }), false, true);
  hearth.position.set(fx + fd + 0.2, 0.05, (fz0 + fz1) / 2); scene.add(hearth);
  const mantel = mesh(boxUV(RB_(0.3, 0.08, 2.2, 0.012), 1.4), M.walnutBox(1), true, true);
  mantel.position.set(fx + fd + 0.1, 1.2, (fz0 + fz1) / 2); scene.add(mantel);
  for (const z of [fz0 + 0.12, fz1 - 0.12]) { const c = mesh(boxUV(RB_(0.14, 0.18, 0.1, 0.01), 1.4), M.walnutBox(1)); c.position.set(fx + fd + 0.05, 1.07, z); scene.add(c); }
  // the fire itself (src/fire.js): grate, glowing logs, coals, flames, sparks and its light
  const fireOut = buildFire({ M, anim, worldPos: new THREE.Vector3(fx + 0.2, op.y0, fzc) });
  const fire = fireOut.group; fire.position.set(fx + 0.2, op.y0, fzc); scene.add(fire);
  fireOut.sparkMat.uniforms.uPx.value = 1300 * (window.innerHeight * window.devicePixelRatio) / 1080; // same look at any resolution

  // stockings with knitted texture on brass hooks
  const boot = new THREE.Shape();
  boot.moveTo(-0.07, 0); boot.lineTo(0.07, 0); boot.lineTo(0.07, -0.26);
  boot.bezierCurveTo(0.07, -0.36, 0.06, -0.37, 0.13, -0.38); boot.bezierCurveTo(0.2, -0.39, 0.22, -0.46, 0.15, -0.47);
  boot.lineTo(-0.03, -0.47); boot.bezierCurveTo(-0.08, -0.47, -0.08, -0.42, -0.07, -0.36); boot.closePath();
  const bootG = new THREE.ExtrudeGeometry(boot, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 6, curveSegments: 24 });
  const buv = bootG.attributes.uv; for (let i = 0; i < buv.count; i++) buv.setXY(i, buv.getX(i) * 2.2 + 0.5, buv.getY(i) * 1.6 + 0.85);
  [[fzc - 0.62, M.knitRed], [fzc + 0.58, M.knitGreen], [fzc + 0.86, M.knitRed]].forEach(([z, m], i) => {
    const st = new THREE.Group();
    const b = mesh(bootG, m); b.rotation.y = Math.PI / 2; st.add(b);
    const cuff = mesh(RB_(0.06, 0.07, 0.19, 0.025), i === 1 ? M.knitRed : M.knitGreen); cuff.position.set(0.0, -0.02, -0.0); st.add(cuff);
    const hook = mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 16, Math.PI * 1.3), M.brass); hook.position.set(0, 0.03, 0); hook.rotation.y = Math.PI / 2; st.add(hook);
    st.position.set(fx + fd + 0.24, 1.13, z); st.rotation.x = (i - 1) * 0.03;
    scene.add(st);
  });

  // garland across the mantel with tiny lights, and a wreath above
  const twig = makeTwigInstancer(M, r);
  const gPts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40; gPts.push(new THREE.Vector3(fx + fd + 0.24 + Math.sin(t * Math.PI * 4) * 0.01, 1.2 - Math.sin(t * Math.PI * 3) ** 2 * 0.09, fz0 - 0.05 + t * (fz1 - fz0 + 0.1))); }
  twig.rope(gPts, 0.03);
  twig.along(gPts, 0.012, 0.12, 7);
  addString(gPts, 2);
  const wreathC = new THREE.Vector3(fx + fd + 0.02, 1.78, (fz0 + fz1) / 2);
  const wreathPts = [];
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; wreathPts.push(wreathC.clone().add(new THREE.Vector3(0.0, Math.sin(a) * 0.22, Math.cos(a) * 0.22))); }
  twig.rope(wreathPts.slice(0, -1), 0.045, true);
  twig.along(wreathPts, 0.01, 0.11, 8, new THREE.Vector3(1, 0, 0));
  const bow = makeBow(M.clothRed, 0.09); bow.position.copy(wreathC).add(new THREE.Vector3(0.05, -0.2, 0)); bow.rotation.y = Math.PI / 2; scene.add(bow);
  scene.add(twig.build());
  // mantel candles and pine cones
  const candles = [];
  for (const [z, h] of [[fzc - 0.8, 0.16], [fzc - 0.66, 0.11], [fzc + 0.75, 0.13]]) candles.push(makeCandle(M, scene, anim, new THREE.Vector3(fx + fd + 0.1, 1.24, z), h, candles.length + 3));

  // ------------------------------------------------------------ desk
  const desk = new THREE.Group(); desk.position.set(0, 0, -0.55); scene.add(desk);
  const top = mesh(RB_(1.62, 0.05, 0.82, 0.012, 4), M.desk); top.position.y = DESK_Y - 0.025; desk.add(top);
  const wal = M.walnutBox(1.4);
  const deskParts = [];
  for (const sx of [-1, 1]) {
    deskParts.push(place(new THREE.BoxGeometry(0.42, 0.67, 0.76), sx * 0.58, 0.395, 0));
    deskParts.push(place(RB_(0.46, 0.06, 0.8, 0.01), sx * 0.58, 0.03, 0));
  }
  deskParts.push(place(new THREE.BoxGeometry(0.74, 0.5, 0.03), 0, 0.4, 0.3));
  deskParts.push(place(new THREE.BoxGeometry(0.74, 0.08, 0.7), 0, 0.69, 0));
  desk.add(mesh(boxUV(merge(deskParts), 1.4), wal));
  const fronts = [], pulls = [];
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
    const y = 0.17 + k * 0.205;
    fronts.push(place(RB_(0.38, 0.18, 0.025, 0.006), sx * 0.58, y, 0.39));
    pulls.push(place(new THREE.TorusGeometry(0.03, 0.005, 8, 24, Math.PI), sx * 0.58, y + 0.01, 0.41, 0, 0, Math.PI));
    pulls.push(place(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 16), sx * 0.58 - 0.03, y + 0.01, 0.405, Math.PI / 2, 0, 0));
    pulls.push(place(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 16), sx * 0.58 + 0.03, y + 0.01, 0.405, Math.PI / 2, 0, 0));
  }
  fronts.push(place(RB_(0.7, 0.07, 0.02, 0.005), 0, 0.69, 0.36));
  pulls.push(place(new THREE.TorusGeometry(0.025, 0.004, 8, 24, Math.PI), 0, 0.695, 0.38, 0, 0, Math.PI));
  desk.add(mesh(boxUV(merge(fronts), 1.4), M.walnutBox(1.2)));
  desk.add(mesh(merge(pulls), M.brassPolished));

  // chair behind the desk with a knitted blanket
  const chair = new THREE.Group(); chair.position.set(0.05, 0, -1.38); chair.rotation.y = 0.12; scene.add(chair);
  const cp = [];
  cp.push(place(RB_(0.46, 0.045, 0.44, 0.015), 0, 0.46, 0));
  for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) cp.push(place(new THREE.CylinderGeometry(0.018, 0.014, 0.46, 12), x, 0.23, z, z > 0 ? 0.04 : -0.04, 0, x > 0 ? -0.04 : 0.04));
  for (let i = 0; i < 6; i++) cp.push(place(new THREE.CylinderGeometry(0.009, 0.011, 0.45, 10), -0.17 + i * 0.068, 0.71, -0.19, -0.1, 0, 0));
  cp.push(place(RB_(0.48, 0.07, 0.04, 0.012), 0, 0.95, -0.215, -0.1, 0, 0));
  chair.add(mesh(merge(cp), M.walnutBox(1)));
  const blanket = mesh(RB_(0.46, 0.4, 0.035, 0.015), M.knitGreen); blanket.position.set(0.02, 0.76, -0.255); blanket.rotation.x = -0.1; chair.add(blanket);

  // ------------------------------------------------------------ the snow globe (hero)
  const globe = new THREE.Group(); globe.position.set(GA.x, DESK_Y, GA.z); scene.add(globe);
  const baseProfile = [[0.0, 0], [0.086, 0], [0.09, 0.003], [0.091, 0.011], [0.087, 0.015], [0.083, 0.016], [0.08, 0.019], [0.074, 0.028], [0.072, 0.034], [0.074, 0.039], [0.078, 0.042], [0.077, 0.046], [0.07, 0.048], [0.066, 0.052], [0.062, 0.056], [0.06, 0.06]];
  // the base's top is a cup that stays just below the glass, so nothing of this world sits inside the portal sphere
  for (const rr of [0.052, 0.045, 0.036, 0.026, 0.014, 0.0]) baseProfile.push([rr, (GA.y - DESK_Y) - Math.sqrt(RA * RA - rr * rr) - 0.0025]);
  const base = mesh(lathe(baseProfile, 96), M.walnut); globe.add(base);
  const ring = mesh(new THREE.TorusGeometry(0.0585, 0.0032, 16, 96), M.brassPolished); ring.rotation.x = Math.PI / 2; ring.position.y = 0.0595; globe.add(ring);
  const ring2 = mesh(new THREE.TorusGeometry(0.0785, 0.0018, 12, 96), M.brassPolished); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.043; globe.add(ring2);
  // engraved brass plaque
  const lab = labelTextures({ w: 1024, h: 256, bg: '#b88a45', fg: '#3a2412', border: true, lines: [{ text: 'PINEWOOD', y: 0.42, size: 0.42, spacing: 18 }, { text: 'Christmas Eve', y: 0.8, size: 0.2, italic: true, weight: 400 }] });
  const plaqueMat = new THREE.MeshPhysicalMaterial({ map: lab.map, normalMap: lab.normalMap, normalScale: new THREE.Vector2(-1, -1), metalness: 0.95, roughness: 0.3, clearcoat: 0.4 });
  const plaque = mesh(new THREE.CylinderGeometry(0.0745, 0.0745, 0.013, 48, 1, true, -0.42, 0.84), plaqueMat, false, true);
  plaque.position.y = 0.0315; plaque.rotation.y = 0; globe.add(plaque);
  // the glass: a portal into the village plus a reflective shell over it
  const portalMat = portalMaterial({ fallA: 0x0b1428, fallB: 0x7a6a50, rim: 1 });
  const portal = new THREE.Mesh(new THREE.SphereGeometry(RA * 0.997, 160, 120), portalMat);
  portal.position.set(0, GA.y - DESK_Y, 0); globe.add(portal);
  // the glass reflects the room (Fresnel does the rest); a few faint fingerprints and specks of dust
  // roughen the reflection where they are, which is what makes it read as a real object
  const smudge = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const rs = rng(31);
    g.fillStyle = 'rgb(6,6,6)'; g.fillRect(0, 0, 1024, 512);
    for (let k = 0; k < 7; k++) {
      const cx = 200 + rs() * 700, cy = 120 + rs() * 300, rr = 22 + rs() * 26, a = rs() * 3;
      for (let i = 0; i < 16; i++) { // whorl ridges of a thumbprint
        g.strokeStyle = `rgba(90,90,90,${0.25 + rs() * 0.15})`; g.lineWidth = 2.2;
        g.beginPath(); g.ellipse(cx, cy, rr * (i / 16) * 1.3 + 2, rr * (i / 16) + 2, a, 0.3 + rs(), Math.PI * 2 - 0.3 + rs() * 0.4); g.stroke();
      }
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(160,160,160,${0.3 + rs() * 0.5})`; g.fillRect(rs() * 1024, rs() * 512, 1.5, 1.5); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  })();
  const globeGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 1, roughnessMap: smudge, ior: 1.5, specularIntensity: 1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.5 });
  const globeGlass = new THREE.Mesh(new THREE.SphereGeometry(RA, 160, 120), globeGlassMat);
  globeGlass.position.copy(portal.position); globe.add(globeGlass);

  // ------------------------------------------------------------ desk lamp (key light)
  const lampBase = new THREE.Vector3(-0.52, DESK_Y, -0.86);
  const head = new THREE.Vector3(-0.2, DESK_Y + 0.46, -0.66);
  const aim = new THREE.Vector3(0.02, DESK_Y, -0.5);
  const lamp = new THREE.Group(); scene.add(lamp);
  const lb = mesh(lathe([[0, 0], [0.095, 0], [0.098, 0.006], [0.094, 0.014], [0.07, 0.022], [0.03, 0.03], [0.016, 0.04], [0, 0.04]], 64), M.brass); lb.position.copy(lampBase); lamp.add(lb);
  const elbow = lampBase.clone().add(new THREE.Vector3(0.02, 0.42, 0.02));
  const rod = (a, b, rad) => { const d = b.clone().sub(a); const m = mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 16), M.brass); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); lamp.add(m); };
  rod(lampBase.clone().add(new THREE.Vector3(0, 0.035, 0)), elbow, 0.009);
  rod(elbow, head, 0.008);
  for (const p of [elbow, head]) { const j = mesh(new THREE.SphereGeometry(0.016, 24, 16), M.brassPolished); j.position.copy(p); lamp.add(j); }
  const dir = aim.clone().sub(head).normalize();
  const shade = new THREE.Group(); shade.position.copy(head); shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); lamp.add(shade);
  const shadeProf = [[0.116, -0.1], [0.11, -0.085], [0.085, -0.03], [0.05, 0.015], [0.025, 0.028], [0.012, 0.03]];
  const shadeOut = mesh(lathe(shadeProf, 72), new THREE.MeshPhysicalMaterial({ color: 0x173d28, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.FrontSide }));
  const shadeIn = mesh(lathe(shadeProf.map(([a, b]) => [a - 0.002, b]), 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.95), side: THREE.BackSide }), false, false);
  shade.add(shadeOut, shadeIn);
  const rim = mesh(new THREE.TorusGeometry(0.116, 0.003, 8, 72), M.brassPolished); rim.rotation.x = Math.PI / 2; rim.position.y = -0.1; shade.add(rim);
  const bulb = mesh(new THREE.SphereGeometry(0.026, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.6) }), false, false); bulb.position.y = -0.035; shade.add(bulb);
  const spot = new THREE.SpotLight(new THREE.Color(1.0, 0.78, 0.52), 4.2, 0, 0.72, 0.75, 2);
  spot.position.copy(head).addScaledVector(dir, 0.04);
  spot.target.position.copy(aim);
  spot.castShadow = true; spot.shadow.mapSize.set(4096, 4096); spot.shadow.bias = -0.00008; spot.shadow.normalBias = 0.002; spot.shadow.radius = 3;
  spot.shadow.camera.near = 0.05; spot.shadow.camera.far = 4;
  scene.add(spot, spot.target);
  // the globe's shadow on the desk, with the bright caustic a water-filled sphere focuses into it.
  // (The glass is a portal, so it casts no real shadow; these two decals sit where the lamp's ray
  // through the globe's centre meets the desk, stretched by the angle of the light.)
  {
    const L = spot.position, toG = GA.clone().sub(L);
    const tHit = (DESK_Y - GA.y) / (toG.y / toG.length()), dirN = toG.clone().normalize();
    const hit = GA.clone().addScaledVector(dirN, tHit);
    const mag = (L.distanceTo(GA) + tHit) / L.distanceTo(GA), elong = 1 / Math.abs(dirN.y);
    const ang = Math.atan2(dirN.z, dirN.x);
    const decal = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); return new THREE.CanvasTexture(c); };
    const shadowTex = decal((g) => {
      const gr = g.createRadialGradient(128, 128, 10, 128, 128, 126);
      gr.addColorStop(0, 'rgba(0,0,0,0.12)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.2)'); gr.addColorStop(0.82, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    });
    const causticTex = decal((g) => {
      const gr = g.createRadialGradient(150, 128, 1, 140, 128, 120);
      gr.addColorStop(0, 'rgba(255,246,220,1)'); gr.addColorStop(0.08, 'rgba(255,220,160,0.75)'); gr.addColorStop(0.3, 'rgba(255,190,120,0.18)');
      gr.addColorStop(0.62, 'rgba(255,150,90,0.06)'); gr.addColorStop(0.7, 'rgba(120,170,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    });
    const R0 = RA * mag;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(R0 * 2.2 * elong, R0 * 2.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    sh.rotation.set(-Math.PI / 2, 0, -ang); sh.position.set(hit.x, DESK_Y + 0.0006, hit.z); scene.add(sh);
    const ca = new THREE.Mesh(new THREE.PlaneGeometry(R0 * 0.9 * elong, R0 * 0.9), new THREE.MeshBasicMaterial({ map: causticTex, color: new THREE.Color(2.4, 2.0, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    ca.rotation.set(-Math.PI / 2, 0, -ang); ca.position.set(hit.x - dirN.x * R0 * 0.12, DESK_Y + 0.0008, hit.z - dirN.z * R0 * 0.12); scene.add(ca);
  }
  // spill from the top of the shade onto the wall and ceiling
  const spill = new THREE.PointLight(new THREE.Color(1, 0.75, 0.5), 0.18, 0, 2); spill.position.copy(head).add(new THREE.Vector3(0, 0.05, 0)); scene.add(spill);

  // ------------------------------------------------------------ props on the desk
  const P = (x, z) => new THREE.Vector3(x, DESK_Y, z - 0.55);
  scene.add(makeTrain(M, P(0.48, 0.18), -0.55));
  scene.add(makeNutcracker(M, P(-0.52, 0.12), 0.35));
  scene.add(makeMug(M, P(-0.66, 0.3)));
  scene.add(makeBooks(M, P(0.6, -0.27)));
  scene.add(makePaintPots(M, P(0.68, 0.0)));
  scene.add(makeTools(M, P(-0.18, 0.3), r));
  scene.add(makeShavings(M, P(0.3, 0.24), r, 15));
  scene.add(makeShavings(M, P(-0.42, 0.25), r, 9));
  scene.add(makeGift(M, P(0.3, -0.3), 0.1, 'stripes', 1));
  scene.add(makePineCone(M, P(-0.02, 0.24), 1, r));
  scene.add(makePineCone(M, P(-0.08, 0.3), 0.85, r, 1.3));
  scene.add(makeHolly(M, P(0.02, 0.32), r));
  scene.add(makeBlueprint(P(0.2, 0.3)));
  candles.push(makeCandle(M, scene, anim, P(0.74, -0.22), 0.1, 1));

  // ------------------------------------------------------------ the tree
  const tree = buildFir({ height: 2.15, radius: 0.8, seed: 12, twigLen: 0.135, density: 1.25, barkMat: M.bark, needleColor: new THREE.Color(0.025, 0.094, 0.06), lightCount: 340, lightTurns: 17 });
  const treeG = new THREE.Group(); treeG.position.set(1.72, 0.22, -1.5); scene.add(treeG);
  treeG.add(tree.group);
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0xe2b860, metalness: 1, roughness: 0.18, clearcoat: 0.6 });
  const dressed = dressTree(tree, { seed: 4, count: 52, size: 0.031, bulbSize: 0.0042, icicles: 8, glow: 0.6, materials: [M.baubleRed, M.baubleGold, M.baubleSilver, M.baubleGreen, M.baubleMatte, M.baubleRed], bulbColor: new THREE.Color(6, 3.6, 1.6), drops: 10, canes: 9, cones: 7, stars: 7, garland: 5, beadSize: 0.0052, beadMat });
  treeG.add(dressed.group);
  const star = mesh(facetedStar(0.082, 0.034, 0.022), new THREE.MeshPhysicalMaterial({ color: 0xe8bb62, metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, emissive: new THREE.Color(1, 0.72, 0.32), emissiveIntensity: 0.35 }));
  star.position.set(0, 2.17, 0); star.rotation.y = -0.5; treeG.add(star);
  const starCore = mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5.5, 2.6), toneMapped: false }));
  starCore.position.set(0, 2.17, 0); treeG.add(starCore);
  // half-barrel planter: oak staves with iron hoops
  const barrel = new THREE.CylinderGeometry(0.235, 0.205, 0.24, 96, 6, true);
  {
    const bp = barrel.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), a = Math.atan2(z, x);
      const stave = Math.abs(Math.sin(a * 11)), groove = 1 - 0.012 * Math.pow(1 - stave, 18);
      const bulge = 1 + 0.035 * Math.cos((y / 0.24) * Math.PI);
      bp.setXYZ(i, x * groove * bulge, y, z * groove * bulge);
    }
    barrel.computeVertexNormals();
  }
  const tub = mesh(barrel, M.walnutBox(1)); tub.position.set(0, -0.1, 0); treeG.add(tub);
  const tubIn = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.01, 48), M.charcoal); tubIn.position.y = 0.012; treeG.add(tubIn);
  for (const hy of [-0.19, -0.02]) { const band = mesh(new THREE.TorusGeometry(0.236 + (hy > -0.1 ? -0.004 : -0.002), 0.0045, 8, 96), M.iron); band.rotation.x = Math.PI / 2; band.scale.z = 2.2; band.position.y = hy; treeG.add(band); }
  // knitted skirt with soft folds and a cream band
  const skirtGeo = new THREE.RingGeometry(0.2, 0.82, 200, 6);
  {
    const sp = skirtGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i), y = sp.getY(i), a = Math.atan2(y, x), rr = Math.hypot(x, y);
      const f = (rr - 0.2) / 0.62;
      const fold = (0.012 * Math.sin(a * 9 + 1) + 0.008 * Math.sin(a * 17 + 2) + 0.005 * Math.sin(a * 31)) * f;
      const edge = rr * (1 + 0.03 * Math.sin(a * 9 + 1) * f);
      sp.setXYZ(i, Math.cos(a) * edge, Math.sin(a) * edge, 0.006 + Math.max(0, fold) * 1.5 + (1 - f) * 0.02);
    }
    skirtGeo.computeVertexNormals();
  }
  const skirt = mesh(skirtGeo, M.knitRed); skirt.rotation.x = -Math.PI / 2; skirt.position.set(1.72, 0.002, -1.5); scene.add(skirt);
  [[1.25, -1.15, 0.24, 0.16, 'plaid', 0.3], [1.48, -0.95, 0.18, 0.2, 'dots', -0.4], [2.15, -1.05, 0.28, 0.12, 'stars', 0.2], [1.95, -0.82, 0.14, 0.14, 'kraft', 0.7], [1.35, -1.9, 0.2, 0.22, 'stripes', -0.2]].forEach(([x, z, s, h, k, ry], i) => {
    const gft = makeGift(M, new THREE.Vector3(x, 0.03, z), s, k, i + 2, h); gft.rotation.y = ry; scene.add(gft);
  });
  // warm glow from the bulbs inside the branches
  [[0.15, 0.55, 0.1, 0.22], [-0.12, 1.05, 0.12, 0.16], [0.05, 1.5, -0.05, 0.08]].forEach(([x, y, z, k]) => {
    const L = new THREE.PointLight(new THREE.Color(1, 0.6, 0.28), k, 1.3, 2); L.position.set(1.72 + x, 0.22 + y, -1.5 + z); scene.add(L);
  });
  const treeLight = new THREE.PointLight(new THREE.Color(1, 0.62, 0.3), 0.5, 0, 2); treeLight.position.set(1.72, 1.1, -1.5); scene.add(treeLight);
  const bulbBase = new THREE.Color(6, 3.6, 1.6), bc = new THREE.Color();
  anim.push((t) => {
    const w = (2 * Math.PI) / LOOP;
    for (let i = 0; i < tree.lights.length; i++) {
      const k = 0.75 + 0.25 * Math.sin(t * w * (3 + (i % 5)) + i * 1.7);
      dressed.bulbs.setColorAt(i, bc.copy(bulbBase).multiplyScalar(k));
    }
    dressed.bulbs.instanceColor.needsUpdate = true;
  });

  // ------------------------------------------------------------ shelves, parts cabinet and toys
  scene.add(makeShelves(M, r));
  const back2 = makeShelves(M, r, 1.0); back2.rotation.y = Math.PI / 2; back2.position.set(-2.4, 0, 0.2); scene.add(back2);
  scene.add(makeCabinet(M));
  scene.add(makeRockingHorse(M, new THREE.Vector3(1.55, 0, 0.75), -2.2));
  scene.add(makeRug(M));

  // fairy light bulbs (all strings)
  const fb2 = new THREE.InstancedMesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), fairy.length);
  const fairyBase = new THREE.Color(5, 3.2, 1.5);
  fairy.forEach((p, i) => { fb2.setMatrixAt(i, new THREE.Matrix4().setPosition(p)); fb2.setColorAt(i, fairyBase); });
  scene.add(fb2);

  // ------------------------------------------------------------ light
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.3, 0.24, 0.2), new THREE.Color(0.08, 0.05, 0.03), 0.1); scene.add(hemi);
  // warm bounce from the lamp-lit desk and ceiling (no GI in a forward renderer, so one soft fill)
  const bounce = new THREE.PointLight(new THREE.Color(1, 0.78, 0.55), 1.3, 0, 2); bounce.position.set(0.2, 2.3, 1.0); scene.add(bounce);
  const moon = new THREE.DirectionalLight(new THREE.Color(0.55, 0.66, 1.0), 0.55);
  moon.position.set(-1.4, 4.2, -7); moon.target.position.set(0.3, 0.6, 0);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0003; moon.shadow.radius = 4;
  Object.assign(moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(moon, moon.target);

  return {
    scene, anim, portal, portalMat, globeGlassMat, shopGlassMat, globeCenter: GA,
    hideForEnv: [portal, globeGlass, shopGlass, bulb, shadeIn, fb2, dressed.bulbs, star, starCore, fire, ...candles],
    update(t) { for (const f of anim) f(t); },
  };
}

// ---------------------------------------------------------------- helpers
export function makeTwigInstancer(M, r, color = 0x1b3d20) {
  const mats = [];
  const tmp = new THREE.Object3D();
  const geo = (() => {
    const parts = [];
    const stem = new THREE.CylinderGeometry(0.0012, 0.0018, 1, 4, 1, true); stem.rotateZ(-Math.PI / 2); stem.translate(0.5, 0, 0); parts.push(stem);
    for (let i = 0; i < 22; i++) {
      const s = 0.06 + (i / 22) * 0.9, a = i * 2.4;
      const n = new THREE.CylinderGeometry(0.0012, 0.0085, 0.2, 3); n.translate(0, 0.1, 0);
      n.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(a) * 1.2, 0, -0.75)));
      n.translate(s, 0, 0); parts.push(n);
    }
    return merge(parts);
  })();
  const ropes = [];
  return {
    rope(pts, radius, closed = false) { ropes.push([pts, radius, closed]); },
    along(pts, jitter, len, perPt, axisHint) {
      for (let i = 0; i < pts.length; i++) {
        for (let k = 0; k < perPt; k++) {
          const p = pts[i].clone().add(new THREE.Vector3((r() - 0.5) * jitter * 4, (r() - 0.5) * jitter * 4, (r() - 0.5) * jitter * 4));
          const d = new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).normalize();
          if (axisHint) d.addScaledVector(axisHint, 0.8).normalize();
          tmp.position.copy(p);
          tmp.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d);
          tmp.rotateX(r() * 6.28);
          tmp.scale.setScalar(len * (0.8 + r() * 0.4));
          tmp.updateMatrix(); mats.push(tmp.matrix.clone());
        }
      }
    },
    build() {
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide }), mats.length);
      const c = new THREE.Color();
      mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.setRGB(0.6 + r() * 0.5, 0.75 + r() * 0.4, 0.6 + r() * 0.4)); });
      im.castShadow = true; im.receiveShadow = true;
      const g = new THREE.Group(); g.add(im);
      for (const [pts, radius, closed] of ropes) {
        const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length * 3, radius, 12, closed);
        const p = tg.attributes.position, n = tg.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          const k = (Math.sin(i * 12.9898) * 43758.5453) % 1;
          const d = radius * (0.15 + Math.abs(k) * 0.45);
          p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
        }
        tg.computeVertexNormals();
        g.add(mesh(tg, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.9 })));
      }
      return g;
    },
  };
}

export function makeBow(mat, s) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(s * 0.35, s * 0.12, 12, 32), mat); loop.scale.set(1, 0.6, 0.35); loop.position.x = sx * s * 0.32; loop.rotation.z = sx * 0.25; g.add(loop);
    const tail = mesh(RB_(s * 0.18, s * 0.8, s * 0.04, s * 0.02), mat); tail.position.set(sx * s * 0.15, -s * 0.45, 0); tail.rotation.z = sx * 0.35; g.add(tail);
  }
  const knot = mesh(new THREE.SphereGeometry(s * 0.14, 16, 12), mat); knot.scale.set(1, 1, 0.6); g.add(knot);
  return g;
}

function makeCandle(M, scene, anim, pos, h, seed) {
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  g.add(mesh(lathe([[0, 0], [0.04, 0], [0.042, 0.004], [0.036, 0.008], [0.014, 0.012], [0.012, 0.03], [0.018, 0.034], [0.0, 0.034]], 48), M.brassPolished));
  const wax = mesh(lathe([[0, 0.03], [0.0115, 0.03], [0.0115, 0.03 + h], [0.0105, 0.03 + h + 0.002], [0.004, 0.03 + h - 0.003], [0, 0.03 + h - 0.003]], 32), M.wax); g.add(wax);
  const drip = mesh(new THREE.CapsuleGeometry(0.0025, 0.02, 4, 8), M.wax); drip.position.set(0.0115, 0.03 + h - 0.012, 0); g.add(drip);
  const wick = mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.01, 6), M.charcoal); wick.position.y = 0.03 + h + 0.002; g.add(wick);
  const flame = mesh(lathe([[0, 0], [0.0035, 0.003], [0.0045, 0.008], [0.003, 0.015], [0, 0.024]], 16), M.flame, false, false);
  flame.position.y = 0.03 + h + 0.003; g.add(flame);
  const L = new THREE.PointLight(new THREE.Color(1, 0.6, 0.28), 0.06, 0, 2); L.position.y = 0.03 + h + 0.015; g.add(L);
  anim.push((t) => { const f = flicker(t, seed); flame.scale.set(1, 0.85 + f * 0.3, 1); flame.rotation.z = (f - 0.5) * 0.15; L.intensity = 0.05 + f * 0.035; });
  return g;
}

export function makeTrain(M, pos, ry) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = ry;
  const pine = M.walnutBox(3);
  g.add(at(mesh(boxUV(RB_(0.22, 0.028, 0.075, 0.006), 3), M.pine), new THREE.Vector3(0, 0.032, 0)));
  const boiler = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.13, 40), M.paintRed); boiler.rotation.z = Math.PI / 2; boiler.position.set(0.035, 0.08, 0); g.add(boiler);
  for (const x of [0.0, 0.07]) { const band = mesh(new THREE.CylinderGeometry(0.0355, 0.0355, 0.006, 40), M.brassPolished); band.rotation.z = Math.PI / 2; band.position.set(x, 0.08, 0); g.add(band); }
  const front = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 40), M.iron); front.rotation.z = Math.PI / 2; front.position.set(0.102, 0.08, 0); g.add(front);
  const cab = mesh(boxUV(RB_(0.065, 0.085, 0.082, 0.005), 3), M.paintGreen); cab.position.set(-0.065, 0.088, 0); g.add(cab);
  const roof = mesh(RB_(0.085, 0.01, 0.096, 0.004), M.paintRed); roof.position.set(-0.065, 0.135, 0); g.add(roof);
  for (const z of [-0.042, 0.042]) { const win = mesh(RB_(0.03, 0.03, 0.002, 0.002), M.iron); win.position.set(-0.065, 0.1, z); g.add(win); }
  const chim = mesh(lathe([[0.012, 0], [0.012, 0.03], [0.02, 0.045], [0.022, 0.05], [0.0, 0.05]], 32), M.iron); chim.position.set(0.075, 0.105, 0); g.add(chim);
  const dome = mesh(new THREE.SphereGeometry(0.016, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.brassPolished); dome.position.set(0.02, 0.112, 0); g.add(dome);
  for (const x of [-0.06, 0.06]) for (const z of [-0.044, 0.044]) {
    const wh = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 40), M.paintRed); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.024, z); g.add(wh);
    const hub = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 20), M.brassPolished); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.024, z); g.add(hub);
  }
  const catcher = mesh(new THREE.CylinderGeometry(0.0, 0.04, 0.03, 3), M.pine); catcher.rotation.set(0, 0, -Math.PI / 2); catcher.position.set(0.12, 0.03, 0); catcher.scale.set(1, 1, 1.4); g.add(catcher);
  void pine;
  return g;
}

export function makeNutcracker(M, pos, ry) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = ry;
  const red = M.paintRed, black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.3, clearcoat: 0.8 });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xe8c4a0, roughness: 0.45, clearcoat: 0.5 });
  g.add(mesh(lathe([[0, 0], [0.04, 0], [0.04, 0.012], [0.036, 0.016], [0, 0.016]], 48), M.paintGreen));
  for (const x of [-0.013, 0.013]) { const leg = mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.07, 24), black); leg.position.set(x, 0.05, 0); g.add(leg); }
  g.add(mesh(lathe([[0, 0.08], [0.03, 0.082], [0.032, 0.1], [0.03, 0.13], [0.024, 0.145], [0, 0.145]], 48), red));
  const belt = mesh(new THREE.CylinderGeometry(0.0315, 0.0315, 0.008, 40), black); belt.position.y = 0.092; g.add(belt);
  const buckle = mesh(RB_(0.01, 0.008, 0.004, 0.001), M.brassPolished); buckle.position.set(0, 0.092, 0.031); g.add(buckle);
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.SphereGeometry(0.003, 12, 8), M.brassPolished); b.position.set(0, 0.106 + i * 0.012, 0.031); g.add(b); }
  for (const x of [-1, 1]) { const arm = mesh(new THREE.CapsuleGeometry(0.009, 0.045, 6, 16), red); arm.position.set(x * 0.036, 0.115, 0.004); arm.rotation.z = x * 0.12; g.add(arm); }
  const head = mesh(new THREE.SphereGeometry(0.022, 32, 24), skin); head.scale.set(1, 1.15, 1); head.position.y = 0.168; g.add(head);
  const beard = mesh(new THREE.SphereGeometry(0.02, 24, 16, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), M.clothCream); beard.position.set(0, 0.163, 0.006); g.add(beard);
  for (const x of [-0.008, 0.008]) { const eye = mesh(new THREE.SphereGeometry(0.0025, 10, 8), black); eye.position.set(x, 0.174, 0.02); g.add(eye); }
  const nose = mesh(new THREE.SphereGeometry(0.004, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xc9806a, roughness: 0.4, clearcoat: 0.5 })); nose.position.set(0, 0.168, 0.023); g.add(nose);
  const hat = mesh(lathe([[0, 0.185], [0.024, 0.185], [0.025, 0.24], [0.023, 0.245], [0, 0.245]], 48), black); g.add(hat);
  const band = mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.008, 40), M.brassPolished); band.position.y = 0.192; g.add(band);
  return g;
}

function makeMug(M, pos) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = 2.4;
  const prof = [[0, 0], [0.036, 0], [0.04, 0.004], [0.042, 0.02], [0.043, 0.09], [0.0425, 0.095], [0.039, 0.095], [0.0385, 0.09], [0.0375, 0.01], [0, 0.008]];
  g.add(mesh(lathe(prof, 72), M.ceramicRed));
  const handle = mesh(new THREE.TorusGeometry(0.024, 0.0065, 16, 40, Math.PI * 1.1), M.ceramicRed); handle.position.set(0.045, 0.05, 0); handle.rotation.z = -Math.PI * 0.55; g.add(handle);
  const cocoa = mesh(new THREE.CircleGeometry(0.0378, 48), M.cocoa, false, true); cocoa.rotation.x = -Math.PI / 2; cocoa.position.y = 0.078; g.add(cocoa);
  for (const [x, z, ry] of [[0.008, 0.006, 0.3], [-0.012, -0.004, 1.1], [0.0, -0.016, 2]]) { const mm = mesh(RB_(0.016, 0.012, 0.016, 0.004), M.marshmallow); mm.position.set(x, 0.081, z); mm.rotation.set(0.2, ry, 0.1); g.add(mm); }
  return g;
}

function makeBooks(M, pos) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = 0.2;
  const specs = [[0.26, 0.045, 0.19, M.clothRed, 0], [0.24, 0.038, 0.17, M.clothGreen, 0.12], [0.22, 0.05, 0.16, M.clothBlue, -0.08]];
  let y = 0;
  specs.forEach(([w, h, d, m, ry]) => {
    const b = new THREE.Group(); b.position.y = y + h / 2; b.rotation.y = ry;
    b.add(mesh(RB_(w, h, d, 0.004), m));
    const pages = mesh(RB_(w - 0.01, h - 0.008, d - 0.004, 0.002), M.pages); pages.position.x = 0.006; b.add(pages);
    g.add(b); y += h;
  });
  return g;
}

function makePaintPots(M, pos) {
  const g = new THREE.Group(); g.position.copy(pos);
  const cols = [0x9c1016, 0x1f5a35, 0xd4a83e, 0xf0ece2, 0x1a3a6c];
  cols.forEach((c, i) => {
    const a = i * 1.3, rr = i === 0 ? 0 : 0.05;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const tin = mesh(lathe([[0, 0], [0.022, 0], [0.0225, 0.002], [0.0225, 0.032], [0.021, 0.034], [0.0205, 0.03], [0, 0.03]], 40), M.steel); tin.position.set(x, 0, z); g.add(tin);
    const paint = mesh(new THREE.CircleGeometry(0.0205, 32), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.18, clearcoat: 1 })); paint.rotation.x = -Math.PI / 2; paint.position.set(x, 0.0285, z); g.add(paint);
  });
  const jar = mesh(lathe([[0, 0], [0.028, 0], [0.03, 0.005], [0.03, 0.08], [0.027, 0.082], [0, 0.082]], 40), M.ceramic); jar.position.set(-0.07, 0, -0.06); g.add(jar);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group(); b.position.set(-0.07 + (i - 1.5) * 0.008, 0.04, -0.06 + (i % 2) * 0.008); b.rotation.set((i - 1.5) * 0.12, 0, (i - 1.5) * 0.1);
    b.add(at(mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.14, 12), i % 2 ? M.paintRed : M.walnut), new THREE.Vector3(0, 0.07, 0)));
    b.add(at(mesh(new THREE.CylinderGeometry(0.0045, 0.0042, 0.02, 12), M.steel), new THREE.Vector3(0, 0.15, 0)));
    b.add(at(mesh(new THREE.ConeGeometry(0.0045, 0.018, 12), new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 })), new THREE.Vector3(0, 0.168, 0)));
    g.add(b);
  }
  return g;
}

function makeTools(M, pos, r) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = 0.18;
  const roll = mesh(RB_(0.36, 0.004, 0.2, 0.002), M.leather); roll.position.y = 0.002; g.add(roll);
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Group(); t.position.set(-0.13 + i * 0.065, 0.014, 0.0); t.rotation.set(Math.PI / 2, 0, (r() - 0.5) * 0.08);
    t.add(mesh(lathe([[0, 0], [0.008, 0.002], [0.0105, 0.02], [0.0105, 0.07], [0.009, 0.085], [0.006, 0.09], [0, 0.09]], 24), i % 2 ? M.walnut : M.pine));
    const fer = mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 20), M.brassPolished); fer.position.y = 0.094; t.add(fer);
    const bl = mesh(RB_(i === 2 ? 0.004 : 0.008 + i * 0.002, 0.06, 0.0025, 0.001), M.steel); bl.position.y = 0.13; t.add(bl);
    g.add(t);
  }
  return g;
}

function makeShavings(M, pos, r, n) {
  const geos = [];
  for (let i = 0; i < n; i++) {
    const seg = 64, wdt = 0.006 + r() * 0.006, turns = 0.9 + r() * 0.8, R0 = 0.006 + r() * 0.005;
    const pos3 = [], idx = [];
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, a = t * turns * Math.PI * 2, rr = R0 * (1 - 0.45 * t);
      const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr, cz = t * 0.006;
      pos3.push(cx, cy, cz - wdt / 2, cx, cy, cz + wdt / 2);
      if (s < seg) { const b = s * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos3, 3)); g.setIndex(idx);
    const uv = []; for (let s = 0; s <= seg; s++) uv.push(s / seg, 0, s / seg, 0.1);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    place(g, (r() - 0.5) * 0.2, 0.004, (r() - 0.5) * 0.12, r() * 0.6, r() * 6.28, Math.PI / 2 + (r() - 0.5) * 0.5);
    geos.push(g);
  }
  const m = mesh(merge(geos), new THREE.MeshPhysicalMaterial({ map: M.pine.map, color: 0xf0c48a, roughness: 0.55, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color(1, 0.85, 0.6), emissive: new THREE.Color(0.11, 0.07, 0.03) }));
  m.castShadow = false;
  m.position.copy(pos); return m;
}

export function makeGift(M, pos, s, kind, seed, h = s) {
  const g = new THREE.Group(); g.position.copy(pos);
  const paper = new THREE.MeshPhysicalMaterial({ map: giftPaper(kind, seed), roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const box = mesh(RB_(s, h, s, 0.004), paper); box.position.y = h / 2; g.add(box);
  const rib = kind === 'plaid' || kind === 'kraft' ? M.clothCream : kind === 'stars' ? M.clothRed : M.brassPolished;
  const rw = s * 0.12;
  const r1 = mesh(RB_(s + 0.004, h + 0.004, rw, 0.002), rib); r1.position.y = h / 2; g.add(r1);
  const r2 = mesh(RB_(rw, h + 0.004, s + 0.004, 0.002), rib); r2.position.y = h / 2; g.add(r2);
  const bow = makeBow(rib, s * 0.45); bow.position.y = h + s * 0.06; bow.rotation.x = -Math.PI / 2 + 0.6; g.add(bow);
  return g;
}

function makePineCone(M, pos, sc, r, ry = 0) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.set(0, ry, Math.PI / 2 - 0.15); g.scale.setScalar(sc);
  const scaleGeo = new THREE.SphereGeometry(1, 12, 8); scaleGeo.scale(0.011, 0.0035, 0.009); scaleGeo.translate(0.008, 0, 0);
  const n = 90;
  const im = new THREE.InstancedMesh(scaleGeo, new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.85, normalMap: M.tex.bark.normalMap }), n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const t = i / n, y = -0.03 + t * 0.065, prof = Math.sin(Math.PI * (0.12 + t * 0.85)) * 0.9 + 0.15;
    o.position.set(0, y, 0); o.rotation.set(0, i * 2.39996, 0.55 - t * 0.5); o.scale.setScalar(prof); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  im.castShadow = true; im.receiveShadow = true;
  g.add(im);
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.07, 10), M.bark));
  g.position.y += 0.02 * sc;
  return g;
}

function makeHolly(M, pos, r) {
  const g = new THREE.Group(); g.position.copy(pos);
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0);
  const pts = 7;
  for (let i = 0; i <= pts; i++) { const t = i / pts, y = t * 0.06, w = Math.sin(Math.PI * t) * 0.014; leaf.lineTo(w + (i % 2 ? 0.004 : 0), y); }
  for (let i = pts; i >= 0; i--) { const t = i / pts, y = t * 0.06, w = Math.sin(Math.PI * t) * 0.014; leaf.lineTo(-w - (i % 2 ? 0.004 : 0), y); }
  const lg = new THREE.ExtrudeGeometry(leaf, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2 });
  for (let i = 0; i < 3; i++) { const l = mesh(lg, M.holly); l.rotation.set(-Math.PI / 2 + 0.15, 0, i * 2.1 + r()); l.position.y = 0.004; g.add(l); }
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.SphereGeometry(0.0055, 16, 12), M.berry); b.position.set(Math.cos(i * 2.1) * 0.006, 0.009, Math.sin(i * 2.1) * 0.006); g.add(b); }
  return g;
}

function makeBlueprint(pos) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 724;
  const g = c.getContext('2d');
  g.fillStyle = '#efe5cf'; g.fillRect(0, 0, 1024, 724);
  g.strokeStyle = 'rgba(60,40,30,0.85)'; g.lineWidth = 2.5;
  g.strokeRect(220, 300, 330, 120); g.beginPath(); g.arc(300, 450, 50, 0, 7); g.stroke(); g.beginPath(); g.arc(480, 450, 50, 0, 7); g.stroke();
  g.strokeRect(550, 230, 150, 190); g.strokeRect(520, 210, 210, 25); g.strokeRect(250, 220, 40, 80); g.beginPath(); g.arc(380, 300, 34, Math.PI, 0); g.stroke();
  g.setLineDash([8, 8]); g.beginPath(); g.moveTo(180, 540); g.lineTo(760, 540); g.stroke(); g.setLineDash([]);
  g.font = 'italic 34px Georgia'; g.fillStyle = 'rgba(60,40,30,0.85)'; g.fillText('No. 7  Little Engine', 220, 130); g.font = '22px Georgia'; g.fillText('boiler 3 in.  /  wheels 1¼ in.  /  cab 2½ in.', 220, 600);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = mesh(new THREE.PlaneGeometry(0.297, 0.21), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }), false, true);
  m.rotation.set(-Math.PI / 2, 0, 0.35); m.position.copy(pos); m.position.y += 0.0009;
  return m;
}

function makeShelves(M, r, len = 1.5) {
  const g = new THREE.Group();
  const wood = M.walnutBox(2);
  const toyCols = [M.paintRed, M.paintGreen, M.paintCream, M.brassPolished, M.baubleGold];
  // right wall shelves
  for (const y of [1.28, 1.66, 2.04]) {
    const s = mesh(boxUV(RB_(0.26, 0.03, len, 0.006), 2), wood); s.position.set(2.6 - 0.13, y, 0.85); g.add(s);
    for (let z = 0.85 - len / 2 + 0.05; z < 0.85 + len / 2 - 0.05; z += 0.1 + r() * 0.12) {
      const k = Math.floor(r() * 4);
      if (k === 0) { const b = mesh(RB_(0.06, 0.06, 0.06, 0.006), toyCols[Math.floor(r() * 3)]); b.position.set(2.48, y + 0.045, z); b.rotation.y = r(); g.add(b); }
      if (k === 1) { const top = mesh(lathe([[0, 0], [0.004, 0.005], [0.035, 0.03], [0.036, 0.034], [0.01, 0.05], [0.004, 0.075], [0, 0.075]], 32), toyCols[Math.floor(r() * 3)]); top.position.set(2.48, y + 0.015, z); g.add(top); }
      if (k === 2) { const dr = new THREE.Group(); dr.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 32), M.paintRed)); for (const s of [-1, 1]) { const rim = mesh(new THREE.TorusGeometry(0.05, 0.005, 8, 32), M.brassPolished); rim.rotation.x = Math.PI / 2; rim.position.y = s * 0.035; dr.add(rim); } dr.position.set(2.48, y + 0.05, z); g.add(dr); }
      if (k === 3) { const h = new THREE.Group(); h.add(at(mesh(RB_(0.07, 0.06, 0.06, 0.004), M.paintCream), new THREE.Vector3(0, 0.03, 0))); const roof = mesh(new THREE.CylinderGeometry(0.0, 0.055, 0.04, 4), M.paintRed); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.8); roof.position.y = 0.08; h.add(roof); h.position.set(2.48, y + 0.015, z); g.add(h); }
    }
    for (const z of [0.85 - len / 2 + 0.05, 0.85 + len / 2 - 0.05]) { const br = mesh(RB_(0.2, 0.03, 0.03, 0.006), M.iron); br.position.set(2.5, y - 0.03, z); g.add(br); }
  }
  return g;
}

function makeCabinet(M) {
  const g = new THREE.Group(); g.position.set(-2.6 + 0.2, 0, 1.2); g.rotation.y = Math.PI / 2;
  const wood = M.walnutBox(1.5);
  g.add(at(mesh(boxUV(RB_(1.0, 1.0, 0.38, 0.01), 1.5), wood), new THREE.Vector3(0, 0.5, 0)));
  const fr = [], pulls = [], labels = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
    const px = -0.415 + x * 0.166, py = 0.12 + y * 0.152;
    fr.push(place(RB_(0.15, 0.138, 0.02, 0.004), px, py, 0.195));
    pulls.push(place(new THREE.SphereGeometry(0.008, 12, 8), px, py - 0.03, 0.21));
    labels.push(place(RB_(0.05, 0.026, 0.004, 0.001), px, py + 0.02, 0.207));
  }
  g.add(mesh(boxUV(merge(fr), 2), M.walnutBox(2)));
  g.add(mesh(merge(pulls), M.brassPolished));
  g.add(mesh(merge(labels), M.brass));
  const shelf = mesh(boxUV(RB_(1.0, 0.03, 0.25, 0.006), 2), wood); shelf.position.set(0, 1.55, -0.06); g.add(shelf);
  const jars = [];
  for (let i = 0; i < 5; i++) jars.push(place(lathe([[0, 0], [0.04, 0], [0.042, 0.01], [0.042, 0.12], [0.03, 0.13], [0.03, 0.14], [0, 0.14]], 24), -0.38 + i * 0.19, 1.565, -0.06));
  g.add(mesh(merge(jars), new THREE.MeshPhysicalMaterial({ color: 0xbfd6c8, roughness: 0.08, transmission: 0.0, transparent: true, opacity: 0.45, clearcoat: 1 })));
  const lids = [];
  for (let i = 0; i < 5; i++) lids.push(place(new THREE.CylinderGeometry(0.033, 0.033, 0.014, 24), -0.38 + i * 0.19, 1.715, -0.06));
  g.add(mesh(merge(lids), M.brass));
  return g;
}

export function makeRockingHorse(M, pos, ry) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = ry;
  const wood = M.walnutBox(3);
  const rk = (z) => {
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24 - 0.5; pts.push(new THREE.Vector3(t * 1.0, 0.03 + t * t * 0.32, z)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.018, 10);
  };
  g.add(mesh(merge([rk(-0.12), rk(0.12)]), wood));
  g.add(mesh(merge([place(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12), -0.3, 0.06, 0, Math.PI / 2), place(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12), 0.3, 0.06, 0, Math.PI / 2)]), wood));
  const legs = [];
  for (const [x, z, a] of [[-0.2, -0.08, 0.35], [-0.2, 0.08, 0.35], [0.2, -0.08, -0.35], [0.2, 0.08, -0.35]]) legs.push(place(new THREE.CylinderGeometry(0.022, 0.016, 0.33, 16), x + (a > 0 ? -0.05 : 0.05), 0.2, z, 0, 0, a));
  g.add(mesh(merge(legs), M.paintCream));
  const body = mesh(new THREE.CapsuleGeometry(0.1, 0.32, 12, 24), M.paintCream); body.rotation.z = Math.PI / 2; body.position.y = 0.42; g.add(body);
  const neck = mesh(new THREE.CapsuleGeometry(0.06, 0.18, 10, 20), M.paintCream); neck.position.set(0.26, 0.56, 0); neck.rotation.z = -0.6; g.add(neck);
  const head = mesh(new THREE.CapsuleGeometry(0.05, 0.14, 10, 20), M.paintCream); head.position.set(0.36, 0.64, 0); head.rotation.z = -1.9; g.add(head);
  for (const z of [-0.025, 0.025]) { const ear = mesh(new THREE.ConeGeometry(0.015, 0.05, 12), M.paintCream); ear.position.set(0.31, 0.72, z); g.add(ear); const eye = mesh(new THREE.SphereGeometry(0.008, 12, 8), M.iron); eye.position.set(0.37, 0.67, z * 1.7); g.add(eye); }
  const mane = mesh(new THREE.CapsuleGeometry(0.02, 0.22, 6, 12), M.clothRed); mane.position.set(0.22, 0.62, 0); mane.rotation.z = -0.6; g.add(mane);
  const tail = mesh(new THREE.CapsuleGeometry(0.018, 0.18, 6, 12), M.clothRed); tail.position.set(-0.3, 0.38, 0); tail.rotation.z = -0.5; g.add(tail);
  const saddle = mesh(RB_(0.18, 0.04, 0.22, 0.02), M.paintRed); saddle.position.set(0.0, 0.52, 0); g.add(saddle);
  const dots = [];
  for (let i = 0; i < 30; i++) { const a = i * 2.4, s = i / 30; dots.push(place(new THREE.SphereGeometry(0.012, 8, 6), -0.2 + s * 0.4, 0.42 + Math.sin(a) * 0.085, Math.cos(a) * 0.095)); }
  g.add(mesh(merge(dots), new THREE.MeshPhysicalMaterial({ color: 0x777a7e, roughness: 0.5, clearcoat: 0.5 })));
  return g;
}

function makeRug(M) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 700;
  const g = c.getContext('2d');
  g.fillStyle = '#5e1316'; g.fillRect(0, 0, 1024, 700);
  g.strokeStyle = '#c99d55'; g.lineWidth = 10; g.strokeRect(40, 40, 944, 620);
  g.fillStyle = '#1c2f4a'; g.fillRect(60, 60, 904, 50); g.fillRect(60, 590, 904, 50); g.fillRect(60, 60, 50, 580); g.fillRect(914, 60, 50, 580);
  g.fillStyle = '#c99d55';
  for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(85 + i * 22.6, 85, 6, 0, 7); g.fill(); g.beginPath(); g.arc(85 + i * 22.6, 615, 6, 0, 7); g.fill(); }
  g.save(); g.translate(512, 350);
  for (let k = 5; k > 0; k--) { g.fillStyle = ['#c99d55', '#1c2f4a', '#8a2a22', '#e8d9b5', '#1c2f4a'][k - 1]; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2, rr = (k * 42) * (i % 2 ? 0.75 : 1); g.lineTo(Math.cos(a) * rr * 1.5, Math.sin(a) * rr); } g.fill(); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = mesh(RB_(2.6, 0.012, 1.8, 0.005), new THREE.MeshPhysicalMaterial({ map: t, normalMap: M.tex.cloth.normalMap, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color(0.8, 0.5, 0.4), sheenRoughness: 0.7 }), false, true);
  m.position.set(0, 0.006, -0.35);
  return m;
}
