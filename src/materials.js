// Material library: every surface gets procedural colour / roughness / normal maps from textures.js.
import * as THREE from 'three';
import * as T from './textures.js';

export function makeMaterials(Q = 1) {
  const s = (n) => Math.max(256, Math.round(n * Q));
  const tex = {
    snow: T.snowSet({ size: s(1024), seed: 9 }),
    crust: T.crustSet({ size: s(1024), seed: 171 }),
    stone: T.stoneWallSet({ size: s(1024), seed: 101, tint: 0x8d8a86 }),
    stoneDark: T.stoneWallSet({ size: s(1024), rows: 9, seed: 103, tint: 0x6c6a6a, frost: 0.8 }),
    siding: T.sidingSet({ size: s(1024), seed: 111, paint: 0x8e1b1b }),
    sidingGreen: T.sidingSet({ size: s(1024), boards: 5, seed: 112, paint: 0x1f4a33 }),
    candy: T.candySet({ size: s(512), turns: 2 }),
    candyPole: T.candySet({ size: s(1024), turns: 3, seed: 122 }),
    fur: T.furSet({ size: s(1024), seed: 131 }),
    furPale: T.furSet({ size: s(512), seed: 132, base: 0xb9a68e, tip: 0xf0e6d6 }),
    ice: T.iceSet({ size: s(1024), seed: 141 }),
    felt: T.feltSet({ size: s(512), seed: 151 }),
    carrot: T.carrotSet({ size: 256, seed: 161 }),
    iron: T.ironSet({ size: s(512), seed: 181 }),
    bark: T.barkSet({ size: s(512), seed: 17 }),
    barkBirch: T.barkSet({ size: s(512), seed: 19, base: 0x5a4a3c }),
    plank: T.woodSet({ size: s(1024), aspect: 1, boards: 5, joints: 1, seed: 42, light: 0x8a6a4a, dark: 0x3c2a1c, ringFreq: 10, gap: 0.01, wear: 0.7 }),
    timber: T.woodSet({ size: s(1024), aspect: 1, boards: 1, seed: 44, light: 0x7a5636, dark: 0x3a2414, ringFreq: 7, gap: 0, wear: 0.5 }),
    door: T.woodSet({ size: s(1024), aspect: 1, boards: 6, seed: 45, light: 0x7c4a28, dark: 0x3a1c0c, ringFreq: 12, gap: 0.008, wear: 0.4, stains: 2 }),
    lacquer: T.paintSet({ size: s(512), seed: 23 }),
    brushed: T.brushedSet({ size: s(512), seed: 29 }),
    cloth: T.clothSet({ size: s(512), seed: 21 }),
    knitRed: T.knitSet({ seed: 4 }),
    knitStripe: T.knitSet({ seed: 6, cols: 20, rows: 32, stripes: [[0, 0.5, 0xa8161c], [0.5, 1, 0xf3ece0]] }),
    furWhite: T.furSet({ size: s(1024), seed: 133, base: 0xd9d4cc, tip: 0xffffff, clump: 1.6 }),
    plaster: T.plasterSet({ size: s(1024), seed: 5, base: 0xe3d2b2 }),
    floor: T.woodSet({ size: s(1024), aspect: 1, boards: 7, joints: 2, seed: 46, light: 0x8d5d37, dark: 0x3a2213, ringFreq: 11, gap: 0.012, wear: 0.6 }),
    walnut: T.woodSet({ size: s(1024), aspect: 1, boards: 1, seed: 43, light: 0x84522e, dark: 0x3b2012, ringFreq: 16, gap: 0, wear: 0.1 }),
    logEnd: T.endGrainSet({ size: 512, seed: 31, burning: true }),
    skin: T.feltSet({ size: 256, seed: 155 }),
    stoneIn: T.fieldstoneSet({ size: s(2048), n: 7, seed: 211 }),
    brickSoot: T.brickSet({ size: s(1024), rows: 16, cols: 4, seed: 8, soot: 1.0 }),
    skinFine: T.skinSet({ size: s(1024), seed: 301 }),
    velvet: T.velvetSet({ size: s(1024), seed: 311 }),
    feltFine: T.feltFineSet({ size: s(1024), seed: 321 }),
    brickRed: T.brickSet({ size: s(2048), rows: 30, cols: 9, seed: 12, palette: [0x8a2a1c, 0x9a3322, 0x7a2418, 0xa33c28, 0x6c2016, 0x93301f, 0x5e1c14], mortar: 0xcfc4b2 }),
    knitGreen: T.knitSet({ seed: 5, stripes: [[0, 0.62, 0x1f4d33], [0.62, 0.7, 0xf2ead8], [0.7, 0.78, 0x9e1b1f], [0.78, 1, 0xf2ead8]] }),
  };
  const rep = (set, x, y = x) => T.repeatSet(set, x, y);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = { tex, rep };

  M.stripe = phys({ ...rep(tex.knitStripe, 2, 5), sheen: 0.25, sheenColor: new THREE.Color(0.7, 0.45, 0.4), sheenRoughness: 0.7, normalScale: new THREE.Vector2(1.2, 1.2) });
  M.elfGreen = phys({ ...rep(tex.feltFine, 3, 3), color: 0x1f6e36, sheen: 0.8, sheenColor: new THREE.Color(0.45, 0.9, 0.55), sheenRoughness: 0.55, roughness: 0.9, normalScale: new THREE.Vector2(0.9, 0.9) });
  M.elfRed = phys({ ...rep(tex.feltFine, 3, 3), color: 0xa3121c, sheen: 0.8, sheenColor: new THREE.Color(1, 0.45, 0.4), sheenRoughness: 0.55, roughness: 0.9, normalScale: new THREE.Vector2(0.9, 0.9) });
  M.furWhite = phys({ ...tex.furWhite, color: 0xffffff, sheen: 1, sheenColor: new THREE.Color(1, 1, 1), sheenRoughness: 0.6, roughness: 0.9, normalScale: new THREE.Vector2(1.6, 1.6) });
  // crushed red velvet: deep in the folds, a pinkish sheen where the pile turns to the light
  M.suit = phys({ ...rep(tex.velvet, 3, 3), color: 0x8e0b12, sheen: 1, sheenColor: new THREE.Color(1, 0.36, 0.34), sheenRoughness: 0.38, roughness: 0.8, normalScale: new THREE.Vector2(0.6, 0.6) });
  M.brickRed = std({ ...rep(tex.brickRed, 1, 1), normalScale: new THREE.Vector2(1.3, 1.3) });
  M.skin = phys({ ...tex.skin, color: 0xf3d2c2, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(1, 0.75, 0.65), clearcoat: 0.1, clearcoatRoughness: 0.5, normalScale: new THREE.Vector2(0.15, 0.15) });
  M.cheek = phys({ color: 0xeeb3a2, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(1, 0.7, 0.6) });
  M.bootLeather = phys({ ...rep(tex.cloth, 3, 3), color: 0x0c0a09, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15, normalScale: new THREE.Vector2(0.3, 0.3) });
  M.glove = phys({ ...rep(tex.felt, 2, 2), color: 0xf4f0e8, sheen: 0.7, sheenColor: new THREE.Color(1, 1, 1), roughness: 0.85 });
  M.plaster = std({ ...rep(tex.plaster, 1, 1) });
  M.floor = phys({ ...rep(tex.floor, 1, 1), clearcoat: 0.3, clearcoatRoughness: 0.4 });
  M.walnut = phys({ ...tex.walnut, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  M.logEnd = std({ ...tex.logEnd, emissive: 0xffffff, emissiveIntensity: 4 });
  M.brassPolished = phys({ color: 0xe6b96c, metalness: 1, roughness: 0.14 });
  M.iris = phys({ color: 0x3a6a9a, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
  M.sclera = phys({ color: 0xf6f2ee, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  M.stoneIn = std({ ...rep(tex.stoneIn, 1, 1), normalScale: new THREE.Vector2(1.6, 1.6) });
  M.brickSoot = std({ ...rep(tex.brickSoot, 1, 1) });
  M.snow = std({ ...rep(tex.crust, 1, 1), color: 0xffffff, normalScale: new THREE.Vector2(0.7, 0.7) });
  M.snowSoft = std({ ...rep(tex.snow, 1, 1), color: 0xffffff });
  M.stone = std({ ...rep(tex.stone, 1, 1) });
  M.stoneDark = std({ ...rep(tex.stoneDark, 1, 1) });
  M.siding = std({ ...rep(tex.siding, 1, 1) });
  M.sidingGreen = std({ ...rep(tex.sidingGreen, 1, 1) });
  M.candy = phys({ ...tex.candy, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.3, sheenColor: new THREE.Color(1, 0.8, 0.8) });
  M.candyPole = phys({ ...tex.candyPole, clearcoat: 1, clearcoatRoughness: 0.06 });
  M.fur = phys({ ...tex.fur, sheen: 1, sheenColor: new THREE.Color(0.85, 0.7, 0.55), sheenRoughness: 0.55, normalScale: new THREE.Vector2(1.2, 1.2) });
  M.furPale = phys({ ...tex.furPale, sheen: 1, sheenColor: new THREE.Color(1, 0.95, 0.9), sheenRoughness: 0.5, normalScale: new THREE.Vector2(1.2, 1.2) });
  M.ice = phys({ ...rep(tex.ice, 1, 1), clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1, ior: 1.31 });
  M.feltBlack = phys({ ...tex.felt, color: 0x141416, sheen: 1, sheenColor: new THREE.Color(0.35, 0.35, 0.4), sheenRoughness: 0.4 });
  M.velvetRed = phys({ ...tex.felt, color: 0x8a0f16, sheen: 1, sheenColor: new THREE.Color(1, 0.35, 0.35), sheenRoughness: 0.35, roughness: 0.85 });
  M.velvetGreen = phys({ ...tex.felt, color: 0x15402a, sheen: 1, sheenColor: new THREE.Color(0.4, 0.9, 0.6), sheenRoughness: 0.35 });
  M.carrot = std({ ...tex.carrot });
  M.coal = phys({ color: 0x0b0b0c, roughness: 0.35, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.3, normalMap: tex.stoneDark.normalMap, normalScale: new THREE.Vector2(2, 2) });
  M.iron = phys({ ...tex.iron, metalness: 0.75, clearcoat: 0.15, clearcoatRoughness: 0.6 });
  M.bark = std({ ...rep(tex.bark, 1, 3) });
  M.twig = std({ ...rep(tex.barkBirch, 1, 4), color: 0x9a8a7a });
  M.plank = std({ ...rep(tex.plank, 1, 1) });
  M.timber = std({ ...rep(tex.timber, 1, 1) });
  M.door = phys({ ...rep(tex.door, 1, 1), clearcoat: 0.25, clearcoatRoughness: 0.5 });
  M.paintRed = phys({ ...rep(tex.lacquer, 1, 1), color: 0x9a1418, clearcoat: 0.9, clearcoatRoughness: 0.08 });
  M.paintGreen = phys({ ...rep(tex.lacquer, 1, 1), color: 0x1b4a30, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  M.paintCream = phys({ ...rep(tex.lacquer, 1, 1), color: 0xeee4d0, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  M.paintBlue = phys({ ...rep(tex.lacquer, 1, 1), color: 0x1c2f5e, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  M.paintBlack = phys({ ...rep(tex.lacquer, 1, 1), color: 0x111114, clearcoat: 0.9, clearcoatRoughness: 0.08 });
  M.paintWhite = phys({ ...rep(tex.lacquer, 1, 1), color: 0xf2efe8, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  M.gold = phys({ color: 0xe0ae58, metalness: 1, roughness: 0.22, roughnessMap: tex.brushed.roughnessMap, clearcoat: 0.5, clearcoatRoughness: 0.1 });
  M.goldLeaf = phys({ color: 0xf0c060, metalness: 1, roughness: 0.3, normalMap: tex.felt.normalMap, normalScale: new THREE.Vector2(0.15, 0.15) });
  M.brass = phys({ color: 0xc99550, metalness: 1, roughness: 0.32, roughnessMap: tex.brushed.roughnessMap, normalMap: tex.brushed.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.2, clearcoatRoughness: 0.3 });
  M.brassDark = phys({ color: 0x8a6232, metalness: 1, roughness: 0.45, roughnessMap: tex.iron.roughnessMap });
  M.silver = phys({ color: 0xdfe3e8, metalness: 1, roughness: 0.12 });
  M.leather = phys({ ...rep(tex.cloth, 4, 4), color: 0x6a1410, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  M.leatherBrown = phys({ ...rep(tex.cloth, 4, 4), color: 0x3c2414, roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  M.hoof = phys({ color: 0x1c1612, roughness: 0.4, clearcoat: 0.5 });
  M.antler = phys({ ...rep(tex.barkBirch, 1, 3), color: 0xc8b496, roughness: 0.6, clearcoat: 0.2, normalScale: new THREE.Vector2(0.5, 0.5) });
  M.eye = phys({ color: 0x050403, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.0 });
  M.nose = phys({ color: 0x1a1414, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  M.knitRed = phys({ ...tex.knitRed, sheen: 0.55, sheenColor: new THREE.Color(0.9, 0.35, 0.32), sheenRoughness: 0.75, normalScale: new THREE.Vector2(1.4, 1.4) });
  M.knitGreen = phys({ ...tex.knitGreen, sheen: 0.55, sheenColor: new THREE.Color(0.45, 0.8, 0.5), sheenRoughness: 0.75, normalScale: new THREE.Vector2(1.4, 1.4) });
  M.burlap = std({ ...rep(tex.cloth, 3, 3), color: 0x9a7a52, roughness: 0.95, normalScale: new THREE.Vector2(2, 2) });
  M.sackRed = phys({ ...rep(tex.cloth, 4, 4), color: 0x7a1414, sheen: 0.8, sheenColor: new THREE.Color(1, 0.4, 0.4), sheenRoughness: 0.5 });
  M.hay = std({ ...rep(tex.fur, 2, 1), color: 0xd8b060, roughness: 0.9 });
  M.paper = std({ color: 0xf0e8d8, roughness: 0.85, normalMap: tex.felt.normalMap, normalScale: new THREE.Vector2(0.2, 0.2) });
  M.holly = phys({ color: 0x0f3a1c, roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  M.berry = phys({ color: 0xa0080e, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 });
  M.needle = std({ color: 0x173d22, roughness: 0.6 });
  M.wax = phys({ color: 0xf2e6cc, roughness: 0.45, sheen: 0.5, sheenColor: new THREE.Color(1, 0.9, 0.7), emissive: 0x3a1c06, emissiveIntensity: 0.5 });
  M.waxRed = phys({ color: 0xa3161c, roughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color(1, 0.6, 0.5), emissive: 0x2a0602, emissiveIntensity: 0.6 });
  M.flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), toneMapped: false });
  M.glass = phys({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide });
  M.icicle = phys({ color: 0xd8ecff, roughness: 0.06, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.31, specularIntensity: 1, emissive: 0x0a1424, emissiveIntensity: 1 });
  M.baubleRed = phys({ color: 0x9a0d12, metalness: 0.9, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 });
  M.baubleGold = phys({ color: 0xd8a64a, metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.baubleGreen = phys({ color: 0x0f4a2a, metalness: 0.8, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 });
  M.baubleSilver = phys({ color: 0xdfe3e8, metalness: 1, roughness: 0.06 });
  M.baubleMatte = phys({ color: 0x7e1418, metalness: 0.2, roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color(1, 0.5, 0.5) });
  return M;
}
