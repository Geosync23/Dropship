import * as THREE from 'three';
import { G, GROUP, groups, rand, clamp, damp, ARENA } from './g.js';
import { initPhysics, createWorld, raycast } from './physics.js';
import { Nav } from './nav.js';
import { FX } from './fx.js';
import { audio } from './audio.js';
import { Chunks, Props } from './cover.js';
import { buildEnvironment, buildLevel, W } from './warehouse.js';
import { Player } from './player.js';
import { Enemy, Director } from './enemy.js';
import { Dropship } from './vehicles.js';
import { explode, updateGrenades, smartAim, vibrate } from './combat.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer, camera, last = 0, running = false;
const S = { phase: 'title', step: 0, t: 0, stopT: 0, stopScale: 1, slowT: 0, slowScale: 1, wave: 0, waveT: -1, endT: -1, quick: false };
const focus = new THREE.Vector3(-22, 3, 0), camDir = new THREE.Vector3(-0.28, 0.95, 1).normalize();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const INSIDE = [[13.5, -1.5], [17.5, 4.5], [19, -6], [22, 1.5]], REINFORCE = 4;

function newGame(quick) {
  for (const k of Object.keys(G)) if (k !== 'world' && k !== 'camera') delete G[k];
  const scene = G.scene = new THREE.Scene(); G.camera = camera; G.time = 0;
  G.covers = []; G.slots = []; G.enemies = []; G.ragdolls = []; G.grenades = []; G.nadeMode = false; G.alert = false; G.ui = ui;
  createWorld(); G.nav = new Nav(ARENA.minX, ARENA.maxX, ARENA.minZ, ARENA.maxZ, 0.5);
  G.fx = new FX(scene); G.chunks = new Chunks(scene); G.props = new Props(scene);
  buildEnvironment(scene); buildLevel();
  G.explode = explode;
  G.hitstop = (dur, scale = 0.05) => { S.stopT = dur; S.stopScale = scale; };
  G.onCoverDead = (cv) => { if (G.player.slot && G.player.slot.cover === cv) ui.toast('Cover destroyed — leave and relocate'); for (const s of cv.slots) s.dead = true; G.slots = G.slots.filter((s) => !s.dead); const f = cv.fp; G.nav.block(f.minX - 0.3, f.maxX + 0.3, f.minZ - 0.3, f.maxZ + 0.3, -1); audio.crumble(1); };
  G.onEnemyDead = (e, head) => {
    G.hitstop(0.05, 0.06); vibrate(25); G.fx.shake(0.18);
    const left = G.enemies.filter((x) => !x.dead);
    if (!left.length) { S.slowT = 1.1; S.slowScale = 0.28; }
    else if (Math.random() < 0.5) ui.callout(left[(Math.random() * left.length) | 0].ch, head ? 'SNIPER!' : 'MAN DOWN!');
  };
  G.onPlayerDead = () => { S.endT = 2.2; S.slowT = 1.5; S.slowScale = 0.3; ui.clearAction(); };
  G.director = new Director(); G.player = new Player(); G.player.ch.root.visible = false;
  G.ship = new Dropship(quick);
  // the first group is already inside, working the floor
  for (const [ex, ez] of INSIDE) { const pos = new THREE.Vector3(ex, 0, ez); G.enemies.push(new Enemy(pos, pos.clone(), 0, 'guard')); }
  Object.assign(S, { phase: 'intro', step: 0, t: 0, wave: 0, waveT: -1, endT: -1, quick, stopT: 0, slowT: 0, waveLive: false });
  ui.objective('Insertion'); ui.combatHud(false); ui.clearAction(); $('end').style.display = 'none';
  if (!quick) ui.banner('SECTOR 9', 'Old Kessler district · 17:42', 3.5);
  focus.set(-28, 6, 0);
  window.__G = G; window.__S = S; window.__dbg = { coverUnder };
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
      S.phase = 'combat'; S.wave = 1; S.waveLive = true; ui.combatHud(true); ui.objective('Clear the warehouse'); ui.banner('BOOTS DOWN', 'Hostiles inside the warehouse · double-tap cover to lock in', 3.5);
    }
  }
}

