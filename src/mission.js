// Compound script: room-by-room assault, the objective room, and the ambush at extraction.
import * as THREE from 'three';
import { G, S, rand, clamp, damp, MODE } from './g.js';
import { ROOMS, buildRoom, disposeRoom, openDoor } from './compound.js';
import { Enemy } from './enemy.js';
import { Dropship, APC } from './vehicles.js';
import { makeRing } from './fx.js';
import { audio } from './audio.js';
import { ui } from './ui.js';
import { setEntry } from './entry.js';
import { vibrate } from './combat.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const M = (c, r = 0.7, m = 0.1, e, ei = 2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: ei } : {}) });
const bx = (parent, mat, sx, sy, sz, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };

export function setFreeWalk(on) { G.freeWalk = on; if (on && G.player.slot) { G.player.leaveSlot(); G.player.ch.setPath([]); G.player.marker.visible = false; } }

export function spawnRoomEnemies(i) {
  const r = ROOMS[i]; G.enemies = [];
  const mk = (ex, ez, role) => { const pos = new THREE.Vector3(ex, 0, ez), e = new Enemy(pos, pos.clone(), 0, role); e.room = i; e.x0 = r.x0; e.x1 = r.x1; G.enemies.push(e); };
  for (const [ex, ez] of r.posts) mk(ex, ez, 'guard'); for (const [ex, ez] of r.fodder || []) mk(ex, ez, 'fodder'); // fodder: reckless, always on the move, goes down easily
  S.roomLive = r.posts.length > 0; G.alert = false; G.intel = { pos: new THREE.Vector3(r.x0 - 2, 0, 0), t: -99, known: false }; G.director.tokens.clear();
}

export function makeCase() {
  const g = new THREE.Group(); bx(g, M(0xd9641a, 0.5, 0.3), 0.46, 0.3, 0.18); bx(g, M(0x1c1e22, 0.6, 0.4), 0.48, 0.04, 0.2, 0, 0.1, 0); bx(g, M(0x1c1e22), 0.16, 0.05, 0.04, 0, 0.19, 0); bx(g, M(0x111, 0.4, 0, 0x35d6ff, 3), 0.06, 0.04, 0.19, 0.14, 0, 0); return g;
}

// ---------- quadruped drone ("K-9") ----------
export class Dog {
  constructor(x, z) {
    const g = this.g = new THREE.Group(); G.scene.add(g); this.pos = g.position; g.position.set(x, 0, z); this.phase = 0; this.yaw = 0; this.speed = 0; this.legs = [];
    const dark = M(0x23262b, 0.5, 0.5), plate = M(0x4a4f57, 0.5, 0.5), eye = M(0x200000, 0.4, 0, 0xff2010, 4);
    this.body = new THREE.Group(); this.body.position.y = 0.72; g.add(this.body);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.75, 4, 10), plate); b.rotation.x = Math.PI / 2; b.castShadow = true; this.body.add(b);
    bx(this.body, dark, 0.34, 0.1, 0.9, 0, 0.2, 0); bx(this.body, dark, 0.26, 0.22, 0.34, 0, 0.12, 0.66); bx(this.body, eye, 0.2, 0.05, 0.03, 0, 0.14, 0.84); bx(this.body, dark, 0.03, 0.4, 0.03, 0.08, 0.42, -0.4);
    this.mouth = new THREE.Object3D(); this.mouth.position.set(0, 0.0, 0.9); this.body.add(this.mouth);
    for (const [lx, lz] of [[0.2, 0.42], [-0.2, 0.42], [0.2, -0.42], [-0.2, -0.42]]) {
      const hip = new THREE.Object3D(); hip.position.set(lx, -0.1, lz); this.body.add(hip); bx(hip, dark, 0.09, 0.36, 0.11, 0, -0.18, 0);
      const knee = new THREE.Object3D(); knee.position.y = -0.36; hip.add(knee); bx(knee, plate, 0.07, 0.34, 0.08, 0, -0.17, 0); bx(knee, dark, 0.1, 0.06, 0.12, 0, -0.33, 0.02);
      this.legs.push({ hip, knee, front: lz > 0 });
    }
  }
  // run toward a point; returns true on arrival
  runTo(tx, tz, speed, dt) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.5) { this.speed = 0; return true; }
    this.speed = speed; this.pos.x += dx / d * speed * dt; this.pos.z += dz / d * speed * dt; this.yaw = Math.atan2(dx, dz); return false;
  }
  update(dt) {
    this.g.rotation.y = this.yaw; this.phase += this.speed * dt * 1.6; const run = clamp(this.speed / 6, 0, 1);
    this.body.position.y = 0.72 + Math.abs(Math.sin(this.phase)) * 0.1 * run; this.body.rotation.x = Math.sin(this.phase * 2) * 0.1 * run;
    for (const l of this.legs) { const p = this.phase + (l.front ? 0 : Math.PI * 0.8); l.hip.rotation.x = Math.sin(p) * 0.9 * run + (l.front ? -0.2 : 0.25); l.knee.rotation.x = (l.front ? 0.5 : -0.6) + Math.max(0, Math.cos(p)) * 0.9 * run * (l.front ? 1 : -1); }
    if (this.speed > 3 && Math.random() < 0.4) G.fx.dust(this.pos, 1, 0.2, 1.5, 0.6, 0.56, 0.25, 0.6);
  }
  dispose() { G.scene.remove(this.g); }
}

