// Easing and keyframe helpers shared by the films' shot lists.
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
// keyframes [[time, value], ...] eased between keys
export const kf = (s, keys) => {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (s <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], ss(keys[i - 1][0], keys[i][0], s));
  return keys[keys.length - 1][1];
};
// a walk from a to b over the shot: mostly steady, softened at the ends
export const walk = (a, b) => (x) => a + (b - a) * (0.65 * x + 0.35 * ss(0, 1, x));

// a camera path through keys [[time, value], ...] that keeps moving through them instead of easing to a
// stop at each one (cubic Hermite, finite-difference tangents). It is already moving at the first key
// and still moving at the last, the way a shot is cut out of a longer move; rest: [a, b] scales the
// speed at each end (0 = starts or ends at rest).
export const path = (s, keys, rest = [1, 1]) => {
  const n = keys.length, V = (i) => (Array.isArray(keys[i][1]) ? keys[i][1] : [keys[i][1]]), one = !Array.isArray(keys[0][1]);
  s = clamp(s, keys[0][0], keys[n - 1][0]);
  let i = 0; while (i < n - 2 && s > keys[i + 1][0]) i++;
  const slope = (a, b) => V(b).map((v, c) => (v - V(a)[c]) / (keys[b][0] - keys[a][0]));
  const tan = (j) => j === 0 ? slope(0, 1).map((v) => v * rest[0]) : j === n - 1 ? slope(n - 2, n - 1).map((v) => v * rest[1]) : (() => { const p = slope(j - 1, j), q = slope(j, j + 1), h0 = keys[j][0] - keys[j - 1][0], h1 = keys[j + 1][0] - keys[j][0]; return p.map((v, c) => (v * h1 + q[c] * h0) / (h0 + h1)); })();
  const h = keys[i + 1][0] - keys[i][0], t = (s - keys[i][0]) / h, t2 = t * t, t3 = t2 * t, A = V(i), B = V(i + 1), m0 = tan(i), m1 = tan(i + 1);
  const r = A.map((a, c) => (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m0[c] + (-2 * t3 + 3 * t2) * B[c] + (t3 - t2) * h * m1[c]);
  return one ? r[0] : r;
};
// a camera held by someone breathing: tiny, slow drift in metres, different for every seed
export const breath = (t, amp = 0.006, seed = 0) => [Math.sin(t * 0.9 + seed) * amp + Math.sin(t * 2.1 + seed * 3) * amp * 0.35, Math.sin(t * 1.15 + seed * 2) * amp * 0.8, Math.sin(t * 0.7 + seed * 5) * amp * 0.6];
