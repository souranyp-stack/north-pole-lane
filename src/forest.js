// Forest along the lane: needle-level firs (instanced twigs) near the path, dense snowy pines
// further out, and a few bare birches with snow lying along their branches.
import * as THREE from 'three';
import { buildFir, snowyPineGeometry } from './tree.js';
import { MODELS, staticMesh } from './characters.js';
import { rng, merge, Noise } from './util.js';
import { nearest, heightAt, streamDist, PLAZA, LEN, LANE_S, WORK_Z } from './terrain.js';
import { taperTube, mesh } from './kit.js';

function birchBark() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#dcd8cf'; g.fillRect(0, 0, 256, 1024);
  const r = rng(9);
  for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${150 + r() * 60},${140 + r() * 60},${130 + r() * 50},${r() * 0.15})`; g.fillRect(r() * 256, r() * 1024, 2 + r() * 20, 1 + r() * 2); }
  for (let i = 0; i < 110; i++) { const y = r() * 1024, x = r() * 256, w = 10 + r() * 60, h = 1.5 + r() * 4; g.fillStyle = `rgba(20,18,16,${0.5 + r() * 0.5})`; g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 14; i++) { const y = r() * 1024, x = r() * 256; g.fillStyle = 'rgba(25,22,20,0.85)'; g.beginPath(); g.moveTo(x - 18, y); g.quadraticCurveTo(x, y - 14, x + 18, y); g.quadraticCurveTo(x, y + 6, x - 18, y); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

function birchGeometry(seed, H = 7) {
  const r = rng(seed);
  const bark = [], snow = [];
  const grow = (p0, dir, len, rad, depth) => {
    const pts = [p0.clone()];
    let p = p0.clone(), d = dir.clone();
    for (let i = 1; i <= 4; i++) { d.add(new THREE.Vector3((r() - 0.5) * 0.35, (r() - 0.5) * 0.1, (r() - 0.5) * 0.35)).normalize(); p = p.clone().addScaledVector(d, len / 4); pts.push(p); }
    bark.push(taperTube(pts, (t) => rad * (1 - t * 0.7), depth > 1 ? 10 : 6, depth > 1 ? 9 : 5));
    // snow lying on top of the limb
    if (depth <= 2 && rad > 0.012) {
      const sp = pts.map((q, i) => q.clone().add(new THREE.Vector3(0, rad * (0.85 - i * 0.12), 0)));
      const sg = taperTube(sp, (t) => rad * 0.75 * (1 - t * 0.85), 8, 6); sg.scale(1, 1, 1); snow.push(sg);
    }
    if (depth <= 0) return;
    const n = depth > 2 ? 4 : 3;
    for (let k = 0; k < n; k++) {
      const t = 0.35 + (k / n) * 0.6 + r() * 0.08;
      const c = new THREE.CatmullRomCurve3(pts).getPointAt(Math.min(1, t));
      const a = r() * Math.PI * 2;
      const nd = new THREE.Vector3(Math.cos(a), 0.55 + r() * 0.6, Math.sin(a)).normalize().lerp(dir, 0.3).normalize();
      grow(c, nd, len * (0.45 + r() * 0.2), rad * 0.5, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, 1, 0), H, H * 0.022, 3);
  return { bark: merge(bark), snow: merge(snow) };
}


// the height a flying thing of half-width a must stay above at (x, z): the highest point at which any
// nearby tree's canopy (a cone from its base radius to its tip) comes within a of that spot
function makeClearance(trees) {
  const C = 6, grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const t of trees) { const i = Math.floor(t.x / C), j = Math.floor(t.z / C); const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t); }
  return (x, z, a = 1) => {
    let top = -1e9; const i0 = Math.floor(x / C), j0 = Math.floor(z / C), n = Math.ceil((a + 4) / C);
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const list = grid.get(key(i, j)); if (!list) continue;
      for (const t of list) { const d = Math.hypot(x - t.x, z - t.z) - a; if (d >= t.r) continue; top = Math.max(top, t.y + t.h * (1 - Math.max(0, d) / t.r)); }
    }
    return top;
  };
}

export function buildForest(M, { clear = [], quality = 1 } = {}) {
  const group = new THREE.Group();
  const r = rng(2024);
  const firMats = [];
  // three hero fir variants, built small and scaled up per instance
  const needle = new THREE.Color(0.05, 0.13, 0.07);
  const firOpt = (seed, i) => ({ height: 2.2, radius: 0.8 + i * 0.06, seed, twigLen: 0.16, density: 0.5 * quality, needleColor: needle, barkMat: M.bark, snow: 0.95, shadows: true });
  // same seed and parameters, so needles and cards sit on identical twig layouts
  // with the sculpted fir model loaded, every fir near the lane is that model (instanced, two levels
  // of detail); otherwise the code-built needle firs below
  const useModel = !!(MODELS.fir0 && MODELS.fir1);
  const variants = useModel ? [] : [11, 23, 37].map((seed, i) => buildFir({ ...firOpt(seed, i), cards: true }));
  const variantsNear = useModel ? [] : [11, 23, 37].map((seed, i) => buildFir({ ...firOpt(seed, i), needlePairs: 10 }));
  const nearList = [], bgList = [];
  variantsNear.forEach((v) => v.group.traverse((o) => { if (o.isInstancedMesh) o.castShadow = false; }));
  // snow lying in clumps on the upper side of the branch tips (shared by every clone of a variant)
  const puff = (() => { const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y > 0 ? y * 0.7 : y * 0.35); const k = 1 + 0.3 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3) * Math.sin(p.getZ(i) * 4.3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
  const snowMat = M.snowSoft;
  [variants, variantsNear].forEach((vs) => vs.forEach((v, vi) => {
    const rr = rng(300 + vi);
    const tips = v.tips.filter(() => rr() < 0.45);
    const im = new THREE.InstancedMesh(puff, snowMat, tips.length);
    const o = new THREE.Object3D(); let k = 0;
    for (const tp of tips) {
      const s = 0.028 + rr() * 0.03;
      o.position.copy(tp.pos).addScaledVector(tp.out, -0.04 - rr() * 0.1).add(new THREE.Vector3(0, 0.018, 0));
      o.rotation.set((rr() - 0.5) * 0.5, rr() * 6.28, (rr() - 0.5) * 0.5); o.scale.set(s * (1.2 + rr() * 0.8), s * (0.6 + rr() * 0.4), s * (0.9 + rr() * 0.5)); o.updateMatrix(); im.setMatrixAt(k++, o.matrix);
    }
    im.count = k; im.castShadow = false; im.receiveShadow = true;
    v.group.add(im);
  }));
  const blocked = (x, z, pad = 0) => {
    for (const c of clear) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
    if (Math.abs(streamDist(x, z)) < 4.5) return true;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 19 && z > PLAZA.z - 12) return true;
    return false;
  };
  const placed = [];
  const firs = [];
  const tryPlace = (x, z, minGap) => { for (const p of placed) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < minGap * minGap) return false; placed.push([x, z]); return true; };

  // near firs: mixed ages and builds (saplings, mature trees, a few old giants), leaning a little,
  // gathered in stands with clearings between them rather than spread evenly
  const NC = new Noise(4242);
  const stand = (x, z) => NC.fbm(x * 0.045, z * 0.045, 2);
  let nFir = 0;
  for (let i = 0; i < 1800 && nFir < Math.round(78 * LANE_S * quality); i++) {
    const z = 12 - r() * (WORK_Z - 12) * -1.03;
    const x = (r() - 0.5) * 60;
    const [u, d] = nearest(x, z);
    const ad = Math.abs(d);
    if (ad > 24 || blocked(x, z)) continue;
    if (u > 0.93) continue;
    const dn = stand(x, z);
    if (dn < -0.32 && r() < 0.8) continue;                       // a clearing
    const kind = r();
    const age = kind < 0.22 ? 0.42 + r() * 0.22 : kind > 0.92 ? 1.3 + r() * 0.15 : 1;
    const s = (2.2 + r() * 2.2 + Math.min(1.5, ad * 0.08)) * age;
    if (ad < 2.6 + s * 0.75) continue;
    if (!tryPlace(x, z, (1.2 + s * 0.7) * (dn > 0.25 ? 0.82 : 1))) continue;
    if (useModel) { nearList.push({ x, y: heightAt(x, z) - 0.15, z, ry: r() * Math.PI * 2, h: s * 2.5 * (0.9 + r() * 0.22) * (age > 1.2 ? 1.12 : 1), w: s * 2.5 * (0.78 + r() * 0.38), lx: (r() - 0.5) * 0.07, lz: (r() - 0.5) * 0.07, snow: r() }); nFir++; continue; }
    const v = variants[i % 3];
    const t = v.group.clone();
    const tn = variantsNear[i % 3].group.clone();
    t.scale.set(s * (0.95 + r() * 0.1), s, s * (0.95 + r() * 0.1));
    t.rotation.y = r() * Math.PI * 2;
    t.position.set(x, heightAt(x, z) - 0.25, z);
    tn.position.copy(t.position); tn.rotation.copy(t.rotation); tn.scale.copy(t.scale); tn.visible = false;
    t.userData.near = tn;
    group.add(t, tn);
    firs.push(t);
    nFir++;
  }
  // background pines (instanced)
  const pine = snowyPineGeometry(5, 7, 2.3);
  const nP = Math.round(1100 * LANE_S * quality);
  const pineGreen = new THREE.MeshStandardMaterial({ color: 0x14301d, roughness: 0.85, normalMap: M.tex.fur.normalMap, normalScale: new THREE.Vector2(2, 2) });
  const pineSnow = new THREE.MeshStandardMaterial({ ...M.rep(M.tex.crust, 0.3, 0.3), color: 0xf4f7ff });
  const ig = null, is = null, pineM = [];
  const o = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < nP * 6 && k + bgList.length < nP; i++) {
    const z = 40 - r() * (40 - WORK_Z + 85), x = (r() - 0.5) * 220;
    const [u, d] = nearest(x, z);
    const ad = Math.abs(d);
    if (ad < 20 + (u > 0.9 ? 6 : 0) || blocked(x, z, 2)) continue;
    if (!tryPlace(x, z, 2.2)) continue;
    if (stand(x, z) < -0.38 && r() < 0.6) continue;                // clearings out here too
    const s = (0.8 + r() * 0.9 + Math.min(1, ad / 80)) * (r() < 0.15 ? 0.6 : 1);
    const wr = 0.8 + r() * 0.35;
    if (useModel && ad < 36) { bgList.push({ x, y: heightAt(x, z) - 0.3, z, ry: r() * 6.28, h: s * 6.6 * (0.9 + r() * 0.3), w: s * 6.6 * wr, lx: (r() - 0.5) * 0.06, lz: (r() - 0.5) * 0.06, snow: r() }); continue; }
    o.position.set(x, heightAt(x, z) - 0.3, z); o.rotation.set((r() - 0.5) * 0.05, r() * 6.28, (r() - 0.5) * 0.05); o.scale.set(s * wr, s * (0.85 + r() * 0.4), s * wr); o.updateMatrix();
    pineM.push(o.matrix.clone()); k++;
  }
  // the background pines in 30 m chunks along the lane, each its own instanced mesh, so whole chunks
  // behind you or out of view are culled instead of drawing every pine every frame
  const chunks = new Map();
  for (const m of pineM) { const z = m.elements[14], key = Math.floor((40 - z) / 30); if (!chunks.has(key)) chunks.set(key, []); chunks.get(key).push(m); }
  for (const list of chunks.values()) {
    const cg = new THREE.InstancedMesh(pine.green, pineGreen, list.length), cs = new THREE.InstancedMesh(pine.snow, pineSnow, list.length);
    list.forEach((m, i) => { cg.setMatrixAt(i, m); cs.setMatrixAt(i, m); });
    for (const im of [cg, cs]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); }
  }
  void ig; void is;

  // every tree's footprint (base, height, canopy radius at the base, a cone), in a 6 m grid, so
  // things flying over the forest (Santa's sleigh) can keep clear of the canopies
  const trees = [];
  for (const m of pineM) { const e = m.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]); trees.push({ x: e[12], z: e[14], y: e[13], h: 7 * sy, r: 2.3 * sx }); }
  // birches
  const bt = birchBark(); bt.repeat.set(1, 3);
  const birchMat = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.75, normalMap: M.tex.bark.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) });
  for (let i = 0, n = 0; i < 600 && n < 13; i++) {
    const z = 6 - r() * 120 * LANE_S, x = (r() - 0.5) * 30;
    const [, d] = nearest(x, z);
    if (Math.abs(d) < 3.2 || Math.abs(d) > 11 || blocked(x, z)) continue;
    if (!tryPlace(x, z, 3)) continue;
    const bg = birchGeometry(100 + i, 6 + r() * 3);
    const b = new THREE.Group();
    b.add(mesh(bg.bark, birchMat)); b.add(mesh(bg.snow, M.snowSoft));
    b.position.set(x, heightAt(x, z), z); b.rotation.y = r() * 6.28;
    group.add(b); n++; trees.push({ x, z, y: b.position.y, h: 9, r: 2.2 });
  }
  if (useModel) {
    // the sculpted fir: full detail within 34 m, the lighter version beyond and for the second row
    const A = staticMesh(MODELS.fir0), B = staticMesh(MODELS.fir1);
    A.geometry.computeBoundingBox(); const bbx = A.geometry.boundingBox, fr = Math.max(bbx.max.x, -bbx.min.x, bbx.max.z, -bbx.min.z);
    for (const t of nearList.concat(bgList)) trees.push({ x: t.x, z: t.z, y: t.y, h: t.h, r: fr * t.w });
    const mat = A.material; mat.envMapIntensity = 0.8;
    // the model's 2048 px atlas goes soft when a fir fills a 4K frame: fine grain on top, needles
    // and granular snow crust as a bump in metres, each octave fading before it could shimmer
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP;
float fdH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fdN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fdH(i), fdH(i + vec3(1, 0, 0)), f.x), mix(fdH(i + vec3(0, 1, 0)), fdH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(fdH(i + vec3(0, 0, 1)), fdH(i + vec3(1, 0, 1)), f.x), mix(fdH(i + vec3(0, 1, 1)), fdH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float sn = smoothstep(0.3, 0.55, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));
    float s = max(length(dFdx(vOP)), length(dFdy(vOP)));
    const float F1 = 150.0, F2 = 430.0;
    float k1 = clamp(1.5 - 2.5 * s * F1, 0.0, 1.0), k2 = clamp(1.5 - 2.5 * s * F2, 0.0, 1.0);
    vec3 q = mix(vOP * vec3(1.0, 0.45, 1.0), vOP, sn);     // needles: streaks along the twigs; snow: grains
    float H = (fdN(q * F1) - 0.5) * k1 + (fdN(q * F2 + 7.1) - 0.5) * 0.55 * k2;
    vec3 vp = -vViewPosition, dpx = dFdx(vp), dpy = dFdy(vp);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
    float det = dot(dpx, r1);
    if (abs(det) > 1e-14 && k1 > 0.0) normal = normalize(normal - (dFdx(H) * r1 + dFdy(H) * r2) / det * mix(0.0022, 0.0035, sn));
    diffuseColor.rgb *= 1.0 + H * mix(0.22, 0.08, sn);
  }`);
    };
    mat.customProgramCacheKey = () => 'firDetail';
    const lod0 = new THREE.InstancedMesh(A.geometry, mat, nearList.length), lod1 = new THREE.InstancedMesh(B.geometry, mat, nearList.length);
    const bg = new THREE.InstancedMesh(B.geometry, mat, Math.max(1, bgList.length));
    const tint = new THREE.Color(), mats = [];
    const put = (im, list, castShadow) => {
      // tint: some trees carry more snow (lighter), some have shed it (darker green)
      list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.lx || 0, t.ry, t.lz || 0); o.scale.set(t.w, t.h, t.w); o.updateMatrix(); im.setMatrixAt(i, o.matrix); mats[i] = o.matrix.clone(); const sn = t.snow ?? r(); const k = 0.74 + sn * 0.34; im.setColorAt(i, tint.setRGB(k * (0.97 + sn * 0.05), k * (1.0 - sn * 0.01), k * (0.96 + sn * 0.08))); });
      im.count = list.length; im.castShadow = castShadow; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; group.add(im);
    };
    put(bg, bgList, false);
    const nearM = []; put(lod1, nearList, true); nearList.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.lx || 0, t.ry, t.lz || 0); o.scale.set(t.w, t.h, t.w); o.updateMatrix(); nearM[i] = o.matrix.clone(); });
    put(lod0, nearList, true);
    // three levels, each holding only the trees drawn at it (count set per change), so nothing hidden is
    // processed: full detail within 26 m, the lighter fir to 75 m, the old snowy-pine stand-in beyond,
    // where the fog has them; the second-row firs use the last two
    const all = nearList.map((t, i) => ({ p: new THREE.Vector3(t.x, t.y, t.z), m: nearM[i], c: new THREE.Color(), near: true }));
    all.forEach((a, i) => lod1.getColorAt(i, a.c));
    bgList.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.lx || 0, t.ry, t.lz || 0); o.scale.set(t.w, t.h, t.w); o.updateMatrix(); const c = new THREE.Color(); bg.getColorAt(i, c); all.push({ p: new THREE.Vector3(t.x, t.y, t.z), m: o.matrix.clone(), c, near: false }); });
    // the stand-in pine is 7 units tall: scale it to each fir's height
    const standM = all.map((a) => { const e = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); a.m.decompose(e, q, sc); return new THREE.Matrix4().compose(e, q, new THREE.Vector3(sc.x * 0.33 / 2.3, sc.y / 7, sc.z * 0.33 / 2.3)); });
    const sg = new THREE.InstancedMesh(pine.green, pineGreen, all.length), ss = new THREE.InstancedMesh(pine.snow, pineSnow, all.length);
    sg.receiveShadow = ss.receiveShadow = true; group.add(sg, ss);
    lod1.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bg.count = 0; bg.visible = false;
    const lod1b = new THREE.InstancedMesh(B.geometry, mat, all.length); lod1b.castShadow = false; lod1b.receiveShadow = true; group.add(lod1b);
    let lastKey = '';
    const updateLOD = (cam) => {
      let key = '';
      for (const a of all) { const d = a.p.distanceTo(cam); key += d < 26 && a.near ? '2' : d < 75 ? '1' : '0'; }
      if (key === lastKey) return; lastKey = key;
      let n0 = 0, n1 = 0, nb = 0, nf = 0;
      for (let i = 0; i < all.length; i++) {
        const a = all[i], k = key[i];
        if (k === '2') { lod0.setMatrixAt(n0, a.m); lod0.setColorAt(n0++, a.c); }
        else if (k === '1' && a.near) { lod1.setMatrixAt(n1, a.m); lod1.setColorAt(n1++, a.c); }
        else if (k === '1') { lod1b.setMatrixAt(nb, a.m); lod1b.setColorAt(nb++, a.c); }
        else { sg.setMatrixAt(nf, standM[i]); ss.setMatrixAt(nf++, standM[i]); }
      }
      lod0.count = n0; lod1.count = n1; lod1b.count = nb; sg.count = ss.count = nf;
      for (const im of [lod0, lod1, lod1b, sg, ss]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); }
    };
    return { group, variants, firMats, updateLOD, clearance: makeClearance(trees) };
  }
  // distance LOD: beyond LOD_FAR a needle fir swaps to a snowy pine stand-in (fog hides the change)
  const LOD_FAR = 32, LOD_NEAR = 8;
  const standG = new THREE.InstancedMesh(pine.green, pineGreen, firs.length), standS = new THREE.InstancedMesh(pine.snow, pineSnow, firs.length);
  standG.castShadow = standS.castShadow = true; standG.receiveShadow = standS.receiveShadow = true;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const firMatrix = firs.map((f) => { o.position.copy(f.position); o.rotation.copy(f.rotation); const sc = f.scale.y / 2.6; o.scale.set(sc * 1.25, sc * 1.05, sc * 1.25); o.updateMatrix(); return o.matrix.clone(); });
  group.add(standG, standS);
  let lastKey = '';
  const updateLOD = (cam) => {
    let key = '';
    firs.forEach((f) => { const d = f.position.distanceTo(cam); key += d < LOD_NEAR ? '2' : d < LOD_FAR ? '1' : '0'; });
    if (key === lastKey) return; lastKey = key;
    firs.forEach((f, i) => { const k = key[i]; f.visible = k === '1'; f.userData.near.visible = k === '2'; standG.setMatrixAt(i, k !== '0' ? hidden : firMatrix[i]); standS.setMatrixAt(i, k !== '0' ? hidden : firMatrix[i]); });
    standG.instanceMatrix.needsUpdate = standS.instanceMatrix.needsUpdate = true;
    standG.computeBoundingSphere(); standS.computeBoundingSphere();
  };
  return { group, variants, firMats, updateLOD, clearance: makeClearance(trees) };
}
