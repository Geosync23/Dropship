import * as THREE from 'three';
import { G, rand } from './g.js';
import { raycast, losClear, losDist, MASK_ALL } from './physics.js';
import { audio } from './audio.js';
import { makeRing } from './fx.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _end = new THREE.Vector3();
export const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* unsupported */ } };

function segDist(p, a, b) {
  _a.subVectors(b, a); const l2 = _a.lengthSq(); if (l2 < 1e-6) return p.distanceTo(a);
  const t = Math.max(0, Math.min(1, _b.subVectors(p, a).dot(_a) / l2));
  return _b.copy(a).addScaledVector(_a, t).distanceTo(p);
}

let lastWhiz = 0;
export function fireBullet({ origin, dir, team, dmg, chunkDmg, muzzle }) {
  const pred = (col) => { const i = G.colliderInfo.get(col.handle); return !(i && i.type === 'char' && (i.ch.team === team || i.ch.dead)); };
  const hit = raycast(origin, dir, 90, MASK_ALL, pred);
  _end.copy(origin).addScaledVector(dir, hit ? hit.t : 90);
  G.fx.tracers.fire(muzzle || origin, _end, team === 'player' ? 0xfff2c0 : 0xff5a30, team === 'player' ? 0.055 : 0.045);
  let hitChar = false;
  if (hit) {
    const info = hit.info, vol = team === 'player' ? 1 : 0.6;
    if (info.type === 'char') { hitChar = true; info.ch.owner.takeHit(dmg, hit.point, dir, info.upper && hit.point.y > info.ch.pos.y + 1.54); }
    else if (info.type === 'chunk') { G.chunks.damage(info.chunk, chunkDmg, hit.point, dir, hit.normal); audio.impact(info.chunk.mat === 'glass' ? 'metal' : info.chunk.mat, vol); }
    else if (info.type === 'prop') { G.props.damage(info.prop, dmg, hit.point, dir, hit.normal); audio.impact(info.prop.mat, vol); }
    else if (info.type === 'veh') { info.veh.onHit(info.part, dmg, hit.point, dir, hit.normal, team); audio.impact('metal', vol); }
    else if (info.type === 'ragdoll') {
      info.part.body.applyImpulseAtPoint({ x: dir.x * 20, y: dir.y * 20 + 3, z: dir.z * 20 }, hit.point, true);
      G.fx.blood(hit.point, dir); audio.impact('flesh', 0.6);
    } else { G.fx.impact(hit.point, hit.normal, info.mat === 'metal' ? 'metal' : 'concrete', info.mat === 'asphalt' ? 0x4a4a4c : 0x7d7a74); audio.impact(info.mat === 'metal' ? 'metal' : 'concrete', vol * 0.7); }
  }
  if (team === 'player') {
    for (const e of G.enemies) if (!e.dead && e.state !== 'wait' && segDist(e.ch.chest(_c), origin, _end) < 1.5) e.suppress = Math.min(1.6, e.suppress + 0.45);
  } else if (!hitChar && G.player && !G.player.dead && segDist(G.player.ch.chest(_c), origin, _end) < 1.3 && G.time - lastWhiz > 0.12) { lastWhiz = G.time; audio.whiz(); }
  return hit;
}

// choose where a character steps to shoot from a cover slot
export function findPeek(slot, target, out) {
  out.set(0, 0, 0); if (!slot.cover) return out;
  const side = _c.set(-slot.normal.z, 0, slot.normal.x).multiplyScalar(0.9).clone();
  const cands = slot.cover.tall ? [side, side.clone().negate()] : [new THREE.Vector3(), side, side.clone().negate()];
  let best = -1;
  for (const c of cands) {
    if (c.lengthSq() > 0 && G.nav.blocked(slot.pos.x + c.x, slot.pos.z + c.z)) continue;
    _a.copy(slot.pos).add(c); _a.y = 1.5;
    const d = losDist(_a, target); const sc = d === Infinity ? 1e6 : d;
    if (sc > best + 0.5) { best = sc; out.copy(c); }
    if (d === Infinity) break;
  }
  return out;
}

// pick the visible part of a target: chest first, then head
export function smartAim(from, targetCh, out) {
  targetCh.chest(out); if (losClear(from, out)) return out;
  targetCh.head(_b); if (losClear(from, _b)) return out.copy(_b);
  return out;
}

