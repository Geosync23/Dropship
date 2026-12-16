import * as THREE from 'three';
import { G, rand, damp } from './g.js';
import { Character } from './character.js';
import { losClear, raycast, MASK_SOLID } from './physics.js';
import { fireBullet, throwGrenade, vibrate } from './combat.js';
import { audio } from './audio.js';
import { makeRing } from './fx.js';

const _Z = new THREE.Vector3(0, 0, 1), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3();

export class Player {
  constructor() {
    this.ch = new Character('player'); this.ch.owner = this;
    this.hp = 100; this.mag = 40; this.ammo = 40; this.grenades = 3; this.dead = false; this.control = false;
    this.slot = null; this.inCover = false; this.target = null; this.fireHeld = false; this.burstLeft = 0; this.fireCd = 0;
    this.reloadT = 0; this.peeking = false; this.peekHold = 0; this.peekOff = new THREE.Vector3(); this.aimP = new THREE.Vector3(); this.peekH = 1.5; this.peekOK = false; this.peekT = 0; this.lastAim = new THREE.Vector3();
    this.sinceHit = 10; this.sameSlotT = 0;
    this.wl = new THREE.SpotLight(0xdfeaff, 0, 16, 0.3, 0.6, 1.3); G.scene.add(this.wl, this.wl.target);
    // line of fire, drawn from the muzzle to wherever the finger is while the trigger is held
    this.line = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x35d6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.line.visible = false; this.line.frustumCulled = false; G.scene.add(this.line);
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
    if (!threats.length) threats.push(new THREE.Vector3(this.ch.pos.x + 22, 1.5, 0));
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
  orderFire(target, hold = true, retarget = false) { if (!this.control || this.dead || !(this.inCover || this.gunner || this.onRun())) return; this.target = target; if (!retarget) this.burstLeft = 3; this.fireHeld = hold; G.alert = true; if (this.ammo <= 0 && this.reloadT <= 0) this.reload(); }
  releaseFire() { this.fireHeld = false; }
  // running between cover: he can fire from the hip, badly
  onRun() { return !this.inCover && !!this.slot && this.ch.path.length > 0 && !(this.dodgeT > 0); }
  // Dive clear: away from the nearest live grenade if there is one, otherwise away from the hostiles. Leaves you in the open.
  dodge() {
    if (!this.control || this.dead || this.gunner || this.dodgeT > 0 || this.cdT > 0) return;
    const p = this.ch.pos; let from = null, fd = 9;
    for (const g of G.grenades) { const t = g.p.body.translation(), d = Math.hypot(t.x - p.x, t.z - p.z); if (d < fd) { fd = d; from = new THREE.Vector3(t.x, 0, t.z); } }
    if (!from) { const live = G.enemies.filter((e) => !e.dead && e.state !== 'wait'); from = new THREE.Vector3(p.x + 6, 0, p.z); if (live.length) { from.set(0, 0, 0); for (const e of live) from.add(e.ch.pos); from.multiplyScalar(1 / live.length); } }
    let best = null, bs = -1e9;
    for (let i = 0; i < 12; i++) for (const L of [4.4, 3.2, 2.2]) { const a = i / 12 * Math.PI * 2, x = p.x + Math.cos(a) * L, z = p.z + Math.sin(a) * L; if (G.nav.blocked(x, z) || !G.nav.lineFree(p.x, p.z, x, z)) continue; const sc = Math.hypot(x - from.x, z - from.z) + L * 0.2; if (sc > bs) { bs = sc; best = new THREE.Vector3(x, 0, z); } break; }
    if (!best) return;
    this.leaveSlot(); this.ch.setPath([]); this.marker.visible = false; this.target = null; this.fireHeld = false; this.burstLeft = 0; this.ch.aimAt = null;
    this.dodgeFrom = p.clone(); this.dodgeTo = best; this.dodgeT = 0.42; this.cdT = 2.4; this.ch.pose = 'dive'; this.ch.faceDir = best.clone().sub(p); audio.thud(0.6); G.freeWalk = false;
  }
  reload() { if (this.reloadT > 0 || this.ammo === this.mag || this.dead) return; this.reloadT = 1.35; audio.reload(); }
  grenade(point) {
    if (this.grenades <= 0 || this.dead || !this.control) return false;
    this.grenades--; this.ch.eye(_a); _a.y += 0.25; throwGrenade(_a, point, 'player'); this.ch.kick = 1; audio.click(); return true;
  }
  // is the line from a firing position to the aim point clear of whatever he is hiding behind?
  clearFrom(x, h, z, aim) {
    _o.set(x, h, z); _d.subVectors(aim, _o); const len = _d.length(); if (len < 0.5) return false; _d.multiplyScalar(1 / len);
    const reach = Math.min(len - 0.05, 3), lx = -_d.z * 0.15, lz = _d.x * 0.15;
    // the bore line plus a margin below and to each side, so near-grazes of the cover edge count as blocked
    for (const [ox, oy, oz] of [[0, 0, 0], [0, -0.15, 0], [lx, 0, lz], [-lx, 0, -lz]]) { _o.set(x + ox, h + oy, z + oz); if (raycast(_o, _d, reach, MASK_SOLID)) return false; }
    return true;
  }
  // Every place he could fire from at this cover: where he is now, over the top (normal and stretched), and swung out at either edge.
  origins() {
    const ch = this.ch, out = [[ch.pos.x, this.inCover ? this.peekH : 1.55, ch.pos.z]], s = this.slot; if (!this.inCover || !s) return out;
    const px = s.pos.x, pz = s.pos.z; out.push([px, 1.5, pz], [px, 1.72, pz]); if (!s.cover?.fp) return out;
    const fp = s.cover.fp, alongX = Math.abs(s.normal.z) > 0.5, pos = alongX ? px : pz;
    for (const e of [(alongX ? fp.minX : fp.minZ) - 0.5, (alongX ? fp.maxX : fp.maxZ) + 0.5]) { const d = e - pos; if (Math.abs(d) > 3.4) continue; const x = px + (alongX ? d : 0), z = pz + (alongX ? 0 : d); if (!G.nav.blocked(x, z)) out.push([x, 1.5, z]); }
    return out;
  }
  // Work out how to get the muzzle clear: over the top if the cover is low enough (stretching up if needed),
  // otherwise slide to the nearer edge and swing out. Returns false when there is no clean shot from this cover.
  solvePeek(aim) {
    const s = this.slot, px = s.pos.x, pz = s.pos.z;
    for (const h of [1.5, 1.72]) if (this.clearFrom(px, h, pz, aim)) { this.peekOff.set(0, 0, 0); this.peekH = h; return true; }
    const fp = s.cover.fp, alongX = Math.abs(s.normal.z) > 0.5, pos = alongX ? px : pz, lo = (alongX ? fp.minX : fp.minZ) - 0.5, hi = (alongX ? fp.maxX : fp.maxZ) + 0.5;
    const cands = [lo - pos, hi - pos].sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const d of cands) {
      if (Math.abs(d) > 3.4) continue; const x = px + (alongX ? d : 0), z = pz + (alongX ? 0 : d);
      if (G.nav.blocked(x, z) || !this.clearFrom(x, 1.5, z, aim)) continue;
      this.peekOff.set(alongX ? d : 0, 0, alongX ? 0 : d); this.peekH = 1.5; return true;
    }
    return false;
  }
  takeHit(dmg, point, dir, head, opt = {}) {
    if (this.dead || G.godMode) return; if (this.dodgeT > 0 && opt.explosion) dmg *= 0.4;
    this.hp -= dmg; this.sinceHit = 0; this.ch.hit(dir, 0.8); G.fx.blood(point, dir); audio.hurt(); G.ui.hurt(); G.fx.shake(0.3); vibrate(40);
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.line.visible = false; this.leaveSlot(); this.ring.visible = false; this.marker.visible = false;
      const imp = opt.explosion ? null : { x: dir.x * 34, y: 6, z: dir.z * 34 };
      this.ch.ragdoll(imp, point, opt.vel); G.onPlayerDead();
    }
  }
  shoot() {
    const ch = this.ch;
    if (this.gunner) _a.copy(G.camera.position); else _a.set(ch.pos.x, this.inCover ? this.peekH : 1.5, ch.pos.z); // door gunner: what you touch is what you hit
    _d.subVectors(this.aimP, _a).normalize();
    const sp = !this.inCover && !this.gunner ? 0.075 + Math.min(0.04, this.heat * 0.005) : 0.003 + Math.min(0.01, this.heat * 0.0016); this.heat = Math.min(8, (this.heat || 0) + 1); _d.x += rand(-sp, sp); _d.y += rand(-sp, sp) * 0.6; _d.z += rand(-sp, sp); _d.normalize();
    ch.getMuzzle(_m); if (!this.gunner && _m.y < _a.y - 0.12) _m.copy(_a).addScaledVector(_d, 0.65); // gun is held up over the cover
    fireBullet({ origin: _a, dir: _d, team: 'player', dmg: 36, chunkDmg: 34, muzzle: _m });
    G.fx.muzzle(_m, _d, 1); _b.set(-Math.cos(ch.yaw), 0, Math.sin(ch.yaw)); G.fx.casing(_m, _b);
    audio.shot(true); G.fx.shake(0.1); vibrate(10); ch.kick = 1; this.shotT = G.time;
    this.ammo--; this.burstLeft--; this.fireCd = 0.075;
    if (this.ammo <= 0) this.reload();
  }
  update(dt) {
    const ch = this.ch;
    if (this.dead) { ch.update(dt); return; }
    if (this.gunner) { // riding the dropship door: no cover, just the gun
      this.sinceHit += dt; if (this.sinceHit > 3.5) this.hp = Math.min(100, this.hp + 20 * dt);
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.mag; }
      if (this.target && !this.target.alive()) { this.target = null; this.fireHeld = false; this.burstLeft = 0; }
      this.fireCd -= dt; this.heat = Math.max(0, (this.heat || 0) - dt * 9);
      if (this.target && (this.burstLeft > 0 || this.fireHeld) && this.reloadT <= 0 && this.ammo > 0) { this.target.aimPoint(this.aimP); ch.aimAt = this.aimP; this.peekHold = 0.5; if (ch.aimT > 0.6 && this.fireCd <= 0) this.shoot(); }
      else { this.peekHold -= dt; if (this.peekHold <= 0) ch.aimAt = null; }
      ch.crouch = false; ch.update(dt); this.ring.visible = false; return;
    }
    if (!this.control) { ch.update(dt); this.ring.position.set(ch.pos.x, 0.04, ch.pos.z); this.ring.visible = ch.pos.y < 0.1 && ch.root.visible; return; }
    this.sinceHit += dt; if (this.sinceHit > 3.5) this.hp = Math.min(100, this.hp + 20 * dt);
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.mag; }
    this.cdT = Math.max(0, (this.cdT || 0) - dt);
    if (this.dodgeT > 0) { // mid-dive
      this.dodgeT -= dt; const u = 1 - Math.max(0, this.dodgeT) / 0.42, k = 1 - (1 - u) * (1 - u); ch.pos.lerpVectors(this.dodgeFrom, this.dodgeTo, k); ch.pos.y = Math.sin(u * Math.PI) * 0.32;
      ch.vel.subVectors(this.dodgeTo, this.dodgeFrom).multiplyScalar(2.2); ch.crouch = false; this.line.visible = false;
      if (this.dodgeT <= 0) { ch.pos.y = 0; ch.pose = 'normal'; ch.vel.set(0, 0, 0); ch.crouchT = 1; this.recoverT = 0.3; G.fx.dust(ch.pos, 10, 0.4, 3, 1.3, 0.56, 0.35); G.fx.shake(0.12); G.ui.toast('Double-tap nearby cover to get back behind something', 2); }
      ch.update(dt); this.ring.position.set(ch.pos.x, 0.04, ch.pos.z); return;
    }
    if (this.recoverT > 0) { this.recoverT -= dt; ch.crouch = true; ch.update(dt); this.ring.position.set(ch.pos.x, 0.04, ch.pos.z); return; }
    const arrived = ch.followPath(dt, 5.4);
    if (arrived) this.marker.visible = this.inCover || (this.slot != null);
    if (this.slot && !this.inCover && arrived) { this.inCover = true; this.sameSlotT = 0; ch.faceDir = this.slot.normal; }
    if (this.target && !this.target.alive()) { this.target = null; this.fireHeld = false; this.burstLeft = 0; }
    const wants = this.target && (this.burstLeft > 0 || this.fireHeld);
    this.fireCd -= dt; this.heat = Math.max(0, (this.heat || 0) - dt * 9);
    if (wants && this.reloadT <= 0 && this.ammo > 0) {
      ch.eye(_a); _a.y = 1.5; this.target.aimPoint(this.aimP, _a); ch.aimAt = this.aimP; this.peekHold = 0.45;
      if (this.inCover) {
        this.peekT -= dt;
        if (!this.peeking || this.peekT <= 0 || this.lastAim.distanceToSquared(this.aimP) > 0.6) {
          this.peekT = 0.25; this.lastAim.copy(this.aimP);
          // keep the current firing position while it still works; otherwise find a new one
          const keep = this.peeking && this.peekOK && this.clearFrom(this.slot.pos.x + this.peekOff.x, this.peekH, this.slot.pos.z + this.peekOff.z, this.aimP);
          if (!keep) { this.peekOK = this.solvePeek(this.aimP); if (!this.peekOK) { this.peekOff.set(0, 0, 0); if (G.time - (this.blockT || 0) > 1.5) { this.blockT = G.time; G.ui.toast('No clear shot from this cover', 1.2); } } }
          this.peeking = true;
        }
      }
      if (!this.inCover && !this.onRun()) { this.fireHeld = false; this.burstLeft = 0; } // stopped in the open: the rifle comes down
      const up = !this.inCover || this.peekOK; ch.raise = this.inCover && this.peekOK && this.peekH > 1.6;
      const settled = !this.inCover || Math.hypot(ch.pos.x - this.slot.pos.x - this.peekOff.x, ch.pos.z - this.slot.pos.z - this.peekOff.z) < 0.22;
      if (up && ch.crouchT < 0.4 && ch.aimT > 0.7 && settled && this.fireCd <= 0 && (!this.inCover || this.clearFrom(ch.pos.x, this.peekH, ch.pos.z, this.aimP))) this.shoot();
    } else {
      this.peekHold -= dt; if (this.peekHold <= 0) { this.peeking = false; ch.aimAt = null; ch.raise = false; }
    }
    ch.crouch = this.inCover && !(this.peeking && this.peekOK); // with no clean shot he stays down instead of standing up to hit his own cover
    if (this.inCover) {
      const tx = this.slot.pos.x + (this.peeking ? this.peekOff.x : 0), tz = this.slot.pos.z + (this.peeking ? this.peekOff.z : 0);
      const dx = tx - ch.pos.x, dz = tz - ch.pos.z, dd = Math.hypot(dx, dz), step = Math.min(dd, Math.max(dd * 14, 4.2) * dt); // quick settle, but a real sidestep along long cover
      if (dd > 1e-4) { ch.pos.x += dx / dd * step; ch.pos.z += dz / dd * step; } ch.vel.set(dd > 0.3 ? dx / dd * 3 : 0, 0, dd > 0.3 ? dz / dd * 3 : 0); this.sameSlotT += dt;
    }
    ch.update(dt);
    this.ring.position.set(ch.pos.x, 0.04, ch.pos.z);
    this.marker.rotation.y += dt * 1.5;
    // weapon light follows the muzzle; it comes up when the rifle does
    ch.getMuzzle(_m); this.wl.position.copy(_m); _b.set(Math.sin(ch.yaw), -0.04, Math.cos(ch.yaw)); if (ch.aimAt) _b.subVectors(ch.aimAt, _m).normalize();
    this.wl.target.position.copy(_m).addScaledVector(_b, 6); this.wl.intensity = damp(this.wl.intensity, ch.aimAt ? 34 : 10, 10, dt);
    const show = this.fireHeld && this.aimFinger && this.inCover && this.peekOK && ch.aimT > 0.5; this.line.visible = !!show;
    if (show) { _d.subVectors(this.aimFinger, _m); const L = _d.length(); _d.normalize(); this.line.position.copy(_m).addScaledVector(_d, L / 2); this.line.quaternion.setFromUnitVectors(_Z, _d); this.line.scale.set(0.025, 0.025, L); }
  }
}
