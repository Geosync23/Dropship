import * as THREE from 'three';
import { G, GROUP, groups, rand, clamp, damp, ARENA } from './g.js';
import { initPhysics, createWorld, raycast } from './physics.js';
import { Nav } from './nav.js';
import { FX } from './fx.js';
import { audio } from './audio.js';
import { Chunks, Props, makeSlots } from './cover.js';
import { buildEnvironment, buildLevel } from './env.js';
import { Player } from './player.js';
import { Enemy, Director } from './enemy.js';
import { Dropship, APC } from './vehicles.js';
import { explode, updateGrenades, smartAim, vibrate } from './combat.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer, camera, last = 0, running = false;
const S = { phase: 'title', step: 0, t: 0, stopT: 0, stopScale: 1, slowT: 0, slowScale: 1, wave: 0, waveT: -1, endT: -1, quick: false };
const focus = new THREE.Vector3(-11, 3, 0), camDir = new THREE.Vector3(-0.28, 0.95, 1).normalize();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const WAVES = [{ n: 6, x: 14.5, z: -0.5 }, { n: 7, x: 17, z: 6 }];

function newGame(quick) {
  for (const k of Object.keys(G)) if (k !== 'world' && k !== 'camera') delete G[k];
  const scene = G.scene = new THREE.Scene(); G.camera = camera; G.time = 0;
  G.covers = []; G.slots = []; G.enemies = []; G.ragdolls = []; G.grenades = []; G.apcs = []; G.nadeMode = false; G.ui = ui;
  createWorld(); G.nav = new Nav(ARENA.minX, ARENA.maxX, ARENA.minZ, ARENA.maxZ, 0.5);
  G.fx = new FX(scene); G.chunks = new Chunks(scene); G.props = new Props(scene);
  buildEnvironment(scene); buildLevel();
  G.explode = explode;
  G.hitstop = (dur, scale = 0.05) => { S.stopT = dur; S.stopScale = scale; };
  G.onCoverDead = (cv) => { for (const s of cv.slots) s.dead = true; G.slots = G.slots.filter((s) => !s.dead); const f = cv.fp; G.nav.block(f.minX - 0.3, f.maxX + 0.3, f.minZ - 0.3, f.maxZ + 0.3, -1); audio.crumble(1); };
  G.onEnemyDead = (e, head) => {
    G.hitstop(0.05, 0.06); vibrate(25); G.fx.shake(0.18);
    const left = G.enemies.filter((x) => !x.dead);
    if (!left.length) { S.slowT = 1.1; S.slowScale = 0.28; }
    else if (Math.random() < 0.5) ui.callout(left[(Math.random() * left.length) | 0].ch, head ? 'SNIPER!' : 'MAN DOWN!');
  };
  G.onPlayerDead = () => { S.endT = 2.2; S.slowT = 1.5; S.slowScale = 0.3; ui.clearAction(); };
  G.director = new Director(); G.player = new Player(); G.player.ch.root.visible = false;
  G.ship = new Dropship(quick);
  Object.assign(S, { phase: 'intro', step: 0, t: 0, wave: 0, waveT: -1, endT: -1, quick, stopT: 0, slowT: 0, waveLive: false });
  ui.objective('Insertion'); ui.combatHud(false); ui.clearAction(); $('end').style.display = 'none';
  if (!quick) ui.banner('SECTOR 9', 'Old Kessler district · 17:42', 3.5);
  focus.set(-16, 6, 0);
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
      S.phase = 'combat'; S.waveT = S.quick ? 2 : 3.2; ui.combatHud(true); ui.objective('Find cover'); ui.banner('BOOTS DOWN', 'Hostile transport inbound — get behind something', 3);
    }
  }
}

function spawnWave(i) {
  const w = WAVES[i], apc = new APC(w.x, w.z); G.apcs.push(apc);
  ui.banner(i ? 'REINFORCEMENTS' : 'HOSTILES INBOUND', i ? 'Second transport on the east lane' : 'Armored transport, east end', 2.6); ui.objective(`Wave ${i + 1} / ${WAVES.length}`); audio.alarm();
  apc.onStop = () => {
    const fp = { minX: w.x - 3.75, maxX: w.x + 3.2, minZ: w.z - 1.45, maxZ: w.z + 1.45 };
    G.nav.block(fp.minX - 0.3, fp.maxX + 0.3, fp.minZ - 0.3, fp.maxZ + 0.3, 1);
    const cover = { type: 'apc', chunks: [], slots: [], dead: false, tall: true, fp, total: 1, alive: 1 }; G.covers.push(cover);
    for (const s of [-1, 1]) { const sl = { pos: new THREE.Vector3(fp.maxX + 0.6, 0, w.z + s * 0.95), normal: new THREE.Vector3(-1, 0, 0), cover, occupant: null }; cover.slots.push(sl); G.slots.push(sl); }
    for (let k = 0; k < w.n; k++) {
      const e = new Enemy(new THREE.Vector3(w.x + 1.6, 0, w.z + rand(-0.5, 0.5)), new THREE.Vector3(w.x + 5.2 + rand(0, 1.2), 0, w.z + rand(-1.4, 1.4)), 0.8 + k * 0.42, k % 3 === 1 ? 'flank' : 'assault');
      G.enemies.push(e);
    }
    S.waveLive = true;
  };
}

