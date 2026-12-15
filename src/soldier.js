import { tbox } from './lab5/geo.js';
import { ptex } from './lab5/ptex.js';
// In-game soldiers. The body is sculpted once per build as a single surface (signed distance field -> mesh), skinned to the
// game's existing ten-bone rig so it animates and ragdolls, and hard kit (helmet, carrier, pouches, weapon) rides the bones.
import * as THREE from 'three';
import { G, rand, PIX } from './g.js';
import { smin, cap, ell, rbox, noise, meshSDF } from './lab4/sdf.js';
import { loft, rb, cyl, sph, carbine, canvasTex, rnd } from './lab3/body.js';

const BONES = ['pelvis', 'torso', 'uarmL', 'larmL', 'uarmR', 'larmR', 'ulegL', 'llegL', 'ulegR', 'llegR'];
const RADIUS = { pelvis: 0.17, torso: 0.2, uarmL: 0.07, larmL: 0.055, uarmR: 0.07, larmR: 0.055, ulegL: 0.1, llegL: 0.07, ulegR: 0.1, llegR: 0.07 };
const ID = new THREE.Matrix4().elements, BODY = {}, pick = (a) => a[(Math.random() * a.length) | 0];
const S = (color, rough = 0.85, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
let TX, MAT;
function assets() {
  if (MAT) return MAT;
  const camo = canvasTex(512, (x, s) => { x.fillStyle = '#3f4031'; x.fillRect(0, 0, s, s); const blob = (col, n, r0, r1) => { for (let i = 0; i < n; i++) { x.fillStyle = col; x.beginPath(); const cx = Math.random() * s, cy = Math.random() * s; x.moveTo(cx, cy); for (let k = 0; k < 6; k++) x.bezierCurveTo(cx + rnd(-r1, r1), cy + rnd(-r1, r1), cx + rnd(-r1, r1), cy + rnd(-r1, r1), cx + rnd(-r0, r0), cy + rnd(-r0, r0)); x.fill(); } };
    blob('#2c3024', 40, 14, 50); blob('#55533f', 30, 12, 40); blob('#1d1e18', 26, 8, 30); blob('#6a6650', 10, 6, 18); blob('#3a2f22', 14, 6, 20); }, 2);
  const folds = canvasTex(256, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); for (let i = 0; i < 40; i++) { const g = x.createLinearGradient(0, 0, rnd(20, 60), rnd(10, 40)), d = Math.random() < 0.5; g.addColorStop(0, 'rgba(128,128,128,0)'); g.addColorStop(0.5, d ? 'rgba(30,30,30,0.5)' : 'rgba(235,235,235,0.5)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.save(); x.translate(Math.random() * s, Math.random() * s); x.rotate(rnd(-0.9, 0.9)); x.fillStyle = g; x.fillRect(-60, -6, 140, rnd(8, 22)); x.restore(); } for (let i = 0; i < s; i += 3) { x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(i, 0, 1, s); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, i, s, 1); } }, 2, false);
  const scuff = canvasTex(128, (x, s) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, s, s); for (let i = 0; i < 2500; i++) { const v = rnd(50, 230) | 0; x.fillStyle = `rgba(${v},${v},${v},0.4)`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); } }, 1, false);
  const denim = canvasTex(128, (x, s) => { x.fillStyle = '#27303f'; x.fillRect(0, 0, s, s); for (let i = -s; i < s; i += 3) { x.strokeStyle = 'rgba(160,180,210,0.14)'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke(); } }, 3);
  TX = { camo, folds, scuff, denim }; const cloth = (color, map) => S(map ? 0xffffff : color, 0.94, 0, { map: map || null, bumpMap: folds, bumpScale: 1.0 });
  const C = {};
  MAT = { cloth: (c) => (C[c] ||= cloth(c)), camo: cloth(0, camo), denim: S(0xffffff, 0.9, 0, { map: denim, bumpMap: folds, bumpScale: 0.7 }), skin: (c) => (C['s' + c] ||= S(c, 0.6)), eye: S(0x120d0a, 0.3),
    balaclava: S(0x17181a, 0.96, 0, { bumpMap: folds, bumpScale: 0.5 }), boot: S(0x2a231c, 0.7, 0, { bumpMap: scuff, bumpScale: 0.4 }), boot2: S(0x1c1a19, 0.75), sole: S(0x101010, 0.9), glove: S(0x1c1d1b, 0.8),
    carrier: S(0x23261e, 0.95, 0, { bumpMap: folds, bumpScale: 0.8 }), nylon: S(0x1f221b, 0.95), kit: S(0x1a1b1d, 0.78, 0.1, { roughnessMap: scuff }), helmet: S(0x2a2d24, 0.8, 0, { roughnessMap: scuff }), strap: S(0x25261f, 0.9), glass: S(0x10181c, 0.1, 0.4), flag: S(0x6a1d18, 0.9), unit: S(0xd9641a, 0.6),
    tan: S(0x7a6c4e, 0.92), band: S(0xc81e14, 0.8), hairs: (c) => (C['h' + c] ||= S(c, 0.95)),
    gunP: { metal: S(0x1b1c1f, 0.42, 0.8, { roughnessMap: scuff }), dark: S(0x101113, 0.55, 0.5), furn: S(0x48432f, 0.7, 0.05), mag: S(0x26272a, 0.55, 0.3), lens: S(0x1a0505, 0.1, 0.4, { emissive: 0xff2010, emissiveIntensity: 2.5 }), lamp: S(0x0c0c0c, 0.1, 0.4, { emissive: 0xdfeaff, emissiveIntensity: 2 }), laser: S(0, 0.3, 0, { emissive: 0x30ff60, emissiveIntensity: 3 }) } };
  MAT.gunE = { ...MAT.gunP, furn: S(0x6a4426, 0.55, 0.05), mag: S(0x2a2520, 0.5, 0.5), lens: null, lamp: null, laser: null };
  return MAT;
}

