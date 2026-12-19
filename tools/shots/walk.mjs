// The walking film (1:20): you walk the lane on foot with the lantern, at eye height.
//   CUT=walk node tools/film.mjs
import { clamp, ss, mix, kf, walk } from './util.mjs';

// ---------------------------------------------------------------- the shots
// u: place on the lane (0 gate .. 0.952 doors), k: indoors (0 doorway .. 1 by the fire)
// aim: lantern / look direction (x right, y up), cam: { follow } turns the head toward something
// You walk the whole film on foot, at an ordinary pace and at eye height: no crane lifts, no flying
// close-ups. A short film can't walk all 215 m of the lane, so it cuts (cut: true) between stretches.
const LANE_M = 226;      // metres per unit of u (window.__film.info().LEN)
const PACE = 1.35;       // m/s, an easy walk
const du = (sec, v = PACE) => (sec * v) / LANE_M;
// a steady walk from a for `dur` seconds (already walking when the shot cuts in)
const stroll = (a, dur, v = PACE) => (x) => a + du(dur * x, v);
// setting off from standing: the pace builds over the first `e` seconds
const setOff = (a, dur, e = 1.6, v = PACE) => (x) => { const s = x * dur; return a + du(s < e ? s * s / (2 * e) : s - e / 2, v); };
// walking up and coming to a stop after `w` seconds (eased over the last `e` of them), then standing
const walkUp = (a, dur, w, e = 1.8, v = PACE) => (x) => { const s = Math.min(x * dur, w), s0 = w - e; return a + du(s < s0 ? s : s0 + (s - s0) - (s - s0) * (s - s0) / (2 * e), v); };
const U1 = 0.9429;       // u of the workshop doors, where the lane hands over to the hall
const HALL_M = 18.1, E_SANTA = 0.92 * 0.92 * (3 - 2 * 0.92); // e at k = 0.92
// k for a share e of the hall path (the interior places the camera at smoothstep(k) along it)
const kOfE = (e) => 0.5 - Math.sin(Math.asin(clamp(1 - 2 * e, -1, 1)) / 3);
const BASE = [
  { name: 'gate', dur: 8.5, u: setOff(0.0, 8.5), aim: (s) => kf(s, [[0, [0, -0.04]], [2.6, [0, -0.02]], [4.2, [0, 0.32]], [6.6, [0.05, 0.1]]]) },
  { name: 'train', dur: 5.5, cut: true, u: stroll(0.2, 5.5), aim: () => [-0.1, -0.04], cam: (s) => ({ follow: 'train', lookOff: [0, -0.2, 0], k: 0.35 + 0.55 * ss(0, 2, s) }) },
  { name: 'rink', dur: 5.5, cut: true, u: stroll(0.372, 5.5), aim: () => [0.15, -0.08], cam: (s) => ({ follow: 'rink', lookOff: [0, -0.4, 0], k: 0.3 + 0.45 * ss(0, 2, s) }) },
  { name: 'choir', dur: 5.5, cut: true, u: stroll(0.45, 5.5), aim: () => [-0.1, -0.02], cam: (s) => ({ follow: 'choir', lookOff: [0, 0.1, 0], k: 0.3 + 0.45 * ss(0, 2.2, s) }) },
  { name: 'market', dur: 5, cut: true, u: stroll(0.552, 5), aim: () => [0.12, -0.04], cam: (s) => ({ follow: 'market', lookOff: [0, -0.3, 0], k: 0.3 + 0.45 * ss(0, 2.2, s) }) },
  // the finale: you walk onto the plaza, stop, and look up at the tree as its lights climb
  { name: 'finale', dur: 12, cut: true, u: walkUp(0.861, 12, 4.5), aim: () => [0.05, 0.08], cam: (s) => ({ follow: 'tree', lookOff: [0, 4.2 + 1.0 * ss(3.5, 9, s), 0], k: 0.45 + 0.4 * ss(0.5, 4, s) }) },
  // up to the doors and over the threshold at the same easy pace, then a cut to the last stretch of
  // the hall: you walk up to Santa by the fire and stop. Indoors the walk is placed by e, the share
  // of the hall's 18.1 m path (k = 0.92, where Santa stands, is e = 0.982)
  { name: 'doors', dur: 2.8, cut: true, u: stroll(U1 - du(2.8), 2.8), aim: (s) => kf(s, [[0, [0.05, 0.03]], [2.6, [0, 0]]]) }, // the aim also shifts the eye: centred by the threshold
  { name: 'threshold', dur: 1.4, k: (x) => kOfE(du(1.4 * x) * LANE_M / HALL_M), aim: () => [0, 0] },
  { name: 'inside', dur: 6.5, cut: true, k: (x) => { const m = walkUp(0, 6.5, 6.5)(x) * LANE_M, mEnd = PACE * (6.5 - 0.9); return kOfE(E_SANTA - (mEnd - m) / HALL_M); }, aim: (s) => kf(s, [[0, [0, 0]], [6.5, [0, -0.06]]]) },
  { name: 'santa', dur: 3.5, k: () => 0.92, aim: () => [0, -0.08], events: [[1.2, 'gift']] },
  // the present opens, the globe rises with the lane inside it, the camera dives in and lands at the gate
  { name: 'globe', dur: 24, k: () => 0.92, aim: () => [0, -0.08], events: [[0.6, 'gift']] },
];
export const SHOTS = BASE;

export const overlay = (t, TOTAL) => {
  let black = 1 - ss(0, 1.4, t);                         // fade up from black
  black = Math.max(black, ss(TOTAL - 1.6, TOTAL - 0.1, t)); // and down at the end
  const title = ss(0.9, 2.1, t) * (1 - ss(4.6, 5.8, t));
  const g = SHOTS.find((s) => s.name === 'globe');
  // the title card returns at the gate once the dive has brought you home
  const merry = ss(g.t0 + 20.9, g.t0 + 22.0, t);
  return { black, title, merry, credit: merry * ss(g.t0 + 22.2, g.t0 + 23.0, t) };
};

