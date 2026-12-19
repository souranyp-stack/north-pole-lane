// The lane: a winding trodden path through snow, banks shovelled up either side, a frozen stream
// crossing it, and a plaza in front of the workshop. Ground detail (boot prints, sled runners,
// glitter) is computed in the shader from path coordinates, so it stays sharp at any distance.
import * as THREE from 'three';
import { Noise, smooth, clamp, lerp } from './util.js';

// The lane was laid out over 154 m of z; it's stretched 45% along its length (and its bends widened
// a little) so the festival's attractions have room between them. Stations sit at fractions of its
// length, so they spread with it; anything placed in absolute z goes through laneZ().
export const LANE_S = 1.45;
export const laneZ = (z) => 14 + (z - 14) * LANE_S;
const CTRL = [[0, 14], [0, 4], [-1.6, -10], [1.8, -24], [3.6, -38], [0.8, -52], [-2.8, -66], [-1.6, -80], [1.8, -94], [1.6, -108], [0.2, -120], [0, -130], [0, -140]]
  .map(([x, z], i, a) => [i > 1 && i < a.length - 2 ? x * 1.35 : x, laneZ(z)]);
export const curve = new THREE.CatmullRomCurve3(CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
export const LEN = curve.getLength();

// dense samples for nearest-point queries (path is monotonic in z)
const NS = 1400;
const SX = new Float32Array(NS + 1), SZ = new Float32Array(NS + 1), TX = new Float32Array(NS + 1), TZ = new Float32Array(NS + 1);
for (let i = 0; i <= NS; i++) {
  const u = i / NS, p = curve.getPointAt(u), t = curve.getTangentAt(u);
  SX[i] = p.x; SZ[i] = p.z; const l = Math.hypot(t.x, t.z); TX[i] = t.x / l; TZ[i] = t.z / l;
}
// returns [u, signed lateral distance (+ = right of travel), squared distance]
export function nearest(x, z) {
  let lo = 0, hi = NS;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SZ[m] > z) lo = m; else hi = m; }
  let best = 1e18, bi = lo;
  for (let i = Math.max(0, lo - 40); i <= Math.min(NS, lo + 40); i++) {
    const d = (SX[i] - x) ** 2 + (SZ[i] - z) ** 2; if (d < best) { best = d; bi = i; }
  }
  // refine between neighbours
  const dx = x - SX[bi], dz = z - SZ[bi];
  const along = dx * TX[bi] + dz * TZ[bi];
  const lat = -dx * TZ[bi] + dz * TX[bi];
  const u = clamp(bi / NS + along / LEN, 0, 1);
  return [u, -lat, best];
}

// stream: crosses the path near u = STREAM_U, running roughly along x
export const STREAM_U = 0.44;
const sp = curve.getPointAt(STREAM_U);
export const STREAM = { x: sp.x, z: sp.z };
function streamZ(x) { return STREAM.z + Math.sin(x * 0.07) * 4 + Math.sin(x * 0.19 + 1) * 1.2; }
export function streamDist(x, z) { return z - streamZ(x); }
// the skating pond: the stream widens into an oval just right of the bridge
export const RINK = { x: STREAM.x + 12, z: streamZ(STREAM.x + 12), rx: 6.6, rz: 4.6, bed: 0 };
// level pads under flat-built stations (the train's loop of track): ground inside r0 sits at the pad's
// level, easing back to the terrain by r1; the trodden lane itself is left alone
export const PADS = [];
// lane positions of the stations: the drifts beside the lane stay flat around them
export const QUIET = [];
export function rinkDist(x, z) { return Math.hypot((x - RINK.x) / RINK.rx, (z - RINK.z) / RINK.rz); }

const N = new Noise(77), N2 = new Noise(78);
const PLAZA = new THREE.Vector3(0, 0, laneZ(-128));
// the workshop's front door stands 18.5 m beyond the plaza centre
export const WORK_Z = PLAZA.z - 18.5;
export { PLAZA };

// natural rolling height before the path is cut in
function natural(x, z) {
  return N.fbm(x * 0.018 + 10, z * 0.018 + 10, 4) * 2.2 + N2.fbm(x * 0.06, z * 0.06, 3) * 0.35;
}
// height along the path centre (smooth version of natural)
function pathBase(u) {
  const p = curve.getPointAt(u);
  return natural(p.x, p.z) * 0.55;
}
const PB = new Float32Array(401);
for (let i = 0; i <= 400; i++) PB[i] = pathBase(i / 400);
export function pathY(u) { const f = clamp(u, 0, 1) * 400, i = Math.min(399, Math.floor(f)); return lerp(PB[i], PB[i + 1], f - i); }

