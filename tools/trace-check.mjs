// Reads renders/film/trace.json (TRACE=1 node tools/film.mjs) and reports, shot by shot: how fast the
// camera moves and turns, its worst jolt (a change of speed between two frames), and how close it
// comes to the snow. Nothing is rendered.
import fs from 'fs';
const T = JSON.parse(fs.readFileSync('renders/film/trace.json')), by = {}; for (const r of T) (by[r[1]] ||= []).push(r);
for (const [n, R] of Object.entries(by)) {
  let vm = 0, v0 = 1e9, am = 0, at = 0, wm = 0, wa = 0, wt = 0, cl = 1e9, pv = null, pw = null;
  for (let i = 1; i < R.length; i++) {
    const a = R[i - 1], b = R[i], dt = b[0] - a[0], v = [2, 3, 4].map((k) => (b[k] - a[k]) / dt), sp = Math.hypot(...v), d = [5, 6, 7].map((k) => (b[k] - a[k]) / dt), w = Math.hypot(...d) * 57.3;
    vm = Math.max(vm, sp); v0 = Math.min(v0, sp); wm = Math.max(wm, w); cl = Math.min(cl, b[8]);
    if (pv) { const j = Math.hypot(...v.map((x, k) => x - pv[k])); if (j > am) { am = j; at = b[0] - R[0][0]; } const q = Math.hypot(...d.map((x, k) => x - pw[k])) * 57.3; if (q > wa) { wa = q; wt = b[0] - R[0][0]; } }
    pv = v; pw = d;
  }
  console.log(n.padEnd(10), `speed ${v0.toFixed(2)}-${vm.toFixed(2)} m/s`.padEnd(24), `jolt ${am.toFixed(3)} at ${at.toFixed(2)}s`.padEnd(24), `turn max ${wm.toFixed(0)} deg/s`.padEnd(22), `turn jolt ${wa.toFixed(2)} at ${wt.toFixed(2)}s`.padEnd(28), `above snow ${cl.toFixed(2)}`);
}
