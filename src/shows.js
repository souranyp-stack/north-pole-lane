// A magic show for every spot along the lane. Each plays once as you walk up to it (and again the
// next time you pass), and any time you click the spot. A show = particle emissions (all queued at
// the start with delays), light flashes, a boost that turns the spot's own reactions fully on, and
// an optional animation for things that move (the reindeer flies, the letters go up the chimney of
// the sky, the sleigh lifts off).
import * as THREE from 'three';
import { GOLD, WHITE, WARM, RED, GREEN, ICE, PINK, SNOW } from './magic.js';
import { V } from './kit.js';
import { clamp, smooth } from './util.js';

const bump = (s, a, b) => smooth(a, a + (b - a) * 0.3, s) * (1 - smooth(a + (b - a) * 0.7, b, s));

export function setupShows(ctx, magic, R) {
  const { reactor } = ctx;
  const stations = [];
  // R: { name: { u, focus, radius, items, play(m, t), anim(s, t), dur } }
  for (const [name, d] of Object.entries(R)) stations.push({ name, armed: true, playing: -1, ...d });
  let onPlay = () => {};
  const play = (st, t) => {
    st.playing = t; st.armed = false;
    for (const it of st.items || []) it.boost = t + (st.boost ?? st.dur ?? 4);
    magic.now = t;
    st.play(magic, t);
    onPlay(st.name, st);
  };
  const tmpS = new THREE.Sphere();
  const api = {
    stations,
    hold: false, // while the navigation menu glides you along, shows you pass stay quiet
    set onPlay(f) { onPlay = f; },
    update(t, dt, uLane, inside) {
      for (const st of stations) {
        if (st.u !== undefined && !inside) {
          const inZone = uLane > st.u - st.lead && uLane < st.u + 0.012;
          if (inZone && st.armed && !api.hold && !st.quiet) play(st, t);
          if (uLane < st.u - st.lead - 0.03 || uLane > st.u + 0.05) st.armed = true;
        }
        if (st.anim) { const s = st.playing >= 0 ? t - st.playing : 1e9; st.anim(s < (st.dur ?? 4) ? s : null, t); }
      }
    },
    pick(ray) {
      let best = null, bd = 1e9;
      for (const st of stations) { tmpS.set(st.focus, st.radius); const p = ray.intersectSphere(tmpS, new THREE.Vector3()); if (p) { const d = p.distanceTo(ray.origin); if (d < bd && d < 45) { bd = d; best = st; } } }
      return best;
    },
    trigger(st, t) { play(st, t); },
  };
  return api;
}

