import * as THREE from 'three';
import { G, GROUP, groups, rand, ARENA, PIX } from './g.js';
import { RAPIER, addStaticBox } from './physics.js';
import { audio } from './audio.js';

const DENS = { concrete: 2.2, brick: 1.8, wood: 0.6, metal: 1.4, sand: 1.5, glass: 0.8 };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0), _IQ = { x: 0, y: 0, z: 0, w: 1 };

// ---- surface textures: mapped in the cover's rest space so the seams between pieces are invisible ----
function tex(draw, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const speck = (x, S, n, lo, hi, a, w = 2) => { for (let i = 0; i < n; i++) { const v = (lo + Math.random() * (hi - lo)) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(Math.random() * S, Math.random() * S, w, w); } };
const TEX = {
  concrete: () => tex((x, S) => { x.fillStyle = '#d8d6d0'; x.fillRect(0, 0, S, S); speck(x, S, 5000, 150, 255, 0.35); speck(x, S, 60, 60, 110, 0.5, 3);
    for (let i = 0; i < 7; i++) { const g = x.createLinearGradient(0, 0, 0, S); const px = Math.random() * S; g.addColorStop(0, 'rgba(60,55,45,0.22)'); g.addColorStop(1, 'rgba(60,55,45,0)'); x.fillStyle = g; x.fillRect(px, 0, 6 + Math.random() * 18, S); } }),
  brick: () => tex((x, S) => { x.fillStyle = '#8f8a82'; x.fillRect(0, 0, S, S); const bw = S / 4, bh = S / 12, cols = ['#8a4a3a', '#7d4335', '#94553f', '#6f3d31', '#85503f', '#9a5a44'];
    for (let r = 0; r < 12; r++) for (let c = -1; c < 4; c++) { x.fillStyle = cols[(Math.random() * cols.length) | 0]; x.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1.5, r * bh + 1.5, bw - 3, bh - 3); }
    speck(x, S, 2500, 0, 60, 0.12); }),
  wood: () => tex((x, S) => { x.fillStyle = '#e2d2b4'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(90,60,30,${Math.random() * 0.16})`; x.fillRect(Math.random() * S, Math.random() * S, 30 + Math.random() * 90, 1.5); }
    x.fillStyle = 'rgba(40,25,12,0.75)'; for (let i = 0; i < 4; i++) x.fillRect(0, i * S / 4, S, 3);
    x.fillStyle = 'rgba(40,25,12,0.35)'; x.fillRect(0, 0, 3, S); x.fillRect(S / 2, 0, 2, S); }),
  metal: () => tex((x, S) => { x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, S, S); speck(x, S, 2500, 170, 255, 0.25);
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(95,55,25,${0.1 + Math.random() * 0.25})`; const px = Math.random() * S, py = Math.random() * S; x.fillRect(px, py, 2 + Math.random() * 5, 8 + Math.random() * 40); }
    speck(x, S, 40, 40, 90, 0.4, 3); }),
  sand: () => tex((x, S) => { x.fillStyle = '#ddd2b8'; x.fillRect(0, 0, S, S); x.strokeStyle = 'rgba(70,55,30,0.22)'; x.lineWidth = 1;
    for (let i = 0; i < S; i += 5) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); } speck(x, S, 1500, 80, 255, 0.2); }, 128),
  glass: () => tex((x, S) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, S, S); }, 8),
};
// pixel mode: the same surfaces as tiny hand-ruled textures (about 16 px to the metre), unfiltered
const ptx = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); const h = (a, b) => { let n = (a * 374761393 + b * 668265263 + size * 31) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { x.fillStyle = draw(i, j, h); x.fillRect(i, j, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
const PIXTEX = {
  concrete: () => ptx(32, (i, j, h) => (j % 16 === 0 ? '#8e8c88' : h(i >> 3, j >> 3) > 0.6 ? '#dedcd6' : h(i, j) > 0.95 ? '#f0eee8' : h(i, j) < 0.04 ? '#a8a6a0' : '#cbc9c3')),
  brick: () => ptx(32, (i, j, h) => { const r = j >> 2, ii = (i + (r & 1) * 4) & 7; if (j % 4 === 0 || ii === 0) return '#6f6a62'; const k = h((i + (r & 1) * 4) >> 3, r); return j % 4 === 1 ? (k > 0.5 ? '#a8604a' : '#9a5540') : k > 0.7 ? '#94553f' : k > 0.35 ? '#85493a' : '#753f32'; }),
  wood: () => ptx(16, (i, j, h) => (j % 4 === 0 ? '#5a4630' : i === 0 ? '#8a7454' : j % 4 === 1 ? '#f0e2c6' : h(i >> 1, j) > 0.8 ? '#cdbb98' : '#e2d2b4')),
  metal: () => ptx(32, (i, j, h) => (j % 16 === 0 || i % 16 === 0 ? '#8a8a8a' : (j % 16 === 1 || i % 16 === 1) ? '#f2f2f2' : (i % 16 === 3 && j % 16 === 3) ? '#8a8a8a' : h(i >> 2, j >> 1) > 0.88 ? '#b89a80' : h(i, j) > 0.94 ? '#eeeeee' : '#d4d4d4')),
  sand: () => ptx(8, (i, j) => ((i + j) & 1 ? '#ddd2b8' : '#c4b898')),
  glass: () => ptx(8, () => '#ffffff'),
};
const MATS = { concrete: { cap: 2200, tile: 0.5, rough: 0.92 }, brick: { cap: 4600, tile: 1, rough: 0.9 }, wood: { cap: 3000, tile: 1, rough: 0.85 }, metal: { cap: 4200, tile: 0.5, rough: 0.5, metal: 0.25 }, sand: { cap: 500, tile: 2, rough: 1 }, glass: { cap: 300, tile: 1, rough: 0.15, metal: 0.3 } };
const TCACHE = {};
const MAX_DYN = 300;

export class Chunks {
  constructor(scene) {
    this.sets = {}; this.dyn = []; this.dirtyCovers = new Set();
    for (const [name, d] of Object.entries(MATS)) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const rest = new THREE.InstancedBufferAttribute(new Float32Array(d.cap * 3), 3), size = new THREE.InstancedBufferAttribute(new Float32Array(d.cap * 3), 3);
      geo.setAttribute('aRest', rest); geo.setAttribute('aSize', size);
      const mat = new THREE.MeshStandardMaterial({ roughness: d.rough, metalness: d.metal || 0.02, map: (TCACHE[name] ||= (PIX ? PIXTEX : TEX)[name]()) });
      mat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec3 aSize; varying vec3 vTp; varying vec3 vTn;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = aRest + position * aSize; vTn = normal;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;')
          .replace('#include <map_fragment>', `vec3 an = abs(vTn); vec2 tuv = an.y > 0.5 ? vTp.xz : (an.x > 0.5 ? vTp.zy : vTp.xy);\ndiffuseColor *= texture2D(map, tuv * ${d.tile.toFixed(2)});`);
      };
      const mesh = new THREE.InstancedMesh(geo, mat, d.cap); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      for (let i = 0; i < d.cap; i++) { mesh.setMatrixAt(i, _zero); mesh.setColorAt(i, _c.set(0xffffff)); }
      const free = []; for (let i = d.cap - 1; i >= 0; i--) free.push(i);
      this.sets[name] = { mesh, free, rest, size, dirty: false }; scene.add(mesh);
    }
  }
  collider(ch, body, local) {
    const cd = RAPIER.ColliderDesc.cuboid(ch.size.x * 0.495, ch.size.y * 0.495, ch.size.z * 0.495).setDensity(DENS[ch.mat] || 1.5).setFriction(0.8).setRestitution(0.08).setCollisionGroups(groups(GROUP.CHUNK, 0xffff));
    if (local) cd.setTranslation(ch.pos.x, ch.pos.y, ch.pos.z);
    ch.col = G.world.createCollider(cd, body); G.colliderInfo.set(ch.col.handle, { type: 'chunk', chunk: ch });
  }
  add(o) {
    const set = this.sets[o.mat]; const i = set.free.pop(); if (i === undefined) return null;
    const ch = { set, i, body: null, col: null, size: o.size.clone(), pos: o.pos.clone(), color: new THREE.Color(o.color), chip: o.chip ?? o.color, hp: o.hp, mat: o.mat, cover: o.cover || null, fixed: !!o.fixed, gone: false, nb: [], grounded: false, mark: 0, maxHp: o.hp, layers: o.layers || 1, axis: o.axis, layerT: o.layerT };
    set.rest.setXYZ(i, o.pos.x, o.pos.y, o.pos.z); set.size.setXYZ(i, o.size.x, o.size.y, o.size.z); set.rest.needsUpdate = set.size.needsUpdate = true;
    _m.compose(o.pos, _q.set(0, 0, 0, 1), o.size); set.mesh.setMatrixAt(i, _m); set.mesh.setColorAt(i, ch.color); set.dirty = true;
    if (o.fixed) this.collider(ch, o.cover.body, true);
    else { ch.body = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.pos.x, o.pos.y, o.pos.z).setLinearDamping(0.2).setAngularDamping(0.6)); this.collider(ch, ch.body, false); if (o.vel) ch.body.setLinvel(o.vel, true); ch.body.setAngvel({ x: rand(-6, 6), y: rand(-6, 6), z: rand(-6, 6) }, true); this.dyn.push(ch); }
    return ch;
  }
  remove(ch) {
    if (ch.gone) return; ch.gone = true;
    G.colliderInfo.delete(ch.col.handle);
    if (ch.body) G.world.removeRigidBody(ch.body); else G.world.removeCollider(ch.col, false);
    ch.set.mesh.setMatrixAt(ch.i, _zero); ch.set.free.push(ch.i); ch.set.dirty = true;
  }
  // hide/show a piece without touching its physics (used to cut away walls between the camera and the action)
  setVisible(ch, vis) { ch.hidden = !vis; if (ch.gone || !ch.fixed) return; if (vis) { _m.compose(ch.pos, _q.set(0, 0, 0, 1), ch.size); ch.set.mesh.setMatrixAt(ch.i, _m); } else ch.set.mesh.setMatrixAt(ch.i, _zero); ch.set.dirty = true; }
  left(ch) { const cv = ch.cover; if (!cv) return; cv.alive--; this.dirtyCovers.add(cv); if (!cv.dead && !cv.wall && !cv.permanent && cv.alive / cv.total < 0.45) { cv.dead = true; G.onCoverDead?.(cv); } }
  // fixed piece comes loose and becomes a rigid body
  breakOff(ch, vel) {
    if (ch.gone || !ch.fixed) return;
    ch.fixed = false; this.left(ch);
    G.colliderInfo.delete(ch.col.handle); G.world.removeCollider(ch.col, false);
    ch.size.set(ch.size.x * rand(0.55, 0.95), ch.size.y * rand(0.55, 0.95), ch.size.z * rand(0.55, 0.95)); // irregular rubble, not tidy cubes
    ch.body = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(ch.pos.x, ch.pos.y, ch.pos.z).setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4)))).setLinearDamping(0.2).setAngularDamping(0.6));
    this.collider(ch, ch.body, false);
    if (vel) { ch.body.setLinvel(vel, true); ch.body.setAngvel({ x: rand(-6, 6), y: rand(-6, 6), z: rand(-6, 6) }, true); }
    this.dyn.push(ch);
    while (this.dyn.length > MAX_DYN) { const old = this.dyn.shift(); if (!old.gone) this.remove(old); }
  }
  pulverize(ch, dir) {
    if (ch.gone) return; const t = ch.body ? ch.body.translation() : ch.pos; _p.set(t.x, t.y, t.z);
    G.fx.chips(_p, dir, 4, ch.chip, 4.5, Math.min(ch.size.x, ch.size.y, ch.size.z) * 0.45);
    const wasFixed = ch.fixed; ch.fixed = false; this.remove(ch); if (wasFixed) this.left(ch);
  }
  // structural walls are several layers deep: losing a layer leaves a dent, not a hole
  recede(ch, dir) {
    const ax = ch.axis, t = ch.layerT, sg = ch.inward || (dir[ax] >= 0 ? 1 : -1), set = ch.set;
    _p.copy(ch.pos); _p[ax] -= sg * (ch.size[ax] / 2 - t / 2);
    G.fx.chips(_p, _n.set(0, 0, 0).setComponent(ax === 'x' ? 0 : 2, -sg), 5, ch.chip, 4, 0.07);
    if (Math.random() < 0.45) this.add({ pos: _p, size: _s.set(rand(0.1, 0.2), rand(0.08, 0.16), rand(0.1, 0.2)), color: ch.chip, hp: 10, mat: ch.mat, vel: { x: (ax === 'x' ? -sg : rand(-0.5, 0.5)) * rand(1, 2.5), y: rand(0.5, 2), z: (ax === 'z' ? -sg : rand(-0.5, 0.5)) * rand(1, 2.5) } });
    ch.pos[ax] += sg * t / 2; ch.size[ax] -= t; ch.layers--; ch.hp = ch.maxHp; ch.color.set(0xb9aa9c).multiplyScalar(0.75 + 0.08 * ch.layers);
    set.rest.setXYZ(ch.i, ch.pos.x, ch.pos.y, ch.pos.z); set.size.setXYZ(ch.i, ch.size.x, ch.size.y, ch.size.z); set.rest.needsUpdate = set.size.needsUpdate = true;
    _m.compose(ch.pos, _q.set(0, 0, 0, 1), ch.size); set.mesh.setMatrixAt(ch.i, ch.hidden ? _zero : _m); set.mesh.setColorAt(ch.i, ch.color); set.dirty = true;
    G.colliderInfo.delete(ch.col.handle); G.world.removeCollider(ch.col, false); this.collider(ch, ch.cover.body, true);
  }
  // a piece that ran out of health: knock it out as rubble, or grind it to bits
  destroy(ch, dir, power) {
    if (ch.gone) return;
    if (ch.fixed && ch.layers > 1) return this.recede(ch, dir);
    if (ch.fixed && ch.mat !== 'glass' && Math.random() < 0.6) this.breakOff(ch, { x: (dir.x * rand(0.3, 1) + rand(-0.4, 0.4)) * power, y: rand(0.3, 1.1) * power, z: (dir.z * rand(0.3, 1) + rand(-0.4, 0.4)) * power });
    else this.pulverize(ch, dir);
  }
  damage(ch, dmg, point, dir, normal) {
    if (ch.gone) return;
    G.fx.impact(point, normal, ch.mat === 'sand' ? 'concrete' : ch.mat === 'glass' ? 'metal' : ch.mat, ch.chip);
    if (!ch.fixed) {
      ch.hp -= dmg; if (ch.hp <= 0) this.pulverize(ch, normal);
      else { const m = ch.body.mass(); ch.body.applyImpulseAtPoint({ x: dir.x * 3 * m, y: 1.5 * m, z: dir.z * 3 * m }, point, true); }
      return;
    }
    ch.hp -= dmg; let broke = 0;
    for (const n of ch.nb) if (n.fixed && !n.gone) { n.hp -= dmg * 0.45; if (n.hp <= 0) { this.destroy(n, dir, 2.2); broke++; } }
    if (ch.hp <= 0) { this.destroy(ch, dir, 2.6); broke++; }
    if (broke) { audio.crumble(Math.min(1, 0.3 + broke * 0.15)); G.fx.dust(point, 2 + broke, 0.15, 1.4, 0.7, 0.55, 0.28); }
  }
  // anything no longer connected to the ground through intact neighbours falls
  settle(cv) {
    const stamp = ++this.stamp || (this.stamp = 1), stack = [];
    for (const c of cv.chunks) if (c.fixed && !c.gone && c.grounded) { c.mark = stamp; stack.push(c); }
    while (stack.length) { const c = stack.pop(); for (const n of c.nb) if (n.fixed && !n.gone && n.mark !== stamp) { n.mark = stamp; stack.push(n); } }
    let fell = 0;
    for (const c of cv.chunks) if (c.fixed && !c.gone && c.mark !== stamp) { fell++; if (fell <= 60) this.breakOff(c, { x: rand(-0.5, 0.5), y: rand(-0.3, 0.3), z: rand(-0.5, 0.5) }); else this.pulverize(c, _UP); }
    if (fell > 3) { audio.crumble(1); G.fx.shake(0.12); }
    if (cv.decor && cv.decor.length && cv.alive / cv.total < 0.78) { for (const d of cv.decor) d.pop(); cv.decor.length = 0; }
  }
  sync() {
    if (this.dirtyCovers.size) { const list = [...this.dirtyCovers]; this.dirtyCovers.clear(); for (const cv of list) this.settle(cv); }
    let w = 0;
    for (let k = 0; k < this.dyn.length; k++) {
      const ch = this.dyn[k]; if (ch.gone) continue; this.dyn[w++] = ch;
      if (ch.body.isSleeping() && ch.synced) continue;
      const t = ch.body.translation(), r = ch.body.rotation();
      if (t.y < -6) { this.remove(ch); continue; }
      _m.compose(_p.set(t.x, t.y, t.z), _q.set(r.x, r.y, r.z, r.w), ch.size); ch.set.mesh.setMatrixAt(ch.i, _m);
      ch.synced = ch.body.isSleeping(); ch.set.dirty = true;
    }
    this.dyn.length = w;
    for (const s of Object.values(this.sets)) if (s.dirty) { s.mesh.instanceMatrix.needsUpdate = true; s.mesh.instanceColor.needsUpdate = true; s.dirty = false; }
  }
}
const _UP = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3();

