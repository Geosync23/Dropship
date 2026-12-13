import * as THREE from 'three';
import { G, rand, damp } from './g.js';
import { Character } from './character.js';
import { losClear } from './physics.js';
import { fireBullet, findPeek, smartAim, throwGrenade, vibrate } from './combat.js';
import { audio } from './audio.js';
import { makeRing } from './fx.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3();

export class Player {
  constructor() {
    this.ch = new Character('player'); this.ch.owner = this;
    this.hp = 100; this.mag = 40; this.ammo = 40; this.grenades = 3; this.dead = false; this.control = false;
    this.slot = null; this.inCover = false; this.target = null; this.fireHeld = false; this.burstLeft = 0; this.fireCd = 0;
    this.reloadT = 0; this.peeking = false; this.peekHold = 0; this.peekOff = new THREE.Vector3(); this.aimP = new THREE.Vector3();
    this.sinceHit = 10; this.sameSlotT = 0;
    this.ring = makeRing(0x35d6ff, 1.3); this.ring.material.opacity = 0.5; G.scene.add(this.ring);
    this.marker = makeRing(0xffffff, 0.9); this.marker.visible = false; G.scene.add(this.marker);
  }
  leaveSlot() { if (this.slot) { this.slot.occupant = null; this.slot = null; } this.inCover = false; this.peeking = false; this.ch.faceDir = null; }
  orderMove(p) {
    if (!this.control || this.dead) return;
    this.leaveSlot(); this.ch.setPath(G.nav.findPath(this.ch.pos, p));
    const end = this.ch.path[this.ch.path.length - 1]; this.marker.position.set(end.x, 0.05, end.z); this.marker.visible = true; this.marker.scale.set(0.9, 1, 0.9); this.marker.material.color.setHex(0xffffff);
  }
  orderCover(cover, tap) {
    if (!this.control || this.dead) return;
    const slots = cover.slots.filter((s) => !s.dead && (!s.occupant || s.occupant === this));
    if (!slots.length) return this.orderMove(tap);
    const threats = G.enemies.filter((e) => !e.dead && e.state !== 'wait').map((e) => new THREE.Vector3(e.ch.pos.x, 1.5, e.ch.pos.z));
    if (!threats.length) threats.push(new THREE.Vector3(18, 1.5, 0));
    let best = null, bs = -1e9;
    for (const s of slots) {
      _a.set(s.pos.x, 0.55, s.pos.z); let blocked = 0; for (const t of threats) if (!losClear(t, _a)) blocked++;
      let fx = 0, fz = 0; for (const t of threats) { fx += t.x - s.pos.x; fz += t.z - s.pos.z; } const fl = Math.hypot(fx, fz) || 1;
      const sc = (blocked / threats.length) * 6 + (fx * s.normal.x + fz * s.normal.z) / fl * 4 - Math.hypot(tap.x - s.pos.x, tap.z - s.pos.z) * 0.9;
      if (sc > bs) { bs = sc; best = s; }
    }
    if (best === this.slot) return;
    this.leaveSlot(); this.slot = best; best.occupant = this; this.ch.setPath(G.nav.findPath(this.ch.pos, best.pos));
    this.marker.position.set(best.pos.x, 0.05, best.pos.z); this.marker.visible = true; this.marker.scale.set(1.2, 1, 1.2); this.marker.material.color.setHex(0x35d6ff);
    audio.click();
  }
  toggleCover() {
    if (!this.control || this.dead) return;
    if (this.slot) { this.leaveSlot(); this.ch.setPath([]); this.marker.visible = false; audio.click(); return; }
    let best = null, bd = 1e9;
    for (const c of G.covers) { if (c.dead || !c.chunks.length) continue; for (const s of c.slots) { if (s.dead || s.occupant) continue; const d = s.pos.distanceTo(this.ch.pos); if (d < bd) { bd = d; best = c; } } }
    if (best) this.orderCover(best, this.ch.pos);
  }
  // the rifle only comes up from cover
  orderFire(target, hold = true, retarget = false) { if (!this.control || this.dead || !this.inCover) return; this.target = target; if (!retarget) this.burstLeft = 3; this.fireHeld = hold; G.alert = true; if (this.ammo <= 0 && this.reloadT <= 0) this.reload(); }
  releaseFire() { this.fireHeld = false; }
  reload() { if (this.reloadT > 0 || this.ammo === this.mag || this.dead) return; this.reloadT = 1.35; audio.reload(); }
  grenade(point) {
    if (this.grenades <= 0 || this.dead || !this.control) return false;
    this.grenades--; this.ch.eye(_a); _a.y += 0.25; throwGrenade(_a, point, 'player'); this.ch.kick = 1; audio.click(); return true;
  }
  takeHit(dmg, point, dir, head, opt = {}) {
    if (this.dead || G.godMode) return;
    this.hp -= dmg; this.sinceHit = 0; this.ch.hit(dir, 0.8); G.fx.blood(point, dir); audio.hurt(); G.ui.hurt(); G.fx.shake(0.3); vibrate(40);
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.leaveSlot(); this.ring.visible = false; this.marker.visible = false;
      const imp = opt.explosion ? null : { x: dir.x * 34, y: 6, z: dir.z * 34 };
      this.ch.ragdoll(imp, point, opt.vel); G.onPlayerDead();
    }
  }
  shoot() {
    const ch = this.ch;
    ch.eye(_a); _d.subVectors(this.aimP, _a).normalize();
    const sp = 0.003 + Math.min(0.01, this.heat * 0.0016); this.heat = Math.min(8, (this.heat || 0) + 1); _d.x += rand(-sp, sp); _d.y += rand(-sp, sp) * 0.6; _d.z += rand(-sp, sp); _d.normalize();
    ch.getMuzzle(_m);
    fireBullet({ origin: _a, dir: _d, team: 'player', dmg: 36, chunkDmg: 34, muzzle: _m });
    G.fx.muzzle(_m, _d, 1); _b.set(-Math.cos(ch.yaw), 0, Math.sin(ch.yaw)); G.fx.casing(_m, _b);
    audio.shot(true); G.fx.shake(0.1); vibrate(10); ch.kick = 1;
    this.ammo--; this.burstLeft--; this.fireCd = 0.075;
    if (this.ammo <= 0) this.reload();
  }
  update(dt) {
    const ch = this.ch;
    if (this.dead) { ch.update(dt); return; }
    if (!this.control) { ch.update(dt); this.ring.position.set(ch.pos.x, 0.04, ch.pos.z); this.ring.visible = ch.pos.y < 0.1 && ch.root.visible; return; }
    this.sinceHit += dt; if (this.sinceHit > 3.5) this.hp = Math.min(100, this.hp + 20 * dt);
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.mag; }
    const arrived = ch.followPath(dt, 5.4);
    if (arrived) this.marker.visible = this.inCover || (this.slot != null);
    if (this.slot && !this.inCover && arrived) { this.inCover = true; this.sameSlotT = 0; ch.faceDir = this.slot.normal; }
    if (this.target && !this.target.alive()) { this.target = null; this.fireHeld = false; this.burstLeft = 0; }
    const wants = this.target && (this.burstLeft > 0 || this.fireHeld);
    this.fireCd -= dt; this.heat = Math.max(0, (this.heat || 0) - dt * 9);
    if (wants && this.reloadT <= 0 && this.ammo > 0) {
      ch.eye(_a); _a.y = 1.5; this.target.aimPoint(this.aimP, _a); ch.aimAt = this.aimP; this.peekHold = 0.45;
      if (this.inCover && !this.peeking) { this.peeking = true; findPeek(this.slot, this.aimP, this.peekOff); }
      const settled = !this.inCover || Math.hypot(ch.pos.x - this.slot.pos.x - this.peekOff.x, ch.pos.z - this.slot.pos.z - this.peekOff.z) < 0.3;
      if (ch.crouchT < 0.4 && ch.aimT > 0.7 && settled && this.fireCd <= 0) this.shoot();
    } else {
      this.peekHold -= dt; if (this.peekHold <= 0) { this.peeking = false; ch.aimAt = null; }
    }
    ch.crouch = this.inCover && !this.peeking;
    if (this.inCover) {
      const tx = this.slot.pos.x + (this.peeking ? this.peekOff.x : 0), tz = this.slot.pos.z + (this.peeking ? this.peekOff.z : 0);
      ch.pos.x = damp(ch.pos.x, tx, 16, dt); ch.pos.z = damp(ch.pos.z, tz, 16, dt); this.sameSlotT += dt;
    }
    ch.update(dt);
    this.ring.position.set(ch.pos.x, 0.04, ch.pos.z);
    this.marker.rotation.y += dt * 1.5;
  }
}
