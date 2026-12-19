// Falling snow that lives in world space but wraps around the camera, so you walk through it.
// Flakes inside the lantern's beam catch warm light; the nearest ones become soft out-of-focus discs.
import * as THREE from 'three';
import { rng } from './util.js';

export function makeSnowfall({ count = 26000, box = new THREE.Vector3(36, 16, 36), size = 0.022, seed = 5 } = {}) {
  const r = rng(seed);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seeds[i] = r();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 500 }, uSize: { value: size }, uBox: { value: box }, uCam: { value: new THREE.Vector3() },
      uLampPos: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, 0, -1) }, uLampCos: { value: 0.8 }, uLamp: { value: 1 },
      uMoonCol: { value: new THREE.Color(0.32, 0.38, 0.55) }, uAmount: { value: 1 }, uWind: { value: new THREE.Vector2(0.35, 0.1) },
    },
    vertexShader: /* glsl */`
      attribute vec4 seed;
      uniform float uTime, uScale, uSize, uLampCos, uLamp, uAmount; uniform vec3 uBox, uCam, uLampPos, uLampDir; uniform vec2 uWind; uniform vec3 uMoonCol;
      varying float vA; varying vec3 vC; varying float vSoft;
      void main(){
        float fall = 0.55 + seed.w * 0.6;
        vec3 p = seed.xyz * uBox;
        p.y -= uTime * fall;
        p.x += uTime * uWind.x + sin(uTime * (0.6 + seed.w) + seed.x * 40.0) * 0.35;
        p.z += uTime * uWind.y + cos(uTime * (0.5 + seed.z) + seed.y * 40.0) * 0.35;
        // wrap into a box centred on the camera
        vec3 base = uCam - uBox * vec3(0.5, 0.35, 0.5);
        p = base + mod(p - base, uBox);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float s = uSize * (0.5 + seed.w * seed.w * 1.2);
        float px = s * uScale / -mv.z;
        // near flakes: bigger, softer, fainter (bokeh)
        float near = smoothstep(1.2, 0.3, -mv.z);
        vSoft = near;
        gl_PointSize = clamp(px * (1.0 + near * 1.6), 0.0, 40.0);
        vA = smoothstep(0.0, 0.8, px) * (1.0 - near * 0.8) * smoothstep(0.12, 0.3, -mv.z);
        // lighting: moon-blue ambient + warm when inside the lantern cone
        vec3 L = p - uLampPos; float dl = length(L);
        float cone = smoothstep(uLampCos, uLampCos + 0.08, dot(L / dl, uLampDir));
        float lamp = uLamp * (cone * 2.2 + 0.6) / (1.0 + dl * dl * 0.18);
        vC = uMoonCol * 0.55 + vec3(1.0, 0.62, 0.3) * lamp * 2.2;
        vA *= smoothstep(0.0, 4.0, p.y - uCam.y + 6.0) * uAmount;
      }`,
    fragmentShader: /* glsl */`
      varying float vA; varying vec3 vC; varying float vSoft;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0;
        float a = mix(smoothstep(1.0, 0.35, r), smoothstep(1.0, 0.8, r) * 0.6 + 0.1 * smoothstep(1.0, 0.0, r), vSoft) * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC, a);
      }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  pts.onBeforeRender = (renderer, scene, camera) => {
    const hpx = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
    mat.uniforms.uScale.value = hpx * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    mat.uniforms.uCam.value.copy(camera.getWorldPosition(new THREE.Vector3()));
  };
  return { points: pts, uniforms: mat.uniforms };
}
