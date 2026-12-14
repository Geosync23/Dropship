// Demo scene for the pixel look: a rain-soaked street in a near-future megacity.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createPixelLook, PALETTES, toon, glow as GL, isoCamera, beam, rain } from './pixel-look.js';
import { makeCtx, human, rb, cyl, sph, canvasTex, rnd } from './model-kit.js';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x08090d); scene.fog = new THREE.Fog(0x12141a, 75, 160);
const C = makeCtx(scene, null), { add } = C, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ticks = [], LEN = 108;   // length of the street along x
// every lit material is registered with its authored colour, so a look can re-tint the whole scene (see LOOKS at the bottom)
const reg = [], K = { sign: 1, lamp: 30, pud: 0.17 }, signLights = [], puddles = [];
const T = (color, o) => { const m = toon(color, o); reg.push([m, new THREE.Color(color), !!(o && o.map)]); return m; };

// ---------- street ----------
const road = canvasTex(512, (x, s) => { x.fillStyle = '#2a2e39'; x.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { x.fillStyle = '#20232c'; x.beginPath(); x.ellipse(Math.random() * s, Math.random() * s, rnd(20, 80), rnd(8, 26), 0, 0, 6.3); x.fill(); } x.fillStyle = '#9aa1ad'; for (let i = 0; i < 4; i++) x.fillRect(i * 128 + 20, s / 2 - 5, 70, 10); x.fillStyle = '#727988'; x.fillRect(0, 40, s, 6); x.fillRect(0, s - 46, s, 6); }, 1);
road.repeat.set(9, 1); const rd = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 8).rotateX(-Math.PI / 2), T(0xffffff, { map: road })); rd.position.set(0, 0, 0.5); rd.receiveShadow = true; scene.add(rd);
const pave = canvasTex(256, (x, s) => { x.fillStyle = '#525866'; x.fillRect(0, 0, s, s); x.strokeStyle = '#3b404d'; x.lineWidth = 4; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, s); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(s, i * 64); x.stroke(); } }, 1);
for (const [z, d] of [[-5.5, 4], [8.5, 8]]) { const m = T(0xffffff, { map: pave.clone() }); m.map.repeat.set(LEN / 2, d / 2); m.map.needsUpdate = true; add(scene, box(LEN, 0.25, d), m, 0, 0.125, z); add(scene, box(LEN, 0.27, 0.22), T(0x727988), 0, 0.135, z < 0 ? -3.6 : 4.6); }
for (let i = 0; i < 7; i++) add(scene, box(0.5, 0.02, 3.2), T(0xcfd5dc), -5 + i * 0.9, 0.011, 0.5, true);

// ---------- towers ----------
const facade = (w, h, wall, lit, dark = '#0d0e13') => { const cols = Math.max(3, Math.round(w / 1.4)), rows = Math.max(4, Math.round(h / 1.5)), cells = Array.from({ length: cols * rows }, () => { const k = Math.random(); return k < 0.17 ? lit[0] : k < 0.25 ? lit[1] : k < 0.28 ? lit[2] : null; });
  const draw = (emit) => canvasTex(256, (x, s) => { const cw = s / cols, rh = s / rows; x.fillStyle = emit ? '#000' : wall; x.fillRect(0, 0, s, s); for (let r = 0; r < rows; r++) { if (!emit) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, r * rh, s, Math.max(2, rh * 0.1)); } for (let c = 0; c < cols; c++) { const k = cells[r * cols + c]; if (emit && !k) continue; x.fillStyle = k || dark; x.fillRect(c * cw + cw * 0.2, r * rh + rh * 0.28, cw * 0.6, rh * 0.5); } } }, 1);
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, map: draw(false), emissive: 0xffffff, emissiveMap: draw(true), emissiveIntensity: 0.95 }); m.userData.e = 0.95; reg.push([m, new THREE.Color(0xffffff), true]); return m; };
const tower = (x, z, w, h, d, wall, lit, o = {}) => {
  const m = facade(w, h, wall, lit), g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  add(g, box(w, h, d), [m, m, T(0x1d2029), T(0x1d2029), m, m], 0, h / 2 + 0.25, 0); add(g, box(w + 0.3, 0.5, d + 0.3), T(0x1d2029), 0, h + 0.5, 0);
  add(g, box(w + 0.1, 3.4, 0.3), T(0x1d2029), 0, 1.95, d / 2 + 0.06); if (o.roof) for (let i = 0; i < 3; i++) add(g, box(rnd(0.8, 2), rnd(0.8, 2.4), rnd(0.8, 2)), T(0x2a2e39), rnd(-w / 3, w / 3), h + 1.4, rnd(-d / 3, d / 3));
  if (o.mast) { add(g, box(0.15, 7, 0.15), T(0x3b404d), w / 4, h + 4, 0); const b = add(g, box(0.3, 0.3, 0.3), GL(0xc83838, 2), w / 4, h + 7.6, 0); ticks.push((t) => { b.visible = Math.sin(t * 3) > 0; }); }
  for (let i = 0; i < 5; i++) add(g, box(0.9, 0.6, 0.5), T(0x3b404d), -w / 2 + 0.8 + i * (w - 1.6) / 4, 5 + (i % 2) * 3, d / 2 + 0.3);
  add(g, box(0.25, h * 0.7, 0.25), T(0x2a2e39), -w / 2 + 0.3, h * 0.35 + 3, d / 2 + 0.16); return g;
};
const WARM = '#f7d58c', AMB = '#e89a40', COOL = '#9aa1ad', CY = '#7fe0d4', PK = '#f065a8', CONCRETE = '#3b404d', SLATE = '#2a2e39', BRICK = '#4a342c', STEEL = '#223246';
tower(-41, -12, 11, 30, 9, STEEL, [WARM, COOL, AMB], { mast: true }); tower(-28.5, -12, 12, 21, 9, BRICK, [WARM, AMB, CY], { roof: true });
tower(-16, -12, 11, 26, 9, SLATE, [AMB, WARM, PK], { roof: true });
tower(-4.5, -11.5, 10, 38, 8, CONCRETE, [WARM, COOL, AMB], { mast: true });
tower(6.5, -12.5, 10, 20, 10, BRICK, [WARM, CY, AMB], { roof: true });
tower(18, -12, 11, 32, 9, STEEL, [AMB, WARM, PK], { mast: true });
tower(30.5, -12, 12, 24, 9, CONCRETE, [WARM, AMB, COOL], { roof: true }); tower(43, -12, 11, 34, 9, SLATE, [COOL, WARM, CY], { mast: true });
for (const [x, z, w, h] of [[-54, -30, 14, 42], [-30, -30, 14, 46], [-8, -34, 16, 60], [14, -32, 12, 52], [32, -28, 14, 40], [52, -30, 14, 50], [62, -12, 10, 30], [-60, -12, 10, 26]]) { const b = new THREE.Mesh(box(w, h, w), facade(w, h, '#14161d', ['#7e4a2c', '#34506a', '#5c2552'], '#0b0c10')); b.material.userData.e = 0.6; b.position.set(x, h / 2, z); scene.add(b); }

