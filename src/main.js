// North Pole Lane: scroll to walk a snowy lane at night toward Santa's workshop, carrying a lantern.
// The pointer aims the lantern's beam; candles, lights, a snowman, reindeer and more respond when
// it finds them. Pure Three.js: every mesh, texture and shader is generated in code.
import * as THREE from 'three';
import { setAnisotropy } from './textures.js';
import { makeMaterials } from './materials.js';
import { Post } from './post.js';
import { buildGround, GROUND_RECT, streamDist, snowGroundMaterial, frameAt, besidePath, heightAt, pathY, nearest, LEN, PLAZA, WORK_Z, STREAM_U, NPOOLS, curve, RINK, TRAIN_SPOT, QUIET } from './terrain.js';
import { buildSky, MOON_DIR, HORIZON } from './sky.js';
import { buildMountains } from './mountains.js';
import { buildForest } from './forest.js';
import { buildCarriedLantern, glowSprite, makeBow } from './lantern.js';
import { Reactor } from './react.js';
import { makeSnowfall } from './snowfall.js';
import { buildGate, buildStakeLanterns, buildStringLights, buildSnowman, buildLampPost, buildMailbox, buildGifts, buildNorthPole, makeWreath, present } from './props.js';
import { buildPen, buildBridge, bridgeLift, BRIDGE_HALF, buildSleigh } from './props2.js';
import { buildNutcracker } from './creatures.js';
import { buildWorkshop } from './workshop.js';
import { buildInterior } from './interior.js';
import { Magic, GOLD, WHITE, WARM, RED, GREEN } from './magic.js';
import { setupShows, defineShows } from './shows.js';
import { LiveSound } from './audio.js';
import { buildHero } from './hero.js';
import { buildGingerbreadBench, buildCocoa, buildRunningElf, buildPathPlants, buildMist, buildSkater } from './props3.js';
import { buildSnowQueen } from './queen.js';
import { makeMaterials as pinewoodMaterials } from './pinewood/materials.js';
import { portalMaterial, GB as PGB, RB as PRB, planesB } from './pinewood/portal.js';
import { labelTextures, setAnisotropy as pwAniso } from './pinewood/textures.js';
import { buildFir, dressTree, facetedStar } from './tree.js';
import { smooth, clamp, lerp } from './util.js';
import { mesh, V } from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadCharacters, MODELS } from './characters.js';
import { buildSantaFlight } from './flyer.js';
import { buildGingerland, buildRink, wonderShows } from './wonder.js';
import { buildChoir, buildWishTree, stageShows } from './stage.js';
import { buildMarket, marketShow } from './market.js';
import { buildTrain, buildMachine, festivalShows } from './festival.js';

const params = new URLSearchParams(location.search);
const REVIEW = params.has('review');
const Q = parseFloat(params.get('q') || '1');
const status = document.getElementById('status');
const say = (s) => { if (status) status.textContent = s; };

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const dpr = REVIEW ? 1 : Math.min(window.devicePixelRatio, parseFloat(params.get('dpr') || '2'));
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = parseFloat(params.get('exposure') || '1.25');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
setAnisotropy(renderer.capabilities.getMaxAnisotropy());

let W, H, rt, rtP, post;
function makeTargets() {
  const s = renderer.getDrawingBufferSize(new THREE.Vector2()); W = s.x; H = s.y;
  if (rt) { rt.dispose(); }
  const dt = new THREE.DepthTexture(W, H); dt.type = THREE.UnsignedIntType;
  // at high pixel ratios the extra pixels already anti-alias, so 2x MSAA is enough
  const msaa = renderer.getPixelRatio() >= 1.5 ? 2 : 4;
  rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa, depthTexture: dt });
  if (rtP) rtP.dispose();
  const dtp = new THREE.DepthTexture(W, H); dtp.type = THREE.UnsignedIntType;
  rtP = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa, depthTexture: dtp });
  post = new Post(renderer, W, H);
  post.bloom.strength = 0.55; post.bloom.radius = 0.55; post.bloom.threshold = 1.05;
  post.grade.material.uniforms.uVig.value = 0.55; post.grade.material.uniforms.uGrain.value = 0.06; post.grade.material.uniforms.uCA.value = 0.004;
}
makeTargets();

// ---------------------------------------------------------------- scene
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(HORIZON.clone().multiplyScalar(0.7), 0.0115);
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.03, 2800);
scene.add(camera);

say('Generating textures…');
await new Promise((r) => setTimeout(r, 20));
const M = makeMaterials(Q);
const reactor = new Reactor();
const pools = [];
const ctx = { M, scene, reactor, anim: [], lights: [], pools, camera };
ctx.snowSparkle = snowGroundMaterial(M, { prints: false });

say('Shaping the lane…');
await new Promise((r) => setTimeout(r, 20));
const groundMat = snowGroundMaterial(M, { prints: true });
const ST = { gate: 0.05, wonder: 0.17, snowman: 0.2, train: TRAIN_SPOT.u, pen: 0.31, ginger: 0.378, choir: 0.488, lamps: 0.515, mail: 0.565, cocoa: 0.592, nut: 0.62, gifts: 0.68, wish: 0.718, sleigh: 0.755, machine: 0.835 };
// the Christmas market's chalets, round the cocoa cauldron: [u, metres right, what it sells, turn]
const MARKET = [[0.55, 7.2, 'ornaments', 0.32], [0.571, 7.7, 'sweets', 0.14], [0.592, 7.9, 'cocoa', 0.0], [0.613, 7.5, 'toys', -0.18]];
for (const su of Object.values(ST).concat([STREAM_U, 0.9, 0.925], MARKET.map((m) => m[0]))) QUIET.push(su);
const ground = buildGround(M, { res: Q });
ground.material = groundMat;
scene.add(ground);
const { sky, mat: skyMat } = buildSky();
scene.add(sky);
// the land beyond the forest: foothills and a snow range, as geometry with its own haze
// the ring carries on from the lane's ground, except the frozen stream's channel, which fills in
// with snow over the first 40 m past the ground's edge
const ringGround = (x, z) => {
  const R = GROUND_RECT, ex = Math.max(R.x0 - x, x - R.x1, 0), ez = Math.max(R.z0 - z, z - R.z1, 0), e = Math.hypot(ex, ez);
  return heightAt(x, z) + (e > 0 ? smooth(4.2, 1.4, Math.abs(streamDist(x, z))) * 1.15 * smooth(0, 40, e) : 0);
};
const mountains = buildMountains({ renderer, center: V(0, 0, (14 + WORK_Z) / 2), haze: HORIZON.clone().multiplyScalar(0.82), moonDir: MOON_DIR, ground: ringGround, rect: GROUND_RECT, forestRect: { x0: -104, x1: 104, z0: WORK_Z - 40, z1: 70 }, quality: Q });
scene.add(mountains.mesh);

// environment for reflections: a dim night dome with warm windows low on the horizon
{
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.07, 0.13), side: THREE.BackSide })));
  const add = (c, pos, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 8), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(pos); env.add(m); };
  add(new THREE.Color(3, 1.8, 0.8), V(-6, 0.5, -6), 1.2); add(new THREE.Color(2.5, 1.5, 0.7), V(7, 0.2, -3), 0.9); add(new THREE.Color(0.8, 0.9, 1.2), V(4, 4, -8), 1.6);
  add(new THREE.Color(0.35, 0.38, 0.45), V(0, -9, 0), 6);
  scene.environment = pm.fromScene(env, 0.04).texture;
  scene.environmentIntensity = 0.55;
  window.__env = scene.environment;
}

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight(0x4a5f96, 0x2a3348, 0.55); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xa9bdf0, 0.75);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.autoUpdate = false;
const SB = 30; Object.assign(moon.shadow.camera, { left: -SB, right: SB, top: SB, bottom: -SB, near: 1, far: 220 });
moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.04; moon.shadow.radius = 3;
scene.add(moon, moon.target);

// the carried lantern
const lantern = buildCarriedLantern(M);
lantern.root.position.set(0.5, 0.0, -1.0);
// the lantern is drawn in its own overlay scene so its own candle can light it gently
// (the world lights would sit centimetres from the brass and blow it out)
const lanternScene = new THREE.Scene(); lanternScene.environment = window.__env; lanternScene.environmentIntensity = 0.8;
const holder = new THREE.Group(); holder.matrixAutoUpdate = false; lanternScene.add(holder);
holder.add(lantern.root);
const inner = new THREE.PointLight(0xffa860, 0.035, 0.6, 2); lantern.flamePos.add(inner);
const outerL = new THREE.PointLight(0xffa860, 0.5, 3, 2); outerL.position.set(-0.25, 0.1, 0.35); lantern.root.add(outerL);
lanternScene.add(new THREE.HemisphereLight(0x5a6c9a, 0x403028, 0.35));
const moonL = new THREE.DirectionalLight(0xa9bdf0, 0.5); lanternScene.add(moonL, moonL.target);
const spot = new THREE.SpotLight(0xffb470, 34, 34, 0.5, 0.85, 1.7);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 18; spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; spot.shadow.radius = 4;
scene.add(spot, spot.target);
const fill = new THREE.PointLight(0xff9a50, 2.2, 10, 2); scene.add(fill);

// ---------------------------------------------------------------- the lane, station by station
say('Bringing in the models…');
await loadCharacters('./assets/', REVIEW ? { boy: 'boy', elfHd: 'elf_hd' } : {}).catch((e) => console.warn('models unavailable, using the built ones', e));
say('Planting the forest…');
await new Promise((r) => setTimeout(r, 20));
const at = (u, side) => besidePath(u, side);
const POLE = V(-3.0, 0, PLAZA.z + 2.0); POLE.y = heightAt(POLE.x, POLE.z);
const TREE = V(9.0, 0, PLAZA.z - 5.0); TREE.y = heightAt(TREE.x, TREE.z);
const WORK = V(0, 0, WORK_Z);
const clear = [
  { ...at(ST.train, -5.8), r: 5.2 }, { ...at(ST.machine, 7.2), r: 5.6 },
  { ...at(ST.gate, 0), r: 8.8 }, { ...at(ST.wonder, 8.5), r: 6.8 }, { x: RINK.x, y: 0, z: RINK.z, r: 8.6 }, { ...at(ST.choir, -7.5), r: 7.5 }, ...MARKET.map(([u, sd]) => ({ ...at(u, sd), r: 3.6 })), { ...at(0.535, 4.6), r: 2.2 }, { ...at(ST.wish, 6.5), r: 6 }, { ...at(ST.snowman, -3.2), r: 3 }, { ...at(ST.pen, 7.2), r: 7 }, { ...at(ST.mail, -2.6), r: 2.5 },
  { ...at(ST.gifts, 3.2), r: 3.5 }, { ...at(ST.ginger, -2.8), r: 2.6 }, { ...at(ST.cocoa, 3.4), r: 3 }, { ...at(ST.sleigh, -4.2), r: 4.5 }, { ...at(ST.lamps, 2.2), r: 2 }, { ...at(ST.lamps, -2.2), r: 2 },
];
const forest = buildForest(M, { clear, quality: Q });
scene.add(forest.group);