// ---------------------------------------------------------------- the show definitions
export function defineShows(ctx, S) {
  const R = {};
  const { M } = ctx;
  // gate: twin spirals climb the pillars, a crown of stars bursts over the arch
  {
    const f = S.gate.focus, side = S.gate.side;
    const archMat = S.gate.arch.material; if (!archMat.userData.keepColor) archMat.emissive = new THREE.Color(1, 0.55, 0.45);
    const spread = S.gate.spread ?? 2.15, top = S.gate.top ?? 4.1, base = archMat.userData.base ?? 0;
    R.gate = { u: S.gate.u, lead: 0.035, focus: f.clone().add(V(0, 2.6, 0)), radius: 2.4, items: S.gate.items, dur: 4.2,
      play(m) {
        const tall = top > 6 ? 2.6 : 1;
        for (const sx of [-1, 1]) m.spiral(f.clone().addScaledVector(side, sx * spread), { n: 260 * (tall > 1 ? 1.4 : 1), radius: 0.75 * (tall > 1 ? 1.6 : 1), height: 3.2 * tall, dur: 1.6 * Math.sqrt(tall), turns: 2.5, cols: [GOLD, WHITE, RED] });
        m.burst(f.clone().add(V(0, top, 0)), { n: 260, speed: 3.2, cols: [GOLD, WHITE, RED, GREEN], delay: 1.5 * Math.sqrt(tall), life: 2.0, size: 0.06 });
        if (tall > 1) for (const sx of [-1, 1]) m.burst(f.clone().addScaledVector(side, sx * spread).add(V(0, top - 0.6, 0)), { n: 140, speed: 2.4, cols: [GOLD, WHITE], delay: 1.5 * Math.sqrt(tall), life: 1.8, size: 0.05, ring: true });
        m.flash(f.clone().add(V(0, Math.min(top, 5), 1.5)), { peak: 14, dur: 1.4, delay: 1.5 });
      },
      anim(s) { archMat.emissiveIntensity = base + (s === null ? 0 : bump(s, 1.2, 4.2) * (base ? 3 : 0.9)); } };
  }
  // string lights: the bulbs blaze and glitter rains from the wires
  {
    const a = S.lights.posts[0], b = S.lights.posts[S.lights.posts.length - 1];
    R.lights = { u: S.lights.u, lead: 0.03, focus: a.clone().lerp(b, 0.3), radius: 4, items: S.lights.items, dur: 4,
      play(m) {
        for (let i = 0; i < 6; i++) { const p = a.clone().lerp(b, i / 6 + 0.04); m.burst(p.clone().add(V(0, -0.4, 0)), { n: 70, speed: 0.8, up: -0.2, cols: [RED, GREEN, GOLD, ICE, PINK], gravity: 1.5, life: 2.4, size: 0.04, delay: i * 0.25 }); }
      } };
  }
  // snowman: a snow tornado spins around him; his hat hops and twirls
  {
    const f = S.snowman.pos;
    R.snowman = { u: S.snowman.u, lead: 0.04, focus: f.clone().add(V(0, 1.2, 0)), radius: 1.3, items: S.snowman.items, dur: 4,
      play(m) {
        m.spiral(f.clone().add(V(0, 0.1, 0)), { n: 520, radius: 1.15, height: 2.8, dur: 2.4, turns: 4, cols: [SNOW, ICE, SNOW], size: 0.032, life: 1.8, grow: -0.15 });
        m.burst(f.clone().add(V(0, 2.3, 0)), { n: 140, speed: 2.2, cols: [ICE, WHITE, GOLD], delay: 2.2, size: 0.05 });
        m.flash(f.clone().add(V(0.5, 2, 0.8)), { color: 0xbfd8ff, peak: 6, dur: 2.5 });
      },
      anim(s) { if (s === null) return; const h = S.snowman.hat; const k = bump(s, 1.6, 3.4); h.position.y = 0.45 + k * 0.35; h.rotation.y = smooth(1.6, 3.4, s) * Math.PI * 4; } };
  }
  // reindeer: the standing one takes off, circles over the pen trailing gold, and lands
  {
    const rd = S.reindeer[1], base = rd.position.clone(), yaw0 = rd.rotation.y;
    const c = S.pen.center;
    const path = (k) => { const a = k * Math.PI * 2; const r0 = 2.2; const h = Math.sin(Math.PI * k) * 2.6; return c.clone().add(V(Math.sin(a) * r0 * Math.sin(Math.PI * k), h, (1 - Math.cos(a)) * 0.8 * Math.sin(Math.PI * k))).lerp(base, 0).add(base.clone().sub(c).multiplyScalar(1 - Math.sin(Math.PI * k))); };
    R.reindeer = { u: S.pen.u, lead: 0.045, focus: c.clone().add(V(0, 1.2, 0)), radius: 3.2, items: S.pen.items, dur: 6,
      play(m, t) {
        m.trail((k) => path(k * 0.9 + 0.05).add(V(0, 0.25, 0)), { n: 500, dur: 5.0, cols: [GOLD, WARM, WHITE], life: 1.6, size: 0.05, delay: 0.3 });
        m.burst(base.clone().add(V(0, 0.2, 0)), { n: 120, speed: 1.6, cols: [GOLD, WHITE], delay: 5.4, up: 0.1, gravity: 0.6 });
        m.flash(c.clone().add(V(0, 3, 0)), { peak: 8, dur: 4, delay: 0.5 });
      },
      anim(s) {
        if (s === null) { rd.position.copy(base); rd.rotation.set(0, yaw0, 0); rd.userData.fly = 0; return; }
        const k = clamp((s - 0.3) / 5.0, 0, 1);
        const p = path(k); rd.position.copy(p); rd.userData.fly = k > 0.03 && k < 0.95 ? 1 : 0;
        const ahead = path(Math.min(1, k + 0.01)); const dir = ahead.clone().sub(p);
        if (k > 0.02 && k < 0.98 && dir.lengthSq() > 1e-6) rd.rotation.set(-Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.6, Math.atan2(dir.x, dir.z), 0);
        else rd.rotation.set(0, yaw0, 0);
      } };
  }
  // bridge: the ice glows like the aurora and motes rise from the stream
  {
    const f = S.bridge.focus; const ice = M.ice; ice.emissive = new THREE.Color(0.06, 0.4, 0.34);
    R.bridge = { u: S.bridge.u, lead: 0.04, focus: f.clone().add(V(0, 0.6, 0)), radius: 4, items: S.bridge.items, dur: 5,
      play(m, t) {
        m.drift(f.clone().add(V(0, -0.4, 0)), { n: 260, box: V(12, 0.6, 3.5), cols: [GREEN, ICE, PINK], life: 4.5, size: 0.05, rise: 0.45 });
        // the skater's pirouette: a spiral of sparkles rises around her
        if (S.bridge.skater) { S.bridge.skater.spin(t); const sp = S.bridge.skater.elf.root.position.clone(); m.spiral(sp, { n: 420, radius: 0.55, height: 2.6, dur: 3.0, turns: 7, cols: [ICE, WHITE, PINK], size: 0.03, life: 1.4 }); m.burst(sp.clone().add(V(0, 2.6, 0)), { n: 160, speed: 2.2, cols: [ICE, WHITE, GOLD], delay: 3.0, life: 1.8, size: 0.045 }); }
        m.flash(f.clone().add(V(0, -0.3, 0)), { color: 0x60ffc0, peak: 10, dur: 3.5 });
      },
      anim(s) { ice.emissiveIntensity = s === null ? 0 : bump(s, 0, 5) * 0.13 * (0.7 + 0.3 * Math.sin(s * 4)); } };
  }
  // lamp posts: fireflies of warm light spill from the lanterns and drift around you
  {
    R.lamps = { u: S.lamps.u, lead: 0.03, focus: S.lamps.focus, radius: 2.5, items: [], dur: 5,
      play(m) { for (const b of S.lamps.heads) { m.drift(b, { n: 90, box: V(1.2, 0.8, 1.2), cols: [WARM, GOLD], life: 5, size: 0.06, rise: -0.1 }); m.burst(b, { n: 60, speed: 1.2, cols: [GOLD], size: 0.04 }); } } };
  }
  // mailbox: the letters fly out one by one and spiral up into the sky as sparks
  {
    const mb = S.mail; const L = mb.letters; const home = L.map((l) => ({ p: l.position.clone(), r: l.rotation.clone() }));
    const wp = mb.pos.clone();
    R.mail = { u: S.mail.u, lead: 0.035, focus: wp.clone().add(V(0, 1.0, 0)), radius: 1.0, items: S.mail.items, dur: 6.5,
      play(m) {
        L.forEach((l, i) => m.trail((k) => { const a = k * Math.PI * 3 + i * 1.6; return wp.clone().add(V(Math.cos(a) * (0.3 + k * 1.6), 1.0 + k * 8, Math.sin(a) * (0.3 + k * 1.6))); }, { n: 160, dur: 4, delay: 0.4 + i * 0.5, cols: [GOLD, WHITE], size: 0.035 }));
        m.burst(wp.clone().add(V(0, 9.5, 0)), { n: 220, speed: 2.4, cols: [GOLD, WHITE, RED], delay: 4.8, life: 2.4, size: 0.06 });
      },
      anim(s) {
        L.forEach((l, i) => {
          if (s === null) { l.position.copy(home[i].p); l.rotation.copy(home[i].r); l.scale.setScalar(1); return; }
          const k = clamp((s - 0.4 - i * 0.5) / 4, 0, 1);
          if (k <= 0) return;
          const a = k * Math.PI * 3 + i * 1.6;
          l.position.set(Math.cos(a) * (0.3 + k * 1.6), 1.0 + k * 8, Math.sin(a) * (0.3 + k * 1.6));
          l.rotation.set(Math.sin(s * 6 + i) * 0.6, a, Math.cos(s * 5 + i) * 0.5);
          l.scale.setScalar(1 - smooth(0.8, 1, k));
        });
      } };
  }
  // nutcrackers: they salute and fireworks pop over each guard
  {
    R.nut = { u: S.nut.u, lead: 0.035, focus: S.nut.focus, radius: 2.6, items: S.nut.items, dur: 5,
      play(m) {
        S.nut.heads.forEach((h, j) => {
          for (let k = 0; k < 3; k++) {
            const top = h.clone().add(V((k - 1) * 0.8, 3.2 + k * 0.6, -0.5));
            m.trail((f) => h.clone().add(V(0, 0.6, 0)).lerp(top, f), { n: 30, dur: 0.5, delay: 0.6 + k * 0.7 + j * 0.35, cols: [WARM], size: 0.03, life: 0.6 });
            m.burst(top, { n: 160, speed: 3.0, up: 0, cols: [[RED, GOLD], [GREEN, WHITE], [GOLD, PINK]][k], delay: 1.1 + k * 0.7 + j * 0.35, life: 1.8, gravity: 1.6, size: 0.05 });
            m.flash(top, { color: [0xff5040, 0x60ff80, 0xffd080][k], peak: 10, dur: 0.8, delay: 1.1 + k * 0.7 + j * 0.35 });
          }
        });
      } };
  }
  // gift pile: every lid pops in turn and a fountain of colour rises from each box
  {
    const f = S.gifts.pos;
    R.gifts = { u: S.gifts.u, lead: 0.035, focus: f.clone().add(V(0, 0.6, 0)), radius: 1.4, items: S.gifts.items, dur: 4.5,
      play(m) {
        const cols = [[RED, GOLD], [GREEN, WHITE], [GOLD, PINK], [ICE, WHITE], [RED, WHITE]];
        for (let i = 0; i < 5; i++) m.fountain(f.clone().add(V((i - 2) * 0.35, 0.7, (i % 2) * 0.3 - 0.15)), { n: 140, speed: 3.0, cols: cols[i], delay: i * 0.35, dur: 1.0, size: 0.045 });
        m.flash(f.clone().add(V(0, 1.5, 0.5)), { peak: 8, dur: 2.5 });
      } };
  }
  // sleigh: it lifts off the snow, bobs in the air, gold dust pouring from the runners
  {
    const sl = S.sleigh.group, base = sl.position.clone();
    R.sleigh = { u: S.sleigh.u, lead: 0.04, focus: base.clone().add(V(0, 0.9, 0)), radius: 1.8, items: S.sleigh.items, dur: 6,
      play(m) {
        m.trail((k) => { const h = bump(k * 6, 0.3, 5.8) * 1.0; return base.clone().add(V((Math.random() - 0.5) * 1.6, h + 0.05, (Math.random() - 0.5) * 0.8)); }, { n: 600, dur: 5.6, cols: [GOLD, WARM, WHITE], life: 1.6, size: 0.04, fall: 0.6 });
        m.flash(base.clone().add(V(0, 1, 0)), { peak: 7, dur: 5 });
      },
      anim(s) { if (s === null) { sl.position.copy(base); sl.rotation.x = 0; sl.rotation.z = 0; return; } const h = bump(s, 0.3, 5.8); sl.position.copy(base).add(V(0, h * 1.0 + Math.sin(s * 3) * 0.06 * h, 0)); sl.rotation.z = Math.sin(s * 2.2) * 0.05 * h; sl.rotation.x = Math.sin(s * 1.7) * 0.04 * h; } };
  }
  // North Pole: light runs up the pole in a spiral, the golden ball bursts into a ring of stars
  {
    const f = S.pole.pos;
    R.pole = { u: S.pole.u, lead: 0.04, focus: f.clone().add(V(0, 2.6, 0)), radius: 1.6, items: S.pole.items, dur: 4,
      play(m) {
        m.spiral(f.clone(), { n: 360, radius: 0.32, height: 5, dur: 1.4, turns: 5, cols: [RED, WHITE, GOLD], size: 0.04, life: 1.2 });
        m.burst(f.clone().add(V(0, 5.05, 0)), { n: 200, speed: 3.5, cols: [GOLD, WHITE], delay: 1.4, ring: true, gravity: 0.2, life: 1.8, size: 0.06 });
        m.burst(f.clone().add(V(0, 5.05, 0)), { n: 120, speed: 2.0, cols: [GOLD, RED], delay: 1.5, life: 2.0 });
        m.flash(f.clone().add(V(0, 5.2, 0.6)), { peak: 12, dur: 1.4, delay: 1.4 });
      } };
  }
  // gingerbread man: he waves and a fountain of rainbow sprinkles and icing sparkles bursts from the bench
  {
    const f = S.ginger.pos;
    R.ginger = { u: S.ginger.u, lead: 0.035, focus: f.clone().add(V(0, 0.9, 0)), radius: 1.2, items: S.ginger.items, dur: 4.5,
      play(m) {
        m.fountain(f.clone().add(V(0, 1.3, 0)), { n: 420, speed: 3.6, spread: 0.7, cols: [RED, GREEN, GOLD, PINK, ICE, WHITE], dur: 1.6, size: 0.035, gravity: 5, life: 2.0 });
        m.spiral(f.clone().add(V(0, 0.4, 0)), { n: 300, radius: 0.9, height: 1.8, dur: 1.8, turns: 3, cols: [WHITE, GOLD], size: 0.03, delay: 0.3 });
        m.burst(f.clone().add(V(0, 1.6, 0)), { n: 160, speed: 2.2, cols: [WHITE, PINK, GOLD], delay: 1.8, life: 1.8, size: 0.05 });
        m.flash(f.clone().add(V(0.3, 1.4, 0.8)), { color: 0xffd8a0, peak: 7, dur: 3 });
      } };
  }
  // cocoa cauldron: it boils over into a towering candy-stripe plume, marshmallows leap, steam billows
  {
    const f = S.cocoa.pos;
    R.cocoa = { u: S.cocoa.u, lead: 0.03, focus: f.clone().add(V(0, 1.0, 0)), radius: 1.3, items: S.cocoa.items, dur: 5,
      play(m) {
        m.spiral(f.clone().add(V(0, 1.1, 0)), { n: 700, radius: 0.35, height: 5.5, dur: 2.4, turns: 6, cols: [RED, WHITE, RED, WHITE, GREEN], size: 0.05, life: 1.6, grow: 0.25 });
        m.burst(f.clone().add(V(0, 6.0, 0)), { n: 260, speed: 3.4, cols: [RED, WHITE, GREEN, GOLD], delay: 2.3, life: 2.2, size: 0.06 });
        m.fountain(f.clone().add(V(0, 1.15, 0)), { n: 60, speed: 2.4, spread: 0.6, cols: [WHITE], dur: 2.0, size: 0.07, gravity: 4 });
        m.flash(f.clone().add(V(0, 1.5, 0.6)), { color: 0xff9060, peak: 4, dur: 3 });
      },
      anim(s) { if (s !== null) S.cocoa.setBoost(Math.sin(Math.PI * Math.min(1, s / 4.5))); } };
  }
  // the great tree: a ribbon of light winds up the tree and the star explodes
  {
    const f = S.tree.pos, H = S.tree.h;
    const fin = S.tree.finale;
    R.tree = { u: S.tree.u, lead: 0.05, focus: f.clone().add(V(0, H * 0.45, 0)), radius: 3.6, items: S.tree.items, dur: fin ? fin.dur : 5,
      play(m, t) {
        if (!fin) {
          m.spiral(f.clone().add(V(0, 0.3, 0)), { n: 900, radius: 3.4, height: H, dur: 2.8, turns: 4, cols: [GOLD, WHITE, WARM], size: 0.06, life: 1.6, grow: -1.1 });
          m.burst(f.clone().add(V(0, H + 0.3, 0)), { n: 300, speed: 4, cols: [GOLD, WHITE], delay: 2.6, ring: true, gravity: 0.3, size: 0.07, life: 2 });
          m.flash(f.clone().add(V(0, H, 1.5)), { peak: 16, dur: 1.6, delay: 2.6 });
          return;
        }
        fin.start(t);
        const c0 = fin.CLIMB0, c1 = fin.CLIMB1, top = f.clone().add(V(0, H + 0.35, 0));
        // gold climbs the tree with the lights
        m.spiral(f.clone().add(V(0, 0.3, 0)), { n: 1100, radius: 3.5, height: H, dur: c1 - c0, turns: 5, cols: [GOLD, WHITE, WARM], size: 0.06, life: 1.4, grow: -1.15, delay: c0 });
        // the star ignites
        m.burst(top, { n: 420, speed: 4.4, cols: [GOLD, WHITE], delay: c1, ring: true, gravity: 0.25, size: 0.075, life: 2.2 });
        m.burst(top, { n: 260, speed: 2.6, cols: [GOLD, RED, GREEN], delay: c1 + 0.05, life: 2.6 });
        m.flash(top.clone().add(V(0, 0, 1.5)), { peak: 18, dur: 1.8, delay: c1, distance: 22 });
        // fireworks ring the crown, one after another
        [[5.6, [RED, GOLD]], [6.6, [GREEN, WHITE]], [7.5, [ICE, PINK]], [8.6, [GOLD, WHITE, RED]], [9.8, [GREEN, GOLD]]].forEach(([d, cols], i) => {
          const a = i * 2.4, p = top.clone().add(V(Math.cos(a) * 3.2, 2.2 + (i % 2) * 1.6, Math.sin(a) * 3.2));
          m.burst(p, { n: 320, speed: 4.2, cols, delay: d, ring: i % 2 === 0, life: 2.4, size: 0.08, gravity: 0.5 });
          m.flash(p, { peak: 6, dur: 0.9, delay: d, color: cols[0].getHex() });
        });
        // a glittering snowfall over the plaza while it all goes on
        m.drift(f.clone().add(V(0, H * 0.75, 0)), { n: 900, box: V(16, 6, 16), cols: [SNOW, WHITE, GOLD], life: 7, size: 0.055, delay: c1 + 0.4, rise: -0.6 });
        // and the last glow: warm motes rising from the whole tree
        m.drift(f.clone().add(V(0, H * 0.5, 0)), { n: 260, box: V(5, H, 5), cols: [GOLD, WARM], life: 3, size: 0.05, delay: 11.2, rise: 0.5 });
      } };
  }
  return R;
}
