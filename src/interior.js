// Inside Santa's workshop (workshop-local metres: floor y = 0, the door at z = ED, the hall runs to
// z = -12). Plank floor, panelled walls, timber ceiling with beams and an iron candle chandelier,
// a stone fireplace with a live fire, stockings on the mantel, a dressed tree with a toy train
// circling it, a workbench of toys, toy shelves, an armchair, the Nice List on a lectern, and
// Santa, who greets you at the door, leads you in, and hands you a present.
import * as THREE from 'three';
import { RB, lathe, mesh, add, tube, taperTube, lumpy, signTex, V } from './kit.js';
import { rng, merge, boxUV, clamp, lerp, smooth, catenary } from './util.js';
import { buildFire } from './fire.js';
import { buildFir, dressTree, facetedStar } from './tree.js';
import { makeWreath, present, snowCap } from './props.js';
import { garland } from './props2.js';
import { candle, glowSprite, makeBow, hollySprig } from './lantern.js';
import { buildSanta } from './santa.js';
import { buildGift } from './gift.js';
import { dressLivingRoom } from './livingroom.js';

const HWI = 9.66, BACK = -11.66, FRONT = -0.34, CEIL = 5.6;

function rep(M, set, x, y) { return M.rep(set, x, y); }

function stocking(M, name, color, seed) {
  const g = new THREE.Group();
  const knit = color === 'red' ? M.knitRed : M.knitGreen;
  const leg = mesh(taperTube([V(0, 0, 0), V(0, -0.25, 0), V(0, -0.42, 0.0)], () => 0.075, 12, 20), knit); leg.scale.z = 0.55; g.add(leg);
  const foot = mesh(taperTube([V(0, -0.4, 0), V(0.06, -0.48, 0), V(0.16, -0.49, 0)], (t) => 0.078 - t * 0.012, 12, 20), knit); foot.scale.z = 0.55; g.add(foot);
  const toe = mesh(new THREE.SphereGeometry(0.066, 20, 14), knit); toe.scale.z = 0.55; toe.position.set(0.16, -0.49, 0); g.add(toe);
  const cuff = mesh(lumpy(new THREE.CylinderGeometry(0.088, 0.088, 0.1, 24, 3), 0.008, 40, seed), M.furWhite); cuff.scale.z = 0.62; cuff.position.y = 0.02; g.add(cuff);
  const st = signTex([name], { w: 512, h: 128, bg: '#f4efe6', fg: color === 'red' ? '#8a1418' : '#1d4a30', font: 'italic bold 84px Georgia', border: false });
  const lab = mesh(new THREE.PlaneGeometry(0.15, 0.04), new THREE.MeshStandardMaterial({ map: st.map, roughness: 0.9, transparent: true })); lab.position.set(0, 0.02, 0.058); g.add(lab);
  // a candy cane and a little gift peeking out
  const cp = [V(0, -0.1, 0)]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; cp.push(V(0.03 - Math.cos(a) * 0.03, 0.15 + Math.sin(a) * 0.03, 0)); }
  g.add(tube([V(0.03, -0.1, 0), V(0.03, 0.15, 0), ...cp.slice(1)], 0.008, M.candy, 30, 8));
  return g;
}

function teddy(M, seed = 1) {
  const g = new THREE.Group();
  const fur = M.fur.clone(); fur.color = new THREE.Color(0.95, 0.75, 0.55);
  const body = mesh(lumpy(new THREE.SphereGeometry(0.12, 28, 20), 0.006, 30, seed), fur); body.scale.set(1, 1.15, 0.9); body.position.y = 0.13; g.add(body);
  const head = mesh(lumpy(new THREE.SphereGeometry(0.09, 28, 20), 0.005, 30, seed + 1), fur); head.position.y = 0.31; g.add(head);
  const snout = mesh(new THREE.SphereGeometry(0.04, 20, 14), M.furPale); snout.scale.set(1, 0.8, 0.9); snout.position.set(0, 0.295, 0.075); g.add(snout);
  add(g, new THREE.SphereGeometry(0.014, 12, 8), M.nose, 0, 0.31, 0.11);
  for (const sx of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.035, 16, 12), fur, sx * 0.07, 0.39, -0.01);
    add(g, new THREE.SphereGeometry(0.011, 12, 8), M.eye, sx * 0.035, 0.335, 0.08);
    const arm = mesh(new THREE.CapsuleGeometry(0.035, 0.09, 6, 12), fur); arm.position.set(sx * 0.12, 0.16, 0.03); arm.rotation.z = sx * 0.6; g.add(arm);
    const leg = mesh(new THREE.CapsuleGeometry(0.042, 0.08, 6, 12), fur); leg.position.set(sx * 0.07, 0.04, 0.07); leg.rotation.x = Math.PI / 2.4; g.add(leg);
  }
  const bow = makeBow(M.velvetRed, 0.06); bow.position.set(0, 0.235, 0.08); g.add(bow);
  return g;
}

function toyTrain(M) {
  const g = new THREE.Group();
  const boiler = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 28), M.paintRed); boiler.rotation.z = Math.PI / 2; boiler.position.set(0.04, 0.09, 0); g.add(boiler);
  add(g, RB(0.1, 0.12, 0.11, 0.008), M.paintGreen, -0.08, 0.1, 0);
  add(g, RB(0.13, 0.015, 0.13, 0.005), M.paintBlack, -0.08, 0.165, 0);
  const chim = mesh(lathe([[0.016, 0], [0.016, 0.04], [0.028, 0.06], [0, 0.06]], 16), M.paintBlack); chim.position.set(0.1, 0.13, 0); g.add(chim);
  add(g, RB(0.25, 0.03, 0.1, 0.005), M.paintBlack, 0, 0.035, 0);
  for (const x of [-0.08, 0.0, 0.08]) for (const z of [-0.055, 0.055]) { const w = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 20), M.gold); w.rotation.x = Math.PI / 2; w.position.set(x, 0.03, z); g.add(w); }
  const lamp = mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.2) })); lamp.position.set(0.135, 0.09, 0); g.add(lamp);
  return g;
}

