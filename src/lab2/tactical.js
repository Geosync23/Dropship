// Look 1 — "Tactical realism": a close-quarters breach in a cut-away room. Physically based materials, light through blinds,
// weapon-light beams in haze, contact occlusion, depth of field, a cold grade.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeCtx, human, rifle, beam, rb, lathe, cyl, sph, canvasTex, speck, blotch, rnd } from './kit.js';
import { finishPass } from './post.js';

export const info = { id: 'tactical', name: 'Tactical realism', desc: 'A close-quarters breach in a cut-away room. Proper operator kit and two-handed weapon holds, light through blinds, weapon-light beams in haze, contact shadows, depth of field and a cold grade. The serious, grounded end of the range.', cost: 'Heaviest of the three · wants a computer or a strong phone' };

export function build(renderer, env) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07080a); scene.fog = new THREE.FogExp2(0x0b0e12, 0.022); scene.environment = env;
  const C = makeCtx(scene, null), { add } = C;
  const S = (color, rough = 0.85, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.14, ...o });
  // --- textures
  const weave = canvasTex(128, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 4) { x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(i, 0, 1.5, s); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, i, s, 1.5); } speck(x, s, 2500, 60, 200, 0.25, 1); }, 6, false);
  const camo = canvasTex(256, (x, s) => { x.fillStyle = '#6a6950'; x.fillRect(0, 0, s, s); for (const [col, n] of [['#4b4d38', 26], ['#8b8464', 22], ['#3a382b', 14], ['#a09a7c', 9]]) for (let i = 0; i < n; i++) { x.fillStyle = col; x.beginPath(); x.ellipse(Math.random() * s, Math.random() * s, rnd(8, 34), rnd(5, 16), Math.random() * 3, 0, 6.3); x.fill(); } speck(x, s, 3000, 0, 60, 0.12, 1); }, 2);
  const denim = canvasTex(128, (x, s) => { x.fillStyle = '#2c3646'; x.fillRect(0, 0, s, s); for (let i = -s; i < s; i += 3) { x.strokeStyle = 'rgba(160,180,210,0.16)'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke(); } blotch(x, s, 8, 'rgba(140,160,190,0.25)', 10, 40); }, 3);
  const tile = canvasTex(1024, (x, s) => { x.fillStyle = '#7d7f7c'; x.fillRect(0, 0, s, s); const n = 6, t = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 118 + rnd(-10, 10) | 0; x.fillStyle = `rgb(${v},${v + 2},${v})`; x.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); } speck(x, s, 40000, 70, 170, 0.22); blotch(x, s, 34, 'rgba(30,26,20,0.33)'); for (let i = 0; i < 80; i++) { x.strokeStyle = 'rgba(20,20,20,0.25)'; x.beginPath(); const a = Math.random() * s, b = Math.random() * s; x.moveTo(a, b); x.lineTo(a + rnd(-90, 90), b + rnd(-90, 90)); x.stroke(); } }, 1);
  const tileR = canvasTex(512, (x, s) => { x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, s, s); blotch(x, s, 40, 'rgba(255,255,255,0.45)', 20, 110); blotch(x, s, 26, 'rgba(0,0,0,0.4)', 20, 90); const n = 6, t = s / n; x.strokeStyle = '#e0e0e0'; x.lineWidth = 3; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * t, 0); x.lineTo(i * t, s); x.stroke(); x.beginPath(); x.moveTo(0, i * t); x.lineTo(s, i * t); x.stroke(); } }, 1, false);
  const plaster = canvasTex(1024, (x, s) => { x.fillStyle = '#a9a79c'; x.fillRect(0, 0, s, s); x.fillStyle = '#5e6a62'; x.fillRect(0, s * 0.62, s, s * 0.38); x.fillStyle = '#3c423d'; x.fillRect(0, s * 0.61, s, 8); speck(x, s, 50000, 80, 200, 0.16); blotch(x, s, 26, 'rgba(60,50,35,0.28)'); for (let i = 0; i < 26; i++) { const g = x.createLinearGradient(0, 0, 0, s); const px = Math.random() * s; g.addColorStop(0, 'rgba(40,34,26,0.3)'); g.addColorStop(1, 'rgba(40,34,26,0)'); x.fillStyle = g; x.fillRect(px, rnd(0, s * 0.5), rnd(4, 16), s); }
    x.strokeStyle = 'rgba(30,30,30,0.5)'; x.lineWidth = 1.5; for (let i = 0; i < 9; i++) { let cx = Math.random() * s, cy = Math.random() * s; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 8; k++) { cx += rnd(-50, 50); cy += rnd(-10, 60); x.lineTo(cx, cy); } x.stroke(); } }, 1);
  const plasterB = canvasTex(512, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); speck(x, s, 30000, 40, 220, 0.4); blotch(x, s, 20, 'rgba(0,0,0,0.3)'); }, 2, false);
  const scuff = canvasTex(256, (x, s) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, s, s); speck(x, s, 6000, 50, 230, 0.4); }, 1, false);
  // --- materials
  const M = { skin: S(0xb98a66, 0.6), mask: S(0x15161a, 0.95, 0, { bumpMap: weave, bumpScale: 0.4 }), top: S(0xffffff, 0.95, 0, { map: camo, bumpMap: weave, bumpScale: 0.5 }), pants: S(0xffffff, 0.95, 0, { map: camo, bumpMap: weave, bumpScale: 0.5 }),
    boot: S(0x2b241d, 0.75), sole: S(0x111111, 0.9), glove: S(0x2c2f27, 0.85), carrier: S(0x4b4e3b, 0.95, 0, { bumpMap: weave, bumpScale: 0.7 }), kit: S(0x1a1b1d, 0.8, 0.1), helmet: S(0x40432f, 0.72, 0, { roughnessMap: scuff }),
    gun: S(0x17181b, 0.42, 0.75, { roughnessMap: scuff }), gun2: S(0x3d3a2c, 0.6, 0.2), mag: S(0x25262a, 0.5, 0.5), lens: S(0x200404, 0.1, 0.5, { emissive: 0xff2010, emissiveIntensity: 3 }), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfeaff).multiplyScalar(2.5) }), glass: S(0x0c1418, 0.08, 0.6) };
  const H = { skin: M.mask, top: S(0x1d1e21, 0.95, 0, { bumpMap: weave, bumpScale: 0.6 }), pants: S(0xffffff, 0.9, 0, { map: denim, bumpMap: weave, bumpScale: 0.4 }), boot: S(0x3a2f24, 0.8), sole: M.sole, glove: S(0x8a6a4c, 0.6) };
  const H2 = { ...H, top: S(0x4a4034, 0.95, 0, { bumpMap: weave, bumpScale: 0.6 }), pants: S(0x2a2b2e, 0.9, 0, { bumpMap: weave, bumpScale: 0.4 }) };

  // --- room shell (cut away toward the camera)
  const W = 9, D = 7, Hh = 2.8, wallM = S(0xffffff, 0.9, 0, { map: plaster, bumpMap: plasterB, bumpScale: 0.8 }), capM = S(0xc9c6ba, 0.9), trim = S(0x2a2d2e, 0.6, 0.2);
  add(scene, rb(W + 0.6, 0.4, D + 0.6, 0.03), S(0x2a2b2c, 0.9), 0, -0.21, 0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), S(0x9c9c9a, 0.62, 0, { map: tile, roughnessMap: tileR, bumpMap: tileR, bumpScale: 0.25, envMapIntensity: 0.3 })); fl.receiveShadow = true; scene.add(fl);
  const wseg = (w, h, x, y, z, ry, mat = wallM) => { const m = mat.clone(); if (m.map) { m.map = m.map.clone(); m.map.repeat.set(w / 3.2, h / Hh); m.map.offset.y = 1 - (y + h / 2) / Hh; m.map.needsUpdate = true; } const me = add(scene, rb(w, h, 0.18, 0.006), m, x, y, z); me.rotation.y = ry; return me; };
  // back wall with a doorway (x -3.5..-2.4) and a window (x 1.1..3.1, y 1.0..2.1)
  wseg(1.0, Hh, -4.0, Hh / 2, -D / 2, 0); wseg(3.5, Hh, -0.65, Hh / 2, -D / 2, 0); wseg(1.1, 0.7, -2.95, 2.45, -D / 2, 0); wseg(2.0, 1.0, 2.1, 0.5, -D / 2, 0); wseg(2.0, 0.7, 2.1, 2.45, -D / 2, 0); wseg(1.4, Hh, 3.8, Hh / 2, -D / 2, 0);
  wseg(D, Hh, -W / 2, Hh / 2, 0, Math.PI / 2);
  for (const [w, x, z, ry] of [[W, 0, D / 2, 0], [D, W / 2, 0, Math.PI / 2]]) { const c = add(scene, rb(w, 0.22, 0.18, 0.006), capM, x, 0.11, z); c.rotation.y = ry; }
  // invisible shadow casters: ceiling and the cut walls, so the only daylight is what comes through the blinds
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); for (const [w, h, d, x, y, z] of [[W + 2, 0.1, D + 2, 0, Hh + 0.05, 0], [0.1, Hh, D, W / 2 + 0.1, Hh / 2, 0], [W, Hh, 0.1, 0, Hh / 2, D / 2 + 0.1]]) { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghost); g.position.set(x, y, z); g.castShadow = true; scene.add(g); }
  for (let i = 0; i < 13; i++) { const s = add(scene, rb(2.0, 0.012, 0.07, 0.003), S(0xb9b4a6, 0.6, 0.1), 2.1, 1.05 + i * 0.085, -D / 2 + 0.02); s.rotation.x = 0.75 + (i === 5 ? 0.5 : 0) + (i === 9 ? -0.35 : 0); if (i === 5) s.rotation.z = 0.12; }
  add(scene, rb(2.14, 0.06, 0.24, 0.01), trim, 2.1, 0.98, -D / 2); add(scene, rb(2.14, 0.06, 0.24, 0.01), trim, 2.1, 2.13, -D / 2);
  for (const dx of [-3.52, -2.38]) add(scene, rb(0.07, 2.12, 0.24, 0.01), trim, dx, 1.06, -D / 2); add(scene, rb(1.2, 0.07, 0.24, 0.01), trim, -2.95, 2.13, -D / 2);
  const door = new THREE.Group(); door.position.set(-2.4, 0, -D / 2 + 0.05); door.rotation.y = -1.9; scene.add(door); add(door, rb(1.05, 2.05, 0.045, 0.006), S(0x5a4632, 0.6), -0.52, 1.03, 0); add(door, cyl(0.02, 0.02, 0.12, 8), S(0x9a9a9a, 0.3, 0.9), -0.95, 1.0, 0.05).rotation.x = Math.PI / 2;
  // --- furniture and clutter
  const desk = new THREE.Group(); desk.position.set(-0.35, 0, 0.75); desk.rotation.set(0, 0.35, 0); scene.add(desk); add(desk, rb(1.7, 0.05, 0.85, 0.01), S(0x6b5238, 0.5), 0, 0.43, 0.2).rotation.x = Math.PI / 2 - 0.08; for (const lx of [-0.75, 0.75]) add(desk, rb(0.05, 0.05, 0.72, 0.008), S(0x2a2c2e, 0.4, 0.8), lx, 0.78, -0.12); add(desk, rb(1.5, 0.3, 0.02, 0.006), S(0x2a2c2e, 0.4, 0.8), 0, 0.5, -0.46);
  const counter = add(scene, rb(0.7, 1.05, 2.4, 0.02), S(0x3b4042, 0.55, 0.3, { roughnessMap: scuff }), 2.55, 0.525, -0.7); add(scene, rb(0.78, 0.05, 2.5, 0.01), S(0x9a958a, 0.35), 2.55, 1.07, -0.7);
  for (let i = 0; i < 3; i++) { const cab = add(scene, rb(0.5, 1.35, 0.62, 0.012), S(0x7a7f80, 0.45, 0.6, { roughnessMap: scuff }), 4.12, 0.675, 1.2 + i * 0.66); for (let d = 0; d < 3; d++) { add(cab, rb(0.012, 0.36, 0.52, 0.004), S(0x666b6c, 0.4, 0.7), -0.25, -0.44 + d * 0.43, 0); add(cab, rb(0.02, 0.025, 0.14, 0.004), M.kit, -0.265, -0.36 + d * 0.43, 0); } }
  const rack = add(scene, rb(0.7, 2.0, 0.9, 0.012), S(0x16181b, 0.5, 0.6), -4.0, 1.0, 1.9); for (let i = 0; i < 26; i++) add(rack, rb(0.01, 0.018, 0.03, 0.002), new THREE.MeshBasicMaterial({ color: new THREE.Color(Math.random() < 0.7 ? 0x30ff70 : 0xffa020).multiplyScalar(3) }), 0.352, -0.8 + ((i / 2) | 0) * 0.13, -0.3 + (i % 2) * 0.12 + rnd(0, 0.3));
  for (let s = 0; s < 3; s++) { add(scene, rb(1.9, 0.035, 0.36, 0.006), S(0x4a4d50, 0.5, 0.6), 0.3, 0.6 + s * 0.6, -D / 2 + 0.3); for (let i = 0; i < 6; i++) if (Math.random() < 0.8) add(scene, rb(rnd(0.06, 0.16), rnd(0.24, 0.36), 0.26, 0.006), S([0x8a7a5a, 0x4a5a6a, 0x6a3a30, 0x9a958a, 0x2f3a33][(Math.random() * 5) | 0], 0.8), -0.45 + i * 0.3 + rnd(-0.03, 0.03), 0.79 + s * 0.6, -D / 2 + 0.3); }
  for (const sx of [-0.62, 1.22]) add(scene, rb(0.04, 1.9, 0.36, 0.006), S(0x4a4d50, 0.5, 0.6), sx, 0.95, -D / 2 + 0.3);
  const chair = new THREE.Group(); chair.position.set(1.0, 0.28, 2.1); chair.rotation.set(1.45, 0.4, 0.3); scene.add(chair); add(chair, rb(0.48, 0.07, 0.46, 0.03), S(0x25272b, 0.9), 0, 0.45, 0); add(chair, rb(0.46, 0.55, 0.06, 0.03), S(0x25272b, 0.9), 0, 0.78, -0.22); add(chair, cyl(0.025, 0.025, 0.42, 8), S(0x8a8a8a, 0.3, 0.9), 0, 0.22, 0); for (let i = 0; i < 5; i++) { const l = add(chair, rb(0.3, 0.03, 0.04, 0.01), M.kit, 0, 0.02, 0); l.rotation.y = i * 1.256; l.translateX(0.15); }
  const mon = add(scene, rb(0.56, 0.34, 0.035, 0.01), M.kit, 0.75, 0.19, 1.25); mon.rotation.set(-1.25, 0.5, 0.1); add(mon, rb(0.52, 0.3, 0.004, 0.002), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3fa7ff).multiplyScalar(1.6) }), 0, 0, 0.02);
  for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.3), S(0x9a978c, 0.9, 0, { side: THREE.DoubleSide })); p.rotation.set(-Math.PI / 2 + rnd(-0.05, 0.05), 0, rnd(0, 6)); p.position.set(rnd(-2.2, 2.2), 0.004 + i * 0.0006, rnd(-1.5, 2.8)); p.receiveShadow = true; scene.add(p); }
  for (let i = 0; i < 40; i++) { const c = add(scene, cyl(0.006, 0.006, 0.028, 6), S(0xc9a13b, 0.3, 1), rnd(-3.2, -1.2), 0.008, rnd(-2.8, -1.2)); c.rotation.set(Math.PI / 2, 0, rnd(0, 6)); }
  for (let i = 0; i < 12; i++) { const hx = rnd(-3.9, -1.2), hy = rnd(0.8, 2.2); const h = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.02, 0.045), 10), new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); h.position.set(-W / 2 + 0.095, hy, rnd(-3, 2)); h.rotation.y = Math.PI / 2; scene.add(h); const ch = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.06, 0.11), 9), S(0x8f8c80, 1)); ch.position.copy(h.position); ch.position.x -= 0.001; ch.rotation.y = Math.PI / 2; scene.add(ch); }
  const fix = new THREE.Group(); fix.position.set(-0.4, 2.55, 0.2); scene.add(fix); add(fix, rb(1.3, 0.06, 0.2, 0.01), S(0xc9c9c4, 0.5, 0.3)); add(fix, rb(1.22, 0.02, 0.12, 0.006), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfe8ff).multiplyScalar(1.4) }), 0, -0.04, 0); for (const cx of [-0.5, 0.5]) add(fix, cyl(0.004, 0.004, 0.5, 4), M.kit, cx, 0.28, 0);

  // --- operators
  const dressOp = (h, o = {}) => {
    const { head, spine, hips, B } = h, c = B.chest;
    add(head, rb(0.15, 0.04, 0.03, 0.012), M.skin, 0, 0.022, 0.082); add(head, rb(0.17, 0.05, 0.035, 0.012), M.glass, 0, 0.024, 0.09);
    add(head, lathe([[0.002, 0.13], [0.06, 0.122], [0.1, 0.095], [0.119, 0.045], [0.124, -0.005], [0.12, -0.03]]), M.helmet, 0, 0.012, -0.008).scale.z = 1.13;
    for (const sx of [-1, 1]) { add(head, rb(0.014, 0.03, 0.12, 0.004), M.kit, sx * 0.123, 0.03, -0.01); add(head, cyl(0.042, 0.042, 0.035, 14), M.kit, sx * 0.118, -0.03, -0.012).rotation.z = Math.PI / 2; }
    add(head, rb(0.05, 0.04, 0.03, 0.008), M.kit, 0, 0.11, 0.118); add(head, rb(0.07, 0.035, 0.002, 0.001), S(0x6a6d52, 0.9), 0, 0.105, -0.132); add(head, cyl(0.004, 0.004, 0.11, 5), M.kit, -0.09, -0.06, 0.06).rotation.z = 1.1;
    add(spine, rb(0.34, 0.31, 0.075, 0.03), M.carrier, 0, 0.33, 0.118); add(spine, rb(0.33, 0.33, 0.07, 0.03), M.carrier, 0, 0.33, -0.118); add(spine, lathe([[c + 0.012, 0.19], [c + 0.016, 0.26], [c + 0.012, 0.33]], 20), M.carrier).scale.z = B.depth + 0.04;
    for (const px of [-0.095, 0, 0.095]) { add(spine, rb(0.08, 0.14, 0.05, 0.012), M.carrier, px, 0.27, 0.175); add(spine, rb(0.06, 0.05, 0.03, 0.006), M.mag, px, 0.345, 0.172); }
    add(spine, rb(0.17, 0.07, 0.03, 0.01), M.carrier, 0, 0.44, 0.16); for (const sx of [-1, 1]) add(spine, rb(0.06, 0.03, 0.26, 0.012), M.carrier, sx * 0.105, 0.552, 0).rotation.x = 0.06;
    add(spine, rb(0.065, 0.15, 0.045, 0.01), M.kit, 0.11, 0.4, -0.175); add(spine, cyl(0.004, 0.004, 0.3, 5), M.kit, 0.13, 0.62, -0.18); add(spine, rb(0.2, 0.2, 0.08, 0.03), M.carrier, -0.03, 0.26, -0.19);
    add(hips, lathe([[B.hip + 0.012, 0.03], [B.hip + 0.014, 0.075]], 20), M.kit).scale.z = B.depth + 0.07; for (const px of [-0.17, 0.17]) add(hips, rb(0.07, 0.1, 0.06, 0.012), M.carrier, px, 0.02, 0.05);
    add(h.legR.th, rb(0.06, 0.17, 0.1, 0.015), M.kit, -0.085, -0.2, 0.0); add(h.legR.th, rb(0.035, 0.07, 0.05, 0.008), M.gun, -0.1, -0.1, 0.02);
    for (const l of [h.legL, h.legR]) add(l.sh, sph(0.066), M.kit, 0, -0.02, 0.03).scale.set(1, 1.15, 0.8);
    for (const a of [h.armL, h.armR]) add(a.fo, sph(0.05), M.kit, 0, 0.0, -0.02).scale.set(1, 1.1, 0.8);
    if (o.patch) add(h.armL.up, rb(0.002, 0.05, 0.07, 0.001), S(0x8a2a22, 0.9), 0.062, -0.1, 0);
  };
  const dressTango = (h, o) => {
    const { head, spine, B } = h; add(head, rb(0.14, 0.035, 0.03, 0.012), S(0x9a6a48, 0.6), 0, 0.022, 0.08);
    if (o.hood) { add(head, sph(0.118), h.matsTop, 0, 0.012, -0.03).scale.set(1, 1.1, 1.05); add(spine, sph(0.12), h.matsTop, 0, 0.56, -0.1).scale.set(1.2, 0.6, 0.8); } else add(head, sph(0.105), S(0x2a2a2c, 0.95), 0, 0.05, -0.012).scale.set(1.02, 0.85, 1.06);
    if (o.rig) { add(spine, rb(0.32, 0.17, 0.06, 0.02), S(0x8a7a58, 0.95, 0, { bumpMap: weave, bumpScale: 0.6 }), 0, 0.27, 0.12); for (const px of [-0.09, 0, 0.09]) add(spine, rb(0.07, 0.13, 0.045, 0.01), S(0x7a6c4e, 0.95), px, 0.27, 0.165); for (const sx of [-1, 1]) add(spine, rb(0.035, 0.02, 0.3, 0.008), S(0x7a6c4e, 0.95), sx * 0.1, 0.55, 0); }
  };
  const mk = (o, mats) => { const g = rifle(C, M, o.gunOpt); const h = human(C, { gun: g, mats, ...o }); h.matsTop = mats.top; return h; };
  const opM = { ...M, skin: M.mask };
  const op1 = mk({ x: -2.35, z: -2.1, yaw: 1.42, stance: 'combat' }, opM); dressOp(op1, { patch: true });
  const op2 = mk({ x: -2.95, z: -3.55, yaw: 0.9, stance: 'stand', pose: { spine: 0.14 }, gunPitch: 0.5 }, opM); dressOp(op2);
  const op3 = mk({ x: -0.95, z: 1.1, yaw: 1.75, stance: 'kneel', gunPitch: -0.12 }, opM); dressOp(op3);
  const t1 = mk({ x: 3.25, z: -0.6, yaw: -1.5, stance: 'combat', gunOpt: { suppressor: false, light: false }, pose: { spine: 0.3 } }, H); dressTango(t1, { rig: true });
  const t2 = human(C, { x: 1.9, z: 1.75, yaw: -2.2, stance: 'reel', mats: H2, fkR: [-2.2, -0.5, 0.5], fkL: [0.5, -0.9, -0.8], pose: { twist: 0.5, neck: -0.5 } }); t2.matsTop = H2.top; dressTango(t2, { hood: true }); t2.root.rotation.z = 0.22;
  const dropped = rifle(C, M, { suppressor: false, light: false }); dropped.group.position.set(1.5, 0.05, 1.1); dropped.group.rotation.set(0, 1.1, 1.5); scene.add(dropped.group);

  // --- lighting
  scene.add(new THREE.HemisphereLight(0x3b4a5c, 0x0b0a09, 0.32));
  const sun = new THREE.DirectionalLight(0xffdcb0, 3.2); sun.position.set(3.4, 3.3, -9.5); sun.target.position.set(0.4, 0, 0.9); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 24; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 2.5;
  const tube = new THREE.SpotLight(0xcfe0ff, 5, 9, 1.05, 0.7, 1.6); tube.position.set(-0.4, 2.45, 0.2); tube.target.position.set(-0.4, 0, 0.2); scene.add(tube, tube.target); tube.castShadow = true; tube.shadow.mapSize.set(1024, 1024); tube.shadow.bias = -0.002;
  const wl = (h, cast, len = 7) => { const p = new THREE.Vector3(), q = new THREE.Vector3(); h.gun.lamp.getWorldPosition(p); h.gun.muzzle.getWorldPosition(q); const d = q.clone().sub(h.gun.group.getWorldPosition(new THREE.Vector3())).normalize();
    const s = new THREE.SpotLight(0xdfeaff, 16, 13, 0.3, 0.6, 1.4); s.position.copy(p); s.target.position.copy(p).addScaledVector(d, 5); scene.add(s, s.target); s.castShadow = cast; if (cast) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.002; }
    const b = beam(len, Math.tan(0.3) * len, 0xbcd4ff, 0.07); b.position.copy(p); b.lookAt(p.clone().add(d)); scene.add(b); };
  wl(op1, true); wl(op3, false, 6);
  // enemy muzzle flash + tracer back at the door
  const mp = new THREE.Vector3(); t1.gun.muzzle.getWorldPosition(mp); const md = new THREE.Vector3(-3.0, 1.6, -3.2).sub(mp).normalize();
  const fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc070).multiplyScalar(2.4) }); const fl2 = new THREE.Group(); fl2.position.copy(mp); fl2.lookAt(mp.clone().add(md)); scene.add(fl2); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 6).rotateX(Math.PI / 2), fm); c.position.z = 0.18; c.rotation.z = i * 1.57; c.scale.set(i ? 2.6 : 1, i ? 0.25 : 1, i ? 0.45 : 1.2); fl2.add(c); }
  const ml = new THREE.PointLight(0xffa850, 3, 6, 1.8); ml.position.copy(mp).addScaledVector(md, 0.2); scene.add(ml);
  const trc = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 2.2), fm); trc.position.copy(mp).addScaledVector(md, 2.6); trc.lookAt(mp.clone().addScaledVector(md, 9)); scene.add(trc);
  // dust in the light shaft
  const N = 500, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) dp.set([rnd(-0.6, 3.4), rnd(0.1, 2.4), rnd(-3.2, 2.2)], i * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe2b8, size: 0.03, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);
  for (let i = 0; i < 4; i++) { const sh = beam(7.5, 1.05, 0xffd9a8, 0.022); sh.position.set(1.3 + i * 0.55, 2.2 - (i % 2) * 0.4, -D / 2 + 0.1); sh.lookAt(sh.position.clone().add(new THREE.Vector3(-0.34, -0.42, 0.84))); scene.add(sh); }

  const camera = new THREE.PerspectiveCamera(33, 1, 0.3, 80); camera.position.set(-6.4, 6.6, 7.6); const target = new THREE.Vector3(0.1, 0.9, -0.5);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4); ao.blendIntensity = 1.1; ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.3, thickness: 1.2, scale: 1.25, samples: 14 }); composer.addPass(ao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.5, 0.97));
  const bokeh = new BokehPass(scene, camera, { focus: 11.2, aperture: 0.00018, maxblur: 0.003 }); composer.addPass(bokeh);
  composer.addPass(new OutputPass()); const fin = finishPass({ sat: 0.9, con: 1.16, low: [0.82, 0.96, 1.1], high: [1.08, 1.0, 0.9], vig: 1.15, grain: 0.05, ca: 0.012 }); composer.addPass(fin);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8;
  const tick = (t) => { dust.rotation.y = Math.sin(t * 0.05) * 0.05; dust.position.y = Math.sin(t * 0.2) * 0.05; tube.intensity = 5 * (Math.sin(t * 31) > 0.96 ? 0.35 : 1); bokeh.uniforms.focus.value = camera.position.distanceTo(target) - 0.4; };
  return { scene, camera, target, composer, fin, tick, auto: 0.25, exposure: 0.92 };
}