function spawnReinforcements() {
  ui.banner('REINFORCEMENTS', 'East shutter is opening', 2.6); ui.objective('Second group'); audio.alarm(); audio.clunk();
  const sh = G.shutter; sh.opening = true; G.world.removeRigidBody(sh.body);
  for (let k = 0; k < REINFORCE; k++) G.enemies.push(new Enemy(new THREE.Vector3(W.eastX + 2.2 + k * 0.5, 0, rand(-1.2, 1.2)), new THREE.Vector3(W.eastX - 2.2 - rand(0, 1.5), 0, rand(-1.6, 1.6)), 1.4 + k * 0.7, 'guard'));
  S.waveLive = true;
}

// ---------- camera ----------
function updateCamera(rdt) {
  const portrait = innerHeight > innerWidth, aspect = innerWidth / innerHeight;
  _a.set(portrait ? -1 : -0.28, portrait ? 1.08 : 0.95, portrait ? 0.4 : 1).normalize(); camDir.lerp(_a, 1 - Math.exp(-3 * rdt)).normalize();
  let dist = portrait ? 46 : clamp(30 * 1.9 / aspect, 30, 46);
  const P = G.player, ship = G.ship;
  if (S.phase === 'intro' || (ship && !ship.gone && ship.state !== 'leave' && S.step < 7)) {
    _b.set(clamp(ship.g.position.x, -44, -20) + 2, ship.g.position.y * 0.5, ship.g.position.z * 0.6); dist *= 1.12;
  } else {
    _b.copy(P.dead ? P.ch.parts.torso.mesh.position : P.ch.pos); _b.y = 0.8;
    const live = G.enemies.filter((e) => !e.dead && e.state !== 'wait');
    if (live.length && !P.dead) { _c.set(0, 0, 0); for (const e of live) _c.add(e.ch.pos); _c.multiplyScalar(1 / live.length); _c.y = 0.8; _b.lerp(_c, 0.4); }
    else if (!P.dead) _b.x += portrait ? 6 : 4;
    const sep = live.length && !P.dead ? Math.hypot(_c.x - P.ch.pos.x, _c.z - P.ch.pos.z) : 10;
    dist *= clamp(0.62 + sep * 0.024, 0.7, 1.05);
  }
  S.dist = damp(S.dist || dist, dist, 2, rdt); dist = S.dist;
  focus.lerp(_b, 1 - Math.exp(-2.6 * rdt));
  camera.position.copy(focus).addScaledVector(camDir, dist);
  camera.lookAt(focus);
  const tr = G.fx.trauma * G.fx.trauma, t = performance.now() * 0.001;
  camera.position.x += Math.sin(t * 71) * tr * 0.55; camera.position.y += Math.sin(t * 83 + 1) * tr * 0.55; camera.rotation.z += Math.sin(t * 67 + 2) * tr * 0.02;
}

