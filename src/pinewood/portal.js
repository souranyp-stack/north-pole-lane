// The loop is built from two worlds joined by two portals:
//   Workshop (A)  --snow globe-->  Village (B)  --toy-shop window-->  Workshop (A)
// A portal surface draws the other world, rendered from a mapped camera, in screen space.
// It also writes that world's depth (rescaled), so depth of field stays continuous through the crossing.
import * as THREE from 'three';

// Workshop units are metres. The globe holds a village 800x larger.
export const RA = 0.075;                                  // glass radius in the workshop
export const GA = new THREE.Vector3(0.12, 0.895, -0.52);   // globe centre on the desk
export const RB = 60;                                     // the same sphere in village units
export const GB = new THREE.Vector3(0, 20, 0);            // its centre in the village
export const K = RB / RA;                                 // 800
// The toy shop's front window (village) is the workshop's front window, at 1:1 scale.
export const WIN_W = 1.9, WIN_H = 1.45;
export const WA = new THREE.Vector3(0, 1.55, 2.4);
export const WB = new THREE.Vector3(0, 1.6, -16);

export const globeFwd = (v) => v.clone().sub(GA).multiplyScalar(K).add(GB);   // A -> B
export const globeInv = (v) => v.clone().sub(GB).divideScalar(K).add(GA);     // B -> A
export const windowFwd = (v) => v.clone().sub(WB).add(WA);                     // B -> A
export const windowInv = (v) => v.clone().sub(WA).add(WB);                     // A -> B

const vert = /* glsl */`
  varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main(){
    vec4 wp = modelMatrix * vec4(position,1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const frag = /* glsl */`
  #include <packing>
  uniform sampler2D tColor; uniform sampler2D tDepth;
  uniform vec2 uRes; uniform float uMode;
  uniform float oNear, oFar, oScale, near, far;
  uniform vec2 uCenter; uniform float uMag; uniform float uRim;
  uniform vec3 uFallA; uniform vec3 uFallB; uniform float uTime;
  varying vec3 vN; varying vec3 vV; varying vec3 vW;
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  void main(){
    vec2 uv = gl_FragCoord.xy / uRes;
    float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
    if (uMode < 0.5) {
      vec2 suv = uCenter + (uv - uCenter) / uMag;
      vec3 c = texture2D(tColor, suv).rgb;
      float d = texture2D(tDepth, suv).x;
      float zo = perspectiveDepthToViewZ(d, oNear, oFar);
      float fd = viewZToPerspectiveDepth(zo * oScale, near, far);
      if (d > 0.999999) fd = gl_FragCoord.z;
      gl_FragDepth = clamp(max(fd, gl_FragCoord.z), 0.0, 1.0);
      // water-filled glass darkens and tints toward the rim
      float rim = mix(1.0, smoothstep(0.0, 0.55, ndv), uRim);
      c *= mix(vec3(0.55,0.62,0.75), vec3(1.0), rim);
      gl_FragColor = vec4(c, 1.0);
    } else {
      // far-recursion stand-in: a softly lit interior seen from afar
      gl_FragDepth = gl_FragCoord.z;
      float g = smoothstep(0.0, 1.0, ndv);
      vec3 c = mix(uFallA, uFallB, g);
      float sp = step(0.985, h21(floor(vW.xy * 900.0))) * 0.8;
      gl_FragColor = vec4(c + sp * uFallB, 1.0);
    }
  }`;

export function portalMaterial({ fallA, fallB, rim = 0 }) {
  return new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      tColor: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uMode: { value: 1 },
      oNear: { value: 0.1 }, oFar: { value: 100 }, oScale: { value: 1 }, near: { value: 0.1 }, far: { value: 100 },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uMag: { value: 1 }, uRim: { value: rim },
      uFallA: { value: new THREE.Color(fallA) }, uFallB: { value: new THREE.Color(fallB) }, uTime: { value: 0 },
    },
  });
}

// Near/far planes chosen per frame from what is closest, so a camera 2 mm from the glass and one
// 100 m above the village both keep depth precision.
export function planesA(pos) {
  const dg = pos.distanceTo(GA) - RA;
  const dw = Math.abs(pos.z - WA.z);
  const near = THREE.MathUtils.clamp(Math.min(dg * 0.4, dw * 0.4 + (pos.z > WA.z ? 0 : 0.02)), 0.0008, 0.05);
  return [near, 240]; // far enough for the town and hills seen through the back window
}
export function planesB(pos) {
  const dg = pos.distanceTo(GB);
  if (dg > RB) return [THREE.MathUtils.clamp((dg - RB) * 0.7, 0.05, 80), dg + RB + 20];
  const dw = Math.hypot(Math.max(0, Math.abs(pos.x - WB.x) - WIN_W), Math.max(0, Math.abs(pos.y - WB.y) - WIN_H), pos.z - WB.z);
  return [THREE.MathUtils.clamp(dw * 0.35, 0.01, 0.25), 260];
}