// ---------- cover blueprints (local space: length along X, origin on ground). Many small pieces, one seamless surface ----------
const tint = (hex, v) => _c.set(hex).multiplyScalar(1 + rand(-v, v)).getHex();
// hollow shell of a voxel shape: keeps only cells with an exposed face
function shell(nx, ny, nz, solid, make) {
  const S = (i, k, j) => i >= 0 && k >= 0 && j >= 0 && i < nx && k < ny && j < nz && solid(i, k, j);
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) for (let j = 0; j < nz; j++) {
    if (!S(i, k, j)) continue;
    if (S(i - 1, k, j) && S(i + 1, k, j) && S(i, k - 1, j) && S(i, k + 1, j) && S(i, k, j - 1) && S(i, k, j + 1)) continue;
    make(i, k, j);
  }
}
const B = {
  barrier(o) {
    const out = [], len = o.len || 3, n = Math.round(len / 0.2), w = len / n, col = 0xa3a19a;
    const rows = [[0.62, 3], [0.62, 3], [0.5, 2], [0.4, 2], [0.36, 2], [0.36, 2]];
    rows.forEach(([depth, nd], r) => { for (let i = 0; i < n; i++) for (let d = 0; d < nd; d++) {
      const haz = o.hazard && (r === 3 || r === 4), c = haz ? (((i + r) >> 1) % 2 ? 0x2c2c2c : 0xc9a227) : col;
      out.push({ x: (i + 0.5) * w - len / 2, y: 0.1 + r * 0.2, z: (d + 0.5) * depth / nd - depth / 2, sx: w, sy: 0.2, sz: depth / nd, color: c, chip: haz ? c : 0x8f8d86, hp: 30, mat: 'concrete' });
    } });
    return out;
  },
  brick(o) {
    const out = [], len = o.len || 3.5, n = Math.round(len / 0.25), w = len / n, t = tint(0xffffff, 0.06);
    for (let r = 0; r < 8; r++) for (let i = 0; i < n; i++) for (let d = 0; d < 2; d++)
      out.push({ x: (i + 0.5) * w - len / 2, y: 0.078 + r * 0.156, z: (d - 0.5) * 0.16, sx: w, sy: 0.156, sz: 0.16, color: t, chip: 0x8a4a3a, hp: 22, mat: 'brick' });
    return out;
  },
  crates(o) {
    const out = [];
    const crate = (cx, cy, cz, s, c) => { const u = s / 4; shell(4, 4, 4, () => true, (i, k, j) => out.push({ x: cx + (i - 1.5) * u, y: cy + (k + 0.5) * u, z: cz + (j - 1.5) * u, sx: u, sy: u, sz: u, color: c, chip: 0x9a7748, hp: 13, mat: 'wood' })); };
    crate(-0.5, 0, 0, 1.0, o.olive ? 0x7c8458 : 0xc49a62); crate(0.5, 0, 0, 1.0, o.olive ? 0x868c60 : 0xb48a56); crate(0, 1.0, 0, 0.8, o.olive ? 0x6f7650 : 0xd0a66c);
    if (o.extra) crate(1.47, 0, 0.05, 0.9, o.olive ? 0x7c8458 : 0xc49a62);
    return out;
  },
  dumpster() {
    const out = [], u = 0.22;
    shell(10, 6, 5, () => true, (i, k, j) => out.push({ x: (i - 4.5) * u, y: (k + 0.5) * u, z: (j - 2) * u, sx: u, sy: u, sz: u, color: k === 5 ? 0x2f4036 : k === 0 ? 0x33453a : 0x4a6b55, chip: 0x3f5a48, hp: 55, mat: 'metal' }));
    return out;
  },
  // thick column: concrete sheds in layers off every face, but the reinforced core never goes
  pillar() {
    const out = [], rows = 20, rh = 0.25, t = 0.3, core = 0.4, W = core + 2 * t;
    for (let k = 0; k < rows; k++) {
      const color = k < 4 ? 0xc9a227 : k === 4 ? 0x2a2a2a : 0xa09e97, y = (k + 0.5) * rh, base = { color, chip: 0x8a8882, hp: 22, mat: 'concrete', layers: 3, layerT: t / 3, fix: true };
      for (const sx of [-1, 1]) for (let c = 0; c < 3; c++) out.push({ ...base, x: sx * (core / 2 + t / 2), y, z: (c - 1) * W / 3, sx: t, sy: rh, sz: W / 3, axis: 'x', inward: -sx });
      for (const sz of [-1, 1]) out.push({ ...base, x: 0, y, z: sz * (core / 2 + t / 2), sx: core, sy: rh, sz: t, axis: 'z', inward: -sz });
    }
    out.core = { w: core, h: rows * rh }; out.permanent = true;
    return out;
  },
  // goods on a wooden pallet: sacks soak fire, cartons shred
  pallet(o) {
    const out = [], u = 0.24, h = o.h || 5, sacks = o.kind === 'sacks';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) out.push({ x: (i - 2) * u, y: 0.07, z: (j - 1.5) * u, sx: u, sy: 0.14, sz: u, color: 0xb89a6a, chip: 0x9a7748, hp: 14, mat: 'wood' });
    const base = sacks ? 0xb8a67a : o.kind === 'wrap' ? 0xcfd3d6 : 0xb58f5c;
    shell(5, h, 4, () => true, (i, k, j) => out.push({ x: (i - 2) * u, y: 0.14 + (k + 0.5) * u, z: (j - 1.5) * u, sx: u, sy: u, sz: u, color: sacks ? ((k % 2) ? 0xb8a67a : 0xa8966c) : base, chip: sacks ? 0x9b8a62 : 0xa88556, hp: sacks ? 36 : 11, mat: sacks ? 'sand' : 'wood' }));
    return out;
  },
  // pallet racking: crouch behind the floor stock, stand and fire through the gap under the first shelf
  rack() {
    const out = [], u = 0.3, L = 3.6, blue = 0x2f4f7a, orange = 0xd0661c, decks = [1.7, 2.9];
    for (const px of [-1.76, 0, 1.76]) for (const pz of [-0.41, 0.41]) for (let k = 0; k < 12; k++) out.push({ x: px, y: 0.15 + k * 0.3, z: pz, sx: 0.08, sy: 0.3, sz: 0.08, color: blue, chip: blue, hp: 26, mat: 'metal' });
    for (const dy of decks) {
      for (const pz of [-0.41, 0.41]) for (let i = 0; i < 12; i++) out.push({ x: (i + 0.5) * u - L / 2, y: dy - 0.05, z: pz, sx: u, sy: 0.1, sz: 0.06, color: orange, chip: orange, hp: 24, mat: 'metal' });
      for (let i = 0; i < 6; i++) out.push({ x: (i + 0.5) * 0.6 - L / 2, y: dy + 0.025, z: 0, sx: 0.6, sy: 0.05, sz: 0.76, color: 0xc2a878, chip: 0x9a7748, hp: 12, mat: 'wood' });
    }
    const cols = [0xb58f5c, 0xa8834f, 0xc09a66, 0x8f7a5a, 0x6f7f8c, 0xb9b2a2];
    const stock = (g, y, h) => { const c = cols[(Math.random() * cols.length) | 0]; shell(2, h, 2, () => true, (i, k, j) => out.push({ x: g * 0.6 + (i + 0.5) * u - L / 2, y: y + (k + 0.5) * u, z: (j - 0.5) * u, sx: u * 0.97, sy: u, sz: u, color: c, chip: 0xa88556, hp: 11, mat: 'wood' })); };
    for (let g = 0; g < 6; g++) { stock(g, 0, 3 + (Math.random() < 0.5 ? 1 : 0)); if (Math.random() < 0.8) stock(g, 1.75, 2 + (Math.random() < 0.4 ? 1 : 0)); if (Math.random() < 0.6) stock(g, 2.95, 1 + (Math.random() < 0.5 ? 1 : 0)); }
    return out;
  },
  forklift() {
    const out = [], u = 0.2, yel = 0xd9a514, dk = 0x23252a, y0 = 0.2;
    const hts = [5, 5, 5, 5, 3, 3, 3, 4, 4, 4];
    shell(10, 5, 6, (i, k) => k < hts[i], (i, k, j) => out.push({ x: (i + 0.5) * u - 1.0, y: y0 + (k + 0.5) * u, z: (j - 2.5) * u, sx: u, sy: u, sz: u, color: k === 0 ? dk : (i < 4 && k === 4) ? 0xb88a10 : (i >= 4 && i <= 6 && k === 2) ? dk : yel, chip: yel, hp: 42, mat: 'metal' }));
    for (const px of [-0.55, 0.55]) for (const pz of [-0.5, 0.5]) for (let k = 0; k < 5; k++) out.push({ x: px, y: (px < 0 ? 1.2 : 1.0) + 0.1 + k * 0.2 + (px < 0 ? 0 : 0), z: pz, sx: 0.07, sy: 0.2, sz: 0.07, color: dk, chip: dk, hp: 20, mat: 'metal' });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) out.push({ x: -0.5 + i * 0.2, y: 2.23, z: (j - 2) * 0.22, sx: 0.2, sy: 0.06, sz: 0.22, color: dk, chip: dk, hp: 20, mat: 'metal' });
    for (const pz of [-0.36, 0.36]) { for (let k = 0; k < 11; k++) out.push({ x: 1.06, y: 0.125 + k * 0.25, z: pz, sx: 0.12, sy: 0.25, sz: 0.12, color: 0x3a3d42, chip: dk, hp: 40, mat: 'metal' }); for (let i = 0; i < 4; i++) out.push({ x: 1.22 + i * 0.2, y: 0.33, z: pz, sx: 0.2, sy: 0.06, sz: 0.1, color: 0x55585c, chip: dk, hp: 40, mat: 'metal' }); }
    for (const by of [0.5, 1.5, 2.5]) for (let j = 0; j < 3; j++) out.push({ x: 1.06, y: by, z: (j - 1) * 0.2, sx: 0.08, sy: 0.12, sz: 0.2, color: 0x3a3d42, chip: dk, hp: 40, mat: 'metal' });
    shell(3, 3, 4, () => true, (i, k, j) => out.push({ x: 1.3 + i * 0.24, y: 0.36 + (k + 0.5) * 0.24, z: (j - 1.5) * 0.24, sx: 0.24, sy: 0.24, sz: 0.24, color: 0xb58f5c, chip: 0xa88556, hp: 11, mat: 'wood' }));
    out.decor = []; for (const wx of [-0.6, 0.6]) for (const wz of [-0.56, 0.56]) out.decor.push({ kind: 'wheel', x: wx, y: 0.3, z: wz, s: 0.85 });
    return out;
  },
  // generator set: steel housing, vents, control panel, exhaust stack
  machine() {
    const out = [], u = 0.2, body = 0x56697a;
    const top = (i, j) => (i >= 9 && i <= 10 && j >= 1 && j <= 2) ? 11 : 7;
    shell(12, 11, 5, (i, k, j) => k < top(i, j), (i, k, j) => {
      let c = body; if (k === 0) c = 0x1f2328; else if (k >= 7) c = 0x2a2d31; else if ((k === 3 || k === 4) && (j === 0 || j === 4) && i > 1 && i < 8 && i % 2 === 0) c = 0x15181b;
      else if (i === 0 && k >= 4 && k <= 5 && j >= 1 && j <= 3) c = j === 1 ? 0xb8322a : j === 3 ? 0x3a9a4a : 0xc9ccd0; else if (k === 6) c = 0x4a5b6a;
      out.push({ x: (i + 0.5) * u - 1.2, y: (k + 0.5) * u, z: (j - 2) * u, sx: u, sy: u, sz: u, color: c, chip: body, hp: 60, mat: 'metal' });
    });
    return out;
  },
  desk() {
    const out = [], u = 0.2, wood = 0x7a5c3e;
    shell(8, 4, 4, (i, k) => k === 3 || i === 0 || i === 7 || k === 0, (i, k, j) => out.push({ x: (i - 3.5) * u, y: (k + 0.5) * u, z: (j - 1.5) * u, sx: u, sy: u, sz: u, color: k === 3 ? 0x8d6c48 : wood, chip: wood, hp: 14, mat: 'wood' }));
    for (const mx of [-0.4, 0.3]) for (let k = 0; k < 2; k++) out.push({ x: mx, y: 0.9 + k * 0.2, z: -0.2, sx: 0.4, sy: 0.2, sz: 0.08, color: 0x14171a, chip: 0x30343a, hp: 8, mat: 'glass' });
    return out;
  },
  server() {
    const out = [], u = 0.2;
    shell(3, 10, 4, () => true, (i, k, j) => out.push({ x: (i - 1) * u, y: (k + 0.5) * u, z: (j - 1.5) * u, sx: u, sy: u, sz: u, color: i === 0 && k > 0 && k < 9 ? (Math.random() < 0.18 ? (Math.random() < 0.5 ? 0x2fbf5a : 0x3a8fd9) : 0x2b3138) : 0x1c2025, chip: 0x2b3138, hp: 34, mat: 'metal' }));
    return out;
  },
  conveyor() {
    const out = [], u = 0.2, green = 0x3f6b4f;
    shell(16, 5, 4, (i, k, j) => k >= 3 || j === 0 || j === 3, (i, k, j) => out.push({ x: (i + 0.5) * u - 1.6, y: (k + 0.5) * u, z: (j - 1.5) * u, sx: u, sy: u, sz: u, color: k === 4 ? (i % 2 ? 0x1c1c1e : 0x26262a) : k === 0 ? 0x23252a : green, chip: green, hp: 40, mat: 'metal' }));
    for (const bx of [-1.1, -0.1, 0.9]) if (Math.random() < 0.8) shell(2, 2, 2, () => true, (i, k, j) => out.push({ x: bx + i * u, y: 1.0 + (k + 0.5) * u, z: (j - 0.5) * u, sx: u, sy: u, sz: u, color: 0xb58f5c, chip: 0xa88556, hp: 10, mat: 'wood' }));
    return out;
  },
  sandbags(o) {
    const out = [], len = o.len || 2.8;
    for (let r = 0; r < 4; r++) {
      const n = r % 2 ? 3 : 4, w = len / 4;
      for (let i = 0; i < n; i++) { const c = tint(0xb4a274, 0.1), cx = (i - (n - 1) / 2) * w;
        for (let a = 0; a < 3; a++) for (let d = 0; d < 2; d++) out.push({ x: cx + (a - 1) * w * 0.32, y: 0.15 + r * 0.3, z: (d - 0.5) * 0.25, sx: w * 0.32, sy: 0.29, sz: 0.25, color: c, chip: 0x9b8a62, hp: 42, mat: 'sand' }); }
    }
    return out;
  },
  // sedan as a one-cell-thick voxel shell: bonnet, raked screens, cabin, boot, wheel arches, lights
  car(o) {
    const out = [], u = 0.2, nx = 22, nz = 9, y0 = 0.3, paint = o.color || 0x4a6b6a, hts = [3, 3, 3, 3, 3, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 3, 3, 3, 3];
    const arch = (i) => (i >= 3 && i <= 5) || (i >= 16 && i <= 18);
    const solid = (i, k, j) => k < hts[i] && !(k >= 3 && (j < 1 || j > nz - 2)) && !(arch(i) && (j === 0 || j === nz - 1) && k < 2);
    shell(nx, 6, nz, solid, (i, k, j) => {
      let c = paint, mat = 'metal', hp = 28, chip = paint;
      const side = j === 1 || j === nz - 2, top = k === hts[i] - 1, roof = i >= 8 && i <= 14;
      if (k >= 3 && !(roof && top) && !(roof && side && (i === 8 || i === 11 || i === 14))) { c = 0x1b2830; mat = 'glass'; hp = 8; chip = 0x9fb4bd; }
      else if (k === 0 && (i === 0 || i === nx - 1)) c = chip = 0x2b2c2e;
      else if (i === 0 && k === 1) c = chip = (j <= 2 || j >= nz - 3) ? 0xe8dcae : 0x1c1c1e;
      else if (i === nx - 1 && k === 1) c = chip = (j <= 2 || j >= nz - 3) ? 0xa01c14 : paint;
      else if (arch(i) && (j === 1 || j === nz - 2) && k < 2) c = chip = 0x141415;
      else if (k === 0) c = chip = 0x232425;
      out.push({ x: (i + 0.5) * u - nx * u / 2, y: y0 + (k + 0.5) * u, z: (j + 0.5) * u - nz * u / 2, sx: u, sy: u, sz: u, color: c, chip, hp, mat });
    });
    out.decor = []; for (const wx of [-1.3, 1.3]) for (const wz of [-0.8, 0.8]) out.decor.push({ kind: 'wheel', x: wx, y: 0.34, z: wz });
    return out;
  },
};
let wheelGeo, wheelMat, hubMat, coreMat, barMat;

