// Magic: one GPU particle system for every show. Each particle's whole flight is a closed-form
// function of its age, computed in the vertex shader, so a show is emitted once (with staggered
// start times) and costs a single small buffer upload.
//   mode 0 ballistic: start + vel * drag(age) + gravity
//   mode 1 orbit:     spirals around a vertical axis through start, rising
//   mode 2 drift:     floats with a slow wobble (fireflies, motes)
import * as THREE from 'three';
import { rng } from './util.js';

export class Magic {
  constructor(capacity = 16000) {
    this.N = capacity; this.i = 0; this.r = rng(31);
    const g = new THREE.BufferGeometry();
    const f = (n) => new THREE.BufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = { position: f(3), aVel: f(3), aCol: f(3), aP: f(4), aX: f(4) };
    for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, v);
    // park every particle as already dead
    for (let k = 0; k < capacity; k++) this.a.aP.setXYZW(k, -1e6, 0.001, 0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uScale: { value: 600 } },
      vertexShader: /* glsl */`
        attribute vec3 aVel; attribute vec3 aCol; attribute vec4 aP; attribute vec4 aX;
        uniform float uT, uScale;
        varying vec3 vC; varying float vA; varying float vStar;
        void main(){
          float age = uT - aP.x, life = aP.y;
          float k = age / life;
          vec3 p = position;
          int mode = int(aP.w + 0.5);
          if (mode == 0) {
            float drag = aX.x;
            float d = drag > 0.0 ? (1.0 - exp(-drag * age)) / drag : age;
            p += aVel * d; p.y -= 0.5 * aX.y * age * age;
          } else if (mode == 1) {
            float ang = aX.x + aX.y * age;
            float rad = aX.z + aVel.x * age;
            p += vec3(cos(ang) * rad, aVel.y * age, sin(ang) * rad);
          } else {
            p += aVel * age + vec3(sin(age * 1.7 + aX.x) * 0.25, sin(age * 1.1 + aX.x * 2.0) * 0.15, cos(age * 1.3 + aX.x) * 0.25);
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float alive = step(0.0, age) * step(age, life);
          float fade = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.6, 1.0, k));
          float tw = 0.65 + 0.35 * sin(age * (9.0 + aX.w * 14.0) + aX.w * 40.0);
          // sparks right in front of the eye would fill the view with a white blur: fade them out
          vA = alive * fade * tw * smoothstep(0.2, 0.6, -mv.z);
          vC = aCol;
          vStar = step(0.5, fract(aX.w * 7.31));
          // small, crisp sparks: sized like real glints, capped at a few percent of the view
          gl_PointSize = alive * clamp(aP.z * 2.0 * uScale / -mv.z * (1.0 - 0.35 * k), 0.0, uScale * 0.06);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying float vA; varying float vStar;
        void main(){
          vec2 d = gl_PointCoord - 0.5; float r = length(d);
          // a bright round core with a faint halo that dies well inside the sprite, so no square shows
          float core = exp(-r * r * 42.0) * 1.5, halo = exp(-r * r * 13.0) * 0.28;
          float star = vStar * (exp(-abs(d.x) * 45.0) * exp(-abs(d.y) * 6.0) + exp(-abs(d.y) * 45.0) * exp(-abs(d.x) * 6.0)) * 0.8;
          float a = (core + halo + star) * vA * smoothstep(0.5, 0.3, r);
          if (a < 0.004) discard;
          gl_FragColor = vec4(vC * 0.9 * a, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 8;
    this.points.onBeforeRender = (renderer, scene, camera) => { const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y; this.mat.uniforms.uScale.value = h * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); };
    this.lo = Infinity; this.hi = -1; this.now = 0;
    // every show emits 60% of the sparks it asks for: enough to read as magic without filling the air
    this.density = 0.6;
    // two movable lights for flashes
    this.lights = [0, 1].map(() => { const L = new THREE.PointLight(0xffd090, 0, 12, 2); L.userData.dynamic = true; return L; });
    this.flashes = [];
  }
  // one particle
  put(pos, vel, col, birth, life, size, mode, x0 = 0, x1 = 0, x2 = 0) {
    const k = this.i; this.i = (this.i + 1) % this.N;
    const a = this.a;
    a.position.setXYZ(k, pos.x, pos.y, pos.z); a.aVel.setXYZ(k, vel.x, vel.y, vel.z); a.aCol.setXYZ(k, col.r, col.g, col.b);
    a.aP.setXYZW(k, birth, life, size, mode); a.aX.setXYZW(k, x0, x1, x2, this.r());
    this.lo = Math.min(this.lo, k); this.hi = Math.max(this.hi, k);
  }
  pick(cols) { return cols[Math.floor(this.r() * cols.length)]; }
  // ---- emitters (delay in seconds from now)
  burst(pos, { n = 120, speed = 2.5, up = 0.6, cols = [GOLD], life = 1.6, size = 0.05, gravity = 1.2, drag = 1.6, delay = 0, ring = false } = {}) {
    const r = this.r; n = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < n; i++) {
      let v;
      if (ring) { const a = i / n * Math.PI * 2; v = new THREE.Vector3(Math.cos(a), (r() - 0.5) * 0.15, Math.sin(a)); }
      else { v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); v.y += up; }
      v.multiplyScalar(speed * (0.5 + r() * 0.7));
      this.put(pos, v, this.pick(cols), this.now + delay + r() * 0.08, life * (0.6 + r() * 0.6), size * (0.6 + r() * 0.8), 0, drag, gravity);
    }
  }
  spiral(center, { n = 240, radius = 0.8, height = 3, dur = 2.2, turns = 3, cols = [GOLD, WHITE], size = 0.045, delay = 0, life = 1.4, grow = 0 } = {}) {
    const r = this.r; n = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < n; i++) {
      const f = i / n;
      const p = center.clone().add(new THREE.Vector3(0, f * height * 0.15, 0));
      const w = (turns * Math.PI * 2) / dur;
      this.put(p, new THREE.Vector3(grow, height / dur, 0), this.pick(cols), this.now + delay + f * dur * 0.5 + r() * 0.05, life + r() * 0.6, size * (0.7 + r() * 0.6), 1, f * Math.PI * 2 * turns + r() * 0.3, w * (0.8 + r() * 0.4), radius * (0.85 + r() * 0.3));
    }
  }
  fountain(pos, { n = 160, speed = 3.2, spread = 0.35, cols = [GOLD], life = 1.8, size = 0.04, dur = 1.2, delay = 0, gravity = 4 } = {}) {
    const r = this.r; n = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((r() - 0.5) * spread, 1, (r() - 0.5) * spread).normalize().multiplyScalar(speed * (0.7 + r() * 0.5));
      this.put(pos, v, this.pick(cols), this.now + delay + (i / n) * dur, life * (0.7 + r() * 0.5), size * (0.6 + r() * 0.8), 0, 0.3, gravity);
    }
  }
  drift(center, { n = 60, box = new THREE.Vector3(2, 1.5, 2), cols = [WARM], life = 5, size = 0.06, delay = 0, rise = 0.25 } = {}) {
    const r = this.r; n = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < n; i++) {
      const p = center.clone().add(new THREE.Vector3((r() - 0.5) * box.x, (r() - 0.5) * box.y, (r() - 0.5) * box.z));
      this.put(p, new THREE.Vector3((r() - 0.5) * 0.15, rise * (0.5 + r()), (r() - 0.5) * 0.15), this.pick(cols), this.now + delay + r() * 1.5, life * (0.6 + r() * 0.6), size * (0.6 + r() * 0.8), 2, r() * 10);
    }
  }
  // particles laid along a moving path: pathFn(f) -> position at fraction f, emitted over dur
  trail(pathFn, { n = 200, dur = 3, cols = [GOLD], life = 1.2, size = 0.035, delay = 0, fall = 0.3 } = {}) {
    const r = this.r; n = Math.max(1, Math.round(n * this.density));
    for (let i = 0; i < n; i++) {
      const f = i / n;
      const p = pathFn(f).add(new THREE.Vector3((r() - 0.5) * 0.15, (r() - 0.5) * 0.15, (r() - 0.5) * 0.15));
      this.put(p, new THREE.Vector3((r() - 0.5) * 0.2, -fall * r(), (r() - 0.5) * 0.2), this.pick(cols), this.now + delay + f * dur, life * (0.6 + r() * 0.8), size * (0.6 + r() * 0.8), 0, 0.5, 0.3);
    }
  }
  flash(pos, { color = 0xffd090, peak = 8, dur = 1.0, delay = 0, distance = 12 } = {}) {
    this.flashes.push({ pos: pos.clone(), color: new THREE.Color(color), peak: peak * 0.5, dur, t0: this.now + delay, distance });
  }
  update(t) {
    this.now = t; this.mat.uniforms.uT.value = t;
    if (this.hi >= 0) {
      for (const at of Object.values(this.a)) { at.clearUpdateRanges(); at.addUpdateRange(this.lo * at.itemSize, (this.hi - this.lo + 1) * at.itemSize); at.needsUpdate = true; }
      this.lo = Infinity; this.hi = -1;
    }
    // drive the two flash lights from the active flashes
    this.flashes = this.flashes.filter((f) => t < f.t0 + f.dur + 0.1);
    const act = this.flashes.filter((f) => t >= f.t0).slice(-2);
    this.lights.forEach((L, i) => {
      const f = act[i];
      if (!f) { L.intensity = 0; return; }
      const k = (t - f.t0) / f.dur;
      L.position.copy(f.pos); L.color.copy(f.color); L.distance = f.distance;
      L.intensity = f.peak * Math.max(0, Math.sin(Math.PI * Math.min(1, k)) * (1 - k * 0.3));
    });
  }
}

export const GOLD = new THREE.Color(3.2, 2.3, 1.0);
export const WHITE = new THREE.Color(2.6, 2.7, 3.0);
export const WARM = new THREE.Color(3.0, 1.7, 0.6);
export const RED = new THREE.Color(3.2, 0.5, 0.45);
export const GREEN = new THREE.Color(0.6, 2.8, 1.0);
export const ICE = new THREE.Color(1.4, 2.4, 3.4);
export const SNOW = new THREE.Color(1.1, 1.25, 1.6);
export const PINK = new THREE.Color(3.0, 1.2, 2.2);