// ---------- input ----------
const pointers = new Map(), rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), o2 = {};
const PICK = groups(0xffff, GROUP.WORLD | GROUP.CHUNK);
function groundPoint(out) { const r = rc.ray; if (r.direction.y > -0.01) return null; const t = -r.origin.y / r.direction.y; return out.copy(r.origin).addScaledVector(r.direction, t); }
function setRay(x, y) { ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); rc.setFromCamera(ndc, camera); }
// hostile or barrel near the touch point
function findTarget(x, y, radius) {
  let best = null, bd = radius;
  for (const e of G.enemies) {
    if (e.dead || !e.ch.root.visible) continue;
    for (const p of [e.ch.chest(_a), e.ch.head(_b)]) { ui.project(p, o2); const d = Math.hypot(o2.x - x, o2.y - y); if (d < bd) { bd = d; best = e; } }
  }
  if (best) { const e = best; return { alive: () => !e.dead, aimPoint: (out, from) => smartAim(from, e.ch, out) }; }
  for (const p of G.props.list) {
    if (p.gone || !p.explosive) continue; ui.project(p.mesh.position, o2);
    if (Math.hypot(o2.x - x, o2.y - y) < 30) return { alive: () => !p.gone, aimPoint: (out) => out.copy(p.mesh.position) };
  }
  return null;
}
// deliberate relocation: cover under the finger, else the ground point
function moveTo(x, y) {
  const P = G.player; setRay(x, y);
  const hit = raycast(rc.ray.origin, rc.ray.direction, 200, PICK);
  if (hit && hit.info.type === 'chunk' && hit.info.chunk.cover && !hit.info.chunk.cover.dead) { P.orderCover(hit.info.chunk.cover, hit.point); return; }
  const gp = groundPoint(_d); if (!gp) return;
  gp.x = clamp(gp.x, ARENA.minX + 0.4, ARENA.maxX - 0.4); gp.z = clamp(gp.z, ARENA.minZ + 0.4, ARENA.maxZ - 0.4);
  for (const s of G.slots) if (!s.dead && s.cover.chunks.length && Math.hypot(s.pos.x - gp.x, s.pos.z - gp.z) < 0.75) { P.orderCover(s.cover, gp); return; }
  P.orderMove(gp);
}
// fire control: the aim follows the finger. Near a hostile it snaps to them, otherwise it rakes the spot under the finger.
function aimAt(x, y, retarget) {
  const P = G.player, base = Math.max(44, Math.min(innerWidth, innerHeight) * 0.085);
  let t = findTarget(x, y, base * 1.7);
  if (!t) {
    setRay(x, y); const hit = raycast(rc.ray.origin, rc.ray.direction, 200, PICK); let pt = hit ? hit.point.clone() : null;
    if (!pt) { const gp = groundPoint(_d); if (!gp) return; pt = gp.clone(); }
    if (pt.y < 0.4) pt.y = 0.4;
    if (Math.hypot(pt.x - P.ch.pos.x, pt.z - P.ch.pos.z) < 1.8) return;
    const until = G.time + 0.6; t = { alive: () => P.fireHeld || G.time < until, aimPoint: (out) => out.copy(pt) };
  }
  P.orderFire(t, true, retarget);
}
function coverUnder(x, y) {
  setRay(x, y); const hit = raycast(rc.ray.origin, rc.ray.direction, 200, PICK);
  if (hit && hit.info.type === 'chunk') { const cv = hit.info.chunk.cover; if (cv && !cv.dead && !cv.wall && cv.slots.length) return { cover: cv, point: hit.point }; }
  const gp = groundPoint(_d); if (!gp) return null;
  for (const s of G.slots) if (!s.dead && s.cover.chunks.length && Math.hypot(s.pos.x - gp.x, s.pos.z - gp.z) < 0.8) return { cover: s.cover, point: gp.clone() };
  return null;
}
let lastTap = { cover: null, t: 0 };
function down(e) {
  const P = G.player; if (!P || !P.control || P.dead) return null;
  const x = e.clientX, y = e.clientY, now = performance.now();
  if (G.nadeMode) { G.nadeMode = false; setRay(x, y); const gp = groundPoint(_d); if (gp) P.grenade(gp); return null; }
  ui.movePrompt();
  if (P.inCover) {
    // tapping a different piece of cover (with no hostile under the finger) offers a cover-to-cover move; holding still fires at it
    const cu = findTarget(x, y, Math.max(44, Math.min(innerWidth, innerHeight) * 0.085) * 1.7) ? null : coverUnder(x, y);
    if (cu && cu.cover !== P.slot.cover) {
      const p = { mode: 'ask', x, y, cu, t: 0 };
      p.timer = setTimeout(() => { if (p.mode === 'ask') { p.mode = 'fire'; aimAt(p.x, p.y, false); } }, 260);
      return p;
    }
    aimAt(x, y, false); return { mode: 'fire', t: 0 };
  }
  const cu = coverUnder(x, y);
  if (cu && lastTap.cover === cu.cover && now - lastTap.t < 550) { lastTap.cover = null; P.orderCover(cu.cover, cu.point); return { mode: 'cover' }; }
  lastTap = { cover: cu ? cu.cover : null, t: now };
  if (!cu && findTarget(x, y, 44)) ui.toast('Take cover to open fire — double-tap cover');
  setRay(x, y); const gp = groundPoint(_d); if (!gp) return null;
  gp.x = clamp(gp.x, ARENA.minX + 0.4, ARENA.maxX - 0.4); gp.z = clamp(gp.z, ARENA.minZ + 0.4, ARENA.maxZ - 0.4);
  P.orderMove(gp); if (cu) ui.toast('Double-tap to take cover', 1.2);
  return { mode: 'move', t: 0 };
}
function bindInput() {
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.init(); const p = down(e); if (p) pointers.set(e.pointerId, p); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) return; const now = performance.now();
    if (p.mode === 'ask') { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 26) return; clearTimeout(p.timer); p.mode = 'fire'; }
    if (p.mode === 'fire') { if (now - p.t < 60 || !G.player.inCover) return; p.t = now; aimAt(e.clientX, e.clientY, true); return; }
    if (p.mode !== 'move' || G.player.slot) return; if (now - p.t < 90) return; p.t = now;
    setRay(e.clientX, e.clientY); const gp = groundPoint(_d); if (!gp) return;
    gp.x = clamp(gp.x, ARENA.minX + 0.4, ARENA.maxX - 0.4); gp.z = clamp(gp.z, ARENA.minZ + 0.4, ARENA.maxZ - 0.4); G.player.orderMove(gp);
  });
  const up = (e) => {
    const p = pointers.get(e.pointerId); pointers.delete(e.pointerId); if (!p) return;
    if (p.mode === 'fire') G.player?.releaseFire();
    if (p.mode === 'ask') { clearTimeout(p.timer); if (e.type === 'pointerup') ui.movePrompt(p.x, p.y, () => G.player.orderCover(p.cu.cover, p.cu.point)); }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (e.key === 'r') G.player?.reload(); if (e.key === 'g') { G.nadeMode = true; } });
  addEventListener('resize', resize);
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}