// ---------- objective room ----------
function setupObjective() {
  const st = M(0x3a3f46, 0.6, 0.3);
  const ped = bx(G.scene, st, 0.7, 0.8, 0.7, 40.6, 0.4, -8.6); const lamp = bx(G.scene, M(0x111, 0.5, 0, 0xffb040, 3), 0.5, 0.03, 0.5, 40.6, 0.815, -8.6);
  const cs = makeCase(); cs.position.set(40.6, 0.98, -8.6); cs.rotation.y = 0.5; G.scene.add(cs); S.caseMesh = cs;
  const board = bx(G.scene, M(0xd8d4c6, 0.9), 2.2, 1.2, 0.06, 34, 1.6, 10.42); S.objMeshes = []; for (let i = 0; i < 7; i++) S.objMeshes.push(bx(G.scene, M([0xc9a227, 0xb8322a, 0x3a8fd9, 0xe8e4dc][i % 4], 0.9), 0.3, 0.36, 0.02, 33.2 + (i % 4) * 0.5, 1.4 + ((i / 4) | 0) * 0.45, 10.37));
  const scr = bx(G.scene, M(0x05080a, 0.3, 0.2, 0x35d6ff, 2.5), 0.7, 0.42, 0.04, 38.8, 1.25, 7.15); bx(G.scene, st, 0.8, 0.06, 0.3, 38.8, 0.86, 7.0);
  S.objMeshes.push(ped, lamp, board, scr);
  const mk = (id, x, z, label, text) => { const ring = makeRing(0xffc040, 1.5); ring.position.set(x, 0.05, z); G.scene.add(ring); return { id, x, z, label, text, ring, done: false }; };
  S.obj = [
    mk('clue1', 34, 9.0, 'Read the manifest board', 'Manifest: one crate re-routed to the motor pool. Tonight.'),
    mk('clue2', 36.6, -4.4, 'Search the desk', 'Memo: “K-9 unit on standby for the transfer. Do not approach.”'),
    mk('data', 38.8, 5.4, 'Download the terminal', 'Access codes pulled. The case is unlocked.'),
    mk('asset', 39.5, -8.3, 'Take the asset', 'Asset secured. Get out through the garage.'),
  ];
  S.dl = 0;
}
function objectiveText() { const o = S.obj, n = o.filter((x) => x.id.startsWith('clue') && x.done).length; return `Clues ${n}/2 · Data ${o[2].done ? 'pulled' : 'pending'} · Asset ${o[3].done ? 'secured' : 'in the corner'}`; }
function updateObjective(dt) {
  const P = G.player, p = P.ch.pos, moving = P.ch.path.length > 0; let near = null;
  let nd = 1.5; for (const o of S.obj) { o.ring.visible = !o.done; o.ring.rotation.y += dt; const d = Math.hypot(o.x - p.x, o.z - p.z); if (!o.done && d < nd) { nd = d; near = o; } }
  if (near && !moving && S.dl <= 0) {
    if (S.objAction !== near.id) {
      S.objAction = near.id;
      ui.setAction(near.label, () => {
        S.objAction = null;
        if (near.id === 'asset' && !S.obj[2].done) { ui.toast('Case is locked — pull the access codes from the terminal first', 3); return; }
        if (near.id === 'data') { S.dl = 3; S.dlObj = near; audio.click(); return; }
        completeObj(near);
      });
    }
  } else if (S.objAction) { S.objAction = null; ui.clearAction(); }
  if (S.dl > 0) {
    if (moving || Math.hypot(S.dlObj.x - p.x, S.dlObj.z - p.z) > 1.8) { S.dl = 0; ui.toast('Download interrupted', 1.5); }
    else { S.dl -= dt; ui.toast(`Downloading… ${Math.round((1 - S.dl / 3) * 100)}%`, 0.3); if (S.dl <= 0) completeObj(S.dlObj); }
  }
}
function completeObj(o) {
  o.done = true; audio.kill(); ui.toast(o.text, 4); ui.objective(objectiveText());
  if (o.id === 'asset') {
    const P = G.player; G.scene.remove(S.caseMesh); P.ch.parts.torso.mesh.add(S.caseMesh); S.caseMesh.position.set(0, 0.02, -0.3); S.caseMesh.rotation.set(0, 0, Math.PI / 2); S.hasAsset = true;
    for (const x of S.obj) { x.ring.visible = false; G.scene.remove(x.ring); } S.obj = null; S.nextT = 1.6; audio.alarm();
  }
}

