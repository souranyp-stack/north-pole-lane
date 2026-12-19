// Two festival attractions:
//  - the gingerbread wonderland: an iced gingerbread house (a sculpted Tripo model) in a candy yard,
//    giant striped canes and swirl lollipops, a path of glowing gumdrops, and three gingerbread
//    figures (a rigged model) who sway on the spot. Its show: the windows bloom, the gumdrops wake
//    one after another, the figures dance in step while the canes' stripes spin and sprinkles shoot
//    from the chimney, then a hush of magical snow and a bow.
//  - the ice rink: the frozen stream widens into a pond ringed with lantern posts, strings of bulbs
//    and benches; three elves skate round it nose to tail. Its show: they glide into a triangle, spin
//    in unison trailing ribbons of light, and peel back into their loop as the ice glows.
import * as THREE from 'three';
import { MODELS, boneRig } from './characters.js';
import { mesh, add, RB, V, tube, taperTube } from './kit.js';
import { besidePath, frameAt, heightAt, RINK, rinkDist } from './terrain.js';
import { lanternBody, candle, glowSprite } from './lantern.js';
import { snowCap } from './props.js';
import { buildElf } from './elf.js';
import { GOLD, WHITE, WARM, RED, GREEN, ICE, PINK, SNOW } from './magic.js';
import { smooth, rng, catenary, merge } from './util.js';

const bump = (s, a, b, e = 0.25) => smooth(a, a + (b - a) * e, s) * (1 - smooth(b - (b - a) * e, b, s));

function modelClone(gltf, s = 1) {
  const m = gltf.scene.clone(true);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.envMapIntensity = 0.9; } });
  m.scale.setScalar(s);
  return m;
}

