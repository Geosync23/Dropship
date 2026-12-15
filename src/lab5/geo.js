// Look-dev page 3: a fresh angular kit. Everything is built from tapered, hard-edged solids (no spheres, no capsules),
// so the same layout can be dressed as faceted low-poly, as a dark lit set, as line art or pushed through a pixel filter.
import * as THREE from 'three';

// Tapered box: base w1 x d1 at y = 0, top w2 x d2 at y = h, top shifted by (sx, sz). Flat-shaded, world-scaled planar UVs.
export function tbox(w1, d1, w2, d2, h, sx = 0, sz = 0) {
  const a = w1 / 2, b = d1 / 2, c = w2 / 2, d = d2 / 2;
  const v = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-c + sx, h, -d + sz], [c + sx, h, -d + sz], [c + sx, h, d + sz], [-c + sx, h, d + sz]];
  const P = [], U = [];
  for (const [q, ax] of [[[0, 1, 2, 3], 1], [[4, 7, 6, 5], 1], [[3, 2, 6, 7], 2], [[1, 0, 4, 5], 2], [[2, 1, 5, 6], 0], [[0, 3, 7, 4], 0]]) {
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = v[q[i]]; P.push(...p); U.push(ax === 0 ? p[2] : p[0], ax === 1 ? p[2] : p[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
export const box = (w, h, d) => tbox(w, d, w, d, h);
const limbG = (len, w1, w2, d1 = w1, d2 = w2) => tbox(w2, d2, w1, d1, len).translate(0, -len, 0); // hangs down from its pivot

// ---------- figures ----------
// A soldier from tapered solids on a jointed skeleton. M(slot) returns the material; P scales proportions per art style.
export function figure(M, team, P = {}) {
  const k = { head: 1, sh: 1, bulk: 1, leg: 1, ...P }, t = team, root = new THREE.Group(), J = {};
  const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const part = (parent, geo, slot, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, M(slot)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.cat = t === 'f' ? 'friendly' : 'hostile'; parent.add(m); return m; };
  const L = 0.44 * k.leg, b = k.bulk, sw = 0.25 * k.sh;
  J.hips = grp(root, 0, 2 * L + 0.08, 0); J.hipH = 2 * L + 0.08;
  part(J.hips, tbox(0.30 * b, 0.20 * b, 0.33 * b, 0.21 * b, 0.18), t + '_cloth', 0, -0.09, 0);
  part(J.hips, tbox(0.35 * b, 0.24 * b, 0.35 * b, 0.24 * b, 0.07), t + '_gear', 0, 0.03, 0); // belt
  J.spine = grp(J.hips, 0, 0.09, 0);
  part(J.spine, tbox(0.31 * b, 0.20 * b, 2 * sw + 0.04, 0.25 * b, 0.50), t + '_cloth');
  part(J.spine, tbox(0.36 * b, 0.27 * b, 2 * sw - 0.02, 0.30 * b, 0.33), t + '_armor', 0, 0.13, 0.01); // plate carrier
  part(J.spine, tbox(0.20, 0.07, 0.22, 0.06, 0.13), t + '_gear', 0, 0.06, 0.15 * b); // mag pouches
  if (t === 'f') { part(J.spine, tbox(0.28, 0.14, 0.24, 0.11, 0.36), 'f_gear', 0, 0.12, -0.19 * b); part(J.spine, box(0.03, 0.34, 0.03), 'f_gear', 0.1, 0.44, -0.2 * b); // pack + aerial
    part(J.spine, tbox(0.14, 0.02, 0.14, 0.02, 0.07), 'f_accent', 0, 0.34, 0.16 * b); } // deck-crew colour flash
  else part(J.spine, tbox(0.24, 0.08, 0.2, 0.06, 0.22), 'h_gear', 0, 0.2, -0.16 * b);
  J.head = grp(J.spine, 0, 0.52, 0);
  part(J.head, tbox(0.10, 0.10, 0.11, 0.11, 0.06), t === 'f' ? 'skin' : 'h_gear');
  const hs = k.head;
  if (t === 'f') { // open-faced helmet, goggles pushed down, jaw visible
    part(J.head, tbox(0.15 * hs, 0.17 * hs, 0.17 * hs, 0.20 * hs, 0.13 * hs), 'skin', 0, 0.05, 0.005);
    part(J.head, tbox(0.21 * hs, 0.25 * hs, 0.16 * hs, 0.18 * hs, 0.12 * hs), 'f_armor', 0, 0.15 * hs + 0.02, -0.01);
    part(J.head, tbox(0.22 * hs, 0.06, 0.22 * hs, 0.06, 0.05), 'f_gear', 0, 0.13 * hs + 0.02, 0.09 * hs);
    part(J.head, tbox(0.16 * hs, 0.03, 0.16 * hs, 0.03, 0.045), 'f_accent', 0, 0.115 * hs + 0.02, 0.1 * hs + 0.012); // goggle lens
    part(J.head, box(0.05, 0.1 * hs, 0.09), 'f_gear', 0.105 * hs, 0.09, 0); part(J.head, box(0.05, 0.1 * hs, 0.09), 'f_gear', -0.105 * hs, 0.09, 0);
  } else { // sealed, faceless helmet with a single slit
    part(J.head, tbox(0.17 * hs, 0.19 * hs, 0.20 * hs, 0.23 * hs, 0.16 * hs), 'h_armor', 0, 0.04, 0);
    part(J.head, tbox(0.20 * hs, 0.23 * hs, 0.13 * hs, 0.15 * hs, 0.10 * hs), 'h_armor', 0, 0.04 + 0.16 * hs, 0);
    part(J.head, tbox(0.15 * hs, 0.02, 0.15 * hs, 0.02, 0.028), 'h_accent', 0, 0.04 + 0.1 * hs, 0.108 * hs);
    part(J.head, tbox(0.09, 0.07, 0.07, 0.05, 0.07), 'h_gear', 0, 0.035, 0.09 * hs);
  }
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', sh = J['sh' + n] = grp(J.spine, s * sw, 0.44, 0);
    part(sh, tbox(0.15 * b, 0.17 * b, 0.11 * b, 0.13 * b, 0.09), t + '_armor', s * 0.02, -0.03, 0); // shoulder cap
    part(sh, limbG(0.30, 0.115 * b, 0.095 * b), t + '_cloth');
    const el = J['el' + n] = grp(sh, 0, -0.30, 0); part(el, limbG(0.27, 0.095 * b, 0.075 * b), t + '_cloth'); part(el, limbG(0.09, 0.085, 0.07, 0.1, 0.09), t + '_gear', 0, -0.25, 0);
    const hp = J['hip' + n] = grp(J.hips, s * 0.095 * b, -0.07, 0); part(hp, limbG(L, 0.165 * b, 0.125 * b, 0.18 * b, 0.13 * b), t + '_cloth');
    part(hp, tbox(0.09, 0.14, 0.09, 0.14, 0.17), t + '_gear', s * 0.085 * b, -0.3, 0); // thigh rig
    const kn = J['kn' + n] = grp(hp, 0, -L, 0); part(kn, limbG(L - 0.04, 0.125 * b, 0.10 * b), t + '_cloth'); part(kn, tbox(0.12, 0.05, 0.1, 0.04, 0.11), t + '_armor', 0, -0.06, 0.06 * b); // knee pad
    part(kn, tbox(0.12, 0.27, 0.11, 0.17, 0.12), t + '_gear', 0, -L - 0.04, 0.045); // boot
  }
  // carbine, carried on the spine so the whole upper body aims as one
  const gun = J.gun = grp(J.spine, -0.13, 0.36, 0.2);
  part(gun, box(0.05, 0.075, 0.42), 'gun', 0, -0.04, 0.02); part(gun, box(0.03, 0.03, 0.32), 'gun', 0, -0.0, 0.5); part(gun, box(0.045, 0.06, 0.22), 'gun', 0, -0.045, -0.3);
  part(gun, tbox(0.035, 0.07, 0.035, 0.06, 0.17), 'gun', 0, -0.2, 0.08).rotation.x = 0.25; part(gun, box(0.04, 0.045, 0.12), 'gun', 0, 0.035, 0.05);
  J.muzzle = grp(gun, 0, 0.015, 0.68);
  root.userData.J = J; return root;
}
const POSES = {
  stand: { spine: 0.02, shL: [-0.1, 0, 0.12], shR: [-0.1, 0, -0.12], elL: -0.25, elR: -0.25 },
  aim: { spine: 0.1, head: -0.06, shR: [-1.05, 0, 0.05], elR: -0.95, shL: [-1.25, 0, -0.62], elL: -0.35, hipL: [-0.28, 0, 0.05], knL: 0.3, hipR: [0.3, 0, -0.05], knR: 0.25, drop: 0.05 },
  kneel: { spine: 0.2, head: -0.16, shR: [-1.0, 0, 0.05], elR: -1.0, shL: [-1.3, 0, -0.62], elL: -0.3, hipL: [-1.5, 0, 0.08], knL: 1.5, hipR: [0.15, 0, -0.1], knR: 1.65, drop: 0.48 },
  duck: { spine: 0.6, head: 0.2, shR: [-0.75, 0, 0.05], elR: -1.3, shL: [-0.95, 0, -0.6], elL: -0.8, hipL: [-1.6, 0, 0.1], knL: 1.9, hipR: [-0.1, 0, -0.1], knR: 1.95, drop: 0.5 },
  run: { spine: 0.32, head: -0.2, shR: [-0.5, 0, 0.1], elR: -1.5, shL: [-0.9, 0, -0.7], elL: -0.9, hipL: [-0.95, 0, 0], knL: 0.75, hipR: [0.55, 0, 0], knR: 1.35, drop: 0.07, gun: [0.2, 0.5, 0] },
  hit: { spine: -0.45, head: -0.5, shR: [-2.3, 0, -0.9], elR: -0.5, shL: [0.5, 0, 1.2], elL: -0.9, hipL: [-0.75, 0, 0.3], knL: 1.2, hipR: [0.1, 0, -0.2], knR: 0.5, drop: 0.12, lean: -0.55, nogun: true },
};
export function pose(fig, name) {
  const J = fig.userData.J, p = POSES[name]; J.hips.position.y = J.hipH - (p.drop || 0); J.spine.rotation.x = p.spine || 0; J.head.rotation.x = p.head || 0;
  for (const n of ['L', 'R']) { J['sh' + n].rotation.set(...(p['sh' + n] || [0, 0, 0])); J['el' + n].rotation.x = p['el' + n] || 0; J['hip' + n].rotation.set(...(p['hip' + n] || [0, 0, 0])); J['kn' + n].rotation.x = p['kn' + n] || 0; }
  J.gun.rotation.set(...(p.gun || [-(p.spine || 0), 0, 0])); J.gun.visible = !p.nogun; J.hips.rotation.x = p.lean || 0; return fig;
}

// ---------- the set ----------
// One raid, mid-firefight: the Halcyon's away team (right) has breached a warehouse held by the organisation's troops (left).
export const CAST = [
  { team: 'f', pose: 'kneel', x: 4.85, z: 1.3, face: -1, fire: true }, { team: 'f', pose: 'aim', x: 3.75, z: -3.75, face: -1, fire: true }, { team: 'f', pose: 'run', x: 8.1, z: 4.3, face: -1 },
  { team: 'h', pose: 'aim', x: -5.6, z: -0.9, face: 1, fire: true }, { team: 'h', pose: 'hit', x: -1.6, z: 1.9, face: 1 }, { team: 'h', pose: 'duck', x: -6.5, z: 4.1, face: 1 }, { team: 'h', pose: 'run', x: -8.6, z: -3.4, face: 1 },
];
export function buildSet(M, o = {}) {
  const g = new THREE.Group(), rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7), R = (a, b) => a + (b - a) * rnd();
  const add = (geo, slot, x, y, z, cat = 'env', ry = 0) => { const m = new THREE.Mesh(geo, M(slot)); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cat !== 'floor'; m.receiveShadow = true; m.userData.cat = cat; g.add(m); return m; };
  add(box(20, 0.3, 14), 'floor', 0, -0.3, 0, 'floor');
  for (let i = -3; i <= 3; i++) add(box(0.5, 0.012, 0.12), 'line', -1.2, 0, i * 1.9, 'floor'); // worn lane markings
  add(box(0.12, 0.012, 13), 'line', 6.6, 0, 0, 'floor');
  // back wall with a high window band, left wall with a loading door
  const WH = 4.6; add(box(20, 2.4, 0.4), 'wall', 0, 0, -7.2, 'wall'); add(box(20, 0.7, 0.4), 'wall', 0, WH - 0.7, -7.2, 'wall');
  for (let i = 0; i <= 5; i++) add(box(0.5, WH - 3.1, 0.4), 'wall', -10 + i * 4 + (i === 5 ? -0.25 : i === 0 ? 0.25 : 0), 2.4, -7.2, 'wall');
  for (let i = 0; i < 5; i++) add(box(3.5, WH - 3.1, 0.06), 'glass', -8 + i * 4, 2.4, -7.3, 'glass');
  add(box(0.4, WH, 4.6), 'wall', -10.2, 0, -4.7, 'wall'); add(box(0.4, WH, 4.2), 'wall', -10.2, 0, 4.9, 'wall'); add(box(0.4, WH - 3.3, 5.2), 'wall', -10.2, 3.3, 0.2, 'wall');
  add(box(0.3, 0.5, 5.2), 'metal', -10.15, 2.8, 0.2, 'wall'); // rolled-up shutter
  add(box(20, 0.22, 0.5), 'trim', 0, 0, -6.95, 'wall'); add(box(0.5, 0.22, 4.4), 'trim', -9.95, 0, -4.7, 'wall'); add(box(0.5, 0.22, 4.0), 'trim', -9.95, 0, 4.9, 'wall');
  // pillars: three whole, one shot to pieces (blocks missing, rebar showing, rubble at its foot)
  for (const [x, z] of [[-3.2, -3.4], [3.2, -3.4], [3.2, 3.6]]) { add(tbox(1.0, 1.0, 0.8, 0.8, 0.5), 'concrete', x, 0, z, 'cover'); add(box(0.8, WH - 0.5, 0.8), 'concrete', x, 0.5, z, 'cover'); add(tbox(0.8, 0.8, 1.1, 1.1, 0.3), 'concrete', x, WH - 0.3, z, 'cover'); }
  { const x = -3.2, z = 3.6; add(tbox(1.0, 1.0, 0.8, 0.8, 0.5), 'concrete', x, 0, z, 'cover'); add(box(0.8, WH - 2.6, 0.8), 'concrete', x, 2.6, z, 'cover'); add(tbox(0.8, 0.8, 1.1, 1.1, 0.3), 'concrete', x, WH - 0.3, z, 'cover');
    for (let iy = 0; iy < 7; iy++) for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 3; iz++) { const hole = (iy > 1 && iy < 6 && ix === 2 && iz < 2) || (iy > 2 && iy < 5 && ix > 0) || rnd() < 0.12; if (hole) continue; add(box(0.262, 0.295, 0.262), 'concrete', x - 0.267 + ix * 0.267 + R(-.01, .01), 0.5 + iy * 0.3, z - 0.267 + iz * 0.267, 'cover'); }
    for (const [dx, dz] of [[0.2, -0.2], [-0.15, 0.18], [0.22, 0.2]]) add(box(0.035, 2.2, 0.035), 'rebar', x + dx, 0.45, z + dz, 'cover').rotation.z = R(-.05, .05);
    for (let i = 0; i < 26; i++) { const s = R(0.08, 0.3), m = add(tbox(s, s * R(.6, 1), s * R(.4, .9), s * R(.4, .8), s * R(.5, .9), R(-.05, .05), R(-.05, .05)), 'rubble', x + R(0.4, 2.4), 0, z + R(-1.5, 0.9), 'rubble', R(0, 6)); m.rotation.z = R(-.3, .3); } }
  // concrete barrier the point man is using, bitten along its top
  for (let i = 0; i < 10; i++) { const h = [0.92, 0.9, 0.62, 0.5, 0.78, 0.92, 0.9, 0.9, 0.7, 0.9][i]; add(tbox(0.62, 0.26, 0.3, 0.26, h), 'concrete', 4.1, 0, 0.1 + i * 0.265, 'cover', Math.PI / 2); }
  for (let i = 0; i < 12; i++) { const s = R(0.06, 0.2); add(tbox(s, s, s * .6, s * .7, s * .7), 'rubble', 4.1 + R(-1.3, 0.7), 0, 0.6 + R(-0.9, 1.4), 'rubble', R(0, 6)); }
  // crates
  const crate = (x, y, z, s = 1.05, ry = 0, slot = 'crate') => { const c = add(box(s, s, s), slot, x, y, z, 'cover', ry); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const e = new THREE.Mesh(box(0.09, s + 0.03, 0.09), M('crateEdge')); e.position.set(sx * s / 2, 0, sz * s / 2); e.castShadow = true; e.userData.cat = 'cover'; c.add(e); }
    const lid = new THREE.Mesh(box(s + 0.05, 0.07, s + 0.05), M('crateEdge')); lid.position.y = s - 0.04; lid.userData.cat = 'cover'; c.add(lid); return c; };
  crate(-4.6, 0, -1.3); crate(-4.55, 0, -0.2, 1.05, 0.08); crate(-4.6, 1.05, -0.8, 0.95, 0.3, 'crate2'); crate(0.4, 0, -5.4, 1.2, 0.2, 'crate2'); crate(1.7, 0, -5.6); crate(1.0, 1.2, -5.5, 0.9, -0.2); crate(7.6, 0, -4.9, 1.3, 0.1, 'crate2'); crate(-0.6, 0, 5.6, 1.1, 0.4);
  // barrels (eight-sided), two knocked over
  const brl = (x, z, lay) => { const b = add(new THREE.CylinderGeometry(0.34, 0.34, 1.0, 8).toNonIndexed().translate(0, 0.5, 0), 'barrel', x, 0, z, 'cover'); b.geometry.computeVertexNormals(); for (const y of [0.3, 0.7]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 8), M('barrelBand')); r.position.y = y; r.userData.cat = 'cover'; b.add(r); } if (lay) { b.rotation.z = Math.PI / 2; b.position.y = 0.34; b.rotation.y = lay; } return b; };
  brl(-6.0, 3.2); brl(-5.25, 3.45); brl(-5.7, 2.5); brl(-7.1, 3.0, 0.5); brl(6.2, -5.7); brl(-1.5, -1.2, 2.2);
  // racking along the back wall, loaded
  for (const x0 of [-8.4, 4.0]) { for (const dx of [0, 1.9, 3.8]) for (const dz of [0, 0.8]) add(box(0.09, 3.2, 0.09), 'metal', x0 + dx, 0, -6.6 + dz, 'env'); for (const y of [0.15, 1.2, 2.25, 3.15]) add(box(3.95, 0.07, 0.95), 'metal', x0 + 1.9, y, -6.2, 'env');
    for (const y of [0.22, 1.27, 2.32]) for (let i = 0; i < 5; i++) if (rnd() < 0.8) { const w = R(0.45, 0.72), h = R(0.35, 0.8); add(box(w, h, R(0.5, 0.75)), rnd() < 0.5 ? 'carton' : 'carton2', x0 + 0.4 + i * 0.76, y, -6.2, 'env', R(-.1, .1)); } }
  // pallet jack, cable drum, overhead lamps and a duct run
  add(box(1.5, 0.12, 1.1), 'crateEdge', 6.9, 0.1, 5.6, 'env', 0.3); add(box(1.2, 0.5, 0.9), 'carton', 6.9, 0.22, 5.6, 'env', 0.3); add(box(0.9, 0.4, 0.7), 'carton2', 6.95, 0.72, 5.55, 'env', 0.5);
  { const d = add(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 10), 'crateEdge', -8.3, 0.75, 5.9, 'env'); d.rotation.z = Math.PI / 2; const d2 = add(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 10), 'crateEdge', -7.5, 0.75, 5.9, 'env'); d2.rotation.z = Math.PI / 2; const c = add(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 10), 'barrelBand', -7.9, 0.75, 5.9, 'env'); c.rotation.z = Math.PI / 2; }
  const lamps = []; for (const [x, z] of [[-6, -1], [0, 1.5], [5.5, -1.5]]) { add(box(0.03, 1.2, 0.03), 'metal', x, WH - 0.2, z, 'env').castShadow = false; const s = add(new THREE.ConeGeometry(0.42, 0.32, 8, 1, true), 'metal', x, WH - 0.36, z, 'env'); s.castShadow = false; s.material.side = THREE.DoubleSide; const bulb = add(box(0.16, 0.06, 0.16), 'lamp', x, WH - 0.52, z, 'glow'); bulb.castShadow = false; lamps.push(new THREE.Vector3(x, WH - 0.55, z)); }
  if (o.duct !== false) { add(box(20, 0.5, 0.6), 'metal', 0, WH - 0.5, -6.4, 'env'); }
  // the cast
  const figs = []; if (o.figs !== false) for (const c of CAST) { const f = pose(figure(M, c.team, o.prop), c.pose); f.position.set(c.x, 0, c.z); f.rotation.y = c.face * Math.PI / 2; g.add(f); figs.push(Object.assign(f, { cast: c })); }
  // a dropped rifle spinning away from the man who was hit, spent brass by the shooters
  const dg = new THREE.Group(); dg.position.set(-1.1, 1.0, 2.5); dg.rotation.set(0.6, 0.9, 1.2); for (const [w, h, d, z] of [[0.05, 0.075, 0.42, 0.02], [0.03, 0.03, 0.32, 0.5], [0.045, 0.06, 0.22, -0.3]]) { const m = new THREE.Mesh(box(w, h, d), M('gun')); m.position.z = z; m.castShadow = true; m.userData.cat = 'hostile'; dg.add(m); } if (o.figs !== false) g.add(dg);
  for (let i = 0; i < 14; i++) add(box(0.03, 0.03, 0.07), 'brass', 5.2 + R(-0.5, 0.7), 0, 1.9 + R(-0.5, 0.7), 'rubble', R(0, 6)).castShadow = false;
  return { group: g, figs, lamps, WH };
}
// muzzle and impact positions in world space, for whatever each look draws as fire
export function fireLines(figs) {
  const out = []; for (const f of figs) { if (!f.cast.fire) continue; f.updateWorldMatrix(true, true); const a = f.userData.J.muzzle.getWorldPosition(new THREE.Vector3()), tgt = f.cast.team === 'f' ? (f.cast.pose === 'kneel' ? new THREE.Vector3(-1.75, 1.25, 1.85) : new THREE.Vector3(-4.1, 1.5, -0.9)) : new THREE.Vector3(4.0, 0.85, 1.1); out.push({ a, b: tgt, team: f.cast.team }); } return out;
}
