// Falling snow as GPU points. Positions are a closed-form function of time (no simulation state),
// flakes write depth through alpha-to-coverage, so depth of field turns near flakes into soft discs.
import * as THREE from 'three';
import { rng } from './util.js';

export function makeSnow({ count = 20000, center = new THREE.Vector3(), radius = 10, bottom = 0, height = 10, size = 0.02,
  speed = 0.5, sway = 0.3, color = new THREE.Color(1, 1, 1), loop = 30, clipCenter = null, clipRadius = 1e9, seed = 1, sparkle = 0, exMin = null, exMax = null, fadeMin = null, fadeMax = null, nearFade = 0 }) {
  const r = rng(seed);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seeds[i] = r();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  g.boundingSphere = new THREE.Sphere(center.clone().add(new THREE.Vector3(0, bottom + height / 2, 0)), Math.hypot(radius, height));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 500 }, uSize: { value: size }, uColor: { value: color },
      uCenter: { value: center }, uRadius: { value: radius }, uBottom: { value: bottom }, uHeight: { value: height },
      uSpeed: { value: speed }, uSway: { value: sway }, uClipC: { value: clipCenter || new THREE.Vector3() }, uClipR: { value: clipRadius },
      uSparkle: { value: sparkle }, uLoop: { value: loop }, uNearFade: { value: nearFade },
      uExMin: { value: exMin || new THREE.Vector3(1e9, 1e9, 1e9) }, uExMax: { value: exMax || new THREE.Vector3(1e9, 1e9, 1e9) },
      uFaMin: { value: fadeMin || new THREE.Vector3(1e9, 1e9, 1e9) }, uFaMax: { value: fadeMax || new THREE.Vector3(1e9, 1e9, 1e9) },
    },
    vertexShader: /* glsl */`
      attribute vec4 seed;
      uniform float uTime, uScale, uSize, uRadius, uBottom, uHeight, uSpeed, uSway, uClipR, uSparkle, uLoop, uNearFade;
      uniform vec3 uCenter, uClipC, uExMin, uExMax, uFaMin, uFaMax;
      varying float vA; varying float vS;
      void main(){
        // every rate is a whole number of cycles per loop, so t = loop draws exactly t = 0
        float W = 6.28318 / uLoop;
        float n = max(1.0, floor(uSpeed * (0.55 + 0.9 * seed.w) * uLoop / uHeight + 0.5));
        float y = mod(seed.y * uHeight - uTime * n * uHeight / uLoop, uHeight);
        float ang = seed.x * 6.28318;
        float rad = sqrt(seed.z) * uRadius;
        vec3 p = uCenter + vec3(cos(ang) * rad, uBottom + y, sin(ang) * rad);
        float ph = seed.x * 61.0 + seed.z * 17.0;
        p.x += sin(uTime * W * floor((0.6 + seed.w) / W) + ph) * uSway + sin(uTime * W * 11.0 + ph * 3.0) * uSway * 0.25;
        p.z += cos(uTime * W * floor((0.5 + seed.z * 0.7) / W) + ph * 1.7) * uSway;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float s = uSize * (0.45 + 1.1 * seed.w * seed.w);
        gl_PointSize = clamp(s * uScale / -mv.z, 0.0, 256.0);
        float edge = smoothstep(0.0, 0.06, y / uHeight) * smoothstep(1.0, 0.9, y / uHeight);
        vA = edge * step(length(p - uClipC), uClipR);
        // no flakes inside excluded boxes (the shop interior, which is a window into the other world)
        vec3 inB = step(uExMin, p) * step(p, uExMax);
        vA *= 1.0 - inB.x * inB.y * inB.z;
        // thin out toward the shop window, so the camera never passes through a flake at the crossing
        vec3 inF = step(uFaMin, p) * step(p, uFaMax);
        vA *= mix(1.0, smoothstep(uFaMin.z, uFaMax.z, p.z), inF.x * inF.y);
        vA *= smoothstep(0.35, 1.2, s * uScale / -mv.z);
        vA *= smoothstep(uNearFade * 0.4, uNearFade, -mv.z);
        vS = uSparkle * step(0.93, fract(seed.y * 91.7 + uTime * floor((0.3 + seed.w) * uLoop) / uLoop));
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying float vA; varying float vS;
      void main(){
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        float a = smoothstep(1.0, 0.45, r) * vA;
        if (a < 0.02) discard;
        gl_FragColor = vec4(uColor * (1.0 + vS * 6.0), a);
      }`,
    transparent: false, depthWrite: true, alphaToCoverage: true,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.onBeforeRender = (renderer, scene, camera) => {
    const t = renderer.getRenderTarget();
    const hpx = t ? t.height : renderer.getDrawingBufferSize(new THREE.Vector2()).y;
    mat.uniforms.uScale.value = hpx * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  };
  return { points: pts, set: (time) => { mat.uniforms.uTime.value = time; } };
}
