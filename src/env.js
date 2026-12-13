import * as THREE from 'three';
import { G, rand } from './g.js';
import { addStaticBox } from './physics.js';
import { buildCover, makeSlots } from './cover.js';

const T = {};
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0xffff; }; }

function asphalt() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  // world: 80m x 40m -> px
  const sx = W / 80, sz = H / 40, px = (wx) => (wx + 40) * sx, pz = (wz) => (wz + 20) * sz;
  x.fillStyle = '#3b3c3e'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 26000; i++) { const v = 40 + Math.random() * 45 | 0; x.fillStyle = `rgba(${v},${v},${v + 2},0.5)`; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  for (let i = 0; i < 40; i++) { const v = 45 + Math.random() * 25 | 0; x.fillStyle = `rgba(${v},${v},${v},0.35)`; x.fillRect(Math.random() * W, Math.random() * H, 40 + Math.random() * 220, 30 + Math.random() * 120); }
  // worn tyre lanes
  x.fillStyle = 'rgba(20,20,22,0.25)'; for (const z of [-3.2, -1.2, 1.4, 3.4]) x.fillRect(0, pz(z) - 8, W, 16);
  // markings
  x.fillStyle = 'rgba(196,168,60,0.55)'; for (let wx = -40; wx < 40; wx += 4) { if (Math.random() < 0.12) continue; x.fillRect(px(wx), pz(0) - 3, sx * 2.2 * (0.7 + Math.random() * 0.3), 5); }
  x.fillStyle = 'rgba(210,210,200,0.4)'; x.fillRect(0, pz(-8.6), W, 4); x.fillRect(0, pz(8.6), W, 4);
  for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(215,215,205,${0.25 + Math.random() * 0.3})`; x.fillRect(px(-17.5), pz(-7.6 + i * 1.75), sx * 2.6, sz * 0.9); }
  for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(210,210,200,0.3)'; x.fillRect(px(-12 + i * 2.8), pz(9.2), 3, sz * 4.5); }
  // LZ box
  x.strokeStyle = 'rgba(200,170,60,0.4)'; x.lineWidth = 5; x.setLineDash([26, 14]); x.strokeRect(px(-14.5), pz(-3.5), sx * 7, sz * 7); x.setLineDash([]);
  // stains, cracks, manholes
  for (let i = 0; i < 70; i++) { const cx = Math.random() * W, cy = Math.random() * H, r = 10 + Math.random() * 60; const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, 'rgba(12,12,14,0.5)'); g.addColorStop(1, 'rgba(12,12,14,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  x.strokeStyle = 'rgba(10,10,10,0.4)'; x.lineWidth = 1.2;
  for (let i = 0; i < 55; i++) { let cx = Math.random() * W, cy = Math.random() * H; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 9; k++) { cx += (Math.random() - 0.5) * 60; cy += (Math.random() - 0.5) * 60; x.lineTo(cx, cy); } x.stroke(); }
  for (const [mx, mz] of [[-6, 1.8], [8, -3.6], [17, 2.4]]) { x.fillStyle = '#242426'; x.beginPath(); x.arc(px(mx), pz(mz), sx * 0.45, 0, 6.3); x.fill(); x.strokeStyle = '#555'; x.lineWidth = 2; x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const SIGNS = ['PAWN', 'LIQUOR', 'KESSLER AUTO', '24HR', 'NOODLES', 'FOR LEASE', 'LOANS', 'HOTEL', 'PARTS'];
function facade(seed, base, wM, hM) {
  const r = rnd(seed), W = 512, H = Math.round(512 * hM / wM), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.08})`; x.fillRect(r() * W, r() * H, 3 + r() * 8, 2 + r() * 3); }
  const ppm = W / wM, floorH = 3.2 * ppm, cols = Math.max(2, Math.floor(wM / 2.4)), cw = W / cols, shop = 3.6 * ppm;
  for (let fy = H - shop - floorH; fy > -floorH; fy -= floorH) for (let i = 0; i < cols; i++) {
    const wx = i * cw + cw * 0.2, ww = cw * 0.6, wy = fy + floorH * 0.22, wh = floorH * 0.55, k = r();
    x.fillStyle = k < 0.12 ? '#c9a565' : k < 0.3 ? '#5a4632' : k < 0.36 ? '#7d8c94' : '#10151b'; x.fillRect(wx, wy, ww, wh);
    if (k >= 0.12 && k < 0.3) { x.strokeStyle = '#3d2f20'; x.lineWidth = 2; for (let b = 1; b < 4; b++) { x.beginPath(); x.moveTo(wx, wy + wh * b / 4); x.lineTo(wx + ww, wy + wh * b / 4 + (r() - 0.5) * 6); x.stroke(); } }
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(wx - 3, wy + wh, ww + 6, 4);
    const g = x.createLinearGradient(0, wy + wh, 0, wy + wh + floorH * 0.5); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(wx + ww * 0.2, wy + wh, ww * 0.5, floorH * 0.5);
  }
  // ground floor: shutters, sign band, graffiti
  x.fillStyle = '#26282b'; x.fillRect(0, H - shop, W, shop);
  for (let i = 0; i < cols; i++) { x.fillStyle = r() < 0.5 ? '#4b4f52' : '#3a3d40'; const sxp = i * cw + cw * 0.08; x.fillRect(sxp, H - shop * 0.72, cw * 0.84, shop * 0.72); x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 1; for (let l = 0; l < 10; l++) { x.beginPath(); x.moveTo(sxp, H - shop * 0.72 + l * shop * 0.072); x.lineTo(sxp + cw * 0.84, H - shop * 0.72 + l * shop * 0.072); x.stroke(); } }
  x.fillStyle = ['#5c2c22', '#28424d', '#55502a', '#3b3b3b'][(r() * 4) | 0]; x.fillRect(W * 0.08, H - shop, W * 0.84, shop * 0.22);
  x.fillStyle = 'rgba(230,222,200,0.85)'; x.font = `bold ${shop * 0.17}px Arial Narrow, Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(SIGNS[(r() * SIGNS.length) | 0], W / 2, H - shop * 0.885);
  const gc = ['#b4472f', '#3f8f8a', '#c7b23c', '#d8d8d8', '#7a4fa0'];
  for (let i = 0; i < 5; i++) { x.strokeStyle = gc[(r() * gc.length) | 0]; x.globalAlpha = 0.6; x.lineWidth = 3 + r() * 4; x.beginPath(); let gx = r() * W, gy = H - r() * shop * 0.6 - 8; x.moveTo(gx, gy); for (let k = 0; k < 5; k++) { gx += (r() - 0.5) * 70; gy += (r() - 0.5) * 36; x.quadraticCurveTo(gx + (r() - 0.5) * 40, gy + (r() - 0.5) * 40, gx, Math.min(H - 4, Math.max(H - shop * 0.7, gy))); } x.stroke(); }
  x.globalAlpha = 1; const gg = x.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, 'rgba(0,0,0,0.25)'); gg.addColorStop(0.3, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(30,22,10,0.3)'); x.fillStyle = gg; x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function billboardTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 512, 256); g.addColorStop(0, '#b9a37a'); g.addColorStop(1, '#8c6a4a'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#2b3b46'; x.font = 'bold 60px Arial Narrow, Arial'; x.fillText('A SAFER', 28, 90); x.fillText('TOMORROW', 28, 152);
  x.font = 'bold 26px Arial'; x.fillStyle = '#7a2a1c'; x.fillText('KESTREL CIVIC SECURITY', 28, 205);
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { x.fillRect(Math.random() * 512, Math.random() * 256, 20 + Math.random() * 90, 3 + Math.random() * 16); }
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#4a4640'; x.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function skyTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5f6f7d'); g.addColorStop(0.55, '#98958a'); g.addColorStop(1, '#a89a80'); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
export function buildEnvironment(scene) {
  T.asphalt ||= asphalt(); T.sky ||= skyTex(); T.bill ||= billboardTex(); T.fac ||= {};
  const M = (c, r = 0.9, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const bx = (mat, sx, sy, sz, x, y, z, shadow = true) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
  scene.background = T.sky; scene.fog = new THREE.Fog(0x9b958a, 55, 150);
  scene.add(new THREE.HemisphereLight(0xb4c2d2, 0x6a5f52, 1.9));
  const sun = new THREE.DirectionalLight(0xffe0b2, 2.6); sun.position.set(-16, 30, 14); sun.target.position.set(2, 0, -2); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -32; sc.right = 34; sc.top = 24; sc.bottom = -22; sc.near = 1; sc.far = 90; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: T.asphalt, roughness: 0.93 })); ground.receiveShadow = true; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), M(0x39393a)); far.position.y = -0.03; scene.add(far);
  const walk = M(0x77756f), curb = M(0x8d8a83);
  bx(walk, 80, 0.16, 3, 0, 0.08, -10.6, false); bx(curb, 80, 0.18, 0.2, 0, 0.09, -9.05, false);
  // buildings along the back
  const cols = ['#6b6259', '#5d5e62', '#74604f', '#585048', '#66696b', '#6e5a4c'];
  let x = -44, i = 0;
  while (x < 40) {
    const w = 9 + ((i * 37) % 7), h = 9 + ((i * 53) % 13), d = 10;
    T.fac[i] ||= facade(11 + i * 7, cols[i % cols.length], w, h);
    const side = M(new THREE.Color(cols[i % cols.length]).multiplyScalar(0.8)), front = new THREE.MeshStandardMaterial({ map: T.fac[i], roughness: 0.92 });
    const m = new THREE.Mesh(BOX, [side, side, M(0x2c2c2e), side, front, side]); m.scale.set(w, h, d); m.position.set(x + w / 2, h / 2, -12.1 - d / 2); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    bx(M(0x3a3b3d), w + 0.3, 0.4, d + 0.3, x + w / 2, h + 0.2, -12.1 - d / 2); bx(M(0x55585a, 0.6, 0.5), 1.6, 1.1, 1.4, x + w * 0.3, h + 0.9, -15); if (i % 2) bx(M(0x4c4640), 1.2, 2.2, 1.2, x + w * 0.7, h + 1.4, -17);
    if (i === 3) { const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ map: T.bill, roughness: 0.9 })); b.position.set(x + w / 2, h + 3.2, -12.4); scene.add(b); bx(M(0x2a2a2a, 0.6, 0.6), 0.2, 1.6, 0.2, x + w / 2 - 3, h + 0.8, -12.6); bx(M(0x2a2a2a, 0.6, 0.6), 0.2, 1.6, 0.2, x + w / 2 + 3, h + 0.8, -12.6); bx(M(0x2a2a2a, 0.6, 0.6), 8.3, 4.3, 0.15, x + w / 2, h + 3.2, -12.52); }
    x += w + (i % 3 === 1 ? 2.2 : 0.15); i++;
  }
  addStaticBox(0, 6, -17.1, 60, 6, 5);
  // far skyline
  const sil = M(0x4d4f52);
  for (const [sx, sz, w, h] of [[-50, -44, 16, 46], [-22, -50, 12, 62], [6, -46, 18, 38], [30, -52, 14, 70], [56, -40, 20, 44], [64, -8, 16, 52], [70, 22, 22, 36], [-70, -20, 18, 40]]) bx(sil, w, h, w, sx, h / 2, sz, false);
  // elevated overpass at the far end of the street
  const conc = M(0x6f6d68), dk = M(0x4a4946);
  bx(conc, 7.5, 1.1, 70, 28.5, 7.2, 0); bx(dk, 0.3, 0.9, 70, 24.9, 8.1, 0); bx(dk, 0.3, 0.9, 70, 32.1, 8.1, 0);
  for (const z of [-9.8, 9.8, 26]) { bx(conc, 1.6, 6.7, 1.6, 28.5, 3.35, z); bx(conc, 6, 0.8, 2.2, 28.5, 6.4, z); addStaticBox(28.5, 3.3, z, 0.8, 3.3, 0.8); }
  // street furniture (static)
  const pole = M(0x2c2e30, 0.6, 0.6), glowM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffc070, emissiveIntensity: 3 });
  for (const lx of [-24, -8, 8, 22]) { bx(pole, 0.16, 6.5, 0.16, lx, 3.25, -9.5); bx(pole, 0.12, 0.12, 2.2, lx, 6.4, -8.5); bx(glowM, 0.3, 0.1, 0.7, lx, 6.3, -7.6, false); addStaticBox(lx, 3, -9.5, 0.1, 3, 0.1, 'metal'); }
  bx(M(0x7a2a22, 0.7, 0.3), 0.3, 0.7, 0.3, -3, 0.5, -9.6); bx(M(0x2f4a63, 0.7, 0.3), 0.5, 1.1, 0.45, 12, 0.7, -9.9); bx(M(0x4a4640), 2.2, 0.45, 0.5, 2, 0.4, -10.2);
  // near side: low kerb + rubble so the frame has a foreground without blocking the camera
  bx(curb, 80, 0.18, 0.2, 0, 0.09, 9.05, false); bx(walk, 80, 0.16, 2.2, 0, 0.08, 10.2, false);
  for (let k = 0; k < 10; k++) bx(M(0x5c5a55), rand(0.3, 0.9), rand(0.2, 0.5), rand(0.3, 0.9), rand(-26, 26), 0.2, rand(9.6, 10.8)).rotation.y = rand(3);
}

export function buildLevel() {
  const C = buildCover;
  // player side
  C('barrier', -7.2, 2.6, { axis: 'z', hazard: true }); C('crates', -8.6, -3.8, { axis: 'z' }); C('car', -3.8, -1.2, { axis: 'z', color: 0x4a6b6a });
  C('brick', -1.8, 5.4, { axis: 'z' }); C('pillar', -11.5, -6.6); C('sandbags', -13.5, 5.6, { axis: 'z' });
  // mid field
  C('barrier', 0.8, -5.6, { axis: 'z' }); C('dumpster', 2.4, 1.6, { axis: 'z' }); C('barrier', 1.2, 7.2, {}); C('pillar', 4.6, -7.4);
  // enemy side
  C('barrier', 6.4, -2.8, { axis: 'z', hazard: true }); C('brick', 7.6, 4.3, { axis: 'z' }); C('crates', 10.4, -6.2, { axis: 'z', olive: true, extra: true });
  C('sandbags', 11.0, 2.4, { axis: 'z' }); C('car', 15.5, -5.4, { color: 0x7a4a35 }); C('barrier', 10.6, 6.9, { axis: 'z' }); C('brick', 19.4, 2.4, { axis: 'z', len: 3 });
  for (const c of G.covers) makeSlots(c);
  const P = G.props;
  for (const [x, z] of [[3.6, -2.4], [9.2, 5.6], [-1.2, -6.9], [12.6, -1.6], [4.2, -2.0]]) P.add('barrel', x, 0.46, z);
  for (const [x, z] of [[-14, -2.6], [-12.6, 3.4], [-9.2, 0.6], [-13.5, 1.2], [-5, 7.5]]) P.add('cone', x, 0.27, z);
  for (const [x, z] of [[-10, -2], [-12.4, -1.2], [-9.4, 3.9], [-15, 3], [5.2, 6.2], [-6, -6.5]]) P.add('box', x, 0.21, z);
  for (const [x, z] of [[-4.8, 4.6], [8.6, -7.6], [16.4, 0.8]]) P.add('tire', x, 0.14, z);
  for (const [x, z] of [[-15.8, -6.8], [-15.2, -7.5], [0.4, 8.2], [19.5, -7.4], [-8, 8]]) P.add('trash', x, 0.3, z);
}