// ---------- signs ----------
const text = (str, fg, vertical) => canvasTex(256, (x, s) => { x.clearRect(0, 0, s, s); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; if (vertical) { x.font = 'bold 60px Arial, sans-serif'; [...str].forEach((ch, i) => x.fillText(ch, s / 2, 34 + i * (s - 40) / str.length)); } else { x.font = `bold ${Math.min(120, 420 / str.length)}px Arial, sans-serif`; x.fillText(str, s / 2, s / 2); } });
// wet-street reflection under a sign: a soft-edged oval, not a hard rectangle
const sheen = canvasTex(128, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#9a9a9a'); g.addColorStop(0.7, '#2e2e2e'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
const sign = (x, y, z, w, h, str, col, o = {}) => {
  const g = new THREE.Group(); g.position.set(x, y, z); if (o.ry) g.rotation.y = o.ry; scene.add(g); add(g, box(w + 0.2, h + 0.2, 0.25), T(0x12141a)); const frame = add(g, box(w + 0.12, h + 0.12, 0.16), GL(col, 0.9), 0, 0, 0.06);
  add(g, box(w, h, 0.18), T(0x12141a), 0, 0, 0.08); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: text(str, '#ffffff', o.vertical), color: new THREE.Color(col).multiplyScalar(1.9), transparent: true })); p.position.z = 0.18; g.add(p);
  const p0 = o.power ?? 20, l = new THREE.PointLight(col, p0, 12, 1.5); l.position.set(0, -h * 0.2, 1.6); g.add(l); signLights.push([l, p0]);
  const pud = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5 + 1, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, map: sheen, transparent: true, opacity: 0.17 * 1.5, blending: THREE.AdditiveBlending, depthWrite: false })); pud.position.set(x + (o.px || 0), 0.02, o.pz ?? 0.2); scene.add(pud); puddles.push(pud);
  if (o.flicker) ticks.push((t) => { const on = Math.sin(t * o.flicker) > -0.86 && Math.sin(t * o.flicker * 2.7) > -0.95; p.visible = frame.visible = on; l.intensity = on ? p0 * K.sign : 2; pud.material.opacity = K.pud * (on ? 1.5 : 0.4); }); return g;
};
sign(-13.5, 6.4, -7.3, 1.4, 6.2, 'HOTEL', 0xf065a8, { vertical: true, flicker: 7 }); sign(-4.5, 4.4, -7.3, 6.2, 1.6, 'NOODLES', 0xe89a40, { pz: -1.2 }); sign(6.5, 5.6, -7.3, 4.6, 1.8, 'ARCADE', 0x7fe0d4, { flicker: 3.1, pz: -0.4 });
sign(14.6, 8.2, -7.3, 1.3, 5.4, 'CLINIC', 0x4fb86a, { vertical: true, power: 14 }); sign(20.5, 4.6, -7.3, 4.4, 1.5, 'PAWN', 0xc83838, { power: 16 });
sign(-28.5, 4.6, -7.3, 5.2, 1.6, 'MARKET', 0xf7d58c, { power: 14, pz: -1.0 }); sign(-36.4, 7.6, -7.3, 1.3, 5.0, 'BAR', 0xf065a8, { vertical: true, power: 14 }); sign(30.5, 4.8, -7.3, 5.0, 1.6, 'TATTOO', 0x7fe0d4, { power: 14, flicker: 4.3 }); sign(38.6, 7.4, -7.3, 1.3, 5.6, 'LOANS', 0xe89a40, { vertical: true, power: 12 });
// hologram billboard on the tall tower
const holoT = canvasTex(256, (x, s) => { x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.arc(s / 2, 96, 56, 0, 6.3); x.stroke(); x.beginPath(); x.arc(s / 2, 96, 22, 0, 6.3); x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 44px Arial, sans-serif'; x.textAlign = 'center'; x.fillText('KESTREL', s / 2, 200); x.font = 'bold 20px Arial, sans-serif'; x.fillText('A SAFER TOMORROW', s / 2, 232); for (let y = 0; y < s; y += 6) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, y, s, 2); } });
const holo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: holoT, color: new THREE.Color(0x7fe0d4).multiplyScalar(1.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); holo.position.set(-4.5, 24, -7.2); scene.add(holo); const hl = new THREE.PointLight(0x7fe0d4, 42, 26, 1.4); hl.position.set(-4.5, 22, -4); scene.add(hl);
ticks.push((t) => { holo.material.opacity = 0.6 + 0.25 * Math.sin(t * 9) * Math.sin(t * 1.7); holo.material.map.offset.y = (Math.floor(t * 6) % 3) * 0.008; });

// ---------- shopfronts, stall, street furniture ----------
const noodle = new THREE.Group(); noodle.position.set(-4.5, 0.25, -6.6); scene.add(noodle); add(noodle, box(6.4, 0.2, 2.2), T(0x9a3030), 0, 2.9, 0.6).rotation.x = 0.18; add(noodle, box(5.6, 1.0, 0.5), T(0x4f2e20), 0, 0.5, 1.0); add(noodle, box(5.6, 0.1, 0.7), T(0xb8682e), 0, 1.05, 1.0); add(noodle, box(5.4, 1.6, 0.1), GL(0xf7d58c, 1.1), 0, 1.9, -0.3);
for (let i = 0; i < 5; i++) { add(noodle, cyl(0.2, 0.2, 0.08, 8), T(0x525866), -2 + i, 0.5, 1.9); add(noodle, cyl(0.05, 0.05, 0.5, 6), T(0x2a2e39), -2 + i, 0.25, 1.9); const lan = add(noodle, sph(0.24, 8, 6), GL(i % 2 ? 0xc83838 : 0xe89a40, 1.5), -2.4 + i * 1.2, 2.45, 1.5); ticks.push((t) => { lan.position.y = 2.45 + Math.sin(t * 2 + i) * 0.04; }); }
const nl = new THREE.PointLight(0xe89a40, 32, 10, 1.5); nl.position.set(-4.5, 2.2, -4.6); scene.add(nl);
for (const [x, col] of [[1.6, 0x7fe0d4], [2.7, 0xf065a8], [10.2, 0xe89a40]]) { const v = add(scene, box(0.9, 1.9, 0.7), T(0x2a2e39), x, 1.2, -6.9); add(v, box(0.7, 1.2, 0.05), GL(col, 1.4), 0, 0.2, 0.36); const l = new THREE.PointLight(col, 8, 5, 1.6); l.position.set(x, 1.3, -5.9); scene.add(l); }
const lamps = []; for (const [x, z, s] of [[-18, -3.9, 1], [-9, 5.1, -1], [3, -3.9, 1], [12, 5.1, -1], [22, -3.9, 1], [-30, 5.1, -1], [33, 5.1, -1], [-41, -3.9, 1], [43, -3.9, 1]]) { add(scene, box(0.18, 6, 0.18), T(0x1d2029), x, 3.2, z); add(scene, box(0.14, 0.14, 2), T(0x1d2029), x, 6.1, z + s); add(scene, box(0.5, 0.14, 0.7), GL(0xf7d58c, 1.7), x, 6.0, z + s * 1.8); const l = new THREE.PointLight(0xf0b060, 30, 13, 1.5); l.position.set(x, 5.6, z + s * 1.8); scene.add(l); lamps.push(l); const b = beam(5.8, 2.6, 0xe89a40, 0.07); b.position.set(x, 5.95, z + s * 1.8); b.rotation.x = Math.PI / 2; scene.add(b); }
// steam vents
for (const [x, z] of [[-11, 2.9], [8.2, -2.6], [16, 3.4], [-33, -2.4], [36, 3.0]]) { add(scene, box(1.0, 0.06, 0.7), T(0x12141a), x, 0.03, z); for (let i = 0; i < 5; i++) { const p = add(scene, sph(0.4, 7, 5), new THREE.MeshToonMaterial({ color: 0x9aa1ad, transparent: true, opacity: 0.5 }), x, 0, z, true); p.castShadow = false; ticks.push((t) => { const k = (t * 0.35 + i / 5) % 1; p.position.set(x + Math.sin(k * 5 + i) * 0.3 * k, 0.2 + k * 3.6, z); p.scale.setScalar(0.4 + k * 1.5); p.material.opacity = 0.55 * (1 - k); }); } }
// elevated rail with a passing train
const rail = new THREE.Group(); rail.position.set(0, 11.5, -1.8); scene.add(rail); add(rail, box(LEN + 12, 0.6, 2.6), T(0x3b404d)); add(rail, box(LEN + 12, 0.3, 0.3), T(0x525866), 0, 0.45, -1.1); add(rail, box(LEN + 12, 0.3, 0.3), T(0x525866), 0, 0.45, 1.1); for (const x of [-50, -36, -22, -7.5, 9.5, 24, 37, 50]) { add(scene, box(1.1, 11.2, 1.1), T(0x3b404d), x, 5.6, -3.6); add(scene, box(1.4, 0.8, 3.6), T(0x3b404d), x, 10.9, -2.2); }
const train = new THREE.Group(); scene.add(train); for (let i = 0; i < 4; i++) { add(train, box(6.6, 2.2, 2.2), T(0x727988), i * 7, 0, 0); add(train, box(6.0, 0.7, 2.26), GL(0xf7d58c, 1.3), i * 7, 0.3, 0); add(train, box(6.6, 0.25, 2.26), T(0xb8682e), i * 7, -0.75, 0); } const tl = new THREE.PointLight(0xf7d58c, 30, 14, 1.5); train.add(tl); tl.position.set(10, -1, 2);
ticks.push((t) => { train.position.set(((t * 9) % 190) - 110, 13.15, -1.8); });
// flying cars
const flyer = (y, z, speed, col, phase) => { const g = new THREE.Group(); scene.add(g); add(g, box(3.4, 0.7, 1.6), T(col)); add(g, box(1.8, 0.6, 1.4), T(0x12141a), -0.2, 0.55, 0); for (const s of [-1, 1]) { add(g, box(0.9, 0.3, 0.5), T(0x3b404d), s * 1.2, -0.1, 1.0); add(g, box(0.9, 0.3, 0.5), T(0x3b404d), s * 1.2, -0.1, -1.0); }
  add(g, box(0.12, 0.2, 1.3), GL(speed > 0 ? 0xcfd5dc : 0xc83838, 2), 1.72, 0, 0); add(g, box(0.12, 0.2, 1.3), GL(speed > 0 ? 0xc83838 : 0xcfd5dc, 2), -1.72, 0, 0); add(g, box(2.6, 0.08, 1.2), GL(0x7fe0d4, 1.4), 0, -0.4, 0); const l = new THREE.PointLight(0x7fe0d4, 12, 9, 1.5); l.position.y = -1; g.add(l);
  ticks.push((t) => { const x = (((t * speed + phase) % 150) + 150) % 150 - 75; g.position.set(x, y + Math.sin(t * 1.4 + phase) * 0.25, z); g.rotation.z = Math.sin(t * 1.1 + phase) * 0.04; }); };
flyer(8.2, 2.2, 11, 0x525866, 0); flyer(16.5, -0.5, -15, 0x6a2020, 40); flyer(21, 3.5, 8, 0x1b5a60, 70);
// police cruiser, parked, bar flashing
const cop = new THREE.Group(); cop.position.set(13.2, 0, 2.6); cop.rotation.y = 0.12; scene.add(cop); add(cop, box(4.2, 0.8, 1.9), T(0x12141a), 0, 0.75, 0); add(cop, box(2.2, 0.7, 1.7), T(0x2a2e39), -0.2, 1.45, 0); add(cop, box(4.24, 0.22, 1.94), T(0xcfd5dc), 0, 0.72, 0); for (const [x, z] of [[1.3, -0.95], [1.3, 0.95], [-1.3, -0.95], [-1.3, 0.95]]) add(cop, cyl(0.4, 0.4, 0.3, 10), T(0x08090d), x, 0.4, z).rotation.x = Math.PI / 2;
const barR = add(cop, box(0.5, 0.2, 0.5), GL(0xc83838, 2.2), -0.2, 1.92, -0.45), barB = add(cop, box(0.5, 0.2, 0.5), GL(0x2e9a9c, 2.2), -0.2, 1.92, 0.45), cl = new THREE.PointLight(0xc83838, 24, 11, 1.5); cl.position.set(0, 2.4, 0); cop.add(cl);
ticks.push((t) => { const a = Math.floor(t * 5) % 2 === 0; barR.visible = a; barB.visible = !a; cl.color.setHex(a ? 0xc83838 : 0x2e9a9c); });
for (const s of [-1, 1]) { add(cop, box(0.08, 0.2, 0.3), GL(0xf7d58c, 1.8), 2.12, 0.8, s * 0.6); const b = beam(6, 1.3, 0xf7d58c, 0.08); b.position.set(2.2, 0.8, s * 0.6); b.rotation.y = Math.PI / 2; cop.add(b); }

// ---------- near side: bus shelter, planters, railing, and the lower city beyond the edge ----------
const sh = new THREE.Group(); sh.position.set(2.5, 0.25, 10.6); scene.add(sh); add(sh, box(5, 0.14, 1.8), T(0x3b404d), 0, 2.6, 0); for (const x of [-2.4, 2.4]) add(sh, box(0.12, 2.6, 0.12), T(0x2a2e39), x, 1.3, 0.8); add(sh, box(5, 2.3, 0.08), T(0x223246), 0, 1.3, 0.85); add(sh, box(1.5, 1.9, 0.06), GL(0xf7d58c, 0.95), -1.5, 1.3, 0.92); add(sh, box(2.6, 0.12, 0.5), T(0x7e4a2c), 0.9, 0.55, 0.4); const shl = new THREE.PointLight(0xf7d58c, 10, 6, 1.6); shl.position.set(-1.5, 1.6, 1.8); sh.add(shl);
for (const x of [-38, -22, -6, 20, 38]) { add(scene, box(1.6, 0.6, 1.6), T(0x727988), x, 0.55, 10.8); add(scene, cyl(0.1, 0.14, 1.4, 6), T(0x4f2e20), x, 1.5, 10.8); add(scene, sph(0.95, 7, 5), T(0x2c5a3a), x, 2.7, 10.8).scale.y = 0.8; add(scene, sph(0.6, 6, 4), T(0x2c7a44), x + 0.3, 3.2, 10.6); }
for (let x = -LEN / 2 + 1; x < LEN / 2; x += 3) add(scene, box(0.12, 1.1, 0.12), T(0x2a2e39), x, 0.8, 12.3); add(scene, box(LEN, 0.1, 0.14), T(0x727988), 0, 1.35, 12.3); add(scene, box(LEN, 0.06, 0.08), T(0x3b404d), 0, 0.85, 12.3);
add(scene, box(LEN, 16, 0.6), T(0x2a2e39), 0, -7.9, 12.8);
for (let x = -LEN / 2 - 4, i = 0; x < LEN / 2 + 6; i++) { const w = rnd(7, 12), top = -rnd(2.5, 8), d = rnd(9, 13), wall = [CONCRETE, SLATE, BRICK, STEEL][i % 4], g = new THREE.Group(); g.position.set(x + w / 2, top, 13.4 + d / 2); scene.add(g); const m = facade(w, 20, wall, [WARM, AMB, COOL]);
  add(g, box(w, 20, d), [m, m, T(0x2a2e39), T(0x1d2029), m, m], 0, -10, 0); add(g, box(w + 0.2, 0.3, d + 0.2), T(0x3b404d), 0, 0.15, 0); for (let k = 0; k < 3; k++) add(g, box(rnd(0.8, 1.8), rnd(0.5, 1.2), rnd(0.8, 1.8)), T(0x525866), rnd(-w / 3, w / 3), 0.7, rnd(-d / 3, d / 3));
  if (i % 3 === 1) add(g, box(w * 0.4, 0.12, d * 0.3), GL(i % 2 ? 0x7fe0d4 : 0xf7d58c, 1.05), rnd(-1, 1), 0.36, rnd(-2, 2)); if (i % 3 === 0) { add(g, cyl(0.9, 0.9, 1.5, 8), T(0x4f2e20), w / 4, 1.5, -d / 4); for (const s of [-0.5, 0.5]) add(g, box(0.1, 1.0, 0.1), T(0x2a2e39), w / 4 + s, 0.5, -d / 4); } x += w + rnd(0.6, 1.6); }
for (let x = -LEN / 2 - 6, i = 0; x < LEN / 2 + 14; i++) { const w = rnd(9, 15), top = -rnd(8, 16), b = new THREE.Mesh(box(w, 24, 12), facade(w, 24, '#1d2029', [AMB, '#34506a', WARM])); b.material.userData.e = 0.7; b.position.set(x + w / 2, top - 12, 33); scene.add(b); x += w + rnd(1, 2); }

// ---------- people ----------
const B = { head: 1.25, limb: 1.3, sh: 0.215, chest: 0.2, waist: 0.16, hip: 0.17, depth: 0.7 }, coats = [0x3b404d, 0x223246, 0x4f2e20, 0x7e4a2c, 0x5c2552, 0x1b5a60, 0x6a2020, 0x727988], skins = [0xd6a07c, 0xb07a58, 0x7e4a2c];
const person = (x, z, yaw, o = {}) => { const col = o.coat ?? coats[(Math.random() * coats.length) | 0], skin = skins[(Math.random() * skins.length) | 0], h = human(C, { x, z, yaw, build: B, stance: o.stance || 'stand', noHead: true, mats: { skin: T(skin), top: T(col), pants: T(0x1d2029), boot: T(0x08090d), glove: T(skin) }, fkR: o.umbrella ? [-1.5, -1.3] : [0.15, -0.3], fkL: [0.1, -0.25] });
  add(h.head, sph(0.11, 10, 8), T(skin)); add(h.head, sph(0.118, 10, 8), T(o.hat ?? 0x12141a), 0, 0.05, -0.01).scale.set(1, 0.8, 1.05); add(h.spine, new THREE.CylinderGeometry(0.2, 0.3, 0.75, 8), T(col), 0, -0.15, 0);
  if (o.umbrella) { const u = new THREE.Group(); u.position.set(-0.2, 0.95, 0.25); h.spine.add(u); add(u, cyl(0.02, 0.02, 1.0, 5), T(0x9aa1ad), 0, -0.3, 0); add(u, new THREE.ConeGeometry(0.85, 0.32, 8), T(o.umbrella), 0, 0.3, 0); if (o.rim) add(u, new THREE.TorusGeometry(0.85, 0.03, 4, 8).rotateX(Math.PI / 2), GL(o.rim, 1.8), 0, 0.14, 0); }
  if (o.walk) { const x0 = x; ticks.push((t) => { const span = 84, p = (((x0 + 42 + t * o.walk) % span) + span) % span - 42; h.root.position.x = p; h.root.position.y = Math.abs(Math.sin(t * 7 + x0)) * 0.05; h.legL.th.rotation.x = Math.sin(t * 7 + x0) * 0.6; h.legR.th.rotation.x = -Math.sin(t * 7 + x0) * 0.6; }); }
  return h; };
person(-12, 5.4, Math.PI / 2, { umbrella: 0x12141a, rim: 0xf065a8, walk: 1.3 }); person(-2, 6.2, Math.PI / 2, { umbrella: 0x5c2552, walk: 1.0 }); person(8, 5.6, -Math.PI / 2, { umbrella: 0x1b5a60, rim: 0x7fe0d4, walk: -1.2 }); person(17, 6.6, -Math.PI / 2, { umbrella: 0x12141a, walk: -0.9 });
person(-15, -4.6, Math.PI / 2, { umbrella: 0x2a1a14, walk: 1.1 }); person(20, -4.9, -Math.PI / 2, { umbrella: 0x2a2e39, rim: 0xe89a40, walk: -1.4 });
person(-5.6, -4.9, Math.PI, { coat: 0x7e4a2c }); person(-3.4, -4.8, Math.PI, { coat: 0x223246, hat: 0xb8682e }); person(-4.6, -6.2, 0, { coat: 0xcfd5dc, hat: 0xcfd5dc });
person(-30, 6.0, Math.PI / 2, { umbrella: 0x223246, walk: 1.2 }); person(30, 7.4, -Math.PI / 2, { umbrella: 0x6a2020, rim: 0xf7d58c, walk: -1.0 }); person(34, -4.7, -Math.PI / 2, { umbrella: 0x12141a, walk: -1.2 }); person(-27.4, -4.8, Math.PI, { coat: 0x727988 });
person(3.6, -4.3, 0.6, { coat: 0x2a1a14, hat: 0x2a1a14, umbrella: null }); person(11.6, 3.6, 2.2, { coat: 0x12141a, hat: 0x3b404d });

// ---------- the playable character: a man in a trench coat ----------
const TK = (c) => toon(c);   // his colours are his own in every look
const HB = { head: 1.25, limb: 1.32, sh: 0.235, chest: 0.215, waist: 0.185, hip: 0.185, depth: 0.74 }, COAT = TK(0xb08e60), COAT2 = TK(0x7a5c3a), HAT = TK(0x2a1a14), SKIN = TK(0xd6a07c);
const hero = human(C, { x: 0.5, z: 6.4, yaw: -0.6, build: HB, stance: 'stand', noHead: true, mats: { skin: SKIN, top: COAT, pants: TK(0x2a2e39), boot: TK(0x12141a), glove: SKIN }, fkR: [0.1, -0.25], fkL: [0.3, -0.75, -0.22] });
add(hero.head, sph(0.105, 10, 8), SKIN); add(hero.head, cyl(0.2, 0.21, 0.025, 12), HAT, 0, 0.065, 0.01); add(hero.head, cyl(0.1, 0.118, 0.12, 10), HAT, 0, 0.13, 0); add(hero.head, cyl(0.121, 0.121, 0.03, 10), TK(0x6a2020), 0, 0.085, 0);   // fedora with a band
const ember = add(hero.head, box(0.05, 0.05, 0.05), GL(0xe89a40, 2.6), 0.03, -0.05, 0.13);                                                                       // cigarette
add(hero.spine, cyl(0.1, 0.13, 0.12, 8), COAT2, 0, 0.57, -0.01); add(hero.spine, box(0.36, 0.07, 0.3), COAT2, 0, 0.1, 0);                                         // turned-up collar, belt
const skirt = new THREE.Group(); hero.hips.add(skirt); skirt.position.y = 0.1; add(skirt, new THREE.CylinderGeometry(0.2, 0.31, 0.7, 9), COAT, 0, -0.33, 0).scale.z = 0.8; add(skirt, box(0.03, 0.6, 0.02), COAT2, 0, -0.35, 0.235);
hero.root.scale.setScalar(1.1);
const marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 12).rotateX(-Math.PI / 2), GL(0xcfd5dc, 1.4)); marker.visible = false; scene.add(marker);
// things he cannot walk through: [x0, x1, z0, z1]
const solid = [[-7.8, -1.2, -8, -4.3], [1.1, 3.2, -8, -6.4], [9.7, 10.7, -8, -6.4], [10.9, 15.5, 1.5, 3.7], [-0.1, 5.1, 10.9, 11.7], [3.3, 3.9, -4.6, -4.0], [11.3, 11.9, 3.3, 3.9], [-27.7, -27.1, -5.1, -4.5]];
for (const x of [-50, -36, -22, -7.5, 9.5, 24, 37, 50]) solid.push([x - 0.6, x + 0.6, -4.2, -3.0]); for (const x of [-38, -22, -6, 20, 38]) solid.push([x - 0.85, x + 0.85, 9.95, 11.65]);
const blocked = (x, z) => x < -51 || x > 51 || z < -7.1 || z > 11.9 || solid.some((b) => x > b[0] - 0.3 && x < b[1] + 0.3 && z > b[2] - 0.3 && z < b[3] + 0.3);
const H = { x: 0.5, z: 6.4, yaw: -0.6, phase: 0, w: 0, goal: null, idle: 0, hipY: hero.hips.position.y };
function heroTick(t, dt) {
  let moving = false;
  if (H.goal) { const dx = H.goal.x - H.x, dz = H.goal.z - H.z, d = Math.hypot(dx, dz);
    if (d < 0.12) H.goal = null; else { const want = Math.atan2(dx, dz); let da = ((want - H.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; H.yaw += THREE.MathUtils.clamp(da, -3.2 * dt, 3.2 * dt);     // he turns like a heavy man
      const facing = Math.max(0, Math.cos(da)), surge = 0.72 + 0.28 * Math.abs(Math.sin(H.phase)), step = Math.min(d, 1.5 * dt * facing * surge * Math.min(1, H.w + 0.25)), nx = H.x + dx / d * step, nz = H.z + dz / d * step;
      if (!blocked(nx, nz)) { H.x = nx; H.z = nz; } else if (!blocked(nx, H.z) && Math.abs(dx) > 0.05) H.x = nx; else if (!blocked(H.x, nz) && Math.abs(dz) > 0.05) H.z = nz; else if (!held) H.goal = null;
      H.phase += step * Math.PI / 0.78; moving = true; } }
  H.w += ((moving ? 1 : 0) - H.w) * Math.min(1, dt * 5); H.idle = moving ? 0 : H.idle + dt; marker.visible = !!H.goal && !held && Math.floor(t * 6) % 2 === 0;
  const w = H.w, ph = H.phase, sL = Math.sin(ph), cL = Math.cos(ph), r = hero.root, breathe = Math.sin(t * 1.6) * 0.012 * (1 - w), shift = Math.sin(t * 0.45) * 0.05 * (1 - w);
  const ground = (H.z < -3.6 || H.z > 4.6) ? 0.25 : 0; r.position.x = H.x; r.position.z = H.z; r.position.y += (ground - r.position.y) * Math.min(1, dt * 12); r.rotation.y = H.yaw;
  // the plod: long heavy steps, the body drops onto each foot, shoulders roll, the head follows a beat late
  for (const [leg, s, c, base] of [[hero.legL, sL, cL, -0.08], [hero.legR, -sL, -cL, 0.1]]) { const th = THREE.MathUtils.lerp(base, -0.46 * s, w), kn = THREE.MathUtils.lerp(0.13, 0.1 + 0.8 * Math.pow(Math.max(0, c), 1.4), w); leg.th.rotation.x = th; leg.sh.rotation.x = kn; leg.ft.rotation.x = -(th + kn) + w * 0.25 * Math.max(0, -s) * Math.max(0, c); }
  hero.hips.position.y = H.hipY - w * (0.025 + 0.075 * sL * sL) + breathe; hero.hips.position.x = w * 0.045 * cL; hero.hips.rotation.z = w * 0.075 * cL + shift; hero.hips.rotation.y = w * 0.14 * sL;
  hero.spine.rotation.set(0.06 + w * 0.13 + breathe * 2, -w * 0.26 * sL, -w * 0.06 * cL - shift * 0.8);
  const look = H.idle > 2.5 ? Math.sin((H.idle - 2.5) * 0.7) * 0.7 : 0; hero.neck.rotation.set(-0.02 - w * 0.02 + w * 0.07 * Math.sin(ph * 2 - 1.1), look + w * 0.14 * sL, 0);
  hero.armR.up.rotation.x = 0.1 - w * 0.34 * sL; hero.armR.fo.rotation.x = -0.25 - w * 0.15 * Math.max(0, -sL); skirt.rotation.set(w * 0.06 * Math.sin(ph * 2), 0, -w * 0.05 * cL);
  ember.visible = Math.sin(t * 1.3) > -0.6 || Math.floor(t * 8) % 2 === 0;
}

// ---------- light, camera, look ----------
// ---------- light, camera, look ----------
const hemi = new THREE.HemisphereLight(0x6f7c94, 0x2a2622, 2.3); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xa9b6c8, 1.25); moon.position.set(14, 30, 12); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); const sc = moon.shadow.camera; sc.left = -58; sc.right = 58; sc.top = 40; sc.bottom = -44; sc.far = 130; moon.shadow.mapSize.set(4096, 2048); moon.shadow.bias = -0.001; moon.shadow.normalBias = 0.06; scene.add(moon);
const target = new THREE.Vector3(H.x, 3.4, H.z), camera = isoCamera(19.5, target);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace;
const look = createPixelLook(renderer, scene, camera, { palette: PALETTES.rainCity, lines: 230, dither: 0.034, saturation: 1.06, contrast: 1.12 });
const cv = $('c'), controls = new OrbitControls(camera, cv); controls.target.copy(target); controls.enablePan = false; controls.enableDamping = true; controls.minZoom = 0.55; controls.maxZoom = 1.9; controls.minPolarAngle = 0.75; controls.maxPolarAngle = 1.2; controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = -0.2;
controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; controls.touches = { ONE: -1, TWO: THREE.TOUCH.DOLLY_ROTATE };   // left button / one finger belongs to the character
// tap: walk to that spot. press and hold: keep walking toward the pointer.
let held = null; const touches = new Set(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12), hit = new THREE.Vector3();
const aim = () => { const r = cv.getBoundingClientRect(); ndc.set((held.x - r.left) / r.width * 2 - 1, -((held.y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(floor, hit)) return; H.goal = { x: THREE.MathUtils.clamp(hit.x, -51, 51), z: THREE.MathUtils.clamp(hit.z, -7.1, 11.9) }; marker.position.set(H.goal.x, (H.goal.z < -3.6 || H.goal.z > 4.6) ? 0.29 : 0.04, H.goal.z); };
cv.addEventListener('pointerdown', (e) => { touches.add(e.pointerId); if (touches.size > 1) { held = null; H.goal = null; return; } if (e.button !== 0) return; held = { x: e.clientX, y: e.clientY, id: e.pointerId }; aim(); });
cv.addEventListener('pointermove', (e) => { if (held && e.pointerId === held.id) { held.x = e.clientX; held.y = e.clientY; } });
const release = (e) => { touches.delete(e.pointerId); if (held && e.pointerId === held.id) held = null; }; addEventListener('pointerup', release); addEventListener('pointercancel', release);
const fall = rain(scene, { count: 950, area: [96, 30, 34], color: 0x727988 });

// ---------- looks: palette + grade + scene tint + light balance, switched together ----------
const INDIGO = 0.655, _h = {}, _c = new THREE.Color();
const LOOKS = [
  { name: 'midnight (blend)', palette: 'midnight', dither: 0.042, sat: 1.13, con: 1.13, cast: 0.5, nsat: 0.26, boost: 1.14, tex: [0.92, 0.94, 1.16], emis: 0.9, sky: 0x65719a, gnd: 0x22202a, hemi: 2.4, moon: 0x9cacca, moonK: 1.18, sign: 1.15, lampC: 0xf8aa4c, lamp: 32, pud: 0.2, rainC: 0x66719a, rainA: 0.6, bg: 0x08080e, fog: 0x11131d },
  { name: 'neon (original)', palette: 'neonCity', dither: 0.05, sat: 1.2, con: 1.14, cast: 1, nsat: 0.32, boost: 1.3, tex: [0.84, 0.87, 1.32], emis: 0.8, sky: 0x5a6490, gnd: 0x1a1c33, hemi: 2.6, moon: 0x8e9cc4, moonK: 1.1, sign: 1.3, lampC: 0xffa53a, lamp: 34, pud: 0.22, rainC: 0x5a6490, rainA: 0.7, bg: 0x07070f, fog: 0x10111f },
  { name: 'rain (realistic)', palette: 'rainCity', dither: 0.034, sat: 1.06, con: 1.12, cast: 0, nsat: 0, boost: 1, tex: [1, 1, 1], emis: 1, sky: 0x6f7c94, gnd: 0x2a2622, hemi: 2.3, moon: 0xa9b6c8, moonK: 1.25, sign: 1, lampC: 0xf0b060, lamp: 30, pud: 0.17, rainC: 0x727988, rainA: 0.5, bg: 0x08090d, fog: 0x12141a },
];
function setLook(L) {
  for (const [m, base, tex] of reg) { if (tex) m.color.setRGB(...L.tex); else { base.getHSL(_h); if (_h.s < 0.32) m.color.copy(base).lerp(_c.setHSL(INDIGO, Math.max(_h.s, L.nsat), _h.l), L.cast); else m.color.setHSL(_h.h, Math.min(1, _h.s * L.boost), _h.l); } if (m.userData.e) m.emissiveIntensity = m.userData.e * L.emis; }
  hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd); hemi.intensity = L.hemi; moon.color.setHex(L.moon); moon.intensity = L.moonK; K.sign = L.sign; K.lamp = L.lamp; for (const [l, p0] of signLights) l.intensity = p0 * L.sign; for (const l of lamps) { l.color.setHex(L.lampC); l.intensity = L.lamp; } K.pud = L.pud; for (const p of puddles) p.material.opacity = L.pud * 1.5;
  fall.mesh.material.color.setHex(L.rainC); fall.mesh.material.opacity = L.rainA; scene.background.setHex(L.bg); scene.fog.color.setHex(L.fog);
  look.setPalette(PALETTES[L.palette]); look.uniforms.uDither.value = L.dither; look.uniforms.uSat.value = L.sat; look.uniforms.uCon.value = L.con; $('pal') && ($('pal').textContent = `Look: ${L.name}`);
}
let pi = 0; setLook(LOOKS[0]); $('pal')?.addEventListener('click', () => { pi = (pi + 1) % LOOKS.length; setLook(LOOKS[pi]); });
const resize = () => look.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); addEventListener('resize', resize); resize();
const LINES = [150, 230, 320]; let li = 1; $('res')?.addEventListener('click', () => { li = (li + 1) % 3; look.setLines(LINES[li]); $('res').textContent = `Resolution: ${LINES[li]} lines`; });
// slow automatic orbit, independent of input: after a few seconds the camera drifts back and forth across its arc to show the scene is 3D
let orbitDir = 1; const orbit = (t) => { const a = controls.getAzimuthalAngle(), lo = controls.minAzimuthAngle, hi = controls.maxAzimuthAngle; if (a > hi - 0.02) orbitDir = -1; else if (a < lo + 0.02) orbitDir = 1;
  const edge = THREE.MathUtils.smoothstep(Math.min(a - lo, hi - a), 0, 0.2), start = THREE.MathUtils.smoothstep(t, 4, 7); controls.autoRotate = t > 4; controls.autoRotateSpeed = -orbitDir * 0.9 * start * (0.25 + 0.75 * edge); };
const t0 = performance.now(); let tPrev = 0; (function frame() { requestAnimationFrame(frame); const t = (performance.now() - t0) / 1000, dt = Math.min(0.1, t - tPrev); tPrev = t; for (const f of ticks) f(t); fall(t); if (held) aim(); heroTick(t, dt); const k = 1 - Math.exp(-dt * 3.5), fx = (H.x - controls.target.x) * k, fy = (hero.root.position.y + 3.4 - controls.target.y) * k, fz = (H.z - controls.target.z) * k; controls.target.x += fx; controls.target.y += fy; controls.target.z += fz; camera.position.x += fx; camera.position.y += fy; camera.position.z += fz; lamps[2].intensity = K.lamp * (Math.sin(t * 23) > 0.92 ? 0.3 : 1); orbit(t); controls.update(dt); try { look.render(); } catch (e) { $('err').textContent = String(e.stack || e); } })();
window.__city = { look, scene, camera, H, setLook, LOOKS };