// ---------------------------------------------------------------- the gingerbread wonderland
function swirlTexture(seed, a, b) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = b; g.fillRect(0, 0, 512, 512);
  g.translate(256, 256);
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    for (let i = 0; i <= 200; i++) { const t = i / 200, r = t * 250, an = t * Math.PI * 3.2 + k / 6 * Math.PI * 2; const x = Math.cos(an) * r, y = Math.sin(an) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    for (let i = 200; i >= 0; i--) { const t = i / 200, r = t * 250, an = t * Math.PI * 3.2 + k / 6 * Math.PI * 2 + 0.45; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    g.closePath(); g.fillStyle = k % 2 ? a : '#f6efe6'; g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildGingerland(ctx, u, side) {
  const { M, scene, anim, reactor, lights } = ctx;
  const c = besidePath(u, side); c.y = heightAt(c.x, c.z);
  const f = frameAt(u);
  const g = new THREE.Group(); g.position.copy(c); scene.add(g);
  // face the lane, turned a little toward someone walking up
  g.rotation.y = Math.atan2(-f.right.x * Math.sign(side), -f.right.z * Math.sign(side)) + Math.sign(side) * 0.35;
  const HS = 0.85;
  const house = modelClone(MODELS.gingerHouse, HS); house.position.y = -0.08; g.add(house);
  const ground = (x, z) => { const w = g.localToWorld(V(x, 0, z)); return heightAt(w.x, w.z) - c.y; };
  g.updateMatrixWorld(true);
  // warm glow in the round gable window and the doorway (sprites, brighter in the show)
  const winGlow = glowSprite(0xffb35a, 1.5, 1.0); winGlow.position.set(0, 2.85 * HS, 1.81 * HS + 0.06); g.add(winGlow);
  const doorGlow = glowSprite(0xff9a40, 1.6, 1.0); doorGlow.position.set(0, 1.05 * HS, 1.81 * HS + 0.1); g.add(doorGlow);
  const porch = new THREE.PointLight(0xffa458, 2.2, 9, 2); porch.position.set(0, 1.9, 3.3); g.add(porch); lights.push(porch);
  // giant candy canes along the yard, hooks turned toward the path
  const caneMats = [];
  const cane = (x, z, h, turn) => {
    const pts = [V(0, -0.1, 0), V(0, h * 0.5, 0), V(0, h - 0.25, 0), V(0, h, 0.12), V(0, h + 0.02, 0.34), V(0, h - 0.14, 0.5), V(0, h - 0.34, 0.52)];
    // one material for all the canes (so the bake can merge them); stripes sized for a 1.8 m cane
    let mt = caneMats[0];
    if (!mt) { mt = M.candyPole.clone(); for (const k of ['map', 'roughnessMap', 'normalMap']) if (M.candyPole[k]) { mt[k] = M.candyPole[k].clone(); mt[k].repeat.set(2.7 * 3.4, 1); mt[k].needsUpdate = true; } mt.emissive = new THREE.Color(1, 0.3, 0.25); mt.emissiveIntensity = 0; caneMats.push(mt); }
    const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.075, 18, false), mt); m.position.set(x, ground(x, z), z); m.rotation.y = turn; g.add(m);
    const sn = mesh(new THREE.SphereGeometry(0.09, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.snow); sn.scale.set(1, 0.5, 1.6); sn.position.set(0, h + 0.07, 0.2); m.add(sn);
  };
  cane(-2.5, 3.4, 2.0, Math.PI / 2); cane(2.5, 3.4, 2.0, -Math.PI / 2); cane(-2.3, 5.9, 1.6, Math.PI / 2 + 0.3); cane(2.3, 5.9, 1.6, -Math.PI / 2 - 0.3);
  // swirl lollipops by the front corners
  const pops = [];
  for (const [x, z, col, h] of [[-3.6, 1.4, '#c3172a', 1.9], [3.6, 1.4, '#2a8c4a', 1.7], [-4.2, -0.8, '#d86a1e', 1.4]]) {
    const pg = new THREE.Group(); pg.position.set(x, ground(x, z), z); g.add(pg);
    add(pg, new THREE.CylinderGeometry(0.035, 0.035, h, 12), M.paintCream, 0, h / 2, 0);
    const sw = swirlTexture(pops.length, col, '#f6efe6');
    const discM = new THREE.MeshPhysicalMaterial({ map: sw, emissiveMap: sw, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
    const disc = new THREE.Group(); disc.position.y = h + 0.38; pg.add(disc);
    const dg = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 48, 1); dg.rotateX(Math.PI / 2);
    const dm = mesh(dg, [M.paintCream, discM, discM]); disc.add(dm);
    const sn = snowCap(0.5, 0.12, 0.05, 30 + pops.length, M); sn.position.y = 0.4; disc.add(sn);
    pops.push(disc);
  }
  // a path of gumdrops from the porch to the lane, each glowing softly
  const GD = []; for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) GD.push([sx * 0.95, 2.9 + i * 0.75]);
  const gdGeo = new THREE.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2); gdGeo.scale(1, 1.25, 1);
  // lit from inside: a plain colour per gumdrop, brighter than white so the bloom picks them up when awake
  const gdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const gumdrops = new THREE.InstancedMesh(gdGeo, gdMat, GD.length);
  const gcol = [new THREE.Color(0.9, 0.12, 0.12), new THREE.Color(0.15, 0.7, 0.25), new THREE.Color(0.95, 0.65, 0.1), new THREE.Color(0.6, 0.2, 0.75), new THREE.Color(0.95, 0.4, 0.6)];
  { const o = new THREE.Object3D(); GD.forEach(([x, z], i) => { o.position.set(x, ground(x, z) + 0.0, z); o.rotation.y = i; o.updateMatrix(); gumdrops.setMatrixAt(i, o.matrix); gumdrops.setColorAt(i, gcol[i % gcol.length]); }); }
  gumdrops.castShadow = false; g.add(gumdrops);
  // three gingerbread figures in the yard
  const men = [];
  if (MODELS.gingerMan) {
    for (const [x, z, ry] of [[-1.7, 4.1, 0.25], [0, 4.6, 0], [1.7, 4.1, -0.25]]) {
      const rig = boneRig(MODELS.gingerMan); rig.root.scale.setScalar(0.88);
      rig.root.position.set(x, ground(x, z), z); rig.root.rotation.y = ry; g.add(rig.root);
      men.push({ rig, y0: rig.root.position.y, ry, ph: men.length * 1.3 });
    }
  }
  // wood smoke curling from the chimney
  const chimney = V(0.81 * HS + 0.05, 4.95 * HS, -0.5 * HS);
  const smokeTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); const rr = rng(57); for (let i = 0; i < 14; i++) { const px = 64 + (rr() - 0.5) * 40, py = 64 + (rr() - 0.5) * 40, ra = 18 + rr() * 28; const gr = x.createRadialGradient(px, py, 0, px, py, ra); gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(cv); })();
  const smoke = Array.from({ length: 9 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xb8bcc6, transparent: true, depthWrite: false, opacity: 0 })); g.add(sp); return { sp, ph: i / 9, seed: i * 1.9 }; });
  anim.push((t) => { for (const p of smoke) { const k = (t * 0.16 + p.ph) % 1; p.sp.position.set(chimney.x + k * 0.8 + Math.sin(p.seed + k * 3) * 0.15 * k, chimney.y + 0.1 + k * 2.6, chimney.z + Math.cos(p.seed) * 0.12 * k); p.sp.scale.setScalar(0.35 + k * 1.1); p.sp.material.opacity = Math.sin(Math.PI * k) * 0.3; } });
  const state = { showT: -99, boost: 0 };
  const item = reactor.add(c.clone().add(V(0, 1.6, 0)), { radius: 3.4, rise: 1.6, fall: 0.5, update: (lv) => { state.boost = lv; } });
  const tc = new THREE.Color();
  const DUR = 9.5;
  anim.push((t, dt) => {
    const s = t - state.showT, on = s >= 0 && s < DUR;
    const lit = on ? smooth(0.2, 1.4, s) * (1 - smooth(DUR - 1.2, DUR, s)) : 0;
    const dance = on ? smooth(1.4, 2.0, s) * (1 - smooth(6.6, 7.2, s)) : 0;
    const bow = on ? bump(s, 6.9, 8.9, 0.3) : 0;
    winGlow.material.opacity = 0.35 + state.boost * 0.3 + lit * 0.65;
    doorGlow.material.opacity = 0.25 + state.boost * 0.25 + lit * 0.6;
    porch.intensity = 2.2 + state.boost * 1.4 + lit * 4;
    // gumdrops wake one after another from the porch to the lane
    for (let i = 0; i < GD.length; i++) {
      const wake = on ? smooth(0.4 + (i >> 1) * 0.16, 0.7 + (i >> 1) * 0.16, s) * (1 - smooth(DUR - 1, DUR, s)) : 0;
      const k = 0.55 + state.boost * 0.35 + wake * (1.5 + 0.5 * Math.sin(t * 6 + i));
      tc.copy(gcol[i % gcol.length]).multiplyScalar(k); gumdrops.setColorAt(i, tc);
    }
    gumdrops.instanceColor.needsUpdate = true;
    // the canes' stripes spin and glow; the lollipops turn
    for (const mt of caneMats) { mt.map.offset.x -= dt * (0.05 + dance * 1.4); mt.emissiveIntensity = dance * 0.07; }
    pops.forEach((p, i) => { p.rotation.z += dt * (0.08 + dance * 3.2) * (i % 2 ? 1 : -1); });
    // the gingerbread figures: a gentle sway; in the show a dance in step, then a bow
    for (const m of men) {
      const r = m.rig, ph = t * 1.3 + m.ph;
      const beat = t * 4.2; // in step: every figure on the same beat
      const sway = Math.sin(ph) * 0.06 * (1 - dance);
      const hop = dance * Math.abs(Math.sin(beat)) * 0.12;
      m.rig.root.position.y = m.y0 + hop;
      m.rig.root.rotation.y = m.ry + dance * Math.sin(beat * 0.5) * 0.45;
      r.set('Hips', 0, 0, sway + dance * Math.sin(beat) * 0.08);
      r.set('Spine', bow * 0.75, 0, -sway * 0.5);
      r.set('Head', -bow * 0.2, 0, Math.sin(ph * 0.7) * 0.08 + dance * Math.sin(beat + 0.6) * 0.15);
      const wave = Math.sin(beat) * dance;
      r.set('LeftArm', 0, 0, 0.15 + Math.sin(ph + 0.4) * 0.05 + dance * (0.7 + wave * 0.5) - bow * 0.5);
      r.set('RightArm', 0, 0, -0.15 - Math.sin(ph + 0.4) * 0.05 - dance * (0.7 - wave * 0.5) + bow * 0.5);
      r.set('LeftForeArm', 0, 0, dance * (0.4 + Math.sin(beat * 2) * 0.3));
      r.set('RightForeArm', 0, 0, -dance * (0.4 - Math.sin(beat * 2) * 0.3));
      const kick = Math.sin(beat) * dance;
      r.set('LeftUpLeg', 0, 0, Math.max(0, kick) * 0.55);
      r.set('RightUpLeg', 0, 0, Math.min(0, kick) * 0.55);
      r.set('LeftLeg', 0, 0, -Math.max(0, kick) * 0.25);
      r.set('RightLeg', 0, 0, -Math.min(0, kick) * 0.25);
      r.apply();
    }
  });

  return {
    group: g, pos: c, items: [item],
    focus: g.localToWorld(V(0, 1.6, 2.6)),
    dur: DUR,
    show(t) { state.showT = t; },
    chimneyWorld: () => g.localToWorld(chimney.clone()),
    yardWorld: (x = 0, y = 0, z = 4) => g.localToWorld(V(x, y, z)),
  };
}

