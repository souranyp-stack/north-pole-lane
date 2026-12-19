// "Deck the Halls" (traditional Welsh melody, public domain) in an original four-voice arrangement
// for the elf choir: melody, alto, tenor and bass, in D major at a brisk 138 bpm. The same score
// drives the synthesized voices (audio.js) and the singers' breathing, swaying and head lifts
// (stage.js), so what you see stays on the beat of what you hear.
//
// Three verses' worth of tune: "Deck the halls…", "Don we now…", "Troll the ancient…".

export const CAROL_BPM = 138;
export const CAROL_BEAT = 60 / CAROL_BPM;

// melody as [midi, beats], key of D
const A = [[69, 1.5], [67, 0.5], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [62, 1],
  [64, 0.5], [66, 0.5], [67, 0.5], [64, 0.5], [66, 1.5], [64, 0.5], [62, 1], [61, 1], [62, 2]];
const B = [[64, 1.5], [66, 0.5], [67, 1], [64, 1], [66, 1.5], [67, 0.5], [69, 1], [64, 1],
  [66, 0.5], [68, 0.5], [69, 1], [71, 0.5], [73, 0.5], [74, 1], [73, 1], [71, 1], [69, 2]];
const C = [[69, 1.5], [67, 0.5], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [62, 1],
  [71, 0.5], [71, 0.5], [71, 0.5], [69, 0.5], [67, 1.5], [66, 0.5], [64, 1], [64, 1], [62, 2]];

// chords by half bar (2 beats): [root pitch class from D, intervals]; the second phrase moves to A
const I = [0, [0, 4, 7]], IV = [5, [0, 4, 7]], V = [7, [0, 4, 7]], V7 = [7, [0, 4, 7, 10]], II7 = [2, [0, 4, 7, 10]];
const HA = [I, I, I, I, V7, I, V7, I];
const HB = [V, V7, I, V, V, II7, V, V];
const HC = [I, I, I, I, IV, IV, V7, I];

function voice(mel, harm, t0) {
  const notes = [];
  let b = 0;
  for (const [m, d] of mel) {
    const [root, iv] = harm[Math.min(harm.length - 1, Math.floor(b / 2))];
    const pcs = iv.map((x) => (62 + root + x) % 12);
    // the alto takes the nearest chord tone at least a minor third under the tune, the tenor the one
    // under that; the bass sings the root on each half bar and holds it
    const below = (top, min) => { for (let k = top - min; k > top - 14; k--) if (pcs.includes(((k % 12) + 12) % 12)) return k; return top - 5; };
    const alto = below(m, 3), tenor = below(alto, 3);
    notes.push({ t: t0 + b, d, m, alto, tenor });
    b += d;
  }
  const bass = [];
  for (let h = 0; h < harm.length; h++) { const [root] = harm[h]; let r = 38 + root; if (r > 45) r -= 12; bass.push({ t: t0 + h * 2, d: 2, m: r }); }
  return { notes, bass, len: b };
}

export const CAROL = (() => {
  const parts = [[A, HA], [B, HB], [C, HC]];
  const notes = [], bass = [];
  let t = 0;
  for (const [mel, harm] of parts) { const v = voice(mel, harm, t); notes.push(...v.notes); bass.push(...v.bass); t += v.len; }
  return { notes, bass, beats: t, seconds: t * CAROL_BEAT };
})();

// what the singers are doing s seconds into the song: the note being sung, how far into it, and
// whether this is a long held note (heads lift) or a quick run
export function carolAt(s) {
  const b = s / CAROL_BEAT;
  if (b < 0 || b >= CAROL.beats) return null;
  let n = CAROL.notes[0];
  for (const x of CAROL.notes) { if (x.t <= b) n = x; else break; }
  return { beat: b, note: n, into: (b - n.t) / n.d, held: n.d >= 1.5 };
}
