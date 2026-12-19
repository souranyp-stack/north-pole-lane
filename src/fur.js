// Shell fur: the surface is drawn N times (one instanced draw), each copy pushed a little further
// out along the normal and combed by gravity. Every shell keeps only the pixels that fall inside
// round strand cross-sections, which shrink toward the tips, so the stack reads as soft hair.
// Roots are darker (self-shadowing), tips brighter and slightly translucent-looking.
import * as THREE from 'three';

export function furMaterial({ color = 0xf4f1ea, rootDark = 0.55, length = 0.03, density = new THREE.Vector2(120, 120), shells = 18,
  gravity = new THREE.Vector3(0, -0.4, 0), curl = 0.6, sheen = 0.8, strand = 0.36, clump = 0.5, soft = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.82, sheen, sheenColor: new THREE.Color(1, 1, 1), sheenRoughness: 0.55, side: THREE.FrontSide });
  const u = { uLen: { value: length }, uDen: { value: density }, uShells: { value: shells }, uGrav: { value: gravity }, uCurl: { value: curl }, uRoot: { value: rootDark }, uStrand: { value: strand }, uClump: { value: clump } };
  m.userData.fur = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uLen, uShells, uCurl; uniform vec3 uGrav; varying float vShell; varying vec2 vFurUv;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float shK = float(gl_InstanceID) / max(1.0, uShells - 1.0);
        vShell = shK; vFurUv = uv;
        // push out along the normal, comb by gravity (stronger toward the tips), with a little curl
        vec3 grav = uGrav * shK * shK;
        transformed += normalize(objectNormal) * uLen * (shK * (1.0 - 0.35 * shK)) + grav * uLen
          + vec3(sin(position.y * 90.0 + position.x * 40.0), 0.0, cos(position.x * 80.0 + position.z * 60.0)) * uCurl * uLen * 0.25 * shK * shK;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec2 uDen; uniform float uRoot, uStrand, uClump; varying float vShell; varying vec2 vFurUv;
        float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float fv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fh(i), fh(i+vec2(1,0)), f.x), mix(fh(i+vec2(0,1)), fh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          // strands: jittered round cross-sections on a grid, clumped by low-frequency noise
          vec2 q = vFurUv * uDen * 2.2 + (vec2(fv(vFurUv * uDen * 0.08), fv(vFurUv * uDen * 0.08 + 7.0)) - 0.5) * uClump * 6.0;
          vec2 id = floor(q), f = fract(q) - 0.5;
          float h = fh(id);
          vec2 jit = vec2(fh(id + 3.1), fh(id + 5.7)) - 0.5;
          float d = length(f - jit * 0.35);
          float len = 0.45 + 0.55 * h;                    // strands differ in length
          float r = uStrand * (1.0 - vShell / len);        // and taper to a point
          if (vShell > 0.001 && (vShell > len || d > r)) discard;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(uRoot, 1.04, smoothstep(0.0, 0.7, vShell));`);
  };
  m.customProgramCacheKey = () => 'shell-fur';
  return m;
}

// A fur coat on any geometry with UVs. The base shell is solid; the rest are strands.
export function furMesh(geometry, opts = {}) {
  const shells = opts.shells || 18;
  const mat = furMaterial({ ...opts, shells });
  const im = new THREE.InstancedMesh(geometry, mat, shells);
  const I = new THREE.Matrix4();
  for (let i = 0; i < shells; i++) im.setMatrixAt(i, I);
  im.castShadow = false; im.receiveShadow = true;
  im.frustumCulled = false;
  // the solid inner skin casts the shadow
  const core = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(opts.color ?? 0xf4f1ea).multiplyScalar(opts.rootDark ?? 0.55), roughness: 0.9 }));
  core.castShadow = true; core.receiveShadow = true;
  const g = new THREE.Group(); g.add(core, im);
  g.userData.fur = mat.userData.fur;
  return g;
}

// UV-friendly geometries for fur: a torus band (u around the ring, v around the tube) and a tube
export function furTube(points, radius, closed = false, seg = 64, radial = 16) {
  const c = new THREE.CatmullRomCurve3(points, closed);
  return new THREE.TubeGeometry(c, seg, radius, radial, closed);
}
