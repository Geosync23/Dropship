import * as THREE from 'three';
import { G, GROUP, groups, rand, ARENA } from './g.js';
import { RAPIER } from './physics.js';
import { audio } from './audio.js';

const DENS = { concrete: 2.2, brick: 1.8, wood: 0.6, metal: 1.6, sand: 1.5, glass: 0.8 };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

function gritTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 500; i++) { const v = 200 + Math.random() * 55 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); }
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; x.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let grit;

export class Chunks {
  constructor(scene) {
    this.cap = 2600; grit ||= gritTexture();
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.05, map: grit }), this.cap);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    for (let i = 0; i < this.cap; i++) { this.mesh.setMatrixAt(i, _zero); this.mesh.setColorAt(i, _c.set(0xffffff)); }
    this.free = []; for (let i = this.cap - 1; i >= 0; i--) this.free.push(i);
    this.dyn = []; this.frags = []; this.dirty = false;
    scene.add(this.mesh);
  }
  add(o) {
    const i = this.free.pop(); if (i === undefined) return null;
    const q = o.quat || { x: 0, y: 0, z: 0, w: 1 };
    const desc = (o.fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic().setLinearDamping(0.2).setAngularDamping(0.5))
      .setTranslation(o.pos.x, o.pos.y, o.pos.z).setRotation(q);
    const body = G.world.createRigidBody(desc);
    const col = G.world.createCollider(RAPIER.ColliderDesc.cuboid(o.size.x * 0.49, o.size.y * 0.49, o.size.z * 0.49)
      .setDensity(DENS[o.mat] || 1.5).setFriction(0.8).setRestitution(0.1).setCollisionGroups(groups(GROUP.CHUNK, 0xffff)), body);
    const ch = {
      i, body, col, size: o.size.clone(), color: new THREE.Color(o.color), hp: o.hp, maxHp: o.hp, mat: o.mat, cover: o.cover || null,
      fixed: !!o.fixed, frag: !!o.frag, gone: false, supports: [], above: [], pos: o.pos.clone(),
    };
    G.colliderInfo.set(col.handle, { type: 'chunk', chunk: ch });
    _m.compose(o.pos, _q.set(q.x, q.y, q.z, q.w), o.size); this.mesh.setMatrixAt(i, _m); this.mesh.setColorAt(i, ch.color);
    this.dirty = true;
    if (!o.fixed) { this.dyn.push(ch); if (o.frag) this.frags.push(ch); }
    return ch;
  }
  remove(ch) {
    if (ch.gone) return; ch.gone = true;
    G.colliderInfo.delete(ch.col.handle); G.world.removeRigidBody(ch.body);
    this.mesh.setMatrixAt(ch.i, _zero); this.free.push(ch.i); this.dirty = true;
  }
  detach(ch) { // bookkeeping when a fixed chunk leaves its cover
    const cv = ch.cover; if (!cv) return;
    cv.alive--;
    if (!cv.dead && cv.alive / cv.total < 0.45) { cv.dead = true; G.onCoverDead?.(cv); }
    for (const a of ch.above) if (a.fixed && !a.gone && !a.supports.some((s) => s.fixed && !s.gone)) this.release(a);
  }
  release(ch, impulse, point) {
    if (ch.gone) return;
    if (ch.fixed) {
      ch.fixed = false; ch.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      ch.body.setLinearDamping(0.2); ch.body.setAngularDamping(0.5);
      this.dyn.push(ch); this.detach(ch);
    }
    if (impulse) { if (point) ch.body.applyImpulseAtPoint(impulse, point, true); else ch.body.applyImpulse(impulse, true); }
  }
  // break a chunk into smaller dynamic fragments
  shatter(ch, dir, power) {
    if (ch.gone) return;
    const t = ch.body.translation(), r = ch.body.rotation();
    const base = new THREE.Vector3(t.x, t.y, t.z), quat = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const wasFixed = ch.fixed; ch.fixed = false;
    const s = ch.size, dims = [s.x, s.y, s.z];
    const order = [0, 1, 2].sort((a, b) => dims[b] - dims[a]);
    const n = [1, 1, 1]; if (dims[order[0]] > 0.22) n[order[0]] = 2; if (dims[order[1]] > 0.22) n[order[1]] = 2;
    if (dims[order[0]] > 0.75) n[order[0]] = 3;
    const fs = new THREE.Vector3(s.x / n[0], s.y / n[1], s.z / n[2]);
    this.remove(ch);
    for (let a = 0; a < n[0]; a++) for (let b = 0; b < n[1]; b++) for (let c = 0; c < n[2]; c++) {
      if (Math.random() < 0.18) { G.fx.chips(base, dir, 3, ch.color, 5, Math.min(fs.x, fs.y, fs.z) * 0.6); continue; }
      const lp = new THREE.Vector3((a + 0.5) * fs.x - s.x / 2, (b + 0.5) * fs.y - s.y / 2, (c + 0.5) * fs.z - s.z / 2).applyQuaternion(quat).add(base);
      const f = this.add({ pos: lp, quat, size: _s.copy(fs).multiplyScalar(rand(0.72, 0.95)).clone(), color: _c.copy(ch.color).multiplyScalar(rand(0.75, 1.05)).getHex(), hp: 22, mat: ch.mat, frag: true });
      if (!f) continue;
      const m = f.body.mass();
      f.body.applyImpulse({ x: (dir.x * rand(0.4, 1.3) + rand(-0.5, 0.5)) * power * m, y: (rand(0.2, 1.1)) * power * m, z: (dir.z * rand(0.4, 1.3) + rand(-0.5, 0.5)) * power * m }, true);
      f.body.applyTorqueImpulse({ x: rand(-1, 1) * m * 0.3, y: rand(-1, 1) * m * 0.3, z: rand(-1, 1) * m * 0.3 }, true);
    }
    if (wasFixed) this.detach(ch);
    while (this.frags.length > 240) { const old = this.frags.shift(); if (!old.gone) this.remove(old); }
  }
  damage(ch, dmg, point, dir, normal) {
    if (ch.gone) return;
    G.fx.impact(point, normal, ch.mat === 'sand' ? 'concrete' : ch.mat, ch.color.getHex());
    ch.hp -= dmg;
    if (ch.frag) {
      if (ch.hp <= 0) { G.fx.chips(point, normal, 5, ch.color, 5, 0.06); this.remove(ch); }
      else { const m = ch.body.mass(); ch.body.applyImpulseAtPoint({ x: dir.x * 3 * m, y: 1.5 * m, z: dir.z * 3 * m }, point, true); }
      return;
    }
    if (ch.hp <= 0) {
      audio.crumble(0.6); G.fx.dust(point, 5, 0.2, 1.6, 0.9, 0.55, 0.3);
      this.shatter(ch, dir, 2.6);
    } else {
      this.mesh.setColorAt(ch.i, _c.copy(ch.color).multiplyScalar(0.55 + 0.45 * ch.hp / ch.maxHp)); this.mesh.instanceColor.needsUpdate = true;
      if (!ch.fixed) { const m = ch.body.mass(); ch.body.applyImpulseAtPoint({ x: dir.x * 2.5 * m, y: m, z: dir.z * 2.5 * m }, point, true); }
    }
  }
  sync() {
    let w = 0;
    for (let k = 0; k < this.dyn.length; k++) {
      const ch = this.dyn[k]; if (ch.gone) continue; this.dyn[w++] = ch;
      if (ch.body.isSleeping() && ch.synced) continue;
      const t = ch.body.translation(), r = ch.body.rotation();
      if (t.y < -6) { this.remove(ch); continue; }
      _m.compose(_p.set(t.x, t.y, t.z), _q.set(r.x, r.y, r.z, r.w), ch.size); this.mesh.setMatrixAt(ch.i, _m);
      ch.synced = ch.body.isSleeping(); this.dirty = true;
    }
    this.dyn.length = w;
    if (this.frags.length > 300) this.frags = this.frags.filter((f) => !f.gone);
    if (this.dirty) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.dirty = false; }
  }
}

