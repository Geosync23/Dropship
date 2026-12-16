import * as THREE from 'three';
import { G, S, GROUP, groups, clamp, damp, ARENA, MODE, PIX } from './g.js';
import { TILT } from './lab5/ptex.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { initPhysics, createWorld, raycast, losClear, MASK_ALL } from './physics.js';
import { Nav } from './nav.js';
import { FX } from './fx.js';
import { audio } from './audio.js';
import { Chunks, Props } from './cover.js';
import { buildStatic, buildRoom, updateDoors, updateWallCuts } from './compound.js';
import { Player } from './player.js';
import { Director } from './enemy.js';
import { Dropship } from './vehicles.js';
import { explode, updateGrenades, vibrate } from './combat.js';
import { spawnRoomEnemies, updateMission, setFreeWalk, startAtRoom } from './mission.js';
import { Chase } from './chase.js';
import { ui } from './ui.js';
import { updateEntry, resetEntry, setEntry, entryTap } from './entry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { finishPass } from './lab2/post.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let tilt = null;
let renderer, camera, last = 0, running = false, composer, renderPass, aoPass, fin, envMap;
// contact shadows are the expensive part of the look: on by default with a mouse, off on touch devices (add ?hq or ?lq to force)
const HQ = location.search.includes('hq') || (!location.search.includes('lq') && !matchMedia('(pointer: coarse)').matches);
const focus = new THREE.Vector3(-22, 3, 0), camDir = new THREE.Vector3(-0.28, 0.95, 1).normalize();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

function newGame(quick, startAt) {
  for (const k of Object.keys(G)) if (k !== 'world' && k !== 'camera') delete G[k];
  const scene = G.scene = new THREE.Scene(); G.camera = camera; G.time = 0;
  scene.environment = envMap; scene.environmentIntensity = 0.3; renderPass.scene = scene; if (aoPass) aoPass.scene = scene;
  G.covers = []; G.slots = []; G.enemies = []; G.ragdolls = []; G.grenades = []; G.nadeMode = false; G.alert = false; G.freeWalk = false; G.ui = ui;
  createWorld(); G.nav = new Nav(ARENA.minX, ARENA.maxX, ARENA.minZ, ARENA.maxZ, 0.5);
  G.fx = new FX(scene); G.chunks = new Chunks(scene); G.props = new Props(scene);
  buildStatic(scene);
  G.explode = explode;
  G.hitstop = (dur, scale = 0.05) => { S.stopT = dur; S.stopScale = scale; };
  G.onCoverDead = (cv) => { if (G.player.slot && G.player.slot.cover === cv) ui.toast('Cover destroyed — double-tap nearby cover'); for (const s of cv.slots) s.dead = true; G.slots = G.slots.filter((s) => !s.dead); const f = cv.fp; G.nav.block(f.minX - 0.3, f.maxX + 0.3, f.minZ - 0.3, f.maxZ + 0.3, -1); audio.crumble(1); };
  G.onEnemyDead = (e, head) => {
    G.hitstop(0.05, 0.06); vibrate(25); G.fx.shake(0.18);
    const left = G.enemies.filter((x) => !x.dead);
    if (!left.length) { S.slowT = 1.1; S.slowScale = 0.28; }
    else if (Math.random() < 0.5) ui.callout(left[(Math.random() * left.length) | 0].ch, head ? 'SNIPER!' : 'MAN DOWN!');
  };
  G.onPlayerDead = () => { S.endT = 2.2; S.slowT = 1.5; S.slowScale = 0.3; ui.clearAction(); };
  G.startChase = startChase;
  G.director = new Director(); G.player = new Player(); G.player.ch.root.visible = false; resetEntry();
  Object.assign(S, { phase: 'intro', step: 0, t: 0, endT: -1, quick, stopT: 0, slowT: 0, room: 0, roomLive: false, nextT: 0, obj: null, objAction: null, hasAsset: false, cs: 0, ct: 0, tv: 0, boardAsk: false, fading: false, dog: null, truck: null, dist: 0, camRot: 0, camRotCur: 0 });
  if (!startAt) S.t0 = performance.now();
  ui.combatHud(false); ui.clearAction(); $('end').style.display = 'none';
  window.__G = G; window.__S = S; window.__dbg = { coverUnder, pixelHit, startChase, aimAt, solveAim, renderer, composer, raycast, losClear, stalemate };
  if (MODE === 'room') { // one bay, one trooper, already inside and behind the first cover
    buildRoom(0); spawnRoomEnemies(0); const P = G.player; S.phase = 'rooms'; S.room = 0; S.checkpoint = 'solo'; S.t0 = performance.now(); P.control = true; P.ch.root.visible = true;
    P.ch.pos.set(-17, 0, 1.5); P.ch.yaw = Math.PI / 2; setEntry(G.doorW, 0); S.entryObjective = 'Clear the bay';
    ui.combatHud(true); ui.objective('Breach Bay 4'); focus.copy(P.ch.pos); ui.banner('BAY 4', 'Stack up on the door and plan the breach', 3.5); return; }
  if (startAt === 'chase') { startChase(); return; }
  if (startAt && startAt.startsWith('room')) { startAtRoom(+startAt.slice(4)); ui.combatHud(true); focus.copy(G.player.ch.pos); return; }
  buildRoom(0); spawnRoomEnemies(0); setEntry(G.doorW, 0); S.entryObjective = 'Clear the loading bay';
  G.ship = new Dropship(quick);
  ui.objective('Insertion');
  if (!quick) ui.banner('SECTOR 9', 'Kessler freight compound · 17:42', 3.5);
  focus.set(-28, 6, 0);
  window.__G = G; window.__S = S; window.__dbg = { coverUnder, pixelHit, startChase, aimAt, solveAim, renderer, composer, raycast, losClear, stalemate };
}

