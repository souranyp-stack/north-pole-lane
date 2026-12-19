// Things in the dark respond when the lantern beam finds them. Each item has a focus point and a
// radius; its level eases toward 1 while the beam is on it and back toward 0 after. 'latch' items
// (candles you light, strings of bulbs) stay on once they have been lit.
import * as THREE from 'three';

export class Reactor {
  constructor() { this.items = []; this._v = new THREE.Vector3(); }
  add(pos, { radius = 0.8, range = 24, rise = 3, fall = 0.6, latch = false, update = () => {} } = {}) {
    const it = { pos: pos.clone(), radius, range, rise, fall, latch, update, level: 0, lit: false, hit: 0 };
    this.items.push(it); return it;
  }
  // beam: origin, direction (unit), half-angle (rad). force: ignore the beam and set every level (review shots).
  step(origin, dir, half, dt, t, force = null) {
    const v = this._v;
    for (const it of this.items) {
      v.copy(it.pos).sub(origin);
      const d = v.length();
      let hit = 0;
      if (d < it.range) {
        const ang = Math.acos(Math.min(1, v.dot(dir) / d));
        const allow = half + Math.atan(it.radius / Math.max(d, 0.1));
        hit = ang < allow ? 1 - Math.max(0, (ang - half * 0.6) / (allow - half * 0.6)) * 0.5 : 0;
        if (d < 1.4) hit = Math.max(hit, 0.6);
      }
      if (it.boost && t < it.boost) hit = 1;
      it.hit = hit;
      if (hit > 0.35) it.lit = true;
      let target = it.latch ? (it.lit ? 1 : 0) : (hit > 0.3 ? 1 : 0);
      if (force !== null) { target = force; it.level = force; it.lit = force > 0.5; }
      const k = target > it.level ? it.rise : it.fall;
      it.level += (target - it.level) * (1 - Math.exp(-k * dt));
      it.update(it.level, t, it);
    }
  }
}
