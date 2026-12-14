// Look 3 — "3D pixel art": a real 3D scene drawn at very low resolution with outlines from depth and normals, then
// dithered and snapped to a fixed 24-colour palette. Rain, lamps and the dropship's searchlight keep moving.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPixelatedPass } from 'three/examples/jsm/postprocessing/RenderPixelatedPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeCtx, human, rifle, beam, rb, lathe, cyl, sph, canvasTex, ramp, rnd } from './kit.js';
import { finishPass } from './post.js';

export const info = { id: 'pixel', name: '3D pixel art', desc: 'A true 3D scene drawn at very low resolution: outlines come from depth and surface direction, then every pixel is dithered and snapped to a fixed 24-colour night palette. Rain, lamps and the dropship searchlight are live.', cost: 'Lightest · the scene is drawn at roughly 200 lines tall' };
const PAL = [0x0b0f1a, 0x141b2d, 0x1f2a44, 0x2c3e5e, 0x3f5c7a, 0x5f86a0, 0x9fc4c9, 0xe6f0e4, 0x16343a, 0x1f5a5e, 0x2f8f86, 0x6fd0b0, 0x3a1f3f, 0x6a2c5a, 0xb0407a, 0xff6fa8, 0x4a2418, 0x8a3f22, 0xc96a2c, 0xf0a23c, 0xffd978, 0x2a2a30, 0x55565e, 0x8a8c92];