function startChase() {
  if (G.ship && !G.ship.gone) G.ship.dispose();
  S.phase = 'chase'; S.checkpoint = 'chase'; G.enemies = []; G.freeWalk = false; S.camRot = 0;
  G.chase = new Chase(); focus.copy(G.chase.focus);
  window.__G = G; window.__S = S;
}

// ---------- intro: ship arrives, doors, ropes, fast-rope ----------
function introAction(label, fn) { if (S.quick) fn(); else ui.setAction(label, fn); }
function updateIntro(dt) {
  const ship = G.ship, P = G.player, ch = P.ch; S.t += dt;
  if (S.step === 0 && ship.prog > 0.5) { S.step = 1; introAction('Open bay doors', () => { ship.doorT = 1; audio.clunk(); S.step = 2; }); }
  if (S.step === 2 && ship.state === 'hover' && ship.door > 0.85) { S.step = 3; introAction('Deploy ropes', () => { ship.ropeT = 1; audio.clunk(); S.step = 4; }); }
  if (S.step === 4 && ship.rope > 0.98) { S.step = 5; introAction('Descend', () => { S.step = 6; S.t = 0; ch.pose = 'rope'; audio.click(); }); }
  if (S.step < 6) { ship.doorPoint(ch.pos); ch.yaw = 0; ch.root.visible = ship.door > 0.3; ch.vel.set(0, 0, 0); }
  if (S.step === 6) {
    ship.anchor(1, _a); const u = clamp(S.t / 0.35, 0, 1), d = clamp((S.t - 0.35) / 1.75, 0, 1);
    ship.doorPoint(_b);
    ch.pos.x = _b.x + (_a.x - _b.x) * u; ch.pos.z = _b.z + (_a.z + 0.28 - _b.z) * u; ch.yaw = Math.PI * u;
    ch.pos.y = Math.max(0, _b.y * (1 - d * d * (3 - 2 * d)));
    if (d >= 1) {
      S.step = 7; ch.pos.y = 0; ch.pose = 'normal'; P.control = true; ch.crouchT = 0.8; ship.leave();
      G.fx.dust(ch.pos, 14, 0.5, 3.5, 1.6, 0.58, 0.4); audio.thud(1.4); G.fx.shake(0.3); vibrate(30);
      S.phase = 'rooms'; ui.combatHud(true); ui.objective('Breach the loading bay'); ui.banner('BOOTS DOWN', 'Hostiles inside · stack up on the door', 3.5);
    }
  }
}

