import * as THREE from 'three';
import { G, rand, PIX } from './g.js';
import { addStaticBox } from './physics.js';
import { buildCover, buildWall, makeSlots, disposeCover } from './cover.js';

// One-floor compound, west to east. Yard | A loading bay | B storage hall | C records office (objective) | D garage | rear yard.
export const ZW = 10.5;
export const ROOMS = [
  { name: 'Loading bay', x0: -12, x1: 10, door: [2.5, 6.5], posts: [[5, -3], [7.5, 3], [8.4, -6.5]], fodder: [[6.5, 7]] },
  { name: 'Storage hall', x0: 10, x1: 30, door: [-6.5, -2.5], posts: [[21.5, -3], [25, 3], [27, -6.5], [28, 6]], fodder: [[23, 8], [26, -1]] },
  { name: 'Records office', x0: 30, x1: 42, door: [-2, 2], posts: [] },
  { name: 'Garage', x0: 42, x1: 60, door: [-2.6, 2.6], posts: [[52, -2], [54.5, 2.5], [56, -6.5], [57.5, 5.5], [58.2, -1]], fodder: [[53, 8], [57, -4]] },
];
const T = {};
const BOX = new THREE.BoxGeometry(1, 1, 1);
const M = (c, r = 0.9, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

function floorTex() {
  const Wd = 3072, H = 1024, c = document.createElement('canvas'); c.width = Wd; c.height = H; const x = c.getContext('2d');
  const sx = Wd / 120, sz = H / 40, px = (wx) => (wx + 40) * sx, pz = (wz) => (wz + 20) * sz;
  x.fillStyle = '#3b3c3e'; x.fillRect(0, 0, Wd, H);
  for (let i = 0; i < 30000; i++) { const v = 40 + Math.random() * 45 | 0; x.fillStyle = `rgba(${v},${v},${v + 2},0.5)`; x.fillRect(Math.random() * Wd, Math.random() * H, 2, 2); }
  x.strokeStyle = 'rgba(200,170,60,0.45)'; x.lineWidth = 5; x.setLineDash([26, 14]); x.strokeRect(px(-25.5), pz(-3.5), sx * 7, sz * 7); x.strokeRect(px(64), pz(-3.5), sx * 7, sz * 7); x.setLineDash([]);
  const slab = (r, col, speck) => { x.fillStyle = col; x.fillRect(px(r.x0), pz(-ZW), sx * (r.x1 - r.x0), sz * ZW * 2); for (let i = 0; i < 9000; i++) { const v = speck + Math.random() * 60 | 0; x.fillStyle = `rgba(${v},${v},${v - 4},0.3)`; x.fillRect(px(r.x0) + Math.random() * sx * (r.x1 - r.x0), pz(-ZW) + Math.random() * sz * 21, 2, 2); } };
  slab(ROOMS[0], '#8d8c86', 110); slab(ROOMS[1], '#85847f', 100); slab(ROOMS[2], '#5f6b74', 80); slab(ROOMS[3], '#7b7a76', 90);
  x.strokeStyle = 'rgba(40,40,40,0.3)'; x.lineWidth = 2; for (let gx = -7; gx < 60; gx += 5) { if (gx > 30 && gx < 42) continue; x.beginPath(); x.moveTo(px(gx), pz(-ZW)); x.lineTo(px(gx), pz(ZW)); x.stroke(); }
  x.strokeStyle = 'rgba(214,170,40,0.7)'; x.lineWidth = 5;
  for (const [a, b] of [[-12, 30], [42, 60]]) for (const gz of [-2.2, 2.2]) { x.beginPath(); x.moveTo(px(a), pz(gz)); x.lineTo(px(b), pz(gz)); x.stroke(); }
  x.strokeStyle = 'rgba(30,40,48,0.5)'; x.lineWidth = 1.5; for (let gx = 30; gx <= 42; gx += 1) { x.beginPath(); x.moveTo(px(gx), pz(-ZW)); x.lineTo(px(gx), pz(ZW)); x.stroke(); } for (let gz = -10; gz <= 10; gz += 1) { x.beginPath(); x.moveTo(px(30), pz(gz)); x.lineTo(px(42), pz(gz)); x.stroke(); }
  x.font = `bold ${sz * 1.1}px Arial Narrow, Arial`; x.fillStyle = 'rgba(230,225,210,0.5)'; x.fillText('BAY 4', px(-10.5), pz(-7.5)); x.fillText('STORAGE B', px(12), pz(9.4)); x.fillText('MOTOR POOL', px(44), pz(-8));
  for (let i = 0; i < 120; i++) { const cx = px(-12) + Math.random() * sx * 72, cy = pz(-ZW) + Math.random() * sz * 21, r = 8 + Math.random() * 50; const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, 'rgba(30,26,20,0.38)'); g.addColorStop(1, 'rgba(30,26,20,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// pixel mode floor: 16 px to the metre, tiles and lane lines drawn pixel by pixel, unfiltered
function pixFloor() {
  const K = 16, Wd = 120 * K, H = 40 * K, c = document.createElement('canvas'); c.width = Wd; c.height = H; const x = c.getContext('2d'), img = x.createImageData(Wd, H), d = img.data;
  const hs = (a, b) => { let n = (a * 374761393 + b * 668265263) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
  const IN = [[0x2a, 0x2d, 0x38], [0x3a, 0x3e, 0x4a], [0x4f, 0x53, 0x60], [0x63, 0x66, 0x6e], [0x7a, 0x7c, 0x82]], OUT = [[0x12, 0x13, 0x18], [0x1a, 0x1c, 0x22], [0x22, 0x25, 0x2c], [0x2c, 0x2f, 0x36], [0x36, 0x39, 0x40]];
  for (let j = 0; j < H; j++) for (let i = 0; i < Wd; i++) { const wx = i / K - 40, wz = j / K - 20, inside = ROOMS.some((r) => wx >= r.x0 && wx <= r.x1) && Math.abs(wz) <= ZW;
    let l = 2 + (hs(i >> 4, j >> 4) > 0.6 ? 1 : 0) + (hs(i, j) > 0.96 ? 1 : 0) - (hs(i, j) < 0.04 ? 1 : 0); if (i % 16 === 0 || j % 16 === 0) l = 0; if (hs(i >> 5, j >> 5) > 0.9 && hs(i >> 1, j >> 1) > 0.5) l -= 1;
    let p = (inside ? IN : OUT)[Math.max(0, Math.min(4, l))]; if (inside && Math.abs(Math.abs(wz) - 2.2) < 0.07 && ((i >> 4) % 3) && hs(i >> 2, j) > 0.2) p = [0xd0, 0xa2, 0x30];
    const o = (j * Wd + i) * 4; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255; }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
}
function skyTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#1b232c'); g.addColorStop(0.55, '#3a3f44'); g.addColorStop(1, '#6a5a48'); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const bx = (mat, sx, sy, sz, x, y, z, shadow = true) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; G.scene.add(m); return m; };

export function buildStatic(scene) {
  T.floor ||= PIX ? pixFloor() : floorTex(); T.sky ||= skyTex();
  scene.background = PIX ? new THREE.Color(0x06080e) : T.sky; scene.fog = PIX ? new THREE.Fog(0x06080e, 70, 150) : new THREE.Fog(0x2c3036, 55, 170);
  scene.add(PIX ? new THREE.HemisphereLight(0x8aa6d0, 0x2a2c34, 1.5) : new THREE.HemisphereLight(0x7f95ad, 0x2a231c, 0.95));
  const sun = G.sun = PIX ? new THREE.DirectionalLight(0xc0d8ff, 1.3) : new THREE.DirectionalLight(0xffcf9a, 3.4); scene.add(sun, sun.target);
  if (PIX) for (const [lx, lz] of [[-6.5, -2.5], [0.5, 3], [6.5, -3]]) { // warm work lamps hanging over the bay
    const sp = new THREE.SpotLight(0xffc880, 150, 16, 0.85, 0.6, 1.5); sp.position.set(lx, 5.6, lz); sp.target.position.set(lx, 0, lz); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.001; scene.add(sp, sp.target);
    const bulb = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe8a0).multiplyScalar(3) })); bulb.scale.set(0.22, 0.08, 0.22); bulb.position.set(lx, 5.6, lz); scene.add(bulb); }
  const rim = new THREE.DirectionalLight(PIX ? 0xbfe0ff : 0x8fb8ff, PIX ? 2.0 : 1.1); rim.position.set(18, 12, -16); scene.add(rim); // cool back light so dark kit separates from the floor
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 110; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: T.floor, color: PIX ? 0xffffff : 0xb0b0b0, roughness: PIX ? 0.9 : 0.62, metalness: 0.02 })); ground.position.x = 20; ground.receiveShadow = true; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), M(0x26272a)); far.position.y = -0.03; far.receiveShadow = true; scene.add(far);
  const steel = M(0x4a5158, 0.6, 0.3), kerb = M(0x8d8a83), lampM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffc070, emissiveIntensity: 3 });
  for (const [cx, len] of [[-21, 18], [68.5, 15]]) for (const fz of [-ZW - 0.2, ZW + 0.2]) bx(kerb, len, 0.3, 0.3, cx, 0.15, fz, false);
  for (const lx of [-28, -15, 63, 74]) { bx(steel, 0.16, 7, 0.16, lx, 3.5, -ZW - 0.6); bx(steel, 0.12, 0.12, 2, lx, 6.9, -ZW + 0.3); bx(lampM, 0.3, 0.1, 0.7, lx, 6.8, -ZW + 1.1, false); }
  const sil = M(0x24272b), shed = M(0x33373b);
  for (const [sx, sz, w, h] of [[-50, -44, 16, 46], [-22, -52, 12, 62], [6, -48, 18, 38], [30, -54, 14, 70], [56, -40, 20, 44], [98, -18, 16, 52], [104, 24, 22, 36], [-72, -18, 18, 40], [80, -50, 18, 58]]) bx(sil, w, h, w, sx, h / 2, sz, false);
  bx(shed, 30, 9, 14, -30, 4.5, -26); bx(shed, 26, 7, 12, 18, 3.5, -28); bx(shed, 22, 8, 12, 56, 4, -27); bx(M(0x70685c), 3, 14, 3, 70, 7, -24);
  G.doors = []; G.rooms = []; G.walls = [];
}