// ---- sculpt the garment, head, boots and gloves in the bind pose (arms out, feet apart) and work out skin weights ----
function bind(ch, on) { const s = ch.parts; s.uarmL.pivot.rotation.set(0, 0, on ? 0.9 : 0); s.uarmR.pivot.rotation.set(0, 0, on ? -0.9 : 0); s.ulegL.pivot.rotation.set(0, 0, on ? 0.16 : 0); s.ulegR.pivot.rotation.set(0, 0, on ? -0.16 : 0); }
function buildBody(ch, K) {
  const t0 = performance.now(); const s = ch.parts; bind(ch, true); ch.root.position.set(0, 0, 0); ch.root.rotation.set(0, 0, 0); ch.root.updateMatrixWorld(true);
  const W = (o, x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld), F = (o) => o.matrixWorld.clone().invert().elements;
  const T = W(s.torso.mesh), Pc = W(s.pelvis.mesh), Hc = W(s.head.mesh);
  const arms = ['L', 'R'].map((d) => ({ s: W(s['uarm' + d].pivot), e: W(s['larm' + d].pivot), w: W(s['larm' + d].pivot, 0, -0.26, 0), f: F(s['larm' + d].mesh), part: s['larm' + d] }));
  const legs = ['L', 'R'].map((d) => ({ h: W(s['uleg' + d].pivot), k: W(s['lleg' + d].pivot), a: W(s['lleg' + d].pivot, 0, -0.34, 0), back: W(s['lleg' + d].pivot, 0, -0.14, -0.024), f: F(s['lleg' + d].mesh), part: s['lleg' + d] }));
  const cloth = (x, y, z) => {
    let d = ell(x, y, z, ID, [0, T.y - 0.14, 0.004], [0.168 * K, 0.17, 0.12 * K]);
    d = smin(d, ell(x, y, z, ID, [0, T.y + 0.04, 0.012], [0.2 * K, 0.165, 0.138 * K]), 0.05); d = smin(d, ell(x, y, z, ID, [0, T.y + 0.17, -0.004], [0.245 * K, 0.078, 0.11]), 0.035);
    d = smin(d, ell(x, y, z, ID, [0, Pc.y - 0.01, 0], [0.176, 0.125, 0.13]), 0.05); d = smin(d, ell(x, y, z, ID, [0, Pc.y - 0.1, 0.004], [0.11, 0.09, 0.105]), 0.04);
    for (const a of arms) { d = smin(d, cap(x, y, z, a.s, a.s, 0.078 * K, 0.078 * K), 0.03); d = smin(d, cap(x, y, z, a.s, a.e, 0.064 * K, 0.051), 0.03); d = smin(d, cap(x, y, z, a.e, a.w, 0.054, 0.038), 0.025); }
    for (const l of legs) { d = smin(d, cap(x, y, z, l.h, l.k, 0.104 * K, 0.075), 0.04); d = smin(d, cap(x, y, z, l.k, l.a, 0.073, 0.055), 0.03); d = smin(d, cap(x, y, z, l.back, l.back, 0.067, 0.067), 0.045); }
    return d + (noise(x * 21, y * 9, z * 21) - 0.5) * 0.014 + (noise(x * 47, y * 31, z * 47) - 0.5) * 0.006;
  };
  const geo = meshSDF(cloth, [-0.75, 0.0, -0.3], [0.75, 1.62, 0.3], 0.019);
  // skin weights: two nearest bones by radius-normalised distance, smooth hand-over across the joint
  const segs = { pelvis: [new THREE.Vector3(0, Pc.y - 0.06, 0), new THREE.Vector3(0, Pc.y + 0.04, 0)], torso: [new THREE.Vector3(0, T.y - 0.18, 0), new THREE.Vector3(0, T.y + 0.2, 0)] };
  ['L', 'R'].forEach((d, i) => { segs['uarm' + d] = [arms[i].s, arms[i].e]; segs['larm' + d] = [arms[i].e, arms[i].w]; segs['uleg' + d] = [legs[i].h, legs[i].k]; segs['lleg' + d] = [legs[i].k, legs[i].a]; });
  const pos = geo.attributes.position, n = pos.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), dom = new Uint8Array(n), p = new THREE.Vector3(), ab = new THREE.Vector3(), ap = new THREE.Vector3();
  for (let v = 0; v < n; v++) { p.fromBufferAttribute(pos, v); let b1 = 0, d1 = 1e9, b2 = 0, d2 = 1e9;
    BONES.forEach((name, b) => { const [A, Bp] = segs[name]; ab.subVectors(Bp, A); ap.subVectors(p, A); const t = THREE.MathUtils.clamp(ap.dot(ab) / ab.lengthSq(), 0, 1), d = ap.addScaledVector(ab, -t).length() / RADIUS[name]; if (d < d1) { d2 = d1; b2 = b1; d1 = d; b1 = b; } else if (d < d2) { d2 = d; b2 = b; } });
    const k = THREE.MathUtils.clamp((d2 - d1) / 0.55, 0, 1), w1 = 0.5 + 0.5 * k * k * (3 - 2 * k); si[v * 4] = b1; si[v * 4 + 1] = b2; sw[v * 4] = w1; sw[v * 4 + 1] = 1 - w1; dom[v] = b1; }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  // two material groups: legs and hips wear the trousers, everything else the top
  const idx = geo.index.array, top = [], bot = [], low = (b) => b === 0 || b >= 6; for (let i = 0; i < idx.length; i += 3) { const c = (low(dom[idx[i]]) ? 1 : 0) + (low(dom[idx[i + 1]]) ? 1 : 0) + (low(dom[idx[i + 2]]) ? 1 : 0); (c >= 2 ? bot : top).push(idx[i], idx[i + 1], idx[i + 2]); }
  geo.setIndex([...top, ...bot]); geo.addGroup(0, top.length, 0); geo.addGroup(top.length, bot.length, 1);
  const local = (g, part) => g.applyMatrix4(part.mesh.matrixWorld.clone().invert());
  const headF = (x, y, z) => { let d = ell(x, y, z, ID, [0, Hc.y + 0.006, 0], [0.083, 0.108, 0.098]); d = smin(d, ell(x, y, z, ID, [0, Hc.y - 0.07, 0.022], [0.062, 0.054, 0.07]), 0.03); d = smin(d, ell(x, y, z, ID, [0, Hc.y - 0.02, 0.094], [0.016, 0.026, 0.02]), 0.012); d = smin(d, ell(x, y, z, ID, [0, Hc.y + 0.03, 0.078], [0.062, 0.012, 0.02]), 0.012); return smin(d, cap(x, y, z, new THREE.Vector3(0, Hc.y - 0.2, 0), new THREE.Vector3(0, Hc.y - 0.07, -0.004), 0.058, 0.052), 0.022); };
  const head = local(meshSDF(headF, [-0.13, Hc.y - 0.24, -0.14], [0.13, Hc.y + 0.15, 0.15], 0.0085, 6), s.head);
  const boots = legs.map((l) => local(meshSDF((x, y, z) => smin(rbox(x, y, z, l.f, [0, -0.162, 0.058], [0.052, 0.044, 0.136], 0.03), rbox(x, y, z, l.f, [0, -0.06, 0], [0.05, 0.09, 0.056], 0.04), 0.02), [l.a.x - 0.24, -0.08, -0.16], [l.a.x + 0.24, 0.3, 0.26], 0.011, 5), l.part));
  const gloves = arms.map((a, i) => { const sg = i ? 1 : -1; return local(meshSDF((x, y, z) => { let g = rbox(x, y, z, a.f, [0, -0.2, 0.004], [0.041, 0.055, 0.025], 0.02); g = smin(g, rbox(x, y, z, a.f, [sg * 0.036, -0.185, 0.02], [0.012, 0.03, 0.012], 0.011), 0.012); return smin(g, rbox(x, y, z, a.f, [0, -0.135, 0], [0.04, 0.02, 0.038], 0.016), 0.01); }, [a.w.x - 0.17, a.w.y - 0.17, -0.14], [a.w.x + 0.17, a.w.y + 0.13, 0.14], 0.0085, 8), a.part); });
  const inverses = BONES.map((b) => s[b].mesh.matrixWorld.clone().invert());
  bind(ch, false); ch.root.updateMatrixWorld(true); (window.__perf ||= []).push('body ' + K + ': ' + Math.round(performance.now() - t0) + ' ms, ' + (geo.index.count / 3 | 0) + ' tris');
  return { geo, head, boots, gloves, inverses };
}

