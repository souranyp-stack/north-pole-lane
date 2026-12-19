// The view from the workshop's back window: the workshop sits on a hill above the town, so
// past a snowy garden and fence the ground falls away to snow-covered rooftops, lit windows,
// smoking chimneys, a lamplit lane and a church spire, with forested hills and a moonlit sky beyond.
// Real 3D, merged per material, so it parallaxes and takes the lighting like the rest of the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, merge, boxUV, LOOP } from './util.js';
import { snowyPineGeometry } from './tree.js';

const deg = Math.PI / 180;
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));

// ground height: garden at window level, a slope, then the town in the valley rising to far hills
export function streetGround(x, z) {
  const t = THREE.MathUtils.smoothstep(-z, 6.2, 22);
  const valley = -7 * t + THREE.MathUtils.smoothstep(-z, 30, 70) * 2.5;
  const hills = THREE.MathUtils.smoothstep(-z, 75, 135) * 18 + Math.sin(x * 0.05 + 1) * 3 * THREE.MathUtils.smoothstep(-z, 80, 135);
  const roll = 0.25 * Math.sin(x * 0.21 + z * 0.13) * Math.cos(z * 0.17) * t;
  return valley + hills + roll - 0.06;
}

function litWindowTextures() {
  const mk = (seed, curtain, a, b) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 192;
    const g = c.getContext('2d'); const r = rng(seed);
    const grd = g.createRadialGradient(64, 130, 8, 64, 110, 150); grd.addColorStop(0, a); grd.addColorStop(1, b);
    g.fillStyle = grd; g.fillRect(0, 0, 128, 192);
    g.fillStyle = 'rgba(60,30,15,0.4)'; g.fillRect(20 + r() * 50, 40 + r() * 30, 34, 24);   // a picture on the far wall
    if (curtain) {
      g.fillStyle = curtain;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(34, 0); g.quadraticCurveTo(18, 100, 30, 192); g.lineTo(0, 192); g.fill();
      g.beginPath(); g.moveTo(128, 0); g.lineTo(94, 0); g.quadraticCurveTo(110, 100, 98, 192); g.lineTo(128, 192); g.fill();
    }
    // glazing bars
    g.fillStyle = 'rgba(20,14,10,0.95)'; g.fillRect(61, 0, 6, 192); g.fillRect(0, 70, 128, 6);
    g.strokeStyle = 'rgba(20,14,10,0.95)'; g.lineWidth = 8; g.strokeRect(0, 0, 128, 192);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return [mk(1, 'rgba(120,22,24,0.85)', '#ffd497', '#b8682a'), mk(2, 'rgba(32,72,46,0.8)', '#ffe2b0', '#a86a32'), mk(3, null, '#ffc983', '#9c5220'), mk(4, 'rgba(225,215,195,0.7)', '#ffeccc', '#c98a4a')];
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uMoon: { value: new THREE.Vector3(-0.55, 0.42, -0.72).normalize() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uMoon; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        float y = vD.y;
        vec3 c = mix(vec3(0.03, 0.045, 0.085), vec3(0.006, 0.01, 0.028), smoothstep(-0.05, 0.6, y));
        c += vec3(0.05, 0.06, 0.09) * exp(-max(y, 0.0) * 9.0);                 // a glow over the town
        float m = dot(vD, uMoon);
        c += vec3(0.09, 0.1, 0.13) * pow(max(m, 0.0), 40.0) + vec3(0.25, 0.26, 0.3) * pow(max(m, 0.0), 900.0);
        c += vec3(2.2, 2.2, 2.0) * smoothstep(0.99955, 0.99965, m);           // the moon's disc
        vec3 cell = floor(vD * 420.0);
        float s = step(0.9965, h(cell)) * smoothstep(0.0, 0.25, y);
        c += vec3(0.7, 0.75, 0.9) * s * (0.3 + 0.7 * h(cell + 3.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

export function buildStreet(M, anim) {
  const group = new THREE.Group();
  const r = rng(4242);
  const buckets = new Map();
  const put = (mat, g) => { if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g); };

  // ---------------------------------------------------------------- sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMaterial()); sky.renderOrder = -10; sky.frustumCulled = false;
  group.add(sky);

  // ---------------------------------------------------------------- ground: garden, slope, valley, hills
  const gG = new THREE.PlaneGeometry(260, 190, 200, 190); gG.rotateX(-Math.PI / 2); gG.translate(0, 0, -97.6);
  {
    const p = gG.attributes.position, uv = gG.attributes.uv;
    for (let i = 0; i < p.count; i++) { p.setY(i, streetGround(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); }
    gG.computeVertexNormals();
  }
  const ground = new THREE.Mesh(gG); ground.receiveShadow = true; group.add(ground);

  // materials. Snow out here also catches the sky: a faint cool fill so moonlit roofs read white, not grey.
  const snowOut = M.snow.clone(); snowOut.emissive = new THREE.Color(0.03, 0.04, 0.065);
  ground.material = snowOut;
  // materials
  const plaster = [0xd9cbb0, 0xc99a5a, 0x8c3f32, 0x8fa08a, 0x6f7f96, 0xe6dfd2].map((c) => new THREE.MeshStandardMaterial({ ...M.tex.plaster, color: c }));
  const timber = new THREE.MeshStandardMaterial({ color: 0x24180f, roughness: 0.8 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xe2dccd, roughness: 0.6 });
  const slate = new THREE.MeshStandardMaterial({ color: 0x2a292d, roughness: 0.55 });
  const stone = new THREE.MeshStandardMaterial({ ...M.tex.brick, color: 0x8f8a86 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x04060b, roughness: 0.1 });
  const lit = litWindowTextures().map((t, i) => new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 2.6 + i * 0.4 }));
  const doorM = [0x6e1416, 0x1d4430, 0x1b2a4e].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }));

  // ---------------------------------------------------------------- houses
  const chimneys = [];
  const house = (x, z, ry, w, d, floors, seed, frontGable) => {
    const rr = rng(seed);
    const y0 = streetGround(x, z) - 0.2;
    const M4 = new THREE.Matrix4().compose(new THREE.Vector3(x, y0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    const P = (g) => g.applyMatrix4(M4);
    const fh = 2.8, plinth = 0.5, wallH = plinth + floors * fh;
    const pm = plaster[Math.floor(rr() * plaster.length)];
    put(stone, P(boxUV(new THREE.BoxGeometry(w + 0.1, plinth + 0.6, d + 0.1), 0.5).translate(0, (plinth - 0.6) / 2 + 0.3 - 0.3, 0)));
    put(pm, P(boxUV(new THREE.BoxGeometry(w, wallH - plinth, d), 0.4).translate(0, plinth + (wallH - plinth) / 2, 0)));
    // roof: two slate slabs with a thick, rounded blanket of snow, overhanging the eaves
    const span = frontGable ? w : d, along = frontGable ? d : w;
    const pitch = (46 + rr() * 12) * deg, rh = (span / 2) * Math.tan(pitch), slope = (span / 2) / Math.cos(pitch) + 0.45;
    for (const s of [-1, 1]) {
      const slab = new THREE.BoxGeometry(along + 0.5, 0.14, slope);
      const snow = RB(along + 0.5, 0.3 + rr() * 0.12, slope + 0.02, 0.14);
      const m = new THREE.Matrix4();
      const c = new THREE.Vector3(0, wallH + rh / 2 - 0.05, 0);
      let n;
      if (frontGable) { slab.rotateY(Math.PI / 2); snow.rotateY(Math.PI / 2); m.makeRotationZ(-s * pitch); m.setPosition(s * (span / 4 + 0.08), c.y, 0); n = new THREE.Vector3(s * Math.sin(pitch), Math.cos(pitch), 0); }
      else { m.makeRotationX(s * pitch); m.setPosition(0, c.y, s * (span / 4 + 0.08)); n = new THREE.Vector3(0, Math.cos(pitch), s * Math.sin(pitch)); }
      put(slate, P(slab.applyMatrix4(m)));
      const ms = m.clone(); ms.setPosition(new THREE.Vector3().setFromMatrixPosition(m).addScaledVector(n, 0.2));
      put(snowOut, P(snow.applyMatrix4(ms)));
    }
    const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rh); tri.closePath();
    const gab = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false });
    for (const e of [0, 1]) {
      const g = gab.clone();
      if (frontGable) g.translate(0, wallH, e ? -d / 2 : d / 2 - 0.2); else { g.rotateY(Math.PI / 2); g.translate(e ? w / 2 - 0.2 : -w / 2, wallH, 0); }
      put(pm, P(boxUV(g, 0.4)));
    }
    // dormers on the slope facing the hill (lit attic rooms), or a lit window in a front gable
    if (!frontGable) {
      const nd = w > 6 ? 2 : 1;
      for (let k = 0; k < nd; k++) {
        const dx = nd === 1 ? (rr() - 0.5) * 1.2 : (k - 0.5) * w * 0.45, zf = d * 0.3;
        const yb = wallH + rh * (1 - zf / (d / 2)) - 0.25, dh = 1.35, dw = 1.25;
        put(pm, P(boxUV(new THREE.BoxGeometry(dw, dh, 1.6), 0.4).translate(dx, yb + dh / 2, zf - 0.8)));
        const dt = new THREE.Shape(); dt.moveTo(-dw / 2 - 0.15, 0); dt.lineTo(dw / 2 + 0.15, 0); dt.lineTo(0, 0.75); dt.closePath();
        put(slate, P(new THREE.ExtrudeGeometry(dt, { depth: 1.8, bevelEnabled: false }).translate(dx, yb + dh, zf - 1.7)));
        put(snowOut, P(RB(0.42, 0.22, 1.8, 0.1).translate(dx, yb + dh + 0.72, zf - 0.8)));
        put(frame, P(merge([new THREE.BoxGeometry(0.78, 0.07, 0.08).translate(dx, yb + 1.06, zf + 0.03), new THREE.BoxGeometry(0.06, 0.82, 0.08).translate(dx - 0.36, yb + 0.65, zf + 0.03), new THREE.BoxGeometry(0.06, 0.82, 0.08).translate(dx + 0.36, yb + 0.65, zf + 0.03)])));
        put(snowOut, P(RB(0.86, 0.09, 0.18, 0.04).translate(dx, yb + 0.25, zf + 0.08)));
        put(rr() < 0.8 ? lit[Math.floor(rr() * lit.length)] : darkGlass, P(new THREE.PlaneGeometry(0.66, 0.8).translate(dx, yb + 0.65, zf + 0.012)));
      }
    } else {
      put(lit[Math.floor(rr() * lit.length)], P(new THREE.PlaneGeometry(0.62, 0.9).translate(0, wallH + rh * 0.3, d / 2 + 0.012)));
      put(frame, P(merge([new THREE.BoxGeometry(0.76, 0.07, 0.08).translate(0, wallH + rh * 0.3 + 0.48, d / 2 + 0.03), new THREE.BoxGeometry(0.76, 0.07, 0.08).translate(0, wallH + rh * 0.3 - 0.48, d / 2 + 0.03)])));
    }
    // windows on all four walls: frames, a snowy sill, warm glass or dark glass
    const wallWindows = (faceW, ry2, off) => {
      const R = new THREE.Matrix4().makeRotationY(ry2).setPosition(Math.sin(ry2) * off, 0, Math.cos(ry2) * off);
      const cols = Math.max(1, Math.floor((faceW - 0.5) / 1.55));
      for (let f = 0; f < floors; f++) for (let k = 0; k < cols; k++) {
        const wx = -faceW / 2 + (k + 0.5) * (faceW / cols), wy = plinth + f * fh + 1.4, ww = 0.78, wh = 1.15;
        const T = (g) => P(g.applyMatrix4(R));
        put(frame, T(merge([new THREE.BoxGeometry(ww + 0.12, 0.08, 0.1).translate(wx, wy + wh / 2 + 0.04, 0.04), new THREE.BoxGeometry(0.06, wh, 0.08).translate(wx - ww / 2 - 0.03, wy, 0.03), new THREE.BoxGeometry(0.06, wh, 0.08).translate(wx + ww / 2 + 0.03, wy, 0.03)])));
        put(snowOut, T(RB(ww + 0.22, 0.1, 0.2, 0.045).translate(wx, wy - wh / 2 + 0.02, 0.09)));
        const glass = new THREE.PlaneGeometry(ww, wh).translate(wx, wy, 0.012);
        put(rr() < 0.68 ? lit[Math.floor(rr() * lit.length)] : darkGlass, T(glass));
      }
    };
    wallWindows(w, 0, d / 2); wallWindows(w, Math.PI, d / 2); wallWindows(d, Math.PI / 2, w / 2); wallWindows(d, -Math.PI / 2, w / 2);
    if (rr() < 0.5) {
      const tb = [];
      for (let f = 1; f <= floors; f++) tb.push(new THREE.BoxGeometry(w + 0.04, 0.15, 0.06).translate(0, plinth + f * fh - 0.08, d / 2 + 0.03));
      for (const sx of [-1, 1]) tb.push(new THREE.BoxGeometry(0.15, wallH - plinth, 0.06).translate(sx * (w / 2 - 0.08), plinth + (wallH - plinth) / 2, d / 2 + 0.03));
      put(timber, P(merge(tb)));
    }
    put(doorM[Math.floor(rr() * doorM.length)], P(new THREE.BoxGeometry(0.95, 2.0, 0.08).translate((rr() - 0.5) * (w - 1.6), plinth + 0.5, d / 2 + 0.02)));
    if (rr() < 0.9) {
      const cx = (rr() - 0.5) * w * 0.5, cz = (rr() - 0.5) * d * 0.3, top = wallH + rh + 0.8;
      put(M.brick, P(boxUV(new THREE.BoxGeometry(0.6, top - wallH, 0.6), 1).translate(cx, wallH + (top - wallH) / 2, cz)));
      put(snowOut, P(RB(0.72, 0.16, 0.72, 0.07).translate(cx, top + 0.04, cz)));
      if (rr() < 0.7) chimneys.push(new THREE.Vector3(cx, top + 0.2, cz).applyMatrix4(M4));
    }
  };
  // three loose rows down the valley, then a church
  const rows = [[-27, 9, 7], [-34, 11, 7.5], [-42, 12, 8], [-51, 13, 8.5], [-60, 13, 9]];
  let seed = 1;
  rows.forEach(([z0, n, gap], ri) => {
    let x = -gap * (n - 1) / 2 + (r() - 0.5) * 3;
    for (let i = 0; i < n; i++, seed++) {
      const w = 4.8 + r() * 2.4, d = 5 + r() * 2;
      if (Math.abs(x - 7) > 6 || ri < 3) house(x, z0 + (r() - 0.5) * 3, (r() - 0.5) * 0.35, w, d, 1 + (r() < 0.6 ? 1 : 0) + (ri > 1 && r() < 0.3 ? 1 : 0), seed * 17, r() < 0.55);
      x += gap + (r() - 0.5) * 1.5;
    }
  });
  {
    // church: nave, tower and a slender spire
    const cx = 7, cz = -66, y0 = streetGround(cx, cz) - 0.2;
    put(stone, boxUV(new THREE.BoxGeometry(7, 7, 14), 0.6).translate(cx, y0 + 3.5, cz - 4));
    const nave = new THREE.Shape(); nave.moveTo(-3.8, 0); nave.lineTo(3.8, 0); nave.lineTo(0, 4.2); nave.closePath();
    put(slate, new THREE.ExtrudeGeometry(nave, { depth: 14.4, bevelEnabled: false }).translate(cx, y0 + 7, cz - 11.2));
    put(snowOut, RB(0.5, 0.3, 14.2, 0.1).translate(cx, y0 + 11.15, cz - 4));
    put(stone, boxUV(new THREE.BoxGeometry(4, 15, 4), 0.6).translate(cx, y0 + 7.5, cz + 3.6));
    put(slate, new THREE.ConeGeometry(2.9, 11, 4).rotateY(Math.PI / 4).translate(cx, y0 + 20.5, cz + 3.6));
    for (const s of [-1, 1]) put(lit[2], new THREE.PlaneGeometry(0.9, 2.6).translate(cx + s * 1.1, y0 + 4, cz + 3.6 + 2.01));
    put(lit[0], new THREE.CircleGeometry(0.8, 20).translate(cx, y0 + 11, cz + 3.6 + 2.01));
  }

  // ---------------------------------------------------------------- pines: a pair in the garden, more down the slope and on the hills
  const pine = snowyPineGeometry(5, 1, 1);
  const pineG = new THREE.MeshStandardMaterial({ color: 0x0f2418, roughness: 0.9 });
  const pines = [];
  const addPine = (x, z, h) => { const s = h / 1; const o = new THREE.Object3D(); o.position.set(x, streetGround(x, z) - 0.1, z); o.scale.set(s * 0.36, s, s * 0.36); o.rotation.y = r() * 6; o.updateMatrix(); pines.push(o.matrix.clone()); };
  addPine(-3.6, -4.4, 3.6); addPine(3.4, -6.2, 3.0); addPine(5.2, -4.2, 2.1);
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 70, z = -12 - r() * 55; addPine(x, z, 3 + r() * 4); }
  for (let i = 0; i < 260; i++) { const x = (r() - 0.5) * 220, z = -78 - r() * 70; addPine(x, z, 6 + r() * 8); }
  for (const [geo, mat] of [[pine.green, pineG], [pine.snow, snowOut]]) {
    const im = new THREE.InstancedMesh(geo, mat, pines.length); pines.forEach((m, i) => im.setMatrixAt(i, m)); group.add(im);
  }

  // ---------------------------------------------------------------- garden fence with snow on the rails
  {
    const fz = -5.6, parts = [], snow = [], rf = rng(8);
    for (let x = -7; x <= 7; x += 0.17) {
      const y = streetGround(x, fz) - 0.12, lean = (rf() - 0.5) * 0.06, hh = 0.68 + (rf() - 0.5) * 0.04;
      parts.push(new THREE.BoxGeometry(0.065, hh, 0.025).translate(0, hh / 2, 0).rotateZ(lean).translate(x, y, fz));
      parts.push(new THREE.ConeGeometry(0.046, 0.07, 4).rotateY(Math.PI / 4).translate(0, hh + 0.035, 0).rotateZ(lean).translate(x, y, fz));
      snow.push(RB(0.085, 0.045, 0.055, 0.02).translate(0, hh + 0.075, 0).rotateZ(lean).translate(x, y, fz));
    }
    // drifted snow along the foot of the fence
    snow.push(RB(14.2, 0.36, 0.7, 0.17).translate(0, streetGround(0, fz) - 0.05, fz + 0.05));
    for (const h of [0.2, 0.52]) { parts.push(new THREE.BoxGeometry(14, 0.07, 0.025).translate(0, streetGround(0, fz) + h, fz - 0.03)); snow.push(RB(14, 0.05, 0.05, 0.02).translate(0, streetGround(0, fz) + h + 0.06, fz - 0.03)); }
    put(new THREE.MeshStandardMaterial({ ...M.tex.paint, color: 0x7d776c, roughness: 0.8 }), merge(parts));
    put(snowOut, merge(snow));
  }

  // ---------------------------------------------------------------- the lamplit lane in the valley
  const lampGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.1, 1.3) });
  const lamps = [];
  for (let i = 0; i < 9; i++) {
    const x = -16 + i * 4 + (r() - 0.5), z = -30.5 + (r() - 0.5) * 0.6, y = streetGround(x, z);
    put(M.iron, new THREE.CylinderGeometry(0.06, 0.09, 3.4, 8).translate(x, y + 1.7, z));
    put(M.iron, new THREE.ConeGeometry(0.3, 0.25, 4).rotateY(Math.PI / 4).translate(x, y + 3.95, z));
    put(lampGlass, new THREE.BoxGeometry(0.28, 0.42, 0.28).translate(x, y + 3.62, z));
    put(snowOut, new THREE.ConeGeometry(0.28, 0.12, 4).rotateY(Math.PI / 4).translate(x, y + 4.12, z));
    lamps.push(new THREE.Vector3(x, y + 3.6, z));
  }
  // three real lights along the lane, plus soft pools painted on the snow under every lamp
  for (const i of [1, 4, 7]) { const L = new THREE.PointLight(new THREE.Color(1, 0.66, 0.32), 22, 14, 2); L.position.copy(lamps[i]); group.add(L); }
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,200,130,1)'); gr.addColorStop(0.4, 'rgba(255,170,90,0.35)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: new THREE.Color(0.55, 0.38, 0.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const p of lamps) { const g = new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2).translate(p.x, streetGround(p.x, p.z) + 0.05, p.z); put(poolMat, g); }

  // ---------------------------------------------------------------- chimney smoke: soft puffs that rise and drift, periodic in the loop
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const NP = 10, puffs = [];
  const smokeGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(chimneys.length * NP * 3), ss = new Float32Array(chimneys.length * NP);
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(ss, 1));
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: smokeTex }, uPx: { value: 1300 * (window.innerHeight * window.devicePixelRatio) / 1080 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float aSize; uniform float uPx; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = uPx * aSize / -mv.z; vA = clamp(aSize, 0.0, 1.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying float vA; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vec3(0.12, 0.13, 0.16), a * 0.55 * (1.0 - vA * 0.6)); }`,
  });
  const smoke = new THREE.Points(smokeGeo, smokeMat); smoke.frustumCulled = false; group.add(smoke);
  chimneys.forEach((c, ci) => { for (let k = 0; k < NP; k++) puffs.push({ c, ph: (k + r() * 0.3) / NP, ci }); });
  anim.push((t) => {
    puffs.forEach((p, i) => {
      const u = (t / LOOP * 6 + p.ph) % 1;
      sp[i * 3] = p.c.x + u * 2.2 + Math.sin(u * 5 + p.ci) * 0.25; sp[i * 3 + 1] = p.c.y + u * 3.2; sp[i * 3 + 2] = p.c.z + Math.sin(u * 4 + p.ci * 2) * 0.2;
      ss[i] = 0.4 + u * 1.6;
    });
    smokeGeo.attributes.position.needsUpdate = true; smokeGeo.attributes.aSize.needsUpdate = true;
  });

  for (const [mat, list] of buckets) { const m = new THREE.Mesh(merge(list), mat); m.receiveShadow = true; group.add(m); }
  return { group, smokeMat };
}