say('Building the lane…');
await new Promise((r) => setTimeout(r, 20));
const grab = (fn) => { const n0 = reactor.items.length; const out = fn(); return { out, items: reactor.items.slice(n0) }; };
const SG = {};
SG.gate = grab(() => buildGate(ctx, ST.gate));
// lantern stakes: alternate sides every ~7 m, skipping the bridge and the plaza
const stakes = [];
for (let d = 12, i = 0; d < LEN * 0.83; d += 7, i++) {
  const u = d / LEN;
  if (Math.abs(u - STREAM_U) * LEN < 8) continue;
  if (Object.values(ST).some((su) => Math.abs(u - su) * LEN < 4)) continue;
  stakes.push([u, (i % 2 ? 1 : -1) * 1.75, i + 1]);
}
buildStakeLanterns(ctx, stakes);
SG.lights = grab(() => buildStringLights(ctx, 0.1, 0.26, 6, [{ ...at(ST.train, TRAIN_SPOT.side), r: 5 }]));
SG.snowman = grab(() => buildSnowman(ctx, ST.snowman, -3.2));
SG.pen = grab(() => buildPen(ctx, ST.pen, 7.2));
SG.bridge = grab(() => buildBridge(ctx));
SG.lamps = grab(() => [buildLampPost(ctx, ST.lamps, 2.0), buildLampPost(ctx, ST.lamps, -2.0)]);
SG.mail = grab(() => buildMailbox(ctx, ST.mail, -2.4));
SG.nut = grab(() => [-1, 1].map((sx) => { const p = at(ST.nut, sx * 2.25); const f = frameAt(ST.nut); return buildNutcracker(ctx, p, Math.atan2(f.t.x, f.t.z) + Math.PI + sx * -0.5, sx > 0 ? 1 : 2); }));
SG.gifts = grab(() => buildGifts(ctx, ST.gifts, 3.0));
SG.sleigh = grab(() => buildSleigh(ctx, ST.sleigh, -4.0));
SG.pole = grab(() => buildNorthPole(ctx, POLE));
SG.ginger = grab(() => buildGingerbreadBench(ctx, ST.ginger, -2.7));
SG.cocoa = grab(() => buildCocoa(ctx, ST.cocoa, 3.4));
SG.train = MODELS.train ? grab(() => buildTrain(ctx, ST.train, -5.8)) : null;
SG.machine = MODELS.machine ? grab(() => buildMachine(ctx, ST.machine, 7.2)) : null;
SG.wonder = MODELS.gingerHouse ? grab(() => buildGingerland(ctx, ST.wonder, 8.5)) : null;
buildPathPlants(ctx, Object.values(ST).concat([STREAM_U]));
const mist = buildMist(); scene.add(mist.points);
const runner = buildRunningElf(ctx); ctx.lights.push(runner.light);
// the film's main character (only made for the film and review pages)
const hero = new URLSearchParams(location.search).has('review') ? buildHero(ctx) : null; if (hero) { ctx.lights.push(hero.light); hero.root.userData.noBake = true; }
// the film's own lamps: a key to shape a face or a sleigh, and a cooler rim from behind (see applyFilmCam)
const filmLamps = [0, 1].map(() => { const L = new THREE.PointLight(0xffc890, 0, 14, 2); L.userData.dynamic = true; L.userData.key = true; if (hero) ctx.lights.push(L); return L; });
// the great tree on the plaza
say('Dressing the great tree…');
await new Promise((r) => setTimeout(r, 20));
const firOpts = { height: 10.5, radius: 3.6, seed: 31, twigLen: 0.62, density: 1.1 * Q, barkMat: M.bark, needleColor: new THREE.Color(0.025, 0.088, 0.056), lightCount: 520, lightTurns: 17, snow: 0.38 };
const tree = buildFir({ ...firOpts, needlePairs: 6 });
tree.group.position.copy(TREE); scene.add(tree.group);
// far version: identical twig placement, needle cards instead of needles
const treeFar = buildFir({ ...firOpts, cards: true });
treeFar.group.position.copy(TREE); scene.add(treeFar.group);
treeFar.needleGlow = treeFar.needleGlow;
for (const tg of [tree.group, treeFar.group]) tg.traverse((o) => { if (o.isInstancedMesh) o.castShadow = false; else if (o.isMesh && o.geometry.type === 'ConeGeometry') o.castShadow = true; });
const beadMat = new THREE.MeshPhysicalMaterial({ color: 0xe8c06a, metalness: 1, roughness: 0.2, clearcoat: 1 });
const dressed = dressTree(tree, { seed: 9, count: 170, size: 0.21, bulbSize: 0.024, icicles: 12, glow: 0.6, materials: [M.baubleRed, M.baubleGold, M.baubleSilver, M.baubleRed, M.baubleGold, M.baubleMatte], bulbColor: new THREE.Color(5.5, 3.3, 1.4), drops: 0, stars: 12, cones: 8, garland: 6, beadSize: 0.03, beadMat });
dressed.group.position.copy(TREE); scene.add(dressed.group);
const starMat = new THREE.MeshPhysicalMaterial({ color: 0xe8b85c, metalness: 1, roughness: 0.14, clearcoat: 1, emissive: new THREE.Color(1, 0.75, 0.35), emissiveIntensity: 0.2 });
const star = mesh(facetedStar(0.62, 0.26, 0.16), starMat); star.position.copy(TREE).add(V(0, tree.y1 + 0.38, 0)); scene.add(star);
// velvet ribbon spiralling down the tree, and a velvet skirt with gold trim at its foot
{
  // wired satin ribbon in swags: each tier hangs in scallops between bows, dipping into the boughs;
  // the ribbon's width lies along the slope of the tree, with gold wired edges
  const ribTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const gx = c.getContext('2d');
    const gr = gx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#d8a84a'); gr.addColorStop(0.06, '#f4d27a'); gr.addColorStop(0.1, '#7a0c14'); gr.addColorStop(0.5, '#a3141e'); gr.addColorStop(0.9, '#7a0c14'); gr.addColorStop(0.94, '#f4d27a'); gr.addColorStop(1, '#d8a84a');
    gx.fillStyle = gr; gx.fillRect(0, 0, 64, 256); for (let i = 0; i < 300; i++) { gx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; gx.fillRect(Math.random() * 64, 30 + Math.random() * 196, 64, 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  // ribbon and bows sit among 520 bulbs: they take the tree's glow (the colour the finale animates)
  // on their own colour, or they read black against the lit needles
  const bulbLit = (mat, k) => { const m = mat.clone(); m.onBeforeCompile = (sh) => { sh.uniforms.uTG = { value: tree.needleGlow };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTG;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uTG * ${k.toFixed(3)};`); };
    m.customProgramCacheKey = () => 'bulbLit' + k + mat.uuid; return m; };
  const ribMat = bulbLit(new THREE.MeshPhysicalMaterial({ map: ribTex, roughness: 0.42, sheen: 1, sheenColor: new THREE.Color(1, 0.55, 0.5), sheenRoughness: 0.25, clearcoat: 0.3, clearcoatRoughness: 0.35, side: THREE.DoubleSide }), 0.22);
  const bowMat = bulbLit(M.velvetRed, 0.22);
  const pos = [], idx = [], uvs = []; const Wd = 0.2, H = tree.y1 - tree.y0;
  const tiers = [0.22, 0.38, 0.54, 0.7];
  const bowsAt = [];
  tiers.forEach((tk, ti) => {
    const yT = tree.y1 - 0.6 - tk * (H - 1.2), nsw = 5 + ti * 2, N = nsw * 28, a0 = ti * 0.7, base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = a0 + i / N * Math.PI * 2, s2 = (i / N * nsw) % 1, dip = Math.sin(Math.PI * s2);
      const y = yT - dip * (0.28 + tk * 0.35) + Math.sin(a * 2 + ti) * 0.12;
      const rr = tree.surf(y, a) * (1.0 - dip * 0.08) + 0.05;
      const so = tree.surf(y - 0.5, a) - tree.surf(y + 0.5, a);               // how much the tree widens per metre down
      const wx = Math.cos(a), wz = Math.sin(a), dl = Math.hypot(1, so), h = Wd * 0.5;
      const x = wx * rr, z = wz * rr, ix = wx * so / dl * h, iz = wz * so / dl * h, iy = h / dl;
      pos.push(x - ix, y + iy, z - iz, x + ix, y - iy, z + iz);               // width lies along the tree's slope
      uvs.push(i / N * nsw * 3, 0, i / N * nsw * 3, 1);
      if (i < N) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      if (s2 < 1e-6 && i < N) bowsAt.push(new THREE.Vector3(wx * (tree.surf(y, a) + 0.08), y, wz * (tree.surf(y, a) + 0.08)));
    }
  });
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); rg.setIndex(idx); rg.computeVertexNormals();
  const ribbon = new THREE.Mesh(rg, ribMat); ribbon.position.copy(TREE); ribbon.castShadow = false; ribbon.receiveShadow = true; scene.add(ribbon);
  for (const bp of bowsAt) { const b = makeBow(bowMat, 0.34); b.position.copy(TREE).add(bp); b.lookAt(TREE.clone().add(bp.clone().multiplyScalar(2)).setY(TREE.y + bp.y)); scene.add(b); }
  const skirtG = new THREE.CircleGeometry(2.3, 64, 0, Math.PI * 2); skirtG.rotateX(-Math.PI / 2); const sp = skirtG.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), r0 = Math.hypot(x, z), a = Math.atan2(z, x); sp.setY(i, Math.sin(a * 9) * 0.04 * (r0 / 2.3) + 0.03 - r0 * 0.012); }
  skirtG.computeVertexNormals();
  const skirt = mesh(skirtG, M.velvetRed, false, true); skirt.position.copy(TREE); scene.add(skirt);
  const trim = mesh(new THREE.TorusGeometry(2.3, 0.05, 8, 96).rotateX(Math.PI / 2), M.furWhite, false, true); trim.position.copy(TREE).add(V(0, 0.0, 0)); scene.add(trim);
  const sg = glowSprite(0xffd080, 2.4, 0.0); sg.position.copy(star.position); scene.add(sg); ctx.starGlow = sg;
}
// the bulbs' spill on the boughs, snow and presents: out in front of the tree, not inside it (2 m out at
// 4 m up sat among the needles, and the few nearest burned into a tan hot spot)
const treeLight = new THREE.PointLight(0xffb060, 0, 16, 1.8); treeLight.position.copy(TREE).add(V(0, 3.4, 4.6)); scene.add(treeLight); ctx.lights.push(treeLight);
const treeItemsStart = reactor.items.length;
// the grand finale (the tree's show): a hush, the lights climb the tree from the foot to the top, the
// star ignites, snow thickens, the aurora brightens, fireworks ring the crown and Santa's sleigh
// sweeps over the star. finale.t0 is when it began.
const finale = { t0: -99, dur: 14, CLIMB0: 0.8, CLIMB1: 4.4 };
{
  const bulbs = dressed.bulbs; const base = new THREE.Color(5.5, 3.3, 1.4); const c = new THREE.Color(); const n = bulbs.count;
  const glow0 = tree.needleGlow.clone();
  // each bulb's height up the tree, 0 at the foot to 1 at the top
  const ys = tree.lights.map((p) => p.y), yMin = Math.min(...ys), yMax = Math.max(...ys), hN = ys.map((y) => (y - yMin) / (yMax - yMin));
  const warm = [new THREE.Color(5.5, 3.3, 1.4), new THREE.Color(5.2, 1.2, 0.9), new THREE.Color(5.5, 3.3, 1.4), new THREE.Color(1.6, 4.2, 1.8), new THREE.Color(5.5, 3.3, 1.4), new THREE.Color(1.8, 2.6, 5.5)];
  reactor.add(TREE.clone().add(V(0, 4, 0)), { radius: 3.5, latch: true, rise: 0.7, range: 40, update: (lv, t, it) => {
    const s = t - finale.t0, on = s >= 0 && s < finale.dur;
    if (finale.cold) { if (on && s > finale.CLIMB1) finale.cold = false; else lv = 0; }   // (the film cuts to it still dark)
    if (!on) {
      for (let i = 0; i < n; i++) { const on1 = clamp(lv * 1.5 - (i / n) * 0.5, 0, 1); c.copy(base).multiplyScalar(0.02 + on1 * (0.9 + 0.1 * Math.sin(t * 2 + i))); bulbs.setColorAt(i, c); }
      bulbs.instanceColor.needsUpdate = true; tree.needleGlow.copy(glow0).multiplyScalar(lv); treeFar.needleGlow.copy(glow0).multiplyScalar(lv);
      starMat.emissiveIntensity = 0.2 + lv * 3.5; treeLight.intensity = lv * 14; ctx.starGlow.material.color.setRGB(1, 0.82, 0.5).multiplyScalar(lv * (0.8 + 0.2 * Math.sin(t * 2.3)));
      return;
    }
    it.lit = true; // the tree stays lit after its finale
    const hush = 1 - smooth(0, 0.6, s), front = (s - finale.CLIMB0) / (finale.CLIMB1 - finale.CLIMB0), full = smooth(finale.CLIMB1, finale.CLIMB1 + 0.4, s);
    const party = smooth(finale.CLIMB1, finale.CLIMB1 + 0.6, s) * (1 - smooth(finale.dur - 2.5, finale.dur, s));
    for (let i = 0; i < n; i++) {
      const k = Math.max(lv * hush * 0.9, smooth(hN[i] - 0.05, hN[i] + 0.01, front));
      // a bright crest rides the front as it climbs; after the star, colours chase round the tree
      const crest = Math.exp(-Math.pow((hN[i] - front) * 14, 2)) * (1 - full);
      c.copy(base).lerp(warm[i % 6], party * (0.5 + 0.5 * Math.sin(t * 3 - hN[i] * 9 + i * 0.3))).multiplyScalar(0.02 + k * (0.95 + 0.1 * Math.sin(t * 2 + i)) + crest * 1.4);
      bulbs.setColorAt(i, c);
    }
    bulbs.instanceColor.needsUpdate = true;
    const g = Math.max(lv * hush, clamp(front, 0, 1));
    tree.needleGlow.copy(glow0).multiplyScalar(g); treeFar.needleGlow.copy(glow0).multiplyScalar(g);
    const star = smooth(finale.CLIMB1 - 0.15, finale.CLIMB1 + 0.15, s), pop = Math.exp(-Math.max(0, s - finale.CLIMB1) * 2.2) * star;
    starMat.emissiveIntensity = 0.2 + Math.max(lv * hush, star) * 3.5 + pop * 8;
    treeLight.intensity = 14 * g + pop * 18;
    ctx.starGlow.material.color.setRGB(1, 0.82, 0.5).multiplyScalar(Math.max(lv * hush, star) * (0.8 + 0.2 * Math.sin(t * 2.3)) + pop * 2.5);
  } });
}
// presents under the great tree
{
  const kinds = ['stripes', 'dots', 'plaid', 'stars', 'kraft']; const rib = [M.velvetRed, M.goldLeaf, M.velvetGreen, M.paintWhite];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.3, r = 1.6 + (i % 3) * 0.35;
    const w = 0.35 + (i * 37 % 10) / 25, h = 0.25 + (i * 53 % 10) / 30;
    const p = present(M, w, h, w * 0.9, kinds[i % 5], rib[i % 4], 60 + i);
    const x = TREE.x + Math.cos(a) * r, z = TREE.z + Math.sin(a) * r;
    p.position.set(x, heightAt(x, z) - 0.03, z); p.rotation.y = a * 1.7; scene.add(p);
  }
}
// plaza dressing: lamp posts
buildLampPost(ctx, nearest(0, PLAZA.z + 6)[0], 3.2); buildLampPost(ctx, nearest(0, PLAZA.z + 6)[0], -3.2);
say('Raising the workshop…');
await new Promise((r) => setTimeout(r, 20));
buildWorkshop(ctx, WORK);
say('Furnishing the workshop…');
await new Promise((r) => setTimeout(r, 20));
pwAniso(renderer.capabilities.getMaxAnisotropy());
const PWM = pinewoodMaterials(0.75 * Q);
ctx.pinewood = { M: PWM, portalMaterial, labelTextures };
const inside = buildInterior(ctx, ctx.workshop.group, { ED: ctx.workshop.ED });
// ---------------------------------------------------------------- the snow globe finale
// The globe on Santa's table is a window onto North Pole Lane itself: the scene is drawn again from a
// camera mapped from this room into a sphere of radius GLOBE.R (m) centred over the lane, so the
// whole village sits in miniature inside the glass, snow drifting in front of it. When the globe has
// risen the camera pushes slowly into the glass (dive phase 1); the lens and rim fade to nothing at
// the surface, so on crossing the frame simply is the lane (phase 2), and the camera glides down to
// land exactly on the walk's first view at the entrance, where the walk begins again.
const GLOBE = { C: V(0, 6, -2), R: 32 };
const dive = { phase: 0, t0: 0, endT: -99, P: null, Q0: new THREE.Quaternion(), EQ: new THREE.Quaternion(), E: new THREE.Vector3(), D1: 6.0, D2: 4.6 };
const portalCam = new THREE.PerspectiveCamera(40, 1, 0.05, 2800);
const _gc = new THREE.Vector3(), _gs = new THREE.Vector3(), _gq = new THREE.Quaternion(), _gp = new THREE.Vector3();
// fog over the lane by how high and far away you are: thin from far off, the walk's own fog close in
const laneFog = (pos) => lerp(0.0115, 0.0009, smooth(25, 420, pos.distanceTo(dive.E.lengthSq() ? dive.E : V(0, 1.6, 9))));
// draw the lane (without the room) from a camera, with the outdoor settings, and put the room back
function renderLane(cam, target) {
  const keep = { inside: inside.group.visible, forest: forest.group.visible, fog: scene.fog.density, snowA: snow.uniforms.uAmount.value, hemiI: hemi.intensity, moonI: moon.intensity };
  const hc = hemi.color.clone(), hg = hemi.groundColor.clone(), sc = snow.uniforms.uCam.value.clone();
  inside.group.visible = false; forest.group.visible = !params.has('nf'); forest.updateLOD(cam.position);
  scene.fog.density = laneFog(cam.position); snow.uniforms.uAmount.value = 1; snow.uniforms.uCam.value.copy(cam.position);
  hemi.intensity = 0.55; hemi.color.setHex(0x4a5f96); hemi.groundColor.setHex(0x2a3348); moon.intensity = 0.75;
  sky.position.copy(cam.position); assignLights(cam.position);
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
  inside.group.visible = keep.inside; forest.group.visible = keep.forest; forest.updateLOD(camera.position);
  scene.fog.density = keep.fog; snow.uniforms.uAmount.value = keep.snowA; snow.uniforms.uCam.value.copy(sc);
  hemi.intensity = keep.hemiI; hemi.color.copy(hc); hemi.groundColor.copy(hg); moon.intensity = keep.moonI;
  sky.position.copy(camera.position); assignLights(camera.position);
}
function renderGlobePortal(t) {
  const gl = inside.gift.globe, ud = gl.userData, pm = ud.portalMat.uniforms;
  if (!pm || !gl.visible || !inside.group.visible || dive.phase === 2) return;
  gl.updateWorldMatrix(true, true);
  ud.portal.getWorldPosition(_gc); gl.getWorldScale(_gs); gl.getWorldQuaternion(_gq);
  const s = _gs.x, R = ud.R * s, K = GLOBE.R / R;
  const dS = camera.position.distanceTo(_gc) - R;
  // (the globe is round, so its turn on the table is ignored: the lane inside lines up with the room)
  portalCam.position.copy(camera.position).sub(_gc).multiplyScalar(K).add(GLOBE.C);
  portalCam.quaternion.copy(camera.quaternion);
  // the moment the camera reaches the glass, the dive carries on in the lane itself
  if (dive.phase === 1 && dS < 0.0015 * s) { startInside(); return; }
  if (dS <= 0) { pm.uMode.value = 1; return; }
  portalCam.fov = camera.fov; portalCam.aspect = camera.aspect;
  portalCam.near = THREE.MathUtils.clamp((portalCam.position.distanceTo(GLOBE.C) - GLOBE.R) * 0.5, 0.05, 40); portalCam.far = 2800; portalCam.updateProjectionMatrix();
  portalCam.updateMatrixWorld();
  renderLane(portalCam, rtP);
  pm.uMode.value = 0; pm.tColor.value = rtP.texture; pm.tDepth.value = rtP.depthTexture;
  pm.oNear.value = portalCam.near; pm.oFar.value = portalCam.far; pm.oScale.value = 1 / K;
  pm.near.value = camera.near; pm.far.value = camera.far; pm.uRes.value.set(W, H);
  _gp.copy(_gc).project(camera); pm.uCenter.value.set(_gp.x * 0.5 + 0.5, _gp.y * 0.5 + 0.5);
  // water lens and the darker, tinted rim of a water-filled sphere, both gone at the glass
  pm.uMag.value = 1 + 0.16 * smooth(0.003 * s, 0.09 * s, dS);
  pm.uRim.value = smooth(0.004 * s, 0.05 * s, dS);
  ud.glassMat.opacity = smooth(0.02 * s, 0.17 * s, dS);
}
// the walk's first view (prog 0), worked out once, so the dive lands exactly on it
function entrancePose() {
  const saveP = prog, saveV = vel, saveL = lastU; const pos = camera.position.clone(), q = camera.quaternion.clone();
  placeCamera(0, simT, 1e-3);
  dive.E.copy(camera.position); dive.EQ.copy(camera.quaternion);
  prog = saveP; vel = saveV; lastU = saveL; camera.position.copy(pos); camera.quaternion.copy(q);
}
// inside the globe: the lane as on the walk (outdoor light, fog by height, snow), no room, no lantern
function insideGlobe() {
  inside.group.visible = false; forest.group.visible = !params.has('nf'); forest.updateLOD(camera.position);
  lantern.root.position.y = -0.75; spot.intensity = 0; fill.intensity = 0;
  scene.fog.density = laneFog(camera.position); snow.uniforms.uAmount.value = 1;
  hemi.intensity = 0.55; hemi.color.setHex(0x4a5f96); hemi.groundColor.setHex(0x2a3348); moon.intensity = 0.75;
  sky.position.copy(camera.position); assignLights(camera.position);
}
function startDive() { if (dive.phase) return; entrancePose(); dive.phase = 1; dive.t0 = simT; sound.fx('show', 'globeDive'); }
function startInside() {
  dive.phase = 2; dive.t0 = simT;
  const P0 = portalCam.position.clone(), d0 = new THREE.Vector3(0, 0, -1).applyQuaternion(portalCam.quaternion);
  const fE = new THREE.Vector3(0, 0, -1).applyQuaternion(dive.EQ);
  dive.P = [P0, P0.clone().addScaledVector(d0, 14), dive.E.clone().addScaledVector(fE, -9).add(V(0, 3.2, 0)), dive.E.clone()];
  dive.Q0.copy(portalCam.quaternion);
  // this very frame is already drawn from inside
  diveCamera(simT); insideGlobe();
}
function diveCamera(t) {
  const x = clamp((t - dive.t0) / dive.D2, 0, 1), k = 1 - Math.pow(1 - x, 2.2);
  const [a, b, c, d] = dive.P, u = 1 - k;
  camera.position.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * k).addScaledVector(c, 3 * u * k * k).addScaledVector(d, k * k * k);
  camera.quaternion.copy(dive.Q0).slerp(dive.EQ, smooth(0.1, 1, x));
  camera.fov = 52; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (x >= 1) {
    // home again: the walk starts over at the gate
    dive.phase = 0; dive.endT = t; prog = 0; target = 0; window.scrollTo(0, 0);
    flyOver.first = false;
  }
}
const WG = ctx.workshop.group;

// ---------------------------------------------------------------- magic shows
const magic = new Magic(20000);
scene.add(magic.points);
for (const L of magic.lights) ctx.lights.push(L);
const queen = buildSnowQueen(ctx, magic); scene.add(queen.root); ctx.lights.push(queen.light);
// the ice rink on the pond beside the bridge (three skaters); the lone stream skater without models
const rink = MODELS.elf ? buildRink(ctx, magic) : null;
SG.choir = grab(() => buildChoir(ctx, ST.choir, -7.5, magic));
SG.market = grab(() => buildMarket(ctx, MARKET, magic));
SG.wish = grab(() => buildWishTree(ctx, ST.wish, 6.5, magic));
const skater = rink || buildSkater(ctx, magic); skater.elf.root.userData.noBake = true;
{
  const tmpW = new THREE.Vector3();
  const gf = frameAt(ST.gate);
  const S = {
    gate: { u: ST.gate, focus: gf.p.clone(), side: gf.right.clone(), arch: SG.gate.out.arch, items: SG.gate.items, spread: SG.gate.out.spread, top: SG.gate.out.top },
    lights: { u: 0.13, posts: SG.lights.out.posts, items: SG.lights.items },
    snowman: { u: ST.snowman, pos: SG.snowman.out.pos, hat: SG.snowman.out.hat, items: SG.snowman.items },
    reindeer: ctx.reindeer, pen: { u: ST.pen, center: at(ST.pen, 7.2), items: SG.pen.items },
    bridge: { u: STREAM_U, focus: frameAt(STREAM_U).p.clone(), items: SG.bridge.items, skater: rink ? null : skater },
    lamps: { u: ST.lamps, focus: at(ST.lamps, 0).add(V(0, 2.4, 0)), heads: SG.lamps.out.map((l) => l.bulb.getWorldPosition(new THREE.Vector3())) },
    mail: { u: ST.mail, pos: SG.mail.out.pos, letters: SG.mail.out.letters, items: SG.mail.items },
    nut: { u: ST.nut, focus: at(ST.nut, 0).add(V(0, 1.8, 0)), heads: SG.nut.out.map((g) => g.localToWorld(V(0, 2.2, 0))), items: SG.nut.items },
    gifts: { u: ST.gifts, pos: SG.gifts.out.pos, items: SG.gifts.items },
    sleigh: { u: ST.sleigh, group: SG.sleigh.out, items: SG.sleigh.items },
    pole: { u: nearest(POLE.x, POLE.z)[0], pos: POLE.clone(), items: SG.pole.items },
    ginger: { u: ST.ginger, pos: SG.ginger.out.pos, items: SG.ginger.items },
    cocoa: { u: ST.cocoa, pos: SG.cocoa.out.pos, items: SG.cocoa.items, setBoost: SG.cocoa.out.setBoost },
    tree: { u: nearest(TREE.x, TREE.z)[0] - 0.02, pos: TREE.clone(), h: tree.y1, items: reactor.items.slice(treeItemsStart, treeItemsStart + 1), finale: Object.assign(finale, { start: (t) => { finale.t0 = t; flight.pass(t + 5.0, TREE.clone().add(V(0, tree.y1, 0)), camera.position); } }) },
  };
  void tmpW;
  // parts that shows move must stay out of the static bake
  ctx.reindeer[1].userData.noBake = true; SG.sleigh.out.userData.noBake = true; queen.root.userData.noBake = true; runner.elf.root.userData.noBake = true;
  window.__shows = setupShows(ctx, magic, Object.assign(defineShows(ctx, S), festivalShows(SG.train && SG.train.out, SG.machine && SG.machine.out, ST), wonderShows(SG.wonder && SG.wonder.out, rink, { wonder: ST.wonder, rink: STREAM_U - 0.03 }), stageShows(SG.choir.out, SG.wish.out, ST)));
}
const shows = window.__shows;
// the market's show plays with the hot cocoa show (they share the corner of the lane)
{ const co = shows.stations.find((x) => x.name === 'cocoa'), mk = marketShow(SG.market.out, ST.cocoa).market;
  if (co) { const p0 = co.play.bind(co); co.play = (m, t) => { p0(m, t); mk.play(m, t); }; co.dur = Math.max(co.dur ?? 4, mk.dur); co.items = (co.items || []).concat(SG.market.items); co.focus = co.focus.clone().lerp(mk.focus, 0.5); } }
// sound: off until the visitor turns it on (all synthesized, see audio.js)
const sound = new LiveSound();
// when a show starts, the walking view eases toward it, holds while it plays, and lets go (attn)
// (a second show starting while it still leans toward the first: `at` glides from one to the other)
const attn = { focus: new THREE.Vector3(), at: new THREE.Vector3(), t0: -99, dur: 0, k: 0 };
const gaze = { d: new THREE.Vector3(), on: false };   // the film's fast walk turns its head smoothly
shows.onPlay = (name, st) => { sound.fx('show', name); if (st && st.focus) { attn.focus.copy(st.focus); attn.t0 = simT; attn.dur = Math.min(10, st.dur ?? 5); } };
{
  const sb = document.getElementById('sound');
  if (sb) sb.addEventListener('click', (e) => { e.stopPropagation(); const on = sound.toggle(); sb.setAttribute('aria-pressed', String(on)); sb.textContent = on ? '\u266A Sound on' : '\u266A Sound off'; });
}
window.__magic = magic;
if (SG.train) SG.train.out.onSound = (n) => sound.fx('show', n);
// Santa's sleigh circling the sky over wherever you are
// it keeps clear of the forest canopies and of the tall things along the lane
const flightObstacles = (() => {
  const top = (p, h) => (p ? p.y + h : 0);
  const list = [
    { p: SG.gate.out.group.position, r: 8.5, h: 12 }, { p: V(0, heightAt(0, WORK_Z - 6), WORK_Z - 6), r: 16, h: 19 }, { p: TREE, r: 4.5, h: 12.5 },
    SG.choir && { p: SG.choir.out.pos, r: 7, h: 7.5 }, SG.wonder && { p: SG.wonder.out.pos, r: 4.5, h: 5.5 }, SG.machine && { p: SG.machine.out.pos, r: 6.5, h: 6 },
    SG.wish && { p: SG.wish.out.pos, r: 5.5, h: 7 }, ...MARKET.map(([u, sd]) => ({ p: at(u, sd), r: 2.6, h: 4 })),
  ].filter(Boolean);
  return list.map((o) => ({ x: o.p.x, z: o.p.z, r: o.r, top: top(o.p, o.h) }));
})();
ctx.flightObstacles = flightObstacles;
const flight = buildSantaFlight(ctx, SG.sleigh.out, magic, sound, { clearance: forest.clearance, obstacles: flightObstacles });

// light pool: the scene has many warm point lights, but each pixel only pays for POOL of them,
// reassigned every frame to the sources that matter most from where you stand
const POOL = 6;
const virt = ctx.lights.map((L) => { if (L.userData.dynamic) return { L, wp: L.position }; L.updateWorldMatrix(true, false); const wp = L.getWorldPosition(new THREE.Vector3()); L.parent.remove(L); return { L, wp }; });
const pool = Array.from({ length: POOL }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); return l; });
function assignLights(at = camera.position) {
  for (const v of virt) { const d2 = v.wp.distanceToSquared(at); v.score = v.L.intensity * (v.L.distance > 0 ? Math.max(0, 1 - Math.sqrt(d2) / (v.L.distance + 25)) : 1) / (1 + d2 * 0.004); if (v.L.userData.key && v.L.intensity > 0) v.score += 1e3; }
  virt.sort((a, b) => b.score - a.score);
  for (let i = 0; i < POOL; i++) {
    const v = virt[i], l = pool[i];
    if (!v || v.score <= 0) { l.intensity = 0; continue; }
    l.position.copy(v.wp); l.color.copy(v.L.color); l.intensity = v.L.intensity; l.distance = v.L.distance; l.decay = v.L.decay;
  }
}
// falling snow
const snow = makeSnowfall({ count: Math.round(16000 * Q) });
const snowSize0 = snow.uniforms.uSize.value;
scene.add(snow.points);

// ground light pools
const poolU = groundMat.userData.uniforms.uPools.value;
pools.slice(0, NPOOLS).forEach((p, i) => poolU[i].set(p.pos.x, p.pos.y, p.pos.z, 0));

// ---------------------------------------------------------------- walking
const U0 = 0.0, U1 = nearest(0, WORK_Z + 14)[0];
// the scroll runs the lane over [0, LANE_END] and the walk indoors over [LANE_END, 1]
const LANE_END = 0.8;
const laneOf = (p) => Math.min(1, p / LANE_END), inOf = (p) => clamp((p - LANE_END) / (1 - LANE_END), 0, 1);
const EYE = 1.62;
let target = 0, prog = REVIEW ? parseFloat(params.get('p') || '0') : 0;
const glances = [
  { u: ST.snowman, focus: at(ST.snowman, -3.2).add(V(0, 1.4, 0)), w: 0.45, span: 0.06 },
  { u: ST.train, focus: at(ST.train, -5.8).add(V(0, 0.9, 0)), w: 0.55, span: 0.05 },
  { u: ST.machine, focus: at(ST.machine, 7.2).add(V(0, 1.6, 0)), w: 0.5, span: 0.04 },
  { u: ST.wonder, focus: at(ST.wonder, 8.5).add(V(0, 1.6, 0)), w: 0.5, span: 0.05 },
  { u: ST.choir, focus: at(ST.choir, -7.5).add(V(0, 1.8, 0)), w: 0.5, span: 0.05 },
  { u: ST.wish, focus: at(ST.wish, 6.5).add(V(0, 2.6, 0)), w: 0.45, span: 0.045 },
  { u: STREAM_U - 0.03, focus: V(RINK.x, RINK.bed + 1.0, RINK.z), w: 0.5, span: 0.045 },
  { u: ST.pen, focus: at(ST.pen, 7.0).add(V(0, 1.1, 0)), w: 0.62, span: 0.07 },
  { u: ST.ginger, focus: at(ST.ginger, -2.7).add(V(0, 0.8, 0)), w: 0.5, span: 0.045 },
  { u: ST.cocoa, focus: at(ST.cocoa, 3.4).add(V(0, 1.0, 0)), w: 0.45, span: 0.04 },
  { u: ST.mail, focus: at(ST.mail, -2.4).add(V(0, 1.0, 0)), w: 0.3, span: 0.04 },
  { u: ST.gifts, focus: at(ST.gifts, 3.0).add(V(0, 0.6, 0)), w: 0.35, span: 0.04 },
  { u: ST.sleigh, focus: at(ST.sleigh, -4.0).add(V(0, 1.0, 0)), w: 0.45, span: 0.05 },
];
function scrollMax() { return Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
window.addEventListener('scroll', () => { if (!nav.glide) target = clamp(window.scrollY / scrollMax(), 0, 1); }, { passive: true });

// ---------------------------------------------------------------- attraction map
// A collapsible list of the attractions in walking order. Choosing one glides you there along the
// lane (eased, faster for longer trips, rising a few metres like a crane on long ones so the lane
// passes below), keeps the shows you pass quiet, and plays the chosen one as you arrive. The small
// arrow replays a show where you stand. Scrolling during a glide hands control straight back.
const nav = { glide: null, lift: 0, pending: null };
const flyOver = { first: false, next: 1e9, k: 0, kind: 'cross', pos: new THREE.Vector3() };
{
  const NAMES = { gate: 'The Gatehouse', gingerland: 'Gingerbread Village', snowman: 'The Snowman', train: 'North Pole Express', reindeer: 'Reindeer Pen', ginger: 'Cookie Bench', rink: 'Ice Rink', bridge: 'Frozen Bridge', choir: 'Elf Choir', mail: 'Letters to Santa', cocoa: 'Christmas Market', nut: 'Nutcracker Guards', gifts: 'Present Pile', wish: 'The Wish Tree', sleigh: "Santa's Sleigh", machine: 'Toy Factory', pole: 'The North Pole', tree: 'The Grand Tree' };
  const progOfU = (u) => clamp((u - U0) / (U1 - U0), 0, 1) * LANE_END;
  const items = shows.stations.filter((st) => NAMES[st.name] && st.u !== undefined).sort((a, b) => a.u - b.u)
    .map((st) => ({ label: NAMES[st.name], st, p: progOfU(st.u - st.lead + 0.006) }));
  items.push({ label: "Santa's Workshop", st: null, p: 0.984 });
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const go = (it) => {
    const d = Math.abs(it.p - prog);
    if (d < 0.003) { if (it.st) shows.trigger(it.st, simT); return; }
    const both = it.p < LANE_END && prog < LANE_END;
    nav.glide = { from: prog, to: it.p, t0: performance.now() / 1000, dur: clamp(1.5 + d * 7.5, 1.5, 5.5), lift: both ? clamp(d * 55, 0, 7) : 0, it };
    shows.hold = true; nav.pending = null;
  };
  nav.update = () => {
    const g = nav.glide;
    if (g) {
      const k = clamp((performance.now() / 1000 - g.t0) / g.dur, 0, 1);
      target = lerp(g.from, g.to, ease(k));
      nav.lift = g.lift * Math.pow(Math.sin(Math.PI * k), 1.2) * (1 - smooth(0.72, LANE_END, prog));
      if (k >= 1) { nav.glide = null; nav.lift = 0; nav.pending = g.it; window.scrollTo(0, g.to * scrollMax()); target = g.to; }
    }
    if (nav.pending && Math.abs(prog - target) < 0.0015) {
      // only the chosen show plays: any other whose zone you are standing in waits until you leave it
      const uNow = lerp(U0, U1, laneOf(prog));
      for (const st of shows.stations) if (st !== nav.pending.st && st.u !== undefined && uNow > st.u - st.lead && uNow < st.u + 0.012) st.armed = false;
      shows.hold = false; if (nav.pending.st) shows.trigger(nav.pending.st, simT); nav.pending = null;
    }
  };
  const cancel = () => { if (!nav.glide && !nav.pending) return; nav.glide = null; nav.pending = null; nav.lift = 0; shows.hold = false; window.scrollTo(0, target * scrollMax()); };
  for (const ev of ['wheel', 'touchmove']) window.addEventListener(ev, cancel, { passive: true });
  window.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', ' ', 'PageDown', 'PageUp'].includes(e.key)) cancel(); });
  // the list
  const root = document.getElementById('nav'), btn = document.getElementById('navBtn'), list = document.getElementById('navList');
  if (root && !REVIEW) {
    items.forEach((it, i) => {
      if (!it.st) list.insertAdjacentHTML('beforeend', '<li class="sep" aria-hidden="true"></li>');
      const li = document.createElement('li');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.innerHTML = `<i>${String(i + 1).padStart(2, '0')}</i>${it.label}`;
      b.addEventListener('click', () => { go(it); setOpen(false); });
      li.appendChild(b);
      if (it.st) { const r = document.createElement('button'); r.type = 'button'; r.className = 'again'; r.title = 'Play this show again'; r.setAttribute('aria-label', `Replay ${it.label}`); r.textContent = '\u21BA'; r.addEventListener('click', () => go(it)); li.appendChild(r); }
      list.appendChild(li); it.li = li;
    });
    const setOpen = (o) => { root.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!root.classList.contains('open')); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    window.addEventListener('pointerdown', (e) => { if (!root.contains(e.target)) setOpen(false); });
    // mark where you are
    setInterval(() => { let here = null; for (const it of items) if (it.p <= prog + 0.004) here = it; for (const it of items) it.li.classList.toggle('here', it === here); }, 500);
  }
  nav.items = items; nav.go = go;
}
const mouse = new THREE.Vector2(0.0, -0.08), mouseS = mouse.clone();
window.addEventListener('pointermove', (e) => { mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight * 2 - 1)); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === ' ') { window.scrollBy({ top: window.innerHeight * 0.4, behavior: 'smooth' }); }
});

const tmp = new THREE.Vector3(), lookT = new THREE.Vector3(), ray = new THREE.Raycaster();
let lastU = 0, vel = 0, swing = 0, swingV = 0, filmWalk = false; // filmWalk: the film render sets it for its footstep rhythm
let inPath = null;
function interiorPath() {
  WG.updateMatrixWorld(true);
  const f = frameAt(U1);
  const A = WG.worldToLocal(V(f.p.x, pathY(U1) + EYE, f.p.z));
  const ey = 0.012 + EYE, ED = ctx.workshop.ED;
  return new THREE.CatmullRomCurve3([A, V(0, ey, ED + 1.6), V(0, ey, ED - 0.4), V(0, ey, -2.6), V(0, ey, -4.7)], false, 'centripetal');
}
const giftFocus = { k: 0, pos: new THREE.Vector3() };
// the eye's height over the bridge: the deck rises 12 cm at each end, which stepped the view up or
// down in one frame like a hop; for the eye that rise is spread over the first and last 0.7 m
const eyeBridge = (u) => {
  const b = bridgeLift(u); if (b <= 0) return 0;
  const edge = BRIDGE_HALF - Math.abs((u - STREAM_U) * LEN);
  return b - 0.12 * (1 - smooth(0, 0.7, edge));
};
function placeCamera(pAll, t, dt) {
  if (dive.phase === 2) { diveCamera(t); return; }
  const k = inOf(pAll);
  if (k > 0) {
    if (!inPath) inPath = interiorPath();
    const e = k * k * (3 - 2 * k);
    camera.position.copy(WG.localToWorld(inPath.getPointAt(e)));
    camera.position.y += Math.sin(e * 40) * 0.012 * smooth(0, 0.002, Math.abs(vel));
    const doorLook = V(0, heightAt(0, WORK_Z + 6.5) + 2.3, WORK_Z + 2.5);
    lookT.copy(doorLook).lerp(WG.localToWorld(V(0, 1.75, -9.5)), smooth(0.0, 0.45, k)).lerp(WG.localToWorld(V(0, 1.3, -7.2)), smooth(0.6, 1.0, k));
    if (giftFocus.k > 0) {
      lookT.lerp(giftFocus.pos, giftFocus.k);
      // lean in toward the snow globe as it rises
      // frame it like a product shot: about three radii away, a little above the centre
      const toward = giftFocus.pos.clone().add(V(0.0, 0.22, 0)).add(camera.position.clone().sub(giftFocus.pos).setY(0).normalize().multiplyScalar(0.64));
      camera.position.lerp(toward, giftFocus.k);
    }
    // the dive: a slow push into the globe, gathering pace until it meets the glass
    if (dive.phase === 1) {
      const x = clamp((t - dive.t0) / dive.D1, 0, 1), e = x * x * (0.35 + 0.65 * x);
      camera.position.lerp(giftFocus.pos, Math.min(1, e * 1.04));
      lookT.lerp(giftFocus.pos, smooth(0, 0.6, x));      // (eased: the gaze was still settling on the globe)
    }
    camera.lookAt(lookT);
    camera.rotateY(-mouseS.x * 0.3 * (1 - giftFocus.k)); camera.rotateX(mouseS.y * 0.1 * (1 - giftFocus.k));
    vel = (k - lastU) / Math.max(dt, 1e-3) * 0.2; lastU = k;
    return;
  }
  const p = laneOf(pAll);
  const u = lerp(U0, U1, p);
  const f = frameAt(u);
  // the film walks with a footstep rhythm (a dip per 0.72 m step, a slight sway per stride); the
  // scroll-driven walk keeps its slow, long swell, which stays calm at any scroll speed
  const walkK = smooth(0, 0.002, Math.abs(vel)), dM = u * LEN;
  // (the film's fast walk glides: at 5 m/s a footstep rhythm would only rattle the picture)
  const bob = filmWalk === 'glide' ? Math.sin(simT * 1.9) * 0.008 : filmWalk ? -0.007 * Math.cos(dM * 2 * Math.PI / 0.72) * walkK : Math.sin(u * LEN * 2.6) * 0.018 * walkK;
  const sway = filmWalk === 'glide' ? Math.sin(simT * 1.25) * 0.02 : filmWalk ? 0.004 * Math.sin(dM * Math.PI / 0.72) * walkK : 0;
  // the crane lift fades out near anything tall (the gatehouse arch, the factory roof, the workshop),
  // so a glide stays at eye level beside buildings and only rises in the open
  let liftK = 1; if (nav.lift > 0 && ctx.flightObstacles) for (const o of ctx.flightObstacles) liftK = Math.min(liftK, smooth(o.r + 0.5, o.r + 4.5, Math.hypot(f.p.x - o.x, f.p.z - o.z)));
  const lift = nav.lift * liftK;
  camera.position.set(f.p.x, pathY(u) + EYE + filmEye + eyeBridge(u) + bob + lift, f.p.z);
  if (sway) camera.position.addScaledVector(f.right, sway);
  // look ahead along the lane, leaning toward nearby stations
  // (while gliding high, look further down the lane so it reads as a crane shot, not at your feet)
  // (going back along the lane it keeps facing forward: a crane pulling back rather than a spin round)
  const aD = (7 + lift * 4.5) / LEN;
  const ahead = frameAt(u + aD).p; ahead.y = pathY(u + aD) + EYE - 0.25 + eyeBridge(u + aD);
  lookT.copy(ahead); lookT.y += lift * 0.78;
  for (const gl of glances) {
    const k = Math.exp(-Math.pow((u - gl.u + gl.span * 0.4) / gl.span, 2)) * gl.w * (filmWalk === 'glide' ? 0.6 : 1);
    lookT.lerp(gl.focus, k);
  }
  // cinematic assist: frame a show that has just started ahead of you, then return smoothly
  {
    const s = simT - attn.t0, env = smooth(0, 1.1, s) * (1 - smooth(attn.dur - 0.8, attn.dur + 0.8, s));
    tmp.copy(attn.focus).sub(camera.position); const dist = tmp.length(); tmp.normalize();
    const ahead = frameAt(u).t.dot(tmp);
    const want = env * smooth(-0.3, 0.3, ahead) * smooth(45, 25, dist);
    attn.k += (want - attn.k) * (1 - Math.exp(-dt * 2.5));
    attn.at.lerp(attn.focus, attn.k < 0.02 || filmWalk === 'glide' ? 1 : 1 - Math.exp(-dt * 4));
    if (attn.k > 0.002) lookT.lerp(attn.at, attn.k * (filmWalk === 'glide' ? 0.36 : 0.6));   // (the film's walk keeps its eyes on the road ahead)
  }
  // Santa's flyover: the view lifts to follow the sleigh as it comes down the lane toward you
  {
    const oi = flight && flight.overheadInfo(simT);
    if (oi) {
      tmp.copy(oi.pos).sub(camera.position); const dist = tmp.length(); tmp.normalize();
      const front = frameAt(u).t.dot(tmp);
      const w = oi.kind === 'cross'
        ? 0.5 * smooth(0.05, 0.25, oi.k) * (1 - smooth(0.8, 0.97, oi.k)) * smooth(-0.1, 0.4, front) * smooth(110, 40, dist)
        : 0.86 * smooth(0, 0.2, oi.k) * smooth(-0.25, 0.35, front) * (1 - smooth(oi.kOver + 0.02, oi.kOver + 0.14, oi.k)) * smooth(95, 35, dist);
      flyOver.k += (w - flyOver.k) * (1 - Math.exp(-dt * 4.5));
    } else flyOver.k *= Math.exp(-dt * 2);
    if (flyOver.k > 0.002) lookT.lerp(flyOver.pos.copy(oi ? oi.pos : flyOver.pos), flyOver.k);
  }
  // final approach: settle on the doors
  const endK = smooth(0.9, 1.0, p);
  lookT.lerp(V(0, heightAt(0, WORK_Z + 6.5) + 2.3, WORK_Z + 2.5), endK);
  // parallax: the eye shifts a little toward the side you look at, then the view turns
  {
    const f2 = frameAt(u); camera.position.addScaledVector(f2.right, mouseS.x * 0.45); camera.position.y += mouseS.y * 0.12;
  }
  if (filmWalk === 'glide') {
    tmp.copy(lookT).sub(camera.position).normalize();
    if (!gaze.on) { gaze.d.copy(tmp); gaze.t = tmp.clone(); gaze.v = new THREE.Vector3(); gaze.on = true; }
    tmp.copy(gaze.t.lerp(tmp, 1 - Math.exp(-dt * 5)).normalize());
    // a critically damped follow: no jerk when a new thing catches the eye
    const w = 5.5; gaze.v.addScaledVector(tmp.sub(gaze.d).multiplyScalar(w * w).addScaledVector(gaze.v, -2 * w), dt); gaze.v.multiplyScalar(1 / (1 + Math.pow(gaze.v.length() / 0.62, 6) * 0.2)); gaze.d.addScaledVector(gaze.v, dt).normalize();
    lookT.copy(camera.position).addScaledVector(gaze.d, 8);
  }
  camera.lookAt(lookT);
  // look around with the pointer: up to about 30 degrees to each side
  camera.rotateY(-mouseS.x * 0.52); camera.rotateX(mouseS.y * 0.16);
  vel = (u - lastU) / Math.max(dt, 1e-3); lastU = u;
}

function aimLantern(t, dt) {
  camera.updateMatrixWorld();
  lantern.flamePos.getWorldPosition(tmp);
  spot.position.copy(tmp); fill.position.copy(tmp);
  ray.setFromCamera(mouseS, camera);
  spot.target.position.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 12);
  const fl = 0.93 + 0.05 * Math.sin(t * 13.1) + 0.03 * Math.sin(t * 29.7);
  spot.intensity = 34 * fl; fill.intensity = 1.6 * fl;
  // pendulum swing driven by walking speed and pointer motion
  const force = -vel * 6 - (mouse.x - mouseS.x) * 2;
  swingV += (force - swing * 18 - swingV * 2.2) * dt; swing += swingV * dt;
  lantern.pivot.rotation.z = swing * 0.5 + Math.sin(t * 1.4) * 0.025;
  lantern.pivot.rotation.x = Math.sin(t * 1.1) * 0.02 - vel * 0.6;
  lantern.flame.material.uniforms.uTime.value = t;
  lantern.flame.scale.set(1, 0.9 + fl * 0.12, 1);
  for (const g of lantern.glows) g.material.opacity = 0.75 + fl * 0.25;
  lantern.frostMat.emissiveIntensity = 0.1 * fl;
  return ray.ray.direction;
}

function placeMoonShadow() {
  // keep the moon's shadow box centred a little ahead of you, snapped to texels to avoid shimmer
  const c = camera.position.clone().add(camera.getWorldDirection(tmp).setY(0).normalize().multiplyScalar(SB * 0.5));
  const texel = (2 * SB) / moon.shadow.mapSize.x;
  const m = new THREE.Matrix4().lookAt(V(0, 0, 0), MOON_DIR.clone().negate(), V(0, 1, 0));
  const inv = m.clone().invert();
  const lc = c.clone().applyMatrix4(inv); lc.x = Math.round(lc.x / texel) * texel; lc.y = Math.round(lc.y / texel) * texel; lc.applyMatrix4(m);
  if (lc.distanceTo(moon.target.position) > 1.6 || ++moonTick % (filmCam ? 1 : 30) === 0) {
    moon.target.position.copy(lc); moon.position.copy(lc).addScaledVector(MOON_DIR, 120);
    moon.target.updateMatrixWorld(); moon.shadow.needsUpdate = true;
  }
}
let moonTick = 0;

// ---------------------------------------------------------------- indoors: Santa, the present, light
const gift = inside.gift, santa = inside.santa;
const ui = { hint: document.getElementById('hint'), btn: document.getElementById('giftBtn'), merry: document.getElementById('merry') };
const G = { state: 'held', t0: 0, from: new THREE.Vector3(), q0: new THREE.Quaternion() };
let santaS = 0, santaWalk = 0, santaYaw = 0;
const tableTop = () => inside.table.localToWorld(V(0, 0.705, 0));
function setGift(state) {
  G.state = state; G.t0 = simT;
  if (state === 'held') { santa.handsAnchor.attach(gift.root); gift.root.position.set(0, -0.04, -0.02); gift.root.rotation.set(0, 0, 0); gift.setOpen(null, simT); }
  if (state === 'flying') { gift.root.getWorldPosition(G.from); gift.root.getWorldQuaternion(G.q0); scene.attach(gift.root); }
  if (state === 'table') { inside.table.attach(gift.root); gift.root.position.set(0, 0.705, 0); gift.root.rotation.set(0, 0.35, 0); gift.setOpen(null, simT); }
}
function updateInterior(t, dt) {
  const lp = laneOf(prog), k = inOf(prog);
  // the furnished room only exists once the doors open
  inside.group.visible = lp > 0.9 && dive.phase !== 2;
  const fIn = dive.phase === 2 ? 0 : smooth(0.15, 0.5, k);
  aoAmt = 0; // GTAO sees shell fur as solid geometry and darkens Santa; contact shading comes from the lights instead
  hemi.intensity = lerp(0.55, 0.5, fIn); hemi.color.setHex(0x4a5f96).lerp(new THREE.Color(0x8a5a38), fIn); hemi.groundColor.setHex(0x2a3348).lerp(new THREE.Color(0x3a2014), fIn); moon.intensity = 0.75 * (1 - fIn);
  scene.fog.density = lerp(0.0115, 0.0012, fIn);
  // the finale thickens the snow and brightens the aurora
  { const fs = simT - finale.t0, fk = fs >= 0 && fs < finale.dur ? smooth(finale.CLIMB1, finale.CLIMB1 + 1.5, fs) * (1 - smooth(finale.dur - 2.5, finale.dur, fs)) : 0;
    snow.uniforms.uAmount.value = (1 - smooth(0.25, 0.5, k)) * (1 + 1.4 * fk); snow.uniforms.uSize.value = snowSize0 * (1 + 0.35 * fk); skyMat.uniforms.uAurora.value = (1 + 1.6 * fk) * filmAurora; }
  spot.intensity *= 1 - 0.75 * fIn; fill.intensity *= 1 - 0.5 * fIn;
  lantern.root.position.y = 0.0 - smooth(0.78, 0.96, k) * 0.75;
  // inside the globe there is no lantern; back at the gate it rises into your hand again
  if (dive.phase === 2) insideGlobe();
  else if (t - dive.endT < 2) lantern.root.position.y -= 0.75 * (1 - smooth(0.4, 1.8, t - dive.endT));
  // Santa: waits waving in the doorway, then leads you in to the fire and turns to you
  const sroot = santa.root;
  sroot.visible = lp > 0.9;
  const sNew = smooth(0.08, 0.66, k);
  const sp = (sNew - santaS) / Math.max(dt, 1e-3); santaS = sNew;
  santaWalk += ((Math.abs(sp) > 0.02 ? 1 : 0) - santaWalk) * (1 - Math.exp(-dt * 5));
  sroot.position.copy(inside.SANTA_DOOR).lerp(inside.SANTA_HOME, sNew);
  const faceAway = sp > 0.02 ? Math.PI : 0;
  santaYaw += (faceAway - santaYaw) * (1 - Math.exp(-dt * 4));
  sroot.rotation.y = santaYaw;
  const st = santa.state;
  st.walk = santaWalk;
  st.wave += (((k < 0.1 && lp > 0.9) || (k > 0.7 && k < 0.88) || G.state === 'opened' ? 1 : 0) - st.wave) * (1 - Math.exp(-dt * 4));
  st.offer += ((G.state === 'held' && lp > 0.9 ? (k > 0.88 ? 1 : 0.9) : 0) - st.offer) * (1 - Math.exp(-dt * 3)); // he carries the present in both hands
  if (hero && hero.state.on) st.look.copy(hero.head()); else st.look.copy(camera.position);
  santa.update(t, dt);
  // the present
  if (k < 0.82 && G.state !== 'held') setGift('held');
  if (G.state === 'flying') {
    const a = clamp((t - G.t0) / 1.3, 0, 1), e = a * a * (3 - 2 * a);
    const to = tableTop();
    gift.root.position.copy(G.from).lerp(to, e); gift.root.position.y += Math.sin(Math.PI * e) * 0.25;
    gift.root.quaternion.copy(G.q0).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)), e);
    if (a >= 1) setGift('table');
  }
  if (G.state === 'opening' || G.state === 'opened') {
    const s = t - G.t0; gift.setOpen(s, t);
    if (s > 3.6 && G.state === 'opening') G.state = 'opened';
  }
  // a warm key light on the present (and the globe once it rises), from the visitor's side
  inside.giftLight.position.copy(giftFocus.pos).lerp(camera.position, 0.45).add(V(0.15, 0.25, 0));
  inside.giftLight.intensity = Math.max(gift.glowM.opacity * 2.0, giftFocus.k * 1.6);
  // look at the globe once it rises
  const gk = G.state === 'opening' || G.state === 'opened' ? smooth(1.5, 3.0, t - G.t0) : 0;
  giftFocus.k += (gk - giftFocus.k) * (1 - Math.exp(-dt * 2.2));
  gift.globe.userData.portal.getWorldPosition(giftFocus.pos);
  // words on screen
  const msg = k < 0.88 ? '' : G.state === 'held' ? 'Santa has something for you. Click the present.' : G.state === 'table' ? 'Click the present to open it.' : G.state === 'opened' ? '' : '';
  if (ui.hint && ui.hint.textContent !== msg) ui.hint.textContent = msg;
  if (ui.btn) { const label = k < 0.88 ? '' : G.state === 'held' ? 'Take the present' : G.state === 'table' ? 'Open the present' : G.state === 'opened' ? 'Step into the globe' : ''; ui.btn.textContent = label; ui.btn.style.display = label ? 'block' : 'none'; }
  if (ui.merry) ui.merry.style.opacity = String(G.state === 'opened' ? smooth(3.6, 4.6, t - G.t0) * (dive.phase ? 1 - smooth(0, 1.4, t - dive.t0) : 1) * (dive.phase === 2 ? 0 : 1) : 0);
  // a while after the globe rises, the dive begins on its own (or now, with the button)
  if (G.state === 'opened' && !dive.phase && t - G.t0 > 9.5) startDive();
  if (dive.phase && ui.btn) ui.btn.style.display = 'none';
}
function giftMagic() {
  magic.now = simT;
  const top = tableTop();
  magic.burst(top.clone().add(V(0, 0.32, 0)), { n: 160, speed: 1.6, cols: [GOLD, WHITE], delay: 0.15, life: 1.4, size: 0.025, gravity: 0.8 });
  magic.fountain(top.clone().add(V(0, 0.25, 0)), { n: 300, speed: 1.8, spread: 0.5, cols: [GOLD, WHITE, WARM], delay: 1.2, dur: 1.8, size: 0.022, gravity: 1.6, life: 1.6 });
  magic.spiral(top.clone().add(V(0, 0.2, 0.25)), { n: 320, radius: 0.32, height: 0.9, dur: 2.0, turns: 3, cols: [GOLD, WHITE, RED, GREEN], delay: 1.7, size: 0.02, life: 1.5 });
  magic.burst(top.clone().add(V(0, 0.75, 0.5)), { n: 260, speed: 1.5, cols: [GOLD, WHITE, RED, GREEN], delay: 3.6, ring: true, gravity: 0.15, size: 0.025, life: 2.2 });
  magic.flash(top.clone().add(V(0, 0.6, 0.3)), { peak: 3, dur: 3.5, delay: 1.1, distance: 5 });
  sound.fx('giftOpen');
}
function giftAction() {
  if (inOf(prog) < 0.88) return;
  if (G.state === 'held') { setGift('flying'); sound.fx('giftTake'); }
  else if (G.state === 'table') { G.state = 'opening'; G.t0 = simT; giftMagic(); }
  else if (G.state === 'opened') startDive();
}
const clickRay = new THREE.Raycaster();
const hitGift = (e) => { const m = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); clickRay.setFromCamera(m, camera); return clickRay.intersectObject(gift.root, true).length > 0; };
const pickStation = (e) => { if (inOf(prog) > 0.05) return null; const m = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); clickRay.setFromCamera(m, camera); return shows.pick(clickRay.ray); };
window.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) return; if (hitGift(e)) { giftAction(); return; } const st = pickStation(e); if (st) shows.trigger(st, simT); });
window.addEventListener('pointermove', (e) => { document.body.style.cursor = (inOf(prog) > 0.85 && hitGift(e)) || pickStation(e) ? 'pointer' : ''; });
if (ui.btn) ui.btn.addEventListener('click', () => giftAction());

// ---------------------------------------------------------------- film camera (film.mjs)
// A scripted shot replaces the walking eye just before the frame is drawn: { pos, look } in world
// space, or { obj | santa | globe, off, lookOff } relative to something that moves. The carried
// lantern is hidden unless the shot asks for it, and lights and level of detail follow the new eye.
// { eye, at } is the cinematic's camera: each is a point given as
//   [x, y, z]                     in the world
//   { u, side, h }                on the lane: metres right of its middle and above it
//   { e, side, h }                indoors: a share e of the hall's path
//   { obj, off } / { obj, loc }   by something that moves: a world offset, or [right, up, forward] of it
// with focus (a point, or metres) and ap (how shallow the focus is), roll, fov and lantern-beam spot.
let filmCam = null, filmHero = null, lens = { focus: 6, ap: 0 }; let filmEye = 0, filmAurora = 1, filmDoors = null;
const frameObjs = () => ({ hero: hero && hero.root, engine: SG.train.out.cars[0], tender: SG.train.out.cars[1], sled: flight.root, skate: skater.elf.root, skate1: skater.skaters && skater.skaters[1].root, skate2: skater.skaters && skater.skaters[2].root, runner: runner.elf.root, santaRoot: santa.root });
function filmPoint(p, out = new THREE.Vector3()) {
  if (Array.isArray(p)) return out.set(...p);
  if (p.obj) {
    const o = frameObjs()[p.obj];
    if (!o) { out.copy(window.__objs[p.obj]()); if (p.off) out.add(V(...p.off)); return out; }
    o.updateWorldMatrix(true, false);
    if (p.loc) return out.set(-p.loc[0], p.loc[1], p.loc[2]).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).add(o.getWorldPosition(new THREE.Vector3()));
    o.getWorldPosition(out); if (p.off) out.add(V(...p.off)); return out;
  }
  if (p.e !== undefined) {
    if (!inPath) inPath = interiorPath();
    const a = inPath.getPointAt(clamp(p.e, 0, 1)); out.copy(WG.localToWorld(a.clone().add(V(p.side || 0, (p.h || 0) - EYE, p.back || 0)))); return out;
  }
  const f = frameAt(p.u); return out.set(f.p.x, pathY(p.u) + eyeBridge(p.u) + (p.h || 0), f.p.z).addScaledVector(f.right, p.side || 0);
}
// the hero's place for this frame: { u, side } on the lane or { e } in the hall, with the metres walked
const laneGround = (x, z) => { const [u, lat] = nearest(x, z); const b = bridgeLift(u); return b > 0 ? pathY(u) + b - 0.02 : Math.abs(lat) < 2.2 ? heightAt(x, z) : heightAt(x, z); };
let lastFoot = 0, povFoot = 0;
// the rink's mirror: the scene drawn again from under the ice, so the lights, skaters and trees stand
// reflected in it (an oblique near plane keeps what is below the ice out of the picture)
const mirCam = new THREE.PerspectiveCamera(); let rtM = null;
function renderRinkMirror() {
  const R = skater.mirror; if (!R) return;
  const h = skater.ice.getWorldPosition(new THREE.Vector3()).y, on = !!(filmCam && filmCam.mirror) && camera.position.y > h + 0.02;
  R.k.value = on ? filmCam.mirror : 0; if (!on) return;
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (!rtM) { rtM = new THREE.WebGLRenderTarget(sz.x >> 1, sz.y >> 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); R.tex.value = rtM.texture; }
  const dir = camera.getWorldDirection(new THREE.Vector3()), up = V(0, 1, 0).applyQuaternion(camera.quaternion);
  mirCam.position.set(camera.position.x, 2 * h - camera.position.y, camera.position.z);
  mirCam.up.set(-up.x, up.y, -up.z).multiplyScalar(1); mirCam.up.set(up.x, -up.y, up.z).negate();
  mirCam.lookAt(mirCam.position.clone().add(V(dir.x, -dir.y, dir.z)));
  mirCam.near = camera.near; mirCam.far = camera.far; mirCam.projectionMatrix.copy(camera.projectionMatrix); mirCam.updateMatrixWorld(); mirCam.matrixWorldInverse.copy(mirCam.matrixWorld).invert();
  R.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);
  const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, h + 0.004, 0)).applyMatrix4(mirCam.matrixWorldInverse), c4 = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = mirCam.projectionMatrix, e = P.elements, q4 = new THREE.Vector4((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  c4.multiplyScalar(2 / c4.dot(q4)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w; mirCam.projectionMatrixInverse.copy(P).invert();
  skater.ice.visible = false; const sp = sky.position.clone(); sky.position.copy(mirCam.position);
  renderer.setRenderTarget(rtM); renderer.clear(); renderer.render(scene, mirCam); skater.ice.visible = true; sky.position.copy(sp);
}
function placeHero(o, t, dt) {
  if (!hero) return;
  if (!o) { if (hero.state.on) hero.hide(); return; }
  const pos = new THREE.Vector3(), h = { walk: o.walk, light: o.light, look: o.look ? filmPoint(o.look) : null };
  hero.state.raise = o.raise || 0; hero.state.joy = o.joy || 0; hero.state.reach = o.reach || 0;
  if (o.e !== undefined) {
    filmPoint({ e: o.e, side: o.side, h: 0, back: o.back }, pos); const b = filmPoint({ e: Math.min(1, o.e + 0.01), h: 0 }), a = filmPoint({ e: Math.min(1, o.e + 0.01) - 0.02, h: 0 });
    h.yaw = Math.atan2(b.x - a.x, b.z - a.z) + (o.turn || 0); h.d = o.d ?? 300 + o.e * 18.1; h.ground = null;
  } else {
    const f = frameAt(o.u); pos.copy(f.p).addScaledVector(f.right, o.side || 0); pos.y = laneGround(pos.x, pos.z);
    h.yaw = Math.atan2(f.t.x, f.t.z) + (o.turn || 0); h.d = o.d ?? o.u * LEN; h.ground = laneGround;
  }
  // a footfall each half stride, for the soundtrack
  if (o.walk !== 0 && o.d === undefined) { const n = Math.floor(h.d / 0.39); if (n === lastFoot + 1) soundLog.push({ t, name: 'footfall', args: [o.e > 0.5 ? 'wood' : 'snow'] }); lastFoot = n; }
  h.pos = pos; hero.update(t, dt, h);
}
function applyFilmCam(c) {
  if (c.eye) {
    filmPoint(c.eye, camera.position); const at = filmPoint(c.at); camera.up.set(0, 1, 0); camera.lookAt(at);
    if (c.roll) camera.rotateZ(c.roll);
    camera.fov = c.fov || 40; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    lens.ap = c.ap || 0; lens.focus = c.focus === undefined ? camera.position.distanceTo(at) : typeof c.focus === 'number' ? c.focus : filmPoint(c.focus).sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3()));
    lens.focus = Math.max(0.2, lens.focus);
    lantern.root.visible = false; spot.intensity *= c.spot ?? 0; fill.intensity *= c.spot ?? 0;
    (c.lamps || []).forEach((l, i) => { const L = filmLamps[i]; filmPoint(l.at, L.position); L.intensity = l.i; L.color.set(l.color ?? 0xffc890); L.distance = l.d ?? 14; });
    assignLights(); forest.updateLOD(camera.position); sky.position.copy(camera.position);
    { const near = TREE.distanceTo(camera.position) < 18; tree.group.visible = near; treeFar.group.visible = !near; }
    return;
  }
  // mix < 1 blends from the walking eye (already placed) toward the scripted camera, so close-ups
  // ease in from the walk and back out instead of cutting
  if (c.mix !== undefined && c.mix < 1 && !c.follow) {
    const wp = camera.position.clone(), wq = camera.quaternion.clone(), mix = c.mix;
    applyFilmCam({ ...c, mix: undefined });
    camera.position.lerpVectors(wp, camera.position, mix); camera.quaternion.copy(wq).slerp(camera.quaternion.clone(), mix);
    camera.fov = lerp(52, c.fov || 52, mix); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // the lantern stays in hand (and its beam full) until the close-up has mostly taken over
    lantern.root.visible = mix < 0.5 ? true : !!c.lantern;
    { const sp = c.spot ?? 0.35, want = lerp(1, sp, mix); spot.intensity *= want / sp; fill.intensity *= want / sp; }
    assignLights(); forest.updateLOD(camera.position); sky.position.copy(camera.position);
    { const near = TREE.distanceTo(camera.position) < 18; tree.group.visible = near; treeFar.group.visible = !near; }
    return;
  }
  if (c.follow) {
    // stay at the walking eye and turn the head toward something (k = how far the head turns)
    const h = window.__objs[c.follow]().add(V(...(c.lookOff || [0, 0, 0])));
    const ahead = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(camera.position.distanceTo(h)).add(camera.position);
    camera.lookAt(ahead.lerp(h, c.k ?? 1));
    if (c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); lantern.root.visible = true;
    return;
  }
  const h = c.obj ? window.__objs[c.obj]() : c.santa ? window.__santaHead() : c.globe ? window.__globe.getWorldPosition(new THREE.Vector3()).add(V(0, 0.15, 0)) : null;
  if (h) { camera.position.copy(h).add(V(...c.off)); camera.lookAt(h.clone().add(V(...(c.lookOff || [0, 0, 0])))); }
  else { camera.position.set(...c.pos); camera.lookAt(...c.look); }
  if (c.roll) camera.rotateZ(c.roll);
  camera.fov = c.fov || 52; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  lantern.root.visible = !!c.lantern;
  // the walker's lantern beam stays where the walker is; dim it so it doesn't spotlight close-ups
  spot.intensity *= c.spot ?? 0.35; fill.intensity *= c.spot ?? 0.35;
  assignLights(); forest.updateLOD(camera.position); sky.position.copy(camera.position);
  { const near = TREE.distanceTo(camera.position) < 18; tree.group.visible = near; treeFar.group.visible = !near; }
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let simT = REVIEW ? parseFloat(params.get('t') || '4') : 0;
let force = null;
let lastProgS = 0, lastLaneP = 0, aoAmt = 0;
function frame(dtOverride) {
  const dt = dtOverride ?? Math.min(0.05, clock.getDelta());
  simT += dt;
  const t = simT;
  if (nav.update) nav.update();
  if (!REVIEW) prog += (target - prog) * (1 - Math.exp(-dt * 3.2));
  // indoors the scroll eases more gently

  mouseS.lerp(mouse, 1 - Math.exp(-dt * 3.5));
  placeCamera(prog, t, dt);
  const dir = aimLantern(t, dt);
  placeMoonShadow();
  forest.updateLOD(camera.position);
  // once you're well inside the house the forest can't be seen; skip it
  forest.group.visible = (inOf(prog) < 0.35 || dive.phase === 2) && !params.has('nf');
  sky.position.copy(camera.position);
  skyMat.uniforms.uTime.value = t;
  snow.uniforms.uTime.value = t;
  snow.uniforms.uLampPos.value.copy(spot.position); snow.uniforms.uLampDir.value.copy(dir); snow.uniforms.uLampCos.value = Math.cos(spot.angle);
  reactor.step(camera.position, dir, spot.angle * 0.75, dt, t, force);
  for (const f of ctx.anim) f(t, dt);
  shows.update(t, dt, lerp(U0, U1, laneOf(prog)), inOf(prog) > 0.05);
  {
    const camU = lerp(U0, U1, laneOf(prog)), isIn = inOf(prog) > 0.05;
    const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const wasQ = queen.state.armed; queen.update(t, dt, camera.position, fwd, camU, isIn); if (wasQ && !queen.state.armed) sound.fx('show', 'queen');
    // Santa's close flyover: first as you come through the gatehouse, then every so often outside
    if (!isIn && !nav.glide && !(simT > finale.t0 && simT < finale.t0 + finale.dur) && !REVIEW) {
      // then, every 50 s, either a wide pass across the sky ahead or another flyover, in turn
      if (!flyOver.first && camU > 0.115 && camU < 0.2) { flyOver.first = true; if (flight.overhead(t, camera.position, frameAt(camU).t)) { flyOver.next = t + 50; flyOver.kind = 'cross'; } }
      else if (flyOver.first && t > flyOver.next) { if (flight.overhead(t, camera.position, frameAt(camU).t, false, false, flyOver.kind)) { flyOver.next = t + 50; flyOver.kind = flyOver.kind === 'cross' ? 'over' : 'cross'; } }
    }
    flight.update(t, dt, camera.position, isIn);
    const wasR = runner.state.armed; runner.update(t, dt, camU, isIn, camera.position); if (wasR && !runner.state.armed) sound.fx('show', 'elf');
    if (runner.state.mode === 'wave' && runner.state.modeT < dt * 1.5 && runner.state.active) sound.fx('show', 'elf');
    skater.update(t, dt, !isIn && Math.abs(camU - STREAM_U) * LEN < 45);
    mist.mat.uniforms.uT.value = t; mist.mat.uniforms.uAmt.value = 1 - smooth(0.1, 0.35, inOf(prog));
  }
  magic.update(t);
  assignLights();
  { const near = TREE.distanceTo(camera.position) < 18; tree.group.visible = near; treeFar.group.visible = !near; }
  pools.slice(0, NPOOLS).forEach((p, i) => { poolU[i].w = p.level; });
  // gate swings open as you reach it, workshop doors as you arrive
  if (ctx.gate) { const u = dive.phase === 2 ? U0 : lerp(U0, U1, laneOf(prog)); const k = smooth(ctx.gate.u - 0.04, ctx.gate.u - 0.008, u); for (const [h, sx] of ctx.gate.leaves) h.rotation.y = -sx * (k * k * (3 - 2 * k)) * 1.45; }
  ctx.workshop.setOpen(filmDoors ?? smooth(0.86, 0.98, laneOf(prog)), t);
  updateInterior(t, dt);
  {
    const lp = laneOf(prog), k = inOf(prog), uL = lerp(U0, U1, lp), isIn0 = k > 0.3;
    const moving = Math.abs(prog - lastProgS) / Math.max(dt, 1e-3) * 40; lastProgS = prog;
    const onBridge = Math.abs(uL - STREAM_U) * LEN < 6.2;
    const surface = k > 0.35 || onBridge ? 'wood' : 'snow';
    const nearFire = k > 0.3 ? smooth(0.3, 0.9, k) : 0;
    const near = (g, r) => (g ? smooth(r, r * 0.3, g.out.pos.distanceTo(camera.position)) : 0);
    const zones = isIn0 ? { choir: 0 } : { train: near(SG.train, 26), machine: near(SG.machine, 18), rink: smooth(40, 12, Math.abs(uL - STREAM_U) * LEN), choir: 0.15 + 0.85 * smooth(70, 22, SG.choir.out.pos.distanceTo(camera.position)) };
    sound.tick({ inside: smooth(0.15, 0.5, k), moving, surface, nearFire, zones });
    if (lp > 0.86 && lastLaneP <= 0.86) sound.fx('doorCreak');
    lastLaneP = lp;
  }
  const intro = document.getElementById('intro'); if (intro) intro.style.opacity = String((1 - smooth(0.0, 0.03, prog)) * smooth(0.6, 2.2, t - dive.endT) * (dive.phase === 2 ? 0 : 1));
  const bar = document.getElementById('bar'); if (bar) bar.style.transform = `scaleX(${prog})`;
  lens.ap = 0; lens.focus = 6; for (const L of filmLamps) L.intensity = 0; placeHero(filmHero, t, dt);
  if (filmCam) applyFilmCam(filmCam);
  holder.matrix.copy(camera.matrixWorld); holder.matrixWorldNeedsUpdate = true;
  moonL.position.copy(camera.position).addScaledVector(MOON_DIR, 10); moonL.target.position.copy(camera.position);
  renderGlobePortal(t);
  renderRinkMirror();
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, camera);
  // the lantern in your hand is drawn over everything, which wipes the depth: without it the picture
  // keeps its depth, and the film's lens can focus
  if (lantern.root.visible) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(lanternScene, camera); renderer.autoClear = true; }
  post.render(rt, camera, { focus: lens.focus, aperture: lens.ap, t, scene, ao: aoAmt, aoRadius: 0.35 });
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  makeTargets();
}
window.addEventListener('resize', resize);

// ---------------------------------------------------------------- bake still parts into a few big meshes
// Props are built from thousands of small parts; most never move. Sample the scene at several walk
// positions, reaction levels and times, keep anything that moved as is, and merge the rest per material.
say('Baking the scenery…');
await new Promise((r) => setTimeout(r, 20));
{
  const skipRoots = new Set([forest.group, tree.group, treeFar.group, dressed.group, sky, mountains.mesh, snow.points, ground, magic.points]);
  const keyOf = (o) => o.matrixWorld.elements.map((v) => v.toFixed(4)).join(',') + (o.visible ? 'v' : 'h');
  const localKey = (o) => o.matrix.elements.map((v) => v.toFixed(5)).join(',') + (o.visible ? 'v' : 'h');
  const localFirst = new Map(), localMoved = new Set();
  const snap = () => { const m = new Map(); scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh) { m.set(o, keyOf(o)); const lk = localKey(o); if (!localFirst.has(o)) localFirst.set(o, lk); else if (localFirst.get(o) !== lk) localMoved.add(o); } }); return m; };
  const saved = [prog, force, simT];
  let first = null; const moved = new Set();
  for (const [p, f, t] of [[0, 0, 1.0], [0.04, 1, 2.3], [0.97, 1, 3.1], [0.5, 0, 4.7], [1, 1, 5.35], [0.2, 1, 6.9]]) {
    prog = p; force = f; simT = t; frame(1 / 30);
    const s = snap();
    if (!first) first = s; else for (const [o, k] of s) if (first.get(o) !== k) moved.add(o);
  }
  [prog, force, simT] = saved; force = null;
  inside.group.visible = true; santa.root.visible = true;
  const under = (o) => { for (let q = o; q; q = q.parent) if (skipRoots.has(q) || q.userData.noBake) return true; return false; };
  const groups = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || moved.has(o) || !o.visible || under(o)) return;
    const m = o.material;
    if (Array.isArray(m) || m.isShaderMaterial || m.transparent || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; if (!vis) return;
    const g = o.geometry; if (!g.attributes.position || !g.attributes.normal) return;
    const hasColor = !!g.attributes.color;
    const key = `${m.uuid}|${o.castShadow}|${o.receiveShadow}|${hasColor}`;
    if (!groups.has(key)) groups.set(key, { m, cast: o.castShadow, recv: o.receiveShadow, hasColor, list: [] });
    groups.get(key).list.push(o);
  });
  let removed = 0, made = 0;
  for (const G of groups.values()) {
    if (G.list.length < 2) continue;
    const geos = G.list.map((o) => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const keep = ['position', 'normal', 'uv'].concat(G.hasColor ? ['color'] : []);
      for (const a of Object.keys(g.attributes)) if (!keep.includes(a)) g.deleteAttribute(a);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {};
      g.applyMatrix4(o.matrixWorld);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mm = new THREE.Mesh(merged, G.m); mm.castShadow = G.cast; mm.receiveShadow = G.recv; mm.matrixAutoUpdate = false;
    scene.add(mm); made++;
    for (const o of G.list) { o.parent.remove(o); removed++; }
  }
  // pass 2: parts that move only because their parent moves (a door's studs, an arm's cuff) are
  // merged per material inside that parent, so the motion stays and the draw calls go
  const groups2 = new Map();
  for (const o of moved) {
    if (!o.parent || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || localMoved.has(o) || !o.visible || under(o)) continue;
    const m = o.material;
    if (Array.isArray(m) || m.isShaderMaterial || m.transparent || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) continue;
    const g = o.geometry; if (!g.attributes.position || !g.attributes.normal) continue;
    const hasColor = !!g.attributes.color;
    const key = `${o.parent.uuid}|${m.uuid}|${o.castShadow}|${o.receiveShadow}|${hasColor}`;
    if (!groups2.has(key)) groups2.set(key, { parent: o.parent, m, cast: o.castShadow, recv: o.receiveShadow, hasColor, list: [] });
    groups2.get(key).list.push(o);
  }
  let removed2 = 0, made2 = 0;
  for (const G of groups2.values()) {
    if (G.list.length < 2) continue;
    const geos = G.list.map((o) => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const keep = ['position', 'normal', 'uv'].concat(G.hasColor ? ['color'] : []);
      for (const a of Object.keys(g.attributes)) if (!keep.includes(a)) g.deleteAttribute(a);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {}; o.updateMatrix(); g.applyMatrix4(o.matrix); return g;
    });
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const mm = new THREE.Mesh(merged, G.m); mm.castShadow = G.cast; mm.receiveShadow = G.recv;
    G.parent.add(mm); made2++;
    for (const o of G.list) { o.parent.remove(o); removed2++; }
  }
  frame(1 / 60);
  console.log(`baked ${removed} still parts into ${made} meshes; merged ${removed2} parts riding on moving groups into ${made2}`);
}

say('Compiling shaders…');
await new Promise((r) => setTimeout(r, 20));
frame(0.016);
await renderer.compileAsync?.(scene, camera);
say('');
document.body.classList.add('ready');
// debug switches for profiling: ?nf (no forest) ?ns (no spot shadow) ?nm (no moon shadow) ?nt (no great tree) ?nsnow
if (params.has('nf')) forest.group.visible = false;
if (params.has('ns')) spot.castShadow = false;
if (params.has('nm')) moon.castShadow = false;
if (params.has('nt')) { tree.group.visible = false; treeFar.group.visible = false; dressed.group.visible = false; }
if (params.has('nsnow')) snow.points.visible = false;
// adaptive resolution: keep the frame time near the target by scaling the pixel ratio
const MAX_DPR = dpr, MIN_DPR = Math.min(dpr, 1.0); // never drop below 1x: it has to stay sharp
let curDpr = dpr, acc = 0, nAcc = 0, lastT = performance.now();
const dprHist = {};
let jsAcc = 0;
if (!REVIEW) renderer.setAnimationLoop(() => {
  const j0 = performance.now(); frame(); jsAcc += performance.now() - j0;
  const now = performance.now(); acc += now - lastT; nAcc++; lastT = now;
  if (acc > 1200) {
    const avg = acc / nAcc; window.__js = +(jsAcc / nAcc).toFixed(1); jsAcc = 0; acc = 0; nAcc = 0;
    // remember how fast each resolution ran; only stay lower if going lower actually helped
    const key = (d) => d.toFixed(2);
    dprHist[key(curDpr)] = avg;
    let next = curDpr;
    const down = Math.max(MIN_DPR, curDpr * 0.85), up = Math.min(MAX_DPR, curDpr / 0.85);
    if (avg > 30 && curDpr > MIN_DPR && !(dprHist[key(down)] > avg * 0.9)) next = down;
    else if (curDpr < MAX_DPR && (avg < 18 || (dprHist[key(up)] !== undefined && dprHist[key(up)] < avg * 1.12))) next = up;
    if (Math.abs(next - curDpr) > 0.04) { curDpr = next; renderer.setPixelRatio(curDpr); resize(); }
    window.__dpr = curDpr;
  }
});

// ---------------------------------------------------------------- review hooks (used by shots.mjs)
// __view({ p, aim: [x, y], force: 0|1|null, t, settle }) renders one frame at progress p.
window.__view = (o = {}) => {
  prog = o.p ?? prog; if (o.aim) mouse.set(o.aim[0], o.aim[1]), mouseS.set(o.aim[0], o.aim[1]);
  if (o.t !== undefined) simT = o.t;
  force = o.force === undefined ? null : o.force;
  const n = o.settle ?? 30;
  for (let i = 0; i < n; i++) frame(1 / 30);
  return { cam: camera.position.toArray().map((v) => +v.toFixed(2)), u: +lerp(U0, U1, prog).toFixed(4) };
};
// free camera for close-ups: __cam({ pos, look, fov })
// st: a camera on the lane `back` metres before a station, `side` metres right, `h` up, looking at
// its focus; work: a position given relative to the old workshop spot (z -146.5), moved with it
const OLD_WORK_Z = -146.5;
window.__cam = (o) => {
  if (o.force !== undefined) force = o.force;
  const stCam = o.st ? shows.stations.find((x) => x.name === o.st) : null;
  if (stCam && o.p === undefined) prog = clamp((stCam.u - (o.back ?? 6) / LEN - U0) / (U1 - U0), 0, 1) * LANE_END;
  if (o.p !== undefined) prog = o.p;
  for (let i = 0; i < (o.settle || 3); i++) frame(1 / 30);
  if (o.obj && window.__objs) { const h = window.__objs[o.obj](); camera.position.copy(h).add(new THREE.Vector3(...o.off)); camera.lookAt(h.clone().add(new THREE.Vector3(...(o.lookOff || [0, 0, 0])))); }
  else if (o.globe && window.__globe) { const h = window.__globe.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.15, 0)); camera.position.copy(h).add(new THREE.Vector3(...o.globe)); camera.lookAt(h); }
  else if (o.santa && window.__santaHead) { const h = window.__santaHead(); camera.position.copy(h).add(new THREE.Vector3(...o.santa)); camera.lookAt(h.clone().add(new THREE.Vector3(...(o.lookOff || [0, 0, 0])))); }
  else if (stCam) { const f = frameAt(stCam.u - (o.back ?? 6) / LEN); camera.position.copy(f.p).addScaledVector(f.right, o.side || 0); camera.position.y = heightAt(camera.position.x, camera.position.z) + (o.h ?? 1.6); camera.lookAt(stCam.focus.clone().add(new THREE.Vector3(...(o.lookOff || [0, 0, 0])))); }
  else if (o.work) { const dz = WORK_Z - OLD_WORK_Z; camera.position.set(o.pos[0], o.pos[1], o.pos[2] + dz); camera.lookAt(o.look[0], o.look[1], o.look[2] + dz); }
  else { camera.position.set(...o.pos); camera.lookAt(...o.look); } camera.fov = o.fov || 45; camera.updateProjectionMatrix();
  lantern.root.visible = o.lantern ?? false;
  renderGlobePortal(simT);
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  if (lantern.root.visible) { holder.matrix.copy(camera.matrixWorld); renderer.autoClear = false; renderer.clearDepth(); renderer.render(lanternScene, camera); renderer.autoClear = true; }
  post.render(rt, camera, { focus: 6, aperture: 0, t: simT, scene, ao: aoAmt, aoRadius: 0.35 });
  camera.fov = 52; camera.updateProjectionMatrix(); lantern.root.visible = true;
};
window.__info = () => ({ gpu: (() => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, len: LEN, U1 });
forest.group.name = 'forest'; tree.group.name = 'tree'; treeFar.group.name = 'treeFar'; dressed.group.name = 'dressed'; WG.name = 'workshop';
window.__dbg = { extra: { mountains: mountains.mesh, market: SG.market.out.stalls[0].root, gatehouse: SG.gate.out.group, wonder: SG.wonder && SG.wonder.out.group, train: SG.train && SG.train.out.group, trainCars: SG.train && SG.train.out.cars, machine: SG.machine && SG.machine.out.group, choir: SG.choir.out.group, wish: SG.wish.out.group, flight: flight.root, mist: mist.points, cocoa: SG.cocoa.out.group, ginger: SG.ginger.out.group, queen: queen.root, skater: skater.elf.root, runner: runner.elf.root, interior: inside.group, magic: magic.points, sky }, workshop: WG, scene, renderer, moon, spot, forest, tree, treeFar, dressed, ground, snow, post, rt, camera, frame: (dt) => frame(dt) };
window.__gift = (state, s = 0) => { if (state === 'open') { setGift('table'); G.state = 'opening'; G.t0 = simT - s; } else setGift(state); };
window.__objs = { trainStop: () => SG.train.out.group.localToWorld(new THREE.Vector3(0, 0, 0)), market: () => SG.market.out.focus.clone(), nut: () => at(ST.nut, 0).add(V(0, 1.8, 0)), tree: () => TREE.clone(), choir: () => SG.choir.out.focus.clone(), wish: () => SG.wish.out.focus.clone(), gate: () => SG.gate.out.group.position.clone(), wonder: () => SG.wonder.out.focus.clone(), rink: () => rink.focus.clone(), train: () => SG.train.out.focus.clone(), machine: () => SG.machine.out.focus.clone(), sleigh: () => flight.root.getWorldPosition(new THREE.Vector3()), skater: () => skater.elf.root.getWorldPosition(new THREE.Vector3()), ginger: () => SG.ginger.out.pos.clone(), cocoa: () => SG.cocoa.out.pos.clone(), elf: () => runner.elf.root.getWorldPosition(new THREE.Vector3()), queen: () => queen.root.getWorldPosition(new THREE.Vector3()) };
window.__flyDbg = () => flight.debug();
window.__flyover = (kind = 'over') => { const camU = lerp(U0, U1, laneOf(prog)); flight.overhead(simT, camera.position, frameAt(camU).t, true, false, kind); return flight.overheadTimes(); };
window.__queen = (s = 4) => { const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(); queen.trigger(simT - s, camera.position.clone(), fwd); };
window.__runner = (gapM = 9) => { const camU = lerp(U0, U1, laneOf(prog)); runner.start(camU); runner.state.d = camU * LEN + gapM; };
window.__show = (name, s = 2) => { const st = shows.stations.find((x) => x.name === name); shows.trigger(st, simT - s); };
window.__rtP = () => rtP; window.__portalCam = portalCam; window.__dive = dive; window.__globeDive = () => startDive();
// film hooks: step the scene by exactly dt with a scripted walk (lane fraction u of the lane, or k
// indoors), lantern aim and optional camera; sound events are logged with their scene time so the
// soundtrack can be rendered offline to match
const soundLog = [];
if (REVIEW) { sound.fx = (name, ...args) => soundLog.push({ t: simT, name, args }); sound.tick = (o) => soundLog.push({ t: simT, tick: o }); }
window.__film = {
  info: () => ({ U1, LEN, STREAM_U, stations: shows.stations.map((s) => ({ name: s.name, u: s.u, lead: s.lead, dur: s.dur })) }),
  reset(t = 0) { simT = t; soundLog.length = 0; prog = 0; dive.phase = 0; dive.endT = -99; for (const st of shows.stations) { st.armed = true; st.playing = -1; } },
  step(o) {
    // once the globe dive has begun the dive steers the camera (and leaves you at the gate)
    const steered = dive.phase || dive.endT > 0;
    if (o.u !== undefined && !steered) prog = (o.u / U1) * LANE_END;
    if (o.k !== undefined && !steered) prog = LANE_END + o.k * (1 - LANE_END);
    if (o.aim) { mouse.set(o.aim[0], o.aim[1]); mouseS.set(o.aim[0], o.aim[1]); }
    filmCam = o.cam || null; filmHero = o.hero || null; filmWalk = o.glide ? 'glide' : !!o.walk; filmEye = o.eye || 0; filmAurora = (o.cam && o.cam.aurora) ?? 1; filmDoors = o.doors ?? null; runner.state.film = o.elf || null;
    if (o.glide && !steered) { const n = Math.floor(o.u * LEN / 1.55); if (n === povFoot + 1) soundLog.push({ t: simT, name: 'footfall', args: ['snow'] }); povFoot = n; }
    // a glide between attractions: the crane lift, and the shows passed on the way kept quiet
    nav.lift = o.lift || 0; shows.hold = !!o.hold;
    if (o.cut && !o.keepSky) flight.cue(o.sky);
    if (o.cut) { attn.k = 0; attn.t0 = -99; flyOver.k = 0; gaze.on = false; const kk = inOf(prog); lastU = kk > 0 ? kk : lerp(U0, U1, laneOf(prog)); lastProgS = prog; swing = 0; swingV = 0; }
    if (!filmCam && camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
    if (!filmCam) lantern.root.visible = !filmHero;      // he carries the lantern when he is in the picture
    frame(o.dt);
    return simT;
  },
  gift: () => giftAction(),
  train: ([a, v]) => SG.train.out.cue(a, v),
  dive: ([d1, d2]) => { dive.D1 = d1; dive.D2 = d2; },
  flyover: (kind) => { const camU = lerp(U0, U1, laneOf(prog)); flight.overhead(simT, camera.position, frameAt(camU).t, true, true, kind); soundLog.push({ t: simT, name: 'show', args: ['flyover'] }); },
  runner: (gap) => { window.__runner(gap); soundLog.push({ t: simT, name: 'show', args: ['elf'] }); },
  queen: (s) => { window.__queen(s); soundLog.push({ t: simT, name: 'show', args: ['queen'] }); },
  // a big shell for the wide shot: a ball of sparks with a ring through it, and the glow it throws
  firework: ([x, y, z, c = 0, size = 1]) => {
    const p = V(x, y, z), sets = [[new THREE.Color(5, 2.3, 0.4), new THREE.Color(5, 3.4, 1.2)], [new THREE.Color(5, 0.35, 0.3), new THREE.Color(5, 1.5, 0.8)], [new THREE.Color(0.3, 4.4, 0.8), new THREE.Color(2.2, 4.6, 1.4)], [new THREE.Color(0.5, 1.3, 5.4), new THREE.Color(1.8, 3, 5.4)]][c].map((q) => q.clone().multiplyScalar(0.8));   // (hundreds of sparks overlap as it opens: brighter than this and the shell is a white ball)
    magic.now = simT;
    magic.burst(p, { n: 620, speed: 25 * size, up: 0.02, cols: sets, life: 2.6, size: 0.42 * size, gravity: 1.5, drag: 1.7 });
    magic.burst(p, { n: 160, speed: 13 * size, up: 0.02, cols: [sets[1]], life: 1.8, size: 0.32 * size, gravity: 1.2, drag: 1.7, delay: 0.05 });
    magic.burst(p, { n: 200, speed: 12 * size, up: 0, cols: [new THREE.Color(5, 4.2, 2.6)], life: 2.9, size: 0.16 * size, gravity: 2.6, drag: 1.5, delay: 0.35 });
    magic.flash(p.clone(), { peak: 45, dur: 0.9, distance: 60 });
  },
  // start a station's show on cue (its sound is logged like any other)
  show: (name) => { const s = shows.stations.find((x) => x.name === name); shows.trigger(s, simT); },
  // keep a station's show from starting by itself, so the film can place it
  quiet: (name) => { shows.stations.find((x) => x.name === name).quiet = true; },
  treeDark: () => { finale.cold = true; },
  clear: () => { const p = camera.position; return p.y - heightAt(p.x, p.z); },
  log: () => soundLog,
};
window.__ready = Promise.resolve(true);