// ---------- camera ----------
function updateCamera(rdt) {
  const portrait = innerHeight > innerWidth, aspect = innerWidth / innerHeight;
  _a.set(portrait ? -1 : -0.28, portrait ? 1.08 : 0.95, portrait ? 0.4 : 1).normalize(); camDir.lerp(_a, 1 - Math.exp(-3 * rdt)).normalize();
  let dist = portrait ? 46 : clamp(30 * 1.9 / aspect, 30, 46);
  const P = G.player, ship = G.ship;
  if (S.phase === 'intro' || (ship && !ship.gone && ship.state !== 'leave' && S.step < 7)) {
    _b.set(clamp(ship.g.position.x, -34, -9) + 2, ship.g.position.y * 0.5, ship.g.position.z * 0.6); dist *= 1.12;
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
// locked in cover, a missed tap shoots where you tapped instead of walking there
function freeFire(x, y) {
  const P = G.player; setRay(x, y);
  const hit = raycast(rc.ray.origin, rc.ray.direction, 200, PICK); let pt = hit ? hit.point.clone() : null;
  if (!pt) { const gp = groundPoint(_d); if (!gp) return; pt = gp.clone(); }
  if (pt.y < 0.4) pt.y = 0.4;
  if (Math.hypot(pt.x - P.ch.pos.x, pt.z - P.ch.pos.z) < 1.8) return;
  const until = G.time + 0.9; P.orderFire({ alive: () => G.time < until, aimPoint: (out) => out.copy(pt) }, false);
}
const HOLD_MS = 550;
const locked = () => { const P = G.player; return P.slot != null; };
function down(e) {
  const P = G.player; if (!P || !P.control || P.dead) return null;
  const x = e.clientX, y = e.clientY, base = Math.max(44, Math.min(innerWidth, innerHeight) * 0.085);
  if (G.nadeMode) { G.nadeMode = false; setRay(x, y); const gp = groundPoint(_d); if (gp) P.grenade(gp); return null; }
  const t = findTarget(x, y, locked() ? base * 1.9 : base);
  if (t) { P.orderFire(t); return { mode: 'fire' }; }
  if (!locked()) { moveTo(x, y); return { mode: 'move', t: 0 }; }
  // in cover: tap = shoot there, press-and-hold or drag = relocate
  const p = { mode: 'pending', x, y, t: 0 };
  ui.holdRing(x, y, HOLD_MS);
  p.timer = setTimeout(() => { if (p.mode === 'pending') { p.mode = 'moved'; ui.holdRing(); moveTo(p.x, p.y); vibrate(20); audio.click(); } }, HOLD_MS);
  return p;
}
function bindInput() {
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.init(); const p = down(e); if (p) pointers.set(e.pointerId, p); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) return;
    if (p.mode === 'pending') { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 30) { clearTimeout(p.timer); ui.holdRing(); p.mode = 'cancelled'; } return; } // sliding off cancels; it never drags you out of cover
    if (p.mode !== 'move') return; const now = performance.now(); if (now - p.t < 90) return; p.t = now;
    setRay(e.clientX, e.clientY); const gp = groundPoint(_d); if (!gp) return;
    gp.x = clamp(gp.x, ARENA.minX + 0.4, ARENA.maxX - 0.4); gp.z = clamp(gp.z, ARENA.minZ + 0.4, ARENA.maxZ - 0.4); G.player.orderMove(gp);
  });
  const up = (e) => {
    const p = pointers.get(e.pointerId); pointers.delete(e.pointerId); if (!p) return;
    if (p.mode === 'fire') G.player?.releaseFire();
    if (p.mode === 'pending') { clearTimeout(p.timer); ui.holdRing(); if (e.type === 'pointerup') freeFire(p.x, p.y); }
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
  for (const a of G.apcs) a.update(dt);
  updateGrenades(dt);
  if (S.phase === 'combat') {
    if (S.waveT > 0) { S.waveT -= dt; if (S.waveT <= 0) { spawnWave(S.wave); S.wave++; } }
    else if (S.waveLive && G.enemies.every((e) => e.dead) && S.endT < 0 && !P.dead) {
      S.waveLive = false;
      if (S.wave < WAVES.length) { S.waveT = 4; ui.banner('SECTOR CLEAR', 'Reload. More coming.', 2.4); }
      else { S.endT = 3; S.phase = 'won'; ui.objective('Area secure'); }
    }
    if (P.inCover && S.wave === 0) ui.objective('Hold position');
  }
  if (S.endT > 0) { S.endT -= rdt; if (S.endT <= 0) { S.endT = -1; ui.combatHud(false); if (P.dead) ui.end('K.I.A.', 'Cover is temporary. Keep moving.'); else ui.end('AREA <span>SECURE</span>', 'All hostiles down. Dropship returning for extraction.'); } }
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
