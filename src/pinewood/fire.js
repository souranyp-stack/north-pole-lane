// The hearth fire: a cast-iron grate, charred logs whose cracks glow, a bed of pulsing coals on ash,
// layered flame sheets with a blackbody colour ramp, rising sparks, and the light the flames cast.
// Everything moves as a function of t and repeats exactly every LOOP seconds.
import * as THREE from 'three';
import { rng, merge, LOOP } from './util.js';
import { charSet, ashSet } from './textures.js';

const TAU = Math.PI * 2;

// periodic value noise and fbm shared by the flame and spark shaders
const noiseGLSL = /* glsl */`
  float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    float y0 = mod(i.y, per), y1 = mod(i.y + 1.0, per);
    return mix(mix(fh(vec2(i.x, y0)), fh(vec2(i.x + 1.0, y0)), f.x), mix(fh(vec2(i.x, y1)), fh(vec2(i.x + 1.0, y1)), f.x), f.y); }
  float ffbm(vec2 p, float per){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * fn(p, per); p *= 2.0; per *= 2.0; a *= 0.5; } return s; }
`;

// A log: an open cylinder with lumpy, slightly bent bark and recessed ragged ends.
function logGeometry(len, rad, seed) {
  const r = rng(seed);
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const radius = (a, y) => rad * (1 + 0.05 * Math.sin(a * 3 + ph[0] + y * 9) + 0.035 * Math.sin(a * 7 + ph[1] - y * 21) + 0.02 * Math.sin(a * 17 + ph[2]) + 0.03 * Math.sin(y * 31 + ph[3]));
  const bend = (y) => 0.025 * len * Math.sin(Math.PI * (y / len + 0.5)) * (r() > 2 ? 1 : 1);
  const g = new THREE.CylinderGeometry(rad, rad, len, 36, 24, true);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const rr = radius(a, y);
    p.setXYZ(i, Math.cos(a) * rr + bend(y), y, Math.sin(a) * rr);
    uv.setXY(i, uv.getX(i), uv.getY(i) * len / (TAU * rad) * 2);
  }
  g.computeVertexNormals();
  const caps = [];
  for (const s of [-1, 1]) {
    const c = new THREE.CircleGeometry(1, 36);
    const cp = c.attributes.position;
    const y = s * len / 2;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), z = cp.getY(i), a = Math.atan2(z, x), k = Math.hypot(x, z);
      const rr = radius(a, y) * k * 0.995;
      cp.setXYZ(i, Math.cos(a) * rr + bend(y), y - s * 0.004 * (1 - k * k), Math.sin(a) * rr);
    }
    if (s < 0) c.scale(1, 1, -1);
    c.computeVertexNormals();
    caps.push(c);
  }
  return { bark: g, ends: merge(caps) };
}

