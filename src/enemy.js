import * as THREE from 'three';
import { G, rand, damp, clamp, ARENA } from './g.js';
import { Character } from './character.js';
import { losClear, losDist, sightClear } from './physics.js';
import { fireBullet, findPeek, throwGrenade } from './combat.js';
import { audio } from './audio.js';
import { makeRing } from './fx.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3();
const laserGeo = new THREE.BoxGeometry(1, 1, 1);
// What the squad knows: the player's last SEEN or HEARD position. Walls and intact cover block sight like they block bullets.
const intel = () => (G.intel ||= { pos: new THREE.Vector3(), t: -99, known: false });
// aim at the man himself only while someone can actually see him; otherwise at where he was last seen
const aimPt = (out) => { const I = intel(); return G.time - (I.sawT ?? -99) < 0.45 ? G.player.ch.chest(out) : out.set(I.pos.x, 1.0, I.pos.z); };
const sawMe = (e, within = 2.2) => G.time - (e.seeT ?? -99) < within;
const _Z = new THREE.Vector3(0, 0, 1);

export class Enemy {
  constructor(spawn, exit, delay, role) {
    this.ch = new Character('enemy'); this.ch.owner = this; this.ch.pos.copy(spawn); this.ch.root.visible = false; this.ch.yaw = Math.PI / 2;
    this.hp = role === 'fodder' ? 55 : 100; this.dead = false; this.state = 'wait'; this.t = delay; this.exit = exit; this.role = role;
    this.slot = null; this.suppress = 0; this.evalT = rand(1, 2); this.timer = 0; this.idealRange = rand(12, 17);
    this.peekOff = new THREE.Vector3(); this.peek = false; this.aimP = new THREE.Vector3(); this.burst = 0; this.fireCd = 0; this.order = null; this.blocked = 0;
    this.laser = new THREE.Mesh(laserGeo, new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.laser.visible = false; this.laser.frustumCulled = false; G.scene.add(this.laser);
    this.ring = makeRing(0xff3b22, 1.0); this.ring.material.opacity = 0.3; this.ring.visible = false; G.scene.add(this.ring);
  }
  releaseSlot() { if (this.slot && this.slot.occupant === this) this.slot.occupant = null; this.slot = null; }
  toCover(t) { this.state = 'cover'; this.timer = this.role === 'fodder' ? rand(0.3, 0.9) : (t ?? rand(2.2, 4.2)); this.peek = false; this.ch.aimAt = null; this.laser.visible = false; G.director.release(this); }
  // fodder: no cover discipline. Picks a random spot in the open in front of the player and runs to it.
  roam() {
    const I = intel().pos, lo = Math.max(this.x0 + 2, I.x + 5), hi = this.x1 - 1.5; let pos = null;
    this.home ??= this.ch.pos.clone(); const H = this.home; // before contact he just ambles around his post
    for (let i = 0; i < 10 && !pos; i++) { const x = G.alert ? lo + Math.random() * Math.max(1, hi - lo) : clamp(H.x + rand(-3.5, 3.5), this.x0 + 1.5, hi), z = G.alert ? rand(-8.5, 8.5) : clamp(H.z + rand(-3.5, 3.5), -8.5, 8.5); if (!G.nav.blocked(x, z)) pos = new THREE.Vector3(x, 0, z); }
    if (!pos) pos = this.ch.pos.clone();
    this.releaseSlot(); this.slot = { pos, normal: new THREE.Vector3(-1, 0, 0), cover: null, pseudo: true, occupant: this };
    this.ch.setPath(G.nav.findPath(this.ch.pos, pos)); this.state = 'move'; this.ch.crouch = false; this.peek = false; this.ch.aimAt = null; this.laser.visible = false; G.director.release(this); return this.slot;
  }
  pickSlot(force, shuffle) {
    if (this.role === 'fodder') return this.roam();
    const P = intel().pos, me = this.ch.pos; let best = null, bs = -1e9;
    _a.set(P.x, 1.5, P.z);
    if (!G.alert) { // not in contact yet: settle behind the nearest thing that shields them from the loading door
      for (const s of G.slots) { if (s.dead || s.occupant || s.normal.x > -0.5 || s.cover.room !== this.room) continue; const sc = -Math.hypot(s.pos.x - me.x, s.pos.z - me.z) + rand(-1, 1); if (sc > bs) { bs = sc; best = s; } }
    } else
    for (const s of G.slots) {
      if (s.dead || (s.occupant && s.occupant !== this) || s.cover.room !== this.room) continue;
      if (force && s === this.slot) continue;
      const d = Math.hypot(s.pos.x - P.x, s.pos.z - P.z); if (d < 8) continue;
      if (s.pos.x < P.x + 6 || s.cover.type === 'car') continue; // hold a line in front of the player: never beside or behind
      if (shuffle && (s.cover === this.slot?.cover || Math.hypot(s.pos.x - me.x, s.pos.z - me.z) > 11)) continue;
      const facing = ((P.x - s.pos.x) * s.normal.x + (P.z - s.pos.z) * s.normal.z) / d; if (facing < 0.3) continue;
      _b.set(s.pos.x, 0.55, s.pos.z); if (losClear(_a, _b)) continue; // cover must actually block the player's view
      let sc = 10 - Math.abs(d - this.idealRange) * 0.55 - Math.hypot(s.pos.x - me.x, s.pos.z - me.z) * 0.16 + rand(-1, 1) + facing * 1.5;
      for (const o of G.enemies) if (o !== this && !o.dead && o.slot && Math.hypot(o.slot.pos.x - s.pos.x, o.slot.pos.z - s.pos.z) < 2.2) sc -= 2.5;
      if (sc > bs) { bs = sc; best = s; }
    }
    if (!best) { // nothing usable: hold a spot in the open at range
      _d.set(me.x - P.x, 0, me.z - P.z); if (_d.lengthSq() < 0.01) _d.set(1, 0, 0); _d.normalize();
      const pos = new THREE.Vector3(clamp(Math.max(P.x + 8, P.x + _d.x * 12), this.x0 + 2, this.x1 - 1), 0, clamp(P.z + _d.z * 11, ARENA.minZ + 1, ARENA.maxZ - 1));
      best = { pos, normal: _d.clone().negate(), cover: null, pseudo: true, occupant: null };
    }
    this.releaseSlot(); this.slot = best; best.occupant = this;
    this.ch.setPath(G.nav.findPath(me, best.pos)); this.state = 'move'; this.ch.crouch = false; this.peek = false; this.ch.aimAt = null; this.laser.visible = false; G.director.release(this);
    return best;
  }
  slotGood() {
    const s = this.slot; if (!s || s.dead) return false; if (this.role === 'fodder') return true;
    if (s.pseudo) return this.reevalT > 0;
    const P = intel().pos; if (Math.hypot(P.x - s.pos.x, P.z - s.pos.z) < 4) return false;
    _a.set(P.x, 1.5, P.z); _b.set(s.pos.x, 0.55, s.pos.z); return !losClear(_a, _b);
  }
  takeHit(dmg, point, dir, head, opt = {}) {
    if (this.dead) return;
    this.hp -= dmg * (head ? 3 : 1); this.suppress = 1.4; G.progressT = G.time;
    G.fx.blood(point, dir); audio.impact('flesh'); if (!opt.explosion) G.ui.hitmark(head);
    if (this.hp <= 0) {
      this.dead = true; this.state = 'dead'; this.releaseSlot(); G.director.release(this); this.laser.visible = false; G.scene.remove(this.laser, this.ring);
      const k = head ? 22 : 34; const imp = opt.explosion ? null : { x: dir.x * k, y: 5 + dir.y * k, z: dir.z * k };
      this.ch.ragdoll(imp, point, opt.vel); audio.thud(); audio.kill(); G.onEnemyDead(this, head);
    } else { this.ch.hit(dir, 1); if (this.state === 'aim' || this.state === 'fire' || this.state === 'throw') this.toCover(rand(0.8, 1.6)); }
  }
  shoot() {
    const ch = this.ch, P = G.player; ch.eye(_a); _a.y = 1.5;
    aimPt(this.aimP); _d.subVectors(this.aimP, _a).normalize();
    const sp = this.role === 'fodder' ? 0.12 : 0.055; _d.x += rand(-sp, sp); _d.y += rand(-sp, sp) * 0.7; _d.z += rand(-sp, sp); _d.normalize();
    ch.getMuzzle(_m);
    const hit = fireBullet({ origin: _a, dir: _d, team: 'enemy', dmg: this.role === 'fodder' ? 4 : 6, chunkDmg: 20, muzzle: _m });
    if (hit && hit.t < 2.2 && hit.info.type !== 'char') this.blocked++;
    G.fx.muzzle(_m, _d, 0.8); audio.shot(false); ch.kick = 1;
  }
  update(dt) {
    const ch = this.ch;
    if (this.dead) { ch.update(dt); return; }
    const P = G.player; this.suppress = Math.max(0, this.suppress - dt * 0.5); this.reevalT = (this.reevalT ?? 4) - dt;
    if (this.state !== 'wait') ch.root.visible = !this.hidden; // only drawn while the player can see him
    if (this.stunT > 0 && this.state !== 'wait') { // blinded or staggered: doubled over, not shooting, not moving
      this.stunT -= dt; if (this.state === 'aim' || this.state === 'fire' || this.state === 'throw') this.toCover(0.6); this.laser.visible = false; this.peek = false; G.director.release(this); ch.aimAt = null; ch.crouch = true;
      ch.flinch.x = 0.55 + Math.sin(G.time * 9 + ch.phase) * 0.12; ch.flinch.z = Math.sin(G.time * 5 + ch.phase) * 0.25; ch.vel.set(0, 0, 0); ch.update(dt); this.ring.visible = ch.root.visible; this.ring.position.set(ch.pos.x, 0.035, ch.pos.z); return; }
    switch (this.state) {
      case 'wait': this.t -= dt; if (this.t <= 0) { this.state = 'exit'; ch.root.visible = true; ch.setPath([this.exit]); } break;
      case 'exit': if (ch.followPath(dt, 4.2)) this.pickSlot(); break;
      case 'move':
        if (ch.followPath(dt, this.role === 'fodder' ? (G.alert ? 5.3 : 1.7) : 4.3)) { this.state = 'cover'; this.timer = rand(0.4, 1.3); this.reevalT = 4; ch.faceDir = this.slot.normal; }
        else if (this.slot.dead || (this.slot.occupant !== this)) this.pickSlot();
        break;
      case 'cover': {
        ch.crouch = !this.slot.pseudo && G.alert; this.peek = false;
        if (this.role === 'fodder' && !P.dead) { // wander before contact; after it, mostly run about and blaze away from the open
          this.timer -= dt; if (this.timer > 0) break;
          if (!G.alert) { this.timer = rand(2, 5); if (Math.random() < 0.6) this.roam(); break; }
          if (Math.random() < 0.55 || !sawMe(this)) { this.timer = rand(0.4, 1.0); this.roam(); break; }
          this.state = 'aim'; this.t = rand(0.3, 0.55); this.burst = 3 + ((Math.random() * 3) | 0); this.peek = false; this.peekOff.set(0, 0, 0); aimPt(this.aimP); this.timer = rand(0.4, 1.0); break;
        }
        if (P.dead || !G.alert) break;
        this.timer -= dt * (this.suppress > 0.6 ? 0.15 : 1);
        this.evalT -= dt;
        if (this.evalT <= 0) { this.evalT = rand(0.9, 1.5); if (!this.slotGood() || this.blocked >= 4) { this.blocked = 0; this.pickSlot(true); break; } }
        if (this.timer <= 0) {
          if (this.order === 'advance') { this.order = null; this.idealRange = Math.max(10, this.idealRange - 2.5); G.ui.callout(ch, 'MOVING UP!'); this.pickSlot(true); break; }
          if (this.order === 'shuffle') { this.order = null; G.ui.callout(ch, 'MOVING!'); this.pickSlot(true, true); break; }
          if (this.order === 'grenade') {
            this.order = null; this.state = 'throw'; this.t = 0.55; this.peek = true; aimPt(this.aimP); findPeek(this.slot, this.aimP, this.peekOff); G.ui.callout(ch, 'FRAG OUT!'); break;
          }
          if (G.director.take(this)) {
            this.state = 'aim'; this.t = rand(0.7, 1.05); this.burst = 3 + ((Math.random() * 3) | 0); this.peek = true;
            aimPt(this.aimP); findPeek(this.slot, this.aimP, this.peekOff);
          } else this.timer = 0.3;
        }
        break;
      }
      case 'aim':
        ch.crouch = false; aimPt(this.aimP); ch.aimAt = this.aimP; this.t -= dt;
        if (P.dead || !sawMe(this, 2.6)) { this.toCover(); break; }
        if (ch.crouchT < 0.3) { // laser telegraph
          ch.getMuzzle(_m); _d.subVectors(this.aimP, _m); const L = Math.min(_d.length(), 40); _d.normalize();
          this.laser.visible = true; this.laser.position.copy(_m).addScaledVector(_d, L / 2); this.laser.quaternion.setFromUnitVectors(_Z, _d); this.laser.scale.set(0.02, 0.02, L);
        }
        if (this.t <= 0) { this.state = 'fire'; this.fireCd = 0; this.laser.visible = false; }
        break;
      case 'fire':
        aimPt(this.aimP); ch.aimAt = this.aimP; this.fireCd -= dt;
        if (P.dead || !sawMe(this, 3)) { this.toCover(); break; }
        if (this.fireCd <= 0) { this.shoot(); this.burst--; this.fireCd = 0.115; if (this.burst <= 0) this.toCover(); }
        break;
      case 'throw':
        ch.crouch = false; ch.aimAt = this.aimP; this.t -= dt;
        if (this.t <= 0) { ch.eye(_a); _a.y = 1.75; { const K = intel().pos; _b.set(K.x + rand(-0.8, 0.8), 0, K.z + rand(-0.8, 0.8)); } throwGrenade(_a, _b, 'enemy'); ch.kick = 1; audio.alarm(); this.toCover(rand(1.5, 2.5)); }
        break;
    }
    if (this.state === 'cover' || this.state === 'aim' || this.state === 'fire' || this.state === 'throw') {
      const tx = this.slot.pos.x + (this.peek ? this.peekOff.x : 0), tz = this.slot.pos.z + (this.peek ? this.peekOff.z : 0);
      ch.pos.x = damp(ch.pos.x, tx, 12, dt); ch.pos.z = damp(ch.pos.z, tz, 12, dt); ch.vel.set(0, 0, 0);
    }
    ch.update(dt);
    this.ring.visible = ch.root.visible; this.ring.position.set(ch.pos.x, 0.035, ch.pos.z);
  }
}

const S_entryHide = (e, P) => P.control && !P.gunner && !P.dead && G.time - (e.shownT ?? -99) > 0.9;
// Squad brain: rations who may shoot, keeps people shifting between cover, and only occasionally pushes the line.
export class Director {
  constructor() { this.tokens = new Set(); this.advT = rand(16, 22); this.moveT = rand(5, 7); this.nadeT = 20; this.max = 2; this.seeT = 0.7; /* first look only once the physics world has stepped */ }
  take(e) { if (!G.alert || !sawMe(e)) return false; /* nobody opens fire on a man he cannot see */ if (this.tokens.has(e)) return true; if (this.tokens.size >= this.max) return false; this.tokens.add(e); return true; }
  release(e) { this.tokens.delete(e); }
  update(dt) {
    const P = G.player, I = intel(), all = G.enemies.filter((e) => !e.dead && e.state !== 'wait');
    // sight and sound: someone has to actually see the player (chest or head, past walls and cover) or hear his rifle
    this.seeT = (this.seeT || 0) - dt;
    if (this.seeT <= 0 && all.length && P.control && !P.dead) {
      this.seeT = 0.2; let seen = false; P.ch.chest(_a); P.ch.head(_b); const org = P.origins().map(([x, h, z]) => new THREE.Vector3(x, h, z)); org.push(new THREE.Vector3(P.ch.pos.x, 1.7, P.ch.pos.z));
      for (const e of all) { // each man's own eyes: walls, intact cover and smoke all block them
        _d.set(e.ch.pos.x, 1.5, e.ch.pos.z); if (!(e.stunT > 0) && _d.distanceTo(_a) < 45 && (sightClear(_d, _a) || sightClear(_d, _b))) { e.seeT = G.time; seen = true; }
        // and the player's: a hostile is only drawn while the trooper could see him from this cover
        e.ch.chest(_m); _d.y = 1.62; if (org.some((o) => sightClear(o, _m) || sightClear(o, _d))) e.shownT = G.time; e.hidden = !!S_entryHide(e, P); }
      const heard = !seen && G.time - (P.shotT ?? -9) < 0.6 && all.some((e) => e.ch.pos.distanceTo(P.ch.pos) < 40);
      if (seen) { I.pos.copy(P.ch.pos); I.t = I.sawT = G.time; }
      else if (heard) { I.pos.set(P.ch.pos.x + rand(-2, 2), 0, P.ch.pos.z + rand(-2, 2)); I.t = G.time; } // gunfire gives a rough direction, never a target
      if ((seen || heard) && !I.known) { I.known = true; G.alert = true; G.ui.callout(all[0].ch, seen ? 'CONTACT!' : 'SHOTS!'); }
    }
    const live = all.filter((e) => e.state !== 'exit'); if (!live.length || P.dead || !G.alert) return;
    this.max = live.length >= 3 ? 2 : 1;
    const ready = live.filter((e) => e.state === 'cover' && e.suppress < 0.5 && !e.order), moving = live.some((e) => e.state === 'move');
    // one at a time, someone breaks cover and runs to a neighbouring position
    this.moveT -= dt;
    if (this.moveT <= 0 && ready.length && !moving) { this.moveT = rand(5.5, 9); const e = ready[(Math.random() * ready.length) | 0]; e.order = 'shuffle'; e.timer = Math.min(e.timer, 0.4); }
    this.advT -= dt;
    if (this.advT <= 0 && ready.length && !moving) {
      this.advT = rand(16, 24); ready.sort((a, b) => b.ch.pos.distanceToSquared(I.pos) - a.ch.pos.distanceToSquared(I.pos));
      const e = ready[0]; if (e.ch.pos.distanceTo(I.pos) > 13) { e.order = 'advance'; e.timer = Math.min(e.timer, 0.4); }
    }
    this.nadeT -= dt;
    if (this.nadeT <= 0 && P.inCover && P.sameSlotT > 12 && G.time - (I.sawT ?? -99) < 6) {
      const c = ready.filter((e) => { const d = e.ch.pos.distanceTo(I.pos); return d > 8 && d < 20; });
      if (c.length) { const e = c[(Math.random() * c.length) | 0]; e.order = 'grenade'; e.timer = 0; this.nadeT = rand(20, 28); P.sameSlotT = 3; }
    }
  }
}
