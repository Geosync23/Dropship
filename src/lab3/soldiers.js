// Soldier design round 2: studio line-up in the "tactical realism" look. Drag to orbit, buttons to inspect each figure.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { soldier, carbine, loft, rb, cyl, sph, canvasTex, rnd } from './body.js';
import { finishPass } from '../lab2/post.js';
import { sculpt } from '../lab4/sdf.js';

const $ = (id) => document.getElementById(id);
const VIEWS = [
  { name: 'Line-up', x: 0, d: 7.4, y: 0.98, text: 'Round 3. Each body is now one sculpted surface: chest, shoulders, arms and legs blend into each other like clay, with cloth wrinkles, instead of being assembled from separate shapes. Darker kit, heavier stances, harder rim light. Drag to orbit, pinch or scroll to zoom.' },
  { name: 'Game distance', x: 0, d: 13, y: 0.6, text: 'Roughly how they read from the gameplay camera, where silhouette, posture and contrast matter more than detail.' },
  { name: 'Assaulter', x: -1.95, d: 4.6, y: 0.98, text: 'Assaulter — your trooper. High-cut helmet with stowed night-vision, headset and boom mic, balaclava, plate carrier with three rifle magazines, radio and hydration tube, battle belt with drop-leg pistol, knee pads, suppressed carbine with optic, laser and weapon light.' },
  { name: 'Breacher', x: -0.65, d: 4.6, y: 0.98, text: 'Breacher — heavier build. Helmet with mandible guard and raised ballistic visor, shoulder and groin armour, collar, breaching bar across the back, shotgun shells on the carrier. A squad-mate silhouette that reads differently at a glance.' },
  { name: 'Marksman', x: 0.65, d: 4.2, y: 0.75, text: 'Marksman — lighter kit. Boonie hat, face wrap and neck scarf, slim chest rig, kneeling brace. Longer barrel and a scope instead of a red dot.' },
  { name: 'Hostile', x: 1.95, d: 4.6, y: 0.98, text: 'Hostile — hired muscle, not military. Beanie and bare face, bomber jacket, jeans, a cheap chest rig with curved magazines, wooden-furniture rifle held low. Dark civilian colours against the squad’s camouflage.' },
];
let renderer, scene, camera, controls, composer, fin, goal = null;

