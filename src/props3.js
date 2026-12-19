// More life along the lane: the gingerbread man on a park bench, the elves' hot-cocoa cauldron over a
// fire, the elf who runs ahead of you, poinsettias and holly at the path edges, and ground mist.
import * as THREE from 'three';
import { RB, lathe, mesh, add, tube, taperTube, lumpy, V } from './kit.js';
import { rng, merge, clamp, smooth, lerp } from './util.js';
import { heightAt, frameAt, besidePath, nearest, LEN, curve, pathY, streamDist, STREAM_U } from './terrain.js';
import { glowSprite, candle, makeBow, lanternBody } from './lantern.js';
import { buildElf } from './elf.js';
import { snowCap } from './props.js';
import { bridgeLift } from './props2.js';

// ---------------------------------------------------------------- baked cookie texture
function cookieTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const r = rng(3);
  g.fillStyle = '#b8743a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,45,15' : '230,170,100'},${r() * 0.12})`; g.beginPath(); g.arc(r() * 512, r() * 512, 0.6 + r() * 2.5, 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(70,35,12,0.35)'; g.beginPath(); g.arc(r() * 512, r() * 512, 1.5 + r() * 2.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function buildGingerbreadBench(ctx, u, side) {
  const { M, scene, reactor } = ctx;
  const pos = besidePath(u, side);
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  { const q = frameAt(u - 6 / LEN).p; g.rotation.y = Math.atan2(q.x - pos.x, q.z - pos.z) - Math.sign(side) * 0.3; }
  // the bench: cast-iron scroll ends, slatted wooden seat and back, snow on the slats
  for (const sx of [-1, 1]) {
    const pts = [V(0, 0, 0.25), V(0, 0.45, 0.22), V(0, 0.48, -0.02), V(0, 0.45, -0.22), V(0, 0.05, -0.28), V(0, 0.95, -0.3), V(0, 1.0, -0.38)].map((p) => p.setX(sx * 0.85));
    g.add(tube(pts, 0.022, M.iron, 60, 8));
    const cl = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 1.7; cl.push(V(sx * 0.85, 0.2 + Math.sin(a) * 0.08 * (1 - k / 30), 0.05 + Math.cos(a) * 0.08 * (1 - k / 30))); }
    g.add(tube(cl, 0.012, M.iron, 30, 6));
  }
  for (let i = 0; i < 5; i++) { add(g, RB(1.8, 0.035, 0.085, 0.008), M.plank, 0, 0.47, 0.2 - i * 0.095); }
  for (let i = 0; i < 4; i++) { const sl = mesh(RB(1.8, 0.085, 0.03, 0.008), M.plank); sl.position.set(0, 0.62 + i * 0.1, -0.29 - i * 0.02); sl.rotation.x = -0.15; g.add(sl); }
  const sc = snowCap(0.6, 0.38, 0.04, 3, M); sc.position.set(-0.55, 0.49, 0.02); g.add(sc);
  // the gingerbread man: an extruded, bevelled cookie with piped icing, gumdrop buttons and a smile
  const gm = new THREE.Group(); gm.position.set(0.15, 0.49, 0.0); g.add(gm);
  const cookie = new THREE.MeshPhysicalMaterial({ map: cookieTexture(), roughness: 0.75, sheen: 0.4, sheenColor: new THREE.Color(1, 0.7, 0.4), normalMap: M.tex.stoneIn.normalMap, normalScale: new THREE.Vector2(0.25, 0.25) });
  const icing = new THREE.MeshPhysicalMaterial({ color: 0xfbf8f2, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.3 });
  const ext = (shape, depth = 0.09) => { const e = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 4, curveSegments: 24 }); e.translate(0, 0, -depth / 2); const uv = e.attributes.uv; const p = e.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 1.5, p.getY(i) * 1.5); return e; };
  // body and head (sitting: torso upright, legs forward)
  const body = new THREE.Shape(); body.absellipse(0, 0.32, 0.2, 0.26, 0, Math.PI * 2);
  gm.add(mesh(ext(body), cookie)).children;
  const headS = new THREE.Shape(); headS.absarc(0, 0.72, 0.17, 0, Math.PI * 2);
  gm.add(mesh(ext(headS), cookie));
  // legs: forward along the seat, feet hanging
  for (const sx of [-1, 1]) {
    const leg = new THREE.Shape(); leg.moveTo(-0.08, 0); leg.lineTo(0.08, 0); leg.lineTo(0.08, 0.4); leg.absarc(0, 0.4, 0.08, 0, Math.PI); leg.lineTo(-0.08, 0);
    const lm = mesh(ext(leg), cookie); lm.rotation.x = -Math.PI / 2; lm.position.set(sx * 0.1, 0.06, 0.02); gm.add(lm);
  }
  // arms: left resting, right on a pivot to wave
  const armS = new THREE.Shape(); armS.moveTo(0, -0.065); armS.lineTo(0.32, -0.065); armS.absarc(0.32, 0, 0.065, -Math.PI / 2, Math.PI / 2); armS.lineTo(0, 0.065); armS.lineTo(0, -0.065);
  const armL = mesh(ext(armS, 0.07), cookie); armL.position.set(-0.12, 0.42, 0); armL.rotation.set(0, Math.PI, 0.9); gm.add(armL);
  const shoulder = new THREE.Group(); shoulder.position.set(0.14, 0.44, 0); gm.add(shoulder);
  const armR = mesh(ext(armS, 0.07), cookie); armR.rotation.z = -0.9; shoulder.add(armR);
  // icing: wavy trim on the limbs, eyes, smile, a bow tie; gumdrop buttons
  const z = 0.075;
  const piping = (pts, r = 0.011) => tube(pts, r, icing, Math.max(8, pts.length * 4), 6);
  const wavy = (x0, y0, x1, y1, n = 8) => { const p = []; for (let i = 0; i <= n * 4; i++) { const f = i / (n * 4); const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny); p.push(V(x0 + (x1 - x0) * f + nx / l * Math.sin(f * n * Math.PI * 2) * 0.02, y0 + (y1 - y0) * f + ny / l * Math.sin(f * n * Math.PI * 2) * 0.02, z)); } return p; };
  gm.add(piping(wavy(-0.15, 0.08, 0.15, 0.08, 6)));
  for (const sx of [-1, 1]) { add(gm, new THREE.SphereGeometry(0.022, 14, 10), icing, sx * 0.06, 0.76, z); add(gm, new THREE.SphereGeometry(0.011, 10, 8), M.eye, sx * 0.06, 0.76, z + 0.017); }
  const sm = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * (1.15 + i / 16 * 0.7); sm.push(V(Math.cos(a) * 0.08, 0.7 + Math.sin(a) * 0.06, z)); } gm.add(piping(sm, 0.009));
  for (const sx of [-1, 1]) add(gm, new THREE.SphereGeometry(0.026, 14, 10), M.cheek, sx * 0.11, 0.68, z - 0.008);
  const gd = [new THREE.MeshPhysicalMaterial({ color: 0xc81428, roughness: 0.2, clearcoat: 1, transmission: 0, sheen: 0.5 }), new THREE.MeshPhysicalMaterial({ color: 0x1e9a3c, roughness: 0.2, clearcoat: 1 }), new THREE.MeshPhysicalMaterial({ color: 0xf0c020, roughness: 0.2, clearcoat: 1 })];
  for (let i = 0; i < 3; i++) { const b = mesh(lathe([[0.03, 0], [0.032, 0.012], [0.022, 0.03], [0, 0.034]], 18), gd[i]); b.rotation.x = Math.PI / 2; b.position.set(0, 0.42 - i * 0.1, z - 0.005); gm.add(b); }
  const tie = makeBow(gd[0], 0.13); tie.position.set(0, 0.55, z + 0.01); gm.add(tie);
  armR.add(piping(wavy(0.24, -0.06, 0.24, 0.06, 2)));
  gm.add(piping(wavy(-0.04, 0.4, 0.04, 0.4, 1)));
  const item = reactor.add(pos.clone().add(V(0, 0.9, 0)), { radius: 0.8, rise: 2.6, fall: 0.6, update: (lv, t) => {
    shoulder.rotation.z = lv * (1.7 + Math.sin(t * 8) * 0.45);
    gm.rotation.y = Math.sin(t * 0.8) * 0.05 + lv * 0.1; gm.rotation.z = Math.sin(t * 8) * 0.02 * lv;
  } });
  return { group: g, pos, gm, items: [item] };
}

// ---------------------------------------------------------------- hot-cocoa cauldron with a stirring elf
export function buildCocoa(ctx, u, side) {
  const { M, scene, reactor, anim, lights } = ctx;
  const pos = besidePath(u, side);
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  { const q = frameAt(u - 6 / LEN).p; g.rotation.y = Math.atan2(q.x - pos.x, q.z - pos.z); }
  // stone fire ring and crackling logs
  const ring = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const st = lumpy(new THREE.IcosahedronGeometry(0.13, 2), 0.03, 12, i); st.scale(1.2, 0.7, 1); st.translate(Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62); ring.push(st); }
  g.add(mesh(merge(ring), M.stoneDark));
  for (let i = 0; i < 4; i++) { const l = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 12), M.bark); l.rotation.set(Math.PI / 2 - 0.25, i * Math.PI / 2 + 0.4, 0); l.position.set(0, 0.12, 0); g.add(l); }
  const flames = [];
  const fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.95, 0.25), transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 9; i++) { const f = mesh(lathe([[0, 0], [0.07, 0.05], [0.06, 0.18], [0.025, 0.32], [0, 0.42]], 12), fm, false, false); const a = i / 9 * Math.PI * 2; f.position.set(Math.cos(a) * 0.15, 0.1, Math.sin(a) * 0.15); g.add(f); flames.push(f); }
  const fg = glowSprite(0xff8a30, 1.4, 0.55); fg.position.y = 0.4; g.add(fg);
  const fireL = new THREE.PointLight(0xff8a3c, 3.2, 10, 2); fireL.position.set(0, 0.5, 0.6); g.add(fireL); lights.push(fireL);
  // iron tripod and the copper cauldron
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(tube([V(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75), V(Math.cos(a) * 0.1, 1.55, Math.sin(a) * 0.1)], 0.025, M.iron, 4, 8)); }
  g.add(tube([V(0, 1.55, 0), V(0, 1.15, 0)], 0.01, M.iron, 4, 6));
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xb8643a, metalness: 1, roughness: 0.32, roughnessMap: M.tex.brushed.roughnessMap, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const caul = new THREE.Group(); caul.position.y = 0.55; g.add(caul);
  caul.add(mesh(lathe([[0, -0.02], [0.2, 0.0], [0.38, 0.12], [0.45, 0.3], [0.44, 0.48], [0.4, 0.58], [0.42, 0.6], [0.44, 0.62], [0.4, 0.62], [0.37, 0.58], [0.4, 0.48], [0.41, 0.3], [0.35, 0.14], [0.18, 0.05], [0, 0.03]], 64), copper));
  caul.add(tube([V(-0.4, 0.6, 0), V(0, 1.0, 0), V(0.4, 0.6, 0)], 0.012, M.iron, 16, 6));
  // the cocoa: a swirling, steaming surface with marshmallows bobbing
  const cocoaMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uBoost: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uBoost; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float r = length(p), a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 18.0 - uT * 1.6) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.16, 0.07, 0.03), vec3(0.42, 0.22, 0.11), sw * 0.6 + 0.2);
        c += vec3(0.9, 0.6, 0.35) * pow(max(0.0, sin(a * 2.0 - uT * 0.7 + r * 9.0)), 30.0) * 0.4;
        c = mix(c, vec3(0.6, 0.25, 0.9), uBoost * (0.5 + 0.5 * sin(a * 5.0 + uT * 6.0)) * 0.6);
        gl_FragColor = vec4(c * (1.0 + uBoost * 0.8), 1.0); }`,
  });
  const surf = mesh(new THREE.CircleGeometry(0.4, 48).rotateX(-Math.PI / 2), cocoaMat, false, false); surf.position.y = 0.53; caul.add(surf);
  const marsh = []; for (let i = 0; i < 7; i++) { const m = mesh(RB(0.07, 0.06, 0.07, 0.025, 3), M.marshmallow || new THREE.MeshPhysicalMaterial({ color: 0xfbf4ea, roughness: 0.7, sheen: 0.6 })); caul.add(m); marsh.push(m); }
  // steam
  const steamTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const gx = c.getContext('2d'); const r = rng(5); for (let i = 0; i < 16; i++) { const x = 64 + (r() - 0.5) * 40, y = 64 + (r() - 0.5) * 40, rr = 18 + r() * 30; const gr = gx.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const steam = []; for (let i = 0; i < 12; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xd8d2cc, transparent: true, depthWrite: false })); caul.add(sp); steam.push([sp, i / 12]); }
  // the elf, stirring with a candy-cane paddle
  const elf = buildElf(M, { seed: 4, tunic: 'red' }); elf.root.position.set(0, 0, -0.95); g.add(elf.root); elf.state.stir = 1;
  const paddle = new THREE.Group(); caul.add(paddle);
  paddle.add(tube([V(0, 0.2, 0), V(0, 1.0, 0)], 0.02, M.candy, 12, 10)); add(paddle, RB(0.12, 0.2, 0.02, 0.01), M.plank, 0, 0.18, 0);
  let boost = 0;
  anim.push((t, dt) => {
    cocoaMat.uniforms.uT.value = t; cocoaMat.uniforms.uBoost.value = boost;
    flames.forEach((f, i) => { const k = 0.8 + 0.3 * Math.sin(t * (9 + i) + i * 2); f.scale.set(1, k + boost * 0.8, 1); f.rotation.y = t * 0.5 + i; });
    fireL.intensity = 3.2 * (0.85 + 0.15 * Math.sin(t * 13)) + boost * 3;
    marsh.forEach((m, i) => { const a = t * 0.6 + i * 0.9; m.position.set(Math.cos(a) * (0.12 + (i % 3) * 0.08), 0.56 + Math.sin(t * 2 + i) * 0.01 + boost * Math.max(0, Math.sin(t * 5 + i)) * 0.5, Math.sin(a) * (0.12 + (i % 3) * 0.08)); m.rotation.y = a; });
    steam.forEach(([sp, ph]) => { const k = (t * 0.18 + ph) % 1; sp.position.set(Math.sin(t * 0.4 + ph * 9) * 0.15 * k, 0.6 + k * (1.6 + boost * 2), Math.cos(t * 0.3 + ph * 7) * 0.12 * k); sp.scale.setScalar(0.3 + k * (1.2 + boost)); sp.material.opacity = Math.sin(k * Math.PI) * (0.55 + boost * 0.3); });
    const a = t * 2.2; paddle.position.set(Math.cos(a) * 0.18, 0.3, Math.sin(a) * 0.18 - 0.05); paddle.rotation.set(Math.sin(a) * 0.25 - 0.25, 0, Math.cos(a) * 0.25);
    elf.update(t, dt);
  });
  const item = reactor.add(pos.clone().add(V(0, 1.0, 0)), { radius: 1.0, rise: 2.0, fall: 0.6, update: (lv) => { boost = lv * 0.4; } });
  return { group: g, pos, items: [item], setBoost: (b) => { boost = Math.max(boost, b); }, elf };
}

