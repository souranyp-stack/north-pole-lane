// Night sky dome: gradient, twinkling stars, a slow aurora curtain and the moon with its halo.
// The mountains on the horizon are geometry (mountains.js).
import * as THREE from 'three';

export const MOON_DIR = new THREE.Vector3(0.42, 0.36, -0.83).normalize();
export const HORIZON = new THREE.Color(0x22304e);

export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMoon: { value: MOON_DIR }, uAurora: { value: 1 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAurora; uniform vec3 uMoon; varying vec3 vDir;
      float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
      float fbm3(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ s += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return s * 1.14; }
      float ridge(float az, float s, float amp){ float r = 0.0, a = 1.0, f = 1.0; for (int i = 0; i < 6; i++){ r += a * (1.0 - abs(vn(vec2(az * f * 6.0 + s, s)) * 2.0 - 1.0)); a *= 0.5; f *= 2.1; } return r * amp; }
      void main(){
        vec3 d = normalize(vDir);
        float e = d.y;
        float az = atan(d.x, -d.z);
        // base gradient: deep navy zenith to a cold teal-blue horizon glow
        vec3 zen = vec3(0.004, 0.007, 0.02), mid = vec3(0.016, 0.03, 0.07), hor = vec3(0.075, 0.11, 0.19);
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.22, e));
        col = mix(col, zen, smoothstep(0.2, 0.85, e));
        // moon glow in the haze
        float md = max(0.0, dot(d, uMoon));
        col += vec3(0.25, 0.3, 0.42) * pow(md, 14.0) * 0.35 + vec3(0.4, 0.45, 0.6) * pow(md, 200.0) * 0.6;
        // stars: three density layers, twinkling, fewer near the moon and horizon
        vec3 sd = d / max(0.05, abs(d.y) + 0.35);
        for (int L = 0; L < 3; L++) {
          float sc = 90.0 + float(L) * 140.0;
          vec2 g = sd.xz * sc + float(L) * 17.0;
          vec2 id = floor(g), f = fract(g) - 0.5;
          float r = h21(id + float(L) * 3.1);
          if (r > 0.86) {
            vec2 o = vec2(h21(id + 1.3), h21(id + 2.7)) - 0.5;
            float dd = length(f - o * 0.7);
            float mag = pow(h21(id + 5.1), 6.0) * 2.5 + 0.12;
            float tw = 0.7 + 0.3 * sin(uTime * (1.5 + r * 4.0) + r * 60.0);
            vec3 sc3 = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), h21(id + 9.0));
            col += sc3 * mag * tw * smoothstep(0.07 + mag * 0.03, 0.0, dd) * smoothstep(0.03, 0.25, e) * (1.0 - pow(md, 30.0));
          }
        }
        // milky band of faint dust
        float band = exp(-pow((d.x * 0.7 + d.y * 0.4 - d.z * 0.6) * 2.4, 2.0));
        col += vec3(0.05, 0.06, 0.09) * band * fbm(d.xz * 8.0 / max(0.2, d.y + 0.3)) * smoothstep(0.1, 0.5, e);
        // aurora: folded curtains of vertical rays, ray-marched through a shell of altitudes
        if (e > 0.0 && e < 0.95) {
          vec3 acc = vec3(0.0);
          float t = uTime * 0.02;
          for (int i = 0; i < 14; i++) {
            float fi = float(i) / 14.0;
            float hgt = 1.0 + fi * 1.6;
            vec2 p = d.xz / (e + 0.035) * hgt;
            // curtain centre line, folded by low-frequency noise
            float fold = sin(p.x * 0.18 + t * 2.0) * 2.2 + (fbm3(vec2(p.x * 0.12 + t, 3.0)) - 0.5) * 7.0;
            float dist = p.y + 7.5 + fold;
            if (abs(dist) > 3.2) continue;   // far from the curtain: nothing to add, skip the rays
            float sheet = exp(-dist * dist * 0.9);
            // rays: fine vertical striations that drift along the sheet
            float rays = fbm3(vec2(p.x * 1.6 + fold * 0.6 + t * 6.0, fi * 0.6));
            rays = pow(rays, 3.0) * 4.0;
            float k = sheet * rays * pow(1.0 - fi, 1.6);
            vec3 c = mix(vec3(0.15, 1.0, 0.5), vec3(0.55, 0.3, 1.0), smoothstep(0.25, 0.85, fi));
            c = mix(vec3(1.0, 0.25, 0.4), c, smoothstep(0.0, 0.06, fi));
            acc += c * k;
          }
          col += acc * 0.1 * uAurora * smoothstep(0.02, 0.16, e) * (1.0 - smoothstep(0.6, 0.95, e));
        }
        // (the mountains are real geometry now: mountains.js)
        // below the horizon: match the fog
        col = mix(col, hor * 0.95, smoothstep(0.0, -0.05, e));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;

  // moon: real disc with maria, sitting far away in the sky direction
  const mc = document.createElement('canvas'); mc.width = mc.height = 512; const g = mc.getContext('2d');
  const grd = g.createRadialGradient(256, 256, 10, 256, 256, 250); grd.addColorStop(0, '#fbf7ec'); grd.addColorStop(0.85, '#e8e2d2'); grd.addColorStop(1, '#c9c2b0');
  g.fillStyle = grd; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
  const seeds = [[180, 200, 70], [300, 170, 55], [320, 300, 80], [210, 330, 45], [140, 290, 30], [360, 230, 28]];
  for (const [x, y, r] of seeds) { const gg = g.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, 'rgba(120,118,112,0.55)'); gg.addColorStop(1, 'rgba(120,118,112,0)'); g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (let i = 0; i < 120; i++) { const x = 40 + Math.random() * 430, y = 40 + Math.random() * 430, r = 2 + Math.random() * 9; if (Math.hypot(x - 256, y - 256) > 240) continue; g.strokeStyle = 'rgba(90,88,84,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(14 * 2700 / 800, 64), new THREE.MeshBasicMaterial({ map: mt, color: new THREE.Color(1.25, 1.25, 1.2), fog: false, toneMapped: true, transparent: true, depthWrite: false }));
  moon.position.copy(MOON_DIR).multiplyScalar(2700);   // beyond the farthest peaks, so they hide it
  moon.lookAt(0, 0, 0);
  moon.renderOrder = -9;
  sky.add(moon);
  return { sky, mat, moon };
}
