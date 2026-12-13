import * as THREE from 'three';
import { G, rand } from './g.js';
import { addStaticBox } from './physics.js';
import { buildCover, buildWall, makeSlots } from './cover.js';

// Layout (metres): yard x -30..-12, warehouse interior x -12..25.5, z -10.5..10.5. Doors: west z -2.6..2.6, east z -2..2.
export const W = { yardX: -30, westX: -12, eastX: 25.5, z: 10.5, westDoor: 2.6, eastDoor: 2 };
const T = {};
function floorTex() {
  const Wd = 2048, H = 1024, c = document.createElement('canvas'); c.width = Wd; c.height = H; const x = c.getContext('2d');
  const sx = Wd / 80, sz = H / 40, px = (wx) => (wx + 40) * sx, pz = (wz) => (wz + 20) * sz;
  x.fillStyle = '#3b3c3e'; x.fillRect(0, 0, Wd, H);
  for (let i = 0; i < 20000; i++) { const v = 40 + Math.random() * 45 | 0; x.fillStyle = `rgba(${v},${v},${v + 2},0.5)`; x.fillRect(Math.random() * Wd, Math.random() * H, 2, 2); }
  // yard markings
  x.strokeStyle = 'rgba(200,170,60,0.45)'; x.lineWidth = 5; x.setLineDash([26, 14]); x.strokeRect(px(-25.5), pz(-3.5), sx * 7, sz * 7); x.setLineDash([]);
  x.fillStyle = 'rgba(215,215,205,0.35)'; for (let i = 0; i < 5; i++) x.fillRect(px(-29.5), pz(-9 + i * 2.6) , sx * 4.5, 3);
  // warehouse slab: poured concrete bays
  x.fillStyle = '#8d8c86'; x.fillRect(px(W.westX), pz(-W.z), sx * (W.eastX - W.westX), sz * W.z * 2);
  for (let i = 0; i < 16000; i++) { const v = 110 + Math.random() * 60 | 0; x.fillStyle = `rgba(${v},${v},${v - 4},0.35)`; x.fillRect(px(W.westX) + Math.random() * sx * 37.5, pz(-W.z) + Math.random() * sz * 21, 2, 2); }
  x.strokeStyle = 'rgba(40,40,40,0.35)'; x.lineWidth = 2; for (let gx = W.westX + 5; gx < W.eastX; gx += 5) { x.beginPath(); x.moveTo(px(gx), pz(-W.z)); x.lineTo(px(gx), pz(W.z)); x.stroke(); }
  for (const gz of [-3.5, 3.5]) { x.beginPath(); x.moveTo(px(W.westX), pz(gz)); x.lineTo(px(W.eastX), pz(gz)); x.stroke(); }
  // forklift lane + hazard edging
  x.strokeStyle = 'rgba(214,170,40,0.75)'; x.lineWidth = 5; for (const gz of [-2.2, 2.2]) { x.beginPath(); x.moveTo(px(W.westX), pz(gz)); x.lineTo(px(W.eastX), pz(gz)); x.stroke(); }
  for (let gx = W.westX; gx < W.westX + 1.2; gx += 0.6) { x.fillStyle = 'rgba(214,170,40,0.8)'; x.fillRect(px(gx), pz(-2.6), sx * 0.3, sz * 5.2); }
  x.fillStyle = 'rgba(214,170,40,0.8)'; for (let gx = W.eastX - 1.2; gx < W.eastX; gx += 0.6) x.fillRect(px(gx), pz(-2), sx * 0.3, sz * 4);
  x.font = `bold ${sz * 1.1}px Arial Narrow, Arial`; x.fillStyle = 'rgba(230,225,210,0.55)'; x.fillText('BAY 4', px(-10.5), pz(-7.5)); x.fillText('BAY 5', px(11), pz(9.6));
  for (let i = 0; i < 60; i++) { const cx = px(W.westX) + Math.random() * sx * 37, cy = pz(-W.z) + Math.random() * sz * 21, r = 8 + Math.random() * 50; const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, 'rgba(30,26,20,0.4)'); g.addColorStop(1, 'rgba(30,26,20,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  x.strokeStyle = 'rgba(20,20,20,0.45)'; x.lineWidth = 1.2; for (let i = 0; i < 40; i++) { let cx = Math.random() * Wd, cy = Math.random() * H; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 8; k++) { cx += (Math.random() - 0.5) * 60; cy += (Math.random() - 0.5) * 60; x.lineTo(cx, cy); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function corrugated() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 256; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, '#6d7780'); g.addColorStop(0.5, '#939da6'); g.addColorStop(1, '#5f6870'); x.fillStyle = g; x.fillRect(i, 0, 16, 256); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(90,50,25,${Math.random() * 0.3})`; x.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 6, 20 + Math.random() * 90); }
  x.fillStyle = '#1b2228'; for (let i = 0; i < 4; i++) x.fillRect(12 + i * 64, 40, 40, 70); x.fillStyle = 'rgba(190,210,220,0.35)'; for (let i = 0; i < 4; i++) x.fillRect(14 + i * 64, 42, 17, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
function skyTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5f6f7d'); g.addColorStop(0.55, '#98958a'); g.addColorStop(1, '#a89a80'); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);

export function buildEnvironment(scene) {
  T.floor ||= floorTex(); T.sky ||= skyTex(); T.corr ||= corrugated();
  const M = (c, r = 0.9, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const bx = (mat, sx, sy, sz, x, y, z, shadow = true) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
  scene.background = T.sky; scene.fog = new THREE.Fog(0x9b958a, 60, 160);
  scene.add(new THREE.HemisphereLight(0xb4c2d2, 0x6a5f52, 1.9));
  const sun = new THREE.DirectionalLight(0xffe0b2, 2.5); sun.position.set(-20, 32, 16); sun.target.position.set(-2, 0, -1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -34; sc.right = 36; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 100; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: T.floor, roughness: 0.9 })); ground.receiveShadow = true; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), M(0x39393a)); far.position.y = -0.03; scene.add(far);
  // upper cladding above the destructible masonry (back + east sides only, so the camera always sees in)
  const cladB = new THREE.MeshStandardMaterial({ map: T.corr.clone(), roughness: 0.6, metalness: 0.2 }); cladB.map.repeat.set(9, 1); cladB.map.needsUpdate = true;
  const cladE = new THREE.MeshStandardMaterial({ map: T.corr.clone(), roughness: 0.6, metalness: 0.2 }); cladE.map.repeat.set(5, 1); cladE.map.needsUpdate = true;
  const len = W.eastX - W.westX + 0.8, midX = (W.eastX + W.westX) / 2 + 0.4;
  const mb = bx(cladB, len, 3.4, 0.5, midX, 4.9, -W.z - 0.4); mb.material = [M(0x5b646c), M(0x5b646c), M(0x4a5258), M(0x4a5258), cladB, M(0x5b646c)];
  const me = bx(cladE, 0.5, 3.4, W.z * 2 + 0.8, W.eastX + 0.4, 4.9, 0); me.material = [M(0x5b646c), cladE, M(0x4a5258), M(0x4a5258), M(0x5b646c), M(0x5b646c)];
  addStaticBox(midX, 4.9, -W.z - 0.4, len / 2, 1.7, 0.25, 'metal'); addStaticBox(W.eastX + 0.4, 4.9, 0, 0.25, 1.7, W.z + 0.4, 'metal');
  bx(M(0x3d4349, 0.6, 0.3), len + 0.4, 0.25, 0.9, midX, 6.7, -W.z - 0.4); bx(M(0x3d4349, 0.6, 0.3), 0.9, 0.25, W.z * 2 + 1.2, W.eastX + 0.4, 6.7, 0);
  // door lintels and the low camera-side wall
  bx(M(0x3d4349, 0.6, 0.3), 0.9, 0.5, W.eastDoor * 2 + 0.2, W.eastX + 0.4, 3.0, 0);
  const steel = M(0x4a5158, 0.6, 0.3), kerb = M(0x8d8a83);
  bx(kerb, len, 0.9, 0.4, midX, 0.45, W.z + 0.2); addStaticBox(midX, 0.45, W.z + 0.2, len / 2, 0.45, 0.2);
  for (let px = W.westX + 0.2; px <= W.eastX + 0.4; px += 7.5) bx(steel, 0.3, 1.6, 0.3, px, 0.8, W.z + 0.2);
  // yard: fence line, light masts, backdrop
  for (const fz of [-W.z - 0.2, W.z + 0.2]) { bx(kerb, 18, 0.3, 0.3, -21, 0.15, fz, false); if (fz < 0) for (let px = -30; px <= -12.5; px += 3) bx(steel, 0.08, 2.4, 0.08, px, 1.2, fz); }
  if (true) { const m = bx(new THREE.MeshStandardMaterial({ color: 0x9aa3a8, transparent: true, opacity: 0.28, roughness: 0.6 }), 18, 2.2, 0.04, -21, 1.3, -W.z - 0.2, false); m.receiveShadow = false; }
  const lampM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffc070, emissiveIntensity: 3 });
  for (const lx of [-28, -15]) { bx(steel, 0.16, 7, 0.16, lx, 3.5, -W.z - 0.6); bx(steel, 0.12, 0.12, 2, lx, 6.9, -W.z + 0.3); bx(lampM, 0.3, 0.1, 0.7, lx, 6.8, -W.z + 1.1, false); }
  const sil = M(0x4d4f52), shed = M(0x5a5f63);
  for (const [sx, sz, w, h] of [[-50, -44, 16, 46], [-22, -52, 12, 62], [6, -48, 18, 38], [30, -54, 14, 70], [56, -40, 20, 44], [68, -8, 16, 52], [74, 24, 22, 36], [-72, -18, 18, 40]]) bx(sil, w, h, w, sx, h / 2, sz, false);
  bx(shed, 30, 9, 14, -30, 4.5, -24); bx(shed, 26, 7, 12, 8, 3.5, -26); bx(shed, 14, 8, 30, 44, 4, 2); bx(M(0x70685c), 3, 14, 3, 40, 7, -20);
  // east roller shutter (rises for the second group)
  const sh = bx(M(0x7d858c, 0.5, 0.4), 0.12, 2.75, W.eastDoor * 2, W.eastX + 0.3, 1.375, 0);
  const body = addStaticBox(W.eastX + 0.3, 1.4, 0, 0.1, 1.4, W.eastDoor, 'metal');
  G.shutter = { mesh: sh, body, open: 0, opening: false };
}