// ---------------------------------------------------------------- the elf who runs ahead of you
export function buildRunningElf(ctx) {
  const elf = buildElf(ctx.M, { seed: 2, tunic: 'green', close: true });
  ctx.scene.add(elf.root); elf.root.visible = false;
  const lantern = new THREE.Group(); elf.arms[0].el.add(lantern); lantern.position.set(0, -0.22, 0.02);
  // he carries a little candle lantern on a stick
  lantern.add(tube([V(0, 0, 0), V(0, -0.06, 0.12), V(0, -0.05, 0.2)], 0.006, ctx.M.walnut, 10, 6));
  const lj = new THREE.Group(); lj.position.set(0, -0.05, 0.2); lantern.add(lj);
  const lb = lanternBody(ctx.M, { h: 0.12, r: 0.04, seed: 23 }); lb.position.y = -lb.userData.top; lj.add(lb);
  const cd = candle(ctx.M, { h: 0.035, r: 0.011 }); cd.position.y = lb.userData.y0; lb.add(cd); const fl = cd.userData.flame;
  const gl = glowSprite(0xffa050, 0.2, 0.8); gl.position.y = lb.userData.y0 + cd.userData.flameTop; lb.add(gl);
  lj.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  // it hangs from the stick's tip: upright whatever his arm does, swinging a little with each stride
  const pq = new THREE.Quaternion(), sw = new THREE.Quaternion(), se = new THREE.Euler();
  const hang = (t) => {
    const ph = elf.state.phase, r = elf.state.run; lantern.updateWorldMatrix(true, false); lantern.getWorldQuaternion(pq).invert();
    sw.setFromEuler(se.set(Math.sin(ph - 0.9) * 0.2 * r + Math.sin(t * 2) * 0.03, st.yaw, Math.sin(ph * 0.5) * 0.06 * r, 'YXZ')); lj.quaternion.copy(pq.multiply(sw));
    if (fl.material.uniforms && fl.material.uniforms.uTime) fl.material.uniforms.uTime.value = t;
  };
  const light = new THREE.PointLight(0xffa050, 0, 6, 2); light.userData.dynamic = true;
  // he jogs at walking pace; whenever he gets too far ahead he stops, turns, looks at you and waves
  // until you catch up, then runs on. At the end of the lane he darts off into the trees.
  const st = { armed: true, active: false, uStart: 0.34, uEnd: 0.505, speed: 2.1, d: 0, mode: 'run', modeT: 0, yaw: 0, t0: -1e9 };
  const tmpF = new THREE.Vector3();
  return {
    elf, light, state: st,
    start(camU) { st.active = true; st.armed = false; st.d = camU * LEN + 9; st.mode = 'run'; st.modeT = 0; },
    update(t, dt, camU, inside, cam) {
      if (st.film) {                                             // the film puts him where the shot needs him
        const o = st.film, f = frameAt(o.u), p = f.p.clone().addScaledVector(f.right, o.side ?? 0.35);
        p.y = (o.side && Math.abs(o.side) > 1.2 ? heightAt(p.x, p.z) : pathY(o.u)) + bridgeLift(o.u) - 0.02;
        elf.root.visible = true; elf.root.position.copy(p);
        const dir = f.t; st.yaw = Math.atan2(dir.x, dir.z) + (o.turn || 0); elf.root.rotation.y = st.yaw;
        elf.state.run = o.run ?? 1; elf.state.wave = o.wave || 0; elf.state.cadence = o.cadence ?? 1.5; elf.state.look = o.look || null;
        elf.update(t, dt); hang(t);
        lj.getWorldPosition(light.position); light.position.add(new THREE.Vector3(0, 0.55, 0)).addScaledVector(dir, 0.6); light.intensity = 1.5; st.armed = false; st.active = false;
        return;
      }
      if (!inside && st.armed && camU > st.uStart - 0.02 && camU < st.uStart + 0.02) this.start(camU);
      if (camU < st.uStart - 0.05) { st.armed = true; st.active = false; }
      const endD = st.uEnd * LEN;
      if (!st.active || inside || st.d > endD + 14) { elf.root.visible = false; light.intensity = 0; return; }
      elf.root.visible = true;
      const gap = st.d - camU * LEN;
      st.modeT += dt;
      if (st.mode === 'run' && gap > 8 && st.d < endD) { st.mode = 'wave'; st.modeT = 0; }
      else if (st.mode === 'wave' && st.modeT > 1.8 && gap < 4.5) { st.mode = 'run'; st.modeT = 0; }
      if (st.mode === 'run') st.d += st.speed * Math.min(1, st.modeT * 2) * dt;
      // where he is: on the lane, then veering off into the trees past the end
      const u = Math.min(st.d, endD) / LEN, f = frameAt(u), off = Math.max(0, st.d - endD);
      const p = f.p.clone().addScaledVector(f.right, 0.35 + off * 0.7).addScaledVector(f.t, off * 0.7);
      p.y = off > 0 ? heightAt(p.x, p.z) : pathY(u) + bridgeLift(u) - 0.02;
      elf.root.position.copy(p);
      const dir = f.t.clone().addScaledVector(f.right, off > 0 ? 0.7 : 0).normalize();
      const runYaw = Math.atan2(dir.x, dir.z);
      tmpF.copy(cam).sub(p);
      const faceYaw = Math.atan2(tmpF.x, tmpF.z);
      const want = st.mode === 'wave' ? faceYaw : runYaw;
      let dy = want - st.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      st.yaw += dy * (1 - Math.exp(-dt * 6));
      elf.root.rotation.y = st.yaw;
      const k = 1 - Math.exp(-dt * 5);
      elf.state.run += ((st.mode === 'run' ? 1 : 0) - elf.state.run) * k;
      elf.state.wave += ((st.mode === 'wave' && st.modeT > 0.4 ? 1 : 0) - elf.state.wave) * k;
      elf.state.look = st.mode === 'wave' || Math.sin(t * 1.3) > 0.9 ? cam.clone() : null;
      if (st.mode === 'wave') elf.root.position.y += Math.abs(Math.sin(t * 9)) * 0.025 * elf.state.wave; // a happy little bounce
      elf.update(t, dt);
      hang(t);
      lj.getWorldPosition(light.position); light.position.add(new THREE.Vector3(0, 0.75, 0)).addScaledVector(dir, 0.6); light.intensity = 0.9;
    },
  };
}