export const PATH_W = 1.35; // half width of the trodden lane

export function heightAt(x, z, info) {
  const [u, d] = info || nearest(x, z);
  const ad = Math.abs(d);
  const base = pathY(u);
  let h = natural(x, z);
  // valley that the lane follows: terrain blends to the path level near it, rises away from it
  const k = smooth(PATH_W + 0.6, 26, ad);
  // beyond the trees the land rolls up into low hills, so the forest climbs in layered rows
  const hill = Math.max(0, N.fbm(x * 0.008 + 40, z * 0.008 - 20, 3) + 0.15) * 15;
  h = lerp(base, h + smooth(10, 70, ad) * (5 + hill * smooth(18, 60, ad)), k);
  // wind-blown drifts beside the lane (kept flat around the stations)
  if (ad > PATH_W + 1.4 && ad < PATH_W + 14) {
    let q = 1; const uu = info ? info[0] : u; for (const su of QUIET) q = Math.min(q, smooth(5, 11, Math.abs(uu - su) * LEN));
    h += smooth(PATH_W + 1.4, PATH_W + 3.6, ad) * smooth(PATH_W + 14, PATH_W + 7, ad) * Math.max(0, N2.n2(x * 0.11 + 3, z * 0.11) + 0.1) * 0.55 * q;
  }
  // shovelled banks: ridge just outside the lane, lumpy
  const bank = smooth(PATH_W - 0.15, PATH_W + 0.55, ad) * smooth(PATH_W + 2.8, PATH_W + 0.9, ad);
  h += bank * (0.32 + N2.n2(x * 0.7, z * 0.7) * 0.12);
  // trodden trough
  h -= smooth(PATH_W, PATH_W * 0.4, ad) * 0.05;
  // plaza flattening
  const pd = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  const pk = smooth(17, 11, pd);
  h = lerp(h, pathY(u), pk * 0.85);
  // frozen stream channel
  const sd = Math.abs(streamDist(x, z));
  const ch = smooth(4.2, 1.4, sd);
  h -= ch * 1.15;
  // the pond: a flat bed under the rink ice, banks easing up around it
  if (RINK.bed) { const rd = rinkDist(x, z); if (rd < 1.6) h = lerp(h, RINK.bed, smooth(1.45, 1.02, rd)); }
  for (const P of PADS) { const pd = Math.hypot(x - P.x, z - P.z); if (pd < P.r1) h = lerp(h, P.y, smooth(P.r1, P.r0, pd) * smooth(PATH_W - 0.25, PATH_W + 0.15, ad)); }
  // the workshop stands on a levelled pad: keep the snow below its floor
  const wx = smooth(-13.5, -12.5, x) * smooth(11.5, 10.5, x), wz = smooth(WORK_Z - 13.5, WORK_Z - 12.5, z) * smooth(WORK_Z + 2.9, WORK_Z + 2.1, z);
  h -= wx * wz * 0.9;
  return h;
}
RINK.bed = heightAt(RINK.x, RINK.z) - 0.02;
export const TRAIN_SPOT = { u: 0.255, side: -5.8 };
{ const f = frameAt(TRAIN_SPOT.u), c = f.p.clone().addScaledVector(f.right, TRAIN_SPOT.side); PADS.push({ x: c.x, z: c.z, y: heightAt(c.x, c.z) - 0.03, r0: 4.45, r1: 5.7 }); }
export function iceLevel() { return pathY(STREAM_U) - 0.95; }

// frame at path parameter u: position on the ground, tangent, right vector
export function frameAt(u) {
  u = clamp(u, 0, 1);
  const p = curve.getPointAt(u), t = curve.getTangentAt(u); t.y = 0; t.normalize();
  const right = new THREE.Vector3(-t.z, 0, t.x);
  p.y = pathY(u);
  return { p, t, right };
}
// world position beside the path: side metres to the right (negative = left), ahead metres along
export function besidePath(u, side, ahead = 0) {
  const f = frameAt(u + ahead / LEN);
  const q = f.p.clone().addScaledVector(f.right, side);
  q.y = heightAt(q.x, q.z);
  return q;
}