// ---------- camera ----------
function updateCamera(rdt) {
  if (S.phase === 'chase' || (S.phase === 'won' && G.chase)) { const f = G.chase.camera(camera, rdt); focus.copy(f); }
  else {
    const portrait = innerHeight > innerWidth, aspect = innerWidth / innerHeight;
    S.camRotCur = damp(S.camRotCur, S.camRot, 6, rdt);
    const base = portrait ? Math.atan2(-1, 0.4) : Math.atan2(-0.28, 1), az = base + S.camRotCur, h = portrait ? 1.08 : 1.04;
    camDir.set(Math.sin(az) * h, portrait ? 1.08 : 0.95, Math.cos(az) * h).normalize();
    let dist = portrait ? 46 : clamp(30 * 1.9 / aspect, 30, 46);
    const P = G.player, ship = G.ship;
    if (S.phase === 'intro') { _b.set(clamp(ship.g.position.x, -44, -20) + 2, ship.g.position.y * 0.5, ship.g.position.z * 0.6); dist *= 1.12; }
    else if (S.phase === 'ambush' && S.cs >= 3 && ship && !ship.gone) { _b.set(P.ch.pos.x, Math.max(1, ship.g.position.y * 0.45), P.ch.pos.z); dist *= 1.1; }
    else if (S.phase === 'ambush' && S.cs === 2 && S.truck) { _b.copy(P.ch.pos).lerp(S.truck.g.position, 0.35); _b.y = 0.8; }
    else {
      _b.copy(P.dead ? P.ch.parts.torso.mesh.position : P.ch.pos); _b.y = 0.8;
      const live = G.enemies.filter((e) => !e.dead && e.state !== 'wait' && !e.hidden);
      if (live.length && !P.dead) { _c.set(0, 0, 0); for (const e of live) _c.add(e.ch.pos); _c.multiplyScalar(1 / live.length); _c.y = 0.8; _b.lerp(_c, 0.4); }
      const sep = live.length && !P.dead ? Math.hypot(_c.x - P.ch.pos.x, _c.z - P.ch.pos.z) : 10;
      dist *= clamp(0.62 + sep * 0.024, 0.7, 1.05);
      if (S.focusOverride) { _b.lerp(S.focusOverride, 0.7); dist *= 1.05; } // planning a breach: look at the door and the room beyond it
    }
    S.dist = damp(S.dist || dist, dist, 2, rdt); dist = S.dist;
    focus.lerp(_b, 1 - Math.exp(-2.6 * rdt));
    camera.position.copy(focus).addScaledVector(camDir, dist); camera.lookAt(focus);
    updateWallCuts(camDir, G.player.ch.pos);
  }
  // sun and its shadow frustum travel with the view
  const sun = G.sun; sun.target.position.set(Math.round(focus.x), 0, Math.round(focus.z)); sun.position.set(sun.target.position.x - 30, 26, sun.target.position.z + 14); sun.target.updateMatrixWorld(); // low, raking light
  const tr = G.fx.trauma * G.fx.trauma, t = performance.now() * 0.001;
  camera.position.x += Math.sin(t * 71) * tr * 0.55; camera.position.y += Math.sin(t * 83 + 1) * tr * 0.55; camera.rotation.z += Math.sin(t * 67 + 2) * tr * 0.02;
}