function build() {
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0f12); scene.fog = new THREE.Fog(0x0d0f12, 14, 30);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); return me; };
  const S = (color, rough = 0.85, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.35, ...o });
  // --- textures: camouflage, cloth folds, webbing, wear
  const camoT = canvasTex(512, (x, s) => { x.fillStyle = '#3f4031'; x.fillRect(0, 0, s, s); const blob = (col, n, r0, r1) => { for (let i = 0; i < n; i++) { x.fillStyle = col; x.beginPath(); let cx = Math.random() * s, cy = Math.random() * s; x.moveTo(cx, cy); for (let k = 0; k < 6; k++) x.bezierCurveTo(cx + rnd(-r1, r1), cy + rnd(-r1, r1), cx + rnd(-r1, r1), cy + rnd(-r1, r1), cx + rnd(-r0, r0), cy + rnd(-r0, r0)); x.fill(); } };
    blob('#2c3024', 40, 14, 50); blob('#55533f', 30, 12, 40); blob('#1d1e18', 26, 8, 30); blob('#6a6650', 10, 6, 18); blob('#3a2f22', 14, 6, 20); for (let i = 0; i < 6000; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`; x.fillRect(Math.random() * s, Math.random() * s, 1.5, 1.5); } }, 2);
  const folds = canvasTex(512, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { const g = x.createLinearGradient(0, 0, rnd(20, 60), rnd(10, 40)); const d = Math.random() < 0.5; g.addColorStop(0, 'rgba(128,128,128,0)'); g.addColorStop(0.5, d ? 'rgba(30,30,30,0.5)' : 'rgba(235,235,235,0.5)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.save(); x.translate(Math.random() * s, Math.random() * s); x.rotate(rnd(-0.9, 0.9)); x.fillStyle = g; x.fillRect(-60, -6, 140, rnd(8, 22)); x.restore(); }
    for (let i = 0; i < s; i += 3) { x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(i, 0, 1, s); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, i, s, 1); } }, 2, false);
  const web = canvasTex(256, (x, s) => { x.fillStyle = '#7d7d7d'; x.fillRect(0, 0, s, s); for (let r = 0; r < 8; r++) { x.fillStyle = '#b4b4b4'; x.fillRect(0, r * 32 + 4, s, 18); x.fillStyle = '#3c3c3c'; x.fillRect(0, r * 32 + 22, s, 3); for (let c = 0; c < 8; c++) { x.fillStyle = '#4a4a4a'; x.fillRect(c * 32 + 2, r * 32 + 4, 3, 18); } } for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? 255 : 0},128,128,0.08)`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); } }, 3, false);
  const scuff = canvasTex(256, (x, s) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, s, s); for (let i = 0; i < 7000; i++) { const v = rnd(50, 230) | 0; x.fillStyle = `rgba(${v},${v},${v},0.4)`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); } for (let i = 0; i < 50; i++) { x.strokeStyle = 'rgba(230,230,230,0.35)'; x.beginPath(); const a = Math.random() * s, b = Math.random() * s; x.moveTo(a, b); x.lineTo(a + rnd(-30, 30), b + rnd(-30, 30)); x.stroke(); } }, 1, false);
  const denim = canvasTex(256, (x, s) => { x.fillStyle = '#27303f'; x.fillRect(0, 0, s, s); for (let i = -s; i < s; i += 3) { x.strokeStyle = 'rgba(160,180,210,0.14)'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke(); } for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(0, 0, 1, 0, 0, 50); g.addColorStop(0, 'rgba(150,170,200,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(Math.random() * s, Math.random() * s); x.fillStyle = g; x.fillRect(-50, -50, 100, 100); x.restore(); } }, 3);
  const cloth = (color, map) => S(map ? 0xffffff : color, 0.94, 0, { map: map || null, bumpMap: folds, bumpScale: 1.1 });
  const M = { skin: S(0xb98a66, 0.58), eye: S(0x16110d, 0.3), head: S(0x191a1d, 0.96, 0, { bumpMap: folds, bumpScale: 0.5 }), neck: S(0x191a1d, 0.96), top: cloth(0, camoT), sleeve: cloth(0, camoT), pants: cloth(0, camoT), boot: S(0x2a231c, 0.7, 0, { bumpMap: scuff, bumpScale: 0.4 }), sole: S(0x141414, 0.9), glove: S(0x1c1d1b, 0.8, 0, { bumpMap: folds, bumpScale: 0.4 }), cuff: S(0x23251f, 0.9),
    carrier: S(0x23261e, 0.95, 0, { bumpMap: web, bumpScale: 1.3 }), nylon: S(0x1f221b, 0.95, 0, { bumpMap: folds, bumpScale: 0.6 }), kit: S(0x1a1b1d, 0.78, 0.1, { roughnessMap: scuff }), helmet: S(0x2a2d24, 0.8, 0, { roughnessMap: scuff, bumpMap: scuff, bumpScale: 0.15 }), strap: S(0x25261f, 0.9), glass: new THREE.MeshPhysicalMaterial({ color: 0x1a2227, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55, envMapIntensity: 1 }), visor: new THREE.MeshPhysicalMaterial({ color: 0x9fb4bd, roughness: 0.05, transparent: true, opacity: 0.28, envMapIntensity: 1.2, side: THREE.DoubleSide }),
    flag: S(0x6a1d18, 0.9), tan: S(0x8a7a5a, 0.9, 0, { bumpMap: web, bumpScale: 1 }), brass: S(0xb88a2c, 0.35, 0.9), red: S(0x9a2a1e, 0.6) };
  const GM = { metal: S(0x1b1c1f, 0.42, 0.8, { roughnessMap: scuff }), dark: S(0x101113, 0.55, 0.5), furn: S(0x48432f, 0.7, 0.05, { roughnessMap: scuff }), mag: S(0x26272a, 0.55, 0.3), lens: S(0x1a0505, 0.1, 0.4, { emissive: 0xff2010, emissiveIntensity: 2.5 }), lamp: S(0x0c0c0c, 0.1, 0.4, { emissive: 0xdfeaff, emissiveIntensity: 1.5 }), laser: S(0, 0.3, 0, { emissive: 0x30ff60, emissiveIntensity: 3 }) };
  const tube = (parent, pts, r, mat) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, r, 6), mat);
  const band = (parent, y0, y1, rx, rz, mat, oz = 0) => add(parent, loft([[y0, rx, rz, 0, oz], [(y0 + y1) / 2, rx * 1.01, rz * 1.01, 0, oz], [y1, rx, rz, 0, oz]], 22), mat);

  // --- headgear
  const helmet = (h, o = {}) => { const hd = h.head;
    add(hd, loft([[-0.004, 0.091, 0.108, 0, -0.01], [0.04, 0.094, 0.112, 0, -0.01], [0.09, 0.085, 0.102, 0, -0.01], [0.126, 0.06, 0.074, 0, -0.01], [0.148, 0.018, 0.026, 0, -0.01]], 24), M.helmet);
    add(hd, rb(0.15, 0.05, 0.03, 0.012), M.helmet, 0, -0.022, -0.105); for (const s of [-1, 1]) { add(hd, rb(0.012, 0.024, 0.12, 0.004), M.kit, s * 0.094, 0.014, -0.008); add(hd, rb(0.03, 0.068, 0.054, 0.014), M.kit, s * 0.09, -0.02, 0.0); add(hd, rb(0.008, 0.02, 0.05, 0.003), M.kit, s * 0.106, -0.02, 0.0); add(hd, rb(0.005, 0.115, 0.012, 0.002), M.strap, s * 0.07, -0.068, 0.034).rotation.z = s * 0.2; }
    add(hd, rb(0.05, 0.022, 0.034, 0.008), M.strap, 0, -0.124, 0.04); add(hd, rb(0.044, 0.04, 0.016, 0.005), M.kit, 0, 0.078, 0.1); add(hd, rb(0.09, 0.05, 0.03, 0.01), M.nylon, 0, 0.03, -0.122); add(hd, rb(0.06, 0.003, 0.05, 0.001), M.strap, 0, 0.146, -0.012); add(hd, rb(0.022, 0.016, 0.03, 0.004), M.kit, 0.05, 0.132, -0.06);
    tube(hd, [[-0.09, -0.045, 0.02], [-0.085, -0.07, 0.06], [-0.05, -0.078, 0.09]], 0.0035, M.kit); add(hd, sph(0.011, 8, 6), M.kit, -0.045, -0.078, 0.094);
    if (o.nvg) { add(hd, rb(0.022, 0.05, 0.022, 0.005), M.kit, 0, 0.118, 0.108).rotation.x = -0.5; for (const s of [-1, 1]) { const t = add(hd, cyl(0.019, 0.017, 0.095, 12), M.kit, s * 0.026, 0.158, 0.098); t.rotation.x = 0.35; add(t, cyl(0.016, 0.016, 0.004, 12), S(0x0a2a1c, 0.08, 0.5), 0, 0.05, 0); } }
    if (o.guard) { add(hd, loft([[-0.13, 0.05, 0.055, 0, 0.04], [-0.09, 0.078, 0.07, 0, 0.03], [-0.05, 0.088, 0.06, 0, 0.03]], 18), M.kit); const v = add(hd, new THREE.CylinderGeometry(0.11, 0.11, 0.1, 20, 1, true, -1.0, 2.0), M.visor, 0, 0.115, 0.0); v.rotation.x = -0.35; add(hd, rb(0.2, 0.014, 0.02, 0.004), M.kit, 0, 0.075, 0.1); }
    if (o.glasses) { add(hd, rb(0.14, 0.036, 0.012, 0.005), M.glass, 0, 0.01, 0.093); for (const s of [-1, 1]) add(hd, rb(0.004, 0.01, 0.09, 0.002), M.kit, s * 0.072, 0.012, 0.05); }
  };
  const eyesStrip = (h) => { add(h.head, rb(0.118, 0.03, 0.02, 0.008), M.skin, 0, 0.008, 0.083); for (const s of [-1, 1]) add(h.head, sph(0.009, 8, 6), M.eye, s * 0.03, 0.008, 0.092); };
  // --- load-bearing kit
  const carrier = (h, o = {}) => { const sp = h.spine, K = o.bulk || 1;
    const f = add(sp, rb(0.3 * K, 0.33, 0.06, 0.028), M.carrier, 0, 0.3, 0.128 * K); f.rotation.x = -0.05; add(sp, rb(0.3 * K, 0.36, 0.06, 0.028), M.carrier, 0, 0.3, -0.125 * K); band(sp, 0.16, 0.3, 0.19 * K, 0.135 * K, M.carrier, 0.008);
    for (const s of [-1, 1]) { const st = add(sp, rb(0.062, 0.028, 0.27, 0.01), M.nylon, s * 0.11, 0.492, 0.0); st.rotation.x = 0.05; add(sp, rb(0.07, 0.034, 0.1, 0.012), M.nylon, s * 0.11, 0.505, 0.02); }
    if (o.shells) { for (let i = 0; i < 12; i++) add(sp, cyl(0.011, 0.011, 0.06, 8), M.red, -0.115 + (i % 6) * 0.046, 0.25 + ((i / 6) | 0) * 0.075, 0.172); add(sp, rb(0.3, 0.02, 0.012, 0.004), M.strap, 0, 0.24, 0.17); add(sp, rb(0.3, 0.02, 0.012, 0.004), M.strap, 0, 0.315, 0.17); }
    else for (const px of [-0.095, 0, 0.095]) { add(sp, rb(0.078, 0.14, 0.05, 0.012), M.nylon, px, 0.255, 0.178); add(sp, rb(0.06, 0.06, 0.03, 0.006), GM.mag, px, 0.345, 0.176); add(sp, rb(0.012, 0.11, 0.006, 0.002), M.strap, px, 0.3, 0.206); add(sp, rb(0.03, 0.012, 0.02, 0.003), M.strap, px, 0.385, 0.19); }
    add(sp, rb(0.17, 0.075, 0.03, 0.01), M.nylon, 0, 0.425, 0.162); add(sp, rb(0.07, 0.04, 0.004, 0.001), M.flag, 0.04, 0.43, 0.179); add(sp, rb(0.03, 0.03, 0.02, 0.006), M.kit, -0.11, 0.44, 0.15);
    add(sp, rb(0.07, 0.16, 0.05, 0.012), M.kit, 0.2 * K, 0.27, -0.02); add(sp, cyl(0.0045, 0.003, 0.34, 6), M.kit, 0.21 * K, 0.52, -0.03).rotation.z = -0.12; add(sp, rb(0.075, 0.12, 0.09, 0.02), M.nylon, -0.2 * K, 0.24, 0.0);
    add(sp, rb(0.22, 0.3, 0.07, 0.03), M.nylon, 0, 0.3, -0.19 * K); add(sp, rb(0.09, 0.02, 0.03, 0.006), M.strap, 0, 0.495, -0.14); add(sp, rb(0.1, 0.035, 0.004, 0.001), M.strap, 0, 0.4, -0.227 * K);
    tube(sp, [[0.06, 0.44, -0.21 * K], [0.1, 0.53, -0.1], [0.11, 0.535, 0.06], [0.09, 0.44, 0.15]], 0.006, M.kit);
    if (o.heavy) { for (const s of [-1, 1]) add(sp, loft([[0.5, 0.05, 0.075], [0.44, 0.085, 0.1], [0.34, 0.09, 0.09]], 14), M.carrier, s * 0.215 * K, 0, 0).rotation.z = s * -0.25; band(sp, 0.5, 0.56, 0.1, 0.095, M.carrier, -0.004); add(h.hips, rb(0.2, 0.2, 0.03, 0.02), M.carrier, 0, -0.08, 0.115).rotation.x = 0.15; }
  };
  const belt = (h, o = {}) => { const hp = h.hips; band(hp, 0.02, 0.085, 0.176, 0.128, M.kit, 0.002); add(hp, rb(0.05, 0.05, 0.012, 0.006), M.strap, 0, 0.052, 0.128);
    for (const px of [0.12, 0.165]) add(hp, rb(0.038, 0.095, 0.03, 0.008), M.nylon, px, 0.03, 0.085 - (px - 0.12) * 1.1); add(hp, rb(0.12, 0.13, 0.06, 0.03), M.nylon, 0.12, -0.02, -0.11); add(hp, rb(0.1, 0.09, 0.05, 0.015), M.red, -0.05, 0.03, -0.14);
    const th = h.legR.th; add(th, rb(0.05, 0.19, 0.11, 0.015), M.kit, -0.1, -0.2, 0.01); add(th, rb(0.03, 0.09, 0.035, 0.006), GM.metal, -0.115, -0.095, 0.03); add(th, rb(0.028, 0.03, 0.13, 0.006), GM.metal, -0.112, -0.14, 0.015); band(th, -0.2, -0.17, 0.092, 0.1, M.strap, 0.004); band(th, -0.3, -0.27, 0.082, 0.09, M.strap, 0.004); add(th, rb(0.02, 0.2, 0.03, 0.004), M.strap, -0.1, -0.05, 0.0);
  };
  const legs = (h, o = {}) => { for (const [l, sg] of [[h.legL, 1], [h.legR, -1]]) {
      if (!(o.noLeftPocket && sg < 0)) add(l.th, rb(0.02, 0.17, 0.13, 0.012), M.pants, sg * 0.092, -0.24, 0.0); add(l.th, rb(0.022, 0.05, 0.13, 0.006), M.pants, sg * 0.094, -0.17, 0.0);
      if (o.pads !== false) { add(l.sh, loft([[0.06, 0.05, 0.03, 0, 0.05], [0.0, 0.066, 0.04, 0, 0.052], [-0.07, 0.056, 0.03, 0, 0.045]], 14), M.kit); band(l.sh, 0.03, 0.055, 0.07, 0.076, M.strap); band(l.sh, -0.075, -0.05, 0.068, 0.076, M.strap, -0.006); }
      for (let i = 0; i < 4; i++) add(l.ft, rb(0.06, 0.006, 0.01, 0.002), M.sole, 0, 0.1 - i * 0.03, 0.054); band(l.ft, 0.1, 0.13, 0.057, 0.061, M.pants);
    } };
  const sling = (h) => tube(h.spine, [[-0.13, 0.42, 0.13], [-0.02, 0.5, 0.14], [0.13, 0.52, 0.03], [0.16, 0.42, -0.1], [0.02, 0.26, -0.17], [-0.16, 0.24, -0.06], [-0.19, 0.3, 0.08], [-0.14, 0.4, 0.12]], 0.007, M.strap);

  const holder = new THREE.Group(); scene.add(holder);
  // the skeleton is posed first (no meshes), the body is sculpted over it as one surface, then hard kit is mounted on the bones
  const ghost = () => new THREE.Object3D();
  const mk = (o) => { const h = soldier(ghost, { parent: holder, mats: M, ...o }), m = o.mats || M; if (o.gun) { o.gun.group.traverse((c) => { c.castShadow = c.receiveShadow = true; }); }
    sculpt(h, { top: m.top, head: m.head, skin: m.skin, boot: m.boot, glove: m.glove }, { bulk: (o.bulk || 1) * 1.04, brow: o.brow }); for (const l of [h.legL, h.legR]) add(l.ft, rb(0.108, 0.026, 0.29, 0.01), M.sole, 0, -0.092, 0.058); return h; };
  // 1 Assaulter
  const a = mk({ x: -1.95, yaw: 0.25, stance: 'combat', gun: carbine(add, GM), gunPitch: 0.2, gunYaw: 0.22, pose: { look: -0.2, spine: 0.2, tL: -0.36, kL: 0.55, tR: 0.26, kR: 0.5, splay: 0.09 } }); eyesStrip(a); helmet(a, { nvg: true, glasses: true }); carrier(a); belt(a); legs(a); sling(a); add(a.armL.up, rb(0.004, 0.05, 0.075, 0.001), M.flag, 0.064, -0.1, 0);
  // 2 Breacher
  const bM = { ...M }; const b = mk({ x: -0.65, yaw: -0.1, stance: 'ready', bulk: 1.12, mats: bM, pose: { splay: 0.1 }, gun: carbine(add, { ...GM, furn: S(0x2a2b2d, 0.6, 0.2) }, { suppressor: false, optic: false }), gunPitch: 0.12, gunYaw: 0.16, pose: { look: 0.2 } }); eyesStrip(b); helmet(b, { guard: true }); carrier(b, { bulk: 1.1, shells: true, heavy: true }); belt(b); legs(b);
  const bar = new THREE.Group(); bar.position.set(0.05, 0.36, -0.25); bar.rotation.z = 0.5; b.spine.add(bar); add(bar, cyl(0.013, 0.013, 0.8, 8), GM.metal); add(bar, rb(0.02, 0.1, 0.07, 0.006), GM.metal, 0, 0.42, 0.02); add(bar, rb(0.02, 0.03, 0.13, 0.004), GM.metal, 0, -0.4, 0.03);
  // 3 Marksman
  const mMats = { ...M, head: S(0x5a5a46, 0.96, 0, { bumpMap: folds, bumpScale: 0.6 }), neck: S(0x5a5a46, 0.96) };
  const m = mk({ x: 0.65, yaw: 0.15, stance: 'kneel', mats: mMats, gun: carbine(add, GM, { light: false }), gunPitch: -0.04 }); eyesStrip(m);
  add(m.head, loft([[0.045, 0.09, 0.105, 0, -0.006], [0.1, 0.082, 0.096, 0, -0.006], [0.128, 0.05, 0.062, 0, -0.006]], 20), M.helmet); const brim = add(m.head, loft([[0.04, 0.16, 0.17, 0, -0.004], [0.052, 0.155, 0.165, 0, -0.004]], 24), M.helmet); brim.rotation.x = 0.08; band(m.neck, -0.03, 0.07, 0.085, 0.09, S(0x6a6a52, 0.96, 0, { bumpMap: folds, bumpScale: 1.2 }), 0.01);
  for (const s of [-1, 1]) add(m.head, rb(0.03, 0.066, 0.054, 0.014), M.kit, s * 0.088, -0.02, 0);
  add(m.spine, rb(0.3, 0.17, 0.05, 0.02), M.tan, 0, 0.27, 0.125); for (const px of [-0.09, 0, 0.09]) add(m.spine, rb(0.07, 0.13, 0.04, 0.01), M.tan, px, 0.27, 0.165); for (const s of [-1, 1]) add(m.spine, rb(0.035, 0.02, 0.28, 0.006), M.tan, s * 0.1, 0.49, 0); belt(m); legs(m);
  add(m.gun.group, cyl(0.024, 0.02, 0.3, 14), GM.dark, 0, 0.12, 0.38).rotation.x = Math.PI / 2; add(m.gun.group, cyl(0.03, 0.026, 0.06, 14), GM.dark, 0, 0.12, 0.55).rotation.x = Math.PI / 2; add(m.gun.group, cyl(0.011, 0.011, 0.26, 8), GM.metal, 0, 0.02, 1.2).rotation.x = Math.PI / 2;
  // 4 Hostile
  const hM = { ...M, head: M.skin, neck: M.skin, skin: S(0x9a6a48, 0.6), top: cloth(0x23252a), sleeve: cloth(0x23252a), pants: S(0xffffff, 0.9, 0, { map: denim, bumpMap: folds, bumpScale: 0.8 }), boot: S(0x2c2622, 0.8), glove: S(0x9a6a48, 0.6), cuff: S(0x3a3a3c, 0.9) }; hM.head = hM.skin; hM.neck = hM.skin;
  const t = mk({ x: 1.95, yaw: -0.3, stance: 'stand', bulk: 1.06, mats: hM, gun: carbine(add, { ...GM, furn: S(0x6a4426, 0.55, 0.05, { roughnessMap: scuff }), mag: S(0x2a2520, 0.5, 0.5) }, { suppressor: false, optic: false, light: false }), gunPitch: 0.45, gunYaw: 0.4, pose: { look: 0.3 } });
  add(t.head, loft([[0.02, 0.082, 0.097, 0, -0.004], [0.07, 0.08, 0.094, 0, -0.006], [0.115, 0.058, 0.07, 0, -0.008], [0.135, 0.02, 0.03, 0, -0.008]], 20), S(0x2f3338, 0.96, 0, { bumpMap: folds, bumpScale: 1 })); band(t.head, 0.012, 0.045, 0.085, 0.1, S(0x262a2e, 0.96), -0.004);
  add(t.head, loft([[-0.118, 0.042, 0.044, 0, 0.034], [-0.085, 0.062, 0.068, 0, 0.02], [-0.045, 0.074, 0.084, 0, 0.01]], 18), S(0x5a4030, 0.8)); for (const s of [-1, 1]) add(t.head, rb(0.03, 0.007, 0.012, 0.002), S(0x2a1c14, 0.9), s * 0.031, 0.03, 0.084).rotation.z = s * -0.18;
  band(t.spine, -0.02, 0.05, 0.168, 0.118, S(0x34363a, 0.9, 0, { bumpMap: web, bumpScale: 0.6 }), 0.004); band(t.spine, 0.49, 0.545, 0.085, 0.08, S(0x34363a, 0.9), -0.006);
  add(t.spine, rb(0.3, 0.16, 0.045, 0.02), M.tan, 0, 0.25, 0.128); for (const px of [-0.1, 0, 0.1]) { const mg = add(t.spine, rb(0.066, 0.17, 0.04, 0.012), M.tan, px, 0.255, 0.165); mg.rotation.z = 0.06; add(t.spine, rb(0.05, 0.05, 0.03, 0.006), S(0x2a2520, 0.5, 0.5), px + 0.005, 0.355, 0.165); } for (const s of [-1, 1]) add(t.spine, rb(0.035, 0.02, 0.28, 0.006), M.tan, s * 0.1, 0.495, 0);
  legs(t, { pads: false }); band(t.hips, 0.03, 0.075, 0.17, 0.124, S(0x2a2018, 0.7), 0.004);

  // --- studio
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48).rotateX(-Math.PI / 2), S(0x24272b, 0.72, 0, { roughnessMap: scuff, envMapIntensity: 0.2 })); floor.receiveShadow = true; scene.add(floor);
  for (const [x, lbl] of [[-1.95, 'ASSAULTER'], [-0.65, 'BREACHER'], [0.65, 'MARKSMAN'], [1.95, 'HOSTILE']]) { const tx = canvasTex(256, (c, s) => { c.clearRect(0, 0, s, s); c.fillStyle = lbl === 'HOSTILE' ? '#ff6a4a' : '#d9641a'; c.fillRect(20, 112, 216, 5); c.fillStyle = '#e8e6df'; c.font = 'bold 34px Arial Narrow, Arial'; c.textAlign = 'center'; c.fillText(lbl, 128, 100); }); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); p.position.set(x, 0.006, 0.95); scene.add(p); }
  scene.add(new THREE.HemisphereLight(0x45566a, 0x0c0a09, 0.4));
  const key = new THREE.DirectionalLight(0xffe2c0, 2.9); key.position.set(-4.5, 6.5, 6); key.target.position.set(0, 0.9, 0); scene.add(key, key.target); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); const kc = key.shadow.camera; kc.left = -4.5; kc.right = 4.5; kc.top = 3.5; kc.bottom = -2.5; kc.near = 1; kc.far = 24; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.01; key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight(0x8fb8ff, 3.4); rim.position.set(5, 5, -7); scene.add(rim); const fill = new THREE.DirectionalLight(0xffd9b0, 0.5); fill.position.set(5, 2, 6); scene.add(fill);
  camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.2, 80); camera.position.set(1.2, 1.9, 7.3);
  composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); const ao = new GTAOPass(scene, camera, 4, 4); ao.blendIntensity = 1; ao.updateGtaoMaterial({ radius: 0.16, distanceExponent: 1.4, thickness: 1.1, scale: 1.3, samples: 16 }); composer.addPass(ao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.15, 0.4, 0.98)); composer.addPass(new OutputPass()); fin = finishPass({ sat: 0.86, con: 1.2, low: [0.86, 0.97, 1.08], high: [1.06, 1.0, 0.92], vig: 1.1, grain: 0.04 }); composer.addPass(fin);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
}
function view(i) { const v = VIEWS[i]; goal = { t: new THREE.Vector3(v.x, v.y, 0), d: v.d }; $('name').textContent = i ? v.name : 'Soldier design · round 3'; $('desc').textContent = v.text; $('cost').textContent = i ? 'Drag to orbit · pinch or scroll to zoom' : 'Tactical realism · drag to orbit'; [...$('tabs').children].forEach((b, k) => b.classList.toggle('on', k === i)); controls.autoRotate = i === 0; const dir = i === 1 ? new THREE.Vector3(-0.35, 0.95, 0.9) : new THREE.Vector3(i ? 0.3 : 0.16, 0.14, 1); camera.position.copy(goal.t).add(dir.normalize().multiplyScalar(v.d)); controls.target.copy(goal.t); }
function resize() { const pr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); fin.uniforms.uRes.value.set(innerWidth * pr, innerHeight * pr); }
function frame() { requestAnimationFrame(frame);
  if (goal) { controls.target.lerp(goal.t, 0.08); const dir = camera.position.clone().sub(controls.target), d = dir.length(); dir.multiplyScalar((d + (goal.d - d) * 0.08) / d); camera.position.copy(controls.target).add(dir); if (Math.abs(d - goal.d) < 0.02 && controls.target.distanceTo(goal.t) < 0.01) goal = null; }
  controls.update(); fin.uniforms.uTime.value = performance.now() / 1000; try { composer.render(); } catch (e) { $('err').textContent = 'Render error: ' + (e.stack || e); } }
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  build(); controls = new OrbitControls(camera, $('c')); controls.target.set(0, 0.98, 0); controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 1.2; controls.maxDistance = 12; controls.maxPolarAngle = 1.55; controls.autoRotateSpeed = 0.6; controls.addEventListener('start', () => { goal = null; controls.autoRotate = false; });
  VIEWS.forEach((v, i) => { const b = document.createElement('button'); b.textContent = v.name; b.addEventListener('click', () => view(i)); $('tabs').appendChild(b); });
  addEventListener('resize', resize); resize(); view(0); frame(); window.__lab = { view, VIEWS };
} catch (e) { $('err').textContent = 'Failed to start: ' + (e.stack || e); }