export function buildCover(type, x, z, opt = {}) {
  const boxes = B[type](opt), cover = { type, x, z, chunks: [], slots: [], dead: false, tall: type === 'pillar' || type === 'server', total: 0, alive: 0, decor: [], meshes: [], bodies: [], room: opt.room };
  if (boxes.permanent) cover.permanent = true;
  if (boxes.core) { // exposed as the concrete comes away: dark aggregate and rebar
    coreMat ||= new THREE.MeshStandardMaterial({ color: 0x5a5853, roughness: 1 }); barMat ||= new THREE.MeshStandardMaterial({ color: 0x6a3d22, roughness: 0.8, metalness: 0.2 });
    const c = boxes.core, m = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.w), coreMat); m.position.set(x, c.h / 2, z); m.castShadow = m.receiveShadow = true; G.scene.add(m);
    for (const bx of [-1, 1]) for (const bz of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, c.h, 6), barMat); r.position.set(bx * (c.w / 2 + 0.01), 0, bz * (c.w / 2 + 0.01)); m.add(r); }
    for (let ry = 0.35; ry < c.h; ry += 0.5) { const tie = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.07, 0.025, c.w + 0.07), barMat); tie.position.y = ry - c.h / 2; m.add(tie); }
    cover.bodies.push(addStaticBox(x, c.h / 2, z, c.w / 2, c.h / 2, c.w / 2)); cover.meshes.push(m);
  }
  cover.body = G.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const swap = opt.axis === 'z';
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, minY = 1e9;
  for (const b of boxes) {
    if (swap) { [b.x, b.z] = [b.z, b.x]; [b.sx, b.sz] = [b.sz, b.sx]; }
    const pos = new THREE.Vector3(x + b.x, b.y, z + b.z), size = new THREE.Vector3(b.sx, b.sy, b.sz);
    const ch = G.chunks.add({ pos, size, color: b.color, chip: b.chip, hp: b.hp, mat: b.mat, cover, fixed: true, layers: b.layers, axis: b.axis, layerT: b.layerT });
    if (!ch) continue; cover.chunks.push(ch); ch.inward = b.inward; ch.fix = b.fix;
    minX = Math.min(minX, pos.x - size.x / 2); maxX = Math.max(maxX, pos.x + size.x / 2);
    minZ = Math.min(minZ, pos.z - size.z / 2); maxZ = Math.max(maxZ, pos.z + size.z / 2); minY = Math.min(minY, pos.y - size.y / 2);
  }
  // adjacency (face contact) + which pieces rest on the ground
  const cs = cover.chunks, E = 0.02;
  for (let a = 0; a < cs.length; a++) {
    const A = cs[a]; A.grounded = A.fix || A.pos.y - A.size.y / 2 < minY + 0.25;
    for (let b = a + 1; b < cs.length; b++) {
      const Bc = cs[b], gx = Math.abs(A.pos.x - Bc.pos.x) - (A.size.x + Bc.size.x) / 2; if (gx > E) continue;
      const gy = Math.abs(A.pos.y - Bc.pos.y) - (A.size.y + Bc.size.y) / 2; if (gy > E) continue;
      const gz = Math.abs(A.pos.z - Bc.pos.z) - (A.size.z + Bc.size.z) / 2; if (gz > E) continue;
      if ((gx > -E ? 1 : 0) + (gy > -E ? 1 : 0) + (gz > -E ? 1 : 0) > 1) continue; // shared face or overlap, not just an edge
      A.nb.push(Bc); Bc.nb.push(A);
    }
  }
  for (const d of boxes.decor || []) {
    wheelGeo ||= new THREE.CylinderGeometry(0.34, 0.34, 0.22, 18).rotateX(Math.PI / 2); wheelMat ||= new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.95 }); hubMat ||= new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.4, metalness: 0.3 });
    const m = new THREE.Mesh(wheelGeo, wheelMat); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 12).rotateX(Math.PI / 2), hubMat); m.add(hub);
    const lx = swap ? d.z : d.x, lz = swap ? d.x : d.z; m.position.set(x + lx, d.y, z + lz); if (d.s) m.scale.setScalar(d.s); if (swap) m.rotation.y = Math.PI / 2; m.castShadow = true; G.scene.add(m);
    cover.meshes.push(m); cover.decor.push({ mesh: m, pop: () => { G.scene.remove(m); const p = G.props.add('tire', m.position.x, m.position.y, m.position.z, { upright: true, rot: swap ? Math.PI / 2 : 0 }); p.body.setLinvel({ x: rand(-2, 2), y: rand(1, 3), z: rand(-2, 2) }, true); } });
  }
  cover.total = cover.alive = cs.length;
  cover.fp = { minX, maxX, minZ, maxZ };
  G.nav.block(minX - 0.3, maxX + 0.3, minZ - 0.3, maxZ + 0.3, 1);
  G.covers.push(cover);
  return cover;
}