export function build(renderer) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0f1a); scene.fog = new THREE.Fog(0x0b0f1a, 40, 80);
  const C = makeCtx(scene, null), { add } = C, grad = ramp([70, 150, 255]);
  const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o }), GL = (color, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const ground = canvasTex(512, (x, s) => { x.fillStyle = '#3d4658'; x.fillRect(0, 0, s, s); x.strokeStyle = '#2c3446'; x.lineWidth = 6; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * s / 4, 0); x.lineTo(i * s / 4, s); x.stroke(); x.beginPath(); x.moveTo(0, i * s / 4); x.lineTo(s, i * s / 4); x.stroke(); } for (let i = 0; i < 9; i++) { x.fillStyle = '#252d3e'; x.beginPath(); x.ellipse(Math.random() * s, Math.random() * s, rnd(20, 70), rnd(10, 30), Math.random() * 3, 0, 6.3); x.fill(); } x.fillStyle = '#c9a23c'; x.fillRect(0, s * 0.5 - 5, s, 10); }, 5);
  const g0 = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), T(0xffffff, { map: ground })); g0.receiveShadow = true; scene.add(g0);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 20).rotateX(-Math.PI / 2), T(0x1f5a5e)); water.position.set(0, -0.4, -19); scene.add(water); add(scene, box(60, 0.5, 0.8), T(0x55565e), 0, 0.05, -9.2);
  const waves = []; for (let i = 0; i < 14; i++) { const w = new THREE.Mesh(box(rnd(1.5, 4), 0.02, 0.12), GL(0x6fd0b0, 1)); w.position.set(rnd(-22, 22), -0.36, rnd(-26, -10.5)); scene.add(w); waves.push(w); }
  // containers
  const cont = (x, y, z, ry, col, len = 6) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); add(g, box(len, 2.5, 2.4), T(col), 0, 1.25, 0); for (let i = 0; i < len / 0.5 - 1; i++) add(g, box(0.12, 2.2, 2.46), T(new THREE.Color(col).multiplyScalar(0.8)), -len / 2 + 0.5 + i * 0.5, 1.25, 0); add(g, box(len + 0.06, 0.16, 2.46), T(new THREE.Color(col).multiplyScalar(0.6)), 0, 2.46, 0); add(g, box(len + 0.06, 0.16, 2.46), T(new THREE.Color(col).multiplyScalar(0.6)), 0, 0.08, 0); return g; };
  cont(-6.5, 0, -5.5, 0.08, 0x2f8f86); cont(-6.2, 2.5, -5.6, 0.02, 0xc96a2c); cont(1.2, 0, -6.6, -0.06, 0x8a3f22); cont(8.4, 0, -4.6, 1.5, 0xf0a23c); cont(8.5, 2.5, -4.6, 1.56, 0x2c3e5e, 5);
  // neon sign
  const neon = canvasTex(256, (x, s) => { x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(10, 60, s - 20, 136); x.fillStyle = '#fff'; x.font = 'bold 96px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PIER 9', s / 2, 130); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: neon, color: new THREE.Color(0xff6fa8).multiplyScalar(1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sign.position.set(1.2, 1.35, -5.36); scene.add(sign); const nl = new THREE.PointLight(0xff6fa8, 14, 9, 1.6); nl.position.set(1.2, 1.6, -4.4); scene.add(nl);
  // barriers, crates, truck
  const bar = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); add(g, box(2.4, 0.4, 0.7), T(0x8a8c92), 0, 0.2, 0); add(g, box(2.4, 0.75, 0.36), T(0x8a8c92), 0, 0.72, 0); add(g, box(0.5, 0.3, 0.38), T(0xf0a23c), -0.6, 0.72, 0); add(g, box(0.5, 0.3, 0.38), T(0xf0a23c), 0.6, 0.72, 0); };
  bar(-3.2, 2.2, 0.2); bar(-0.4, 3.4, -0.15); bar(-5.6, 0.2, 0.5);
  for (const [x, z, s, c] of [[-2, 5.2, 0.9, 0x8a3f22], [-1.1, 5.4, 0.7, 0xc96a2c], [-1.9, 5.25, 0.6, 0xc96a2c], [3.4, 4.6, 0.8, 0x1f5a5e]]) add(scene, box(s, s, s), T(c), x, x === -1.9 ? 1.2 : s / 2, z).rotation.y = rnd(0, 0.6);
  const truck = new THREE.Group(); truck.position.set(6.4, 0, 2.6); truck.rotation.y = -2.6; scene.add(truck); add(truck, box(1.8, 1.6, 2.1), T(0x6a2c5a), 1.9, 1.3, 0); add(truck, box(1.2, 0.7, 1.9), T(0x141b2d), 2.0, 1.65, 0); add(truck, box(3.6, 0.3, 2.1), T(0x2a2a30), -0.8, 0.75, 0); add(truck, box(3.4, 1.5, 2.0), T(0x3f5c7a), -0.9, 1.65, 0);
  for (const [x, z] of [[1.9, -1], [1.9, 1], [-1.6, -1], [-1.6, 1], [-0.5, -1], [-0.5, 1]]) add(truck, cyl(0.45, 0.45, 0.3, 10), T(0x141b2d), x, 0.45, z).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { add(truck, box(0.08, 0.2, 0.3), GL(0xffd978, 1.6), 2.82, 1.0, s * 0.7); const b = beam(7, 1.5, 0xffd978, 0.09); b.position.set(2.9, 1.0, s * 0.7); b.rotation.y = Math.PI / 2; truck.add(b); }
  const hl = new THREE.SpotLight(0xffd978, 60, 16, 0.5, 0.6, 1.5); hl.position.set(4.1, 1.1, 4.3); hl.target.position.set(-3, 0.6, 9); scene.add(hl, hl.target);
  // lamp posts
  const lamps = []; for (const [x, z] of [[-8.5, 3.5], [4.6, -1.6]]) { add(scene, box(0.16, 5, 0.16), T(0x2a2a30), x, 2.5, z); add(scene, box(1.2, 0.12, 0.16), T(0x2a2a30), x + 0.5, 5, z); add(scene, box(0.5, 0.14, 0.3), GL(0xffd978, 1.8), x + 1.0, 4.9, z); const l = new THREE.PointLight(0xf0a23c, 40, 13, 1.5); l.position.set(x + 1, 4.6, z); scene.add(l); lamps.push(l); const b = beam(4.8, 2.3, 0xf0a23c, 0.07); b.position.set(x + 1, 4.85, z); b.rotation.x = Math.PI / 2; scene.add(b); }
  // dropship with searchlight
  const ship = new THREE.Group(); ship.position.set(-1.5, 8.2, -1.5); ship.rotation.y = 0.5; scene.add(ship); add(ship, box(4.6, 1.5, 2.2), T(0x3f5c7a), 0, 0, 0); add(ship, box(2, 1.0, 1.4), T(0x2c3e5e), 2.8, -0.15, 0); add(ship, box(1.2, 0.5, 1.0), T(0x141b2d), 2.6, 0.5, 0); add(ship, box(2, 0.9, 1.2), T(0x2c3e5e), -3, 0.25, 0); add(ship, box(4.7, 0.14, 2.26), T(0xc96a2c), 0, -0.4, 0);
  const fans = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const d = new THREE.Group(); d.position.set(sx * 2.4, 0.3, sz * 2.5); ship.add(d); add(d, new THREE.CylinderGeometry(1.0, 0.92, 0.7, 12, 1, true), T(0x55565e, { side: THREE.DoubleSide })); add(d, new THREE.TorusGeometry(0.92, 0.07, 6, 12).rotateX(Math.PI / 2), GL(0x6fd0b0, 1.6), 0, -0.36, 0); const f = new THREE.Group(); d.add(f); for (let i = 0; i < 4; i++) add(f, box(1.7, 0.05, 0.22), T(0x141b2d)).rotation.y = i * 0.785; fans.push(f); add(ship, box(0.7, 0.2, 1.5), T(0x3f5c7a), sx * 2.4, 0.3, sz * 1.5); }
  const sb = beam(9, 2.2, 0x9fc4c9, 0.12); sb.position.set(1.6, -0.8, 0); ship.add(sb); const sl = new THREE.SpotLight(0x9fc4c9, 120, 16, 0.26, 0.5, 1.3); ship.add(sl); sl.position.set(1.6, -0.8, 0); scene.add(sl.target);
  // squad + hostiles (slightly chunky so they read at 200 lines)
  const B = { head: 1.25, limb: 1.3, sh: 0.215, chest: 0.2, waist: 0.16, hip: 0.17, depth: 0.7 }, GM = { gun: T(0x141b2d), gun2: T(0x2a2a30), mag: T(0x141b2d) };
  const troop = (o) => { const h = human(C, { build: B, noHead: true, mats: { skin: T(0x2a2a30), top: T(0x9fc4c9), pants: T(0x5f86a0), boot: T(0x141b2d), glove: T(0x2a2a30) }, gun: rifle(C, GM, { light: false }), ...o }); add(h.head, sph(0.11, 10, 8), T(0x2a2a30)); add(h.head, sph(0.128, 10, 8), T(0x8a8c92), 0, 0.04, -0.01).scale.set(1, 0.85, 1.08); add(h.head, box(0.2, 0.06, 0.06), GL(0x6fd0b0, 1.8), 0, 0.012, 0.1); add(h.spine, box(0.42, 0.34, 0.34), T(0x2c3e5e), 0, 0.33, 0); add(h.armL.up, box(0.16, 0.08, 0.16), GL(0xf0a23c, 1.1), 0, -0.1, 0); return h; };
  const thug = (o, col) => { const h = human(C, { build: B, noHead: true, mats: { skin: T(0x8a3f22), top: T(col), pants: T(0x2a2a30), boot: T(0x141b2d), glove: T(0x8a3f22) }, ...o }); add(h.head, sph(0.11, 10, 8), T(0x8a3f22)); add(h.head, sph(0.118, 10, 8), T(0x141b2d), 0, 0.05, -0.01).scale.set(1, 0.8, 1.05); add(h.head, box(0.18, 0.05, 0.05), GL(0xff6fa8, 1.8), 0, 0.012, 0.1); return h; };
  const a1 = troop({ x: -3.5, z: 3.0, yaw: 1.2, stance: 'kneel' }), a2 = troop({ x: -0.9, z: 4.2, yaw: 0.9, stance: 'combat' }); troop({ x: -6.2, z: 1.0, yaw: 1.4, stance: 'kneel' });
  const h1 = thug({ x: 4.3, z: 4.0, yaw: -1.9, stance: 'combat', gun: rifle(C, GM, { suppressor: false, light: false }) }, 0x6a2c5a); thug({ x: 3.1, z: 0.6, y: 0.1, yaw: -1.2, stance: 'reel', fkR: [-2.2, -0.5, 0.5], fkL: [0.6, -0.9, -0.8] }, 0xb0407a).root.rotation.z = 0.3; thug({ x: 8.0, z: 0.4, yaw: -1.6, stance: 'run', gun: rifle(C, GM, { suppressor: false, light: false }) }, 0x6a2c5a);
  const P = (h) => h.gun.muzzle.getWorldPosition(new THREE.Vector3()), shots = [];
  const shot = (a, b, col) => { const d = b.clone().sub(a), m = new THREE.Mesh(box(0.07, 0.07, 1), GL(col, 1.8)); m.position.copy(a).addScaledVector(d, 0.5); m.lookAt(b); m.scale.z = d.length(); scene.add(m); const f = new THREE.Mesh(sph(0.22, 6, 4), GL(0xffd978, 2)); f.position.copy(a); scene.add(f); const l = new THREE.PointLight(0xffd978, 10, 5, 1.6); l.position.copy(a); scene.add(l); shots.push({ m, f, l }); };
  shot(P(a1), new THREE.Vector3(3.1, 1.1, 0.6), 0xffd978); shot(P(a2), new THREE.Vector3(6.0, 1.4, 2.9), 0xffd978); shot(P(h1), new THREE.Vector3(-0.5, 0.9, 3.45), 0xff6fa8);
  // rain
  const N = 420, rp = new Float32Array(N * 6), seed = []; for (let i = 0; i < N; i++) seed.push([rnd(-16, 16), rnd(0, 12), rnd(-12, 12), rnd(9, 14)]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x5f86a0, transparent: true, opacity: 0.7 })); rain.frustumCulled = false; scene.add(rain);
  // light
  scene.add(new THREE.HemisphereLight(0x5f86a0, 0x1f2a44, 2.1));
  const moon = new THREE.DirectionalLight(0x9fc4c9, 1.7); moon.position.set(8, 16, 6); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); const s2 = moon.shadow.camera; s2.left = -18; s2.right = 18; s2.top = 16; s2.bottom = -16; s2.far = 50; moon.shadow.bias = -0.001; moon.shadow.normalBias = 0.05; scene.add(moon);
  const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 120); const target = new THREE.Vector3(0.6, 1.6, 1.2); camera.position.copy(target).add(new THREE.Vector3(-1, 0.85, 1.25).normalize().multiplyScalar(40));
  const composer = new EffectComposer(renderer); const px = new RenderPixelatedPass(4, scene, camera); px.normalEdgeStrength = 0.25; px.depthEdgeStrength = 0.5; composer.addPass(px); composer.addPass(new OutputPass());
  const fin = finishPass({ pix: 4, pal: PAL, sat: 1.15, con: 1.12, lift: 0.02 }); composer.addPass(fin);
  const onResize = (w, h) => { const p = Math.max(2, Math.round(h / 210)); px.setPixelSize(p); fin.uniforms.uPix.value = p; };
  const tick = (t) => {
    for (let i = 0; i < N; i++) { const s = seed[i]; const y = 12 - ((t * s[3] + s[1] * 3) % 12); rp.set([s[0], y, s[2], s[0] - 0.12, y - 0.55, s[2]], i * 6); } rg.attributes.position.needsUpdate = true;
    for (const f of fans) f.rotation.y = t * 14; ship.position.y = 8.2 + Math.sin(t * 1.3) * 0.15; const sx = 1.5 + Math.sin(t * 0.6) * 3.2, sz = 2.6 + Math.cos(t * 0.45) * 1.6; sl.target.position.set(sx, 0, sz); sb.lookAt(sx, 0, sz);
    const on = Math.floor(t * 9) % 3; shots.forEach((s, i) => { const v = (on + i) % 3 === 0; s.m.visible = s.f.visible = v; s.l.intensity = v ? 10 : 0; });
    lamps[1].intensity = 40 * (Math.sin(t * 23) > 0.93 ? 0.4 : 1); sign.material.opacity = Math.sin(t * 17) > 0.95 ? 0.5 : 1; waves.forEach((w, i) => { w.position.x += Math.sin(t * 0.5 + i) * 0.004; w.visible = Math.sin(t * 1.2 + i * 2.1) > -0.3; });
  };
  return { scene, camera, target, composer, fin, tick, auto: 0, orthoH: 11.5, onResize, noZoom: true };
}
