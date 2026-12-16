// Tactical entry: every room starts behind a closed door. Stack up beside it, choose how to open it, what to throw in
// and which cover to take first, then go. Also owns the flashbang and smoke effects and the smoke clouds that block sight.
import * as THREE from 'three';
import { G, S, rand, clamp } from './g.js';
import { sightClear, losClear } from './physics.js';
import { openShutter, blastDoor } from './compound.js';
import { makeRing } from './fx.js';
import { audio } from './audio.js';
import { ui } from './ui.js';
import { vibrate } from './combat.js';

const $ = (id) => document.getElementById(id), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), o2 = { x: 0, y: 0 };
let shots = [], bound = false; const DOORC = new THREE.Color(0x7d858c);
const doorC = (d, out) => out.set(d.x + 0.4, 0, (d.lo + d.hi) / 2);

export function resetEntry() { for (const s of shots) G.scene.remove(s.m); shots = []; G.smokes = []; S.entry = null; S.focusOverride = null; S.inv = { flash: 3, smoke: 3 }; const p = $('entry'); if (p) p.style.display = 'none'; $('flashfx').style.opacity = 0; }
export function setEntry(door, room) { S.entry = { door, room, stage: 'idle', btn: '' }; }

// ---------- effects ----------
export function flashbang(pos) {
  const P = G.player; _a.set(pos.x, 1.2, pos.z);
  G.fx.flash(_a, 0xffffff, 900, 3.2, 40); G.fx.glow.spawn(_a.x, _a.y, _a.z, 0, 0, 0, 0.22, 3, 14, 1, 1, 1, 1); G.fx.sparks(_a, _b.set(0, 1, 0), 60, 16); G.fx.dust(_a, 14, 1.2, 5, 2.2, 0.85, 0.3, 1.2);
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, s = rand(8, 20); G.fx.glow.spawn(_a.x, _a.y, _a.z, Math.cos(a) * s, rand(1, 9), Math.sin(a) * s, rand(0.25, 0.6), 0.3, 0.05, 1, 0.95, 0.8, 1, 9, 2.5); }
  audio.noise(0.3, 'highpass', 7000, 1500, 1.0); audio.noise(0.5, 'lowpass', 1200, 80, 0.9); audio.tone(2.2, 'sine', 3900, 3700, 0.1); G.fx.shake(0.9); vibrate(90); G.hitstop?.(0.06, 0.1);
  // you turned away for it: a short white-out if it is in view, barely a blink if it is behind something
  const seen = sightClear(P.ch.head(_b), _a), fx = $('flashfx'); fx.style.transition = 'none'; fx.style.opacity = seen ? 0.95 : 0.4; void fx.offsetWidth; fx.style.transition = `opacity ${seen ? 1.1 : 0.5}s ease-out`; fx.style.opacity = 0;
  let n = 0; for (const e of G.enemies) { if (e.dead || e.state === 'wait') continue; const d = Math.hypot(e.ch.pos.x - pos.x, e.ch.pos.z - pos.z); e.ch.head(_b); _b.y += 0.25; if (d < 17 && (d < 6 || losClear(_c.set(pos.x, 2.9, pos.z), _b))) { /* the flash floods over low cover; only walls and tall cover shade a man from it */ e.stunT = rand(4.5, 6) * (d < 10 ? 1 : 0.6); e.seeT = -99; n++; } }
  G.alert = true; if (G.intel) { G.intel.known = true; G.intel.t = G.time; } if (n) ui.toast(n + (n > 1 ? ' hostiles' : ' hostile') + ' blinded', 1.6);
}
export function smoke(pos) {
  const c = { x: pos.x, z: pos.z, r: 0, R: 7.5, t: 0, life: 24, vis: 0 }; G.smokes.push(c);
  audio.noise(2.6, 'bandpass', 2600, 900, 0.5, 0.7); audio.thud(0.6);
  for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = rand(3, 11), sh = rand(0.72, 0.9); G.fx.smoke.spawn(pos.x, rand(0.3, 1), pos.z, Math.cos(a) * s, rand(0.5, 3), Math.sin(a) * s, rand(4, 6), 1.2, rand(4.5, 7), sh, sh, sh * 1.02, 0.5, -0.03, 1.6); }
}
function updateSmokes(dt) {
  for (const c of G.smokes) {
    c.t += dt; const grow = Math.min(1, c.t / 3.2), fade = clamp((c.life - c.t) / 5, 0, 1); c.vis = c.R * (1 - (1 - grow) * (1 - grow)); c.r = c.vis * (fade > 0.45 ? 1 : fade / 0.45) * 0.9; // r is what blocks sight
    if (c.t < c.life - 4) { c.acc = (c.acc || 0) + dt * 22; while (c.acc > 1) { c.acc -= 1; const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * c.vis, sh = rand(0.7, 0.92);
      G.fx.smoke.spawn(c.x + Math.cos(a) * d, rand(0.2, 2.8), c.z + Math.sin(a) * d, rand(-0.35, 0.35), rand(0.05, 0.35), rand(-0.35, 0.35), rand(4.5, 6.5), rand(2.6, 3.4), rand(5, 7), sh, sh, sh * 1.02, 0.42, -0.02, 0.6); } }
  }
  G.smokes = G.smokes.filter((c) => c.t < c.life);
}
function lob(from, to, time, color, done) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.09), new THREE.MeshBasicMaterial({ color })); G.scene.add(m); shots.push({ m, from: from.clone(), to: to.clone(), t: 0, time, done }); audio.click(); }

