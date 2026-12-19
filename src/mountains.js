// The land beyond the forest, out to 2.4 km: forested foothills, a valley, then ranges of eroded
// snow peaks with a horn straight ahead over the workshop.
//
// Everything is made on the GPU at load, as maps over a polar grid centred on the lane (azimuth x
// log-ish radius, 4096 x 1024): the height (ridged noise with a domain warp, then gullies cut
// downhill, octave after octave, so the faces read as eroded rock), the normals and curvature,
// and the light: soft moon shadows marched over the height map and sky visibility from the
// horizon in twelve directions. The terrain is a set of sector meshes that read their height from
// the map in the vertex shader (so only the sectors in view are drawn). Per pixel it adds rock
// strata, ledges, cracks and weathering streaks, wind ripples in the snow, snow held on ledges and
// in couloirs and blown off the ridges, then its own haze: thicker low down and toward the moon,
// with mist lying in the valleys. Forest is real: tens of thousands of snowy firs placed from the
// maps (below the treeline, off the steep ground, in clumps) and drawn as camera-facing cards.
//
// Close to the lane the ring takes the lane's own ground height and fog, so it carries on from the
// ground without a seam, then lifts out of the lane's mist into its own air.
import * as THREE from 'three';
import { Noise, rng } from './util.js';

const COMMON = /* glsl */`
uniform vec2 uC; uniform float uR0, uR1, uP; uniform vec2 uTS;
const float TAU = 6.28318530718;
float radiusAt(float v) { return uR0 + (uR1 - uR0) * pow(v, uP); }
vec2 polarToWorld(float u, float v) { float r = radiusAt(v); float az = (u - 0.5) * TAU; return uC + vec2(sin(az), -cos(az)) * r; }
// map coordinates of a world point (.z: 1 on the ring, 0 off it)
vec3 worldToTex(vec2 p) {
  vec2 d = p - uC; float r = length(d);
  float u = atan(d.x, -d.y) / TAU + 0.5;
  float v = pow(clamp((r - uR0) / (uR1 - uR0), 0.0, 1.0), 1.0 / uP);
  return vec3(u + 0.5 / uTS.x, (v * (uTS.y - 1.0) + 0.5) / uTS.y, step(uR0, r) * step(r, uR1));
}
`;

const NOISE = /* glsl */`
uvec2 pcg2(uvec2 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v;
}
vec2 hash2(vec2 p) { uvec2 h = pcg2(uvec2(ivec2(p) + 1048576)); return vec2(h) * (2.0 / 4294967295.0) - 1.0; }
// gradient noise with its derivatives (value in about [-0.7, 0.7])
vec3 noised(vec2 x) {
  vec2 i = floor(x), f = fract(x);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = hash2(i), gb = hash2(i + vec2(1.0, 0.0)), gc = hash2(i + vec2(0.0, 1.0)), gd = hash2(i + vec2(1.0, 1.0));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd),
    ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va));
}
const mat2 ROT = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p, int oct) { float s = 0.0, a = 0.5; for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * noised(p).x; p = ROT * p + 7.13; a *= 0.5; } return s * 1.4; }
`;

// the same noise baked into a tiling texture (8 texels a cell, 128 cells), for the per-pixel
// shading: one filtered fetch an octave instead of four hashes
const NOISE_BAKE_FS = /* glsl */`
${NOISE}
vec3 noisedP(vec2 x) {
  const float PER = 128.0;
  vec2 i = floor(x), f = fract(x);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = hash2(mod(i, PER)), gb = hash2(mod(i + vec2(1.0, 0.0), PER)), gc = hash2(mod(i + vec2(0.0, 1.0), PER)), gd = hash2(mod(i + vec2(1.0, 1.0), PER));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd),
    ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va));
}
void main() { gl_FragColor = vec4(noisedP((gl_FragCoord.xy - 0.5) / 8.0), 1.0); }`;
const NOISE_T = /* glsl */`
uniform sampler2D tNoise;
vec3 noisedT(vec2 p) { return texture(tNoise, p * (1.0 / 128.0) + 0.5 / 1024.0).xyz; }
float fbm(vec2 p, int oct) { float s = 0.0, a = 0.5; for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * noisedT(p).x; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.13; a *= 0.5; } return s * 1.4; }
`;

