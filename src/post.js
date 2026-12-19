// Post: physically shaped depth of field (scatter-as-gather bokeh), bloom, lens grade, then tone mapping.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

const quadVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const dofFrag = /* glsl */`
  #include <packing>
  uniform sampler2D tColor; uniform sampler2D tDepth;
  uniform vec2 uPx; uniform float uNear, uFar, uFocus, uAperture, uMaxR, uGrow;
  varying vec2 vUv;
  float linZ(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
  float coc(float z){ return clamp(uAperture * abs(1.0 - uFocus / z), 0.0, uMaxR); }
  vec3 tap(vec2 uv){ vec3 c = texture2D(tColor, uv).rgb; float l = max(c.r, max(c.g, c.b)); return c * min(1.0, 14.0 / max(l, 1e-4)); }
  void main(){
    float cz = linZ(vUv);
    float cs = coc(cz);
    vec3 col = tap(vUv);
    float tot = 1.0;
    float radius = 0.6;
    float ang = 0.0;
    for (int i = 0; i < 700; i++) {
      if (radius >= uMaxR) break;
      vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uPx * radius;
      vec3 sc = tap(tc);
      float sz = linZ(tc);
      float ss = coc(sz);
      if (sz > cz) ss = clamp(ss, 0.0, cs * 2.0);
      float m = smoothstep(radius - 0.5, radius + 0.5, ss);
      col += mix(col / tot, sc, m);
      tot += 1.0;
      radius += uGrow / radius;
      ang += 2.39996323;
    }
    gl_FragColor = vec4(col / tot, 1.0);
  }`;

const gradeFrag = /* glsl */`
  uniform sampler2D tColor; uniform float uTime; uniform vec2 uRes; uniform float uCA; uniform float uVig; uniform float uGrain;
  varying vec2 vUv;
  float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  void main(){
    vec2 d = vUv - 0.5;
    float r2 = dot(d, d);
    vec2 off = d * r2 * uCA;
    vec3 c;
    c.r = texture2D(tColor, vUv - off).r;
    c.g = texture2D(tColor, vUv).g;
    c.b = texture2D(tColor, vUv + off).b;
    float v = 1.0 - uVig * smoothstep(0.05, 0.75, r2 * 1.6);
    c *= v;
    // film grain, luminance-weighted, fresh each frame but deterministic in t
    float g = h(vUv * uRes + fract(uTime * 7.31) * 517.0) - 0.5;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= 1.0 + g * uGrain * (0.6 + 0.4 / (1.0 + l * 4.0));
    // gentle warm highlights / cool shadows split tone
    c = mix(c, c * vec3(1.03, 1.0, 0.95), smoothstep(0.2, 1.5, l));
    c = mix(c, c * vec3(0.96, 1.0, 1.06), 1.0 - smoothstep(0.0, 0.15, l));
    gl_FragColor = vec4(c, 1.0);
  }`;

export class Post {
  constructor(renderer, w, h) {
    this.renderer = renderer;
    const opts = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtA = new THREE.WebGLRenderTarget(w, h, opts);
    this.rtB = new THREE.WebGLRenderTarget(w, h, opts);
    this.dof = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: quadVert, fragmentShader: dofFrag,
      uniforms: { tColor: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 1 }, uAperture: { value: 4 }, uGrow: { value: 0.6 }, uMaxR: { value: 16 } },
      depthTest: false, depthWrite: false,
    }));
    this.grade = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: quadVert, fragmentShader: gradeFrag,
      uniforms: { tColor: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(w, h) }, uCA: { value: 0.0045 }, uVig: { value: 0.42 }, uGrain: { value: 0.07 } },
      depthTest: false, depthWrite: false,
    }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.38, 0.4, 1.8);
    // UnrealBloom blurs each level with sigma = kernel radius, nearly a flat box, so a tiny, very bright
    // highlight (a bauble mirroring a tree light) bloomed into a square. Same reach, true Gaussian falloff.
    this.bloom.separableBlurMaterials.forEach((m, i) => {
      const s = [1.6, 2.7, 3.8, 4.9, 6.0][i], R = Math.ceil(s * 2.8);
      const nm = this.bloom.getSeperableBlurMaterial(R);
      nm.uniforms.gaussianCoefficients.value = Array.from({ length: R }, (_, k) => Math.exp(-0.5 * k * k / (s * s)));
      nm.uniforms.invSize.value.copy(m.uniforms.invSize.value);
      m.dispose(); this.bloom.separableBlurMaterials[i] = nm;
    });
    // and a pinpoint far brighter than anything around it blooms as a soft round glow, not a hard blot
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',
      'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb *= min(1.0, 16.0 / max(max(texel.r, max(texel.g, texel.b)), 1e-4));');
    hp.needsUpdate = true;
    this.rtAO = new THREE.WebGLRenderTarget(w, h, opts);
    this.gtao = new GTAOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), w, h);
    this.gtao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.4, thickness: 0.25, scale: 1.0, samples: 24, distanceFallOff: 1.0 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 16 });
    this.output = new OutputPass();
    this.output.renderToScreen = true;
    this.h = h;
  }
  render(src, cam, { focus, aperture, t, scene, ao = 0, aoRadius = 0.25 }) {
    const r = this.renderer;
    let color = src.texture;
    if (ao > 0.01 && scene) {
      this.gtao.scene = scene; this.gtao.camera = cam; this.gtao.blendIntensity = ao;
      this.gtao.updateGtaoMaterial({ radius: aoRadius, thickness: aoRadius });
      this.gtao.render(r, this.rtAO, src);
      color = this.rtAO.texture;
    }
    const scale = this.h / 1080;
    const u = this.dof.material.uniforms;
    u.tColor.value = color; u.tDepth.value = src.depthTexture;
    u.uNear.value = cam.near; u.uFar.value = cam.far; u.uFocus.value = focus;
    u.uAperture.value = aperture * scale; u.uMaxR.value = 22 * scale; u.uGrow.value = 0.42 * scale * scale; // the same ~600 taps whatever the frame size
    let bloomIn = this.rtA;
    if (aperture > 0) { r.setRenderTarget(this.rtA); this.dof.render(r); }
    else if (color === src.texture) bloomIn = src; else bloomIn = this.rtAO;
    this.bloom.render(r, null, bloomIn, 0, false);
    const g = this.grade.material.uniforms;
    g.tColor.value = bloomIn.texture; g.uTime.value = t;
    r.setRenderTarget(this.rtB); this.grade.render(r);
    this.output.render(r, null, this.rtB);
  }
}