// ---------- planning ----------
function slotsFor(E) {
  const c = doorC(E.door, _a).clone(), out = [];
  for (const cv of G.covers) { if (cv.room !== E.room || cv.wall || cv.jamb || cv.dead) continue; let best = null, bd = 13; for (const s of cv.slots) { if (s.dead || s.occupant || s.normal.x < 0.5 || s.pos.x < c.x + 1) continue; const d = Math.hypot(s.pos.x - c.x, s.pos.z - c.z); if (d < bd) { bd = d; best = s; } } if (best) out.push({ slot: best, d: bd }); }
  return out.sort((a, b) => a.d - b.d).slice(0, 6);
}
function choose(E, k) { E.pick = k; E.cands.forEach((c, i) => { c.ring.material.color.setHex(i === k ? 0xffb040 : 0x35d6ff); c.ring.material.opacity = i === k ? 1 : 0.55; c.ring.scale.setScalar(i === k ? 1.5 : 1); }); }
function paint(E) {
  for (const b of document.querySelectorAll('#entry [data-m]')) b.classList.toggle('on', b.dataset.m === E.method);
  $('eflash').classList.toggle('on', E.flash); $('esmoke').classList.toggle('on', E.smoke); $('eflash').querySelector('b').textContent = S.inv.flash; $('esmoke').querySelector('b').textContent = S.inv.smoke;
  $('eflash').disabled = S.inv.flash <= 0; $('esmoke').disabled = S.inv.smoke <= 0;
  $('enote').textContent = (E.method === 'charge' ? 'Charge: instant and loud. Staggers anyone near the door, and they all know.' : 'Pry bar: two seconds and quiet. They don\'t know until they see you.') + (E.smoke ? ' Smoke blinds both sides.' : '');
}
function openPlan() {
  const E = S.entry; if (!E) return; E.stage = 'plan'; E.method = E.method || 'charge'; E.flash = E.flash ?? false; E.smoke = E.smoke ?? false; G.player.releaseFire();
  E.cands = slotsFor(E).map((c) => { const ring = makeRing(0x35d6ff, 1.15); ring.position.set(c.slot.pos.x, 0.07, c.slot.pos.z); G.scene.add(ring); return { ...c, ring }; });
  choose(E, 0); S.focusOverride = doorC(E.door, new THREE.Vector3()).add(new THREE.Vector3(5, 0.8, 0)); $('entry').style.display = 'block'; ui.clearAction(); paint(E);
  if (!bound) { bound = true;
    for (const b of document.querySelectorAll('#entry [data-m]')) b.addEventListener('click', () => { S.entry.method = b.dataset.m; audio.click(); paint(S.entry); });
    $('eflash').addEventListener('click', () => { S.entry.flash = !S.entry.flash; audio.click(); paint(S.entry); }); $('esmoke').addEventListener('click', () => { S.entry.smoke = !S.entry.smoke; audio.click(); paint(S.entry); });
    $('ecancel').addEventListener('click', () => { closePlan(false); audio.click(); }); $('ego').addEventListener('click', () => go()); }
}
function closePlan(keep) { const E = S.entry; $('entry').style.display = 'none'; if (!E) return; E.cands.forEach((c, i) => { if (!(keep && i === E.pick)) G.scene.remove(c.ring); }); if (!keep) { E.stage = 'idle'; E.btn = ''; S.focusOverride = null; } }
// a tap while planning picks the first cover
export function entryTap(x, y) { const E = S.entry; if (!E || E.stage !== 'plan') return false; let best = -1, bd = 80; E.cands.forEach((c, i) => { ui.project(c.slot.pos, o2); const d = Math.hypot(o2.x - x, o2.y - y); if (d < bd) { bd = d; best = i; } }); if (best >= 0) { choose(E, best); audio.click(); vibrate(10); } return true; }
function go() {
  const E = S.entry, P = G.player; if (!E || E.stage !== 'plan' || !E.cands.length) return; closePlan(true); E.stage = 'run'; E.t = 0; E.step = 0; P.control = false; P.releaseFire(); audio.click();
  if (E.flash) S.inv.flash--; if (E.smoke) S.inv.smoke--;
  if (E.method === 'charge') { const c = doorC(E.door, _a); E.charge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.3), new THREE.MeshBasicMaterial({ color: 0xff3020 })); E.charge.position.set(c.x - 0.12, 1.2, c.z); G.scene.add(E.charge); ui.banner('CHARGE SET', '', 0.9); }
  else ui.banner('PRYING', 'Quiet…', 1.8);
}