export function explode(pos, radius, dmg, power, chunkMul = 0.6) {
  G.fx.explosion(pos, radius); audio.explosion(); G.hitstop(0.06, 0.1); vibrate(60); G.onExplode?.(pos, radius, dmg);
  const src = _a.copy(pos); src.y = Math.max(0.4, src.y); const srcC = src.clone();
  G.world.bodies.forEach((b) => {
    if (!b.isDynamic()) return; const t = b.translation();
    const dx = t.x - srcC.x, dy = t.y - srcC.y, dz = t.z - srcC.z, d = Math.hypot(dx, dy, dz); if (d > radius * 1.25) return;
    const f = 1 - d / (radius * 1.25), m = b.mass(), k = power * f * m / Math.max(d, 0.4);
    b.applyImpulse({ x: dx * k, y: (dy + 0.7 * Math.max(d, 0.4)) * k, z: dz * k }, true);
    b.applyTorqueImpulse({ x: rand(-1, 1) * m * f, y: rand(-1, 1) * m * f, z: rand(-1, 1) * m * f }, true);
  });
  const dir = new THREE.Vector3();
  for (const cv of G.covers) {
    if (cv.jamb) continue; const f0 = cv.fp; if (srcC.x < f0.minX - radius || srcC.x > f0.maxX + radius || srcC.z < f0.minZ - radius || srcC.z > f0.maxZ + radius) continue;
    for (const ch of cv.chunks) {
      if (ch.gone || !ch.fixed) continue; const d = ch.pos.distanceTo(srcC); if (d > radius) continue;
      const f = 1 - d / radius; ch.hp -= dmg * f * chunkMul; if (ch.hp > 0) continue;
      dir.subVectors(ch.pos, srcC).normalize();
      if (ch.layers > 1) { G.chunks.recede(ch, dir); continue; }
      if (Math.random() < 0.3) G.chunks.breakOff(ch, { x: dir.x * power * f * 1.4 + rand(-1, 1), y: (dir.y + 0.6) * power * f * 1.2, z: dir.z * power * f * 1.4 + rand(-1, 1) });
      else G.chunks.pulverize(ch, dir);
    }
  }
  for (const p of G.props.list) if (!p.gone && p.explosive && p.fuse < 0 && p.mesh.position.distanceTo(srcC) < radius) p.fuse = rand(0.1, 0.35);
  const who = [G.player, ...G.enemies];
  for (const o of who) {
    if (!o || o.dead || o.state === 'wait') continue; const c = o.ch.chest(_b).clone(); const d = c.distanceTo(srcC); if (d > radius) continue;
    const f = 1 - d / radius, clear = losClear(srcC, c);
    dir.subVectors(c, srcC).normalize(); const vel = dir.clone().multiplyScalar(power * f * 0.75); vel.y += 2.5 * f;
    o.takeHit(dmg * f * (clear ? 1 : 0.35), c, dir, false, { explosion: true, vel });
  }
}

export function throwGrenade(from, target, team) {
  const d = Math.hypot(target.x - from.x, target.z - from.z), T = Math.max(0.75, Math.min(1.35, d / 11));
  const p = G.props.add('nade', from.x, from.y, from.z);
  p.body.setLinvel({ x: (target.x - from.x) / T, y: (0.1 - from.y) / T + 0.5 * 13 * T, z: (target.z - from.z) / T }, true);
  p.body.setAngvel({ x: rand(-8, 8), y: rand(-8, 8), z: rand(-8, 8) }, true);
  const ring = makeRing(team === 'player' ? 0xffb040 : 0xff2a1a, 8.4); G.scene.add(ring);
  G.grenades.push({ p, fuse: team === 'player' ? 1.7 : 2.3, team, ring });
}

export function updateGrenades(dt) {
  let w = 0;
  for (const g of G.grenades) {
    g.fuse -= dt; const t = g.p.body.translation();
    g.ring.position.set(t.x, 0.05, t.z); const pulse = 0.5 + 0.5 * Math.sin(G.time * 22);
    g.ring.material.opacity = 0.35 + pulse * 0.5; g.p.mesh.material.emissiveIntensity = pulse * 4;
    if (g.fuse <= 0) {
      const pos = new THREE.Vector3(t.x, t.y, t.z); G.props.remove(g.p); G.scene.remove(g.ring);
      explode(pos, 4.2, g.team === 'player' ? 170 : 90, 8.5, g.team === 'player' ? 0.6 : 0.5);
    } else G.grenades[w++] = g;
  }
  G.grenades.length = w;
}