function shutter(x, lo, hi) {
  const w = hi - lo, mesh = bx(M(0x7d858c, 0.5, 0.4), 0.14, 2.9, w, x + 0.4, 1.45, (lo + hi) / 2);
  const body = addStaticBox(x + 0.4, 1.45, (lo + hi) / 2, 0.12, 1.45, w / 2, 'metal');
  bx(M(0x3d4349, 0.6, 0.3), 0.95, 0.35, w + 0.5, x + 0.4, 3.05, (lo + hi) / 2);
  G.nav.block(x - 0.3, x + 1.1, lo, hi, 1);
  return { mesh, body, open: 0, opening: false, lo, hi, x };
}
export function openShutter(d, speed = 0.8) { if (!d || d.opening) return; d.opening = true; d.speed = speed; G.world.removeRigidBody(d.body); G.nav.block(d.x - 0.3, d.x + 1.1, d.lo, d.hi, -1); }
export function openDoor(i) { openShutter(G.doors[i]); }
export function blastDoor(d) { if (!d || d.opening) return; openShutter(d); d.open = 1; d.mesh.visible = false; }
export function updateDoors(dt) { for (const d of G.doors) if (d && d.opening && d.open < 1) { d.open = Math.min(1, d.open + dt * (d.speed || 0.8)); d.mesh.position.y = 1.45 + d.open * 2.7; d.mesh.scale.y = 2.9 * (1 - d.open * 0.88); } }

