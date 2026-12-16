import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { G, GROUP, groups } from './g.js';

export { RAPIER };
export async function initPhysics() { await RAPIER.init(); }

export function createWorld() {
  if (G.world) { try { G.world.free(); } catch (e) { /* ignore */ } }
  G.world = new RAPIER.World({ x: 0, y: -13, z: 0 });
  G.colliderInfo = new Map();
  // ground slab + arena containment
  const ground = G.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1, 0));
  const c = G.world.createCollider(
    RAPIER.ColliderDesc.cuboid(700, 1, 700).setFriction(0.9).setCollisionGroups(groups(GROUP.WORLD, 0xffff)), ground);
  G.colliderInfo.set(c.handle, { type: 'world', mat: 'asphalt' });
  return G.world;
}

export function addStaticBox(x, y, z, hx, hy, hz, mat = 'concrete') {
  const b = G.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
  const c = G.world.createCollider(
    RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.8).setCollisionGroups(groups(GROUP.WORLD, 0xffff)), b);
  G.colliderInfo.set(c.handle, { type: 'world', mat });
  return b;
}

const _ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
export const MASK_SOLID = groups(0xffff, GROUP.WORLD | GROUP.CHUNK);
export const MASK_ALL = groups(0xffff, 0xffff);

// dir must be normalized
export function raycast(o, d, max, mask = MASK_ALL, predicate) {
  _ray.origin.x = o.x; _ray.origin.y = o.y; _ray.origin.z = o.z;
  _ray.dir.x = d.x; _ray.dir.y = d.y; _ray.dir.z = d.z;
  const hit = G.world.castRayAndGetNormal(_ray, max, true, undefined, mask, undefined, undefined, predicate);
  if (!hit) return null;
  const t = hit.timeOfImpact ?? hit.toi;
  return {
    t, collider: hit.collider, normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
    info: G.colliderInfo.get(hit.collider.handle) || { type: 'world', mat: 'concrete' },
    point: new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t),
  };
}

const _d = new THREE.Vector3();
// distance along a->b that is unobstructed by solid geometry (Infinity if fully clear)
export function losDist(a, b) {
  _d.subVectors(b, a); const len = _d.length(); if (len < 1e-4) return Infinity;
  _d.multiplyScalar(1 / len);
  const h = raycast(a, _d, len, MASK_SOLID);
  return h && h.t < len - 0.05 ? h.t : Infinity;
}
export const losClear = (a, b) => losDist(a, b) === Infinity;
// Sight, as opposed to a bullet's path: also stopped by smoke.
export function sightClear(a, b) {
  if (!losClear(a, b)) return false;
  for (const c of G.smokes || []) { if (c.r < 1.5) continue; const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / L2)), px = a.x + dx * t - c.x, pz = a.z + dz * t - c.z; if (px * px + pz * pz < c.r * c.r) return false; }
  return true;
}