function armchair(M) {
  const g = new THREE.Group();
  add(g, RB(0.95, 0.42, 0.85, 0.08, 4), M.velvetRed, 0, 0.34, 0);
  add(g, RB(0.95, 0.9, 0.22, 0.09, 4), M.velvetRed, 0, 0.85, -0.34);
  for (const sx of [-1, 1]) { add(g, RB(0.18, 0.62, 0.85, 0.08, 4), M.velvetRed, sx * 0.48, 0.5, 0); const wing = mesh(RB(0.16, 0.55, 0.3, 0.07, 4), M.velvetRed); wing.position.set(sx * 0.42, 1.05, -0.24); wing.rotation.y = sx * 0.3; g.add(wing); }
  add(g, RB(0.8, 0.12, 0.7, 0.05, 4), M.velvetRed, 0, 0.6, 0.05);
  for (const [x, z] of [[-0.42, -0.35], [0.42, -0.35], [-0.42, 0.36], [0.42, 0.36]]) add(g, lathe([[0.035, 0], [0.045, 0.06], [0.03, 0.14], [0, 0.14]], 16), M.walnut, x, 0, z);
  for (let i = 0; i < 5; i++) add(g, new THREE.SphereGeometry(0.018, 10, 8), M.gold, -0.36 + i * 0.18, 1.22, -0.23);
  const throwT = new THREE.PlaneGeometry(0.7, 0.5, 16, 12); const p = throwT.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * 0.02 + Math.max(0, -p.getY(i)) * 0.3);
  throwT.computeVertexNormals(); const th = mesh(throwT, new THREE.MeshPhysicalMaterial({ map: M.tex.knitGreen.map, normalMap: M.tex.knitGreen.normalMap, roughness: 0.9, sheen: 0.7, side: THREE.DoubleSide })); th.position.set(0.2, 0.95, -0.15); th.rotation.set(-0.3, 0, 0.3); g.add(th);
  return g;
}

function chandelier(M, anim) {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(0.75, 0.025, 10, 64), M.iron); ring.rotation.x = Math.PI / 2; g.add(ring);
  const ring2 = mesh(new THREE.TorusGeometry(0.4, 0.02, 10, 48), M.iron); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.3; g.add(ring2);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; g.add(tube([V(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75), V(Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4), V(0, 1.2, 0)], 0.012, M.iron, 16, 6)); }
  g.add(tube([V(0, 1.2, 0), V(0, 2.4, 0)], 0.015, M.iron, 6, 6));
  const flames = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const cup = mesh(lathe([[0, 0], [0.035, 0], [0.04, 0.025], [0.02, 0.03], [0, 0.03]], 16), M.iron); cup.position.set(Math.cos(a) * 0.75, 0.0, Math.sin(a) * 0.75); g.add(cup);
    const c = candle(M, { h: 0.14, r: 0.017 }); c.position.copy(cup.position).add(V(0, 0.03, 0)); g.add(c);
    const gl = glowSprite(0xffa050, 0.3, 0.9); gl.position.copy(c.position).add(V(0, c.userData.flameTop + 0.005, 0)); g.add(gl);
    flames.push([c.userData.flame, i]);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; const hs = hollySprig(M, 2.2, 90 + i); hs.position.set(Math.cos(a) * 0.75, 0.02, Math.sin(a) * 0.75); hs.rotation.y = -a; g.add(hs); }
  anim.push((t) => { for (const [f, i] of flames) f.material.uniforms.uTime.value = t + i * 1.7; });
  return g;
}