const LAYOUT = [
  (C) => { // yard + loading bay
    C('car', -17.5, -6.2, { color: 0x8f9499 }); C('dumpster', -13.6, 6.4, { axis: 'z' }); C('pallet', -15.2, -1.9, { kind: 'wrap' }); C('pallet', -14.8, 3.6, { kind: 'sacks', axis: 'z' });
    C('forklift', -7.6, -2.6, { axis: 'z' }); C('pallet', -8.6, 3.0, { kind: 'boxes', axis: 'z' }); C('pallet', -8.6, 4.3, { kind: 'sacks', axis: 'z', h: 4 }); C('conveyor', -6.4, -7.6, { axis: 'z' });
    C('pillar', -4, -5); C('pillar', -4, 5); C('machine', -2.6, 0.6, { axis: 'z' }); C('rack', 1.6, -7.2, { axis: 'z' }); C('pallet', 3.2, -1.8, { kind: 'sacks', axis: 'z' });
    C('pallet', 4.6, 4.8, { kind: 'wrap', axis: 'z', h: 4 }); C('pillar', 6, -5); C('conveyor', 7.6, -1.0, { axis: 'z' }); C('pallet', 8.2, -7.6, { kind: 'boxes', axis: 'z' });
    return { barrel: [[5.6, 1.4]], drum: [[-10.4, -8.6], [-9.7, -9.0], [0.2, 3.4]], cone: [[-24.5, -2.6], [-23.2, 3.6], [-19.6, 0.8]], box: [[-21, -2], [-23.4, -1.2], [-20.4, 3.9], [-5.2, 6.2], [4.2, -4.5]], tire: [[-27, -7.4]], trash: [[-12.9, 8.2], [-13.6, 8.8]] };
  },
  (C) => { // storage hall
    C('pallet', 13.6, 3.2, { kind: 'sacks', axis: 'z' }); C('pallet', 14.2, -2.6, { kind: 'boxes', axis: 'z' }); C('rack', 16.6, -7.2, { axis: 'z' }); C('rack', 17.4, 7.4, { axis: 'z' });
    C('pillar', 20, -4); C('pillar', 20, 4.4); C('forklift', 22.4, 0.4, { axis: 'z' }); C('machine', 25, -5.6, { axis: 'z' }); C('pallet', 25.4, 4.4, { kind: 'wrap', axis: 'z' });
    C('pallet', 27.6, 0.2, { kind: 'sacks', axis: 'z' }); C('rack', 27.8, 7.6, { axis: 'z' }); C('conveyor', 18.2, 0.6, { axis: 'z' });
    return { barrel: [[23.6, 6.6], [26.8, -2.6]], drum: [[12, -9], [12.8, -9.2], [28.8, -9]], box: [[15.5, 0.5], [21, 7.5], [24, -1.5]], trash: [[29, 9.2]] };
  },
  (C) => { // records office
    C('desk', 34, 2.4, { axis: 'z' }); C('desk', 36.6, -3.2, {}); C('desk', 38.8, 6.6, {}); C('server', 33.4, -9.2, {}); C('server', 34.6, -9.2, {}); C('server', 35.8, -9.2, {}); C('server', 41.0, 3.4, { axis: 'z' });
    return { box: [[32.5, 6], [37.5, 0.5], [40.5, -2.5]], trash: [[31.6, 9.3]] };
  },
  (C) => { // garage
    C('pallet', 45.4, 3.0, { kind: 'sacks', axis: 'z' }); C('pallet', 45.8, -3.0, { kind: 'boxes', axis: 'z' }); C('car', 48.4, -6.6, { color: 0x4a6b6a }); C('conveyor', 48.6, 8.0, {});
    C('pillar', 50.6, -1.6); C('pillar', 50.6, 4.6); C('car', 53.2, 6.2, { axis: 'z', color: 0x7a4a35 }); C('machine', 55.2, -4.6, { axis: 'z' }); C('forklift', 55.6, 1.6, { axis: 'z' }); C('pallet', 57.8, -8, { kind: 'wrap', axis: 'z' }); C('pallet', 58, 4.4, { kind: 'sacks', axis: 'z' });
    return { barrel: [[51.6, 1.2], [56.6, -8.6]], drum: [[43.6, 9], [44.3, 9.3], [59, 9]], tire: [[47, 0.6], [52, -9], [52.6, -9.2]], box: [[49, 2.2], [54, -1]] };
  },
];

