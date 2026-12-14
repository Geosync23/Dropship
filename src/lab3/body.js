// Soldier model, round 2. Anatomy is lofted from elliptical cross-sections with per-ring offsets (chest forward, calf back,
// jaw under skull) instead of tubes and capsules; hands have fingers; arms are solved onto the weapon with two-bone IK.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const rb = (w, h, d, r = 0.01) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
export const cyl = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
export const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
export const rnd = (a, b) => a + Math.random() * (b - a);
// sections: [y, rx, rz, ox, oz] from first to last ring; closed with caps
export function loft(secs, seg = 22) {
  const pos = [], uv = [], idx = [], n = secs.length;
  for (let i = 0; i < n; i++) { const [y, rx, rz, ox = 0, oz = 0] = secs[i]; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(ox + Math.sin(a) * rx, y, oz + Math.cos(a) * rz); uv.push(j / seg * 2, i / (n - 1)); } }
  const up = secs[n - 1][0] > secs[0][0];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; if (up) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const [k, flip] of [[0, !up], [n - 1, up]]) { const [y, , , ox = 0, oz = 0] = secs[k], c = pos.length / 3; pos.push(ox, y, oz); uv.push(0.5, k ? 1 : 0); for (let j = 0; j < seg; j++) { const a = k * (seg + 1) + j; if (flip) idx.push(c, a, a + 1); else idx.push(c, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function canvasTex(size, draw, repeat = 1, srgb = true) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; return t; }

const DOWN = new THREE.Vector3(0, -1, 0), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const STANCE = { stand: { tL: -0.1, kL: 0.16, tR: 0.12, kR: 0.18, spine: 0.05 }, ready: { tL: -0.3, kL: 0.45, tR: 0.2, kR: 0.4, spine: 0.16 }, combat: { tL: -0.42, kL: 0.62, tR: 0.22, kR: 0.5, spine: 0.24 }, kneel: { tL: -1.45, kL: 1.6, tR: 0.3, kR: 1.9, spine: 0.26 }, reel: { tL: 0.5, kL: 1.0, tR: -0.6, kR: 0.5, spine: -0.5 }, run: { tL: -0.95, kL: 0.5, tR: 0.75, kR: 1.5, spine: 0.36 } };

// add(parent, geo, mat, x, y, z) is supplied by the scene so each look can decide about shadows/outlines
export function soldier(add, o) {
  const M = o.mats, st = { ...STANCE[o.stance || 'ready'], ...o.pose }, K = o.bulk || 1, UL = 0.45, LL = 0.45, A1 = 0.3, A2 = 0.265;
  const reach = (t, k) => UL * Math.cos(t) + LL * Math.cos(t + k);
  const root = new THREE.Group(); root.position.set(o.x || 0, o.y || 0, o.z || 0); root.rotation.y = o.yaw || 0; o.parent.add(root);
  const hips = new THREE.Group(); hips.position.y = Math.max(reach(st.tL, st.kL), reach(st.tR, st.kR)) + 0.105; hips.rotation.y = st.twist || 0; root.add(hips);
  add(hips, loft([[-0.17, 0.05, 0.07], [-0.11, 0.135, 0.105], [-0.04, 0.168, 0.12], [0.04, 0.166, 0.118, 0, 0.004], [0.1, 0.156, 0.108, 0, 0.004]]), M.pants);
  const spine = new THREE.Group(); spine.position.y = 0.07; spine.rotation.set(st.spine, st.turn || 0, st.side || 0); hips.add(spine);
  add(spine, loft([[0, 0.152 * K, 0.104 * K], [0.1, 0.158 * K, 0.11 * K, 0, 0.006], [0.22, 0.174 * K, 0.124 * K, 0, 0.012], [0.33, 0.19 * K, 0.13 * K, 0, 0.018], [0.42, 0.2 * K, 0.116 * K, 0, 0.008], [0.48, 0.15, 0.088, 0, -0.004], [0.525, 0.075, 0.068, 0, -0.01], [0.56, 0.056, 0.058, 0, -0.006]]), M.top);
  const neck = new THREE.Group(); neck.position.set(0, 0.55, -0.004); neck.rotation.set(st.neck ?? -st.spine * 0.7, st.look || 0, st.tilt || 0); spine.add(neck);
  add(neck, loft([[-0.02, 0.054, 0.058], [0.05, 0.05, 0.054, 0, 0.006], [0.1, 0.05, 0.056, 0, 0.012]], 14), M.neck || M.skin);
  const head = new THREE.Group(); head.position.set(0, 0.175, 0.016); neck.add(head);
  add(head, loft([[-0.115, 0.04, 0.042, 0, 0.034], [-0.085, 0.06, 0.066, 0, 0.02], [-0.04, 0.073, 0.086, 0, 0.008], [0.01, 0.079, 0.094], [0.06, 0.077, 0.093, 0, -0.004], [0.1, 0.06, 0.076, 0, -0.006], [0.126, 0.026, 0.036, 0, -0.006]], 20), M.head || M.skin);
  if (!o.noFace) { add(head, rb(0.026, 0.045, 0.03, 0.01), M.head || M.skin, 0, -0.022, 0.096); for (const s of [-1, 1]) { add(head, sph(0.011, 8, 6), M.eye, s * 0.031, 0.008, 0.083); add(head, rb(0.016, 0.03, 0.012, 0.005), M.head || M.skin, s * 0.079, -0.01, 0.006); } }
  const fingers = (hand, sg, curl) => { add(hand, rb(0.078, 0.085, 0.03, 0.012), M.glove, 0, -0.04, 0); for (let i = 0; i < 4; i++) { const k = new THREE.Group(); k.position.set(-0.03 + i * 0.02, -0.082, 0.002); k.rotation.x = curl * (1 + i * 0.06); hand.add(k); add(k, rb(0.0175, 0.04, 0.019, 0.007), M.glove, 0, -0.02, 0); const k2 = new THREE.Group(); k2.position.y = -0.04; k2.rotation.x = curl * 1.15; k.add(k2); add(k2, rb(0.016, 0.036, 0.017, 0.007), M.glove, 0, -0.018, 0); }
    const th = new THREE.Group(); th.position.set(-sg * 0.038, -0.03, 0.012); th.rotation.set(0.5, 0, -sg * 0.7); hand.add(th); add(th, rb(0.019, 0.05, 0.02, 0.008), M.glove, 0, -0.024, 0); add(hand, rb(0.082, 0.03, 0.036, 0.01), M.cuff || M.glove, 0, 0.005, 0); };
  const arm = (sg, target, fk, curl = 1.25) => {
    const S = new THREE.Vector3(sg * 0.19 * K, 0.452, 0), up = new THREE.Group(); up.position.copy(S); spine.add(up);
    add(up, sph(0.064 * K, 14, 10), M.sleeve || M.top, 0, -0.008, 0).scale.set(0.95, 0.95, 1.05); add(up, loft([[0.01, 0.056 * K, 0.062 * K], [-0.1, 0.054 * K, 0.06 * K, 0, 0.004], [-0.22, 0.048 * K, 0.052 * K], [-A1, 0.045, 0.049]], 16), M.sleeve || M.top);
    const fo = new THREE.Group(); fo.position.y = -A1; up.add(fo); add(fo, sph(0.049, 12, 8), M.sleeve || M.top); add(fo, loft([[0, 0.047, 0.05], [-0.07, 0.049, 0.053], [-0.2, 0.036, 0.041], [-A2, 0.032, 0.037]], 16), o.bareArms ? M.skin : (M.sleeve || M.top));
    const hand = new THREE.Group(); hand.position.y = -A2; fo.add(hand); fingers(hand, sg, curl);
    if (target) { const T = new THREE.Vector3(...target), dir = T.clone().sub(S), d = THREE.MathUtils.clamp(dir.length(), Math.abs(A1 - A2) + 0.01, A1 + A2 - 0.004); dir.normalize();
      const pole = new THREE.Vector3(sg * 0.12, -1, -0.55), perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize(), ca = (A1 * A1 + d * d - A2 * A2) / (2 * A1 * d);
      const E = S.clone().add(dir.clone().multiplyScalar(A1 * ca)).add(perp.multiplyScalar(A1 * Math.sqrt(Math.max(0, 1 - ca * ca)))), Tc = S.clone().add(dir.multiplyScalar(d));
      up.quaternion.setFromUnitVectors(DOWN, _v.copy(E).sub(S).normalize()); _q.copy(up.quaternion).invert(); fo.quaternion.setFromUnitVectors(DOWN, _v.copy(Tc).sub(E).normalize().applyQuaternion(_q));
    } else { up.rotation.set(fk[0], 0, fk[2] ?? sg * -0.1); fo.rotation.x = fk[1]; }
    return { up, fo, hand };
  };
  const leg = (sg, t, k) => {
    const th = new THREE.Group(); th.position.set(sg * 0.092, -0.075, 0); th.rotation.set(t, 0, sg * (st.splay ?? 0.05)); hips.add(th);
    add(th, loft([[0.03, 0.094 * K, 0.104 * K], [-0.1, 0.092 * K, 0.102 * K, 0, 0.008], [-0.28, 0.078 * K, 0.086 * K, 0, 0.004], [-UL, 0.066, 0.072]], 18), M.pants);
    const sh = new THREE.Group(); sh.position.y = -UL; sh.rotation.x = k; th.add(sh); add(sh, sph(0.068, 12, 8), M.pants, 0, 0, 0.004);
    add(sh, loft([[0, 0.066, 0.07], [-0.12, 0.068, 0.078, 0, -0.012], [-0.3, 0.056, 0.062, 0, -0.004], [-0.39, 0.052, 0.056]], 18), M.pants);
    const ft = new THREE.Group(); ft.position.y = -LL; ft.rotation.x = -(t + k); sh.add(ft);
    add(ft, loft([[0.12, 0.054, 0.058], [0.02, 0.05, 0.056], [-0.03, 0.048, 0.056]], 14), M.boot);
    add(ft, loft([[-0.085, 0.036, 0.04, 0, -0.045], [-0.05, 0.046, 0.05, 0, -0.045], [0.03, 0.05, 0.046, 0, -0.05], [0.11, 0.052, 0.036, 0, -0.058], [0.17, 0.046, 0.03, 0, -0.062], [0.2, 0.03, 0.022, 0, -0.066]], 14).rotateX(Math.PI / 2), M.boot, 0, 0, 0);
    add(ft, loft([[-0.09, 0.04, 0.012, 0, -0.086], [0.0, 0.052, 0.014, 0, -0.088], [0.12, 0.055, 0.012, 0, -0.088], [0.205, 0.034, 0.01, 0, -0.086]], 14).rotateX(Math.PI / 2), M.sole, 0, 0, 0); add(ft, rb(0.07, 0.02, 0.05, 0.006), M.sole, 0, -0.085, -0.055);
    return { th, sh, ft };
  };
  const out = { root, hips, spine, neck, head, legL: leg(1, st.tL, st.kL), legR: leg(-1, st.tR, st.kR) };
  if (o.gun) { const g = o.gun, gp = new THREE.Group(); gp.position.set(...(o.gunPos || [-0.125, 0.43, 0.105])); gp.rotation.set(o.gunPitch || 0, o.gunYaw ?? 0.07, o.gunRoll || 0); spine.add(gp); gp.add(g.group); gp.updateMatrix();
    const to = (p) => new THREE.Vector3(...p).applyMatrix4(gp.matrix).toArray(); out.armR = arm(-1, to(g.grip)); out.armL = arm(1, to(g.fore)); out.gun = g; }
  else { out.armR = arm(-1, o.handR, o.fkR || [0.12, -0.25], o.curlR ?? 0.5); out.armL = arm(1, o.handL, o.fkL || [0.08, -0.2], o.curlL ?? 0.5); }
  root.updateMatrixWorld(true); return out;
}

// carbine with real furniture: railed handguard, optic + magnifier, laser box, vertical grip, ribbed magazine, adjustable stock
export function carbine(add, m, o = {}) {
  const g = new THREE.Group(), a = (geo, mat, x, y, z, rx = 0) => { const me = add(g, geo, mat, x, y, z); me.rotation.x = rx; return me; };
  a(rb(0.036, 0.1, 0.05, 0.01), m.furn, 0, -0.03, 0.03); a(rb(0.04, 0.075, 0.17, 0.008), m.furn, 0, -0.012, 0.13); a(rb(0.03, 0.03, 0.12, 0.006), m.furn, 0, 0.03, 0.11); a(cyl(0.016, 0.016, 0.2, 10), m.metal, 0, 0.012, 0.16, Math.PI / 2);
  a(rb(0.046, 0.085, 0.19, 0.008), m.metal, 0, -0.03, 0.335); a(rb(0.044, 0.055, 0.22, 0.008), m.metal, 0, 0.034, 0.35); a(rb(0.006, 0.022, 0.06, 0.002), m.dark, -0.025, 0.028, 0.36); a(rb(0.05, 0.012, 0.03, 0.004), m.dark, 0, 0.058, 0.245);
  a(rb(0.032, 0.095, 0.045, 0.012), m.furn, 0, -0.118, 0.262, 0.32); a(rb(0.028, 0.03, 0.05, 0.008), m.metal, 0, -0.075, 0.3);
  const mag = new THREE.Group(); mag.position.set(0, -0.075, 0.375); mag.rotation.x = -0.18; g.add(mag); add(mag, rb(0.026, 0.17, 0.056, 0.008), m.mag, 0, -0.08, 0); for (let i = 0; i < 4; i++) add(mag, rb(0.028, 0.006, 0.058, 0.002), m.dark, 0, -0.04 - i * 0.03, 0); add(mag, rb(0.03, 0.012, 0.062, 0.004), m.dark, 0, -0.168, 0);
  a(cyl(0.03, 0.03, 0.33, 10), m.metal, 0, 0.02, 0.625, Math.PI / 2); for (let i = 0; i < 7; i++) for (const [x, y] of [[0.031, 0.02], [-0.031, 0.02], [0, -0.011]]) a(rb(x ? 0.004 : 0.014, x ? 0.014 : 0.004, 0.026, 0.001), m.dark, x, y, 0.49 + i * 0.044);
  a(rb(0.022, 0.01, 0.56, 0.003), m.metal, 0, 0.066, 0.52); for (let i = 0; i < 22; i++) a(rb(0.024, 0.004, 0.008, 0.001), m.dark, 0, 0.072, 0.26 + i * 0.025);
  a(cyl(0.0105, 0.0105, 0.16, 8), m.metal, 0, 0.02, 0.86, Math.PI / 2); a(cyl(0.014, 0.011, 0.05, 8), m.metal, 0, 0.02, 0.955, Math.PI / 2);
  if (o.suppressor !== false) { a(cyl(0.021, 0.021, 0.19, 14), m.dark, 0, 0.02, 1.07, Math.PI / 2); a(cyl(0.023, 0.023, 0.12, 14), m.furn, 0, 0.02, 1.06, Math.PI / 2); }
  a(rb(0.026, 0.085, 0.03, 0.01), m.furn, 0, -0.07, 0.6, -0.08);
  if (o.optic !== false) { a(rb(0.04, 0.02, 0.075, 0.005), m.dark, 0, 0.082, 0.4); a(rb(0.046, 0.05, 0.06, 0.008), m.dark, 0, 0.113, 0.4); a(rb(0.034, 0.036, 0.004, 0.001), m.lens, 0, 0.115, 0.431); a(cyl(0.02, 0.02, 0.085, 12), m.dark, 0, 0.11, 0.305, Math.PI / 2); a(rb(0.03, 0.03, 0.02, 0.004), m.dark, 0, 0.085, 0.305); }
  a(rb(0.05, 0.026, 0.075, 0.006), m.furn, 0, 0.088, 0.7); if (m.laser) a(cyl(0.005, 0.005, 0.004, 8), m.laser, 0.012, 0.09, 0.739, Math.PI / 2);
  if (o.light !== false) { a(cyl(0.016, 0.016, 0.09, 10), m.dark, 0.05, 0.02, 0.73, Math.PI / 2); a(cyl(0.019, 0.017, 0.03, 10), m.dark, 0.05, 0.02, 0.785, Math.PI / 2); if (m.lamp) a(cyl(0.015, 0.015, 0.004, 10), m.lamp, 0.05, 0.02, 0.801, Math.PI / 2); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, o.suppressor === false ? 0.99 : 1.17); g.add(muzzle); const lamp = new THREE.Object3D(); lamp.position.set(0.05, 0.02, 0.8); g.add(lamp);
  return { group: g, grip: [0, -0.105, 0.262], fore: [0, -0.085, 0.6], muzzle, lamp };
}