// ---------------------------------------------------------------- poinsettias and holly along the path
export function buildPathPlants(ctx, avoid = []) {
  const { M, scene } = ctx;
  const r = rng(808);
  // poinsettia: a crown of red bracts over green leaves with yellow centres, dusted with snow
  const leafG = (len, w) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, len * 0.4, 0, len); s.quadraticCurveTo(-w, len * 0.4, 0, 0); const g = new THREE.ShapeGeometry(s, 6); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.6 - Math.pow(p.getY(i) / len, 2) * len * 0.25); g.computeVertexNormals(); return g; };
  const bract = [], green = [], dots = [];
  const place = (geo, list, ang, tilt, y, rot) => { const gg = geo.clone(); gg.rotateX(-Math.PI / 2 + tilt); gg.rotateY(ang); gg.translate(0, y, 0); list.push(gg); };
  for (let i = 0; i < 9; i++) place(leafG(0.22, 0.09), green, i / 9 * Math.PI * 2, 0.35, 0.18);
  for (let i = 0; i < 8; i++) place(leafG(0.17, 0.07), bract, i / 8 * Math.PI * 2 + 0.2, 0.15, 0.24);
  for (let i = 0; i < 6; i++) place(leafG(0.11, 0.05), bract, i / 6 * Math.PI * 2 + 0.6, -0.05, 0.27);
  for (let i = 0; i < 7; i++) { const s = new THREE.SphereGeometry(0.008, 6, 4); const a = i / 7 * Math.PI * 2; s.translate(Math.cos(a) * 0.015, 0.28, Math.sin(a) * 0.015); dots.push(s); }
  const pot = lathe([[0, 0], [0.09, 0], [0.12, 0.18], [0.13, 0.2], [0, 0.2]], 20);
  const geos = { bract: merge(bract), green: merge(green), dots: merge(dots) };
  const mats = { bract: new THREE.MeshPhysicalMaterial({ color: 0xb0101c, roughness: 0.45, sheen: 0.8, sheenColor: new THREE.Color(1, 0.4, 0.4), side: THREE.DoubleSide }), green: new THREE.MeshStandardMaterial({ color: 0x1d4a26, roughness: 0.6, side: THREE.DoubleSide }), dots: new THREE.MeshStandardMaterial({ color: 0xe8c040, emissive: 0x403000 }) };
  const spots = [];
  for (let d = 9; d < LEN * 0.78; d += 2.6 + r() * 3) {
    const u = d / LEN; if (avoid.some((a) => Math.abs(u - a) * LEN < 4.5)) continue;
    const side = r() < 0.5 ? -1 : 1, lat = side * (1.95 + r() * 0.6);
    const p = besidePath(u, lat); spots.push([p, r() * 6.28, 0.8 + r() * 0.6]);
  }
  const o = new THREE.Object3D();
  for (const k of ['bract', 'green', 'dots']) {
    const im = new THREE.InstancedMesh(geos[k], mats[k], spots.length);
    spots.forEach(([p, ry, s], i) => { o.position.copy(p).add(V(0, 0.05, 0)); o.rotation.set(0, ry, 0); o.scale.setScalar(s * 1.6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = true; im.receiveShadow = true; scene.add(im);
  }
  // holly bushes: lumpy dark mounds sprinkled with berries and snow
  const bushes = [], berries = [], snowCaps = [];
  for (let d = 14; d < LEN * 0.78; d += 6 + r() * 6) {
    const u = d / LEN; if (avoid.some((a) => Math.abs(u - a) * LEN < 5)) continue;
    const side = r() < 0.5 ? -1 : 1; const p = besidePath(u, side * (2.9 + r() * 1.2)); const s = 0.45 + r() * 0.35;
    const b = lumpy(new THREE.SphereGeometry(s, 24, 16), s * 0.15, 4 / s, d | 0); b.scale(1.3, 0.75, 1.1); b.translate(p.x, p.y + s * 0.45, p.z); bushes.push(b);
    const sn = lumpy(new THREE.SphereGeometry(s * 0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI / 3), s * 0.08, 5 / s, d | 0); sn.scale(1.3, 0.5, 1.1); sn.translate(p.x, p.y + s * 0.62, p.z); snowCaps.push(sn);
    for (let k = 0; k < 14; k++) { const a = r() * 6.28, h = r() * 0.8; const bb = new THREE.SphereGeometry(0.03, 8, 6); bb.translate(p.x + Math.cos(a) * s * 1.25 * Math.cos(h), p.y + s * 0.45 + Math.sin(h) * s * 0.7, p.z + Math.sin(a) * s * 1.1 * Math.cos(h)); berries.push(bb); }
  }
  if (bushes.length) {
    scene.add(mesh(merge(bushes), new THREE.MeshPhysicalMaterial({ color: 0x0f3218, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, normalMap: M.tex.fur.normalMap, normalScale: new THREE.Vector2(3, 3) })));
    scene.add(mesh(merge(berries), M.berry)); scene.add(mesh(merge(snowCaps), M.snow));
  }
}

// ---------------------------------------------------------------- ground mist
export function buildMist() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = rng(55);
  for (let i = 0; i < 12; i++) { const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 30, rr = 25 + r() * 35; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const tex = new THREE.CanvasTexture(c);
  const N = 170, seeds = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seeds[i] = r();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  // positions along the lane, computed once on the CPU
  const pos = geo.attributes.position;
  for (let i = 0; i < N; i++) { const u = (i / N) * 0.82; const f = frameAt(u); const lat = (seeds[i * 4] - 0.5) * 16; const p = f.p.clone().addScaledVector(f.right, lat); pos.setXYZ(i, p.x, heightAt(p.x, p.z) + 0.15 + seeds[i * 4 + 1] * 0.35, p.z); }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uMap: { value: tex }, uScale: { value: 600 }, uCol: { value: new THREE.Color(0.3, 0.36, 0.52) }, uAmt: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float uT, uScale; varying float vA; varying float vR;
      void main(){ vec3 p = position + vec3(sin(uT * 0.05 + seed.z * 9.0) * 1.5, 0.0, cos(uT * 0.04 + seed.w * 9.0) * 1.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = smoothstep(2.0, 7.0, -mv.z) * (1.0 - smoothstep(40.0, 70.0, -mv.z)); vR = seed.x * 6.28;
        float s = 3.5 + seed.y * 4.0; gl_PointSize = vA < 0.01 ? 0.0 : clamp(s * uScale / -mv.z, 0.0, 600.0); }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uCol; uniform float uAmt; varying float vA; varying float vR;
      void main(){ vec2 c = gl_PointCoord - 0.5; c = mat2(cos(vR), -sin(vR), sin(vR), cos(vR)) * c; float a = texture2D(uMap, c + 0.5).a * vA * 0.13 * uAmt; if (a < 0.004) discard; gl_FragColor = vec4(uCol, a); }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4;
  pts.onBeforeRender = (renderer, scene, camera) => { const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y; mat.uniforms.uScale.value = h * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); };
  return { points: pts, mat };
}

// ---------------------------------------------------------------- an elf skating figure-eights on the frozen stream
export function buildSkater(ctx, magic) {
  const { M, scene } = ctx;
  const elf = buildElf(M, { seed: 9, tunic: 'red' });
  scene.add(elf.root);
  // silver skate blades under each shoe
  const by = elf.model ? -0.125 : -0.07, bz = elf.model ? -0.03 : 0.05; // the model's ankle sits higher
  for (const L of elf.legs) { const b = mesh(RB(0.025, 0.05, 0.3, 0.01), M.silver); b.position.set(0, by, bz); L.foot.add(b); const tip = mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI), M.silver); tip.position.set(0, by + 0.01, bz + 0.15); tip.rotation.y = Math.PI / 2; L.foot.add(tip); }
  // a long knitted scarf trailing from the neck
  const scarfPts = Array.from({ length: 9 }, (_, i) => V(Math.sin(i * 0.9) * 0.03, -0.02 - i * i * 0.006, -i * 0.075));
  const scarfGeo = () => taperTube(scarfPts, (t) => 0.035 * (1 - t * 0.3), 24, 8);
  const scarf = mesh(scarfGeo(), M.knitGreen); scarf.scale.set(1.5, 0.55, 1); elf.neck.add(scarf); scarf.position.set(0.03, 0.02, -0.07);
  const f0 = frameAt(STREAM_U).p;
  const zc = (x) => -streamDist(x, 0);
  const iceY = (x) => heightAt(x, zc(x)) + 0.16 + 0.085;
  const st = { spinT0: -1e9, phase: 0 };
  const W = 0.32; // radians per second along the figure-eight
  const posAt = (ph, out) => { const x = f0.x + 6.5 * Math.sin(ph); const z = zc(x) + 0.95 * Math.sin(2 * ph); return out.set(x, iceY(x), z); };
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  let yaw = 0, spinYaw = 0, lastEmit = 0;
  return {
    elf, state: st,
    spin(t) { st.spinT0 = t; },
    update(t, dt, visible) {
      elf.root.visible = visible;
      if (!visible) return;
      const sp = t - st.spinT0, spinning = sp >= 0 && sp < 3.6;
      if (!spinning) st.phase += W * dt;
      posAt(st.phase, p); posAt(st.phase + 0.02, q);
      elf.root.position.copy(p);
      const want = Math.atan2(q.x - p.x, q.z - p.z);
      let d = want - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * (1 - Math.exp(-dt * 5));
      if (spinning) spinYaw += dt * (6 + 18 * Math.sin(Math.PI * Math.min(1, sp / 3.6))); else spinYaw *= Math.exp(-dt * 4);
      elf.root.rotation.set(0, yaw + spinYaw, 0);
      // skating stride: legs push out to the sides in turn, arms out for balance, a forward lean into the curve
      const s = Math.sin(t * 2.6);
      elf.state.run = 0; elf.state.wave = 0; elf.update(t, dt);
      const [A, B] = elf.arms;
      if (spinning) { for (const arm of [A, B]) { arm.sh.rotation.set(0, 0, arm.sx * 2.6); arm.el.rotation.set(0, 0, arm.sx * 0.4); } }
      else { for (const arm of [A, B]) { arm.sh.rotation.set(-0.2 + s * 0.15 * arm.sx, 0, arm.sx * 1.05); arm.el.rotation.set(-0.3, 0, 0); } }
      for (const L of elf.legs) { const k = L.sx > 0 ? s : -s; L.hip.rotation.set(spinning ? 0 : -Math.max(0, k) * 0.5, 0, spinning ? 0 : L.sx * Math.max(0, k) * 0.35); L.knee.rotation.x = spinning ? 0.1 : 0.3 + Math.max(0, -k) * 0.4; }
      elf.torso.rotation.x = spinning ? 0 : 0.28; elf.torso.rotation.z = spinning ? 0 : -d * 2;
      // scarf streams behind
      scarf.rotation.set((spinning ? -0.3 : 0.15) + Math.sin(t * 7) * 0.1, Math.sin(t * 3) * 0.2 + (spinning ? 0.5 : 0), Math.sin(t * 5) * 0.08);
      // glittering ice dust from the blades
      if (t - lastEmit > 0.08) { lastEmit = t; magic.now = t; magic.drift(p.clone().add(V(0, 0.03, 0)), { n: 2, box: V(0.25, 0.04, 0.25), cols: [new THREE.Color(1.6, 1.9, 2.4)], life: 1.6, size: 0.035, rise: 0.05 }); }
    },
  };
}