// ---------------------------------------------------------------- ground mesh
// the ground mesh covers at least this rectangle (the land beyond it is mountains.js)
export const GROUND_RECT = { x0: -90, x1: 90, z0: WORK_Z - 68, z1: 30 };
export function buildGround(M, { res = 1 } = {}) {
  const { x0: X0, x1: X1, z1: Z0, z0: Z1 } = GROUND_RECT;
  const nx = Math.round(300 * res), nz = Math.round(520 * LANE_S * res);
  const g = new THREE.PlaneGeometry(X1 - X0, Z0 - Z1, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const p = g.attributes.position;
  // warp vertices so the grid is denser near the lane (x offsets relative to path)
  const aPath = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i); const z = p.getZ(i);
    // concentrate resolution near the lane: remap x around the local path x
    const [u0] = nearest(0, z);
    const cx = curve.getPointAt(u0).x;
    const nxp = (x - (X0 + X1) / 2) / ((X1 - X0) / 2); // -1..1
    x = cx + Math.sign(nxp) * Math.pow(Math.abs(nxp), 1.8) * ((X1 - X0) / 2 + Math.abs(cx));
    const info = nearest(x, z);
    p.setXYZ(i, x, heightAt(x, z, info), z);
    aPath[i * 2] = info[0] * LEN; aPath[i * 2 + 1] = info[1];
  }
  g.setAttribute('aPath', new THREE.BufferAttribute(aPath, 2));
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.2, p.getZ(i) / 3.2);

  const mat = snowGroundMaterial(M);
  const ground = new THREE.Mesh(g, mat);
  ground.receiveShadow = true;
  ground.castShadow = false;
  return ground;
}

