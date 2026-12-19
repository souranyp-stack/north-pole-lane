// The film (about 2:10): a little boy carries his lantern up North Pole Lane to Santa's house.
// Two ways of seeing it, cut together. Film shots, each one clear camera move with its own lens, focus
// and light; and the road through his own eyes (pov1 .. pov5, glide: 'walk'): a fast, steady walk with
// the lantern in hand that always picks up further along, so by the end you have come the whole way
// from the gate to the house.
//   cam: { eye, at, fov, ap (lens blur), focus, roll }, points as in applyFilmCam (src/main.js)
//   hero: where the boy is and what he does; elf: the same for the running elf; u / k: where the world's shows think the walker is
import { clamp, ss, mix, kf, path, breath } from './util.mjs';

const LANE_M = 226, PACE = 0.8;                  // an easy walk for a boy of seven
const go = (a, v = PACE) => (s) => a + (s * v) / LANE_M;
const lane = (u, side, h) => ({ u, side, h });
const by = (obj, r, up, f) => ({ obj, loc: [r, up, f] });
const add = (p, d) => p.loc ? { ...p, loc: p.loc.map((v, i) => v + d[i]) } : { ...p, side: (p.side || 0) + d[0], h: (p.h || 0) + d[1] };
const FACE = by('hero', 0, 0.95, 0.14);
// the train's loop: its centre and radius, and a point on or around it by angle (0 = toward the lane)
const TR = [-2.96, 0.17, -43.91], ring = (a, r, h) => [TR[0] + Math.cos(a) * r, TR[1] + h, TR[2] + Math.sin(a) * r];
// his own eyes: from u a to b at a fast walk, about 4.8 m/s, eye a little lower than a grown-up's
const pov = (a, b) => ({ glide: 'walk', eye: -0.22, cut: true, keepSky: true, steps: 0.8, u: (x) => a + (b - a) * x });
const rk = (x, h, z) => ({ obj: 'rink', off: [x, h - 1.22, z] });   // metres from the middle of the ice, height over it
const rkp = (s, keys, e) => rk(...path(s, keys, e));
const TREE = [9, 0.17, -196.9];

