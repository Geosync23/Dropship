import * as THREE from 'three';
import { G, GROUP, groups, rand, clamp, lerp, damp } from './g.js';
import { RAPIER } from './physics.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const M = (c, r = 0.7, m = 0.25, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: Math.min(m, 0.25), ...(e ? { emissive: e, emissiveIntensity: 2.2 } : {}) });
const PAL = {
  player: { armor: M(0x8794a6, 0.55, 0.45), suit: M(0x2a2f37, 0.9, 0), accent: M(0xe0701c, 0.6, 0.2), trim: M(0xd9dde2, 0.6, 0.2), visor: M(0x0a2a33, 0.3, 0.5, 0x35d6ff), gun: M(0x15161a, 0.5, 0.6) },
  enemy: { armor: M(0x9a4632, 0.7, 0.25), suit: M(0x221f1e, 0.95, 0), accent: M(0x2a2523, 0.8, 0.2), trim: M(0x9c8a6a, 0.8, 0.1), visor: M(0x300a06, 0.3, 0.5, 0xff3b22), gun: M(0x1b1a18, 0.5, 0.6) },
};
function box(parent, mat, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}

// name, parent, pivot (in parent pivot frame), mesh offset from pivot, half extents, mass, joint, limits, angular damping
const DEF = [
  ['pelvis', null, [0, 0.95, 0], [0, 0, 0], [0.17, 0.1, 0.11], 12, null, null, 2.5],
  ['torso', 'pelvis', [0, 0.1, 0], [0, 0.25, 0], [0.2, 0.25, 0.13], 26, 'rev', [-0.45, 0.9], 2.5],
  ['head', 'torso', [0, 0.5, 0], [0, 0.13, 0], [0.11, 0.12, 0.12], 5, 'rev', [-0.6, 0.7], 3],
  ['uarmL', 'torso', [0.27, 0.44, 0], [0, -0.15, 0], [0.055, 0.15, 0.055], 2.5, 'sph', null, 1.2],
  ['larmL', 'uarmL', [0, -0.3, 0], [0, -0.15, 0], [0.05, 0.15, 0.05], 2, 'rev', [-2.5, 0], 1.2],
  ['uarmR', 'torso', [-0.27, 0.44, 0], [0, -0.15, 0], [0.055, 0.15, 0.055], 2.5, 'sph', null, 1.2],
  ['larmR', 'uarmR', [0, -0.3, 0], [0, -0.15, 0], [0.05, 0.15, 0.05], 2.6, 'rev', [-2.5, 0], 1.2],
  ['ulegL', 'pelvis', [0.1, -0.08, 0], [0, -0.22, 0], [0.075, 0.22, 0.075], 8, 'sph', null, 1.5],
  ['llegL', 'ulegL', [0, -0.44, 0], [0, -0.23, 0], [0.065, 0.23, 0.065], 5, 'rev', [0, 2.4], 1.2],
  ['ulegR', 'pelvis', [-0.1, -0.08, 0], [0, -0.22, 0], [0.075, 0.22, 0.075], 8, 'sph', null, 1.5],
  ['llegR', 'ulegR', [0, -0.44, 0], [0, -0.23, 0], [0.065, 0.23, 0.065], 5, 'rev', [0, 2.4], 1.2],
];

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export class Character {
  constructor(team) {
    this.team = team; this.owner = null;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.speed = 0;
    this.crouch = false; this.crouchT = 0; this.aimAt = null; this.aimT = 0; this.faceDir = null;
    this.phase = rand(6); this.kick = 0; this.flinch = new THREE.Vector3(); this.pose = 'normal';
    this.dead = false; this.path = []; this.parts = {}; this.partList = [];
    this.root = new THREE.Group(); G.scene.add(this.root);
    const P = PAL[team];
    for (const [name, parent, piv, off, half, mass, joint, limits, angDamp] of DEF) {
      const pivot = new THREE.Object3D(); pivot.position.fromArray(piv);
      (parent ? this.parts[parent].pivot : this.root).add(pivot);
      const mesh = new THREE.Group(); mesh.position.fromArray(off); pivot.add(mesh);
      const p = { name, parent, pivot, mesh, off: new THREE.Vector3().fromArray(off), half, mass, joint, limits, angDamp, body: null, prev: new THREE.Vector3(), vel: new THREE.Vector3() };
      this.parts[name] = p; this.partList.push(p);
    }
    this.skin(P);
    const hb = G.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const mk = (cy, hh, r, upper) => {
      const c = G.world.createCollider(RAPIER.ColliderDesc.capsule(hh, r).setTranslation(0, cy, 0).setSensor(true).setCollisionGroups(groups(GROUP.HITBOX, 0xffff)), hb);
      G.colliderInfo.set(c.handle, { type: 'char', ch: this, upper }); return c;
    };
    this.hb = hb; this.hbLow = mk(0.5, 0.2, 0.28, false); this.hbUp = mk(1.38, 0.17, 0.25, true);
    this.firstFrame = true;
  }
  skin(P) {
    const s = this.parts, pl = this.team === 'player';
    // pelvis
    box(s.pelvis.mesh, P.suit, 0.34, 0.2, 0.22); box(s.pelvis.mesh, P.armor, 0.38, 0.08, 0.26, 0, 0.06, 0);
    box(s.pelvis.mesh, P.accent, 0.1, 0.12, 0.08, 0.17, -0.02, 0.1); box(s.pelvis.mesh, P.accent, 0.1, 0.12, 0.08, -0.17, -0.02, 0.1);
    // torso
    box(s.torso.mesh, P.suit, 0.38, 0.5, 0.22); box(s.torso.mesh, P.armor, 0.44, 0.3, 0.3, 0, 0.09, 0.01);
    box(s.torso.mesh, P.armor, 0.3, 0.16, 0.26, 0, -0.14, 0.01); box(s.torso.mesh, pl ? P.armor : P.accent, 0.32, 0.36, 0.14, 0, 0.06, -0.2);
    box(s.torso.mesh, P.trim, 0.12, 0.05, 0.02, pl ? 0.1 : 0, 0.14, 0.165);
    if (pl) { box(s.torso.mesh, P.accent, 0.06, 0.3, 0.02, -0.14, 0.09, 0.165); box(s.torso.mesh, P.visor, 0.05, 0.05, 0.02, 0.1, 0.05, -0.275); }
    // head
    box(s.head.mesh, P.armor, 0.24, 0.24, 0.26, 0, 0.01, 0); box(s.head.mesh, P.suit, 0.14, 0.08, 0.1, 0, -0.14, 0);
    if (pl) { box(s.head.mesh, P.visor, 0.2, 0.055, 0.03, 0, 0.02, 0.125); box(s.head.mesh, P.visor, 0.05, 0.11, 0.03, 0, -0.04, 0.125); box(s.head.mesh, P.trim, 0.05, 0.02, 0.27, 0, 0.135, 0); box(s.head.mesh, P.accent, 0.03, 0.1, 0.1, 0.13, 0.0, -0.02); }
    else { box(s.head.mesh, P.visor, 0.07, 0.05, 0.03, 0.055, 0.03, 0.125); box(s.head.mesh, P.visor, 0.07, 0.05, 0.03, -0.055, 0.03, 0.125); box(s.head.mesh, P.accent, 0.12, 0.09, 0.08, 0, -0.07, 0.11); box(s.head.mesh, P.trim, 0.26, 0.05, 0.28, 0, 0.1, 0); }
    for (const sd of ['L', 'R']) {
      const sg = sd === 'L' ? 1 : -1;
      box(s['uarm' + sd].mesh, P.suit, 0.1, 0.3, 0.1); box(s['uarm' + sd].mesh, pl && sd === 'L' ? P.accent : P.armor, 0.15, 0.14, 0.17, sg * 0.02, 0.1, 0);
      box(s['larm' + sd].mesh, P.suit, 0.09, 0.3, 0.09); box(s['larm' + sd].mesh, P.armor, 0.11, 0.17, 0.11, 0, -0.01, 0); box(s['larm' + sd].mesh, P.suit, 0.08, 0.08, 0.1, 0, -0.17, 0);
      box(s['uleg' + sd].mesh, P.suit, 0.15, 0.44, 0.15); box(s['uleg' + sd].mesh, P.armor, 0.13, 0.22, 0.06, 0, 0.02, 0.07);
      box(s['lleg' + sd].mesh, P.suit, 0.13, 0.46, 0.13); box(s['lleg' + sd].mesh, P.armor, 0.15, 0.26, 0.1, 0, 0.04, 0.04);
      box(s['lleg' + sd].mesh, P.armor, 0.13, 0.08, 0.1, 0, 0.21, 0.07); box(s['lleg' + sd].mesh, P.accent, 0.15, 0.1, 0.27, 0, -0.2, 0.05);
    }
    // rifle rides the right forearm, barrel along local -Y
    const gun = new THREE.Group(); gun.position.set(0.02, -0.2, 0.03); s.larmR.mesh.add(gun);
    box(gun, P.gun, 0.06, 0.46, 0.11, 0, -0.08, 0); box(gun, P.gun, 0.05, 0.24, 0.08, 0, 0.26, -0.01); box(gun, P.gun, 0.035, 0.3, 0.035, 0, -0.45, 0.02);
    box(gun, P.gun, 0.045, 0.1, 0.16, 0, -0.1, -0.12); box(gun, pl ? P.accent : P.trim, 0.03, 0.14, 0.035, 0, -0.02, 0.075); box(gun, P.gun, 0.05, 0.18, 0.06, 0, -0.26, -0.01);
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, -0.62, 0.02); gun.add(this.muzzle);
  }
  chest(out) { return out.set(this.pos.x, lerp(1.3, 0.55, this.crouchT), this.pos.z); }
  head(out) { return out.set(this.pos.x, lerp(1.68, 0.88, this.crouchT), this.pos.z); }
  eye(out) { return out.set(this.pos.x, lerp(1.5, 0.85, this.crouchT), this.pos.z); }
  getMuzzle(out) { return this.muzzle.getWorldPosition(out); }
  setPath(p) { this.path = p || []; }
  // returns true when arrived / idle
  followPath(dt, speed) {
    if (!this.path.length) { this.vel.set(0, 0, 0); return true; }
    let budget = speed * dt;
    while (this.path.length && budget > 0) {
      const t = this.path[0]; _v.set(t.x - this.pos.x, 0, t.z - this.pos.z); const d = _v.length();
      if (d <= budget + 0.02) { this.pos.x = t.x; this.pos.z = t.z; budget -= d; this.path.shift(); }
      else { _v.multiplyScalar(1 / d); this.pos.addScaledVector(_v, budget); this.vel.copy(_v).multiplyScalar(speed); budget = 0; }
    }
    if (!this.path.length) { this.vel.set(0, 0, 0); return true; }
    return false;
  }
  update(dt) {
    if (this.dead) { this.syncRagdoll(); return; }
    const s = this.parts;
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 14, dt);
    this.crouchT = damp(this.crouchT, this.crouch ? 1 : 0, 13, dt);
    this.aimT = damp(this.aimT, this.aimAt ? 1 : 0, 16, dt);
    this.kick = damp(this.kick, 0, 18, dt); this.flinch.multiplyScalar(Math.exp(-7 * dt));
    this.phase += this.speed * dt * 2.3;
    // facing
    let ty = null;
    if (this.aimAt) ty = Math.atan2(this.aimAt.x - this.pos.x, this.aimAt.z - this.pos.z);
    else if (this.speed > 0.5) ty = Math.atan2(this.vel.x, this.vel.z);
    else if (this.faceDir) ty = Math.atan2(this.faceDir.x, this.faceDir.z);
    if (ty !== null) this.yaw += angDiff(this.yaw, ty) * (1 - Math.exp(-(this.aimAt ? 20 : 12) * dt));
    const run = clamp(this.speed / 4, 0, 1), c = this.crouchT, a = this.aimT, sw = Math.sin(this.phase), cw = Math.cos(this.phase), k = this.kick;
    let hipY = lerp(0.95, 0.42, c) - run * 0.05 + Math.abs(cw) * 0.06 * run;
    let tL = sw * 0.85 * run, tR = -sw * 0.85 * run, kL = 0.12 + Math.max(0, -cw) * 1.25 * run, kR = 0.12 + Math.max(0, cw) * 1.25 * run;
    tL = lerp(tL, -1.45, c); kL = lerp(kL, 1.7, c); tR = lerp(tR, 0.3, c); kR = lerp(kR, 2.0, c);
    let spine = 0.06 + run * 0.24 * (1 - a * 0.5) + c * 0.5 - k * 0.1, neck = -c * 0.35 - run * 0.12;
    let rs = lerp(-0.35 + sw * 0.22 * run, -0.8, a) + k * 0.12, re = lerp(-1.15 - run * 0.15, -0.77, a) + k * 0.1;
    let ls = lerp(-0.75 - sw * 0.18 * run, -1.25, a), le = lerp(-0.9, -0.35, a), lz = -0.5, rz = 0.12;
    if (this.pose === 'rope') { rs = ls = -2.9; re = le = -0.2; lz = -0.12; rz = 0.12; tL = -0.55; tR = -0.35; kL = 1.0; kR = 0.8; spine = 0.05; neck = 0.2; hipY = 0.95; }
    s.pelvis.pivot.position.y = hipY;
    s.pelvis.pivot.rotation.set(0, sw * 0.12 * run, 0);
    s.torso.pivot.rotation.set(spine + this.flinch.x, this.flinch.y - sw * 0.1 * run, this.flinch.z);
    s.head.pivot.rotation.set(neck - this.flinch.x * 0.5, -this.flinch.y * 0.5, 0);
    s.uarmR.pivot.rotation.set(rs, 0, rz); s.larmR.pivot.rotation.x = re;
    s.uarmL.pivot.rotation.set(ls, 0, lz); s.larmL.pivot.rotation.x = le;
    s.ulegL.pivot.rotation.x = tL; s.llegL.pivot.rotation.x = kL; s.ulegR.pivot.rotation.x = tR; s.llegR.pivot.rotation.x = kR;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    this.root.updateMatrixWorld(true);
    for (const p of this.partList) {
      _v.setFromMatrixPosition(p.mesh.matrixWorld);
      if (this.firstFrame || dt <= 0) p.vel.set(0, 0, 0); else p.vel.subVectors(_v, p.prev).multiplyScalar(1 / dt);
      p.prev.copy(_v);
    }
    this.firstFrame = false;
    this.hb.setNextKinematicTranslation(this.pos);
    const up = this.crouchT < 0.55; if (up !== this.hbUpOn) { this.hbUpOn = up; this.hbUp.setEnabled(up); }
  }
  hit(dir, strength = 1) { // non-lethal flinch
    _v.set(dir.x, 0, dir.z).applyAxisAngle(_Y, -this.yaw);
    this.flinch.set(_v.z * 0.55 * strength, rand(-0.5, 0.5) * strength, -_v.x * 0.5 * strength);
  }
  // Go limp: every body part becomes a jointed rigid body inheriting its current animated motion.
  ragdoll(impulse, hitPoint, extraVel) {
    if (this.dead) return; this.dead = true;
    this.root.updateMatrixWorld(true);
    G.colliderInfo.delete(this.hbLow.handle); G.colliderInfo.delete(this.hbUp.handle); G.world.removeRigidBody(this.hb); this.hb = null;
    for (const p of this.partList) {
      p.mesh.matrixWorld.decompose(_v, _q, _s);
      const lv = _v2.copy(p.vel).clampLength(0, 9); if (extraVel) lv.add(extraVel);
      p.body = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(_v.x, _v.y, _v.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w })
        .setLinvel(lv.x, lv.y, lv.z).setLinearDamping(0.08).setAngularDamping(p.angDamp).setCcdEnabled(p.name === 'pelvis' || p.name === 'torso'));
      p.col = G.world.createCollider(RAPIER.ColliderDesc.cuboid(p.half[0], p.half[1], p.half[2]).setMass(p.mass).setFriction(1.0).setRestitution(0.02)
        .setCollisionGroups(groups(GROUP.RAGDOLL, GROUP.WORLD | GROUP.CHUNK | GROUP.PROP)), p.body);
      G.colliderInfo.set(p.col.handle, { type: 'ragdoll', ch: this, part: p });
    }
    for (const p of this.partList) {
      if (!p.parent) continue; const par = this.parts[p.parent];
      p.pivot.getWorldPosition(_v);
      const a1 = par.mesh.worldToLocal(_v.clone()), a2 = p.mesh.worldToLocal(_v.clone());
      if (p.joint === 'rev') {
        const j = G.world.createImpulseJoint(RAPIER.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 }), par.body, p.body, true);
        j.setLimits(p.limits[0], p.limits[1]); j.setContactsEnabled(false);
      } else {
        const j = G.world.createImpulseJoint(RAPIER.JointData.spherical(a1, a2), par.body, p.body, true); j.setContactsEnabled(false);
      }
    }
    for (const p of this.partList) G.scene.attach(p.mesh);
    G.scene.remove(this.root);
    if (impulse) {
      let best = this.parts.torso, bd = 1e9;
      if (hitPoint) for (const p of this.partList) { const t = p.body.translation(); const d = (t.x - hitPoint.x) ** 2 + (t.y - hitPoint.y) ** 2 + (t.z - hitPoint.z) ** 2; if (d < bd) { bd = d; best = p; } }
      best.body.applyImpulseAtPoint(impulse, hitPoint || best.body.translation(), true);
      this.parts.torso.body.applyImpulse({ x: impulse.x * 0.6, y: impulse.y * 0.6, z: impulse.z * 0.6 }, true);
    }
    this.syncRagdoll();
    G.ragdolls.push(this);
    while (G.ragdolls.length > 12) G.ragdolls.shift().dispose();
  }
  syncRagdoll() {
    for (const p of this.partList) {
      if (!p.body) continue; const t = p.body.translation(), r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }
  dispose() {
    if (this.disposed) return; this.disposed = true;
    G.scene.remove(this.root);
    if (this.hb) { G.colliderInfo.delete(this.hbLow.handle); G.colliderInfo.delete(this.hbUp.handle); G.world.removeRigidBody(this.hb); }
    for (const p of this.partList) { if (p.body) { G.colliderInfo.delete(p.col.handle); G.world.removeRigidBody(p.body); p.body = null; G.scene.remove(p.mesh); } }
  }
}
const _Y = new THREE.Vector3(0, 1, 0);