const SKIN = [0xc9966e, 0xb98a66, 0x9c6a42, 0x7a5236, 0x5a3c28], HAIR = [0x1a1512, 0x2e2118, 0x4a3320, 0x111111], TOPS = [0x23252a, 0x2c3138, 0x3a2a24, 0x2f3528, 0x3d3a34, 0x1b1c1f, 0x42312a], LEGS = [0x23262c, 0x34352f, 0x2a2420];
function randomOutfit() { return { skin: pick(SKIN), hair: pick(HAIR), top: pick(TOPS), denim: Math.random() < 0.5, pants: pick(LEGS), head: pick(['beanie', 'beanie', 'cap', 'balaclava', 'bandana', 'hair', 'hood']), rig: Math.random() < 0.6, bulk: Math.random() < 0.3 ? 1.12 : 1.05 }; }

// Pixel mode: angular bodies in pixel-art textures, rigid on the same ten-part rig (so animation, hit boxes and ragdolls are unchanged).
const PMAT = {}; const pm = (slot) => PMAT[slot] ||= slot === 'f_accent' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc23a).multiplyScalar(1.6) }) : slot === 'h_accent' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b30).multiplyScalar(2.2) })
  : new THREE.MeshStandardMaterial({ map: ptex({ f_cloth: 'navy', f_armor: 'olive', h_cloth: 'coal', h_armor: 'steel', skin: 'skin' }[slot] || 'dark'), roughness: 0.9, flatShading: true });
