// Demo scene for the pixel look: a rain-soaked street in a near-future megacity.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createPixelLook, PALETTES, toon as T, glow as GL, isoCamera, beam, rain } from './pixel-look.js';
import { makeCtx, human, rb, cyl, sph, canvasTex, rnd } from './model-kit.js';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07070f); scene.fog = new THREE.Fog(0x10111f, 70, 150);
const C = makeCtx(scene, null), { add } = C, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ticks = [];

// ---------- street ----------
const road = canvasTex(512, (x, s) => { x.fillStyle = '#262a4a'; x.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { x.fillStyle = '#1a1c33'; x.beginPath(); x.ellipse(Math.random() * s, Math.random() * s, rnd(20, 80), rnd(8, 26), 0, 0, 6.3); x.fill(); } x.fillStyle = '#5a6490'; for (let i = 0; i < 4; i++) x.fillRect(i * 128 + 20, s / 2 - 5, 70, 10); x.fillStyle = '#3a3f66'; x.fillRect(0, 40, s, 6); x.fillRect(0, s - 46, s, 6); }, 1);
road.repeat.set(6, 1); const rd = new THREE.Mesh(new THREE.PlaneGeometry(72, 8).rotateX(-Math.PI / 2), T(0xffffff, { map: road })); rd.position.set(0, 0, 0.5); rd.receiveShadow = true; scene.add(rd);
const pave = canvasTex(256, (x, s) => { x.fillStyle = '#3a3f66'; x.fillRect(0, 0, s, s); x.strokeStyle = '#262a4a'; x.lineWidth = 5; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, s); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(s, i * 64); x.stroke(); } }, 1);
for (const [z, d] of [[-5.5, 4], [7.5, 6]]) { const m = T(0xffffff, { map: pave.clone() }); m.map.repeat.set(36, d / 2); m.map.needsUpdate = true; add(scene, box(72, 0.25, d), m, 0, 0.125, z); }
for (let i = 0; i < 7; i++) add(scene, box(0.5, 0.02, 3.2), T(0x8e9cc4), -5 + i * 0.9, 0.011, 0.5, true);

// ---------- towers ----------
const facade = (w, h, wall, lit) => canvasTex(256, (x, s) => { x.fillStyle = wall; x.fillRect(0, 0, s, s); const cols = Math.max(3, Math.round(w / 1.4)), rows = Math.max(4, Math.round(h / 1.5)), cw = s / cols, rh = s / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const k = Math.random(); x.fillStyle = k < 0.2 ? lit[0] : k < 0.3 ? lit[1] : k < 0.34 ? lit[2] : '#10111f'; x.fillRect(c * cw + cw * 0.2, r * rh + rh * 0.25, cw * 0.6, rh * 0.5); } }, 1);
const tower = (x, z, w, h, d, wall, lit, o = {}) => {
  const tex = facade(w, h, wall, lit), m = new THREE.MeshToonMaterial({ color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 }), g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  add(g, box(w, h, d), [m, m, T(0x10111f), T(0x10111f), m, m], 0, h / 2 + 0.25, 0); add(g, box(w + 0.3, 0.5, d + 0.3), T(0x1a1c33), 0, h + 0.5, 0);
  add(g, box(w + 0.1, 3.4, 0.3), T(0x1a1c33), 0, 1.95, d / 2 + 0.06); if (o.roof) for (let i = 0; i < 3; i++) add(g, box(rnd(0.8, 2), rnd(0.8, 2.4), rnd(0.8, 2)), T(0x262a4a), rnd(-w / 3, w / 3), h + 1.4, rnd(-d / 3, d / 3));
  if (o.mast) { add(g, box(0.15, 7, 0.15), T(0x3a3f66), w / 4, h + 4, 0); const b = add(g, box(0.3, 0.3, 0.3), GL(0xe03030, 2), w / 4, h + 7.6, 0); ticks.push((t) => { b.visible = Math.sin(t * 3) > 0; }); }
  for (let i = 0; i < 5; i++) add(g, box(0.9, 0.6, 0.5), T(0x3a3f66), -w / 2 + 0.8 + i * (w - 1.6) / 4, 5 + (i % 2) * 3, d / 2 + 0.3);
  add(g, box(0.25, h * 0.7, 0.25), T(0x262a4a), -w / 2 + 0.3, h * 0.35 + 3, d / 2 + 0.16); return g;
};
tower(-16, -12, 11, 26, 9, '#1a1c33', ['#ffa53a', '#6ff2e0', '#ff4fb0'], { roof: true });
tower(-4.5, -11.5, 10, 38, 8, '#262a4a', ['#ffe08a', '#1fa3a8', '#ffa53a'], { mast: true });
tower(6.5, -12.5, 10, 20, 10, '#1a1c33', ['#6ff2e0', '#ffa53a', '#ff9ad8'], { roof: true });
tower(18, -12, 11, 32, 9, '#262a4a', ['#ffa53a', '#ff4fb0', '#6ff2e0'], { mast: true });
for (const [x, z, w, h] of [[-30, -30, 14, 46], [-8, -34, 16, 60], [14, -32, 12, 52], [32, -28, 14, 40], [40, -10, 10, 30]]) { const tex = facade(w, h, '#10111f', ['#5a1f66', '#145a66', '#8a3a1a']); const m = new THREE.MeshToonMaterial({ color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.4 }); const b = new THREE.Mesh(box(w, h, w), m); b.position.set(x, h / 2, z); scene.add(b); }