export function buildLevel() {
  // structure
  buildWall({ axis: 'x', from: W.westX - 0.8, to: W.eastX + 0.8, at: -W.z, out: -1 });
  buildWall({ axis: 'z', from: -W.z, to: W.z, at: W.eastX, out: 1, gap: [-W.eastDoor, W.eastDoor] });
  buildWall({ axis: 'z', from: -W.z, to: W.z + 0.4, at: W.westX, out: -1, gap: [-W.westDoor, W.westDoor] });
  G.nav.block(W.westX - 1.1, W.westX + 0.3, -W.z - 1, -W.westDoor, 1); G.nav.block(W.westX - 1.1, W.westX + 0.3, W.westDoor, W.z + 1, 1);
  const C = buildCover;
  // yard: things a loading yard actually has
  C('car', -17.5, -6.2, { color: 0x8f9499 }); C('dumpster', -13.4, 6.4, { axis: 'z' }); C('pallet', -15.2, -1.9, { kind: 'wrap' }); C('pallet', -14.6, 3.6, { kind: 'sacks', axis: 'z' });
  // inside, west third
  C('forklift', -7.6, -2.6, { axis: 'z' }); C('pallet', -8.6, 3.0, { kind: 'boxes', axis: 'z' }); C('pallet', -8.6, 4.3, { kind: 'sacks', axis: 'z', h: 4 }); C('conveyor', -6.4, -7.6, { axis: 'z' });
  C('pillar', -4, -5); C('pillar', -4, 5); C('machine', -2.6, 0.6, { axis: 'z' });
  // middle
  C('rack', 1.6, -7.2, { axis: 'z' }); C('rack', 2.4, 7.2, { axis: 'z' }); C('pallet', 3.2, -1.8, { kind: 'sacks', axis: 'z' }); C('pallet', 5.4, 2.4, { kind: 'wrap', axis: 'z', h: 4 });
  C('pillar', 6, -5); C('pillar', 6, 5); C('conveyor', 9.2, -1.2, { axis: 'z' });
  // east third
  C('rack', 12.4, 6.6, { axis: 'z' }); C('rack', 13.2, -6.8, { axis: 'z' }); C('forklift', 15.4, 1.4, { axis: 'z' }); C('pillar', 16, -5); C('pillar', 16, 5);
  C('machine', 19.2, -3.2, { axis: 'z' }); C('pallet', 19.6, 4.2, { kind: 'boxes', axis: 'z' }); C('pallet', 21.6, 0.4, { kind: 'sacks', axis: 'z' }); C('pallet', 22.4, -7.6, { kind: 'wrap', axis: 'z' });
  for (const c of G.covers) if (!c.wall) makeSlots(c);
  const P = G.props;
  for (const [x, z] of [[8.4, 5.2], [17.6, -7.6], [11.2, -3.4]]) P.add('barrel', x, 0.46, z);
  for (const [x, z] of [[-10.4, -8.6], [-9.7, -9.0], [0.2, 3.4], [14.6, -2.2], [23.6, 6.8], [23.0, 7.5], [7.2, -8.8]]) P.add('drum', x, 0.46, z);
  for (const [x, z] of [[-24.5, -2.6], [-23.2, 3.6], [-19.6, 0.8], [-12.8, -3.2], [-12.8, 3.2]]) P.add('cone', x, 0.27, z);
  for (const [x, z] of [[-21, -2], [-23.4, -1.2], [-20.4, 3.9], [-26, 3], [-5.2, 6.2], [4.2, -4.5], [10.4, 3.2], [-10.2, 7.6]]) P.add('box', x, 0.21, z);
  for (const [x, z] of [[-27, -7.4], [18.4, 8.6]]) P.add('tire', x, 0.14, z);
  for (const [x, z] of [[-12.9, 8.2], [-13.6, 8.8], [24.2, -9.2]]) P.add('trash', x, 0.3, z);
}