// restart point after a death: rebuild just the room you fell in
export function startAtRoom(n) {
  const P = G.player, r = ROOMS[n], prev = ROOMS[n - 1]; S.phase = 'rooms'; S.room = n; S.t0 = S.t0 || performance.now();
  buildRoom(n); P.control = true; P.ch.root.visible = true; P.ch.pos.set(r.x0 - 1.5, 0, (prev.door[0] + prev.door[1]) / 2); P.ch.yaw = Math.PI / 2;
  if (n === 2) { setupObjective(); setFreeWalk(true); ui.objective(objectiveText()); }
  else { spawnRoomEnemies(n); ui.objective(n === 3 ? 'Fight through the garage' : 'Clear the storage hall'); }
  if (n === 3) { G.alert = true; G.intel.known = true; G.intel.pos.copy(P.ch.pos); G.intel.t = G.time; S.objMeshes = []; S.caseMesh = makeCase(); P.ch.parts.torso.mesh.add(S.caseMesh); S.caseMesh.position.set(0, 0.02, -0.3); S.caseMesh.rotation.set(0, 0, Math.PI / 2); S.hasAsset = true; }
  ui.banner(ROOMS[n].name.toUpperCase(), 'Back at the door', 2.4);
}

function advance() {
  const r = S.room, P = G.player;
  if (MODE === 'room' && r === 1) { S.phase = 'won'; ui.combatHud(false); const sec = Math.round((performance.now() - S.t0) / 1000); ui.end('COMPOUND <span>CLEAR</span>', `Both rooms taken in ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}. Go again for a different fight.`); return; }
  if (r < 3) S.checkpoint = 'room' + (r + 1);
  if (r === 0) { buildRoom(1); spawnRoomEnemies(1); S.room = 1; setEntry(G.doors[0], 1); S.entryObjective = 'Clear the storage hall'; ui.objective('Breach the storage hall'); ui.banner('BAY CLEAR', 'Stack up on the next door', 3); }
  else if (r === 1) { disposeRoom(0); buildRoom(2); G.enemies = []; S.roomLive = false; openDoor(1); S.room = 2; setupObjective(); setFreeWalk(true); ui.objective(objectiveText()); ui.banner('HALL CLEAR', 'Records office ahead · free walk enabled · find the asset', 4); ui.hint('Free walk: tap the ground to move<br>Stand on a marker and use the button<br>Asset is in the far corner'); }
  else if (r === 2) { disposeRoom(1); buildRoom(3); spawnRoomEnemies(3); G.alert = true; G.intel.known = true; G.intel.pos.copy(P.ch.pos); G.intel.t = G.time; setEntry(G.doors[2], 3); S.entryObjective = 'Fight through the garage'; S.room = 3; for (const m of S.objMeshes) G.scene.remove(m); ui.objective('Breach the garage'); ui.banner('ALARM TRIPPED', 'They know you are coming · stack up and breach the garage', 3.5); ui.hint('Double-tap nearby cover to move<br>Hold to fire · touch just past a hostile'); }
  else if (r === 3) {
    openDoor(3); S.room = 4; G.enemies = []; setFreeWalk(true); ui.objective('Reach the extraction point');
    ui.banner('GARAGE CLEAR', 'Extraction is out the back', 3);
    S.exitRing = makeRing(0x35d6ff, 3); S.exitRing.position.set(67.5, 0.05, 0); G.scene.add(S.exitRing);
    const t = S.truck = new APC(0, 0); G.world.removeRigidBody(t.rb); t.state = 'parked'; t.g.rotation.y = Math.PI; t.g.position.set(72.5, 0, -6.6); t.ramp.rotation.z = -1.32;
  }
}

export function updateMission(dt) {
  const P = G.player; if (P.dead) return;
  if (S.phase === 'rooms') {
    if (S.nextT > 0) { S.nextT -= dt; if (S.nextT <= 0) advance(); return; }
    if (S.room === 2 && S.obj) updateObjective(dt);
    else if (S.room !== 2 && S.room < 4 && S.roomLive && G.enemies.length && G.enemies.every((e) => e.dead)) { S.roomLive = false; S.nextT = 2.2; }
    if (S.room === 4) { S.exitRing.rotation.y += dt; if (P.ch.pos.x > 65.5) startAmbush(); }
    if (P.inCover && G.freeWalk) G.freeWalk = false;
  } else if (S.phase === 'ambush') updateAmbush(dt);
}

