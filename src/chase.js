// Highway chase: you ride the dropship's door gun after an armoured truck and its escorts, then rope down to take the asset back.
import * as THREE from 'three';
import { G, S, GROUP, groups, rand, clamp, damp, lerp } from './g.js';
import { RAPIER } from './physics.js';
import { Character } from './character.js';
import { Dropship, APC } from './vehicles.js';
import { Dog, makeCase } from './mission.js';
import { makeRing } from './fx.js';
import { audio } from './audio.js';
import { ui } from './ui.js';
import { vibrate } from './combat.js';

const Z0 = 300, SPEED = 30, SPAN = 420;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const M = (c, r = 0.7, m = 0.15, e, ei = 2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: ei } : {}) });
const bx = (parent, mat, sx, sy, sz, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

function roadTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#343537'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = 36 + Math.random() * 40 | 0; x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  x.fillStyle = 'rgba(20,20,22,0.3)'; for (const y of [96, 180, 330, 416]) x.fillRect(0, y - 10, 512, 20);
  x.fillStyle = 'rgba(225,225,215,0.75)'; x.fillRect(0, 18, 512, 6); x.fillRect(0, 488, 512, 6); for (const y of [138, 374]) { x.fillRect(40, y - 3, 190, 6); x.fillRect(300, y - 3, 190, 6); }
  x.fillStyle = 'rgba(214,170,40,0.85)'; x.fillRect(0, 250, 512, 5); x.fillRect(0, 260, 512, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function signTex(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#1f5a3a'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#e8e8e0'; x.lineWidth = 6; x.strokeRect(8, 8, 496, 144);
  x.fillStyle = '#e8e8e0'; x.font = 'bold 64px Arial Narrow, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 82);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- a road vehicle with shootable tires, crew and body ----------
class Veh {
  constructor(chase, kind, x, lane) {
    this.chase = chase; this.kind = kind; this.x = x; this.z = lane; this.tz = lane; this.tx = x; this.yaw = 0; this.sw = 0; this.t = rand(10); this.state = 'run'; this.crew = []; this.tires = []; this.bodyHits = 0;
    const g = this.g = new THREE.Group(); G.scene.add(g);
    this.rb = G.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 0, Z0 + lane));
    const part = (name, hx, hy, hz, px, py, pz) => { const c = G.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(px, py, pz).setCollisionGroups(groups(GROUP.WORLD, 0xffff)), this.rb); G.colliderInfo.set(c.handle, { type: 'veh', veh: this, part: name }); return c; };
    const wheel = (px, pz, r, hp) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.6, 14).rotateX(Math.PI / 2), M(0x101011, 0.95, 0)); m.position.set(px, r, pz); m.castShadow = true; g.add(m); bx(m, M(0x7d8084, 0.4, 0.4), r * 0.9, r * 0.9, r * 0.62);
      const i = this.tires.length; this.tires.push({ m, hp, r, px, pz, popped: false, col: part('tire' + i, r, r, r * 0.42, px, r, pz) }); };
    if (kind === 'bike') {
      const red = M(pickC([0x7a1c16, 0x1f2a3a, 0x3a3f2c, 0x2a2a2c]), 0.5, 0.4), dk = M(0x18191b, 0.6, 0.4);
      bx(g, red, 1.2, 0.36, 0.3, 0, 0.72, 0); bx(g, dk, 0.5, 0.3, 0.34, -0.1, 0.48, 0); bx(g, dk, 0.08, 0.5, 0.5, 0.62, 0.95, 0); bx(g, dk, 0.6, 0.08, 0.3, -0.55, 0.86, 0); bx(g, M(0x111, 0.4, 0, 0xffe2a0, 3), 0.06, 0.12, 0.14, 0.78, 0.86, 0);
      wheel(0.72, 0, 0.36, 40); wheel(-0.72, 0, 0.36, 40); this.hp = 260; this.body = part('body', 0.8, 0.3, 0.2, 0, 0.7, 0); this.half = [0.9, 0.5, 0.25]; this.mass = 180;
      this.addCrew(-0.15, 0.34, 0, 'ride', true, true);
    } else if (kind === 'jeep') {
      const col = M(pickC([0x4a5236, 0x6a6458, 0x3a3f46, 0x5c4a32]), 0.8, 0.2), dk = M(0x1a1b1d, 0.7, 0.3);
      bx(g, col, 3.7, 0.55, 1.8, 0, 0.82, 0); bx(g, col, 1.2, 0.34, 1.7, 1.25, 1.25, 0); bx(g, dk, 3.9, 0.2, 1.9, 0, 0.5, 0); bx(g, dk, 0.08, 0.6, 1.7, 0.62, 1.55, 0).rotation.z = -0.25; bx(g, dk, 0.1, 1.0, 0.1, -0.9, 1.6, 0.8); bx(g, dk, 0.1, 1.0, 0.1, -0.9, 1.6, -0.8); bx(g, dk, 0.1, 0.1, 1.7, -0.9, 2.1, 0);
      bx(g, dk, 0.9, 0.12, 0.12, -0.5, 2.0, 0); bx(g, M(0x111, 0.4, 0, 0xffe2a0, 3), 0.06, 0.16, 0.3, 1.86, 1.0, 0.6); bx(g, M(0x111, 0.4, 0, 0xffe2a0, 3), 0.06, 0.16, 0.3, 1.86, 1.0, -0.6);
      for (const px of [1.2, -1.25]) for (const pz of [-0.95, 0.95]) wheel(px, pz, 0.44, 70);
      this.hp = 900; this.body = part('body', 1.85, 0.42, 0.9, 0, 0.9, 0); this.half = [1.85, 0.6, 0.9]; this.mass = 1200;
      this.addCrew(0.2, 0.5, -0.42, 'ride', false, true); this.addCrew(-1.1, 1.1, 0, 'normal', true, false);
    } else { // armoured truck
      const apc = this.apc = new APC(0, 0); G.world.removeRigidBody(apc.rb); apc.state = 'parked'; G.scene.remove(apc.g); apc.g.rotation.y = Math.PI; apc.g.position.set(0, 0, 0); g.add(apc.g); for (const w of apc.wheels) w.visible = false;
      for (const px of [2.3, 0, -2.3]) for (const pz of [-1.3, 1.3]) wheel(px, pz, 0.62, 1500);
      this.hp = this.maxHp = 22000; this.body = part('body', 3.4, 1.05, 1.42, 0.2, 1.45, 0); this.half = [3.4, 1.2, 1.4]; this.mass = 9000;
      this.slit = part('driver', 0.25, 0.2, 1.1, 2.5, 1.95, 0); this.driverHp = 800; bx(g, M(0x05080a, 0.2, 0.3, 0x66ccff, 1.2), 0.06, 0.26, 2.0, 2.68, 1.95, 0);
    }
    this.sync();
  }
  addCrew(lx, ly, lz, pose, shooter, driver) {
    const ch = new Character('enemy'); ch.pose = pose; const m = { ch, lx, ly, lz, shooter, driver, hp: 50, dead: false, cd: rand(1.5, 4), burst: 0 };
    ch.owner = { takeHit: (dmg, point, dir, head) => this.crewHit(m, dmg * (head ? 3 : 1), point, dir) }; this.crew.push(m);
  }
  crewHit(m, dmg, point, dir) {
    if (m.dead) return; m.hp -= dmg; G.fx.blood(point, dir); audio.impact('flesh'); ui.hitmark(false);
    if (m.hp > 0) { m.ch.hit(dir, 1); return; }
    m.dead = true; audio.thud(); audio.kill(); G.hitstop(0.04, 0.08);
    m.ch.ragdoll({ x: dir.x * 20, y: 6, z: dir.z * 20 }, point, new THREE.Vector3(-rand(8, 14), rand(1, 3), rand(-2, 2)));
    if (m.driver) { this.chase.tip('driver'); this.wreck(rand() < 0.5 ? 1 : -1, 'Driver down'); }
  }
  onHit(part, dmg, point, dir, normal, team) {
    if (team !== 'player' || this.state === 'gone') return;
    G.fx.sparks(point, normal, 7, 9); G.fx.glow.spawn(point.x, point.y, point.z, 0, 0, 0, 0.06, 0.5, 0.2, 1, 0.8, 0.5, 0.9);
    if (this.state === 'wreck') { this.drb?.applyImpulseAtPoint({ x: dir.x * 60, y: 30, z: dir.z * 60 }, point, true); return; }
    if (part.startsWith('tire')) {
      const t = this.tires[+part.slice(4)]; if (t.popped) return; t.hp -= dmg; if (t.hp > 0) return;
      t.popped = true; t.m.visible = false; G.world.removeCollider(t.col, false); audio.crumble(1); G.fx.shake(0.2); vibrate(30); this.chase.tip('tire');
      t.m.getWorldPosition(_a); G.fx.dust(_a, 8, 0.3, 4, 1.2, 0.12, 0.6); G.fx.chips(_a, UP, 10, 0x111111, 8, 0.1);
      const p = G.props.add('tire', _a.x, _a.y + 0.2, _a.z, { upright: true }); p.body.setLinvel({ x: -rand(10, 18), y: rand(3, 6), z: rand(-5, 5) }, true); p.body.setAngvel({ x: rand(-8, 8), y: rand(-8, 8), z: 20 }, true);
      const side = t.pz >= 0 ? 1 : -1;
      if (this.kind === 'boss') { this.sw += side * 7; this.hp -= this.maxHp / 8; ui.toast(`Tire out — ${this.tires.filter((x) => x.popped).length} of 3 to cripple it`, 2.2); if (this.tires.filter((x) => x.popped).length >= 3) this.hp = 0; this.chase.bossCheck(); }
      else this.wreck(side || 1, 'Tire shot out');
    } else if (part === 'driver') { this.driverHp -= dmg; ui.hitmark(true); if (this.driverHp <= 0) { this.hp = 0; ui.toast('Driver hit — the truck is out of control', 2.4); this.chase.bossCheck(); } }
    else { this.hp -= dmg; this.bodyHits++; if (this.kind === 'boss') { if (this.bodyHits === 45) this.chase.tip('armour'); this.chase.bossCheck(); } else if (this.hp <= 0) { this.boom(); this.wreck(rand() < 0.5 ? 1 : -1); } }
  }
  boom() { this.g.getWorldPosition(_a); _a.y += 0.8; G.fx.explosion(_a, 3); audio.explosion(); G.hitstop(0.05, 0.1); vibrate(50); G.fx.chips(_a, UP, 20, 0x2a2826, 14, 0.14); }
  // lose control: the hull becomes a free rigid body tumbling back down the road
  wreck(side, why) {
    if (this.state !== 'run') return; this.state = 'wreck'; this.wt = 0; this.boomT = rand(0.7, 1.5); if (why) ui.toast(why, 1.4);
    for (const m of this.crew) if (!m.dead) { m.dead = true; m.ch.ragdoll({ x: -30, y: 40, z: side * 40 }, null, new THREE.Vector3(-rand(8, 14), rand(3, 6), side * rand(2, 6))); }
    const t = this.rb.translation(); G.world.removeRigidBody(this.rb); this.rb = null;
    this.drb = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(t.x, 0.1, t.z).setRotation(_q.setFromEuler(_e.set(0, this.yaw, 0))).setLinvel(-rand(9, 15), rand(2.5, 4.5), side * rand(3, 7)).setAngvel({ x: side * rand(2, 5), y: side * rand(3, 6), z: rand(-2, 2) }).setLinearDamping(0.15).setAngularDamping(0.3));
    const c = G.world.createCollider(RAPIER.ColliderDesc.cuboid(...this.half).setTranslation(0, this.half[1] + 0.25, 0).setMass(this.mass).setFriction(0.7).setRestitution(0.25).setCollisionGroups(groups(GROUP.PROP, 0xffff)), this.drb);
    G.colliderInfo.set(c.handle, { type: 'veh', veh: this, part: 'body' }); G.fx.shake(0.25); audio.crumble(1);
  }
  sync() { this.g.position.set(this.x, 0, Z0 + this.z); this.g.rotation.set(0, this.yaw, 0); }
  update(dt) {
    const ch = this.chase; this.t += dt;
    if (this.state === 'run') {
      const k = ch.speed / SPEED; this.sw = damp(this.sw, 0, 2.2, dt);
      const wz = this.tz + Math.sin(this.t * 0.7) * (this.kind === 'boss' ? 1.6 : 1.1), pz = this.z;
      this.z = clamp(damp(this.z, wz, 1.4, dt) + this.sw * dt, -9.6, 9.6); this.x = damp(this.x, this.tx + Math.sin(this.t * 0.4) * 2, 0.7, dt);
      this.yaw = damp(this.yaw, clamp(-(this.z - pz) / Math.max(dt, 1e-3) * 0.045, -0.5, 0.5), 8, dt);
      this.sync(); this.rb.setNextKinematicTranslation({ x: this.x, y: 0, z: Z0 + this.z }); this.rb.setNextKinematicRotation(_q.setFromEuler(_e.set(0, this.yaw, 0)));
      for (const t of this.tires) { if (!t.popped) t.m.rotation.z -= ch.speed * dt / t.r; else if (k > 0.2) { _a.set(t.px, 0.1, t.pz).applyAxisAngle(UP, this.yaw); _a.x += this.x; _a.z += Z0 + this.z; G.fx.sparks(_a, _b.set(-1, 0.4, 0), 2, 12); } }
      for (const m of this.crew) {
        if (m.dead) continue; _a.set(m.lx, m.ly, m.lz).applyAxisAngle(UP, this.yaw); m.ch.pos.set(this.x + _a.x, _a.y, Z0 + this.z + _a.z); m.ch.yaw = this.yaw + Math.PI / 2; m.ch.root.visible = true;
        if (m.shooter && ch.state === 'run' && !G.player.dead) {
          m.cd -= dt; G.player.ch.chest(_b); m.ch.aimAt = m.cd < 0.7 ? _b : null;
          if (m.cd <= 0) { if (m.burst <= 0) m.burst = 3 + (Math.random() * 3 | 0); m.burst--; m.cd = m.burst > 0 ? 0.13 : rand(2.4, 4.6); ch.enemyShot(m.ch); }
        }
        m.ch.update(dt);
      }
      if (this.kind !== 'boss' && this.x < -70) this.remove();
    } else if (this.state === 'wreck') {
      this.wt += dt; const t = this.drb.translation(), r = this.drb.rotation(); this.g.position.set(t.x, t.y, t.z); this.g.quaternion.set(r.x, r.y, r.z, r.w);
      if (Math.random() < 0.7) { const s = rand(0.1, 0.25); G.fx.smoke.spawn(t.x, t.y + 0.8, t.z, rand(-1, 1), rand(1, 3), rand(-1, 1), rand(0.8, 1.6), 0.6, rand(1.6, 2.8), s, s, s, 0.5, -0.4, 1.2); }
      if (this.boomT > 0) { this.boomT -= dt; if (this.boomT <= 0) this.boom(); }
      for (const m of this.crew) m.ch.update(dt);
      if (this.wt > 7 || t.x < -110) this.remove();
    }
  }
  remove() { if (this.state === 'gone') return; this.state = 'gone'; G.scene.remove(this.g); if (this.rb) G.world.removeRigidBody(this.rb); if (this.drb) G.world.removeRigidBody(this.drb); for (const m of this.crew) if (!m.dead) m.ch.dispose(); }
}
const pickC = (a) => a[(Math.random() * a.length) | 0];