// ---------- cover blueprints (local space: length along X, origin on ground) ----------
const vary = (hex, v = 0.1) => _c.set(hex).multiplyScalar(1 + rand(-v, v)).getHex();
const B = {
  barrier(o) {
    const out = [], len = o.len || 3, n = Math.round(len / 0.5), w = len / n, depths = [0.62, 0.46, 0.38];
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
      const haz = o.hazard && r === 1;
      out.push({ x: (i + 0.5) * w - len / 2, y: 0.2 + r * 0.4, z: 0, sx: w, sy: 0.4, sz: depths[r], color: haz ? (i % 2 ? 0x2a2a2a : 0xb89428) : vary(0x8f8d86, 0.07), hp: 70, mat: 'concrete' });
    }
    return out;
  },
  brick(o) {
    const out = [], len = o.len || 3.5, cols = [0x8a4a3a, 0x7d4335, 0x94553f, 0x6f3d31, 0x85503f];
    for (let r = 0; r < 5; r++) {
      const odd = r % 2; let x = -len / 2;
      while (x < len / 2 - 0.01) {
        const w = (odd && (x === -len / 2 || x + 0.5 > len / 2 + 0.01)) ? 0.25 : Math.min(0.5, len / 2 - x);
        out.push({ x: x + w / 2, y: 0.125 + r * 0.25, z: 0, sx: w, sy: 0.25, sz: 0.32, color: vary(cols[(Math.random() * cols.length) | 0], 0.08), hp: 42, mat: 'brick' });
        x += w;
      }
    }
    return out;
  },
  crates(o) {
    const out = [], col = o.olive ? 0x5d6442 : 0x9a7748;
    const crate = (cx, cy, cz, s, c) => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let d = 0; d < 2; d++) out.push({ x: cx + (a - 0.5) * s / 2, y: cy + (b + 0.5) * s / 2, z: cz + (d - 0.5) * s / 2, sx: s / 2, sy: s / 2, sz: s / 2, color: vary(c, 0.09), hp: 30, mat: 'wood' }); };
    crate(-0.5, 0, 0, 1.0, col); crate(0.5, 0, 0, 1.0, o.olive ? 0x666c48 : 0x8c6a3e); crate(0, 1.0, 0, 0.8, o.olive ? 0x4f5638 : 0xa5814f);
    if (o.extra) crate(1.45, 0, 0.05, 0.9, col);
    return out;
  },
  dumpster() {
    const out = [];
    for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) for (let d = 0; d < 2; d++)
      out.push({ x: (i - 1.5) * 0.55, y: 0.33 + r * 0.62, z: (d - 0.5) * 0.55, sx: 0.55, sy: 0.62, sz: 0.55, color: vary(r ? 0x34473c : 0x3f5a48, 0.06), hp: 140, mat: 'metal' });
    return out;
  },
  car(o) {
    const out = [], body = o.color || 0x4a6b6a;
    for (const sx of [-1.35, 1.35]) for (const sz of [-0.88, 0.88]) out.push({ x: sx, y: 0.31, z: sz, sx: 0.62, sy: 0.62, sz: 0.24, color: 0x18181a, hp: 60, mat: 'metal' });
    for (let i = 0; i < 6; i++) for (let d = 0; d < 2; d++) out.push({ x: (i - 2.5) * 0.7, y: 0.64, z: (d - 0.5) * 0.76, sx: 0.7, sy: 0.56, sz: 0.76, color: vary(body, 0.08), hp: 85, mat: 'metal' });
    for (let i = 0; i < 3; i++) for (let d = 0; d < 2; d++) out.push({ x: -0.9 + i * 0.6, y: 1.16, z: (d - 0.5) * 0.7, sx: 0.6, sy: 0.48, sz: 0.7, color: vary(0x1c2a33, 0.1), hp: 22, mat: 'glass' });
    for (let i = 0; i < 2; i++) out.push({ x: -0.75 + i * 0.9, y: 1.44, z: 0, sx: 0.9, sy: 0.08, sz: 1.4, color: vary(body, 0.05), hp: 50, mat: 'metal' });
    return out;
  },
  pillar() {
    const out = [];
    for (let r = 0; r < 7; r++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++)
      out.push({ x: (a - 0.5) * 0.42, y: 0.215 + r * 0.43, z: (b - 0.5) * 0.42, sx: 0.42, sy: 0.43, sz: 0.42, color: vary(0x7d7b76, 0.07), hp: 85, mat: 'concrete' });
    return out;
  },
  sandbags(o) {
    const out = [], len = o.len || 2.8;
    for (let r = 0; r < 4; r++) {
      const n = r % 2 ? 3 : 4, w = len / 4;
      for (let i = 0; i < n; i++) out.push({ x: (i - (n - 1) / 2) * w, y: 0.15 + r * 0.3, z: rand(-0.03, 0.03), sx: w * 0.97, sy: 0.3, sz: 0.5, color: vary(0x9b8a62, 0.1), hp: 115, mat: 'sand' });
    }
    return out;
  },
};