// Snow shader: crust textures + shader-side boot prints, sled runners, glitter and cold subsurface tint.
export const NPOOLS = 16;
export function snowGroundMaterial(M, { prints = true, pools = null } = {}) {
  const t = M.tex.crust, t2 = M.tex.snow;
  const mat = new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), color: 0xffffff, roughness: 1 });
  mat.userData.uniforms = { uGlitter: { value: 1 }, uDetail: { value: t2.normalMap }, uPools: { value: pools || Array.from({ length: NPOOLS }, () => new THREE.Vector4(0, -1e4, 0, 0)) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, mat.userData.uniforms);
    sh.defines = sh.defines || {}; if (prints) sh.defines.PRINTS = 1;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPath; varying vec2 vPath; varying vec3 vWPos;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvPath = aPath; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPath; varying vec3 vWPos; uniform float uGlitter; uniform sampler2D uDetail; uniform vec4 uPools[${NPOOLS}];
        float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        // one boot print in local print space (q: x across, y along), length ~0.29 m
        float boot(vec2 q){
          float sole = length(vec2(q.x / 0.055, (q.y - 0.04) / 0.11));
          float heel = length(vec2(q.x / 0.05, (q.y + 0.1) / 0.06));
          float d = min(sole, heel) + (vn(q * 40.0) - 0.5) * 0.35;
          float inside = smoothstep(1.15, 0.55, d);
          float rim = smoothstep(1.6, 1.1, d) * (1.0 - smoothstep(1.1, 0.8, d));
          return -inside + rim * 0.22;
        }
        // several walkers' tracks overlapping; returns depth field (negative = pressed)
        float prints(vec2 pc){
          float s = pc.x, d = pc.y, h = 0.0;
          for (int w = 0; w < 4; w++) {
            float fw = float(w);
            float stride = 0.66 + fw * 0.07;
            float off = (fw - 1.5) * 0.42 + sin(s * 0.13 + fw * 2.0) * 0.12;
            float sgn = fw < 2.0 ? 1.0 : -1.0;            // two walkers each direction
            float i0 = floor(s / stride);
            for (int k = 0; k < 2; k++) {
              float i = i0 + float(k);
              float side = mod(i, 2.0) < 1.0 ? -1.0 : 1.0;
              float jit = h21(vec2(i, fw)) - 0.5;
              vec2 c = vec2(off + side * 0.11 + jit * 0.03, i * stride + stride * 0.5 * float(w) / 4.0);
              vec2 q = vec2(d - c.x, (s - c.y) * sgn);
              float a = jit * 0.35 + side * 0.08;
              q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
              float age = (0.25 + 0.75 * h21(vec2(i, fw + 9.0))) * step(0.12, h21(vec2(i, fw + 3.0)));
              h += boot(q) * age;
            }
          }
          // sled runner grooves and the trampled crust between
          h -= 0.45 * smoothstep(0.04, 0.0, abs(abs(d - 0.15 + sin(s * 0.21) * 0.05) - 0.42)) * (0.6 + 0.4 * vn(pc * vec2(0.5, 4.0)));
          h += (vn(pc * vec2(3.0, 6.0)) - 0.5) * 0.7 + (vn(pc * vec2(11.0, 13.0)) - 0.5) * 0.35;
          return h;
        }
        vec3 perturbH(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
          vec3 vSigmaX = normalize(dFdx(surf_pos)); vec3 vSigmaY = normalize(dFdy(surf_pos));
          vSigmaX = dFdx(surf_pos); vSigmaY = dFdy(surf_pos);
          vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
          float fDet = dot(vSigmaX, R1) * faceDirection;
          vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
          return normalize(abs(fDet) * surf_norm - vGrad);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float onPath = ${prints ? `smoothstep(${(PATH_W + 0.1).toFixed(2)}, ${(PATH_W - 0.45).toFixed(2)}, abs(vPath.y))` : '0.0'};
        float camDist = length(vWPos - cameraPosition);
        #ifdef PRINTS
        if (onPath > 0.001 && camDist < 30.0) {
          float ph = prints(vPath) * 0.02 * onPath * smoothstep(30.0, 12.0, camDist);
          vec2 dH = vec2(dFdx(ph), dFdy(ph));
          normal = perturbH(-vViewPosition, normal, dH, faceDirection);
        }
        #endif
        // fine sugar-crystal detail layer, view-space via tangent-less trick
        vec3 dn = texture2D(uDetail, vWPos.xz * 1.7).xyz * 2.0 - 1.0;
        normal = normalize(normal + (viewMatrix * vec4(dn.x, 0.0, dn.y, 0.0)).xyz * 0.12 * smoothstep(14.0, 2.0, camDist));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float onPathR = ${prints ? `smoothstep(${(PATH_W + 0.1).toFixed(2)}, ${(PATH_W - 0.45).toFixed(2)}, abs(vPath.y))` : '0.0'};
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.72, onPathR);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float onPathC = ${prints ? `smoothstep(${(PATH_W + 0.1).toFixed(2)}, ${(PATH_W - 0.45).toFixed(2)}, abs(vPath.y))` : '0.0'};
        float dirt = vn(vWPos.xz * 1.3) * vn(vWPos.xz * 0.31 + 4.0);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.88, 0.93) - dirt * 0.06, onPathC);`)
      .replace('#include <opaque_fragment>', `
        // glitter: tiny ice facets flash when the reflected view lines up with a light; strongest under the lantern
        {
          vec2 wp = vWPos.xz * 26.0;
          vec2 cell = floor(wp);
          float hh = h21(cell + floor(vWPos.y * 3.0) * 7.0);
          vec2 jit = vec2(h21(cell + 3.1), h21(cell + 7.7)) * 0.7 + 0.15;
          float dpx = length(fwidth(wp));
          float rad = 0.07;
          float dot0 = smoothstep(rad + dpx * 0.5, rad - dpx * 0.5, length(fract(wp) - jit)) * min(1.0, rad * 2.0 / max(dpx, 1e-3));
          vec3 fN = normalize(vec3(h21(cell + 5.3) - 0.5, 0.55, h21(cell + 9.1) - 0.5));
          vec3 vd = normalize(cameraPosition - vWPos);
          float tw = pow(max(0.0, dot(reflect(-vd, fN), normalize(vec3(0.3, 0.6, -0.7)))), 30.0);
          float spark = step(0.86, hh) * dot0 * (0.25 + tw * 4.0);
          float lum = dot(reflectedLight.directDiffuse + reflectedLight.directSpecular, vec3(0.333));
          outgoingLight += vec3(1.0, 0.97, 0.92) * spark * uGlitter * (lum * 7.0 + 0.003) * smoothstep(22.0, 2.0, length(vWPos - cameraPosition));
          // warm pools under the little candle lanterns (cheap lights)
          for (int i = 0; i < ${NPOOLS}; i++) {
            vec4 P = uPools[i];
            if (P.w <= 0.001) continue;
            vec3 dv = vWPos - P.xyz; float d2 = dot(dv, dv);
            outgoingLight += diffuseColor.rgb * vec3(1.0, 0.55, 0.22) * P.w * 0.5 / (1.0 + d2 * 3.5);
          }
          // cold subsurface fill in shadowed snow
          outgoingLight += vec3(0.010, 0.018, 0.035) * diffuseColor.rgb;
        }
        #include <opaque_fragment>`);
  };
  return mat;
}