export const SHOTS = [
  // 1. The moon and the aurora, then the camera comes down out of the sky to the gate and the small
  //    light walking toward it
  { name: 'sky', hear: ['gate'], events: [[0, 'quiet', 'rink']], steps: 0.5, dur: 7.6, cut: true, sky: 3.2,
    hero: (s) => ({ u: go(0.0015)(s) }),
    cam: (s) => ({ eye: lane(path(s, [[0, -0.0], [7.6, 0.006]]), path(s, [[0, 2.6], [7.6, 0.75]]), path(s, [[0, 9.4], [3, 7.9], [5.8, 2.3], [7.6, 1.0]], [0.3, 0.3])), at: path(s, [[0, [4.5, 24.5, -22]], [2.8, [2.2, 18.8, -22]], [5.2, [1.2, 4.6, -12]], [6.6, [0.8, 1.2, -6]], [7.6, [0.5, 0.5, -5]]], [0.2, 0.3]), fov: path(s, [[0, 48], [7.6, 40]]), ap: 3 * ss(5, 7, s), focus: by('hero', 0, 0.5, 0) }) },
  // 2. Boots and lantern, low and close, tracking alongside
  { name: 'boots', hear: [], steps: 1.5, dur: 3, cut: true, keepSky: true,
    hero: (s) => ({ u: go(0.0235)(s) }),
    cam: (s) => ({ eye: by('hero', path(s, [[0, 1.3], [3, 1.2]]), path(s, [[0, 0.36], [3, 0.3]]), path(s, [[0, 1.15], [3, 0.6]])), at: by('hero', 0, path(s, [[0, 0.22], [3, 0.27]]), 0.16), fov: 40, ap: 13, focus: by('hero', 0.1, 0.2, 0.1) }) },
  // 3. One take: behind him through the arch, past him, and up over the string lights as the whole
  //    lane opens out and Santa's sleigh crosses the sky
  { name: 'arch', hear: ['flyover', 'lights', 'sleighPass'], steps: 0.9, dur: 9, cut: true, keepSky: true, events: [[0.1, 'flyover', 'far']],
    hero: (s) => ({ u: go(0.0745)(s) }),
    cam: (s) => ({ eye: lane(path(s, [[0, 0.029], [3.4, 0.0475], [6, 0.062], [9, 0.0695]], [0.9, 0.5]), path(s, [[0, 0.1], [4, 0.15], [9, -0.3]]), path(s, [[0, 0.8], [3.6, 1.0], [6, 1.9], [9, 4.9]], [0.3, 0.7])), at: lane(path(s, [[0, 0.09], [9, 0.152]]), path(s, [[0, 0.1], [9, 0.8]]), path(s, [[0, 1.0], [4.5, 2.1], [9, 0.55]])), fov: path(s, [[0, 40], [9, 50]]), ap: 4 * (1 - ss(3, 6, s)), focus: by('hero', 0, 0.6, 0), lamps: [{ at: by('sled', 3, 4, 6), i: 160, d: 40 }, { at: by('hero', -0.9, 1.9, -1.3), i: 2.2, d: 6 }] }) },
  // Through his eyes: out of the gate, past the gingerbread house
  { name: 'pov1', ...pov(0.078, 0.206), hear: ['gingerland', 'lights', 'snowman', 'train'], dur: 6.0 },
  // 4. Down by the rail as the train bears down and sweeps past
  { name: 'wheels', hear: [], sfx: [[0, 'chuffs', 3.6, 0.085, 0.6], [0.5, 'whistle', 1.1, 0.05]], dur: 3.6, cut: true, events: [[0, 'train', [-1.25, 1.75]]], u: () => 0.2,
    hero: (s) => ({ u: go(0.222)(s), side: 0.9, look: { obj: 'engine', loc: [0, 0.9, 0] } }),
    cam: (s) => ({ eye: ring(0.5, 4.86, path(s, [[0, 0.2], [3.6, 0.3]])), at: by('engine', 0, path(s, [[0, 0.75], [2.2, 0.5], [3.6, 0.5]]), path(s, [[0, 0.9], [2.0, 0.5], [3.6, -0.6]])), fov: path(s, [[0, 34], [2, 44], [3.6, 46]]), ap: 6, focus: by('engine', -0.3, 0.4, path(s, [[0, 1.2], [3.6, -0.5]])), roll: 0.03 * Math.sin(s * 0.9) }) },
  // 5. Riding behind the presents, leaning into the curve, as he waves from the lane
  { name: 'chase', hear: [], sfx: [[0, 'chuffs', 3.7, 0.06, 0], [1.3, 'whistle', 0.8, 0.04], [0.2, 'jingle', 6, 0.08]], dur: 3.7, cut: true, hold: true, events: [[0, 'train', [4.35, 1.9]]], u: () => 0.2,
    hero: (s) => ({ u: 0.2385, side: -1.0, walk: 0, turn: 0.8, joy: ss(0.8, 1.4, s), look: { obj: 'engine', loc: [0, 0.8, 0] } }),
    cam: (s) => ({ eye: by('tender', path(s, [[0, -0.5], [4.2, -0.1]]), path(s, [[0, 2.0], [4.2, 1.8]]), path(s, [[0, -3.0], [4.2, -2.5]])), at: by('engine', path(s, [[0, 0.25], [4.2, 0.55]]), 0.95, 0.8), fov: 48, ap: 3.5, focus: by('tender', 0, 1, -0.6), roll: path(s, [[0, 0.02], [4.2, 0.055]]), lamps: [{ at: by('tender', -1.2, 2.6, -2.2), i: 5, d: 9 }] }) },
  // One of Santa's elves races by with a candle lantern; the boy turns to watch him go
  { name: 'elf', hear: ['elf'], sfx: [[0, 'patter', 4.4, 0.9, 5.2], [0.3, 'jingle', 6, 0.1], [2.0, 'jingle', 6, 0.12]], dur: 4.4, cut: true, keepSky: true, hold: true, u: () => 0.262,
    elf: (s) => ({ u: 0.2445 + s * 3.4 / LANE_M, side: 0.45, run: 1, cadence: 1.62, wave: ss(1.2, 1.6, s) * (1 - ss(2.7, 3.2, s)) }),
    hero: (s) => ({ u: 0.2765, side: -1.15, walk: 0, turn: 2.4 - 1.9 * ss(1.7, 3.0, s), look: { obj: 'runner', loc: [0, 0.8, 0] }, joy: ss(2.1, 2.6, s) }),
    cam: (s) => ({ eye: by('runner', path(s, [[0, 1.55], [2.2, 1.75], [4.4, 1.2]]), path(s, [[0, 0.72], [4.4, 0.85]]), path(s, [[0, 1.6], [2.2, 0.7], [4.4, -2.3]])), at: by('runner', 0, 0.62, path(s, [[0, 0.1], [4.4, 0.6]])), fov: 52, ap: 5, focus: by('runner', 0, 0.7, 0), lamps: [{ at: by('runner', 1.3, 1.5, 1.4), i: 3.4, d: 7 }, { at: by('hero', 0.6, 1.6, 1.2), i: 2, d: 5 }] }) },
  // and he runs after him
  { name: 'pov2', ...pov(0.306, 0.376), hear: ['reindeer', 'elf'], dur: 3.5,
    elf: (s) => ({ u: 0.306 + (0.07 * s) / 3.5 + (5.2 + 0.55 * s) / LANE_M, side: 0.5, run: 1, cadence: 2.0, wave: ss(1.0, 1.4, s) * (1 - ss(2.6, 3.0, s)) }) },
  // The rink: down over the strings of lights on to the ice
  { name: 'rinkwide', hear: [], sfx: [[0.1, 'blades', 5, 0.05], [0.2, 'shimmer', 81, 10, 0.1, 0.12]], dur: 5.2, cut: true, hold: true, u: () => 0.4,
    hero: (s) => ({ u: 0.4, side: 3.7, walk: 0, turn: -1.5, look: { obj: 'skate', loc: [0, 0.8, 0] }, joy: ss(2.6, 3.2, s) }),
    cam: (s) => ({ eye: rkp(s, [[0, [7.5, 6.2, 8.5]], [2.8, [5.0, 2.7, 5.5]], [5.2, [3.2, 0.75, 3.5]]], [0.5, 0.5]), at: rkp(s, [[0, [-1.2, 0.2, -0.2]], [5.2, [-2.2, 0.85, -0.8]]]), fov: path(s, [[0, 46], [5.2, 42]]), ap: 2, focus: rk(-1.5, 0.6, -0.5), mirror: 0.95, lamps: [{ at: rk(0, 4.2, 0), i: 10, d: 16 }] }) },
  // 6. Skimming the ice in front of the skater
  { name: 'ice', hear: [], sfx: [[0.1, 'blades', 4.6, 0.08]], dur: 4.8, cut: true, hold: true, u: () => 0.4,
    cam: (s) => ({ eye: by('skate', path(s, [[0, -0.5], [4.8, -2.1]]), path(s, [[0, 0.26], [4.8, 0.5]]), path(s, [[0, 2.7], [4.8, 0.9]])), at: by('skate', 0, 0.6, 0), fov: 42, ap: 6, focus: by('skate', 0, 0.7, 0.1), roll: 0.04 * Math.sin(s * 1.1), mirror: 0.95, lamps: [{ at: by('skate', -1.5, 1.5, 1.9), i: 6 }, { at: by('skate', 1.5, 1.7, -1.3), i: 8, color: 0x8fb4ff }] }) },
  // The blades themselves, cutting the ice
  { name: 'blades', hear: [], sfx: [[0, 'blades', 3.0, 0.14]], dur: 2.8, cut: true, hold: true, u: () => 0.4,
    cam: (s) => ({ eye: by('skate1', path(s, [[0, -0.95], [2.8, -0.75]]), path(s, [[0, 0.13], [2.8, 0.17]]), path(s, [[0, 0.75], [2.8, -0.1]])), at: by('skate1', 0, 0.14, 0.04), fov: 34, ap: 9, focus: by('skate1', -0.05, 0.1, 0.05), mirror: 0.95, lamps: [{ at: by('skate1', -1.0, 0.9, 1.1), i: 4 }, { at: by('skate1', 1.1, 0.9, -1.0), i: 6, color: 0x8fb4ff }] }) },
  // and him at the edge, following them round
  { name: 'watch', hear: [], sfx: [[0, 'blades', 2.6, 0.07]], dur: 2.8, cut: true, hold: true, u: () => 0.4,
    hero: (s) => ({ u: 0.4, side: 3.7, walk: 0, turn: -1.5, look: { obj: 'skate', loc: [0, 0.7, 0] }, light: 1.5 }),
    cam: (s) => ({ eye: by('hero', path(s, [[0, -0.75], [2.8, -0.45]]), 0.92, path(s, [[0, 1.9], [2.8, 1.6]])), at: by('hero', 0, 0.86, 0), fov: 36, ap: 9, focus: FACE, lamps: [{ at: by('hero', -0.9, 1.5, 1.3), i: 1.8, d: 6 }, { at: by('hero', 0.9, 1.5, -1.0), i: 3, color: 0x8fb4ff, d: 6 }] }) },
  // They gather in the middle and spin, ribbons of light from their hands
  { name: 'spin', hear: ['rink'], sfx: [[0, 'blades', 2, 0.1]], dur: 6.8, cut: true, hold: true, u: () => 0.4, events: [[0, 'show', 'rink']],
    hero: (s) => ({ u: 0.4, side: 3.7, walk: 0, turn: -1.5, look: rk(0, 1, 0), joy: ss(3, 3.6, s) }),
    cam: (s) => { const a = path(s, [[0, 0.95], [6.8, -0.35]]), r = path(s, [[0, 4.3], [6.8, 3.7]]); return { eye: rk(Math.cos(a) * r, path(s, [[0, 0.4], [6.8, 1.15]]), Math.sin(a) * r), at: rk(0, path(s, [[0, 0.75], [6.8, 0.9]]), 0), fov: 46, ap: 3, focus: path(s, [[0, 4], [6.8, 3.5]]), mirror: 0.95, lamps: [{ at: rk(Math.cos(a + 0.5) * 3.4, 2.6, Math.sin(a + 0.5) * 3.4), i: 8, d: 9 }] }; } },
  // 7. From one singer's face back to the whole choir, and him listening
  { name: 'choir', hear: ['choir'], dur: 5.4, cut: true, u: () => 0.47,
    hero: (s) => ({ u: 0.4832, side: -2.4, walk: 0, turn: 1.5, look: { obj: 'choir' } }),
    cam: (s) => ({ eye: lane(path(s, [[0, 0.4878], [5.4, 0.4846]]), path(s, [[0, -5.5], [2, -4.4], [5.4, 1.3]], [0.2, 0.6]), path(s, [[0, 1.2], [5.4, 1.2]])), at: { obj: 'choir', off: [0, path(s, [[0, -0.1], [5.4, 0.15]]), 0] }, fov: path(s, [[0, 28], [5.4, 40]]), ap: path(s, [[0, 7], [3, 6], [5.4, 2.5]]), focus: { obj: 'choir' } }) },
  // Through his eyes again: over the crossing toward the market
  { name: 'pov3', ...pov(0.503, 0.565), hear: ['lamps', 'mail'], dur: 2.9 },
  // 8. Sliding past the market's lamps and stalls with him
  { name: 'market', hear: [], steps: 1.0, sfx: [[0, 'fire', 3.8, 0.8]], dur: 4, cut: true, u: () => 0.56,
    hero: (s) => ({ u: go(0.5685)(s), side: 0.5, look: { obj: 'market', off: [0, 0.3, 0] }, light: 2.2 }),
    cam: (s) => ({ eye: lane(0.5695 + 0.0155 * s / 4, -3.1, path(s, [[0, 0.8], [4, 0.95]])), at: lane(0.5718 + 0.0146 * s / 4, 2.2, 0.72), fov: 36, ap: 6, focus: by('hero', 0, 0.6, 0), lamps: [{ at: by('hero', -1.1, 1.3, 1.2), i: 2.2, d: 6 }] }) },
  // On past the wish tree, the sleigh and the toy factory, with the house ahead
  { name: 'pov4', ...pov(0.602, 0.802), hear: ['nut', 'gifts', 'wish', 'sleigh', 'machine'], dur: 9.2 },
  // 9. Up beside the sleigh, high over the forest
  { name: 'sleigh', hear: [], sfx: [[0, 'bells', 5.7, 0.13], [0, 'whoosh', 2.6, true, 0.1]], dur: 5.8, cut: true, sky: 0.5, hold: true, u: () => 0.7,
    cam: (s) => ({ eye: by('sled', path(s, [[0, -2.2], [2.8, -4.4], [5.8, -4.6]]), path(s, [[0, 1.9], [2.8, 1.1], [5.8, 0.9]]), path(s, [[0, -7.2], [2.8, -2.4], [5.8, 4.2]], [0.6, 0.6])), at: by('sled', 0, path(s, [[0, 1.7], [5.8, 1.25]]), path(s, [[0, 3.0], [2.8, 2.2], [5.8, 1.6]])), fov: 46, ap: 2, focus: by('sled', 0, 1.1, 0.6), roll: path(s, [[0, 0.05], [5.8, -0.04]]), lamps: [{ at: by('sled', -3.4, 3.4, path(s, [[0, -2.4], [5.8, 4.4]])), i: 26, d: 24 }, { at: by('sled', 3.4, 3.2, 3), i: 22, color: 0x9fc0ff, d: 24 }] }) },
  // The last of the road: out of the trees, and there is the house
  { name: 'pov5', doors: () => 0, ...pov(0.815, 0.893), u: (x) => 0.815 + 0.078 * (1 - Math.pow(1 - x, 1.45)), hold: true, events: [[0, 'treeDark']], hear: [], dur: 5.2 },
  // 10. At his shoulder, low, as the lights climb the great tree and the star catches
  { name: 'climb', doors: () => 0, hear: ['tree'], dur: 5.6, cut: true, events: [[0, 'treeDark']], u: () => 0.893,
    hero: (s) => ({ u: 0.9005, side: 1.1, walk: 0, turn: -0.72, look: [TREE[0], path(s, [[0, 2], [4.6, 8.5], [5.6, 9]]), TREE[2]], raise: ss(3.6, 4.8, s) * 0.6 }),
    cam: (s) => ({ eye: by('hero', path(s, [[0, 0.75], [5.6, 0.45]]), path(s, [[0, 0.62], [5.6, 0.3]]), path(s, [[0, -1.9], [5.6, -1.55]])), at: [TREE[0] - 1.5, path(s, [[0, 1.6], [2, 2.9], [5.6, 5.4]], [0.3, 0.3]), TREE[2]], fov: path(s, [[0, 39], [5.6, 49]]), ap: 3, focus: path(s, [[0, 2.2], [1.6, 6], [3, 11], [5.6, 12]]) }) },
  // 11. The wide: an arc around the plaza, fireworks, the sleigh over the star
  { name: 'fireworks', doors: () => 0, hear: [], sfx: [[0.1, 'firework', 0.3], [1.1, 'firework', 0.26], [2.0, 'firework', 0.32], [2.6, 'firework', 0.22], [3.1, 'firework', 0.3], [4.3, 'firework', 0.32], [5.0, 'firework', 0.26]], dur: 6, cut: true, keepSky: true, u: () => 0.893,
    events: [[0.1, 'firework', [-9, 23, -246, 0, 1.1]], [1.1, 'firework', [24, 21, -240, 1, 1]], [2.0, 'firework', [5, 27, -250, 3, 1.25]], [2.6, 'firework', [-22, 20, -236, 2, 0.95]], [3.1, 'firework', [33, 25, -246, 0, 1.2]], [4.3, 'firework', [-4, 26, -240, 1, 1.15]], [5.0, 'firework', [17, 24, -246, 3, 1.1]]],
    hero: (s) => ({ u: 0.9005, side: 1.1, walk: 0, turn: -0.72, joy: ss(0.6, 1.3, s), look: [TREE[0], 9, TREE[2]], raise: 0.6 }),
    cam: (s) => { const a = path(s, [[0, 1.98], [6, 1.6]]), r = path(s, [[0, 21], [6, 26]]); return { eye: [TREE[0] + Math.cos(a) * r - 3, path(s, [[0, 4.6], [6, 8.8]], [0.6, 0.6]), TREE[2] + Math.sin(a) * r], at: [TREE[0] - 4.2, path(s, [[0, 8.4], [6, 10.2]]), TREE[2] + 1], fov: 54, ap: 0, aurora: 0.4 }; } },
  // 12. The workshop doors open and Santa is there
  { name: 'doors', doors: (s) => ss(0.35, 2.5, s), hear: [], steps: 1.0, sfx: [[0.3, 'doorCreak']], dur: 4.2, cut: true, hold: true, u: (x) => mix(0.852, 0.938, ss(0, 0.75, x)),
    hero: (s) => ({ e: 0.27 + (s * PACE) / 18.1, side: 0 }),
    cam: (s) => ({ eye: by('hero', path(s, [[0, 0.75], [4.2, 0.35]]), path(s, [[0, 0.6], [4.2, 0.95]]), path(s, [[0, -2.9], [4.2, -2.2]])), at: by('hero', 0, 1.05, 4), fov: 42, ap: 3, focus: path(s, [[0, 2.9], [1.4, 3], [3, 8.4]]), lamps: [{ at: by('hero', -0.9, 1.7, -1.5), i: 2.6, d: 6 }, { at: { obj: 'santaRoot', loc: [0.9, 2.2, 2.2] }, i: 5, d: 9, color: 0xffb468 }] }) },
  // 13. Straight down the middle of the hall to the fire
  { name: 'hall', hear: [], steps: 0.8, dur: 5.2, cut: true, k: (x) => mix(0.7, 0.9, ss(0, 0.85, x)),
    hero: (s) => ({ e: path(s, [[0, 0.64], [5.2, 0.87]]), side: path(s, [[0, 0.1], [5.2, 0.5]]), look: { obj: 'santaRoot', loc: [0, 1.5, 0] } }),
    cam: (s) => ({ eye: { e: path(s, [[0, 0.34], [5.2, 0.69]], [1, 0.7]), h: path(s, [[0, 1.5], [5.2, 0.95]]) }, at: { e: 1, h: path(s, [[0, 1.5], [5.2, 1.15]]), back: -3 }, fov: path(s, [[0, 48], [5.2, 38]]), ap: 2.5, focus: by('hero', 0, 0.6, 0), lamps: [{ at: { e: 1, h: 2.6, back: 0.5 }, i: 14, d: 16, color: 0xffb468 }, { at: by('hero', 1.0, 1.6, -1.4), i: 2.4, d: 6 }] }) },
  // 14. His face in the firelight
  { name: 'face', hear: [], sfx: [[0.5, 'shimmer', 86, 8, 0.08, 0.12]], dur: 2.6, cut: true, k: () => 0.9,
    hero: (s) => ({ e: 1, back: -0.7, d: 320, walk: 0, look: { obj: 'santaRoot', loc: [0, 1.6, 0] }, light: 1.2 }),
    cam: (s) => ({ eye: by('hero', path(s, [[0, -1.05], [2.6, -0.88]]), 1.06, path(s, [[0, 1.2], [2.6, 1.04]])), at: by('hero', 0.05, 0.94, 0), fov: 34, ap: 15, focus: FACE, lamps: [{ at: by('hero', -0.2, 1.0, 1.7), i: 2.0, color: 0xffb070 }, { at: by('hero', 0.9, 1.3, -0.7), i: 1.8, color: 0xff9040 }] }) },
  // 15. Over his shoulder: Santa, and the present
  { name: 'gift', hear: ['giftTake'], dur: 3.2, cut: true, k: () => 0.92, events: [[1.3, 'gift']],
    hero: (s) => ({ e: 1, back: -0.7, d: 320, walk: 0, look: { obj: 'santaRoot', loc: [0, 1.4, 0] }, joy: ss(1.6, 2.2, s) }),
    cam: (s) => ({ eye: by('hero', path(s, [[0, 0.85], [3.2, 0.7]]), path(s, [[0, 1.12], [3.2, 1.18]]), path(s, [[0, -1.8], [3.2, -1.5]])), at: { obj: 'santaRoot', loc: [0.15, 1.1, 0.2] }, fov: 40, ap: 3, focus: { obj: 'santaRoot', loc: [0, 1.2, 0.3] } }) },
  // 16. The present opens, the globe rises with the whole lane inside it, and the camera goes in
  { name: 'globe', hear: ['giftOpen', 'globeDive'], sfx: [[12.3, 'shimmer', 79, 12, 0.14, 0.09], [12.4, 'jingle', 8, 0.12]], dur: 15.6, cut: true, k: () => 0.92, aim: () => [0, -0.08], events: [[0, 'dive', [4.4, 4.4]], [0.15, 'gift'], [4.0, 'gift']],
    hero: (s) => (s > 8.2 ? { u: 0.0205, side: 0.0, walk: 0, turn: Math.PI - 0.25, joy: ss(12.2, 13, s), raise: 0.5, look: [0.1, 1.6, 14] } : null) },
];

export const overlay = (t, TOTAL) => {
  const black = Math.max(1 - ss(0.1, 1.8, t), ss(TOTAL - 1.3, TOTAL - 0.1, t));
  const g = SHOTS[SHOTS.length - 1].t0, merry = ss(g + 12.2, g + 13.2, t);
  return { black, title: ss(1.0, 2.2, t) * (1 - ss(4.0, 5.2, t)), merry, credit: merry * ss(g + 12.9, g + 13.7, t), bars: 1 };
};
export const TITLE = { bars: 2.39 };