export function buildCover(type, x, z, opt = {}) {
  const boxes = B[type](opt), cover = { type, x, z, chunks: [], slots: [], dead: false, tall: type === 'pillar', total: 0, alive: 0 };
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const b of boxes) {
    if (opt.axis === 'z') { [b.x, b.z] = [b.z, b.x]; [b.sx, b.sz] = [b.sz, b.sx]; }
    const pos = new THREE.Vector3(x + b.x, b.y, z + b.z), size = new THREE.Vector3(b.sx, b.sy, b.sz);
    const ch = G.chunks.add({ pos, size, color: b.color, hp: b.hp, mat: b.mat, cover, fixed: true });
    if (!ch) continue; cover.chunks.push(ch);
    minX = Math.min(minX, pos.x - size.x / 2); maxX = Math.max(maxX, pos.x + size.x / 2);
    minZ = Math.min(minZ, pos.z - size.z / 2); maxZ = Math.max(maxZ, pos.z + size.z / 2);
  }
  // support graph
  for (const a of cover.chunks) for (const b of cover.chunks) {
    if (a === b) continue;
    if (Math.abs((b.pos.y + b.size.y / 2) - (a.pos.y - a.size.y / 2)) < 0.04 &&
      Math.abs(a.pos.x - b.pos.x) < (a.size.x + b.size.x) / 2 - 0.03 && Math.abs(a.pos.z - b.pos.z) < (a.size.z + b.size.z) / 2 - 0.03) { a.supports.push(b); b.above.push(a); }
  }
  cover.total = cover.alive = cover.chunks.length;
  cover.fp = { minX, maxX, minZ, maxZ };
  G.nav.block(minX - 0.3, maxX + 0.3, minZ - 0.3, maxZ + 0.3, 1);
  G.covers.push(cover);
  return cover;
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
      .setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, opt.rot ?? rand(6.28), 0))).setCcdEnabled(type === 'nade'));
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