export class Chase {
  constructor() {
    const P = G.player; this.t = 0; this.speed = SPEED; this.state = 'run'; this.vehs = []; this.objs = []; this.tips = {}; this.step = 0; this.st = 0; this.next = 0;
    this.waves = [[2.5, ['bike', 'bike']], [14, ['jeep', 'bike']], [27, ['bike', 'jeep']], [40, ['jeep', 'jeep']], [53, ['bike', 'bike', 'bike']], [66, ['jeep', 'bike']], [80, ['jeep', 'jeep']]];
    this.buildRoad();
    const ship = this.ship = G.ship = new Dropship(true); ship.state = 'manual'; ship.side = -1; ship.doorT = 1; ship.door = 1; ship.g.position.set(-1, 8.2, Z0 + 11.5);
    P.gunner = true; P.control = true; P.leaveSlot(); P.ch.pose = 'normal'; P.ch.root.visible = true; P.hp = 100; P.ammo = P.mag; P.reloadT = 0; P.target = null; P.ch.setPath([]); P.marker.visible = false;
    this.boss = new Veh(this, 'boss', 16, -1); this.boss.tx = 15; this.vehs.push(this.boss);
    G.onExplode = (pos, radius, dmg) => { for (const v of this.vehs) if (v.state === 'run' && Math.hypot(v.x - pos.x, Z0 + v.z - pos.z) < radius + 1.5) v.onHit('body', dmg * 4, pos.clone().setY(1), _b.set(1, 0, 0), UP, 'player'); };
    ui.objective('Stop the truck'); ui.banner('PURSUIT', 'Door gun is yours — hold to fire, exactly where you touch', 3.5); ui.combatHud(true); ui.hint('Hold to fire, exactly where you touch<br>Tires spin them out · drivers drop them<br>The truck is armoured: go for its tires'); audio.loop('engine', 0.25);
    this.focus = new THREE.Vector3(5, 1.5, Z0 + 1);
  }
  tip(kind) {
    if (this.tips[kind]) return; this.tips[kind] = true;
    if (kind === 'armour') ui.toast('TIP · The truck is armoured. Three tires out, or the driver through the windscreen slit, stops it fast', 5.5);
    if (kind === 'intro') ui.toast('TIP · Shoot tires to spin them out. Shoot drivers to drop them at once', 5);
  }
  buildRoad() {
    const add = (m, x, z, big) => { m.position.x = x; m.position.z = Z0 + z; G.scene.add(m); this.objs.push({ m, x, big }); return m; };
    this.tex = roadTex(); this.tex.repeat.set(SPAN / 24, 1);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.92 })); road.position.set(60, 0.03, Z0); road.receiveShadow = true; G.scene.add(road); this.road = road;
    const conc = M(0x8d8a83, 0.9, 0), dk = M(0x3a3d42, 0.7, 0.3), lampM = M(0x111, 0.5, 0, 0xffc070, 3);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(BOX, conc); b.scale.set(SPAN, 0.9, 0.5); b.position.set(60, 0.45, Z0 + s * 12.4); b.castShadow = b.receiveShadow = true; G.scene.add(b); }
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const g = new THREE.Group(); bx(g, dk, 0.2, 8, 0.2, 0, 4, 0); bx(g, dk, 0.14, 0.14, 3, 0, 7.9, -s * 1.4); bx(g, lampM, 0.3, 0.1, 0.8, 0, 7.8, -s * 2.6).castShadow = false; add(g, -150 + i * 30 + (s > 0 ? 15 : 0), s * 13.2); }
    const cols = [0x6b6259, 0x5d5e62, 0x74604f, 0x585048, 0x66696b, 0x4f5a63];
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, w = rand(12, 26), h = rand(8, 46), d = rand(12, 24), g = new THREE.Group(); bx(g, M(pickC(cols), 0.95, 0), w, h, d, 0, h / 2, 0); if (Math.random() < 0.5) bx(g, M(0x2a2c2e, 0.9), w * 0.5, 3, d * 0.5, 0, h + 1.5, 0);
      for (let f = 3; f < h - 2; f += 4) bx(g, M(0x15191d, 0.3, 0.4, Math.random() < 0.35 ? 0xc9a565 : 0, 0.8), w * 0.9, 1.4, 0.1, 0, f, -s * (d / 2 + 0.02)).castShadow = false; add(g, -150 + i * (SPAN / 26) + rand(-4, 4), s * (26 + d / 2 + rand(0, 14))); }
    for (let i = 0; i < 2; i++) { const g = new THREE.Group(); bx(g, conc, 9, 1.2, 70, 0, 9.4, 0); bx(g, dk, 0.4, 1, 70, -4.3, 10.4, 0); bx(g, dk, 0.4, 1, 70, 4.3, 10.4, 0); for (const z of [-13.6, 13.6, -30, 30]) bx(g, conc, 1.8, 8.8, 1.8, 0, 4.4, z); add(g, 40 + i * 210, 0, true); }
    ['EXIT 14  HARBOR', 'EXIT 15  OLD KESSLER'].forEach((txt, i) => { const g = new THREE.Group(); bx(g, dk, 0.3, 8, 0.3, 0, 4, -13.4); bx(g, dk, 0.3, 8, 0.3, 0, 4, 13.4); bx(g, dk, 0.3, 0.4, 27, 0, 8, 0);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.5), new THREE.MeshStandardMaterial({ map: signTex(txt), roughness: 0.8 })); sg.rotation.y = -Math.PI / 2; sg.position.set(-0.2, 6.6, -6); g.add(sg); add(g, 140 + i * 210, 0, true);
      const ramp = new THREE.Group(); const rp = bx(ramp, M(0x343537, 0.92, 0), 50, 0.12, 7, 0, 0.06, 0); rp.rotation.y = 0.16; bx(ramp, conc, 50, 0.9, 0.4, 0, 0.45, -4).rotation.y = 0.16; add(ramp, 175 + i * 210, -19); });
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(); bx(g, dk, 0.3, 9, 0.3, 0, 4.5, 0); bx(g, M(pickC([0x8c6a4a, 0x2b3b46, 0x7a2a1c, 0x55502a]), 0.9), 0.3, 4.5, 10, 0, 10.5, 0); add(g, -120 + i * 70 + rand(-10, 10), (i % 2 ? 1 : -1) * 17.5); }
  }
  enemyShot(ch) {
    const P = G.player; ch.getMuzzle(_a); P.ch.chest(_b); const hit = Math.random() < 0.22;
    if (!hit) _b.add(new THREE.Vector3(rand(-2.5, 2.5), rand(-1, 2.5), rand(-2, 2)));
    G.fx.tracers.fire(_a, _b, 0xff5a30, 0.05); const d = _b.clone().sub(_a).normalize(); G.fx.muzzle(_a, d, 0.8); audio.shot(false); ch.kick = 1;
    if (hit) P.takeHit(4, _b, d, false); else if (Math.random() < 0.5) { audio.whiz(); G.fx.sparks(_b, d.negate(), 4, 6); }
  }
  bossCheck() {
    const b = this.boss; ui.el.foes.innerHTML = `Truck <b>${Math.max(0, Math.round(b.hp / b.maxHp * 100))}%</b>`;
    if (b.hp > 0 || this.state !== 'run') return;
    this.state = 'skid'; this.st = 0; b.state = 'skid'; b.boom();
    for (const o of this.objs) if (o.big && o.x > 30 && o.x < 150) o.x += SPAN / 2; // keep bridges and gantries clear of where it will stop S.slowT = 1.4; S.slowScale = 0.3; ui.banner('TRUCK DISABLED', 'It is sliding out', 3); ui.objective('Recover the asset');
    for (const v of this.vehs) if (v !== b) v.wreck(rand() < 0.5 ? 1 : -1);
    G.player.releaseFire(); G.player.target = null;
  }
  update(dt, rdt) {
    const P = G.player, ship = this.ship, b = this.boss; this.t += dt; this.st += dt;
    // scrolling world
    this.tex.offset.x += this.speed * dt / 24;
    for (const o of this.objs) { o.x -= this.speed * dt; if (o.x < -160) o.x += SPAN; o.m.position.x = o.x; }
    audio.loop('engine', clamp(this.speed / SPEED, 0, 1) * 0.3);
    if (this.state === 'run') {
      if (this.t > 9) this.tip('intro');
      while (this.next < this.waves.length && this.t > this.waves[this.next][0]) { for (const k of this.waves[this.next][1]) if (this.vehs.filter((v) => v.state === 'run').length < 6) { const v = new Veh(this, k, -48 - rand(0, 12), pickC([-7.5, -4, 2.5, 6])); v.tx = rand(-9, 7); this.vehs.push(v); } this.next++; if (this.next >= this.waves.length) { this.next = 3; this.t = this.waves[3][0] - 12; } }
      ship.g.position.set(-1 + Math.sin(this.t * 0.5) * 1.5, 8.2 + Math.sin(this.t * 1.3) * 0.25, Z0 + 11.5 + Math.cos(this.t * 0.7) * 0.5); ship.g.rotation.set(-0.16 + Math.sin(this.t * 1.1) * 0.02, 0, -0.07);
      ship.doorPoint(P.ch.pos); if (!P.ch.aimAt) P.ch.yaw = Math.PI;
    } else if (this.state === 'skid') {
      this.speed = Math.max(0, this.speed - dt * 7.5); const k = 1 - this.speed / SPEED;
      b.sw = 0; b.tz = lerp(b.tz, -2, 0.02); b.yaw = damp(b.yaw, 0.95, 1.2, dt); b.x = damp(b.x, 12, 0.8, dt); b.sync(); b.g.rotation.y = b.yaw; b.rb.setNextKinematicTranslation({ x: b.x, y: 0, z: Z0 + b.z }); b.rb.setNextKinematicRotation(_q.setFromEuler(_e.set(0, b.yaw, 0)));
      if (this.speed > 1) { _a.set(b.x + rand(-3, 3), 0.15, Z0 + b.z + rand(-1.4, 1.4)); G.fx.sparks(_a, _b.set(-1, 0.5, 0), 4, 14); G.fx.dust(_a, 1, 0.5, 3, 1.6, 0.3, 0.4); G.fx.shake(0.03); }
      ship.doorT = 0; P.ch.root.visible = ship.door > 0.3; ship.doorPoint(P.ch.pos); P.gunner = true; P.ch.aimAt = null;
      ship.g.position.x = damp(ship.g.position.x, b.x - 6, 0.9, dt); ship.g.position.z = damp(ship.g.position.z, Z0 + 4.2, 0.7 * k + 0.05, dt); ship.g.position.y = damp(ship.g.position.y, 9.6, 0.8, dt); ship.g.rotation.x = damp(ship.g.rotation.x, 0, 1.5, dt); ship.g.rotation.z = damp(ship.g.rotation.z, 0, 1.5, dt);
      if (this.speed <= 0 && this.st > 5.5) {
        this.state = 'final'; this.step = 0; b.boom(); P.gunner = false; P.control = false; ui.combatHud(false);
        this.caseM = makeCase(); this.caseM.position.set(b.x - 4.4, 0.16, Z0 + b.z - 3.4); this.caseM.rotation.y = 0.7; G.scene.add(this.caseM); this.ring = makeRing(0xffc040, 2); this.ring.position.set(this.caseM.position.x, 0.05, this.caseM.position.z); G.scene.add(this.ring);
        const dog = new Dog(b.x - 3, Z0 + b.z - 2.6); dog.g.rotation.z = 1.45; dog.g.position.y = 0.25; this.dog = dog;
        for (const v of this.vehs) if (v !== b && v.state !== 'gone' && v.wt > 2) v.remove();
        ui.setAction('Open bay doors', () => { ship.doorT = 1; audio.clunk(); this.step = 1; });
      }
    } else if (this.state === 'final') this.finale(dt);
    for (const v of this.vehs) if (v.state !== 'gone') v.update(dt);
    this.vehs = this.vehs.filter((v) => v.state !== 'gone' || v === b);
    if (this.state !== 'run' && Math.random() < 0.6) { const s = rand(0.08, 0.2); G.fx.smoke.spawn(b.x + rand(-2, 2), 2.2, Z0 + b.z + rand(-1, 1), rand(-0.5, 0.5), rand(2, 4), rand(-0.5, 0.5), rand(1.5, 3), 0.8, rand(2.5, 4.5), s, s, s, 0.55, -0.5, 0.8); }
  }
  // rope down, take the case back, rope up
  finale(dt) {
    const P = G.player, ch = P.ch, ship = this.ship, t = G.time; this.ft = (this.ft || 0) + dt;
    ship.g.position.y = 9.6 + Math.sin(t * 1.3) * 0.12; this.ring.rotation.y += dt;
    const anchor = ship.anchor(4, _a).clone(), door = ship.doorPoint(_b).clone();
    if (this.step <= 3) { ch.pos.copy(door); ch.yaw = Math.PI; ch.root.visible = ship.door > 0.3; ch.vel.set(0, 0, 0); }
    if (this.step === 1 && ship.door > 0.85) { this.step = 2; ui.setAction('Deploy ropes', () => { ship.ropeT = 1; audio.clunk(); this.step = 3; }); }
    if (this.step === 3 && ship.rope > 0.98) { this.step = 4; ui.setAction('Descend', () => { this.step = 5; this.ft = 0; ch.pose = 'rope'; audio.click(); }); }
    if (this.step === 5) { const u = clamp(this.ft / 0.35, 0, 1), d = clamp((this.ft - 0.35) / 1.75, 0, 1); ch.pos.set(door.x + (anchor.x - door.x) * u, Math.max(0, door.y * (1 - d * d * (3 - 2 * d))), door.z + (anchor.z - 0.28 - door.z) * u); ch.yaw = 0;
      if (d >= 1) { this.step = 6; ch.pos.y = 0; ch.pose = 'normal'; G.fx.dust(ch.pos, 12, 0.5, 3.5, 1.6, 0.58, 0.4); audio.thud(1.4); G.fx.shake(0.3); ch.setPath([new THREE.Vector3(this.caseM.position.x - 0.7, 0, this.caseM.position.z)]); } }
    if (this.step === 6 && ch.followPath(dt, 4.2)) { this.step = 7; ui.setAction('Secure the package', () => { this.step = 8; this.ft = 0; G.scene.remove(this.caseM, this.ring); ch.parts.torso.mesh.add(this.caseM); this.caseM.position.set(0, 0.02, -0.3); this.caseM.rotation.set(0, 0, Math.PI / 2); audio.kill(); ui.banner('PACKAGE SECURED', 'Back to the rope', 2.4); ch.setPath([new THREE.Vector3(anchor.x, 0, anchor.z - 0.28)]); }); }
    if (this.step === 8 && ch.followPath(dt, 4.2)) { this.step = 9; ui.setAction('Extract', () => { this.step = 10; this.ft = 0; ch.pose = 'rope'; audio.click(); }); }
    if (this.step === 10) { const u = clamp(this.ft / 2.4, 0, 1), k = u * u * (3 - 2 * u); ch.pos.set(anchor.x, door.y * k, anchor.z - 0.28); ch.yaw = 0; if (u >= 1) { this.step = 11; this.ft = 0; ship.ropeT = 0; ship.doorT = 0; } }
    if (this.step === 11) { ch.pos.copy(door); ch.root.visible = ship.door > 0.3; const k = Math.max(0, this.ft - 1.4); ship.g.position.y += k * k * 1.2 * dt * 8; ship.g.position.x += k * k * 3 * dt * 6; ship.g.rotation.z = damp(ship.g.rotation.z, -0.18, 1, dt);
      if (this.ft > 5 && !this.done) { this.done = true; S.phase = 'won'; ui.clearAction(); const sec = Math.round((performance.now() - S.t0) / 1000); ui.end('MISSION <span>COMPLETE</span>', `Asset recovered. Time ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}.`); } }
  }
  camera(cam, rdt) {
    const portrait = innerHeight > innerWidth, b = this.boss;
    if (this.state === 'run') _a.set(5, 1.5, Z0 + 1); else if (this.state === 'skid') _a.set(b.x - 3, 2.5, Z0 + 1); else _a.set(G.player.ch.pos.x * 0.6 + (b.x - 4) * 0.4, 2.5, Z0 - 0.5);
    this.focus.lerp(_a, 1 - Math.exp(-1.6 * rdt));
    this.dist = damp(this.dist || 44, this.state === 'final' ? 30 : portrait ? 62 : 44, 1.2, rdt);
    _b.set(portrait ? -0.85 : -0.62, 0.52, -0.62).normalize(); cam.position.copy(this.focus).addScaledVector(_b, this.dist); cam.lookAt(this.focus);
    return this.focus;
  }
}