// structural wall: one piece per 0.4 m cell, four 0.2 m layers deep. Fire leaves dents before it ever opens a hole.
export function buildWall({ axis, from, to, at, out, height = 3.2, gap, room }) {
  const cover = { type: 'wall', wall: true, chunks: [], slots: [], dead: false, tall: true, total: 0, alive: 0, decor: [], meshes: [], bodies: [], room, cutAxis: axis === 'x' ? 'z' : 'x', at, cut: false };
  cover.body = G.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const c = 0.4, T = 0.8, n = Math.round((to - from) / c), rows = Math.round(height / c), thick = axis === 'x' ? 'z' : 'x';
  for (let i = 0; i < n; i++) {
    const a = from + (i + 0.5) * c; if (gap && a > gap[0] && a < gap[1]) continue;
    for (let r = 0; r < rows; r++) {
      const pos = axis === 'x' ? new THREE.Vector3(a, (r + 0.5) * c, at + out * T / 2) : new THREE.Vector3(at + out * T / 2, (r + 0.5) * c, a);
      const size = axis === 'x' ? new THREE.Vector3(c, c, T) : new THREE.Vector3(T, c, c);
      const ch = G.chunks.add({ pos, size, color: r < 3 ? 0xd9d2c8 : 0xffffff, chip: 0x8a4a3a, hp: 55, mat: 'brick', cover, fixed: true, layers: 4, axis: thick, layerT: 0.2 });
      if (!ch) continue; ch.gi = i; ch.gr = r; ch.grounded = r === 0 || r === rows - 1; cover.chunks.push(ch);
    }
  }
  const map = new Map(); for (const ch of cover.chunks) map.set(ch.gi * 100 + ch.gr, ch);
  for (const ch of cover.chunks) for (const [di, dr] of [[1, 0], [0, 1]]) { const o = map.get((ch.gi + di) * 100 + ch.gr + dr); if (o) { ch.nb.push(o); o.nb.push(ch); } }
  cover.total = cover.alive = cover.chunks.length;
  cover.fp = axis === 'x' ? { minX: from, maxX: to, minZ: Math.min(at, at + out * T), maxZ: Math.max(at, at + out * T) } : { minX: Math.min(at, at + out * T), maxX: Math.max(at, at + out * T), minZ: from, maxZ: to };
  G.covers.push(cover); return cover;
}
// remove everything a cover owns (used when a cleared room is left behind)
export function disposeCover(cv) {
  if (cv.jamb) { for (const s of cv.slots) s.dead = true; cv.dead = true; return; }
  for (const ch of cv.chunks) if (!ch.gone) G.chunks.remove(ch);
  G.world.removeRigidBody(cv.body); for (const b of cv.bodies) G.world.removeRigidBody(b); for (const m of cv.meshes) G.scene.remove(m);
  for (const s of cv.slots) s.dead = true; cv.dead = true;
}