// ---------- input ----------
const pointers = new Map(), rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), o2 = {};
const PICK = groups(0xffff, GROUP.WORLD | GROUP.CHUNK);
function groundPoint(out) { const r = rc.ray; if (r.direction.y > -0.01) return null; const t = -r.origin.y / r.direction.y; return out.copy(r.origin).addScaledVector(r.direction, t); }
function setRay(x, y) { ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); rc.setFromCamera(ndc, camera); }
// fire control: no lock-on. The aim is the exact 3D point under the finger: the first thing the pixel's ray touches
// (a body, a crate, a wall, the floor), and rounds go precisely there.
const notMe = (col) => { const i = G.colliderInfo.get(col.handle); return !(i && i.type === 'char' && (i.ch === G.player.ch || i.ch.dead)); };
function pixelHit(x, y) { setRay(x, y); return raycast(rc.ray.origin, rc.ray.direction, 400, MASK_ALL, notMe); }
// Elevation is automatic. You choose the bearing and how far out (where you touch); the rifle pitches itself onto whatever part of
// a hostile on that line is actually exposed. Re-solved every frame while you hold, so when someone pops up over low cover the
// muzzle rises onto them instead of pouring rounds into the cover in front.
const _o = new THREE.Vector3(), _t = new THREE.Vector3(), _lo = new THREE.Vector3();
const clearTo = (o, p) => losClear(o, p) && losClear(o, _lo.set(p.x, p.y - 0.11, p.z)); // must clear the cover's lip, not graze it
function solveAim(raw, hitCh, out, exact, hitCover) {
  const P = G.player; out.copy(raw); if (P.gunner) return out;
  const ox = P.ch.pos.x, oz = P.ch.pos.z, dx = raw.x - ox, dz = raw.z - oz, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len; _o.set(ox, P.inCover ? P.peekH : 1.55, oz);
  let ch = hitCh && !hitCh.dead ? hitCh : null, bt = 1e9, onLine = false;
  if (!ch) for (const e of G.enemies) { // first hostile on the bearing, from the trooper out to a couple of metres past the touch
    if (e.dead || !e.ch.root.visible) continue; const ex = e.ch.pos.x - ox, ez = e.ch.pos.z - oz, t = ex * ux + ez * uz; if (t < 1.6 || t > len + 2.2) continue;
    if (Math.abs(ex * uz - ez * ux) < 0.36 && t < bt) { bt = t; ch = e.ch; onLine = true; } }
  // You touched a piece of cover a hostile is fighting from (its top or face, which from this camera rarely lines up with the man
  // behind it): he is the target the moment he shows himself.
  if (!ch && hitCover) { let bd = 2.2; for (const e of G.enemies) { if (e.dead || !e.ch.root.visible) continue; const d = Math.hypot(e.ch.pos.x - raw.x, e.ch.pos.z - raw.z); if (d < bd && (e.slot?.cover === hitCover || d < 1.2)) { bd = d; ch = e.ch; } } }
  if (!ch) return out;
  if (exact && clearTo(_o, raw)) return out; // you touched a part of them he can already hit: leave it exactly there
  const t = (ch.pos.x - ox) * ux + (ch.pos.z - oz) * uz, k = onLine ? 0.55 : 0, cx = (ox + ux * t) * k + ch.pos.x * (1 - k), cz = (oz + uz * t) * k + ch.pos.z * (1 - k), top = ch.head(_b).y + 0.05, mid = ch.chest(_c).y;
  // try from where he is, then from every other firing position this cover gives him (stretched over the top, swung out at an edge)
  for (const [x, h, z] of P.origins()) { _o.set(x, h, z);
    for (const y of [mid, mid + 0.18, top - 0.14, top - 0.04, mid - 0.25, 0.45]) { if (y > top || y < 0.2) continue; _t.set(cx, y, cz); if (clearTo(_o, _t)) return out.copy(_t); }
    _t.set(ch.pos.x, top - 0.1, ch.pos.z); if (losClear(_o, _t)) return out.copy(_t); } // only the top of the head is showing: take it
  return out; // nothing of them is exposed: rounds go where you touched
}
function aimAt(x, y, retarget) {
  const P = G.player, hit = pixelHit(x, y); if (!hit) return;
  const raw = hit.point.clone(); if (raw.y < 0.05) raw.y = 0.05;
  if (Math.hypot(raw.x - P.ch.pos.x, raw.z - P.ch.pos.z) < 1.6) return;
  let hitCh = hit.info.type === 'char' ? hit.info.ch : null; const exact = !!hitCh, hitCover = hit.info.type === 'chunk' ? hit.info.chunk.cover : null; P.aimFinger = raw;
  if (!hitCh && !P.gunner) { let bd = 30; for (const e of G.enemies) { if (e.dead || !e.ch.root.visible) continue; for (const q of [e.ch.head(_a), e.ch.chest(_b)]) { ui.project(q, o2); const d = Math.hypot(o2.x - x, o2.y - y); if (d < bd) { bd = d; hitCh = e.ch; } } } } // finger on his silhouette counts as him
  // the reminder is shown at most twice per session
  if (!P.gunner && ((S.tipPast || 0) === 0 || (S.tipPast === 1 && performance.now() - S.tipT > 50000))) { S.tipPast = (S.tipPast || 0) + 1; S.tipT = performance.now(); ui.toast('TIP · Touch just PAST a hostile. The line of fire runs from your trooper through your finger, so your thumb stays clear and the shot still lands', 6); }
  const until = G.time + 0.5; P.orderFire({ alive: () => P.fireHeld || G.time < until, aimPoint: (out) => solveAim(raw, hitCh, out, exact, hitCover) }, true, retarget);
}
function coverUnder(x, y) {
  setRay(x, y); const hit = raycast(rc.ray.origin, rc.ray.direction, 200, PICK);
  if (hit && hit.info.type === 'chunk') { const cv = hit.info.chunk.cover; if (cv && !cv.dead && !cv.wall && cv.slots.length) return { cover: cv, point: hit.point }; }
  if (hit && hit.info.type === 'chunk' && hit.info.chunk.cover && hit.info.chunk.cover.wall) { // a wall: use the spot beside its doorway, preferring your side
    const P = G.player.ch.pos; let best = null, bd = 4;
    for (const s of G.slots) { if (!s.cover.jamb || s.dead || s.cover.wallRef !== hit.info.chunk.cover || (s.occupant && s.occupant !== G.player)) continue; const wx = (s.cover.fp.minX + s.cover.fp.maxX) / 2, d = Math.hypot(s.pos.x - hit.point.x, s.pos.z - hit.point.z) + ((s.pos.x - wx) * (P.x - wx) > 0 ? 0 : 1.5); if (d < bd) { bd = d; best = s; } }
    if (best) return { cover: best.cover, point: best.pos.clone() };
  }
  const gp = groundPoint(_d); if (!gp) return null;
  for (const s of G.slots) if (!s.dead && s.cover.chunks.length && Math.hypot(s.pos.x - gp.x, s.pos.z - gp.z) < 0.8) return { cover: s.cover, point: gp.clone() };
  return null;
}
function walkTo(x, y) {
  setRay(x, y); const gp = groundPoint(_d); if (!gp) return;
  gp.x = clamp(gp.x, ARENA.minX + 0.4, ARENA.maxX - 0.4); gp.z = clamp(gp.z, ARENA.minZ + 0.4, ARENA.maxZ - 0.4); G.player.orderMove(gp);
}
let lastTap = { cover: null, t: 0 }, farTap = { cover: null, t: 0 };
const BOUND = 10; // metres: one move is one bound to nearby cover, never a run across the room
// Is this cover somewhere the trooper would sensibly move to right now? Near enough, and not somewhere hostiles are.
function canBound(cu) {
  const P = G.player, p = P.ch.pos; let d = 1e9; for (const s of cu.cover.slots) if (!s.dead) d = Math.min(d, Math.hypot(s.pos.x - p.x, s.pos.z - p.z));
  const f = cu.cover.fp, cx = (f.minX + f.maxX) / 2, cz = (f.minZ + f.maxZ) / 2, half = Math.hypot(f.maxX - f.minX, f.maxZ - f.minZ) / 2;
  for (const e of G.enemies) if (!e.dead && e.ch.root.visible && (e.slot?.cover === cu.cover || Math.hypot(e.ch.pos.x - cx, e.ch.pos.z - cz) < half + 2.2)) return { ok: false, why: 'hostile' };
  return d <= BOUND ? { ok: true } : { ok: false, why: 'far' };
}
function down(e) {
  const P = G.player; if (!P || !P.control || P.dead) return null;
  const x = e.clientX, y = e.clientY, now = performance.now();
  if (S.entry && S.entry.stage === 'plan') { entryTap(x, y); return null; }
  const running = P.onRun();
  if (G.nadeMode) { G.nadeMode = false; setRay(x, y); const gp = groundPoint(_d); if (gp) P.grenade(gp); return null; }
  if (P.gunner) { aimAt(x, y, false); return { mode: 'fire', t: 0 }; }
  // Moving is a double-tap on nearby cover, and it happens at once. Cover that is far away, or that hostiles are using, is a
  // target, not a destination: taps on it shoot. Holding always shoots.
  const ph = P.inCover || running ? pixelHit(x, y) : null, cu = ph && ph.info.type === 'char' ? null : coverUnder(x, y);
  if (cu && !(P.inCover && P.slot && cu.cover === P.slot.cover)) {
    const v = canBound(cu);
    if (v.ok) { const p = { mode: 'ask', x, y, cu, t: 0 }; if (P.inCover || running) p.timer = setTimeout(() => { if (p.mode === 'ask') { p.mode = 'fire'; aimAt(p.x, p.y, false); } }, 240); return p; }
    if (v.why === 'far') { if (farTap.cover === cu.cover && now - farTap.t < (S.tapWindow || 550)) ui.toast('Too far for one bound — move to closer cover first', 2); farTap = { cover: cu.cover, t: now }; }
    if (!P.inCover && !running) { if (v.why === 'hostile') ui.toast('Hostiles are on that cover', 1.6); return null; }
  }
  if (P.inCover || running) { aimAt(x, y, false); return { mode: 'fire', t: 0 }; }
  if (G.freeWalk) { walkTo(x, y); return { mode: 'move', t: 0 }; }
  ui.toast(P.slot ? 'Moving to cover' : 'Double-tap nearby cover to move there', 1.6);
  return null;
}
function bindInput() {
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.init(); const p = down(e); if (p) pointers.set(e.pointerId, p); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) return; const now = performance.now(), P = G.player;
    if (p.mode === 'ask') { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 26) return; clearTimeout(p.timer); if (!P.inCover && !P.onRun()) { p.mode = G.freeWalk ? 'move' : 'none'; return; } p.mode = 'fire'; }
    if (p.mode === 'fire') { if (!P.inCover && !P.gunner && !P.onRun()) return; aimAt(e.clientX, e.clientY, true); return; }
    if (p.mode === 'move' && G.freeWalk && !P.slot && now - p.t > 90) { p.t = now; walkTo(e.clientX, e.clientY); }
  });
  const up = (e) => {
    const p = pointers.get(e.pointerId); pointers.delete(e.pointerId); if (!p) return;
    if (p.mode === 'fire') G.player?.releaseFire();
    if (p.mode === 'ask') {
      clearTimeout(p.timer); if (e.type !== 'pointerup') return; const now = performance.now();
      if (lastTap.cover === p.cu.cover && now - lastTap.t < (S.tapWindow || 480)) { lastTap.cover = null; if (canBound(p.cu).ok) { G.freeWalk = false; G.player.orderCover(p.cu.cover, p.cu.point); vibrate(15); } }
      else { lastTap = { cover: p.cu.cover, t: now }; if (!G.player.inCover) { if (G.freeWalk) walkTo(p.x, p.y); else ui.toast('Double-tap to move there', 1.0); } }
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (e.key === 'r') G.player?.reload(); if (e.key === 'g') G.nadeMode = true; if (e.key === 'q') S.camRot -= Math.PI / 4; if (e.key === 'e') S.camRot += Math.PI / 4; });
  addEventListener('resize', resize);
  $('camL').addEventListener('click', () => { S.camRot -= Math.PI / 4; audio.click(); });
  $('camR').addEventListener('click', () => { S.camRot += Math.PI / 4; audio.click(); });
  $('dodge').addEventListener('click', () => G.player?.dodge());
  $('walkbtn').addEventListener('click', () => { const P = G.player; if (!P || !P.control || P.dead || P.gunner) return; setFreeWalk(!G.freeWalk); audio.click(); });
}
function resize() {
  const pr = Math.min(devicePixelRatio || 1, HQ ? 2 : 1.5); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); fin.uniforms.uRes.value.set(innerWidth * pr, innerHeight * pr);
}