const ctb = (w1, d1, w2, d2, h) => tbox(w1, d1, w2, d2, h).translate(0, -h / 2, 0);
function dressPix(ch) {
  const s = ch.parts, t = ch.team === 'player' ? 'f' : 'h', b = t === 'f' ? 1.08 : 1.12; ch.outfit = { bulk: 1.05 }; ch.skin = { mesh: new THREE.Object3D(), bones: [], names: [] };
  const add = (parent, geo, slot, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, pm(slot)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const C = t + '_cloth', A = t + '_armor', K = t + '_gear', X = t + '_accent';
  add(s.pelvis.mesh, ctb(0.30 * b, 0.20 * b, 0.34 * b, 0.22 * b, 0.22), C); add(s.pelvis.mesh, ctb(0.36 * b, 0.25 * b, 0.36 * b, 0.25 * b, 0.07), K, 0, 0.07, 0);
  const tm = s.torso.mesh; add(tm, ctb(0.32 * b, 0.21 * b, 0.56 * b, 0.26 * b, 0.5), C); add(tm, ctb(0.37 * b, 0.28 * b, 0.5 * b, 0.31 * b, 0.33), A, 0, 0.03, 0.01); add(tm, ctb(0.2, 0.07, 0.22, 0.06, 0.13), K, 0, -0.13, 0.16 * b);
  if (t === 'f') { add(tm, ctb(0.28, 0.14, 0.24, 0.11, 0.36), K, 0, 0.04, -0.2 * b); add(tm, ctb(0.03, 0.03, 0.03, 0.03, 0.34), K, 0.1, 0.36, -0.2 * b); add(tm, ctb(0.14, 0.02, 0.14, 0.02, 0.07), X, 0, 0.13, 0.17 * b); }
  else add(tm, ctb(0.24, 0.08, 0.2, 0.06, 0.22), K, 0, 0.06, -0.17 * b);
  const hd = s.head.mesh; add(hd, ctb(0.1, 0.1, 0.11, 0.11, 0.08), t === 'f' ? 'skin' : K, 0, -0.11, 0);
  if (t === 'f') { add(hd, ctb(0.15, 0.17, 0.17, 0.2, 0.13), 'skin', 0, -0.02, 0.005); add(hd, ctb(0.21, 0.25, 0.16, 0.18, 0.12), A, 0, 0.1, -0.01); add(hd, ctb(0.22, 0.06, 0.22, 0.06, 0.05), K, 0, 0.045, 0.09); add(hd, ctb(0.16, 0.03, 0.16, 0.03, 0.045), X, 0, 0.03, 0.112);
    for (const sg of [-1, 1]) add(hd, ctb(0.05, 0.09, 0.05, 0.09, 0.1), K, sg * 0.105, 0.0, 0); }
  else { add(hd, ctb(0.17, 0.19, 0.2, 0.23, 0.16), A, 0, -0.01, 0); add(hd, ctb(0.2, 0.23, 0.13, 0.15, 0.1), A, 0, 0.12, 0); add(hd, ctb(0.15, 0.02, 0.15, 0.02, 0.028), X, 0, 0.02, 0.108); add(hd, ctb(0.09, 0.07, 0.07, 0.05, 0.07), K, 0, -0.06, 0.09); }
  for (const n of ['L', 'R']) { const sg = n === 'L' ? 1 : -1;
    add(s['uarm' + n].mesh, ctb(0.095 * b, 0.095 * b, 0.118 * b, 0.118 * b, 0.3), C); add(s['uarm' + n].mesh, ctb(0.15 * b, 0.17 * b, 0.11 * b, 0.13 * b, 0.09), A, sg * 0.02, 0.13, 0);
    add(s['larm' + n].mesh, ctb(0.075 * b, 0.075 * b, 0.095 * b, 0.095 * b, 0.3), C); add(s['larm' + n].mesh, ctb(0.07, 0.09, 0.085, 0.1, 0.1), K, 0, -0.19, 0);
    add(s['uleg' + n].mesh, ctb(0.125 * b, 0.13 * b, 0.165 * b, 0.18 * b, 0.46), C); add(s['uleg' + n].mesh, ctb(0.09, 0.14, 0.09, 0.14, 0.17), K, sg * 0.085 * b, -0.04, 0);
    add(s['lleg' + n].mesh, ctb(0.1 * b, 0.1 * b, 0.125 * b, 0.125 * b, 0.46), C); add(s['lleg' + n].mesh, ctb(0.12, 0.05, 0.1, 0.04, 0.11), A, 0, 0.16, 0.06 * b); add(s['lleg' + n].mesh, ctb(0.12, 0.27, 0.11, 0.17, 0.12), K, 0, -0.2, 0.05); }
  const gp = new THREE.Group(); gp.rotation.x = Math.PI / 2; gp.position.set(0.02, 0.07, 0.125); s.larmR.mesh.add(gp);
  for (const [w, h, d, y, z] of [[0.05, 0.075, 0.42, -0.04, 0.22], [0.03, 0.03, 0.32, 0, 0.7], [0.045, 0.06, 0.22, -0.045, -0.1], [0.035, 0.17, 0.06, -0.14, 0.28], [0.04, 0.045, 0.12, 0.035, 0.25]]) add(gp, new THREE.BoxGeometry(w, h, d), 'gun', 0, y, z);
  ch.muzzle = new THREE.Object3D(); ch.muzzle.position.set(0, 0, 0.88); gp.add(ch.muzzle); ch.lamp = new THREE.Object3D(); ch.lamp.position.set(0, -0.03, 0.6); gp.add(ch.lamp);
}

export function dressSoldier(ch) {
  if (PIX) return dressPix(ch);
  const M = assets(), s = ch.parts, T = ch.team === 'player', o = ch.outfit = T ? { trooper: true, bulk: 1.05 } : randomOutfit(), key = o.bulk.toFixed(2), B = (BODY[key] ||= buildBody(ch, o.bulk));
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
  const band = (parent, y0, y1, rx, rz, mat, oz = 0) => add(parent, loft([[y0, rx, rz, 0, oz], [(y0 + y1) / 2, rx * 1.01, rz * 1.01, 0, oz], [y1, rx, rz, 0, oz]], 18), mat);
  const skin = M.skin(o.skin || 0xb98a66), topM = T ? M.camo : M.cloth(o.top), legM = T ? M.camo : (o.denim ? M.denim : M.cloth(o.pants));
  // skinned garment
  const bones = BONES.map(() => new THREE.Bone()), mesh = new THREE.SkinnedMesh(B.geo, [topM, legM]); mesh.bind(new THREE.Skeleton(bones, B.inverses.map((m) => m.clone())), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; G.scene.add(mesh);
  ch.skin = { mesh, bones, names: BONES };
  const masked = T || o.head === 'balaclava', hd = s.head.mesh;
  add(hd, B.head, masked ? M.balaclava : skin); add(s.llegL.mesh, B.boots[0], T ? M.boot : M.boot2); add(s.llegR.mesh, B.boots[1], T ? M.boot : M.boot2); add(s.larmL.mesh, B.gloves[0], T ? M.glove : skin); add(s.larmR.mesh, B.gloves[1], T ? M.glove : skin);
  for (const l of [s.llegL, s.llegR]) add(l.mesh, rb(0.108, 0.024, 0.29, 0.01), M.sole, 0, -0.213, 0.058);
  if (masked) add(hd, rb(0.118, 0.03, 0.02, 0.008), skin, 0, 0.008, 0.083); for (const sg of [-1, 1]) add(hd, sph(0.009, 8, 6), M.eye, sg * 0.03, 0.008, 0.092);
  if (T) {
    add(hd, loft([[-0.004, 0.091, 0.108, 0, -0.01], [0.04, 0.094, 0.112, 0, -0.01], [0.09, 0.085, 0.102, 0, -0.01], [0.126, 0.06, 0.074, 0, -0.01], [0.148, 0.018, 0.026, 0, -0.01]], 20), M.helmet); add(hd, rb(0.15, 0.05, 0.03, 0.012), M.helmet, 0, -0.022, -0.105);
    for (const sg of [-1, 1]) { add(hd, rb(0.012, 0.024, 0.12, 0.004), M.kit, sg * 0.094, 0.014, -0.008); add(hd, rb(0.03, 0.068, 0.054, 0.014), M.kit, sg * 0.09, -0.02, 0); const t = add(hd, cyl(0.019, 0.017, 0.09, 10), M.kit, sg * 0.026, 0.156, 0.096); t.rotation.x = 0.35; }
    add(hd, rb(0.044, 0.04, 0.016, 0.005), M.kit, 0, 0.078, 0.1); add(hd, rb(0.14, 0.036, 0.012, 0.005), M.glass, 0, 0.01, 0.094); add(hd, rb(0.09, 0.05, 0.03, 0.01), M.nylon, 0, 0.03, -0.122); add(hd, rb(0.03, 0.022, 0.24, 0.006), M.unit, 0, 0.15, -0.015);
    const tm = s.torso.mesh; add(tm, rb(0.31, 0.32, 0.06, 0.028), M.carrier, 0, 0.02, 0.138).rotation.x = -0.05; add(tm, rb(0.31, 0.35, 0.06, 0.028), M.carrier, 0, 0.02, -0.135); band(tm, -0.13, 0.02, 0.208, 0.146, M.carrier, 0.006);
    for (const px of [-0.095, 0, 0.095]) { add(tm, rb(0.078, 0.14, 0.05, 0.012), M.nylon, px, -0.03, 0.19); add(tm, rb(0.06, 0.06, 0.03, 0.006), M.gunP.mag, px, 0.06, 0.188); }
    add(tm, rb(0.17, 0.075, 0.03, 0.01), M.nylon, 0, 0.14, 0.172); add(tm, rb(0.07, 0.04, 0.004, 0.001), M.flag, 0.04, 0.145, 0.189); for (const sg of [-1, 1]) add(tm, rb(0.062, 0.028, 0.27, 0.01), M.nylon, sg * 0.11, 0.222, 0);
    add(tm, rb(0.07, 0.16, 0.05, 0.012), M.kit, 0.215, -0.01, -0.02); add(tm, cyl(0.0045, 0.003, 0.34, 5), M.kit, 0.225, 0.24, -0.03); add(tm, rb(0.22, 0.3, 0.07, 0.03), M.nylon, 0, 0.02, -0.2); add(tm, rb(0.05, 0.05, 0.02, 0.006), M.unit, -0.11, 0.15, 0.172);
    const pm = s.pelvis.mesh; band(pm, 0.02, 0.085, 0.184, 0.136, M.kit, 0.002); for (const px of [0.13, 0.17]) add(pm, rb(0.038, 0.095, 0.03, 0.008), M.nylon, px, 0.03, 0.09 - (px - 0.13)); add(pm, rb(0.12, 0.13, 0.06, 0.03), M.nylon, 0.12, -0.02, -0.115);
    add(s.ulegR.mesh, rb(0.05, 0.19, 0.11, 0.015), M.kit, -0.108, 0.02, 0.01); add(s.ulegR.mesh, rb(0.03, 0.09, 0.035, 0.006), M.gunP.metal, -0.122, 0.125, 0.03);
    for (const l of [s.llegL, s.llegR]) add(l.mesh, loft([[0.29, 0.05, 0.03, 0, 0.05], [0.23, 0.068, 0.04, 0, 0.054], [0.16, 0.056, 0.03, 0, 0.046]], 12), M.kit);
    add(s.uarmL.mesh, rb(0.004, 0.05, 0.075, 0.001), M.unit, 0.068, 0.05, 0);
  } else {
    const hair = M.hairs(o.hair), cl = M.cloth(pick([0x1c1c1e, 0x2f3338, 0x3a2a24, 0x2f3a2c]));
    if (o.head === 'beanie') { add(hd, loft([[0.02, 0.084, 0.099, 0, -0.004], [0.07, 0.082, 0.096, 0, -0.006], [0.115, 0.058, 0.07, 0, -0.008], [0.135, 0.02, 0.03, 0, -0.008]], 16), cl); band(hd, 0.012, 0.045, 0.087, 0.102, cl, -0.004); }
    else if (o.head === 'cap') { add(hd, loft([[0.04, 0.086, 0.1, 0, -0.006], [0.09, 0.08, 0.094, 0, -0.006], [0.122, 0.05, 0.062, 0, -0.006]], 16), cl); add(hd, rb(0.14, 0.012, 0.1, 0.005), cl, 0, 0.05, 0.13); }
    else if (o.head === 'bandana') { add(hd, loft([[0.04, 0.084, 0.098, 0, -0.008], [0.1, 0.07, 0.086, 0, -0.01], [0.125, 0.03, 0.04, 0, -0.01]], 16), hair); add(hd, loft([[-0.1, 0.05, 0.05, 0, 0.03], [-0.06, 0.072, 0.07, 0, 0.022], [-0.02, 0.082, 0.078, 0, 0.02]], 14), M.band); }
    else if (o.head === 'hood') { add(hd, loft([[-0.09, 0.1, 0.1, 0, -0.04], [0.0, 0.106, 0.118, 0, -0.03], [0.09, 0.094, 0.11, 0, -0.03], [0.14, 0.04, 0.06, 0, -0.03]], 16), topM); }
    else if (o.head === 'hair') add(hd, loft([[0.03, 0.085, 0.1, 0, -0.01], [0.09, 0.076, 0.092, 0, -0.012], [0.122, 0.04, 0.05, 0, -0.012]], 16), hair);
    if (o.rig) { const tm = s.torso.mesh; add(tm, rb(0.3, 0.16, 0.045, 0.02), M.tan, 0, -0.03, 0.14); for (const px of [-0.1, 0, 0.1]) { add(tm, rb(0.066, 0.17, 0.04, 0.012), M.tan, px, -0.025, 0.178).rotation.z = 0.06; add(tm, rb(0.05, 0.05, 0.03, 0.006), M.gunE.mag, px, 0.075, 0.178); } for (const sg of [-1, 1]) add(tm, rb(0.035, 0.02, 0.28, 0.006), M.tan, sg * 0.1, 0.215, 0); }
    band(s.uarmL.mesh, -0.03, 0.03, 0.072, 0.072, M.band); band(s.pelvis.mesh, 0.03, 0.075, 0.18, 0.134, M.strap, 0.002);
  }
  // weapon rides the right forearm, barrel along the arm
  const g = carbine(add, T ? M.gunP : M.gunE, T ? {} : { suppressor: false, optic: false, light: false }), gp = new THREE.Group(); gp.rotation.x = Math.PI / 2; gp.position.set(0.02, 0.07, 0.125); s.larmR.mesh.add(gp); gp.add(g.group); ch.muzzle = g.muzzle; ch.lamp = g.lamp;
}
// keep the garment's bones on the rig (alive: animated groups; dead: ragdoll bodies)
export function syncSkin(ch) { const k = ch.skin; if (!k) return; for (let i = 0; i < k.bones.length; i++) k.bones[i].matrixWorld.copy(ch.parts[k.names[i]].mesh.matrixWorld); }