export function buildFire({ M, anim, worldPos }) {
  const r = rng(404);
  const fire = new THREE.Group();
  const w = TAU / LOOP;
  const flick = (t, s) => 0.62 + 0.16 * Math.sin(t * w * 37 + s) + 0.12 * Math.sin(t * w * 61 + s * 2.1) + 0.1 * Math.sin(t * w * 113 + s * 0.7);
  const heat = { value: 1 };
  const fireC = { value: worldPos.clone().add(new THREE.Vector3(0, 0.08, 0)) };

  // ---------------------------------------------------------------- cast-iron grate
  const iron = new THREE.MeshPhysicalMaterial({ color: 0x1b1a1a, metalness: 0.75, roughness: 0.62, clearcoat: 0.0 });
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const z = -0.24 + i * 0.08;
    const c = new THREE.CatmullRomCurve3([[-0.16, 0.17], [-0.135, 0.09], [-0.08, 0.066], [0.08, 0.066], [0.13, 0.085], [0.155, 0.15]].map(([x, y]) => new THREE.Vector3(x, y, z)));
    parts.push(new THREE.TubeGeometry(c, 28, 0.0075, 8, false));
  }
  for (const x of [-0.09, 0.09]) parts.push(new THREE.CylinderGeometry(0.009, 0.009, 0.58, 10).rotateX(Math.PI / 2).translate(x, 0.062, 0));
  for (const x of [-0.1, 0.1]) for (const z of [-0.26, 0.26]) parts.push(new THREE.CylinderGeometry(0.007, 0.011, 0.062, 10).translate(x, 0.031, z));
  // andiron posts at the front corners
  for (const z of [-0.31, 0.31]) {
    parts.push(new THREE.CylinderGeometry(0.011, 0.014, 0.2, 14).translate(0.17, 0.1, z));
    parts.push(new THREE.BoxGeometry(0.09, 0.012, 0.03).translate(0.17, 0.006, z));
    parts.push(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 10).rotateZ(Math.PI / 2).translate(0.07, 0.07, z));
  }
  const grate = new THREE.Mesh(merge(parts), iron); grate.castShadow = true; grate.receiveShadow = true; fire.add(grate);
  const finials = merge([-0.31, 0.31].flatMap((z) => [new THREE.SphereGeometry(0.022, 24, 16).translate(0.17, 0.222, z), new THREE.TorusGeometry(0.014, 0.004, 8, 24).rotateX(Math.PI / 2).translate(0.17, 0.2, z)]));
  fire.add(new THREE.Mesh(finials, M.brassPolished));

  // ---------------------------------------------------------------- ash bed with smouldering bits
  const ash = ashSet({});
  const ashG = new THREE.PlaneGeometry(0.34, 0.66, 40, 64); ashG.rotateX(-Math.PI / 2);
  {
    const p = ashG.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.003 + 0.022 * Math.exp(-(x * x) / 0.006 - (z * z) / 0.04) + 0.003 * Math.sin(x * 90) * Math.sin(z * 70)); }
    ashG.computeVertexNormals();
  }
  const ashMat = new THREE.MeshStandardMaterial({ ...ash, color: new THREE.Color(0.5, 0.48, 0.46), emissive: 0xffffff, emissiveIntensity: 1.6 });
  const ashM = new THREE.Mesh(ashG, ashMat); ashM.receiveShadow = true; ashM.position.x = 0.005; fire.add(ashM);

  // ---------------------------------------------------------------- coals: irregular chunks that pulse
  const NC = 190;
  const coalG = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = coalG.attributes.position, rr = rng(9);
    const off = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!off.has(key)) off.set(key, 0.75 + rr() * 0.4);
      const k = off.get(key);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k);
    }
    coalG.computeVertexNormals();
  }
  const aHeat = new Float32Array(NC), aK = new Float32Array(NC), aPh = new Float32Array(NC);
  const coals = new THREE.InstancedMesh(coalG, new THREE.MeshStandardMaterial({ color: 0x090808, roughness: 0.9 }), NC);
  const o = new THREE.Object3D();
  for (let i = 0; i < NC; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const x = Math.cos(a) * d * 0.14, z = Math.sin(a) * d * 0.29;
    const centre = Math.exp(-(x * x) / 0.006 - (z * z) / 0.035);
    const s = 0.007 + r() * 0.014 + centre * 0.006;
    o.position.set(x, 0.006 + centre * 0.03 + r() * 0.012, z);
    o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s * (0.8 + r() * 0.6), s, s * (0.8 + r() * 0.6)); o.updateMatrix();
    coals.setMatrixAt(i, o.matrix);
    aHeat[i] = (0.25 + 0.75 * centre) * (0.5 + r() * 0.6); aK[i] = 2 + Math.floor(r() * 9); aPh[i] = r() * TAU;
  }
  coalG.setAttribute('aHeat', new THREE.InstancedBufferAttribute(aHeat, 1));
  coalG.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1));
  coalG.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
  const coalU = { uT: { value: 0 }, uHeat: heat };
  coals.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, coalU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aHeat; attribute float aK; attribute float aPh; uniform float uT;
      varying float vGlow; varying vec3 vObj; varying float vTop;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vObj = position;
        vTop = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;
        vGlow = aHeat * (0.62 + 0.38 * sin(uT * ${(w).toFixed(6)} * aK + aPh));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uHeat; varying float vGlow; varying vec3 vObj; varying float vTop;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // glowing veins, hottest on the undersides; the tops grey over with ash
        float vein = 0.55 + 0.45 * sin(vObj.x * 7.0 + sin(vObj.z * 9.0) * 2.0) * sin(vObj.y * 8.0 + vObj.x * 3.0);
        float under = 1.0 - smoothstep(-0.3, 0.9, vTop) * 0.5;
        totalEmissiveRadiance += vec3(1.0, 0.2, 0.02) * vGlow * vein * vein * under * uHeat * 3.2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.048, 0.045), smoothstep(0.2, 0.9, vTop) * 0.5);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 0.4; reflectedLight.directSpecular *= 0.3;');
  };
  coals.castShadow = false; coals.receiveShadow = true;
  fire.add(coals);

  // ---------------------------------------------------------------- logs
  const ch = charSet({});
  const logU = { uFireC: fireC, uHeat: heat, uT: { value: 0 } };
  const heatShader = (sh, k) => {
    Object.assign(sh.uniforms, logU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uFireC; uniform float uHeat; uniform float uT; varying vec3 vWP; varying vec3 vWN;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // hot near the heart of the fire and on the faces turned down into the coals
          vec3 d = vWP - uFireC; d.y *= 1.6;
          float near = exp(-dot(d, d) / 0.018);
          float down = 0.3 + 0.7 * smoothstep(0.5, -0.8, vWN.y);
          float ripple = 0.7 + 0.3 * sin(uT * ${(w * 23).toFixed(6)} + vWP.z * 40.0 + vWP.x * 25.0) * sin(uT * ${(w * 41).toFixed(6)} - vWP.z * 23.0);
          totalEmissiveRadiance *= ${k.toFixed(2)} * uHeat * (0.025 + near * down * ripple);
        }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 0.4; reflectedLight.directSpecular *= 0.6;');
  };
  const barkMat = new THREE.MeshStandardMaterial({ map: ch.map, normalMap: ch.normalMap, roughnessMap: ch.roughnessMap, emissiveMap: ch.emissiveMap, emissive: 0xffffff, normalScale: new THREE.Vector2(1.2, 1.2) });
  barkMat.roughnessMap = null; barkMat.roughness = 0.82;
  barkMat.onBeforeCompile = (sh) => heatShader(sh, 9);
  barkMat.customProgramCacheKey = () => 'log-bark';
  const endMat = M.logEnd.clone(); endMat.color = new THREE.Color(0.32, 0.25, 0.2);
  endMat.onBeforeCompile = (sh) => heatShader(sh, 2.2);
  endMat.customProgramCacheKey = () => 'log-end';
  const logs = new THREE.Group(); fire.add(logs);
  const log = (len, rad, x, y, z, ry, rz, rx, seed) => {
    const { bark, ends } = logGeometry(len, rad, seed);
    const g = new THREE.Group();
    const b = new THREE.Mesh(bark, barkMat); b.castShadow = true; b.receiveShadow = true;
    const e = new THREE.Mesh(ends, endMat); e.castShadow = true;
    g.add(b, e);
    g.position.set(x, y, z);
    g.rotation.set(Math.PI / 2 + rx, ry, rz, 'YXZ');
    logs.add(g);
  };
  log(0.58, 0.056, -0.075, 0.123, 0.0, 0.04, 0, 0, 1);       // back log on the grate
  log(0.5, 0.046, 0.06, 0.112, 0.01, -0.1, 0, 0, 2);          // front log
  log(0.47, 0.041, -0.005, 0.205, -0.02, 0.5, 0.0, 0.07, 3);  // laid across them
  log(0.34, 0.029, 0.085, 0.165, -0.15, -0.75, 0.0, -0.32, 4);// a small one leaning in
  log(0.3, 0.024, -0.04, 0.175, 0.19, 0.95, 0.0, 0.25, 5);

  // ---------------------------------------------------------------- flames
  // Each sheet is a vertical quad; the shader carves turbulent tongues out of it, colours it by
  // temperature (deep red edges, orange body, yellow-white core, a hint of blue at the root) and
  // makes it breathe. Sheets cross at different angles so the fire has volume from any side.
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHeat: heat },
    vertexShader: /* glsl */`
      attribute float aSeed; varying vec2 vUv; varying float vSeed; varying float vFace;
      void main(){ vUv = uv; vSeed = aSeed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFace = abs(normalize(normalMatrix * normal).z);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uT; uniform float uHeat; varying vec2 vUv; varying float vSeed; varying float vFace;
      ${noiseGLSL}
      vec3 ramp(float k){
        vec3 c = mix(vec3(0.22, 0.02, 0.0), vec3(1.0, 0.2, 0.015), smoothstep(0.0, 0.35, k));
        c = mix(c, vec3(1.9, 0.75, 0.1), smoothstep(0.3, 0.7, k));
        return mix(c, vec3(2.8, 1.75, 0.6), smoothstep(0.75, 1.15, k));
      }
      void main(){
        float T = uT / ${LOOP.toFixed(1)};
        float x = (vUv.x - 0.5) * 2.0;
        // each sheet breathes: its height swells and sinks a few times per loop
        float hgt = 0.72 + 0.18 * sin(T * 6.2831853 * (7.0 + mod(vSeed * 13.0, 5.0)) + vSeed * 9.0) + 0.1 * sin(T * 6.2831853 * 19.0 + vSeed * 3.0);
        float y = vUv.y / hgt;
        vec2 q = vec2(x * 1.6 + vSeed * 17.0, y * 2.2 - T * 64.0);
        float n1 = ffbm(q, 64.0);
        float n2 = ffbm(vec2(x * 3.4 + n1 * 1.4 + vSeed * 5.0, y * 4.5 - T * 128.0), 128.0);
        float xo = x + (n1 - 0.5) * 0.9 * y;
        float width = 0.62 * pow(max(0.0, 1.0 - y), 0.75) * (1.0 + 0.25 * (1.0 - y));
        float d = width - abs(xo) + (n2 - 0.5) * 0.55 * (0.25 + y) - 0.12 * y;
        d *= smoothstep(1.0, 0.82, abs(x)) * smoothstep(0.0, 0.05, vUv.y);
        float a = smoothstep(0.0, 0.16, d);
        float k = clamp(d * 2.6 + (1.0 - y) * 0.45 - y * 0.25, 0.0, 1.3);
        vec3 col = ramp(k) * a;
        // blue root where the gas first meets air
        col += vec3(0.02, 0.06, 0.35) * smoothstep(0.12, 0.0, vUv.y) * smoothstep(0.0, 0.2, d) * 0.6;
        // detached wisps near the top
        col *= 0.75 + 0.25 * smoothstep(0.3, 0.7, n2);
        col *= mix(0.55, 1.0, vFace) * uHeat;
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const flameGeos = [];
  const addFlame = (x, y, z, wd, h, ry, seed) => {
    const g = new THREE.PlaneGeometry(wd, h).translate(0, h / 2, 0).rotateY(ry).translate(x, y, z);
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(seed), 1));
    flameGeos.push(g);
  };
  for (let i = 0; i < 11; i++) {
    const z = -0.22 + (i / 10) * 0.44 + (r() - 0.5) * 0.04;
    const centre = 1 - Math.abs(z) / 0.3;
    addFlame((r() - 0.5) * 0.08, 0.11 + r() * 0.06, z, 0.13 + r() * 0.09, (0.2 + centre * 0.2) * (0.85 + r() * 0.3), Math.PI / 2 + (r() - 0.5) * 1.4, r());
  }
  for (let i = 0; i < 6; i++) addFlame(0.04 + (r() - 0.5) * 0.08, 0.075 + r() * 0.04, -0.2 + i * 0.08, 0.09, 0.09 + r() * 0.05, Math.PI / 2 + (r() - 0.5) * 0.6, r());
  const fg = new THREE.BufferGeometry();
  {
    const pos = [], uv = [], nor = [], sd = [];
    for (const g of flameGeos) {
      const ng = g.index ? g.toNonIndexed() : g;
      pos.push(...ng.attributes.position.array); uv.push(...ng.attributes.uv.array); nor.push(...ng.attributes.normal.array); sd.push(...ng.attributes.aSeed.array);
    }
    fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    fg.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 1));
  }
  const flames = new THREE.Mesh(fg, flameMat); flames.renderOrder = 2; fire.add(flames);

  // ---------------------------------------------------------------- sparks
  const NS = 46;
  const sp = new THREE.BufferGeometry();
  const sSeed = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) { sSeed[i * 4] = r(); sSeed[i * 4 + 1] = 10 + Math.floor(r() * 14); sSeed[i * 4 + 2] = (r() - 0.5) * 0.4; sSeed[i * 4 + 3] = r(); }
  sp.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NS * 3), 3));
  sp.setAttribute('aS', new THREE.Float32BufferAttribute(sSeed, 4));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uPx: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uT; uniform float uPx; varying float vA;
      void main(){
        // aS.y sparks per loop (integer), so the cycle closes; each spark lives one cycle
        float life = fract(uT / ${LOOP.toFixed(1)} * aS.y + aS.x);
        float h = life * (0.55 + aS.w * 0.4);
        vec3 p = vec3(aS.z * 0.25 + 0.05 * sin(life * 9.0 + aS.x * 20.0) * life, 0.12 + h, aS.z * 0.6 + 0.06 * sin(life * 7.0 + aS.w * 30.0) * life);
        p.x += 0.12 * life * life; // drawn toward the room by the draught... then up the flue
        vA = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.35, 1.0, life)) * step(0.55, fract(aS.x * 7.3 + floor(uT / ${LOOP.toFixed(1)} * aS.y + aS.x) * 0.618));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = max(1.5, uPx * 0.0045 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float f = smoothstep(0.5, 0.0, length(c)); gl_FragColor = vec4(vec3(4.0, 1.6, 0.35) * f * vA, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sp, sparkMat); sparks.frustumCulled = false; fire.add(sparks);

  // ---------------------------------------------------------------- light from the flames
  // The key light sits in the flames themselves, so the logs are silhouetted and lit from within,
  // and the opening shapes the light thrown into the room. A soft unshadowed fill adds the bounce.
  // inside: lights the sooty firebox and rims the logs (they are nearly black, so they stay dark)
  const key = new THREE.PointLight(new THREE.Color(1.0, 0.46, 0.16), 0.16, 0, 2);
  key.position.set(0.0, 0.34, 0);
  fire.add(key);
  // at the mouth: the light the fire throws into the room, with the shadows of the grate and the stockings
  const glow = new THREE.PointLight(new THREE.Color(1.0, 0.45, 0.15), 1.1, 0, 2); glow.position.set(0.4, 0.32, 0);
  glow.castShadow = true; glow.shadow.mapSize.set(1024, 1024); glow.shadow.bias = -0.002; glow.shadow.normalBias = 0.01; glow.shadow.radius = 5;
  glow.shadow.camera.near = 0.03; glow.shadow.camera.far = 8;
  fire.add(glow);
  // further out: the warm wash on the floor, rug and walls, without over-lighting the logs
  const wash = new THREE.PointLight(new THREE.Color(1.0, 0.48, 0.18), 1.7, 0, 2); wash.position.set(0.95, 0.42, 0); fire.add(wash);
  const low = new THREE.PointLight(new THREE.Color(1.0, 0.3, 0.06), 0.5, 0.6, 2); low.position.set(0.05, 0.05, 0); fire.add(low);

  anim.push((t) => {
    const f = flick(t, 1.3), f2 = flick(t, 4.1);
    heat.value = 0.85 + 0.15 * f;
    flameMat.uniforms.uT.value = t; sparkMat.uniforms.uT.value = t;
    coalU.uT.value = t; logU.uT.value = t;
    key.intensity = 0.16 * (0.7 + 0.45 * f);
    key.position.set(0.015 * Math.sin(t * w * 29), 0.34 + 0.03 * f2, 0.03 * Math.sin(t * w * 17 + 1));
    glow.intensity = 1.1 * (0.72 + 0.4 * f);
    glow.position.set(0.4, 0.32 + 0.02 * f2, 0.025 * Math.sin(t * w * 13 + 2));
    wash.intensity = 1.7 * (0.78 + 0.3 * f);
    low.intensity = 0.5 * (0.8 + 0.3 * f2);
  });
  return { group: fire, sparkMat, flames, key };
}