// ---------- main loop ----------
// Stalemate coach: locked in cover, hostiles alive, and nothing has been hit for a while. Work out why and say so:
// nobody can be hit from this cover -> move; they can be hit but something hides them from this camera -> rotate.
const _sv = new THREE.Vector3(), _sd = new THREE.Vector3(), _sp = new THREE.Vector3();
function stalemate(dt) {
  const P = G.player, st = (S.stall ??= { t: 0, room: -1, move: 0, rot: 0, slot: null, cam: 0, prog: 0, last: '' });
  if (st.room !== S.room) Object.assign(st, { room: S.room, move: 0, rot: 0, t: 0 });
  const live = G.enemies.filter((e) => !e.dead && e.ch.root.visible);
  if (S.phase !== 'rooms' || !G.alert || !P.inCover || P.dead || G.freeWalk || !live.length) { st.t = 0; return; }
  if (st.slot !== P.slot || st.cam !== S.camRot || st.prog !== (G.progressT || 0)) { st.slot = P.slot; st.cam = S.camRot; st.prog = G.progressT || 0; st.t = 0; return; }
  st.t += dt; if (st.t < (st.move + st.rot ? 20 : 14)) return; st.t = 0;
  const org = P.origins(); G.camera.getWorldDirection(_sd); let canHit = false, canSee = false;
  for (const e of live) { _sp.set(e.ch.pos.x, 1.5, e.ch.pos.z); // where his head will be when he comes up
    if (!org.some(([x, h, z]) => losClear(_sv.set(x, h, z), _sp))) continue; canHit = true;
    if (losClear(_sv.copy(_sp).addScaledVector(_sd, -45), _sp)) canSee = true; }
  let kind = !canHit ? 'move' : !canSee ? 'rot' : st.last === 'move' ? 'rot' : 'move';
  if (st[kind] >= 2) kind = kind === 'move' ? 'rot' : 'move'; if (st[kind] >= 2) return; // each reminder at most twice per room
  st[kind]++; st.last = kind;
  ui.toast(kind === 'move' ? (canHit ? 'STALEMATE · Double-tap another piece of cover to get a new angle on them' : 'NO ANGLE FROM HERE · Double-tap another piece of cover to get a line on them')
    : (canSee ? 'STALEMATE · Rotate the view (arrows, top right) to see them from a better side' : 'CAN\'T SEE THEM · Rotate the view (arrows, top right) to look behind what is hiding them'), 5);
}
function update(dt, rdt) {
  const P = G.player;
  if (S.phase === 'intro') updateIntro(dt);
  if (S.phase === 'chase' || (S.phase === 'won' && G.chase)) G.chase.update(dt, rdt); else updateMission(dt);
  if (G.ship) G.ship.update(dt);
  P.update(dt);
  stalemate(dt); updateEntry(dt);
  for (const e of G.enemies) e.update(dt);
  for (const r of G.ragdolls) if (r.dead && !r.disposed) r.syncRagdoll();
  G.director.update(dt);
  updateDoors(dt); updateGrenades(dt);
  if (S.endT > 0) { S.endT -= rdt; if (S.endT <= 0) { S.endT = -1; ui.combatHud(false); if (P.dead) ui.end('K.I.A.', S.checkpoint === 'chase' ? 'Redeploy puts you back on the door gun.' : S.checkpoint ? 'Redeploy restarts this room.' : 'Cover is temporary. Keep moving.'); } }
  if (dt > 0) {
    const steps = dt > 1 / 45 ? 2 : 1; G.world.timestep = dt / steps;
    for (let i = 0; i < steps; i++) G.world.step();
  }
  G.chunks.sync(); G.props.update(dt);
  G.fx.update(dt, rdt);
  updateCamera(rdt);
  ui.update(rdt);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!running) return;
  const rdt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  let scale = 1; if (S.stopT > 0) { S.stopT -= rdt; scale = S.stopScale; } else if (S.slowT > 0) { S.slowT -= rdt; scale = S.slowScale; }
  const dt = rdt * scale; G.time += dt;
  try { update(dt, rdt); fin.uniforms.uTime.value = now * 0.001; composer.render(); }
  catch (e) { running = false; $('err').textContent = 'Runtime error: ' + (e.stack || e); console.error(e); }
}