// slots: positions hugging each face of a cover footprint
export function makeSlots(cover) {
  const { minX, maxX, minZ, maxZ } = cover.fp, off = 0.62, out = [];
  const side = (len, fn) => { const n = cover.tall ? 1 : Math.max(1, Math.round(len / 1.15)); for (let i = 0; i < n; i++) fn(((i + 0.5) / n - 0.5) * len); };
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  side(maxZ - minZ, (t) => { out.push([maxX + off, cz + t, -1, 0]); out.push([minX - off, cz + t, 1, 0]); });
  side(maxX - minX, (t) => { out.push([cx + t, maxZ + off, 0, -1]); out.push([cx + t, minZ - off, 0, 1]); });
  for (const [x, z, nx, nz] of out) {
    if (x < ARENA.minX + 0.4 || x > ARENA.maxX - 0.4 || z < ARENA.minZ + 0.4 || z > ARENA.maxZ - 0.4) continue;
    if (G.nav.blocked(x, z)) continue;
    const s = { pos: new THREE.Vector3(x, 0, z), normal: new THREE.Vector3(nx, 0, nz), cover, occupant: null };
    cover.slots.push(s); G.slots.push(s);
  }
}

// ---------- loose physics props ----------
const PG = {}, PM = {};
function propAssets() {
  if (PG.barrel) return;
  PG.barrel = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14); PG.band = new THREE.CylinderGeometry(0.315, 0.315, 0.05, 14);
  PG.cone = new THREE.ConeGeometry(0.17, 0.5, 10); PG.coneBase = new THREE.BoxGeometry(0.34, 0.04, 0.34);
  PG.box = new THREE.BoxGeometry(0.5, 0.4, 0.45); PG.tire = new THREE.TorusGeometry(0.26, 0.12, 8, 14).rotateX(Math.PI / 2);
  PG.trash = new THREE.IcosahedronGeometry(0.32, 1).scale(1, 0.8, 1); PG.nade = new THREE.SphereGeometry(0.09, 8, 6);
  const M = (c, r = 0.8, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  PM.barrel = M(0x8e2a1e, 0.6, 0.4); PM.band = M(0x2a2a2a, 0.5, 0.6); PM.barrelB = M(0x2d4a63, 0.6, 0.4);
  PM.cone = M(0xd2571c); PM.stripe = M(0xe8e4dc); PM.box = M(0x9c7d55, 0.95, 0); PM.tire = M(0x141414, 0.95, 0); PM.trash = M(0x1d1e21, 0.6, 0);
  PM.nade = new THREE.MeshStandardMaterial({ color: 0x20241e, emissive: 0xff2200, emissiveIntensity: 0 });
}