// ---------- main loop ----------
function update(dt, rdt) {
  const P = G.player;
  if (S.phase === 'intro') updateIntro(dt);
  G.ship.update(dt);
  P.update(dt);
  for (const e of G.enemies) e.update(dt);
  G.director.update(dt);
  const sh = G.shutter; if (sh.opening && sh.open < 1) { sh.open = Math.min(1, sh.open + dt * 0.8); sh.mesh.position.y = 1.375 + sh.open * 2.6; sh.mesh.scale.y = 2.75 * (1 - sh.open * 0.85); }
  updateGrenades(dt);
  if (S.phase === 'combat') {
    if (S.waveT > 0) { S.waveT -= dt; if (S.waveT <= 0) { spawnReinforcements(); S.wave = 2; } }
    else if (S.waveLive && G.enemies.every((e) => e.dead) && S.endT < 0 && !P.dead) {
      S.waveLive = false;
      if (S.wave < 2) { S.waveT = 5; ui.banner('FLOOR CLEAR', 'Reload. Hold your cover.', 2.6); }
      else { S.endT = 3; S.phase = 'won'; ui.objective('Warehouse secure'); }
    }
  }
  if (S.endT > 0) { S.endT -= rdt; if (S.endT <= 0) { S.endT = -1; ui.combatHud(false); if (P.dead) ui.end('K.I.A.', 'Cover is temporary. Keep moving.'); else ui.end('AREA <span>SECURE</span>', 'Warehouse cleared. Dropship returning for extraction.'); } }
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
  try { update(dt, rdt); renderer.render(G.scene, camera); }
  catch (e) { running = false; $('err').textContent = 'Runtime error: ' + (e.stack || e); console.error(e); }
}

async function boot() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputColorSpace = THREE.SRGBColorSpace;
    camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 400);
    await initPhysics(); ui.init(); bindInput(); resize();
    newGame(false); running = false; updateCamera(1); renderer.render(G.scene, camera);
    $('loading').textContent = 'Best in landscape · sound on';
    const go = () => { audio.init(); $('start').style.display = 'none'; last = performance.now(); running = true; };
    $('go').addEventListener('click', go);
    $('again').addEventListener('click', () => { audio.init(); newGame(true); last = performance.now(); running = true; });
    requestAnimationFrame(frame);
    if (location.search.includes('auto')) go();
  } catch (e) { $('err').textContent = 'Failed to start: ' + (e.stack || e); console.error(e); }
}
boot();