async function boot() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
    camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 500);
    // tactical-realism finish: image-based reflections, contact occlusion, bloom on hot spots, cold grade with grain
    envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    composer = new EffectComposer(renderer); renderPass = new RenderPass(new THREE.Scene(), camera); composer.addPass(renderPass);
    if (HQ && !PIX) { aoPass = new GTAOPass(renderPass.scene, camera, 4, 4); aoPass.blendIntensity = 1; aoPass.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.3, thickness: 1.2, scale: 1.2, samples: 10 }); composer.addPass(aoPass); }
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), PIX ? 0.35 : 0.28, PIX ? 0.4 : 0.5, PIX ? 0.9 : 0.92)); composer.addPass(new OutputPass());
    fin = finishPass(PIX ? { sat: 1.15, con: 1.08, vig: 0.6 } : { sat: 0.9, con: 1.15, low: [0.86, 0.97, 1.08], high: [1.07, 1.0, 0.92], vig: 0.85, grain: 0.035 }); composer.addPass(fin);
    if (PIX) { tilt = new ShaderPass(TILT); tilt.uniforms.uAmt.value = 0.004; composer.addPass(tilt); }
    await initPhysics(); ui.init(); bindInput(); resize();
    S.checkpoint = null; newGame(false); running = false; updateCamera(1); composer.render();
    $('loading').textContent = 'Best in landscape · sound on';
    const go = () => { audio.init(); $('start').style.display = 'none'; last = performance.now(); running = true; S.t0 = performance.now(); };
    $('go').addEventListener('click', go);
    $('again').addEventListener('click', () => { audio.init(); const won = S.phase === 'won'; if (won) S.checkpoint = null; newGame(true, won ? null : S.checkpoint); last = performance.now(); running = true; });
    requestAnimationFrame(frame);
    if (location.search.includes('auto')) go();
    if (location.search.includes('chase')) { go(); startChase(); }
  } catch (e) { $('err').textContent = 'Failed to start: ' + (e.stack || e); console.error(e); }
}
boot();
