// The toy-shop window exists in both worlds at the same place relative to the portal,
// built from this one function so the frame lines up exactly when the camera passes through it.
import * as THREE from 'three';
import { WIN_W, WIN_H } from './portal.js';
import { merge, place } from './util.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const FRAME = 0.075;   // outer frame width
export const MULL = 0.038;    // mullion width
export const TRANSOM = 0.40;  // transom bar height above centre

export function windowFrameGeometry() {
  const g = [];
  const W = WIN_W, H = WIN_H, d = 0.1;
  const rb = (w, h, dd) => new RoundedBoxGeometry(w, h, dd, 2, 0.008);
  g.push(place(rb(W + FRAME * 2, FRAME, d), 0, H / 2 + FRAME / 2, 0));
  g.push(place(rb(W + FRAME * 2, FRAME, d), 0, -H / 2 - FRAME / 2, 0));
  g.push(place(rb(FRAME, H, d), -W / 2 - FRAME / 2, 0, 0));
  g.push(place(rb(FRAME, H, d), W / 2 + FRAME / 2, 0, 0));
  // transom bar and two upright mullions: a wide central pane for the camera to pass through
  g.push(place(rb(W, MULL, 0.07), 0, TRANSOM, 0));
  for (const x of [-W / 6 - 0.005, W / 6 + 0.005]) g.push(place(rb(MULL, H, 0.06), x, 0, 0));
  // small transom glazing bars
  for (const x of [-W / 3, 0, W / 3]) g.push(place(rb(MULL * 0.6, H / 2 - TRANSOM, 0.045), x, (TRANSOM + H / 2) / 2, 0));
  return merge(g);
}

export function glassMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x000000, metalness: 0, roughness: 0.02, ior: 1.52, specularIntensity: 1,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1,
  });
}