export function updateEntry(dt) {
  updateSmokes(dt);
  for (const s of shots) { s.t += dt; const u = Math.min(1, s.t / s.time); s.m.position.lerpVectors(s.from, s.to, u); s.m.position.y += Math.sin(u * Math.PI) * 1.5; s.m.rotation.x += dt * 14; s.m.rotation.z += dt * 9; if (u >= 1) { G.scene.remove(s.m); s.dead = true; s.done(s.to); } }
  shots = shots.filter((s) => !s.dead);
  const E = S.entry, P = G.player; if (!E || S.phase !== 'rooms' || !P || P.dead) return;
  if (E.stage === 'idle') {
    if (!P.control) return; const sx = E.door.x - 0.62; let near = null, nd = 1e9;
    for (const s of G.slots) { if (!s.cover.jamb || s.dead || Math.abs(s.pos.x - sx) > 0.15 || Math.abs(s.pos.z - (E.door.lo + E.door.hi) / 2) > 6) continue; const d = Math.hypot(s.pos.x - P.ch.pos.x, s.pos.z - P.ch.pos.z); if (d < nd) { nd = d; near = s; } }
    const at = near ? (P.inCover && P.slot === near) || (P.inCover && P.slot?.cover.jamb && Math.abs(P.slot.pos.x - sx) < 0.15) : Math.hypot(P.ch.pos.x - E.door.x, P.ch.pos.z - (E.door.lo + E.door.hi) / 2) < 3.5;
    const want = at ? 'plan' : (P.slot === near && !P.inCover) ? 'moving' : 'stack';
    if (want !== E.btn) { E.btn = want;
      if (want === 'plan') ui.setAction('Plan the breach', openPlan);
      else if (want === 'stack') ui.setAction('Stack up on the door', () => { if (!near) return; G.freeWalk = false; P.leaveSlot(); P.slot = near; near.occupant = P; P.ch.setPath(G.nav.findPath(P.ch.pos, near.pos)); P.marker.position.set(near.pos.x, 0.05, near.pos.z); P.marker.visible = true; E.btn = 'moving'; });
      else ui.clearAction(); }
    return;
  }
  if (E.stage !== 'run') return;
  E.t += dt; const c = doorC(E.door, _a).clone(), T0 = E.method === 'charge' ? 0.95 : 2.1, inside = (m, dz = 0) => new THREE.Vector3(c.x + m, 0, clamp(c.z + dz, -8, 8));
  if (E.step === 0) { // opening the door
    if (E.method === 'charge') { E.charge.visible = Math.floor(E.t * 10) % 2 === 0; if (Math.floor(E.t * 4) !== Math.floor((E.t - dt) * 4)) audio.tone(0.05, 'square', 1800, 1800, 0.2); }
    else if (Math.floor(E.t * 2.2) !== Math.floor((E.t - dt) * 2.2)) { audio.clunk(); P.ch.kick = 1; G.fx.sparks(_b.set(c.x - 0.1, 0.4, c.z + rand(-1, 1)), new THREE.Vector3(-1, 0.4, 0), 5, 4); }
    if (E.t >= T0) { E.step = 1;
      if (E.method === 'charge') { G.scene.remove(E.charge); blastDoor(E.door); c.y = 1.3; G.fx.explosion(c, 2.6); audio.explosion(); G.fx.shake(0.8); vibrate(70); G.fx.dust(c, 22, 1.6, 6, 2.4, 0.6, 0.4, 1.8);
        for (let i = 0; i < 34; i++) G.fx.bits.spawn(_b.set(c.x, rand(0.3, 2.6), c.z + rand(-(E.door.hi - E.door.lo) / 2, (E.door.hi - E.door.lo) / 2)), new THREE.Vector3(rand(4, 15), rand(0, 6), rand(-4, 4)), rand(0.12, 0.4), DOORC, 5, 1, true);
        for (const e of G.enemies) if (!e.dead && e.state !== 'wait' && Math.hypot(e.ch.pos.x - c.x, e.ch.pos.z - c.z) < 7) e.stunT = Math.max(e.stunT || 0, 1.6);
        G.alert = true; if (G.intel) { G.intel.known = true; G.intel.pos.set(c.x - 1, 0, c.z); G.intel.t = G.time; } }
      else { openShutter(E.door, 3.5); audio.clunk(); audio.noise(0.5, 'bandpass', 700, 300, 0.5, 2); } }
    return;
  }
  const t = E.t - T0, from = P.ch.chest(_b).clone(); from.x = c.x - 0.3; from.z = clamp(from.z, E.door.lo + 0.4, E.door.hi - 0.4);
  if (E.step === 1 && t >= 0.15) { E.step = 2; if (E.flash) lob(from, inside(10).setY(0.4), 0.6, 0xf2f2f2, flashbang); }
  if (E.step === 2 && t >= 0.3) { E.step = 3; if (E.smoke) lob(from, inside(8.5, E.cands[E.pick].slot.pos.z * 0.3).setY(0.2), 0.65, 0x9aa0a8, smoke); }
  if (E.step === 3 && t >= (E.flash ? 0.9 : 0.4)) { // in you go
    const sl = E.cands[E.pick].slot, ring = E.cands[E.pick].ring; G.scene.remove(ring); P.control = true; G.freeWalk = false; P.leaveSlot();
    if (!sl.dead && !sl.occupant) { P.slot = sl; sl.occupant = P; P.ch.setPath(G.nav.findPath(P.ch.pos, sl.pos)); P.marker.position.set(sl.pos.x, 0.05, sl.pos.z); P.marker.visible = true; P.marker.material.color.setHex(0x35d6ff); } else P.orderCover(sl.cover, sl.pos);
    S.entry = null; S.focusOverride = null; ui.banner('GO', 'Hold to fire on the run — it is wild until you reach cover', 2.2); ui.objective(S.entryObjective || 'Clear the room');
  }
}