const FS_QUAD = /* glsl */`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// ---------------------------------------------------------------- height
const HEIGHT_FS = /* glsl */`
${COMMON}
${NOISE}
uniform sampler2D tNear; uniform vec4 uNearB; uniform vec4 uRect; uniform vec2 uHorn;
float gauss(float x, float c, float w) { float t = (x - c) / w; return exp(-t * t); }
float rectDist(vec2 p) { vec2 c = (uRect.xy + uRect.zw) * 0.5, h = (uRect.zw - uRect.xy) * 0.5; vec2 q = abs(p - c) - h; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
// ridged multifractal: sharp crests; .y = how much of it is the big crests
vec2 ridged(vec2 p, int oct) {
  float s = 0.0, a = 0.5, w = 1.0, crest = 0.0;
  for (int i = 0; i < 10; i++) {
    if (i >= oct) break;
    // the big ridges are knife-edged; the small ones are rounded, so they read as broken ground
    // rather than a crest of fins
    float nv = noised(p).x * 1.45, k = i < 2 ? 0.0 : (i < 3 ? 0.16 : 0.27);
    float n = 1.0 - sqrt(nv * nv + k * k) + k;
    if (i < 3) n *= n;
    n *= w;
    w = clamp(n * 2.0, 0.0, 1.0);
    s += n * a; if (i < 3) crest += n * a;
    p = ROT * p + 3.7; a *= i < 2 ? 0.5 : (i < 4 ? 0.42 : 0.33);   // smoother in the small scales: faces, not spikes
  }
  return vec2(s, crest);
}
// the big forms: .x height in metres, .y crest strength
vec2 shape(vec2 p) {
  vec2 d = p - uC; float r = length(d); float az = atan(d.x, -d.y);
  vec2 q = p * 0.00115;
  vec2 wq = q + 0.3 * vec2(fbm(q * 0.9 + vec2(3.1, 1.7), 4), fbm(q * 0.9 + vec2(-5.2, 8.3), 4));
  vec2 rid = ridged(wq, 7);
  float mass = smoothstep(-0.55, 0.35, fbm(p * 0.0006 + vec2(11.0, -4.0), 3));
  float hero = 0.62 + 0.38 * exp(-az * az * 1.5);
  // a low front range, the main range, then the far peaks; valleys between them
  float env = max(max(0.3 * gauss(r, 790.0, 150.0), 0.82 * gauss(r, 1380.0, 290.0)), smoothstep(1680.0, 2150.0, r));
  float range = pow(rid.x, 1.45) * 640.0 * env * mix(0.3, 1.0, mass) * hero;
  // the horn over the workshop: a four-sided peak, its faces broken by the ridges
  vec2 hp = p - uHorn;
  float pyr = max(abs(dot(hp, vec2(0.8, 0.6))), abs(dot(hp, vec2(-0.6, 0.8)))) * 0.82 + length(hp) * 0.18;
  float horn = 430.0 * pow(max(0.0, 1.0 - pyr / 620.0), 1.5) * (0.8 + 0.4 * rid.x);
  float hm = smax(range, horn, 70.0);
  // the outer rim rises so the edge of the world is a skyline, never a cut
  hm += smoothstep(2180.0, uR1, r) * 170.0 * (0.6 + rid.x);
  // foothills: rolling ground, low toward the valley in front of the range
  float hills = fbm(p * 0.0034 + vec2(7.0, 3.0), 5) * 0.5 + 0.5;
  hills = hills * hills * 95.0 * (1.0 - 0.78 * smoothstep(520.0, 760.0, r)) * smoothstep(90.0, 280.0, r) + 4.0;
  return vec2(hm + hills, rid.y);
}
// gullies running downhill: waves across the slope around jittered points
vec3 erosion(vec2 p, vec2 dir) {
  vec2 ip = floor(p), fp = fract(p);
  vec3 va = vec3(0.0); float wt = 0.0;
  for (int i = -2; i <= 1; i++) for (int j = -2; j <= 1; j++) {
    vec2 o = vec2(i, j);
    vec2 pp = fp + o - hash2(ip - o) * 0.5;
    float w = exp(-dot(pp, pp) * 2.0);
    float m = dot(pp, dir) * TAU;
    va += vec3(cos(m), -sin(m) * dir) * w; wt += w;
  }
  return va / wt;
}
void main() {
  vec2 ij = floor(gl_FragCoord.xy);
  vec2 p = polarToWorld(ij.x / uTS.x, ij.y / (uTS.y - 1.0));
  vec2 s0 = shape(p);
  float e = 3.0;
  vec2 g = vec2(shape(p + vec2(e, 0.0)).x - s0.x, shape(p + vec2(0.0, e)).x - s0.x) / e;
  float slope = length(g);
  float relief = 4.0 + 0.06 * max(s0.x, 0.0);
  // (only the larger gullies go into the geometry: finer ones would stand up as spikes between the
  // vertices; the shading adds them per pixel)
  const float F = 1.0 / 75.0;
  vec3 acc = vec3(0.0); float amp = 1.0, f = 1.0;
  for (int i = 0; i < 3; i++) {
    vec2 gg = g + acc.yz * relief * F * 0.7;
    vec2 dir = normalize(vec2(gg.y, -gg.x) + 1e-6);
    acc += erosion(p * F * f, dir) * amp * vec3(1.0, f, f);
    amp *= 0.5; f *= 2.1;
  }
  // gullies cut the flanks; right on the big crests they would leave rows of cones, so ease off there
  float str = smoothstep(0.04, 0.45, slope) * (1.0 - 0.45 * smoothstep(0.5, 0.8, s0.y));
  float h = s0.x + (acc.x - 0.3) * relief * str;
  // near the lane: the lane's own ground, then the land beyond
  float eR = rectDist(p);
  float hn = texture(tNear, (p - uNearB.xy) / (uNearB.zw - uNearB.xy)).r;
  h = mix(hn - 0.25, h, smoothstep(25.0, 165.0, eR));
  if (eR < 0.0) h = hn - 3.0;
  gl_FragColor = vec4(h, acc.x * str, s0.y, slope);
}`;

// ---------------------------------------------------------------- normals and curvature
const GRID = /* glsl */`
uniform sampler2D tH;
vec3 P(int i, int j) {
  int w = int(uTS.x); i = (i + w) % w; j = clamp(j, 0, int(uTS.y) - 1);
  vec2 q = polarToWorld(float(i) / uTS.x, float(j) / (uTS.y - 1.0));
  return vec3(q.x, texelFetch(tH, ivec2(i, j), 0).r, q.y);
}
// how far a point stands above (+) or sinks below (-) the ground around it, per metre of spacing
float bulge(int i, int j, int s) {
  vec3 c = P(i, j), a = P(i + s, j), b = P(i - s, j), d = P(i, j + s), e = P(i, j - s);
  float m = (a.y + b.y + d.y + e.y) * 0.25;
  float span = (length(a.xz - c.xz) + length(b.xz - c.xz) + length(d.xz - c.xz) + length(e.xz - c.xz)) * 0.25;
  return (c.y - m) / max(span, 0.5);
}
`;
const NORMAL_FS = /* glsl */`
${COMMON}
${GRID}
void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec3 a = P(ij.x + 1, ij.y) - P(ij.x - 1, ij.y), b = P(ij.x, ij.y + 1) - P(ij.x, ij.y - 1);
  vec3 n = normalize(cross(b, a)); if (n.y < 0.0) n = -n;
  gl_FragColor = vec4(n.x, n.z, bulge(ij.x, ij.y, 2), bulge(ij.x, ij.y, 10));
}`;

// ---------------------------------------------------------------- moon shadow and sky visibility
const LIGHT_FS = /* glsl */`
${COMMON}
${GRID}
uniform vec3 uKey;
float Hs(vec2 p) { vec3 t = worldToTex(p); return t.z > 0.5 ? texture(tH, t.xy).r : -20.0; }
void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec3 c = P(ij.x, ij.y); c.y += 1.5;
  vec2 L2 = normalize(uKey.xz); float tanE = uKey.y / length(uKey.xz);
  float vis = 1.0, t = 3.0;
  for (int k = 0; k < 70; k++) {
    float rayH = c.y + t * tanE;
    if (rayH > 1250.0 || t > 3200.0) break;
    vis = min(vis, 26.0 * (rayH - Hs(c.xz + L2 * t)) / t);
    if (vis <= 0.0) break;
    t = t * 1.09 + 2.0;
  }
  float occ = 0.0;
  for (int dI = 0; dI < 12; dI++) {
    float an = (float(dI) + 0.5) / 12.0 * TAU; vec2 dd = vec2(cos(an), sin(an));
    float mx = 0.0, tt = 3.0;
    for (int k = 0; k < 11; k++) { mx = max(mx, (Hs(c.xz + dd * tt) - c.y) / tt); tt *= 1.72; }
    occ += mx / sqrt(1.0 + mx * mx);
  }
  gl_FragColor = vec4(clamp(vis, 0.0, 1.0), clamp(1.0 - occ / 12.0, 0.0, 1.0), 0.0, 1.0);
}`;

// a small copy of the maps for placing the forest on the CPU: height, normal y, gully, slope
const PROBE_FS = /* glsl */`
uniform sampler2D tH, tN; uniform vec2 uPS;
void main() {
  vec2 t = gl_FragCoord.xy / uPS;
  vec4 h = texture(tH, t), n = texture(tN, t);
  gl_FragColor = vec4(h.x, sqrt(max(0.0, 1.0 - n.x * n.x - n.y * n.y)), h.y, n.w);
}`;

// ---------------------------------------------------------------- shared look: light and air
const AIR = /* glsl */`
uniform vec3 uKey, uKeyC, uSky, uHaze, uMoon; uniform float uHazeD; uniform vec4 uRect;
uniform vec3 fogColor; uniform float fogDensity;
float rectDist(vec2 p) { vec2 c = (uRect.xy + uRect.zw) * 0.5, h = (uRect.zw - uRect.xy) * 0.5; vec2 q = abs(p - c) - h; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
vec3 hazeColor(vec3 rd) { return uHaze * (1.0 + 0.75 * pow(max(dot(rd, uMoon), 0.0), 6.0)); }
// aerial perspective through air that thins with height, then the lane's own ground mist,
// which reaches a little way past the forest and no further
vec3 air(vec3 col, vec3 W, out vec3 hc, out float dist) {
  vec3 rd = W - cameraPosition; dist = length(rd); rd /= dist;
  const float b = 1.0 / 300.0;
  float ry = rd.y * b * dist;
  float integ = uHazeD * exp(-b * max(cameraPosition.y, 0.0)) * dist * (abs(ry) > 1e-3 ? (1.0 - exp(-ry)) / ry : 1.0 - 0.5 * ry);
  hc = hazeColor(rd);
  col = mix(col, hc, 1.0 - exp(-integ));
  float fd = fogDensity * dist;
  col = mix(col, fogColor, (1.0 - exp(-fd * fd)) * (1.0 - smoothstep(20.0, 170.0, rectDist(W.xz))));
  return col;
}
`;

const TERRAIN_VS = /* glsl */`
${COMMON}
uniform sampler2D tH;
varying vec3 vW; varying vec2 vT;
void main() {
  ivec2 t = ivec2(int(position.x) % int(uTS.x), int(position.y));
  float u = position.x / uTS.x, v = position.y / (uTS.y - 1.0);
  vec2 p = polarToWorld(u, v);
  vW = vec3(p.x, texelFetch(tH, t, 0).r - position.z * 25.0, p.y);   // z = 1: a skirt hanging under a chunk's edge
  vT = vec2(u + 0.5 / uTS.x, (position.y + 0.5) / uTS.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

const TERRAIN_FS = /* glsl */`
${COMMON}
${NOISE_T}
${AIR}
uniform sampler2D tH, tN, tL;
varying vec3 vW; varying vec2 vT;
// band-limited fbm in metres, with its gradient per metre: octaves finer than a few pixels fade
// out instead of shimmering
vec3 fbmD(vec2 p, float lam, float px, int oct) {
  vec3 s = vec3(0.0); float a = 0.5;
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    float k = clamp(lam / (px * 4.0) - 0.6, 0.0, 1.0); if (k <= 0.0) break;
    vec3 n = noisedT(p / lam + float(i) * 5.31);
    s += a * k * vec3(n.x, n.yz / lam);
    a *= 0.5; lam *= 0.5;
  }
  return s * 1.4;
}
float fbmL(vec2 p, float lam, float px, int oct) { return fbmD(p, lam, px, oct).x; }
vec3 ridgeD(vec2 p, float lam, float px, int oct) {
  vec3 s = vec3(0.0); float a = 0.5;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    float k = clamp(lam / (px * 4.0) - 0.6, 0.0, 1.0); if (k <= 0.0) break;
    vec3 n = noisedT(p / lam + float(i) * 3.17) * 1.45;
    float r = 1.0 - abs(n.x);
    s += a * k * vec3(r * r, -2.0 * r * sign(n.x) * n.yz / lam);
    a *= 0.42; lam *= 0.5;
  }
  return s;
}
// couloirs: narrow runnels down the fall line (q is across the slope, along it squeezed), forking
// where the octaves cross
vec2 couloirs(vec2 q, float px) {
  vec2 s = vec2(0.0); float a = 0.62, lam = 15.0;
  for (int i = 0; i < 3; i++) {
    float k = clamp(lam / (px * 4.0) - 0.6, 0.0, 1.0); if (k <= 0.0) break;
    vec3 n = noisedT(q / lam + float(i) * 7.31) * 1.45;
    float r = 1.0 - abs(n.x);
    s += a * k * vec2(r * r * r, -3.0 * r * r * sign(n.x) * n.y / lam);
    a *= 0.62; lam *= 0.5;
  }
  return s;
}
// snow patterns on an upright plane (u across, y up): streaks down the fall line, couloirs, and
// which stretches of each ledge hold snow
// (.w: the couloirs' slope across the face, for the flutes the snow takes in them)
vec4 faceSnow(vec2 f, float band, float px) {
  float fall = fbmL(vec2(f.x, f.y * 0.2), 10.0, px, 4);
  vec2 cou = couloirs(vec2(f.x + 9.0 * noisedT(f / 95.0 + 2.0).x, f.y * 0.24), px);
  float run = smoothstep(-0.08, 0.3, noisedT(vec2(f.x / 16.0, floor(band) * 1.73 + 0.4)).x);
  return vec4(fall, cou.x, run, cou.y);
}
float ledgeF(float x, float aa) { x = fract(x); return smoothstep(0.0, 0.16 + aa, x) * (1.0 - smoothstep(0.92 - aa, 1.0, x)); }
void main() {
  vec4 nn = texture(tN, vT), hh = texture(tH, vT), lt = texture(tL, vT);
  vec3 N = normalize(vec3(nn.x, sqrt(max(0.0, 1.0 - nn.x * nn.x - nn.y * nn.y)), nn.y));
  vec3 dpx = dFdx(vW), dpy = dFdy(vW);
  float px = max(length(dpx), length(dpy)) + 1e-3;           // metres per pixel
  float bump = nn.z, convex = nn.w, gully = hh.y;
  // steep faces are textured on two upright planes (x-y and z-y), blended by which way the face
  // turns; gentle ground on x-z. (Coordinates that turn with the normal would swing by metres for a
  // tiny turn this far from the origin, which shows as grain and smears.)
  float vert = smoothstep(0.78, 0.5, N.y);
  float wz = smoothstep(0.3, 0.7, abs(N.z) / (abs(N.x) + abs(N.z) + 1e-4));   // share of the x-y plane
  // one broad field for several jobs: the tilt of the strata, which faces have them, rock colour
  vec2 big = vec2(noisedT(vW.xz / 160.0).x, noisedT(vW.xz / 260.0 + 11.0).x) * 1.4;
  float tilt = dot(vW.xz, vec2(0.021, -0.013)) + big.x * 5.0;
  // beds of uneven thickness: the step spacing wanders between about 4 and 11 m
  float yb = vW.y + tilt;
  float band = yb / 7.0 + 1.1 * noisedT(vec2(yb / 41.0, big.x * 1.7 + 5.3)).x;
  float sAA = clamp(px / 7.0 * 2.5, 0.02, 1.0);
  float ledge = ledgeF(band, sAA);                                 // 0 at each step
  // strata only on some faces, and only the steep ones
  float strataK = clamp(7.0 / (px * 4.0) - 0.5, 0.0, 1.0) * smoothstep(0.62, 0.38, N.y) * smoothstep(0.05, 0.45, big.y);
  // ---- where the snow holds: gentle ground, hollows and gullies; blown off steep crests;
  // in couloirs down the fall line and in runs along ledges on steep ground, in patches on gentle ground
  float steepK = smoothstep(0.85, 0.55, N.y);
  float iso = fbmL(vW.xz * 0.9 + vW.y * 0.35, 38.0, px, 5);
  vec3 sf = vec3(0.0, 0.0, 1.0);                                   // fall streaks, couloirs, ledge runs
  vec3 flute = vec3(0.0);                                          // world slope of the fluted snow
  if (steepK > 0.0) {
    vec4 sa = vec4(0.0), sb = vec4(0.0);
    if (wz > 0.001) sa = faceSnow(vec2(vW.x, vW.y), band, px);
    if (wz < 0.999) sb = faceSnow(vec2(vW.z + 517.0, vW.y), band, px);
    sf = mix(mix(sb.xyz, sa.xyz, wz), vec3(0.0, 0.0, 1.0), 1.0 - steepK);
    flute = mix(vec3(0.0, 0.0, sb.w), vec3(sa.w, 0.0, 0.0), wz) * steepK * -1.1;
  }
  float fall = sf.x, cou = sf.y, run = sf.z;
  float breakup = mix(iso, fall * 0.6 + (cou - 0.3) * 1.6, steepK);
  float hold = smoothstep(0.34, 0.6, N.y) + 0.06 + clamp(-bump * 3.0, -0.35, 0.5) + clamp(-gully * 0.55, -0.35, 0.35) * (0.4 + steepK)
             - clamp(convex * 2.5, 0.0, 0.4) * (1.0 - N.y) + breakup * 0.3;
  // ledges hold snow in runs, not in lines drawn across the whole face
  hold = max(hold, (1.0 - ledge) * strataK * 0.7 * run + breakup * 0.2);
  // where the cover thins, it breaks into a ragged edge with rocks showing through
  if (abs(hold - 0.5) < 0.3) {
    vec2 rq = mix(vW.xz, mix(vW.zy + 517.0, vW.xy, step(0.5, wz)), vert);
    hold += (fbmL(rq + 13.0, 5.0, px, 3) * 0.5 + 0.08) * 0.32 * (1.0 - abs(hold - 0.5) / 0.3);
  }
  float edgeW = clamp(px / 9.0, 0.04, 0.25);
  float snow = smoothstep(0.5 - edgeW, 0.5 + edgeW, hold);
  // ---- detail, only where it shows: heights in metres, gradients in world space
  vec3 Grock = vec3(0.0), Gsnow = vec3(0.0), rock = vec3(0.0);
  if (snow < 0.995) {
    // rock: crags and strata with ledges, cracks, weathering streaks down the faces
    vec3 cr = vec3(0.0); float crack = 0.0;
    if (vert < 0.999) { vec3 c = ridgeD(vW.xz + 31.0, 22.0, px, 6) * 2.6; cr = c * (1.0 - vert); Grock = vec3(c.y, 0.0, c.z) * (1.0 - vert); }
    if (vert > 0.001) {
      float ck = clamp(3.0 / (px * 3.0) - 0.5, 0.0, 1.0);
      if (wz > 0.001) { vec3 c = ridgeD(vW.xy + 31.0, 22.0, px, 6) * 2.6; float w = vert * wz; cr += c * w; Grock += vec3(c.y, c.z, 0.0) * w;
        crack += w * ck * smoothstep(0.92, 1.0, 1.0 - abs(noisedT(vec2(vW.x / 9.0, vW.y / 3.0) + 9.1).x * 2.6)); }
      if (wz < 0.999) { vec3 c = ridgeD(vW.zy + 47.0, 22.0, px, 6) * 2.6; float w = vert * (1.0 - wz); cr += c * w; Grock += vec3(0.0, c.z, c.y) * w;
        crack += w * ck * smoothstep(0.92, 1.0, 1.0 - abs(noisedT(vec2(vW.z / 9.0, vW.y / 3.0) + 3.7).x * 2.6)); }
    }
    Grock.y += (ledgeF(band + 0.01, sAA) - ledgeF(band - 0.01, sAA)) / 0.02 / 7.0 * 0.4 * strataK * run;
    float streak = mix(iso, fall, 0.5);
    float crag = cr.x / 2.6;
    rock = vec3(0.13, 0.125, 0.125) * (0.62 + 0.75 * crag) * (1.0 - 0.3 * smoothstep(0.0, 0.6, streak) * vert);
    rock *= mix(1.0, 0.8 + 0.35 * fract(floor(band) * 0.618), strataK * 0.5);
    rock = mix(rock, vec3(0.13, 0.115, 0.1), 0.3 * smoothstep(0.2, 0.7, big.x));
    rock *= 1.0 - 0.45 * crack;
    // dark wet rock along the couloir edges, paler ribs between them
    rock *= mix(1.0, 0.82 + 0.3 * smoothstep(0.1, 0.5, 0.5 - cou), steepK);
  }
  if (snow > 0.005) {
    // snow: soft swells and wind ripples
    vec2 wind = vec2(0.86, 0.51);
    vec3 sw = fbmD(vW.xz + 7.0, 26.0, px, 6) * 1.1;
    float ripK = clamp(9.0 / (px * 4.0) - 0.5, 0.0, 1.0);
    float ph = dot(vW.xz, wind) / 1.4 + sw.x * 3.5;
    vec2 gs = sw.yz + wind / 1.4 * cos(ph) * 0.06 * ripK;
    Gsnow = vec3(gs.x, 0.0, gs.y) + flute;
  }
  // bump: tilt the normal by the detail's gradient along the surface
  vec3 G = mix(Grock, Gsnow, snow);
  vec3 Nd = normalize(N - (G - N * dot(G, N)));
  vec3 snowA = vec3(0.86, 0.9, 1.0) * (0.94 + 0.06 * breakup);
  vec3 alb = mix(rock, snowA, snow);
  // ---- light: the moon (soft shadows marched over the map), the sky, snow bounce, rims
  vec3 V = normalize(cameraPosition - vW);
  float key = max(dot(Nd, uKey) * mix(1.0, 0.82, snow) + 0.12 * snow, 0.0) * lt.r;
  float cav = clamp(1.0 + bump * 1.6, 0.55, 1.08);
  // the sky is brighter toward the moon, so faces in shadow still show which way they turn
  float skyDir = 0.72 + 0.28 * dot(Nd.xz, normalize(uKey.xz)) * (1.0 - Nd.y * 0.5);
  vec3 sky = uSky * (0.5 + 0.5 * Nd.y) * lt.g * cav * skyDir;
  vec3 bounce = uSky * 0.22 * clamp(1.0 - Nd.y, 0.0, 1.0) * lt.g;
  vec3 col = alb * (uKeyC * key + sky + bounce);
  vec3 H = normalize(uKey + V);
  col += snow * uKeyC * 0.06 * pow(max(dot(Nd, H), 0.0), 24.0) * lt.r;
  float rim = pow(1.0 - max(dot(Nd, V), 0.0), 5.0) * max(dot(-V, uMoon), 0.0);
  col += uKeyC * rim * 0.16 * (0.3 + snow);
  // ---- air
  vec3 hc; float dist;
  col = air(col, vW, hc, dist);
  // mist lying in the valleys between the ranges
  float mt = 30.0 + 26.0 * fbm(vW.xz * 0.0024 + 3.0, 2);
  float mist = smoothstep(mt + 14.0, mt - 30.0, vW.y) * smoothstep(360.0, 900.0, dist) * 0.5;
  col = mix(col, hc * 1.2, mist);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- the forest: snowy fir cards
const TREE_VS = /* glsl */`
${COMMON}
uniform sampler2D tH, tL; uniform vec3 uKey;
attribute vec4 inst;   // x, z, height, seed
varying vec2 vQ; varying vec3 vW; varying float vSeed, vLit, vVis, vAO, vSnow;
void main() {
  vec3 tc = worldToTex(inst.xy);
  float ground = texture(tH, tc.xy).r - 1.2;
  vec4 lt = texture(tL, tc.xy);
  float hgt = inst.z, wid = hgt * (0.37 + 0.09 * fract(inst.w * 7.13));
  vec3 base = vec3(inst.x, ground, inst.y);
  vec2 f = normalize(cameraPosition.xz - base.xz + 1e-4);
  vec3 right = vec3(-f.y, 0.0, f.x);
  vec3 w = base + right * position.x * wid * 0.5 + vec3(0.0, position.y * hgt, 0.0);
  vQ = position.xy; vSeed = inst.w; vW = w;
  vLit = dot(right, normalize(vec3(uKey.x, 0.0, uKey.z)));
  vVis = lt.r; vAO = lt.g; vSnow = 0.45 + 0.55 * fract(inst.w * 3.71);
  vec4 cp = projectionMatrix * viewMatrix * vec4(w, 1.0);
  cp.z -= 1.6e-7 * cp.w;   // about one step of the depth buffer: win against the slope it stands on, far away
  gl_Position = cp;
}`;

const TREE_FS = /* glsl */`
${AIR}
varying vec2 vQ; varying vec3 vW; varying float vSeed, vLit, vVis, vAO, vSnow;
float h1(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float x = vQ.x, y = vQ.y, s = vSeed;
  float tiers = 5.0 + floor(h1(s * 1.3) * 3.0);
  float y0 = 0.075;
  float yy = clamp((y - y0) / (1.0 - y0), 0.0, 1.0);
  float tt = yy * tiers, k = floor(tt), t = fract(tt);
  // each tier a small skirt, widest at its drooping hem, the whole tree a slim cone
  float taper = pow(1.0 - yy, 0.92);
  float hw = taper * mix(1.0, 0.5, pow(t, 0.8)) * (0.93 + 0.09 * sin(k * 2.7 + s * 41.0));
  hw *= 1.0 + 0.06 * sin(yy * 90.0 + s * 13.0);
  float aa = fwidth(x) * 0.85 + 1e-4;
  float body = clamp((hw - abs(x)) / aa + 0.5, 0.0, 1.0) * step(y0 - 0.01, y);
  float trunk = clamp((0.055 - abs(x)) / aa + 0.5, 0.0, 1.0) * step(y, y0 + 0.02);
  float alpha = max(body, trunk);
  if (alpha < 0.02) discard;
  // snow lies on each tier's upper side, heavier toward the top; dark needles under it
  float line = 0.38 + 0.3 * h1(s * 3.1 + k) + 0.12 * sin(x * 11.0 + k * 1.9 + s * 7.0);
  float snowy = smoothstep(line - 0.1, line + 0.1, t) * vSnow * (0.45 + 0.55 * h1(s * 1.7 + k * 3.3)) + smoothstep(0.86, 0.96, yy) * 0.8;
  snowy = clamp(snowy * (0.75 + 0.25 * yy), 0.0, 0.95);
  float lit = clamp(0.5 + 0.5 * (x / max(hw, 0.05)) * sign(vLit) * min(abs(vLit) * 2.0, 1.0), 0.0, 1.0);
  vec3 green = vec3(0.02, 0.038, 0.03) * (0.75 + 0.5 * h1(s * 5.7));
  vec3 alb = mix(green, vec3(0.84, 0.88, 0.97), snowy);
  alb = mix(alb, vec3(0.03, 0.025, 0.02), trunk * (1.0 - body));
  float under = mix(0.55, 1.0, smoothstep(0.0, 0.5, t));     // the hem shades the tier below
  vec3 col = alb * (uKeyC * vVis * mix(0.12, 1.0, lit) * (0.35 + 0.65 * snowy) + uSky * (0.45 + 0.4 * yy) * vAO * under);
  vec3 hc; float dist;
  col = air(col, vW, hc, dist);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function buildMountains({ renderer, center = new THREE.Vector3(0, 0, -98), haze = new THREE.Color(0.075, 0.11, 0.19), moonDir = new THREE.Vector3(0.42, 0.36, -0.83),
  ground = () => 0, rect = { x0: -90, x1: 90, z0: -280, z1: 30 }, forestRect = { x0: -104, x1: 104, z0: -255, z1: 52 }, quality = 1 } = {}) {
  const TW = quality >= 1 ? 4096 : 2048, TH = quality >= 1 ? 1024 : 512;
  const R0 = 90, R1 = 2450, P = 1.6;
  const C = new THREE.Vector2(center.x, center.z);
  // the light on the range: the moon's colour from high on the right, so the faces turned toward
  // the lane are modelled rather than flat against the light
  const key = new THREE.Vector3(0.75, 0.41, -0.52).normalize();
  const floatLinear = renderer.extensions.has('OES_texture_float_linear');
  const fl = floatLinear ? THREE.LinearFilter : THREE.NearestFilter;
  const common = { uC: { value: C }, uR0: { value: R0 }, uR1: { value: R1 }, uP: { value: P }, uTS: { value: new THREE.Vector2(TW, TH) } };

  // the lane's ground height around the ground's edge, so the ring carries on from it
  const pad = 175, nb = new THREE.Vector4(rect.x0 - pad, rect.z0 - pad, rect.x1 + pad, rect.z1 + pad);
  const NX = 256, NZ = Math.round(NX * (nb.w - nb.y) / (nb.z - nb.x));
  const near = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) near[j * NX + i] = ground(nb.x + (i + 0.5) / NX * (nb.z - nb.x), nb.y + (j + 0.5) / NZ * (nb.w - nb.y));
  const tNear = new THREE.DataTexture(near, NX, NZ, THREE.RedFormat, THREE.FloatType);
  tNear.minFilter = tNear.magFilter = fl; tNear.wrapS = tNear.wrapT = THREE.ClampToEdgeWrapping; tNear.needsUpdate = true;

  // ---- GPU passes
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  // (filters are fixed when a target is created: three never re-applies them to a render target)
  const target = (type, filter, w = TW, h = TH) => {
    const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: false, minFilter: filter, magFilter: filter, generateMipmaps: false });
    t.texture.wrapS = THREE.RepeatWrapping; t.texture.wrapT = THREE.ClampToEdgeWrapping; return t;
  };
  const run = (fs, uniforms, rt, strips = 8) => {
    quad.material = new THREE.ShaderMaterial({ vertexShader: FS_QUAD, fragmentShader: fs, uniforms: { ...common, ...uniforms }, depthTest: false, depthWrite: false });
    const prev = renderer.getRenderTarget(), gl = renderer.getContext();
    const sh = Math.ceil(rt.height / strips);
    rt.scissorTest = true;
    for (let s = 0; s < strips; s++) {
      rt.scissor.set(0, s * sh, rt.width, Math.min(sh, rt.height - s * sh));
      renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam); gl.flush();
    }
    rt.scissorTest = false; renderer.setRenderTarget(prev);
    quad.material.dispose();
  };
  const rtNoise = target(THREE.HalfFloatType, THREE.LinearFilter, 1024, 1024); rtNoise.texture.wrapT = THREE.RepeatWrapping;
  run(NOISE_BAKE_FS, {}, rtNoise, 1);
  const rtH = target(THREE.FloatType, fl), rtN = target(THREE.HalfFloatType, THREE.LinearFilter), rtL = target(THREE.UnsignedByteType, THREE.LinearFilter);
  const az = 0.13, horn = new THREE.Vector2(C.x + Math.sin(az) * 1520, C.y - Math.cos(az) * 1520);
  run(HEIGHT_FS, { tNear: { value: tNear }, uNearB: { value: nb }, uRect: { value: new THREE.Vector4(rect.x0, rect.z0, rect.x1, rect.z1) }, uHorn: { value: horn } }, rtH, 16);
  run(NORMAL_FS, { tH: { value: rtH.texture } }, rtN, 4);
  run(LIGHT_FS, { tH: { value: rtH.texture }, uKey: { value: key } }, rtL, 16);
  // a small copy read back, to place the forest
  const PW = 2048, PH = 512, probe = target(THREE.FloatType, THREE.NearestFilter, PW, PH);
  run(PROBE_FS, { tH: { value: rtH.texture }, tN: { value: rtN.texture }, uPS: { value: new THREE.Vector2(PW, PH) } }, probe, 1);
  const pb = new Float32Array(PW * PH * 4);
  renderer.readRenderTargetPixels(probe, 0, 0, PW, PH, pb);
  probe.dispose(); tNear.dispose();

  // ---- shared uniforms of the look
  const uHaze = { value: haze.clone() };
  const look = {
    uKey: { value: key }, uKeyC: { value: new THREE.Color(0.33, 0.38, 0.55) }, uSky: { value: new THREE.Color(0.075, 0.097, 0.165) },
    uHaze, uMoon: { value: moonDir.clone().normalize() }, uHazeD: { value: 0.00042 }, uRect: { value: new THREE.Vector4(rect.x0, rect.z0, rect.x1, rect.z1) },
    tH: { value: rtH.texture }, tN: { value: rtN.texture }, tL: { value: rtL.texture }, tNoise: { value: rtNoise.texture },
  };
  const uniforms = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...common, ...look });

  const group = new THREE.Group(); group.name = 'mountains'; group.userData.noBake = true;
  // ---- terrain: chunks by azimuth sector and distance band, so only those in view are drawn.
  // Coarser close in (mostly behind the forest and in the lane's mist) and round the back; skirts
  // hang under each chunk's near and far edges so no crack opens between resolutions
  const NSEC = 32, cols = TW / NSEC;
  const rowOf = (r) => Math.round(Math.pow((r - R0) / (R1 - R0), 1 / P) * (TH - 1));
  const radOf = (j) => R0 + (R1 - R0) * Math.pow(j / (TH - 1), P);
  const EDGES = [R0, 450, 1000, 1600, R1], ROWS = EDGES.map((r, i) => (i === EDGES.length - 1 ? TH - 1 : rowOf(r)));
  const BAND = [[4, 2], [2, 1], [1, 1], [2, 1]];          // [azimuth stride, row stride] ahead; doubled azimuth round the back
  const bandOfR = (r) => (r < EDGES[1] ? 0 : r < EDGES[2] ? 1 : r < EDGES[3] ? 2 : 3);
  const tmat = new THREE.ShaderMaterial({ vertexShader: TERRAIN_VS, fragmentShader: TERRAIN_FS, uniforms: uniforms(), fog: true });
  const bounds = (u0, u1, rA, rB, hmin, hmax) => {
    const box = new THREE.Box3();
    for (let a = 0; a <= 4; a++) for (const r of [rA, rB]) for (const h of [hmin, hmax]) {
      const an = (u0 + (u1 - u0) * a / 4 - 0.5) * Math.PI * 2;
      box.expandByPoint(new THREE.Vector3(C.x + Math.sin(an) * r, h, C.y - Math.cos(an) * r));
    }
    return box.getBoundingSphere(new THREE.Sphere());
  };
  // highest ground in each chunk, from the read-back copy
  const cMax = new Float32Array(NSEC * 4).fill(-60);
  for (let y = 0; y < PH; y++) {
    const b = bandOfR(radOf(Math.min(TH - 1, (y + 0.5) / PH * TH - 0.5)));
    for (let x = 0; x < PW; x++) { const k = Math.floor((x + 0.5) / PW * NSEC) * 4 + b; cMax[k] = Math.max(cMax[k], pb[(y * PW + x) * 4]); }
  }
  let tris = 0;
  for (let s = 0; s < NSEC; s++) for (let b = 0; b < 4; b++) {
    const u0 = s / NSEC, u1 = (s + 1) / NSEC, ahead = Math.abs((u0 + u1) / 2 - 0.5) < 0.2;
    const su = BAND[b][0] * (ahead ? 1 : 2), sv = BAND[b][1];
    const I = [], J = [];
    for (let i = s * cols; i < (s + 1) * cols; i += su) I.push(i); I.push((s + 1) * cols);
    for (let j = ROWS[b]; j < ROWS[b + 1]; j += sv) J.push(j); J.push(ROWS[b + 1]);
    const nI = I.length, nJ = J.length;
    const pos = new Float32Array((nI * nJ + nI * 4) * 3);
    let k = 0;
    for (const j of J) for (const i of I) { pos[k++] = i; pos[k++] = j; pos[k++] = 0; }
    const sk = k / 3;                                       // skirts: near edge, then far edge
    for (const j of [J[0], J[nJ - 1]]) { for (const i of I) { pos[k++] = i; pos[k++] = j; pos[k++] = 0; } for (const i of I) { pos[k++] = i; pos[k++] = j; pos[k++] = 1; } }
    const idx = [];
    for (let j = 0; j < nJ - 1; j++) for (let c = 0; c < nI - 1; c++) {
      const a = j * nI + c, bb = a + 1, d = a + nI, e = d + 1;
      idx.push(a, bb, d, bb, e, d);
    }
    for (let e = 0; e < 2; e++) {
      const top = sk + e * 2 * nI, bot = top + nI;
      for (let c = 0; c < nI - 1; c++) { const a = top + c, bb = a + 1, d = bot + c, f = d + 1; idx.push(a, bb, d, bb, f, d, a, d, bb, bb, d, f); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    g.boundingSphere = bounds(u0, u1, radOf(ROWS[b]), radOf(ROWS[b + 1]), -60, cMax[s * 4 + b] + 20);
    const m = new THREE.Mesh(g, tmat); m.renderOrder = 10; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false;
    m.name = `mountains-${s}-${b}`; group.add(m); tris += idx.length / 3;
  }
  group.userData.tris = tris;

  // ---- the forest, placed from the read-back maps
  const sample = (u, v) => {
    const x = (u + 0.5 / TW) * PW - 0.5, y = Math.min(PH - 1.001, Math.max(0, (v * (TH - 1) + 0.5) / TH * PH - 0.5));
    const i0 = Math.floor(x), j0 = Math.min(PH - 2, Math.max(0, Math.floor(y))), fx = x - i0, fy = y - j0;
    const a = ((i0 % PW) + PW) % PW, b = (a + 1) % PW, o = [0, 0, 0, 0];
    for (let c = 0; c < 4; c++) {
      const v00 = pb[(j0 * PW + a) * 4 + c], v10 = pb[(j0 * PW + b) * 4 + c], v01 = pb[((j0 + 1) * PW + a) * 4 + c], v11 = pb[((j0 + 1) * PW + b) * 4 + c];
      o[c] = (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
    }
    return o;
  };
  const N1 = new Noise(31), r = rng(77);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const perSec = Array.from({ length: NSEC * 4 }, () => []);
  let count = 0;
  for (let rr = R0 + 4; rr < R1 - 60;) {
    const sp = 8 + 6 * sm(250, 2100, rr);                 // closer together near, wider far off
    const n = Math.floor(Math.PI * 2 * rr / sp);
    for (let q = 0; q < n; q++) {
      const a = (q + r()) / n * Math.PI * 2 - Math.PI, rad = rr + (r() - 0.5) * sp * 1.6;
      const x = C.x + Math.sin(a) * rad, z = C.y - Math.cos(a) * rad;
      if (x > forestRect.x0 && x < forestRect.x1 && z > forestRect.z0 && z < forestRect.z1) continue;
      const u = a / (Math.PI * 2) + 0.5, v = Math.pow((rad - R0) / (R1 - R0), 1 / P);
      const [h, ny, gl] = sample(u, v);
      const tl = 115 + 50 * N1.n2(x * 0.0023, z * 0.0023) + 18 * N1.n2(x * 0.011 + 5, z * 0.011);   // the treeline
      if (h > tl || ny < 0.85) continue;
      const clump = N1.n2(x * 0.0055 + 9, z * 0.0055) * 0.65 + N1.n2(x * 0.021, z * 0.021 + 4) * 0.35;
      const dens = sm(-0.3, 0.15, clump) * sm(0.85, 0.93, ny) * (1 - 0.65 * sm(tl - 90, tl, h)) * (0.85 + 0.15 * Math.min(1, Math.max(0, -gl)));
      if (r() > dens) continue;
      const ht = (9 + 10 * r()) * (1 - 0.4 * sm(tl - 100, tl, h));
      const s = Math.min(NSEC - 1, Math.floor(u * NSEC)) * 4 + bandOfR(rad);
      perSec[s].push(x, z, ht, r() * 100); count++;
    }
    rr += sp * 0.87;
  }
  const quadG = new THREE.BufferGeometry();
  quadG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  quadG.setIndex([0, 1, 2, 0, 2, 3]);
  const trmat = new THREE.ShaderMaterial({ vertexShader: TREE_VS, fragmentShader: TREE_FS, uniforms: uniforms(), fog: true, alphaToCoverage: true, side: THREE.DoubleSide });
  for (let s = 0; s < NSEC * 4; s++) {
    if (!perSec[s].length) continue;
    const sec = Math.floor(s / 4), b = s % 4;
    const g = new THREE.InstancedBufferGeometry();
    g.index = quadG.index; g.setAttribute('position', quadG.attributes.position);
    g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(perSec[s]), 4));
    g.instanceCount = perSec[s].length / 4;
    g.boundingSphere = bounds(sec / NSEC, (sec + 1) / NSEC, Math.max(R0, EDGES[b] - 10), EDGES[b + 1] + 10, -60, Math.min(cMax[s], 420) + 25);
    const m = new THREE.Mesh(g, trmat); m.renderOrder = 9; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false;
    m.name = 'mountain-forest-' + s; group.add(m);
  }
  group.userData.trees = count;
  return { mesh: group, uHaze, look, maps: { height: rtH, normal: rtN, light: rtL } };
}
