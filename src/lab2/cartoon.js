// Look 2 — "Action cartoon": Saturday-morning adventure serial. Heroic proportions, faces with attitude, bold flat colour,
// thick ink lines, laser fire and star-burst explosions. Nobody bleeds; everybody poses.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeCtx, human, rifle, rb, lathe, cyl, sph, canvasTex, ramp, rnd } from './kit.js';
import { finishPass } from './post.js';

export const info = { id: 'cartoon', name: 'Action cartoon', desc: 'A Saturday-morning adventure serial: square-jawed heroes with real kit and big personalities, masked troopers in matching uniforms, flat bold colour, thick ink lines, laser fire and star-burst explosions.', cost: 'Light · runs well on phones' };

export function build(renderer) {
  const scene = new THREE.Scene();
  scene.background = canvasTex(256, (x, s) => { const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#2f7fd6'); g.addColorStop(0.55, '#8fd0f0'); g.addColorStop(1, '#ffe9b0'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
  scene.fog = new THREE.Fog(0xf2dca8, 40, 120);
  const C = makeCtx(scene, [0.024, 0x141018]), { add } = C, grad = ramp([105, 190, 255]);
  const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o }), GL = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const sand = canvasTex(512, (x, s) => { x.fillStyle = '#e8c478'; x.fillRect(0, 0, s, s); for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(${Math.random() < 0.5 ? '200,150,80' : '250,225,160'},0.5)`; x.lineWidth = rnd(3, 9); x.lineCap = 'round'; x.beginPath(); const a = Math.random() * s, b = Math.random() * s; x.moveTo(a, b); x.quadraticCurveTo(a + rnd(20, 60), b + rnd(-8, 8), a + rnd(60, 130), b + rnd(-6, 6)); x.stroke(); } }, 8);
  const g0 = new THREE.Mesh(new THREE.CircleGeometry(140, 48).rotateX(-Math.PI / 2), T(0xffffff, { map: sand })); g0.receiveShadow = true; scene.add(g0);
  // far mesas, clouds, sun
  for (const [x, z, r, h, c] of [[-40, -70, 22, 20, 0xd9824a], [10, -90, 30, 28, 0xc96f3f], [60, -60, 18, 16, 0xe09556], [-80, -30, 20, 14, 0xd9824a], [85, -20, 24, 22, 0xc96f3f]]) add(scene, lathe([[r, 0], [r * 0.86, h * 0.45], [r * 0.7, h * 0.5], [r * 0.62, h], [0.01, h]], 9), T(c), x, 0, z);
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.position.set(rnd(-90, 90), rnd(26, 44), rnd(-110, -60)); scene.add(g); for (let k = 0; k < 5; k++) add(g, sph(rnd(3, 6), 12, 8), T(0xffffff), k * 4 - 8 + rnd(-1, 1), rnd(-1, 1), rnd(-2, 2), true).scale.y = 0.55; }
  // --- set dressing
  const bagM = T(0xcfb27a), bags = (x, z, ry, n, rows) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) add(g, rb(0.62, 0.26, 0.36, 0.11), bagM, (i - (n - 1 - (r % 2)) / 2) * 0.6, 0.13 + r * 0.24, rnd(-0.02, 0.02)).rotation.y = rnd(-0.08, 0.08); };
  bags(-2.6, 1.3, 0.25, 5, 4); bags(-3.9, -1.5, 0.1, 4, 2);
  const crate = (x, z, s, ry, col = 0x5f8a4a) => { const c = add(scene, rb(s, s, s, 0.03), T(col), x, s / 2, z); c.rotation.y = ry; for (const k of [-1, 1]) { add(c, rb(s * 1.02, s * 0.08, s * 1.02, 0.01), T(0x3f6a34), 0, k * s * 0.36, 0, true); } const st = new THREE.Mesh(new THREE.CircleGeometry(s * 0.22, 5), new THREE.MeshBasicMaterial({ color: 0xfff4d0 })); st.position.z = s / 2 + 0.006; st.rotation.z = Math.PI / 10; c.add(st); return c; };
  crate(-5.4, 1.6, 0.9, 0.3); crate(-5.5, 1.7, 0.6, 0.8).position.y = 1.2; crate(-6.4, -0.4, 0.8, -0.2, 0x8a6a3c);
  const drum = (x, z, c) => { const d = add(scene, cyl(0.3, 0.3, 0.9, 16), T(c), x, 0.45, z); for (const y of [-0.28, 0.28]) add(d, cyl(0.315, 0.315, 0.05, 16), T(0x2a2a30), 0, y, 0, true); }; drum(-0.4, 3.4, 0xe04a3a); drum(0.3, 3.7, 0xe04a3a); drum(6.4, -3.4, 0x3a6fd0);
  // jeep
  const jeep = new THREE.Group(); jeep.position.set(-8.6, 0, -3.6); jeep.rotation.y = 0.35; scene.add(jeep); const jg = T(0x5a8a3c), jd = T(0x2a2f2a);
  add(jeep, rb(3.4, 0.6, 1.7, 0.1), jg, 0, 0.85, 0); add(jeep, rb(1.2, 0.36, 1.6, 0.1), jg, 1.1, 1.28, 0); add(jeep, rb(0.08, 0.6, 1.6, 0.03), jd, 0.5, 1.6, 0).rotation.z = -0.25; add(jeep, rb(3.6, 0.16, 1.85, 0.05), jd, 0, 0.5, 0);
  for (const z of [-0.8, 0.8]) add(jeep, rb(0.09, 1.0, 0.09, 0.03), jd, -0.9, 1.6, z); add(jeep, rb(0.09, 0.09, 1.7, 0.03), jd, -0.9, 2.1, 0); add(jeep, cyl(0.05, 0.05, 1.5, 8), jd, -0.2, 2.25, 0).rotation.z = 1.2; add(jeep, rb(0.3, 0.3, 0.3, 0.06), jd, -0.9, 2.25, 0);
  for (const [x, z] of [[1.15, -0.92], [1.15, 0.92], [-1.2, -0.92], [-1.2, 0.92]]) { const w = add(jeep, cyl(0.46, 0.46, 0.34, 18), T(0x26262c), x, 0.46, z); w.rotation.x = Math.PI / 2; add(w, cyl(0.2, 0.2, 0.36, 10), T(0xd8d8d0), 0, 0, 0, true); }
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.34, 5), new THREE.MeshBasicMaterial({ color: 0xfff4d0 })); star.position.set(1.1, 1.468, 0); star.rotation.x = -Math.PI / 2; jeep.add(star);
  for (const s of [-1, 1]) add(jeep, sph(0.13, 12, 8), GL(0xfff0a0, 1.2), 1.72, 1.0, s * 0.55, true);
  // enemy bunker + tower + flag
  const bk = new THREE.Group(); bk.position.set(8.5, 0, -3.5); bk.rotation.y = -0.5; scene.add(bk); add(bk, rb(4.2, 2.0, 3.2, 0.25), T(0x8f959c), 0, 1.0, 0); add(bk, rb(4.5, 0.3, 3.5, 0.1), T(0x6f757c), 0, 2.1, 0); add(bk, rb(2.2, 0.36, 0.1, 0.02), T(0x16161c), -0.2, 1.35, 1.62, true); add(bk, rb(0.9, 1.4, 0.1, 0.02), T(0x3a4a8a), 1.3, 0.7, 1.62);
  add(bk, cyl(0.05, 0.05, 3.2, 8), T(0x55585f), -1.6, 3.8, -1); const flag = add(bk, rb(1.5, 0.9, 0.03, 0.01), T(0xd02a2a), -0.82, 4.9, -1); const em = new THREE.Mesh(new THREE.CircleGeometry(0.28, 4), new THREE.MeshBasicMaterial({ color: 0x141018 })); em.position.z = 0.02; flag.add(em); const em2 = em.clone(); em2.position.z = -0.02; em2.rotation.y = Math.PI; flag.add(em2);
  add(bk, lathe([[0.02, 0], [0.5, 0.12], [0.8, 0.4]], 16), T(0xd8dce0), 0.9, 2.6, -0.4).rotation.set(0.9, 0.4, 0); add(bk, cyl(0.05, 0.05, 0.6, 6), T(0x55585f), 0.9, 2.45, -0.4);
  const palm = (x, z, h, lean) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = lean; scene.add(g); add(g, lathe([[0.26, 0], [0.2, h * 0.5], [0.15, h]], 8), T(0x9a6a3c)); for (let i = 0; i < 7; i++) { const l = add(g, lathe([[0.02, 0], [0.5, 0.5], [0.42, 1.6], [0.02, 3.0]], 5), T(0x3f9a4a), 0, h, 0); l.scale.z = 0.14; l.rotation.set(0, i * 0.9, 1.15 + rnd(-0.15, 0.2)); } }; palm(-9, -3, 5.2, 0.12); palm(3.6, -7.5, 6.2, -0.1); palm(12.5, 2.5, 5, 0.16);

  // --- cast
  const HERO = { sh: 0.255, chest: 0.24, waist: 0.135, hip: 0.15, limb: 1.2, head: 1.02, leg: 1.07, arm: 1.05, depth: 0.6, neck: 0.066 }, GRUNT = { sh: 0.22, chest: 0.2, waist: 0.14, hip: 0.155, limb: 1.08, head: 1.0, depth: 0.62 };
  const ink = T(0x141018), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const face = (h, skin, o = {}) => { const hd = h.head; add(hd, rb(0.15, 0.085, 0.13, 0.03), skin, 0, -0.085, 0.02); add(hd, rb(0.03, 0.05, 0.035, 0.012), skin, 0, -0.01, 0.1, true);
    for (const s of [-1, 1]) { add(hd, rb(0.042, 0.026, 0.01, 0.004), white, s * 0.04, 0.022, 0.092, true); add(hd, rb(0.018, 0.022, 0.012, 0.004), ink, s * 0.036, 0.02, 0.096, true); const b = add(hd, rb(0.062, 0.02, 0.016, 0.005), ink, s * 0.042, 0.052, 0.094, true); b.rotation.z = s * (o.brow ?? -0.32); }
    add(hd, rb(o.grin ? 0.075 : 0.055, o.grin ? 0.026 : 0.012, 0.01, 0.004), o.grin ? white : ink, 0, -0.07, 0.088, true); for (const s of [-1, 1]) add(hd, sph(0.022, 8, 6), skin, s * 0.092, 0, 0, true); };
  const lens = GL(0xff3030, 1.5), GM = { gun: T(0x3a3f4a), gun2: T(0x6a4a2c), mag: T(0x2a2d34), lens: null, lamp: null };
  const laser = (from, to, col) => { const d = to.clone().sub(from), L = d.length(), g = new THREE.Group(); g.position.copy(from).addScaledVector(d, 0.5); g.lookAt(to); scene.add(g); const c = new THREE.Mesh(cyl(0.035, 0.035, L, 8).rotateX(Math.PI / 2), GL(0xffffff, 1.5)); g.add(c); const gl = new THREE.Mesh(cyl(0.065, 0.065, L, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 })); g.add(gl); return g; };
  const burst = (at, s, col = 0xfff2a0) => { const sh = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? s * 0.42 : s; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.copy(at); scene.add(m); const m2 = new THREE.Mesh(new THREE.CircleGeometry(s * 0.34, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })); m2.position.z = 0.02; m.add(m2); return m; };
  const bills = [];
  // heroes
  const skinA = T(0xe8a878), skinB = T(0x9a623c), skinC = T(0xf0c098);
  const sarge = human(C, { x: -3.0, z: 0.5, yaw: 1.2, stance: 'hero', build: HERO, sleeves: false, mats: { skin: skinA, top: T(0x4f8a3a), pants: T(0x6a7a3c), boot: T(0x3a2a20), glove: T(0x2a2a2c) }, gun: rifle(C, GM, { suppressor: false, light: false }), gunPitch: -0.05, pose: { look: 0.3 } });
  face(sarge, skinA, { grin: true }); add(sarge.head, sph(0.115, 14, 10), T(0x2f6a2c), 0.02, 0.07, -0.01).scale.set(1.15, 0.5, 1.1); add(sarge.head, rb(0.05, 0.05, 0.02, 0.008), T(0xd02a2a), 0.06, 0.08, 0.1, true);
  for (const s of [-1, 1]) add(sarge.spine, rb(0.07, 0.56, 0.03, 0.012), T(0xc9a86a), s * 0.07, 0.3, 0.155).rotation.z = s * 0.42; add(sarge.hips, lathe([[0.17, 0.02], [0.172, 0.09]], 16), T(0xc9a86a)).scale.z = 0.68; add(sarge.hips, rb(0.07, 0.07, 0.03, 0.01), T(0xf0c040), 0, 0.055, 0.115, true);
  const heavy = human(C, { x: -1.9, z: 2.0, yaw: 1.5, stance: 'combat', build: { ...HERO, chest: 0.26, limb: 1.32, sh: 0.27 }, sleeves: false, mats: { skin: skinB, top: skinB, pants: T(0x3f5a3a), boot: T(0x2a2420), glove: T(0x2a2a2c) }, gun: rifle(C, { ...GM, gun: T(0x2a2d34) }, { suppressor: false, light: false }), pose: { spine: 0.2 } });
  face(heavy, skinB, { brow: -0.45 }); add(heavy.head, lathe([[0.103, 0.03], [0.106, 0.075]], 16), T(0xd02a2a), 0, 0, 0); for (const k of [0, 1]) add(heavy.head, rb(0.03, 0.14, 0.012, 0.004), T(0xd02a2a), -0.04 + k * 0.05, -0.02, -0.11).rotation.z = 0.3 - k * 0.5;
  add(heavy.spine, lathe([[0.2, 0.0], [0.205, 0.2]], 16), T(0x3f5a3a), 0, 0, 0).scale.z = 0.66; for (let i = 0; i < 9; i++) add(heavy.spine, rb(0.03, 0.07, 0.03, 0.008), T(0xf0c040), -0.2 + i * 0.05, 0.2 + i * 0.038, 0.16 - Math.abs(i - 4) * 0.008, true);
  heavy.gun.group.scale.set(1.25, 1.25, 1.1); add(heavy.gun.group, cyl(0.09, 0.09, 0.07, 14), T(0x55585f), 0, -0.13, 0.4).rotation.z = Math.PI / 2;
  const scout = human(C, { x: -4.6, z: -1.6, yaw: 1.3, stance: 'kneel', build: { ...HERO, chest: 0.2, sh: 0.22, limb: 1.05 }, mats: { skin: T(0xe8edf2), top: T(0x2f5a7a), pants: T(0x2f5a7a), boot: T(0x1c2a3a), glove: T(0xe8edf2) }, gun: rifle(C, GM, { light: false }), noHead: true });
  add(scout.head, sph(0.105), T(0xe8edf2)).scale.set(0.95, 1.12, 1.02); add(scout.head, rb(0.17, 0.04, 0.05, 0.012), GL(0x30e0ff, 1.4), 0, 0.02, 0.08, true); add(scout.spine, rb(0.035, 0.035, 0.95, 0.01), T(0x8a8f98), -0.1, 0.34, -0.16).rotation.x = 1.0; add(scout.spine, rb(0.36, 0.1, 0.3, 0.03), T(0xe8edf2), 0, 0.52, 0);
  // villains
  const vill = (o) => { const h = human(C, { build: GRUNT, noHead: true, mats: { skin: T(0xc0c6cf), top: T(0x2a4fb8), pants: T(0x2a4fb8), boot: T(0xc8202a), glove: T(0xc8202a) }, ...o });
    add(h.head, lathe([[0.002, 0.135], [0.07, 0.125], [0.112, 0.08], [0.118, 0.0], [0.105, -0.1], [0.07, -0.125]], 16), T(0xc0c6cf), 0, 0.0, 0); add(h.head, rb(0.17, 0.045, 0.07, 0.014), ink, 0, 0.022, 0.085); add(h.head, rb(0.03, 0.06, 0.2, 0.01), T(0xc8202a), 0, 0.13, -0.01);
    add(h.spine, rb(0.1, 0.1, 0.02, 0.006), T(0xc8202a), 0, 0.37, 0.127, true).rotation.z = Math.PI / 4; add(h.hips, lathe([[0.168, 0.02], [0.17, 0.085]], 16), T(0xc8202a)).scale.z = 0.7; return h; };
  const vg = () => rifle(C, { gun: T(0x23262e), gun2: T(0xc8202a), mag: T(0x23262e) }, { suppressor: false, light: false });
  const v1 = vill({ x: 5.4, z: -0.8, yaw: -1.5, stance: 'combat', gun: vg() }), v2 = vill({ x: 6.6, z: 1.6, yaw: -1.9, stance: 'kneel', gun: vg() });
  const v3 = vill({ x: 4.6, z: 3.2, y: 1.3, yaw: -2.4, stance: 'reel', fkR: [-2.4, -0.4, 0.6], fkL: [-2.0, -0.6, -0.7] }); v3.root.rotation.set(-0.7, -2.4, 0.5);
  // fire
  const P = (h) => h.gun.muzzle.getWorldPosition(new THREE.Vector3());
  laser(P(sarge), new THREE.Vector3(8.4, 1.7, -2.2), 0x30a0ff); laser(P(heavy), new THREE.Vector3(3.3, 0.7, 3.6), 0x30a0ff); laser(P(scout), new THREE.Vector3(6.2, 1.5, -0.8), 0x30a0ff);
  laser(P(v1), new THREE.Vector3(-2.6, 1.0, 1.25), 0xff3030); laser(P(v2), new THREE.Vector3(-6.0, 1.6, 4.0), 0xff3030);
  for (const h of [sarge, heavy, v1]) bills.push(burst(P(h), 0.3));
  const boom = new THREE.Vector3(3.3, 0.6, 3.6); bills.push(burst(boom.clone().setY(1.1), 1.25, 0xffb020)); bills.push(burst(new THREE.Vector3(-2.6, 1.0, 1.3), 0.4, 0xff6050));
  for (let i = 0; i < 9; i++) add(scene, sph(rnd(0.25, 0.55), 10, 8), T(i < 4 ? 0x4a4650 : i < 7 ? 0xf08a2a : 0xffd060), boom.x + rnd(-0.8, 0.8), rnd(0.3, 1.9), boom.z + rnd(-0.8, 0.8));
  for (let i = 0; i < 12; i++) { const s = rnd(0.1, 0.3); add(scene, rb(s, s * 0.6, s, 0.02), T(i % 2 ? 0x8a6a3c : 0x55585f), boom.x + rnd(-2.2, 2.2), rnd(0.2, 3.2), boom.z + rnd(-2, 2)).rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); }
  const sc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a4030, transparent: true, opacity: 0.6 })); sc.position.set(boom.x, 0.01, boom.z); scene.add(sc);
  // light
  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0xd9a060, 1.7));
  const sun = new THREE.DirectionalLight(0xfff2d0, 2.6); sun.position.set(-8, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s2 = sun.shadow.camera; s2.left = -16; s2.right = 16; s2.top = 14; s2.bottom = -14; s2.far = 50; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.intensity = 0.55; scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9fd0ff, 0.9); rim.position.set(8, 6, -10); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 300); camera.position.set(-2.6, 3.6, 13.2); const target = new THREE.Vector3(1.3, 1.25, 0.4);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new OutputPass()); const fin = finishPass({ sat: 1.12, con: 1.05, vig: 0.25 }); composer.addPass(fin);
  const tick = (t) => { for (const b of bills) { b.quaternion.copy(camera.quaternion); b.rotateZ(Math.floor(t * 10) * 0.4); const k = 1 + 0.12 * Math.sin(t * 22); b.scale.setScalar(k); } flag.rotation.y = Math.sin(t * 3) * 0.15; };
  return { scene, camera, target, composer, fin, tick, auto: 0.3 };
}