// ---------- extraction ambush: the K-9 takes the asset, the truck runs, the dropship comes for you ----------
function startAmbush() {
  const P = G.player; S.phase = 'ambush'; S.cs = 0; S.ct = 0; P.control = false; P.ch.setPath([]); G.freeWalk = false; ui.clearAction(); G.scene.remove(S.exitRing);
  S.dog = new Dog(P.ch.pos.x + 7, 9.5); ui.banner('CONTACT', 'Something fast, from the right', 2); audio.alarm(); ui.objective('—');
}
function updateAmbush(dt) {
  const P = G.player, ch = P.ch, dog = S.dog, tr = S.truck; S.ct += dt;
  if (dog) dog.update(dt);
  if (S.cs === 0) { // charge
    ch.aimAt = null; ch.faceDir = _a.set(dog.pos.x - ch.pos.x, 0, dog.pos.z - ch.pos.z);
    if (dog.runTo(ch.pos.x, ch.pos.z + 0.6, 13, dt) || Math.hypot(dog.pos.x - ch.pos.x, dog.pos.z - ch.pos.z) < 1.1) {
      S.cs = 1; S.ct = 0; ch.hit(_a.set(0, 0, -1), 2.2); ch.crouch = true; G.fx.dust(ch.pos, 12, 0.5, 3, 1.4, 0.58, 0.4); G.fx.shake(0.6); audio.thud(1.5); audio.hurt(); vibrate(80); G.hitstop(0.12, 0.08);
      ch.parts.torso.mesh.remove(S.caseMesh); dog.mouth.add(S.caseMesh); S.caseMesh.position.set(0, 0, 0.1); S.caseMesh.rotation.set(0, Math.PI / 2, 0); S.hasAsset = false;
      ui.banner('ASSET TAKEN', 'The K-9 has the case', 2.6);
    }
  } else if (S.cs === 1) { // dog runs for the truck
    if (dog.runTo(tr.g.position.x - 4.6, tr.g.position.z, 12, dt)) { S.cs = 2; S.ct = 0; dog.dispose(); S.dog = null; audio.clunk(); }
  } else if (S.cs === 2) { // truck leaves
    tr.ramp.rotation.z = damp(tr.ramp.rotation.z, 0, 6, dt); ch.crouch = S.ct < 0.6;
    if (S.ct > 0.5) { S.tv = Math.min(26, (S.tv || 0) + dt * 11); tr.g.position.x += S.tv * dt; for (const w of tr.wheels) w.rotation.z -= S.tv * dt / 0.62; audio.loop('engine', 0.5);
      if (Math.random() < 0.6) { const sh = rand(0.45, 0.58); G.fx.smoke.spawn(tr.g.position.x - 3, 0.3, tr.g.position.z + rand(-1.2, 1.2), -rand(1, 3), rand(0.3, 1), rand(-0.6, 0.6), rand(0.7, 1.4), 0.5, rand(1.2, 2.2), sh, sh * 0.95, sh * 0.85, 0.22, -0.1, 1.5); } }
    if (S.ct > 3.4) {
      S.cs = 3; S.ct = 0; G.scene.remove(tr.g); audio.loop('engine', 0); ui.banner('DROPSHIP INBOUND', 'Kestrel is coming around to pick you up', 3); ui.objective('Board the dropship');
      G.ship = new Dropship(true, new THREE.Vector3(ch.pos.x, 9.6, ch.pos.z - 2.18), new THREE.Vector3(ch.pos.x - 66, 30, ch.pos.z - 16));
    }
  } else if (S.cs === 3) { // pick-up
    const ship = G.ship;
    if (ship.state === 'hover') { ship.doorT = 1; ship.ropeT = 1; if (ship.rope > 0.98 && !S.boardAsk) { S.boardAsk = true; ui.setAction('Board the dropship', () => { S.cs = 4; S.ct = 0; ch.pose = 'rope'; audio.click(); }); } }
  } else if (S.cs === 4) { // up the rope
    const ship = G.ship; ship.anchor(1, _a); ship.doorPoint(_b); const u = clamp(S.ct / 2.2, 0, 1), k = u * u * (3 - 2 * u);
    ch.pos.set(_a.x, _b.y * k, _a.z + 0.28); ch.yaw = Math.PI;
    if (u >= 1 && !S.fading) { S.fading = true; ui.fade(() => G.startChase()); }
  }
}