function niceList() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1536; const g = c.getContext('2d');
  g.fillStyle = '#efe3c4'; g.fillRect(0, 0, 512, 1536);
  const r = rng(12);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(120,90,40,${r() * 0.05})`; g.fillRect(r() * 512, r() * 1536, 2, 2); }
  g.fillStyle = '#7a1418'; g.textAlign = 'center'; g.font = 'italic bold 72px Georgia'; g.fillText('Nice List', 256, 110);
  g.strokeStyle = '#a08040'; g.lineWidth = 2; g.beginPath(); g.moveTo(80, 140); g.lineTo(432, 140); g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#2a1d10'; g.font = 'italic 34px Georgia';
  const names = ['Amelia', 'Noah', 'Sophie', 'Leo', 'Maya', 'Oliver', 'Ava', 'Theo', 'Isla', 'Hugo', 'Lena', 'Arthur', 'Mila', 'Felix', 'Rosa', 'Jonas', 'Elsie', 'Kai', 'Nora', 'Sami', 'Ines', 'Remy', 'Clara', 'Otis', 'You ✔'];
  names.forEach((n, i) => { g.fillText(n, 70, 210 + i * 52); g.fillStyle = '#1d6a3a'; g.fillText('✔', 400, 210 + i * 52); g.fillStyle = i === names.length - 2 ? '#7a1418' : '#2a1d10'; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildInterior(ctx, wg, { ED }) {
  const { M, anim, lights } = ctx;
  const g = new THREE.Group(); wg.add(g);
  const r = rng(321);
  const W = HWI * 2, D = -BACK;
  // ---- floor, walls, ceiling
  const floorM = M.floor.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { floorM[k] = M.floor[k].clone(); floorM[k].repeat.set(W / 2.2, (D + ED) / 2.2); floorM[k].needsUpdate = true; }
  add(g, new THREE.PlaneGeometry(W, D + ED + 0.2).rotateX(-Math.PI / 2), floorM, 0, 0.012, (BACK + ED) / 2, 0, 0, 0, false);
  const plasterM = M.plaster.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { plasterM[k] = M.plaster[k].clone(); plasterM[k].repeat.set(4, 1.2); plasterM[k].needsUpdate = true; }
  const panelM = M.plank.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { panelM[k] = M.plank[k].clone(); panelM[k].repeat.set(6, 0.4); panelM[k].needsUpdate = true; }
  const damask = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const gx = c.getContext('2d');
    gx.fillStyle = '#1d3a2b'; gx.fillRect(0, 0, 1024, 1024);
    const rr = rng(44); for (let i = 0; i < 20000; i++) { gx.fillStyle = `rgba(${rr() < 0.5 ? '0,0,0' : '80,120,90'},${rr() * 0.06})`; gx.fillRect(rr() * 1024, rr() * 1024, 2, 2); }
    const motif = (cx, cy, s) => {
      gx.save(); gx.translate(cx, cy); gx.fillStyle = '#b8954a'; gx.strokeStyle = '#c9a65a'; gx.lineWidth = 3 * s;
      for (const m of [1, -1]) { gx.save(); gx.scale(m, 1);
        gx.beginPath(); gx.moveTo(0, -200 * s); gx.bezierCurveTo(70 * s, -160 * s, 110 * s, -80 * s, 60 * s, -20 * s); gx.bezierCurveTo(120 * s, 20 * s, 120 * s, 120 * s, 40 * s, 160 * s); gx.bezierCurveTo(20 * s, 180 * s, 10 * s, 200 * s, 0, 210 * s); gx.stroke();
        gx.beginPath(); gx.ellipse(55 * s, -100 * s, 16 * s, 34 * s, 0.5, 0, 7); gx.fill(); gx.beginPath(); gx.ellipse(70 * s, 70 * s, 18 * s, 40 * s, -0.4, 0, 7); gx.fill();
        for (let k = 0; k < 5; k++) { gx.beginPath(); gx.arc(30 * s + k * 9 * s, -150 * s + k * 50 * s, 5 * s, 0, 7); gx.fill(); }
        gx.restore(); }
      gx.beginPath(); gx.moveTo(0, -60 * s); gx.lineTo(22 * s, 0); gx.lineTo(0, 60 * s); gx.lineTo(-22 * s, 0); gx.closePath(); gx.fill();
      gx.restore();
    };
    motif(256, 256, 1); motif(768, 768, 1); motif(768, -256, 1); motif(256, 1280, 1); motif(-256, 768, 1); motif(1280, 256, 1);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const c2 = document.createElement('canvas'); c2.width = c2.height = 1024; const g2 = c2.getContext('2d'); g2.drawImage(c, 0, 0);
    const id = g2.getImageData(0, 0, 1024, 1024); for (let i = 0; i < id.data.length; i += 4) { const gold = id.data[i] > 120; const v = gold ? 90 : 215; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; } g2.putImageData(id, 0, 0);
    const rt = new THREE.CanvasTexture(c2); rt.wrapS = rt.wrapT = THREE.RepeatWrapping;
    return { t, rt };
  })();
  const wallpaper = (len, h) => { const t = damask.t.clone(), rt = damask.rt.clone(); t.repeat.set(len / 0.9, h / 0.9); rt.repeat.copy(t.repeat); t.needsUpdate = rt.needsUpdate = true; return new THREE.MeshPhysicalMaterial({ map: t, roughnessMap: rt, roughness: 1, metalness: 0.0, sheen: 0.3, sheenColor: new THREE.Color(0.9, 0.8, 0.5), normalMap: M.tex.plaster.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }); };
  const panelWood = M.walnut.clone(); panelWood.color = new THREE.Color(1.5, 1.25, 1.05);
  const wall = (len, x, z, ry) => {
    const w = new THREE.Group(); w.position.set(x, 0, z); w.rotation.y = ry; g.add(w);
    add(w, new THREE.PlaneGeometry(len, CEIL - 1.3), wallpaper(len, CEIL - 1.3), 0, 1.3 + (CEIL - 1.3) / 2, 0, 0, 0, 0, false);
    add(w, new THREE.PlaneGeometry(len, 1.3), panelWood, 0, 0.65, 0.0, 0, 0, 0, false);
    // raised panels: a moulded frame around each panel, a chair rail and a skirting board
    const n = Math.max(1, Math.round(len / 1.0)), pw = len / n;
    for (let i = 0; i < n; i++) {
      const cx = -len / 2 + (i + 0.5) * pw;
      add(w, RB(pw - 0.2, 0.86, 0.025, 0.008), panelWood, cx, 0.68, 0.0125);
      for (const [dx, dy, ww, hh] of [[0, 0.43 + 0.025, pw - 0.14, 0.04], [0, -0.43 - 0.025, pw - 0.14, 0.04], [(pw - 0.14) / 2, 0, 0.04, 0.94], [-(pw - 0.14) / 2, 0, 0.04, 0.94]]) add(w, RB(ww, hh, 0.035, 0.012), panelWood, cx + dx, 0.68 + dy, 0.02);
    }
    add(w, RB(len, 0.09, 0.07, 0.015), panelWood, 0, 1.3, 0.035);
    add(w, RB(len, 0.2, 0.045, 0.012), panelWood, 0, 0.1, 0.022);
    // crown moulding under the ceiling
    add(w, RB(len, 0.14, 0.12, 0.02), M.paintCream, 0, CEIL - 0.07, 0.06);
    return w;
  };
  wall(W, 0, BACK, 0);
  wall(D - 0.3, -HWI, (BACK + FRONT) / 2, Math.PI / 2);
  wall(D - 0.3, HWI, (BACK + FRONT) / 2, -Math.PI / 2);
  for (const sx of [-1, 1]) { const fw = wall(HWI - 3.2, sx * (3.2 + (HWI - 3.2) / 2), FRONT, Math.PI); void fw; }
  // vestibule lining
  for (const sx of [-1, 1]) { const vw = new THREE.Group(); vw.position.set(sx * 2.86, 0, ED / 2 - 0.15); vw.rotation.y = -sx * Math.PI / 2; g.add(vw); add(vw, new THREE.PlaneGeometry(ED + 0.3, CEIL - 1.3), plasterM, 0, 1.3 + (CEIL - 1.3) / 2, 0, 0, 0, 0, false); add(vw, new THREE.PlaneGeometry(ED + 0.3, 1.3), panelM, 0, 0.65, 0, 0, 0, 0, false); }
  add(g, new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ ...rep(M, M.tex.plank, 6, 4), color: 0x8a6a50, roughness: 0.85 }), 0, CEIL, BACK / 2, 0, 0, 0, false);
  add(g, new THREE.PlaneGeometry(5.8, ED + 0.3).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9 }), 0, CEIL, ED / 2 - 0.15, 0, 0, 0, false);
  for (let z = -1.2; z > BACK; z -= 2.1) add(g, boxUV(new THREE.BoxGeometry(W, 0.28, 0.24)), M.timber, 0, CEIL - 0.14, z);
  add(g, boxUV(new THREE.BoxGeometry(0.3, 0.32, D)), M.timber, 0, CEIL - 0.3, BACK / 2);
  // ---- fireplace: stone breast, recessed sooty firebox, hearth, mantel
  const FB = new THREE.Group(); FB.position.set(0, 0, BACK); g.add(FB);
  const stoneM = M.stoneIn.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { stoneM[k] = M.stoneIn[k].clone(); stoneM[k].repeat.set(0.9, 0.9); stoneM[k].needsUpdate = true; }
  for (const sx of [-1, 1]) add(FB, boxUV(new THREE.BoxGeometry(1.05, 1.4, 1.0)), stoneM, sx * 1.25, 0.7, 0.5);
  add(FB, boxUV(new THREE.BoxGeometry(3.55, 4.2, 1.0)), stoneM, 0, 1.4 + 2.1, 0.5);
  const soot = M.brickSoot.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) { soot[k] = M.brickSoot[k].clone(); soot[k].repeat.set(1.2, 1.2); soot[k].needsUpdate = true; } soot.color = new THREE.Color(0.45, 0.4, 0.38);
  add(FB, new THREE.BoxGeometry(1.45, 1.4, 0.05), soot, 0, 0.7, 0.03);
  for (const sx of [-1, 1]) { const sw = mesh(new THREE.PlaneGeometry(0.85, 1.4), soot); sw.position.set(sx * 0.72, 0.7, 0.45); sw.rotation.y = -sx * Math.PI / 2; FB.add(sw); }
  add(FB, new THREE.PlaneGeometry(1.45, 0.85).rotateX(Math.PI / 2), soot, 0, 1.39, 0.45);
  add(FB, RB(4.2, 0.12, 1.0, 0.03), M.stoneDark, 0, 0.06, 1.25);
  // soot staining the stone above the opening
  { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const gx = c.getContext('2d'); const gr = gx.createRadialGradient(128, 230, 10, 128, 230, 200); gr.addColorStop(0, 'rgba(10,8,6,0.85)'); gr.addColorStop(0.5, 'rgba(10,8,6,0.35)'); gr.addColorStop(1, 'rgba(10,8,6,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 256, 256);
    const st = mesh(new THREE.PlaneGeometry(2.0, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), false, false); st.position.set(0, 1.85, 1.005); FB.add(st); }
  const mantel = mesh(boxUV(RB(4.0, 0.2, 0.42, 0.03)), M.timber); mantel.position.set(0, 1.6, 1.12); FB.add(mantel);
  for (const sx of [-1, 1]) add(FB, RB(0.16, 0.22, 0.3, 0.02), M.timber, sx * 1.7, 1.45, 1.05);
  const fire = buildFire({ M, anim, worldPos: new THREE.Vector3() });
  fire.group.position.set(0, 0.03, 0.42); fire.group.rotation.y = -Math.PI / 2; fire.group.scale.setScalar(1.25); FB.add(fire.group);
  // the fire's lights go into the shared pool (no cube shadow: too costly for a whole scene)
  fire.group.traverse((o) => { if (o.isPointLight) { o.castShadow = false; lights.push(o); } });
  // garland, lights, candles, stockings, a wreath above
  { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(V(-2.0 + t * 4.0, 1.72 - Math.sin(t * Math.PI * 3) ** 2 * 0.06, 1.3)); } FB.add(garland(M, pts, 0.1, 61)); }
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 28);
  { const o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < 28; i++) { const t = (i + 0.5) / 28; o.position.set(-2.0 + t * 4.0, 1.68 - Math.sin(t * Math.PI * 3) ** 2 * 0.06, 1.38); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); bulbs.setColorAt(i, c.setRGB(3, 1.9, 0.8)); } FB.add(bulbs); }
  for (const [x, h] of [[-1.75, 0.22], [-1.5, 0.16], [1.5, 0.16], [1.75, 0.22]]) { const cd = candle(M, { h, r: 0.03, mat: M.waxRed }); cd.position.set(x, 1.7, 1.12); FB.add(cd); const gl = glowSprite(0xffa050, 0.35, 1); gl.position.set(x, 1.7 + cd.userData.flameTop + 0.01, 1.12); FB.add(gl); anim.push((t) => { cd.userData.flame.material.uniforms.uTime.value = t + x * 3; }); }
  ['Holly', 'Noel', 'Ivy', 'Jules'].forEach((n, i) => { const s = stocking(M, n, i % 2 ? 'green' : 'red', i); s.position.set(-1.35 + i * 0.9, 1.46, 1.36); s.rotation.y = 0.0; FB.add(s); });
  const wr = makeWreath(M, 0.5, 77); wr.position.set(0, 3.0, 1.03); FB.add(wr);
  const fireLight = lights[lights.length - 1];
  // ---- windows in the back wall with the snowy night outside, framed pictures, garland swags
  const nightView = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 768; const gx = c.getContext('2d');
    const grd = gx.createLinearGradient(0, 0, 0, 768); grd.addColorStop(0, '#060b1c'); grd.addColorStop(0.55, '#1c2a4c'); grd.addColorStop(0.75, '#5a6a8c'); grd.addColorStop(1, '#c8d2e6');
    gx.fillStyle = grd; gx.fillRect(0, 0, 512, 768);
    for (let i = 0; i < 160; i++) { gx.fillStyle = `rgba(255,255,255,${r() * 0.8})`; gx.fillRect(r() * 512, r() * 420, 1.5, 1.5); }
    gx.fillStyle = '#0c1424'; for (let i = 0; i < 14; i++) { const x = i * 40 + r() * 20, h = 160 + r() * 140; gx.beginPath(); gx.moveTo(x - 34, 600); gx.lineTo(x, 600 - h); gx.lineTo(x + 34, 600); gx.fill(); }
    gx.fillStyle = '#dfe6f2'; gx.fillRect(0, 600, 512, 168);
    for (let i = 0; i < 400; i++) { gx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; gx.beginPath(); gx.arc(r() * 512, r() * 768, 1 + r() * 2.5, 0, 7); gx.fill(); }
    // frost in the corners
    for (const [cx, cy] of [[0, 768], [512, 768], [0, 0], [512, 0]]) { const fg = gx.createRadialGradient(cx, cy, 0, cx, cy, 260); fg.addColorStop(0, 'rgba(235,242,255,0.85)'); fg.addColorStop(1, 'rgba(235,242,255,0)'); gx.fillStyle = fg; gx.fillRect(0, 0, 512, 768); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  for (const sx of [-1, 1]) {
    const wn = new THREE.Group(); wn.position.set(sx * 4.4, 1.6, BACK + 0.02); g.add(wn);
    add(wn, new THREE.PlaneGeometry(1.3, 2.0), new THREE.MeshBasicMaterial({ map: nightView, color: new THREE.Color(0.55, 0.6, 0.75) }), 0, 1.0, 0.01, 0, 0, 0, false);
    const fr = new THREE.Shape(); fr.moveTo(-0.78, -0.08); fr.lineTo(0.78, -0.08); fr.lineTo(0.78, 2.08); fr.lineTo(-0.78, 2.08); fr.lineTo(-0.78, -0.08);
    const hl = new THREE.Path(); hl.moveTo(-0.65, 0); hl.lineTo(0.65, 0); hl.lineTo(0.65, 2.0); hl.lineTo(-0.65, 2.0); hl.lineTo(-0.65, 0); fr.holes.push(hl);
    wn.add(mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }), M.walnut));
    add(wn, new THREE.BoxGeometry(0.04, 2.0, 0.05), M.walnut, 0, 1.0, 0.05); for (const y of [0.5, 1.0, 1.5]) add(wn, new THREE.BoxGeometry(1.3, 0.035, 0.05), M.walnut, 0, y, 0.05);
    add(wn, RB(1.75, 0.07, 0.3, 0.02), M.walnut, 0, -0.08, 0.15);
    const cdl = candle(M, { h: 0.2, r: 0.03, mat: M.waxRed }); cdl.position.set(0.45 * -sx, -0.04, 0.17); wn.add(cdl); const glw = glowSprite(0xffa050, 0.35, 1); glw.position.set(0.45 * -sx, -0.04 + cdl.userData.flameTop + 0.01, 0.17); wn.add(glw); anim.push((t) => { cdl.userData.flame.material.uniforms.uTime.value = t + sx * 5; });
    const ww = makeWreath(M, 0.24, 120 + sx); ww.position.set(0, 1.25, 0.12); wn.add(ww);
    // (velvet drapes: livingroom.js)
  }
  // framed picture of the reindeer team on the side walls
  const painting = (seed) => { const c = document.createElement('canvas'); c.width = 768; c.height = 512; const gx = c.getContext('2d'); const pr = rng(seed);
    const grd = gx.createLinearGradient(0, 0, 0, 512); grd.addColorStop(0, '#1a2848'); grd.addColorStop(1, '#4a5a7a'); gx.fillStyle = grd; gx.fillRect(0, 0, 768, 512);
    gx.fillStyle = '#f4ecd6'; gx.beginPath(); gx.arc(600, 120, 60, 0, 7); gx.fill();
    gx.fillStyle = '#e8e8ee'; gx.fillRect(0, 400, 768, 112);
    gx.fillStyle = '#2a1a10'; for (let i = 0; i < 5; i++) { const x = 80 + i * 110, y = 250 - i * 22; gx.beginPath(); gx.ellipse(x, y, 40, 16, -0.2, 0, 7); gx.fill(); gx.fillRect(x + 24, y - 34, 8, 30); gx.beginPath(); gx.ellipse(x + 36, y - 40, 14, 9, 0, 0, 7); gx.fill(); for (const lx of [-25, -12, 12, 25]) gx.fillRect(x + lx, y + 8, 4, 26); }
    gx.fillStyle = '#7a1418'; gx.beginPath(); gx.moveTo(620, 160); gx.quadraticCurveTo(680, 150, 700, 120); gx.lineTo(720, 160); gx.quadraticCurveTo(670, 190, 610, 180); gx.fill();
    for (let i = 0; i < 3000; i++) { gx.fillStyle = `rgba(${pr() * 255},${pr() * 255},${pr() * 255},0.04)`; gx.fillRect(pr() * 768, pr() * 512, 3, 3); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (const sx of [-1, 1]) { const pf = new THREE.Group(); pf.position.set(sx * (HWI - 0.03), 2.9, -9.2); pf.rotation.y = -sx * Math.PI / 2; g.add(pf); add(pf, RB(1.62, 1.12, 0.07, 0.02), M.goldLeaf, 0, 0, 0.03); add(pf, new THREE.PlaneGeometry(1.4, 0.92), new THREE.MeshStandardMaterial({ map: painting(sx + 5), roughness: 0.6 }), 0, 0, 0.071, 0, 0, 0, false); }
  // garland swags along the top of the side walls
  for (const sx of [-1, 1]) { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(V(sx * (HWI - 0.12), CEIL - 0.45 - Math.abs(Math.sin(t * Math.PI * 5)) * 0.4, BACK + 0.3 + t * (FRONT - BACK - 0.6))); } g.add(garland(M, pts, 0.09, 140 + sx)); }
  // ---- the indoor tree with presents and a toy train going round it
  const TP = V(-5.4, 0, -8.6);
  const it = buildFir({ height: 3.4, radius: 1.25, seed: 52, twigLen: 0.16, density: 0.9, barkMat: M.bark, needleColor: new THREE.Color(0.03, 0.1, 0.06), lightCount: 260, lightTurns: 12, snow: 0, needlePairs: 7 });
  it.group.position.copy(TP); g.add(it.group);
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0xe8c06a, metalness: 1, roughness: 0.2, clearcoat: 1 });
  const dr = dressTree(it, { seed: 4, count: 60, size: 0.07, bulbSize: 0.009, icicles: 6, glow: 0.7, materials: [M.baubleRed, M.baubleGold, M.baubleSilver, M.baubleGreen, M.baubleMatte, M.baubleRed], bulbColor: new THREE.Color(5.5, 3.3, 1.4), drops: 0, canes: 8, cones: 5, stars: 6, garland: 5, beadSize: 0.011, beadMat, envK: 0.2 });
  dr.group.position.copy(TP); g.add(dr.group);
  it.needleGlow.set(0.6, 0.36, 0.15);
  const star = mesh(facetedStar(0.17, 0.07, 0.045), new THREE.MeshPhysicalMaterial({ color: 0xe8b85c, metalness: 1, roughness: 0.14, clearcoat: 1, emissive: new THREE.Color(1, 0.75, 0.35), emissiveIntensity: 2.5 })); star.position.copy(TP).add(V(0, it.y1 + 0.12, 0)); g.add(star);
  const treeL = new THREE.PointLight(0xffb060, 5, 10, 2); treeL.position.copy(TP).add(V(0.8, 1.6, 1.0)); g.add(treeL); lights.push(treeL);
  const kinds = ['stripes', 'dots', 'plaid', 'stars', 'kraft']; const rib = [M.velvetRed, M.goldLeaf, M.velvetGreen, M.paintWhite];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2, rr = 0.75 + (i % 2) * 0.3; const w = 0.22 + (i * 37 % 10) / 40, h = 0.16 + (i * 53 % 10) / 50; const p = present(M, w, h, w * 0.85, kinds[i % 5], rib[i % 4], 80 + i); p.position.set(TP.x + Math.cos(a) * rr, 0, TP.z + Math.sin(a) * rr); p.rotation.y = a; p.children.forEach((c) => { if (c.material === M.snow) c.visible = false; }); g.add(p); }
  // track ring and the train
  const TR = 1.55;
  { const rails = []; for (const rr of [TR - 0.045, TR + 0.045]) rails.push(new THREE.TorusGeometry(rr, 0.006, 6, 120).rotateX(Math.PI / 2).translate(0, 0.012, 0)); const rm = mesh(merge(rails), M.silver); rm.position.copy(TP); g.add(rm);
    const ties = []; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; const tg = new THREE.BoxGeometry(0.03, 0.01, 0.14); tg.rotateY(-a); tg.translate(Math.cos(a) * TR, 0.006, Math.sin(a) * TR); ties.push(tg); } const tm = mesh(merge(ties), M.walnut); tm.position.copy(TP); g.add(tm); }
  const train = toyTrain(M); g.add(train);
  const cars = [0, 1].map((k) => { const c = new THREE.Group(); add(c, RB(0.2, 0.08, 0.1, 0.008), k ? M.paintBlue : M.paintGreen, 0, 0.07, 0); add(c, RB(0.12, 0.08, 0.08, 0.01), M.baubleGold, 0, 0.14, 0); for (const x of [-0.06, 0.06]) for (const z of [-0.055, 0.055]) { const w = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 16), M.gold); w.rotation.x = Math.PI / 2; w.position.set(x, 0.025, z); c.add(w); } g.add(c); return c; });
  anim.push((t) => { const a0 = t * 0.35; [train, ...cars].forEach((o, k) => { const a = a0 - k * 0.19; o.position.set(TP.x + Math.cos(a) * TR, 0.015, TP.z + Math.sin(a) * TR); o.rotation.y = -a - Math.PI; }); });
  // ---- workbench with toys (left wall)
  const WB = new THREE.Group(); WB.position.set(-8.8, 0, -4.0); WB.rotation.y = Math.PI / 2; g.add(WB);
  add(WB, boxUV(RB(3.2, 0.1, 0.9, 0.02)), M.timber, 0, 0.92, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(WB, RB(0.1, 0.9, 0.1, 0.01), M.timber, sx * 1.45, 0.45, sz * 0.35);
  add(WB, RB(3.0, 0.06, 0.7, 0.01), M.timber, 0, 0.25, 0);
  const tb = teddy(M, 3); tb.position.set(-0.9, 0.97, 0.05); tb.rotation.y = 0.3; WB.add(tb);
  const tr2 = toyTrain(M); tr2.position.set(0.1, 0.97, 0.1); tr2.rotation.y = 0.4; WB.add(tr2);
  for (let i = 0; i < 6; i++) { const b = mesh(RB(0.08, 0.08, 0.08, 0.008), [M.paintRed, M.paintBlue, M.paintGreen, M.baubleGold, M.paintCream, M.paintRed][i]); b.position.set(0.7 + (i % 3) * 0.09, 1.01 + Math.floor(i / 3) * 0.085, -0.1); b.rotation.y = i * 0.3; WB.add(b); }
  const drum = new THREE.Group(); drum.position.set(1.2, 0.97, 0.15); WB.add(drum);
  add(drum, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 32), M.paintBlue, 0, 0.07, 0); add(drum, new THREE.CylinderGeometry(0.115, 0.115, 0.015, 32), M.gold, 0, 0.005, 0); add(drum, new THREE.CylinderGeometry(0.115, 0.115, 0.015, 32), M.gold, 0, 0.14, 0); add(drum, new THREE.CylinderGeometry(0.108, 0.108, 0.005, 32), M.paintCream, 0, 0.148, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const z = tube([V(Math.cos(a) * 0.112, 0.01, Math.sin(a) * 0.112), V(Math.cos(a + 0.4) * 0.112, 0.135, Math.sin(a + 0.4) * 0.112)], 0.003, M.gold, 4, 4); drum.add(z); }
  // tools hanging above the bench on a pegboard
  add(WB, RB(2.6, 1.1, 0.04, 0.01), M.plank, 0, 1.75, -0.47);
  for (let i = 0; i < 6; i++) { const x = -1.1 + i * 0.44; add(WB, RB(0.03, 0.28 + (i % 3) * 0.06, 0.02, 0.006), M.walnut, x, 1.7, -0.43); add(WB, RB(0.08 + (i % 2) * 0.04, 0.05, 0.03, 0.006), i % 2 ? M.iron : M.silver, x, 1.86 + (i % 3) * 0.03, -0.42); }
  // ---- toy shelves (right wall)
  const SH = new THREE.Group(); SH.position.set(9.35, 0, -5.0); SH.rotation.y = -Math.PI / 2; g.add(SH);
  for (let k = 0; k < 4; k++) add(SH, boxUV(RB(4.0, 0.05, 0.4, 0.01)), M.walnut, 0, 0.5 + k * 0.62, 0.0);
  for (const sx of [-1, 1]) add(SH, RB(0.05, 2.5, 0.4, 0.01), M.walnut, sx * 2.0, 1.25, 0);
  const toyMats = [M.paintRed, M.paintBlue, M.paintGreen, M.baubleGold, M.paintCream, M.velvetRed];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {
    const x = -1.8 + i * 0.44 + (r() - 0.5) * 0.08, y = 0.53 + k * 0.62, kind = Math.floor(r() * 4);
    if (kind === 0) { const tb2 = teddy(M, k * 9 + i); tb2.scale.setScalar(0.65); tb2.position.set(x, y, 0.02); SH.add(tb2); }
    else if (kind === 1) { const n = mesh(lathe([[0.07, 0], [0.07, 0.13], [0.05, 0.16], [0.055, 0.22], [0.04, 0.27], [0, 0.28]], 20), toyMats[(i + k) % 6]); n.position.set(x, y, 0); SH.add(n); add(SH, new THREE.SphereGeometry(0.045, 16, 12), M.skin, x, y + 0.2, 0.01); }
    else if (kind === 2) { const b = mesh(RB(0.22, 0.2, 0.2, 0.01), toyMats[(i * 3 + k) % 6]); b.position.set(x, y + 0.1, 0); b.rotation.y = r(); SH.add(b); const bw = makeBow(M.goldLeaf, 0.08); bw.rotation.x = -Math.PI / 2; bw.position.set(x, y + 0.22, 0); SH.add(bw); }
    else { const bl = mesh(new THREE.SphereGeometry(0.1, 24, 16), [M.baubleRed, M.baubleGold, M.baubleSilver][i % 3]); bl.position.set(x, y + 0.1, 0); SH.add(bl); }
  }
  // ---- armchair, rug, the Nice List on a lectern, rocking chair-side table
  const chair = armchair(M); chair.position.set(3.4, 0, -9.0); chair.rotation.y = -0.55; g.add(chair);
  {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1400; const gx = c.getContext('2d'); const rr = rng(71);
    const red = '#6e1418', navy = '#1b2a48', ivory = '#e6d6b0', gold = '#b98a3e', rust = '#9a3a22', green = '#2d4a34';
    gx.fillStyle = red; gx.fillRect(0, 0, 2048, 1400);
    // borders: outer guard, main border with repeating rosettes, inner guard
    const band = (inset, w, col) => { gx.fillStyle = col; gx.fillRect(inset, inset, 2048 - inset * 2, w); gx.fillRect(inset, 1400 - inset - w, 2048 - inset * 2, w); gx.fillRect(inset, inset, w, 1400 - inset * 2); gx.fillRect(2048 - inset - w, inset, w, 1400 - inset * 2); };
    band(30, 26, ivory); band(56, 120, navy); band(176, 18, gold); band(194, 10, ivory);
    const ros = (x, y, s, c1, c2) => { gx.save(); gx.translate(x, y); for (let k = 0; k < 8; k++) { gx.rotate(Math.PI / 4); gx.fillStyle = k % 2 ? c1 : c2; gx.beginPath(); gx.ellipse(0, -s * 0.55, s * 0.22, s * 0.45, 0, 0, 7); gx.fill(); } gx.fillStyle = gold; gx.beginPath(); gx.arc(0, 0, s * 0.2, 0, 7); gx.fill(); gx.restore(); };
    for (let x = 116; x < 2048 - 100; x += 120) { ros(x, 116, 46, rust, ivory); ros(x, 1400 - 116, 46, rust, ivory); }
    for (let y = 236; y < 1400 - 200; y += 120) { ros(116, y, 46, rust, ivory); ros(2048 - 116, y, 46, rust, ivory); }
    // field: a lattice of small flowers
    for (let y = 260; y < 1400 - 240; y += 70) for (let x = 260; x < 2048 - 240; x += 70) { const o = ((y / 70) % 2) * 35; gx.fillStyle = [ivory, navy, gold, green][Math.floor(rr() * 4)]; gx.beginPath(); gx.arc(x + o, y, 6, 0, 7); gx.fill(); gx.strokeStyle = 'rgba(230,214,176,0.25)'; gx.lineWidth = 2; gx.beginPath(); gx.moveTo(x + o - 20, y); gx.lineTo(x + o + 20, y); gx.moveTo(x + o, y - 20); gx.lineTo(x + o, y + 20); gx.stroke(); }
    // central medallion
    gx.save(); gx.translate(1024, 700);
    for (let k = 6; k > 0; k--) { gx.fillStyle = [ivory, navy, rust, gold, navy, red][k - 1]; gx.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, r0 = k * 52 * (i % 2 ? 0.82 : 1); gx.lineTo(Math.cos(a) * r0 * 1.7, Math.sin(a) * r0); } gx.fill(); }
    gx.restore();
    // pile: fine fibre noise and gentle wear in the middle
    for (let i = 0; i < 160000; i++) { gx.fillStyle = `rgba(${rr() < 0.5 ? '0,0,0' : '255,240,220'},${rr() * 0.07})`; gx.fillRect(rr() * 2048, rr() * 1400, 1 + rr() * 2, 1); }
    const wr2 = gx.createRadialGradient(1024, 760, 50, 1024, 760, 700); wr2.addColorStop(0, 'rgba(255,230,200,0.12)'); wr2.addColorStop(1, 'rgba(255,230,200,0)'); gx.fillStyle = wr2; gx.fillRect(0, 0, 2048, 1400);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 16; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
    const rugM = new THREE.MeshPhysicalMaterial({ map: tx, roughness: 0.97, sheen: 1, sheenColor: new THREE.Color(0.8, 0.5, 0.4), sheenRoughness: 0.75, normalMap: M.tex.felt.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) });
    rugM.normalMap = M.tex.felt.normalMap.clone(); rugM.normalMap.repeat.set(2, 2); rugM.normalMap.needsUpdate = true;
    const rug = mesh(RB(4.2, 0.018, 2.9, 0.008), rugM, false, true); rug.position.set(0, 0.02, -8.3); g.add(rug);
    // fringe on the short ends
    const fr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.002, 0.09, 4).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.95 }), 360);
    { const o = new THREE.Object3D(); let k = 0; for (const sx of [-1, 1]) for (let i = 0; i < 180; i++) { o.position.set(sx * (2.1 + 0.045), 0.015, -8.3 - 1.42 + i / 179 * 2.84); o.rotation.set(0, (rr() - 0.5) * 0.4, (rr() - 0.5) * 0.15); o.updateMatrix(); fr.setMatrixAt(k++, o.matrix); } }
    fr.receiveShadow = true; g.add(fr);
  }
  const lect = new THREE.Group(); lect.position.set(6.2, 0, -7.2); lect.rotation.y = -0.9; g.add(lect);
  lect.add(mesh(lathe([[0.25, 0], [0.25, 0.04], [0.06, 0.08], [0.05, 1.0], [0.08, 1.05], [0, 1.05]], 24), M.walnut));
  const top = mesh(RB(0.55, 0.04, 0.4, 0.01), M.walnut); top.position.set(0, 1.12, 0); top.rotation.x = -0.45; lect.add(top);
  const listG = new THREE.PlaneGeometry(0.42, 1.3, 1, 30); const lp = listG.attributes.position;
  for (let i = 0; i < lp.count; i++) { const y = lp.getY(i); const k = (0.65 - y) / 1.3; lp.setXYZ(i, lp.getX(i), y < 0.45 ? 0.45 - (0.45 - y) * 0.9 : y, y < 0.45 ? 0.2 + (0.45 - y) * 0.25 + Math.sin(k * 9) * 0.03 : 0); }
  listG.computeVertexNormals();
  const list = mesh(listG, new THREE.MeshStandardMaterial({ map: niceList(), roughness: 0.85, side: THREE.DoubleSide })); list.position.set(0, 0.68, 0.02); list.rotation.x = -0.45; list.scale.set(1, 1, 1); top.add(list); list.position.set(0, 0.05 - 0.45, 0.01);
  const quill = mesh(taperTube([V(0, 0, 0), V(0.05, 0.12, -0.02), V(0.08, 0.3, -0.05)], (t) => 0.004 + Math.sin(t * Math.PI) * 0.018, 12, 6), M.paintCream); quill.position.set(0.2, 0.03, 0.05); top.add(quill);
  // ---- chandelier and its light
  const ch = chandelier(M, anim); ch.position.set(0, CEIL - 2.4 - 0.3 + 0.3, -6.5); ch.position.y = 3.2; g.add(ch);
  const chL = new THREE.PointLight(0xffb070, 13, 16, 2); chL.position.set(0, 3.0, -6.5); g.add(chL); lights.push(chL);
  // brass work lamps hanging over the workbench and the toy shelves
  for (const [x, z] of [[-8.3, -4.0], [8.4, -5.0]]) {
    const pl = new THREE.Group(); pl.position.set(x, CEIL, z); g.add(pl);
    pl.add(tube([V(0, 0, 0), V(0, -2.4, 0)], 0.006, M.iron, 4, 4));
    const shade = mesh(lathe([[0.04, 0], [0.06, -0.04], [0.2, -0.2], [0.22, -0.24], [0.215, -0.245], [0.19, -0.205], [0.055, -0.045], [0.035, -0.005]], 48), M.brassPolished); shade.position.y = -2.4; pl.add(shade);
    const bulb = mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.8, 1.4), toneMapped: false })); bulb.position.y = -2.6; pl.add(bulb);
    const gl = glowSprite(0xffb060, 0.8, 0.8); gl.position.y = -2.62; pl.add(gl);
    const L = new THREE.PointLight(0xffb36a, 5.5, 9, 2); L.position.set(x, CEIL - 2.75, z); g.add(L); lights.push(L);
  }
  // wall sconces either side of the fireplace
  for (const sx of [-1, 1]) { const sc = new THREE.Group(); sc.position.set(sx * 2.6, 2.2, BACK + 0.05); g.add(sc); sc.add(tube([V(0, 0, 0), V(0, 0.05, 0.15), V(0, 0.15, 0.2)], 0.012, M.brassPolished, 10, 6)); const cd = candle(M, { h: 0.18, r: 0.025 }); cd.position.set(0, 0.15, 0.2); sc.add(cd); const gl = glowSprite(0xffa050, 0.4, 1); gl.position.set(0, 0.15 + cd.userData.flameTop + 0.01, 0.2); sc.add(gl); anim.push((t) => { cd.userData.flame.material.uniforms.uTime.value = t + sx; }); }
  // ---- Santa and the present
  const santa = buildSanta(M);
  g.add(santa.root);
  const gift = buildGift(M, ctx.pinewood);
  santa.handsAnchor.add(gift.root);
  gift.root.position.set(0, -0.04, -0.02);
  const table = new THREE.Group(); table.position.set(0, 0, -6.55); g.add(table);
  table.add(mesh(lathe([[0.32, 0], [0.32, 0.03], [0.08, 0.06], [0.05, 0.3], [0.07, 0.55], [0.045, 0.66], [0.0, 0.66]], 32), M.walnut));
  const tt = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 48), M.walnut); tt.position.y = 0.68; table.add(tt);
  const doily = mesh(new THREE.CircleGeometry(0.3, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.9 })); doily.position.y = 0.702; table.add(doily);
  const giftLight = new THREE.PointLight(0xffc070, 0, 4, 2);
  // warm bounce from the fire across the room toward the visitor
  const bounce = new THREE.PointLight(0xffa868, 4, 12, 2); bounce.position.set(0, 2.2, -5.2); g.add(bounce); lights.push(bounce); lights.push(giftLight); g.add(giftLight);
  const SANTA_DOOR = V(0.3, 0, ED - 2.6)   /* clear of the doors' inward swing (1.65 m), present and all */, SANTA_HOME = V(0, 0, -8.15);
  dressLivingRoom(ctx, g, { BACK, HWI, CEIL });
  return { group: g, santa, gift, table, fireLight, giftLight, SANTA_DOOR, SANTA_HOME, it, dr };
}