// The wall beside a doorway is usable cover from either side (lean out into the opening to fire).
function jambs(roomObj, wall, X, lo, hi, roomWest, roomEast) {
  for (const [side, room] of [[-1, roomWest], [1, roomEast]]) for (const [edge, sg] of [[lo, -1], [hi, 1]]) {
    const cv = { type: 'jamb', jamb: true, wallRef: wall, chunks: wall.chunks, slots: [], dead: false, tall: true, total: 1, alive: 1, decor: [], meshes: [], bodies: [], body: null, room, fp: { minX: X, maxX: X + 0.8, minZ: sg < 0 ? edge - 1.5 : edge, maxZ: sg < 0 ? edge : edge + 1.5 } };
    const s = { pos: new THREE.Vector3(side < 0 ? X - 0.62 : X + 1.42, 0, edge + sg * 0.75), normal: new THREE.Vector3(-side, 0, 0), cover: cv, occupant: null };
    cv.slots.push(s); G.slots.push(s); G.covers.push(cv); roomObj.covers.push(cv);
  }
}
export function buildRoom(i) {
  const r = ROOMS[i], room = { i, covers: [], props: [], x0: r.x0, x1: r.x1 }; G.rooms[i] = room;
  const wall = (o) => room.covers.push(buildWall({ ...o, room: i }));
  if (i === 0) { G.doorW = shutter(r.x0 - 0.8, -2.6, 2.6); wall({ axis: 'z', from: -ZW, to: ZW, at: r.x0, out: -1, gap: [-2.6, 2.6] }); G.nav.block(r.x0 - 1.1, r.x0 + 0.3, -ZW - 1, -2.6, 1); G.nav.block(r.x0 - 1.1, r.x0 + 0.3, 2.6, ZW + 1, 1); }
  wall({ axis: 'x', from: r.x0 - (i === 0 ? 0.8 : 0), to: r.x1 + 0.8, at: -ZW, out: -1 }); wall({ axis: 'x', from: r.x0 - (i === 0 ? 0.8 : 0), to: r.x1 + 0.8, at: ZW, out: 1 });
  wall({ axis: 'z', from: -ZW, to: ZW, at: r.x1, out: 1, gap: r.door });
  G.nav.block(r.x1 - 0.3, r.x1 + 1.1, -ZW - 1, r.door[0], 1); G.nav.block(r.x1 - 0.3, r.x1 + 1.1, r.door[1], ZW + 1, 1);
  G.doors[i] = shutter(r.x1, r.door[0], r.door[1]);
  const n0 = G.covers.length;
  const props = LAYOUT[i]((type, x, z, opt = {}) => buildCover(type, x, z, { ...opt, room: i }));
  for (let k = n0; k < G.covers.length; k++) { room.covers.push(G.covers[k]); makeSlots(G.covers[k]); }
  const east = room.covers.filter((c) => c.wall && c.cutAxis === 'x' && c.at === r.x1)[0]; jambs(room, east, r.x1, r.door[0], r.door[1], i, i + 1);
  if (i === 0) { const west = room.covers.filter((c) => c.wall && c.cutAxis === 'x' && c.at === r.x0)[0]; jambs(room, west, r.x0 - 0.8, -2.6, 2.6, 0, 0); }
  const H = { barrel: 0.46, drum: 0.46, cone: 0.27, box: 0.21, tire: 0.14, trash: 0.3 };
  for (const [type, list] of Object.entries(props)) for (const [x, z] of list) room.props.push(G.props.add(type, x, H[type], z));
  for (const w of room.covers) if (w.wall) G.walls.push(w);
  return room;
}
export function disposeRoom(i) {
  const room = G.rooms[i]; if (!room || room.gone) return; room.gone = true;
  for (const cv of room.covers) disposeCover(cv);
  G.covers = G.covers.filter((c) => !room.covers.includes(c)); G.slots = G.slots.filter((s) => !s.dead); G.walls = G.walls.filter((w) => !room.covers.includes(w));
  for (const p of room.props) G.props.remove(p);
  for (const c of G.chunks.dyn) if (!c.gone && c.body.translation().x < room.x1) G.chunks.remove(c);
  const d = G.doors[i - 1]; if (d) { G.scene.remove(d.mesh); }
}

// Cut away the upper part of whichever walls stand between the camera and the player, so the room is always visible.
export function updateWallCuts(camDir, p) {
  for (const w of G.walls) {
    const a = w.cutAxis, cut = Math.abs(camDir[a]) > 0.3 && (w.at - p[a]) * camDir[a] > 0;
    if (cut === w.cut) continue; w.cut = cut;
    for (const ch of w.chunks) if (ch.gr >= 3) G.chunks.setVisible(ch, !cut);
  }
}