// ---------- signs ----------
const text = (str, fg, vertical) => canvasTex(256, (x, s) => { x.clearRect(0, 0, s, s); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; if (vertical) { x.font = 'bold 60px Arial, sans-serif'; [...str].forEach((ch, i) => x.fillText(ch, s / 2, 34 + i * (s - 40) / str.length)); } else { x.font = `bold ${Math.min(120, 420 / str.length)}px Arial, sans-serif`; x.fillText(str, s / 2, s / 2); } });
const sign = (x, y, z, w, h, str, col, o = {}) => {
  const g = new THREE.Group(); g.position.set(x, y, z); if (o.ry) g.rotation.y = o.ry; scene.add(g); add(g, box(w + 0.2, h + 0.2, 0.25), T(0x10111f)); const frame = add(g, box(w + 0.12, h + 0.12, 0.16), GL(col, 0.9), 0, 0, 0.06);
  add(g, box(w, h, 0.18), T(0x10111f), 0, 0, 0.08); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: text(str, '#ffffff', o.vertical), color: new THREE.Color(col).multiplyScalar(1.9), transparent: true })); p.position.z = 0.18; g.add(p);
  const l = new THREE.PointLight(col, o.power ?? 26, 12, 1.5); l.position.set(0, -h * 0.2, 1.6); g.add(l);
  const pud = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.2, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })); pud.position.set(x + (o.px || 0), 0.02, o.pz ?? 0.2); scene.add(pud);
  if (o.flicker) ticks.push((t) => { const on = Math.sin(t * o.flicker) > -0.86 && Math.sin(t * o.flicker * 2.7) > -0.95; p.visible = frame.visible = on; l.intensity = on ? (o.power ?? 26) : 2; pud.visible = on; }); return g;
};
sign(-13.5, 6.4, -7.3, 1.4, 6.2, 'HOTEL', 0xff4fb0, { vertical: true, flicker: 7 }); sign(-4.5, 4.4, -7.3, 6.2, 1.6, 'NOODLES', 0xffa53a, { pz: -1.2 }); sign(6.5, 5.6, -7.3, 4.6, 1.8, 'ARCADE', 0x6ff2e0, { flicker: 3.1, pz: -0.4 });
sign(14.6, 8.2, -7.3, 1.3, 5.4, 'CLINIC', 0x2f8a3a, { vertical: true, power: 14 }); sign(20.5, 4.6, -7.3, 4.4, 1.5, 'PAWN', 0xe03030, { power: 16 });
// hologram billboard on the tall tower
const holoT = canvasTex(256, (x, s) => { x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.arc(s / 2, 96, 56, 0, 6.3); x.stroke(); x.beginPath(); x.arc(s / 2, 96, 22, 0, 6.3); x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 44px Arial, sans-serif'; x.textAlign = 'center'; x.fillText('KESTREL', s / 2, 200); x.font = 'bold 20px Arial, sans-serif'; x.fillText('A SAFER TOMORROW', s / 2, 232); for (let y = 0; y < s; y += 6) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, y, s, 2); } });
const holo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: holoT, color: new THREE.Color(0x6ff2e0).multiplyScalar(1.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); holo.position.set(-4.5, 24, -7.2); scene.add(holo); const hl = new THREE.PointLight(0x6ff2e0, 60, 26, 1.4); hl.position.set(-4.5, 22, -4); scene.add(hl);
ticks.push((t) => { holo.material.opacity = 0.6 + 0.25 * Math.sin(t * 9) * Math.sin(t * 1.7); holo.material.map.offset.y = (Math.floor(t * 6) % 3) * 0.008; });

// ---------- shopfronts, stall, street furniture ----------
const noodle = new THREE.Group(); noodle.position.set(-4.5, 0.25, -6.6); scene.add(noodle); add(noodle, box(6.4, 0.2, 2.2), T(0x8a3a1a), 0, 2.9, 0.6).rotation.x = 0.18; add(noodle, box(5.6, 1.0, 0.5), T(0x3a1a10), 0, 0.5, 1.0); add(noodle, box(5.6, 0.1, 0.7), T(0xd9641a), 0, 1.05, 1.0); add(noodle, box(5.4, 1.6, 0.1), GL(0xffe08a, 1.1), 0, 1.9, -0.3);
for (let i = 0; i < 5; i++) { add(noodle, cyl(0.2, 0.2, 0.08, 8), T(0x5a6490), -2 + i, 0.5, 1.9); add(noodle, cyl(0.05, 0.05, 0.5, 6), T(0x262a4a), -2 + i, 0.25, 1.9); const lan = add(noodle, sph(0.24, 8, 6), GL(i % 2 ? 0xff4fb0 : 0xffa53a, 1.5), -2.4 + i * 1.2, 2.45, 1.5); ticks.push((t) => { lan.position.y = 2.45 + Math.sin(t * 2 + i) * 0.04; }); }
const nl = new THREE.PointLight(0xffa53a, 40, 10, 1.5); nl.position.set(-4.5, 2.2, -4.6); scene.add(nl);
for (const [x, col] of [[1.6, 0x6ff2e0], [2.7, 0xff4fb0], [10.2, 0xffa53a]]) { const v = add(scene, box(0.9, 1.9, 0.7), T(0x262a4a), x, 1.2, -6.9); add(v, box(0.7, 1.2, 0.05), GL(col, 1.4), 0, 0.2, 0.36); const l = new THREE.PointLight(col, 8, 5, 1.6); l.position.set(x, 1.3, -5.9); scene.add(l); }
const lamps = []; for (const [x, z, s] of [[-18, -3.9, 1], [-9, 5.1, -1], [3, -3.9, 1], [12, 5.1, -1], [22, -3.9, 1]]) { add(scene, box(0.18, 6, 0.18), T(0x1a1c33), x, 3.2, z); add(scene, box(0.14, 0.14, 2), T(0x1a1c33), x, 6.1, z + s); add(scene, box(0.5, 0.14, 0.7), GL(0xffe08a, 1.7), x, 6.0, z + s * 1.8); const l = new THREE.PointLight(0xffa53a, 34, 13, 1.5); l.position.set(x, 5.6, z + s * 1.8); scene.add(l); lamps.push(l); const b = beam(5.8, 2.6, 0xffa53a, 0.07); b.position.set(x, 5.95, z + s * 1.8); b.rotation.x = Math.PI / 2; scene.add(b); }
// steam vents
for (const [x, z] of [[-11, 2.9], [8.2, -2.6], [16, 3.4]]) { add(scene, box(1.0, 0.06, 0.7), T(0x10111f), x, 0.03, z); for (let i = 0; i < 5; i++) { const p = add(scene, sph(0.4, 7, 5), new THREE.MeshToonMaterial({ color: 0x8e9cc4, transparent: true, opacity: 0.5 }), x, 0, z, true); p.castShadow = false; ticks.push((t) => { const k = (t * 0.35 + i / 5) % 1; p.position.set(x + Math.sin(k * 5 + i) * 0.3 * k, 0.2 + k * 3.6, z); p.scale.setScalar(0.4 + k * 1.5); p.material.opacity = 0.55 * (1 - k); }); } }
// elevated rail with a passing train
const rail = new THREE.Group(); rail.position.set(0, 11.5, -1.8); scene.add(rail); add(rail, box(80, 0.6, 2.6), T(0x262a4a)); add(rail, box(80, 0.3, 0.3), T(0x3a3f66), 0, 0.45, -1.1); add(rail, box(80, 0.3, 0.3), T(0x3a3f66), 0, 0.45, 1.1); for (const x of [-22, -7.5, 9.5, 24]) { add(scene, box(1.1, 11.2, 1.1), T(0x1a1c33), x, 5.6, -3.6); add(scene, box(1.4, 0.8, 3.6), T(0x1a1c33), x, 10.9, -2.2); }
const train = new THREE.Group(); scene.add(train); for (let i = 0; i < 4; i++) { add(train, box(6.6, 2.2, 2.2), T(0x5a6490), i * 7, 0, 0); add(train, box(6.0, 0.7, 2.26), GL(0xffe08a, 1.3), i * 7, 0.3, 0); add(train, box(6.6, 0.25, 2.26), T(0xd9641a), i * 7, -0.75, 0); } const tl = new THREE.PointLight(0xffe08a, 30, 14, 1.5); train.add(tl); tl.position.set(10, -1, 2);
ticks.push((t) => { train.position.set(((t * 9) % 150) - 90, 13.15, -1.8); });
// flying cars
const flyer = (y, z, speed, col, phase) => { const g = new THREE.Group(); scene.add(g); add(g, box(3.4, 0.7, 1.6), T(col)); add(g, box(1.8, 0.6, 1.4), T(0x10111f), -0.2, 0.55, 0); for (const s of [-1, 1]) { add(g, box(0.9, 0.3, 0.5), T(0x3a3f66), s * 1.2, -0.1, 1.0); add(g, box(0.9, 0.3, 0.5), T(0x3a3f66), s * 1.2, -0.1, -1.0); }
  add(g, box(0.12, 0.2, 1.3), GL(speed > 0 ? 0xdfe8f5 : 0xe03030, 2), 1.72, 0, 0); add(g, box(0.12, 0.2, 1.3), GL(speed > 0 ? 0xe03030 : 0xdfe8f5, 2), -1.72, 0, 0); add(g, box(2.6, 0.08, 1.2), GL(0x6ff2e0, 1.4), 0, -0.4, 0); const l = new THREE.PointLight(0x6ff2e0, 16, 9, 1.5); l.position.y = -1; g.add(l);
  ticks.push((t) => { const x = (((t * speed + phase) % 110) + 110) % 110 - 55; g.position.set(x, y + Math.sin(t * 1.4 + phase) * 0.25, z); g.rotation.z = Math.sin(t * 1.1 + phase) * 0.04; }); };
flyer(8.2, 2.2, 11, 0x3a3f66, 0); flyer(16.5, -0.5, -15, 0x5a1f66, 40); flyer(21, 3.5, 8, 0x145a66, 70);
// police cruiser, parked, bar flashing
const cop = new THREE.Group(); cop.position.set(13.2, 0, 2.6); cop.rotation.y = 0.12; scene.add(cop); add(cop, box(4.2, 0.8, 1.9), T(0x10111f), 0, 0.75, 0); add(cop, box(2.2, 0.7, 1.7), T(0x262a4a), -0.2, 1.45, 0); add(cop, box(4.24, 0.22, 1.94), T(0xdfe8f5), 0, 0.72, 0); for (const [x, z] of [[1.3, -0.95], [1.3, 0.95], [-1.3, -0.95], [-1.3, 0.95]]) add(cop, cyl(0.4, 0.4, 0.3, 10), T(0x07070f), x, 0.4, z).rotation.x = Math.PI / 2;
const barR = add(cop, box(0.5, 0.2, 0.5), GL(0xe03030, 2.2), -0.2, 1.92, -0.45), barB = add(cop, box(0.5, 0.2, 0.5), GL(0x1fa3a8, 2.2), -0.2, 1.92, 0.45), cl = new THREE.PointLight(0xe03030, 30, 11, 1.5); cl.position.set(0, 2.4, 0); cop.add(cl);
ticks.push((t) => { const a = Math.floor(t * 5) % 2 === 0; barR.visible = a; barB.visible = !a; cl.color.setHex(a ? 0xe03030 : 0x1fa3a8); });
for (const s of [-1, 1]) { add(cop, box(0.08, 0.2, 0.3), GL(0xffe08a, 1.8), 2.12, 0.8, s * 0.6); const b = beam(6, 1.3, 0xffe08a, 0.08); b.position.set(2.2, 0.8, s * 0.6); b.rotation.y = Math.PI / 2; cop.add(b); }

// ---------- people ----------
const B = { head: 1.25, limb: 1.3, sh: 0.215, chest: 0.2, waist: 0.16, hip: 0.17, depth: 0.7 }, coats = [0x262a4a, 0x5a1f66, 0x145a66, 0x8a3a1a, 0x3a3f66, 0x10111f, 0xd9641a];
const person = (x, z, yaw, o = {}) => { const col = o.coat ?? coats[(Math.random() * coats.length) | 0], h = human(C, { x, z, yaw, build: B, stance: o.stance || 'stand', noHead: true, mats: { skin: T(0xffa53a), top: T(col), pants: T(0x1a1c33), boot: T(0x07070f), glove: T(0xffa53a) }, fkR: o.umbrella ? [-1.5, -1.3] : [0.15, -0.3], fkL: [0.1, -0.25] });
  add(h.head, sph(0.11, 10, 8), T(0xd9641a)); add(h.head, sph(0.118, 10, 8), T(o.hat ?? 0x10111f), 0, 0.05, -0.01).scale.set(1, 0.8, 1.05); add(h.spine, new THREE.CylinderGeometry(0.2, 0.3, 0.75, 8), T(col), 0, -0.15, 0);
  if (o.umbrella) { const u = new THREE.Group(); u.position.set(-0.2, 0.95, 0.25); h.spine.add(u); add(u, cyl(0.02, 0.02, 1.0, 5), T(0x8e9cc4), 0, -0.3, 0); add(u, new THREE.ConeGeometry(0.85, 0.32, 8), T(o.umbrella), 0, 0.3, 0); if (o.rim) add(u, new THREE.TorusGeometry(0.85, 0.03, 4, 8).rotateX(Math.PI / 2), GL(o.rim, 1.8), 0, 0.14, 0); }
  if (o.walk) { const x0 = x; ticks.push((t) => { const span = 44, p = (((x0 + 22 + t * o.walk) % span) + span) % span - 22; h.root.position.x = p; h.root.position.y = Math.abs(Math.sin(t * 7 + x0)) * 0.05; h.legL.th.rotation.x = Math.sin(t * 7 + x0) * 0.6; h.legR.th.rotation.x = -Math.sin(t * 7 + x0) * 0.6; }); }
  return h; };
person(-12, 5.4, Math.PI / 2, { umbrella: 0x10111f, rim: 0xff4fb0, walk: 1.3 }); person(-2, 6.2, Math.PI / 2, { umbrella: 0x5a1f66, walk: 1.0 }); person(8, 5.6, -Math.PI / 2, { umbrella: 0x145a66, rim: 0x6ff2e0, walk: -1.2 }); person(17, 6.6, -Math.PI / 2, { umbrella: 0x10111f, walk: -0.9 });
person(-15, -4.6, Math.PI / 2, { umbrella: 0x3a1a10, walk: 1.1 }); person(20, -4.9, -Math.PI / 2, { umbrella: 0x262a4a, rim: 0xffa53a, walk: -1.4 });
person(-5.6, -4.9, Math.PI, { coat: 0x8a3a1a }); person(-3.4, -4.8, Math.PI, { coat: 0x262a4a, hat: 0xd9641a }); person(-4.6, -6.2, 0, { coat: 0xdfe8f5, hat: 0xdfe8f5 });
person(3.6, -4.3, 0.6, { coat: 0x3a1a10, hat: 0x3a1a10, umbrella: null }); person(11.6, 3.6, 2.2, { coat: 0x10111f, hat: 0x3a3f66 });

// ---------- light, camera, look ----------
scene.add(new THREE.HemisphereLight(0x5a6490, 0x1a1c33, 2.5));
const moon = new THREE.DirectionalLight(0x8e9cc4, 1.1); moon.position.set(14, 30, 12); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); const sc = moon.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -30; sc.far = 110; moon.shadow.bias = -0.001; moon.shadow.normalBias = 0.06; scene.add(moon);
const target = new THREE.Vector3(1, 7.5, 0), camera = isoCamera(27, target);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace;
const look = createPixelLook(renderer, scene, camera, { palette: PALETTES.neonCity, lines: 230, dither: 0.05, saturation: 1.2, contrast: 1.14 });
const controls = new OrbitControls(camera, $('c')); controls.target.copy(target); controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.minPolarAngle = 0.75; controls.maxPolarAngle = 1.2; controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = -0.2;
const fall = rain(scene, { count: 700, area: [60, 30, 26], color: 0x5a6490 });
const resize = () => look.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); addEventListener('resize', resize); resize();
const LINES = [150, 230, 320]; let li = 1; $('res')?.addEventListener('click', () => { li = (li + 1) % 3; look.setLines(LINES[li]); $('res').textContent = `Resolution: ${LINES[li]} lines`; });
let pi = 0; const PN = ['neonCity', 'nightDock']; $('pal')?.addEventListener('click', () => { pi = (pi + 1) % 2; look.setPalette(PALETTES[PN[pi]]); $('pal').textContent = `Palette: ${pi ? 'night dock' : 'neon city'}`; });
const t0 = performance.now(); (function frame() { requestAnimationFrame(frame); const t = (performance.now() - t0) / 1000; for (const f of ticks) f(t); fall(t); lamps[2].intensity = 34 * (Math.sin(t * 23) > 0.92 ? 0.3 : 1); controls.update(); try { look.render(); } catch (e) { $('err').textContent = String(e.stack || e); } })();
window.__city = { look, scene, camera };
