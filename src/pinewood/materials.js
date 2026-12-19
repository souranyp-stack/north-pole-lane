// Material library. Each surface gets colour, roughness and normal maps generated in textures.js,
// plus physically based parameters (clearcoat for varnish, metalness for brass, sheen for wool).
import * as THREE from 'three';
import * as T from './textures.js';

export function makeMaterials(Q = 1) {
  const s = (n) => Math.max(256, Math.round(n * Q));
  const tex = {
    desk: T.woodSet({ size: s(2048), aspect: 2, boards: 4, seed: 41, light: 0xae7c4c, dark: 0x5a3518, ringFreq: 8, warpAmt: 1.9, ringContrast: 0.6, stains: 2, scratches: 60, wear: 0.5 }),
    floor: T.woodSet({ size: s(1024), aspect: 1, boards: 7, joints: 2, seed: 42, light: 0x8d5d37, dark: 0x3a2213, ringFreq: 11, gap: 0.012, wear: 0.6 }),
    walnut: T.woodSet({ size: s(1024), aspect: 1, boards: 1, seed: 43, light: 0x84522e, dark: 0x3b2012, ringFreq: 16, gap: 0, wear: 0.1 }),
    pine: T.woodSet({ size: s(1024), aspect: 1, boards: 1, seed: 44, light: 0xe0b985, dark: 0xa8774a, ringFreq: 6, gap: 0, wear: 0 }),
    plaster: T.plasterSet({ size: s(1024), seed: 5, base: 0xdccbab }),
    plasterW: T.plasterSet({ size: s(512), seed: 6, base: 0xf2f0ea, var: 0.08 }),
    paint: T.paintSet({ size: s(512), seed: 23 }),
    brick: T.brickSet({ size: s(1024), rows: 16, cols: 4, seed: 7, soot: 0.0 }),
    brickSoot: T.brickSet({ size: s(1024), rows: 16, cols: 4, seed: 8, soot: 1.0 }),
    bark: T.barkSet({ size: s(512), seed: 17 }),
    cloth: T.clothSet({ size: s(512), seed: 21 }),
    knitRed: T.knitSet({ seed: 4 }),
    knitGreen: T.knitSet({ seed: 5, stripes: [[0, 0.62, 0x1f4d33], [0.62, 0.7, 0xf2ead8], [0.7, 0.78, 0x9e1b1f], [0.78, 1, 0xf2ead8]] }),
    brushed: T.brushedSet({ size: s(512), seed: 29 }),
    snow: T.snowSet({ size: s(1024), seed: 9 }),
    cobble: T.cobbleSet({ size: s(1024), seed: 13 }),
    logEnd: T.endGrainSet({ size: 512, seed: 31, burning: true }),
    logEndCold: T.endGrainSet({ size: 512, seed: 32, burning: false }),
  };
  const rep = (set, x, y = x) => T.repeatSet(set, x, y);
  const M = {};
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);

  M.desk = phys({ ...tex.desk, color: 0xffffff, clearcoat: 0.45, clearcoatRoughness: 0.32, normalScale: new THREE.Vector2(0.8, 0.8) });
  M.floor = phys({ ...rep(tex.floor, 1, 1), clearcoat: 0.25, clearcoatRoughness: 0.45 });
  M.walnut = phys({ ...tex.walnut, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  M.walnutBox = (r = 1) => phys({ ...rep(tex.walnut, r, r), clearcoat: 0.6, clearcoatRoughness: 0.2 });
  M.pine = phys({ ...tex.pine, clearcoat: 0.0, roughness: 1 });
  M.plaster = new THREE.MeshStandardMaterial({ ...rep(tex.plaster, 1, 1) });
  M.paintGreen = phys({ ...rep(tex.paint, 1, 1), color: 0x24402f, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  M.paintCream = phys({ ...rep(tex.paint, 1, 1), color: 0xe9e0cc, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  M.paintRed = phys({ ...rep(tex.paint, 1, 1), color: 0x8e1d1f, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  M.brick = new THREE.MeshStandardMaterial({ ...rep(tex.brick, 1, 1) });
  M.brickSoot = new THREE.MeshStandardMaterial({ ...rep(tex.brickSoot, 1, 1) });
  M.bark = new THREE.MeshStandardMaterial({ ...rep(tex.bark, 1, 3) });
  M.brass = phys({ color: 0xd9a860, metalness: 1, roughness: 0.28, roughnessMap: tex.brushed.roughnessMap, normalMap: tex.brushed.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.3, clearcoatRoughness: 0.15 });
  M.brassPolished = phys({ color: 0xe6b96c, metalness: 1, roughness: 0.14 });
  M.steel = phys({ color: 0xc8ccd0, metalness: 1, roughness: 0.22, roughnessMap: tex.brushed.roughnessMap, normalMap: tex.brushed.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  M.iron = phys({ color: 0x1a1a1c, metalness: 0.85, roughness: 0.55 });
  M.ceramic = phys({ color: 0xf1e9db, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0 });
  M.ceramicRed = phys({ color: 0x8a1a1c, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.cocoa = phys({ color: 0x3a1c0e, roughness: 0.15, clearcoat: 0.6 });
  M.marshmallow = phys({ color: 0xfbf4ea, roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color(1, 1, 1), sheenRoughness: 0.6 });
  M.clothRed = phys({ ...rep(tex.cloth, 2, 2), color: 0x7c1a1c, sheen: 1, sheenColor: new THREE.Color(0.9, 0.4, 0.4), sheenRoughness: 0.5 });
  M.clothGreen = phys({ ...rep(tex.cloth, 2, 2), color: 0x1d3f2c, sheen: 1, sheenColor: new THREE.Color(0.4, 0.7, 0.5), sheenRoughness: 0.5 });
  M.clothBlue = phys({ ...rep(tex.cloth, 2, 2), color: 0x1b2b4a, sheen: 1, sheenColor: new THREE.Color(0.4, 0.5, 0.8), sheenRoughness: 0.5 });
  M.clothCream = phys({ ...rep(tex.cloth, 2, 2), color: 0xd9ccb0, sheen: 1, sheenColor: new THREE.Color(1, 1, 1), sheenRoughness: 0.5 });
  M.knitRed = phys({ ...tex.knitRed, sheen: 0.55, sheenColor: new THREE.Color(0.9, 0.35, 0.32), sheenRoughness: 0.75, normalScale: new THREE.Vector2(1.4, 1.4) });
  M.knitGreen = phys({ ...tex.knitGreen, sheen: 0.55, sheenColor: new THREE.Color(0.45, 0.8, 0.5), sheenRoughness: 0.75, normalScale: new THREE.Vector2(1.4, 1.4) });
  M.paper = new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.9 });
  M.pages = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.95 });
  M.leather = phys({ ...rep(tex.cloth, 4, 4), color: 0x4a2a18, roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  M.snow = new THREE.MeshStandardMaterial({ ...rep(tex.snow, 1, 1), color: 0xffffff });
  M.cobble = new THREE.MeshStandardMaterial({ ...rep(tex.cobble, 1, 1) });
  M.logEnd = new THREE.MeshStandardMaterial({ ...tex.logEnd, emissive: 0xffffff, emissiveIntensity: 4 });
  M.logEndCold = new THREE.MeshStandardMaterial({ ...tex.logEndCold });
  M.charcoal = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.95 });
  M.needle = new THREE.MeshStandardMaterial({ color: 0x163a1c, roughness: 0.6 });
  M.holly = phys({ color: 0x0f3a1c, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  M.berry = phys({ color: 0xa0080e, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 });
  M.wax = phys({ color: 0xf2e6cc, roughness: 0.45, transmission: 0.0, sheen: 0.4, sheenColor: new THREE.Color(1, 0.9, 0.7) });
  M.flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.7), toneMapped: false });
  M.ice = phys({ color: 0xdfefff, roughness: 0.05, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.75, clearcoat: 1 });
  // baubles
  M.baubleRed = phys({ color: 0x9a0d12, metalness: 0.9, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 });
  M.baubleGold = phys({ color: 0xd8a64a, metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.baubleGreen = phys({ color: 0x0f4a2a, metalness: 0.8, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 });
  M.baubleSilver = phys({ color: 0xdfe3e8, metalness: 1, roughness: 0.06 });
  M.baubleMatte = phys({ color: 0x7e1418, metalness: 0.2, roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color(1, 0.5, 0.5) });
  M.tex = tex;
  return M;
}