// ---------------------------------------------------------------- the ice rink
export function buildRink(ctx, magic) {
  const { M, scene, anim, lights, reactor } = ctx;
  const g = new THREE.Group(); scene.add(g);
  const C = V(RINK.x, RINK.bed, RINK.z);
  const ICE_Y = RINK.bed + 0.18;
  // polished ice over the pond, a touch above the stream's own ice
  const iceM = M.ice.clone(); iceM.roughness = 0.05; iceM.emissive = new THREE.Color(0.2, 0.42, 0.55); iceM.emissiveIntensity = 0;
  const ig = new THREE.CircleGeometry(1, 96); ig.rotateX(-Math.PI / 2); ig.scale(RINK.rx * 0.97, 1, RINK.rz * 0.97);
  { const uv = ig.attributes.uv, p = ig.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); }
  // the marks skates leave: long curves round the rink, tight loops where someone turned, a frosted
  // scuff where they stop; drawn once, then read by the ice as white scratches that dull its shine
  const marks = (() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1432; const q = c.getContext('2d'), r = rng(4242);
    q.fillStyle = '#000'; q.fillRect(0, 0, c.width, c.height); q.lineCap = 'round';
    const W = c.width, H = c.height, cx = W / 2, cy = H / 2;
    for (let i = 0; i < 520; i++) {
      const k = 0.5 + r() * 0.42, a0 = r() * 6.283, len = 0.25 + r() * 1.5, wob = (r() - 0.5) * 0.12;
      q.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.5})`; q.lineWidth = 0.6 + r() * r() * 2.2; q.beginPath();
      for (let j = 0; j <= 24; j++) { const a = a0 + len * j / 24, kk = k + wob * Math.sin(j / 24 * 3.14); const x = cx + Math.cos(a) * cx * kk, y = cy + Math.sin(a) * cy * kk; j ? q.lineTo(x, y) : q.moveTo(x, y); }
      q.stroke();
    }
    for (let i = 0; i < 150; i++) { const x = cx + (r() - 0.5) * W * 0.62, y = cy + (r() - 0.5) * H * 0.62, R = 12 + r() * 90; q.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.4})`; q.lineWidth = 0.6 + r() * 1.4; const a = r() * 6.283; q.beginPath(); q.arc(x, y, R, a, a + 1 + r() * 4.5); q.stroke(); }
    for (let i = 0; i < 46; i++) { const a = r() * 6.283, k = 0.3 + r() * 0.6, x = cx + Math.cos(a) * cx * k, y = cy + Math.sin(a) * cy * k, t = r() * 6.283; for (let j = 0; j < 60; j++) { q.fillStyle = `rgba(255,255,255,${r() * 0.16})`; const d = (r() - 0.5) * 70, e = (r() - 0.5) * 16; q.beginPath(); q.arc(x + Math.cos(t) * d - Math.sin(t) * e, y + Math.sin(t) * d + Math.cos(t) * e, 1 + r() * 3, 0, 6.3); q.fill(); } }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t;
  })();
  const mirror = { tex: { value: null }, mat: { value: new THREE.Matrix4() }, k: { value: 0 } };
  iceM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMarks: { value: marks }, uRefl: mirror.tex, uReflM: mirror.mat, uReflK: mirror.k, uRink: { value: new THREE.Vector4(C.x, C.z, RINK.rx * 0.97, RINK.rz * 0.97) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw;').replace('#include <project_vertex>', '#include <project_vertex>\nvRw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRw; uniform sampler2D uMarks, uRefl; uniform mat4 uReflM; uniform float uReflK; uniform vec4 uRink; float gMark;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      gMark = texture2D(uMarks, (vRw.xz - uRink.xy) / uRink.zw * 0.5 + 0.5).r;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.9, 1.0), gMark * 0.75);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = mix(roughnessFactor, 0.6, gMark);')
      .replace('#include <opaque_fragment>', `
      if (uReflK > 0.0) {
        vec4 rp = uReflM * vec4(vRw, 1.0); vec2 ruv = rp.xy / rp.w + (inverseTransformDirection(normal, viewMatrix).xz) * 0.035;
        float dist = length(cameraPosition - vRw), lod = 0.6 + gMark * 3.0;
        // what stands on the ice is mirrored sharply at its feet and softens with height, so blend two blurs
        vec3 rc = mix(textureLod(uRefl, ruv, lod).rgb, textureLod(uRefl, ruv, lod + 2.2).rgb, 0.45);
        float fr = 0.1 + 0.78 * pow(1.0 - clamp(dot(normalize(cameraPosition - vRw), vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 2.6);
        outgoingLight = mix(outgoingLight / (1.0 + max(0.0, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) - 0.5)), rc, fr * uReflK * (1.0 - 0.55 * gMark));
      }
      #include <opaque_fragment>`);
  };
  const ice = mesh(ig, iceM, false, true); ice.position.set(C.x, ICE_Y + 0.012, C.z); g.add(ice);
  // lantern posts round the rim with strings of bulbs between them
  const NP = 12, posts = [], poleG = [];
  for (let i = 0; i < NP; i++) {
    const a = i / NP * Math.PI * 2 + 0.13;
    const x = C.x + Math.cos(a) * (RINK.rx + 0.75), z = C.z + Math.sin(a) * (RINK.rz + 0.75), y = heightAt(x, z);
    const h = 2.1;
    const pg = new THREE.CylinderGeometry(0.035, 0.05, h, 10); pg.translate(x, y + h / 2 - 0.1, z); poleG.push(pg);
    const arm = new THREE.TorusGeometry(0.14, 0.012, 6, 16, Math.PI); arm.translate(x, y + h - 0.12, z); poleG.push(arm);
    const lb = lanternBody(M, { h: 0.3, r: 0.09, seed: 60 + i }); lb.position.set(x, y + h - 0.02, z); g.add(lb);
    lb.userData.frostMat.emissiveIntensity = 0.5;
    const cd = candle(M, { h: 0.08, r: 0.02 }); cd.position.set(x, y + h - 0.02 + lb.userData.y0, z); g.add(cd);
    const gl = glowSprite(0xffa050, 0.8, 1.0); gl.position.set(x, y + h + 0.12, z); g.add(gl);
    posts.push({ top: V(x, y + h + 0.18, z), cd, gl, seed: i });
  }
  g.add(mesh(merge(poleG), M.iron));
  const bulbPts = [];
  for (let i = 0; i < NP; i++) { const a = posts[i].top, b = posts[(i + 1) % NP].top; const pts = catenary(a, b, 0.32, 10); for (let k = 1; k < pts.length - 1; k++) bulbPts.push(pts[k]); g.add(tube(pts, 0.006, M.iron, 20, 4)); }
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bulbPts.length);
  { const o = new THREE.Object3D(); bulbPts.forEach((p, i) => { o.position.copy(p).add(V(0, -0.04, 0)); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); }); }
  const bcol = [new THREE.Color(1, 0.7, 0.35), new THREE.Color(0.55, 0.8, 1), new THREE.Color(1, 0.7, 0.35), new THREE.Color(1, 0.35, 0.3)];
  bulbs.castShadow = false; g.add(bulbs);
  // two benches on the far bank, facing the ice
  for (const a of [Math.PI * 0.62, Math.PI * 0.38]) {
    const x = C.x + Math.cos(a) * (RINK.rx + 1.7), z = C.z + Math.sin(a) * (RINK.rz + 1.7), y = heightAt(x, z);
    const b = new THREE.Group(); b.position.set(x, y, z); b.lookAt(C.x, y, C.z); g.add(b);
    for (let i = 0; i < 4; i++) add(b, RB(1.5, 0.035, 0.09, 0.008), M.plank, 0, 0.45, -0.12 + i * 0.09);
    for (let i = 0; i < 3; i++) { const sl = mesh(RB(1.5, 0.08, 0.03, 0.008), M.plank); sl.position.set(0, 0.6 + i * 0.1, -0.2 - i * 0.015); sl.rotation.x = 0.12; b.add(sl); }
    for (const sx of [-0.68, 0.68]) { add(b, RB(0.05, 0.45, 0.05, 0.01), M.iron, sx, 0.22, 0.1); add(b, RB(0.05, 0.85, 0.05, 0.01), M.iron, sx, 0.42, -0.2); }
    const sc = snowCap(1.4, 0.36, 0.05, 41, M); sc.position.set(0, 0.47, 0.0); b.add(sc);
  }
  // a light over the ice (in the pool) for the skaters
  const over = new THREE.PointLight(0xffc890, 2.4, 16, 2); over.position.set(C.x, ICE_Y + 4, C.z); g.add(over); lights.push(over);
  const SKATE = (() => {
    const h = new THREE.Shape(); h.moveTo(-0.075, -0.15); h.lineTo(0.135, -0.15); h.quadraticCurveTo(0.178, -0.149, 0.186, -0.112); h.quadraticCurveTo(0.184, -0.098, 0.174, -0.106);
    h.quadraticCurveTo(0.166, -0.13, 0.132, -0.132); h.lineTo(0.118, -0.1); h.lineTo(0.078, -0.1); h.lineTo(0.068, -0.132); h.lineTo(0.016, -0.132); h.lineTo(0.004, -0.1); h.lineTo(-0.036, -0.1); h.lineTo(-0.046, -0.132); h.lineTo(-0.078, -0.134); h.quadraticCurveTo(-0.09, -0.142, -0.075, -0.15);
    const e = new THREE.ExtrudeGeometry(h, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 12 }); e.translate(0, 0, -0.0025); e.rotateY(-Math.PI / 2); return e;
  })();
  // three skating elves following each other round the pond
  const skaters = [0, 1, 2].map((i) => {
    const elf = buildElf(M, { seed: 9 + i, tunic: i === 1 ? 'green' : 'red', close: true });
    elf.root.userData.noBake = true; scene.add(elf.root);
    // skates: a steel runner rounded up at the toe, on two posts under a sole plate; the marks at
    // heel and toe find the ice each frame
    const blades = [];
    for (const L of elf.legs) {
      const sk = new THREE.Group(); sk.position.set(0, elf.model ? 0.013 : 0.055, elf.model ? 0.016 : 0.01); L.foot.add(sk);
      const b = mesh(SKATE, M.silver); sk.add(b);
      const plate = mesh(RB(0.062, 0.01, 0.2, 0.004), M.leatherBrown || M.silver); plate.position.set(0, -0.1, 0.045); sk.add(plate);
      for (const z of [-0.07, 0.14]) { const m = new THREE.Object3D(); m.position.set(0, -0.15, z); sk.add(m); blades.push(m); }
    }
    const scarfPts = Array.from({ length: 9 }, (_, k) => V(Math.sin(k * 0.9) * 0.03, -0.02 - k * k * 0.006, -k * 0.075));
    const scarf = mesh(taperTube(scarfPts, (t) => 0.035 * (1 - t * 0.3), 24, 8), [M.knitGreen, M.knitRed || M.knitGreen, M.knitGreen][i]);
    scarf.scale.set(1.5, 0.55, 1); elf.neck.add(scarf); scarf.position.set(0.03, 0.02, -0.07);
    return { elf, scarf, blades, i, yaw: 0, spinYaw: 0, p: new THREE.Vector3(), lastEmit: 0 };
  });
  const LR = [RINK.rx - 1.7, RINK.rz - 1.5];
  const loop = (ph, out) => out.set(C.x + Math.cos(ph) * LR[0], ICE_Y + 0.085, C.z + Math.sin(ph) * LR[1]);
  // the formation: a triangle round the centre
  const form = (i, out) => { const a = i / 3 * Math.PI * 2 + Math.PI / 2; return out.set(C.x + Math.cos(a) * 1.25, ICE_Y + 0.085, C.z + Math.sin(a) * 1.0); };
  const st = { showT: -99, phase: 0, boost: 0 };
  const DUR = 9;
  const item = reactor.add(C.clone().add(V(0, 1.2, 0)), { radius: 5, rise: 1.2, fall: 0.5, update: (lv) => { st.boost = lv; } });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), hand = new THREE.Vector3();
  const trailCols = [[ICE, WHITE], [GOLD, WARM], [PINK, WHITE]];
  let lastVisible = true;
  const tc = new THREE.Color();
  anim.push((t) => {
    for (const p of posts) { p.cd.userData.flame.material.uniforms.uTime.value = t + p.seed; p.gl.material.opacity = 0.8 + Math.sin(t * 9 + p.seed) * 0.08; }
    const s = t - st.showT, on = s >= 0 && s < DUR;
    for (let i = 0; i < bulbPts.length; i++) {
      const chase = on ? Math.pow(Math.max(0, Math.sin(t * 7 - i * 0.35)), 3) * bump(s, 0, DUR, 0.15) : 0;
      tc.copy(bcol[i % 4]).multiplyScalar(1.2 + st.boost * 0.5 + chase * 2.2); bulbs.setColorAt(i, tc);
    }
    bulbs.instanceColor.needsUpdate = true;
    iceM.emissiveIntensity = on ? bump(s, 1.2, DUR, 0.3) * (0.09 + 0.03 * Math.sin(s * 3)) : st.boost * 0.03;
    over.intensity = 2.4 + st.boost + (on ? bump(s, 1, DUR - 1) * 3 : 0);
  });
  return {
    elf: skaters[0].elf, skaters: skaters.map((k) => k.elf), mirror, ice, iceY: ICE_Y + 0.012, items: [item], focus: C.clone().add(V(0, 1.4, 0)), center: C.clone().setY(ICE_Y), dur: DUR,
    spin(t) { st.showT = t; },
    update(t, dt, visible) {
      if (visible !== lastVisible) { for (const k of skaters) k.elf.root.visible = visible; lastVisible = visible; }
      if (!visible) return;
      const s = t - st.showT, on = s >= 0 && s < DUR;
      // gather (0–1.6 s), spin (1.6–6.2 s), glide back out (6.2–8 s)
      const gather = on ? smooth(0, 1.6, s) * (1 - smooth(6.2, 8.0, s)) : 0;
      const spinning = on && s > 1.6 && s < 6.2;
      const spinAmt = on ? bump(s, 1.6, 6.2, 0.25) : 0;
      if (!on || s > 7) st.phase += dt * 0.42 * (1 - gather * 0.9);
      for (const k of skaters) {
        const ph = st.phase - k.i * 0.75;
        loop(ph, a); loop(ph + 0.02, q); form(k.i, b);
        k.p.copy(a).lerp(b, gather);
        const e = k.elf; e.root.position.copy(k.p);
        const want = gather > 0.5 ? Math.atan2(C.x - k.p.x, C.z - k.p.z) : Math.atan2(q.x - a.x, q.z - a.z);
        let d = want - k.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); k.yaw += d * (1 - Math.exp(-dt * 5));
        k.spinYaw += dt * spinAmt * 16;
        if (!spinning) k.spinYaw *= Math.exp(-dt * 3 * (1 - spinAmt));
        e.root.rotation.set(0, k.yaw + k.spinYaw, 0);
        const sw = Math.sin(t * 2.6 + k.i * 0.9);
        e.state.run = 0; e.state.wave = 0; e.update(t, dt);
        const [A, B] = e.arms;
        if (spinAmt > 0.05) { for (const arm of [A, B]) { arm.sh.rotation.set(0, 0, arm.sx * (1.1 + spinAmt * 1.6)); arm.el.rotation.set(0, 0, arm.sx * 0.3); } }
        else { for (const arm of [A, B]) { arm.sh.rotation.set(0.15 + sw * 0.55 * arm.sx, 0, arm.sx * (0.62 + 0.15 * sw * arm.sx)); arm.el.rotation.set(-0.45, 0, 0); } }
        // a skating stride: one leg bent under him and gliding, the other pushing out to the side and
        // back, then lifting through; he sinks and leans into each push, over the gliding leg
        const still = 1 - smooth(0.2, 0.6, gather);
        for (const L of e.legs) {
          const c = (0.5 + 0.5 * sw * L.sx) * still, glide = 1 - c;        // c: how far through its push this leg is
          L.hip.rotation.set(0.62 * c - 0.5 * glide * still, 0, L.sx * 0.42 * c);
          L.knee.rotation.set(0.12 + 0.72 * glide * still, 0, 0); 
          // the gliding blade lies flat on the ice; the pushing one leaves it toe last, on its edge
          L.foot.rotation.set(-(L.hip.rotation.x + L.knee.rotation.x) + 0.34 * c * c * still, 0, -L.sx * 0.24 * c);
        }
        if (e.hipsY0) { const low = 0.028 * still; e.hips.position.set(-sw * 0.03 * still, e.hipsY0 - low, 0); e.torso.position.y = e.torsoY0 - low; e.torso.position.x = -sw * 0.03 * still; }
        e.torso.rotation.x = 0.34 * (1 - spinAmt) * (0.35 + 0.65 * still); e.torso.rotation.y = -sw * 0.16 * still; e.torso.rotation.z = -d * 2 * (1 - gather) + sw * 0.1 * still;
        e.neck.rotation.set(-0.26 * still, sw * 0.12 * still, -sw * 0.07 * still);
        if (e.apply) e.apply();      // the sculpted elves copy this pose onto their bones
        { // stand him on whichever blade is lowest
          e.root.updateMatrixWorld(true); let lo = 9; for (const m of k.blades) lo = Math.min(lo, m.getWorldPosition(q).y);
          e.root.position.y += ICE_Y + 0.013 - lo; k.p.y = ICE_Y + 0.02; }
        k.scarf.rotation.set(0.15 + spinAmt * -0.6 + Math.sin(t * 7 + k.i) * 0.1, Math.sin(t * 3 + k.i) * 0.2 + spinAmt * 0.8, Math.sin(t * 5) * 0.08);
        // ice dust from the blades; in the spin, ribbons of light from both hands
        const every = spinning ? 0.03 : 0.1;
        if (t - k.lastEmit > every) {
          k.lastEmit = t; magic.now = t;
          if (spinning) for (const sx of [-1, 1]) { hand.set(sx * 0.42, 0.95 + spinAmt * 0.25, 0); e.root.localToWorld(hand); magic.drift(hand, { n: 3, box: V(0.06, 0.06, 0.06), cols: trailCols[k.i], life: 1.4, size: 0.04, rise: 0.12 }); }
          else magic.drift(k.p.clone().add(V(0, 0.03, 0)), { n: 2, box: V(0.25, 0.04, 0.25), cols: [new THREE.Color(1.6, 1.9, 2.4)], life: 1.6, size: 0.035, rise: 0.05 });
        }
      }
    },
  };
}