export class Props {
  constructor(scene) { this.scene = scene; this.list = []; propAssets(); }
  add(type, x, y, z, opt = {}) {
    let mesh, cd, mass, hp = 1e9, explosive = false, mat = 'metal';
    if (type === 'barrel') {
      mesh = new THREE.Mesh(PG.barrel, PM.barrel); for (const h of [-0.28, 0.28]) { const b = new THREE.Mesh(PG.band, PM.band); b.position.y = h; mesh.add(b); }
      cd = RAPIER.ColliderDesc.cylinder(0.45, 0.3); mass = 30; hp = 30; explosive = true;
    } else if (type === 'drum') {
      mesh = new THREE.Mesh(PG.barrel, PM.barrelB); for (const h of [-0.28, 0.28]) { const b = new THREE.Mesh(PG.band, PM.band); b.position.y = h; mesh.add(b); }
      cd = RAPIER.ColliderDesc.cylinder(0.45, 0.3); mass = 40;
    } else if (type === 'cone') {
      mesh = new THREE.Mesh(PG.cone, PM.cone); const b = new THREE.Mesh(PG.coneBase, PM.cone); b.position.y = -0.25; mesh.add(b);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.1, 10), PM.stripe); s.position.y = 0.03; mesh.add(s);
      cd = RAPIER.ColliderDesc.cylinder(0.26, 0.15); mass = 2; mat = 'wood';
    } else if (type === 'box') { mesh = new THREE.Mesh(PG.box, PM.box); cd = RAPIER.ColliderDesc.cuboid(0.25, 0.2, 0.225); mass = 1.5; mat = 'wood'; }
    else if (type === 'tire') { mesh = new THREE.Mesh(PG.tire, PM.tire); cd = RAPIER.ColliderDesc.cylinder(0.12, 0.38); mass = 8; mat = 'wood'; }
    else if (type === 'trash') { mesh = new THREE.Mesh(PG.trash, PM.trash); cd = RAPIER.ColliderDesc.ball(0.27); mass = 3; mat = 'wood'; }
    else if (type === 'nade') { mesh = new THREE.Mesh(PG.nade, PM.nade.clone()); cd = RAPIER.ColliderDesc.ball(0.09); mass = 0.5; }
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.traverse((o) => { o.castShadow = true; });
    this.scene.add(mesh);
    const body = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(type === 'trash' ? 1.2 : 0.25).setAngularDamping(type === 'trash' ? 3 : 0.6)
      .setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(opt.upright ? Math.PI / 2 : 0, opt.rot ?? rand(6.28), 0, 'YXZ'))).setCcdEnabled(type === 'nade'));
    const col = G.world.createCollider(cd.setMass(mass).setFriction(0.85).setRestitution(type === 'nade' ? 0.35 : 0.15).setCollisionGroups(groups(GROUP.PROP, 0xffff)), body);
    const p = { type, mesh, body, col, hp, explosive, mat, gone: false, fuse: -1 };
    G.colliderInfo.set(col.handle, { type: 'prop', prop: p });
    this.list.push(p); this.syncOne(p); return p;
  }
  syncOne(p) { const t = p.body.translation(), r = p.body.rotation(); p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(r.x, r.y, r.z, r.w); }
  remove(p) { if (p.gone) return; p.gone = true; this.scene.remove(p.mesh); G.colliderInfo.delete(p.col.handle); G.world.removeRigidBody(p.body); }
  damage(p, dmg, point, dir, normal) {
    if (p.gone) return;
    G.fx.impact(point, normal, p.mat, p.mesh.material.color.getHex());
    const m = p.body.mass(); p.body.applyImpulseAtPoint({ x: dir.x * Math.min(m, 6) * 3, y: Math.min(m, 6) * 1.2, z: dir.z * Math.min(m, 6) * 3 }, point, true);
    p.hp -= dmg; if (p.explosive && p.hp <= 0 && p.fuse < 0) p.fuse = 0.001;
  }
  update(dt) {
    let w = 0;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i]; if (p.gone) continue; this.list[w++] = p;
      if (p.fuse >= 0) { p.fuse -= dt; if (p.fuse <= 0 && p.explosive) { const t = p.body.translation(); const pos = new THREE.Vector3(t.x, t.y, t.z); this.remove(p); G.explode(pos, 4.6, 130, 9); continue; } }
      if (!p.body.isSleeping()) { this.syncOne(p); if (p.mesh.position.y < -6) this.remove(p); }
    }
    this.list.length = w;
  }
}