// the shows for both, in the form shows.js uses
export function wonderShows(ginger, rink, U) {
  const R = {};
  if (ginger) R.gingerland = { u: U.wonder, lead: 0.03, focus: ginger.focus, radius: 3.2, items: ginger.items, dur: ginger.dur,
    play(m, t) {
      ginger.show(t);
      // sprinkles shoot from the chimney while they dance
      m.fountain(ginger.chimneyWorld(), { n: 320, speed: 3.4, spread: 0.45, cols: [RED, GREEN, GOLD, PINK, WHITE], dur: 4.2, delay: 1.6, life: 1.8, size: 0.045, gravity: 3 });
      for (const x of [-1.7, 0, 1.7]) m.burst(ginger.yardWorld(x, 1.5, x ? 4.1 : 4.6), { n: 70, speed: 1.6, cols: [GOLD, WHITE, PINK], delay: 1.7, life: 1.2, size: 0.04, ring: true });
      // then a hush of magical snow settles over the yard
      m.drift(ginger.yardWorld(0, 5.2, 3), { n: 700, box: V(11, 1.6, 9), cols: [SNOW, WHITE, ICE], life: 6, size: 0.05, delay: 5.4, rise: -0.55 });
      m.flash(ginger.yardWorld(0, 2.2, 3.4), { color: 0xffb070, peak: 7, dur: 6, delay: 0.3 });
      m.burst(ginger.yardWorld(0, 3.4, 3.2), { n: 200, speed: 2.4, cols: [GOLD, WHITE, RED, GREEN], delay: 7.0, life: 2.0, size: 0.055, gravity: 0.3 });
    } };
  if (rink) R.rink = { u: U.rink, lead: 0.035, focus: rink.focus, radius: 5.5, items: rink.items, dur: rink.dur,
    play(m, t) {
      rink.spin(t);
      const c = rink.center;
      m.drift(c.clone().add(V(0, 0.2, 0)), { n: 300, box: V(11, 0.4, 7.5), cols: [ICE, WHITE, PINK], life: 5, size: 0.045, rise: 0.35, delay: 1.2 });
      m.burst(c.clone().add(V(0, 3.2, 0)), { n: 260, speed: 2.6, cols: [ICE, WHITE, GOLD], delay: 6.1, life: 2.0, size: 0.055, ring: true, gravity: 0.3 });
      m.flash(c.clone().add(V(0, 2.5, 0)), { color: 0x9fd8ff, peak: 9, dur: 6, delay: 1.2, distance: 16 });
    } };
  return R;
}
