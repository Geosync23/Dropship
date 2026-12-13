import * as THREE from 'three';
import { G, GROUP, groups, rand, clamp, lerp, damp } from './g.js';
import { RAPIER } from './physics.js';
import { audio } from './audio.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const M = (c, r = 0.6, m = 0.4, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: Math.min(m, 0.25), ...extra });
function bx(parent, mat, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// box tapering along +x from (h1,w1) to (h2,w2)
function frustum(len, h1, w1, h2, w2, yShift = 0) {
  const g = new THREE.BoxGeometry(len, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const far = p.getX(i) > 0; p.setY(i, p.getY(i) * (far ? h2 : h1) + (far ? yShift : 0)); p.setZ(i, p.getZ(i) * (far ? w2 : w1)); }
  g.computeVertexNormals(); return g;
}
function label(text, w, h, fg = '#d8d8d2', bg = null) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256 * h / w; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = fg; x.font = `bold ${c.height * 0.72}px Arial Narrow, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height / 2);
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 60; i++) { x.fillRect(Math.random() * c.width, Math.random() * c.height, 6, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
}
const ease = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

// ====================== DROPSHIP ======================
const ROPE_N = 12;
export class Dropship {
  constructor(quick, hover, start) {
    const g = this.g = new THREE.Group(); G.scene.add(g); this.side = 1;
    const hull = M(0x56606d, 0.5, 0.55), dark = M(0x23272d, 0.6, 0.5), stripe = M(0xd9641a, 0.6, 0.3), glass = M(0x070d12, 0.12, 0.9);
    const glow = M(0x0a1a22, 0.4, 0.2, { emissive: 0x4fc8ff, emissiveIntensity: 3 }), red = M(0x220000, 0.5, 0, { emissive: 0xff2010, emissiveIntensity: 1.2 });
    bx(g, hull, 5.4, 1.9, 2.6); bx(g, dark, 4.2, 0.4, 1.6, -0.2, 1.1, 0); bx(g, stripe, 5.42, 0.12, 2.62, 0, -0.5, 0); bx(g, dark, 5.0, 0.2, 2.0, 0, -1.02, 0);
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; g.add(m); return m; };
    add(frustum(2.8, 1.9, 2.6, 0.7, 1.1, -0.4), hull, 4.1, 0, 0);
    add(frustum(1.9, 0.9, 1.8, 0.25, 0.9, -0.3), glass, 3.3, 1.05, 0);
    add(frustum(2.8, 1.9, 2.6, 0.7, 0.9, 0.45), hull, -4.1, 0, 0, Math.PI);
    for (const s of [-1, 1]) { const f = bx(g, hull, 1.5, 1.5, 0.1, -4.9, 1.2, s * 0.55); f.rotation.x = s * 0.35; f.rotation.z = 0.35; bx(g, stripe, 0.5, 0.12, 0.12, -5.2, 1.75, s * 0.8); }
    bx(g, glow, 0.12, 0.45, 0.6, -5.5, 0.45, 0);
    // four vertical ducted turbines
    this.fans = [];
    const shroud = new THREE.CylinderGeometry(1.28, 1.16, 0.95, 22, 1, true), lip = new THREE.TorusGeometry(1.28, 0.09, 8, 26).rotateX(Math.PI / 2), lip2 = new THREE.TorusGeometry(1.14, 0.05, 6, 26).rotateX(Math.PI / 2);
    const shroudMat = M(0x4a535f, 0.45, 0.6, { side: THREE.DoubleSide }), cone = new THREE.CylinderGeometry(1.0, 1.7, 2.6, 16, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0x6fc4ff, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const blur = new THREE.MeshBasicMaterial({ color: 0x0c0e11, transparent: true, opacity: 0.55, depthWrite: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const d = new THREE.Group(); d.position.set(sx * 2.95, 0.4, sz * 3.3); g.add(d);
      const sh = new THREE.Mesh(shroud, shroudMat); sh.castShadow = true; d.add(sh);
      const l1 = new THREE.Mesh(lip, hull); l1.position.y = 0.47; l1.castShadow = true; d.add(l1); const l2 = new THREE.Mesh(lip2, glow); l2.position.y = -0.47; d.add(l2);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.7, 12), dark); d.add(hub);
      for (let i = 0; i < 3; i++) { const s = bx(d, dark, 2.4, 0.07, 0.1, 0, 0.3, 0); s.rotation.y = i * Math.PI / 3; }
      const fan = new THREE.Group(); d.add(fan); this.fans.push(fan);
      for (let i = 0; i < 9; i++) { const p = new THREE.Group(); p.rotation.y = i * Math.PI * 2 / 9; const b = bx(p, dark, 0.95, 0.03, 0.28, 0.68, 0, 0); b.rotation.x = 0.5; fan.add(p); }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.12, 20).rotateX(-Math.PI / 2), blur); disc.position.y = 0.05; d.add(disc);
      const c = new THREE.Mesh(cone, coneMat); c.position.y = -1.75; d.add(c);
      bx(g, hull, 1.0, 0.28, 2.1, sx * 2.95, 0.4, sz * 2.0); bx(g, dark, 0.5, 0.5, 0.5, sx * 2.95, 0.4, sz * 1.5);
      bx(d, sz > 0 ? M(0, 0.5, 0, { emissive: 0x20ff40, emissiveIntensity: 3 }) : red, 0.12, 0.12, 0.12, 0, 0.3, sz * 1.36);
    }
    // bay doors + rope booms
    this.doors = [];
    for (const s of [-1, 1]) {
      const inner = bx(g, red, 2.6, 1.5, 0.04, 0, 0, s * 1.3); inner.castShadow = false;
      const piv = new THREE.Group(); piv.position.set(0, 0.76, s * 1.33); g.add(piv); bx(piv, hull, 2.66, 1.52, 0.07, 0, -0.76, 0); bx(piv, stripe, 2.66, 0.14, 0.08, 0, -1.3, 0);
      this.doors.push({ piv, s });
      bx(g, dark, 2.5, 0.08, 0.08, 0, 1.02, s * 1.9); for (const x of [-1.15, 1.15]) bx(g, dark, 0.08, 0.08, 0.7, x, 1.02, s * 1.6);
      bx(g, dark, 2.7, 0.07, 0.55, 0, -0.97, s * 1.55);
      const lb = label('DS-07', 1.3, 0.45); lb.position.set(-2.0, 0.25, s * 1.305); lb.rotation.y = s > 0 ? 0 : Math.PI; g.add(lb);
      bx(g, dark, 3.4, 0.09, 0.14, 0.4, -1.35, s * 0.85); for (const x of [-0.8, 1.6]) bx(g, dark, 0.09, 0.35, 0.09, x, -1.2, s * 0.85);
    }
    this.strobe = bx(g, M(0, 0.5, 0, { emissive: 0xffffff, emissiveIntensity: 0 }), 0.14, 0.14, 0.14, -1.5, 1.4, 0);
    // fake searchlight pool on the ground
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0xbfd8ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.pool.position.y = 0.06; this.pool.scale.set(11, 1, 11); G.scene.add(this.pool);
    // ropes: verlet chains drawn as instanced segments
    this.anchors = []; for (const s of [1, -1]) for (const ax of [-0.9, 0, 0.9]) this.anchors.push(new THREE.Vector3(ax, 0.98, s * 1.9));
    this.ropes = this.anchors.map(() => ({ p: Array.from({ length: ROPE_N }, () => new THREE.Vector3()), q: Array.from({ length: ROPE_N }, () => new THREE.Vector3()), init: false }));
    this.ropeMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 5), M(0x14130f, 0.9, 0), 6 * (ROPE_N - 1));
    this.ropeMesh.frustumCulled = false; this.ropeMesh.castShadow = true; G.scene.add(this.ropeMesh);
    this.hover = hover || new THREE.Vector3(-22, 9.6, 0); this.start = start || new THREE.Vector3(-88, 30, -16);
    this.state = 'approach'; this.t = 0; this.dur = quick ? 3.2 : 8; this.door = 0; this.doorT = 0; this.rope = 0; this.ropeT = 0; this.gone = false;
    this.vel = new THREE.Vector3(); this.yawV = 0; this.prog = 0;
    g.position.copy(this.start); this.update(0);
  }
  doorPoint(out) { return this.g.localToWorld(out.set(0, -0.93, 1.55 * this.side)); }
  ropeIndex() { return this.side > 0 ? 1 : 4; }
  dispose() { this.gone = true; G.scene.remove(this.g, this.pool, this.ropeMesh); audio.loop('rotor', 0); }
  anchor(i, out) { return this.g.localToWorld(out.copy(this.anchors[i])); }
  leave() { if (this.state === 'hover') { this.state = 'leave'; this.t = 0; } }
  update(dt) {
    if (this.gone) return; const g = this.g; this.t += dt;
    for (const f of this.fans) f.rotation.y += dt * 38;
    this.strobe.material.emissiveIntensity = (G.time % 1.1) < 0.07 ? 12 : 0;
    if (this.state === 'approach') {
      const u = this.t / this.dur, e = ease(u); this.prog = u;
      g.position.lerpVectors(this.start, this.hover, e); g.position.y += Math.sin(u * Math.PI) * 2;
      g.rotation.z = lerp(-0.16, 0.2, smooth(u * 1.2)) * (1 - smooth((u - 0.8) / 0.2)); g.rotation.x = Math.sin(u * 5) * 0.06 * (1 - u); g.rotation.y = (1 - e) * -0.25;
      if (u >= 1) { this.state = 'hover'; this.t = 0; }
    } else if (this.state === 'hover') {
      this.prog = 1; const t = G.time;
      g.position.set(this.hover.x + Math.sin(t * 0.7) * 0.15, this.hover.y + Math.sin(t * 1.3) * 0.12, this.hover.z + Math.cos(t * 0.9) * 0.12);
      g.rotation.set(Math.sin(t * 1.1) * 0.015, 0, Math.sin(t * 0.8) * 0.012);
    } else if (this.state === 'leave') {
      this.ropeT = 0; if (this.t > 1.3) this.doorT = 0;
      if (this.t > 2.2) {
        const k = this.t - 2.2; this.vel.y = Math.min(7, this.vel.y + dt * 4); this.yawV = Math.min(0.55, this.yawV + dt * 0.25);
        g.rotation.y += this.yawV * dt; const sp = Math.min(26, k * k * 2.2);
        g.position.x += Math.cos(g.rotation.y) * sp * dt; g.position.z -= Math.sin(g.rotation.y) * sp * dt; g.position.y += this.vel.y * dt;
        g.rotation.z = damp(g.rotation.z, -0.2, 1.5, dt); g.rotation.x = damp(g.rotation.x, -0.25, 1, dt);
        if (this.t > 12) { this.dispose(); return; }
      }
    }
    this.door = damp(this.door, this.doorT, 5, dt); this.rope += clamp(this.ropeT - this.rope, -dt * 0.9, dt * 0.75);
    for (const d of this.doors) d.piv.rotation.x = -d.s * this.door * 1.85;
    g.updateMatrixWorld(true);
    const alt = g.position.y, near = clamp(1 - (alt - 7) / 18, 0, 1);
    this.pool.position.x = g.position.x; this.pool.position.z = g.position.z; this.pool.material.opacity = 0.13 * near;
    audio.loop('rotor', clamp(1.15 - g.position.distanceTo(G.camera.position) / 110, 0, 1) * 0.55);
    // rotor wash: dust ring + shove loose bodies
    if (near > 0.05 && dt > 0) {
      const n = Math.random() < near * 0.9 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = rand(6.28), r = rand(2.5, 7), s = rand(4, 9) * near, sh = rand(0.5, 0.62);
        G.fx.smoke.spawn(g.position.x + Math.cos(a) * r, 0.2, g.position.z + Math.sin(a) * r, Math.cos(a) * s, rand(0.3, 1.6), Math.sin(a) * s, rand(1, 2.2), 1.0, rand(2.4, 4.2), sh, sh * 0.94, sh * 0.82, 0.2 * near, -0.1, 1.1);
      }
      if (Math.random() < 0.25 * near) { const a = rand(6.28), r = rand(1, 6); _v.set(g.position.x + Math.cos(a) * r, 0.1, g.position.z + Math.sin(a) * r); _v2.set(Math.cos(a) * 5, rand(2, 5), Math.sin(a) * 5); G.fx.bits.spawn(_v, _v2, 0.16, _c.set(Math.random() < 0.5 ? 0xb9b3a2 : 0x6d6a60), 4, 0.25, true); }
      const push = (b) => { const t = b.translation(), dx = t.x - g.position.x, dz = t.z - g.position.z, d = Math.hypot(dx, dz); if (d > 9 || d < 0.1) return; const m = Math.min(b.mass(), 12), k = near * (1 - d / 9) * 16 * dt * m / d; b.applyImpulse({ x: dx * k, y: 0.15 * k * d, z: dz * k }, true); };
      for (const p of G.props.list) if (!p.gone) push(p.body);
      for (const c of G.chunks.dyn) if (!c.gone) push(c.body);
    }
    this.updateRopes(dt, near);
  }
  updateRopes(dt, wash) {
    const g = this.g; let k = 0;
    for (let r = 0; r < 6; r++) {
      const R = this.ropes[r]; this.anchor(r, _a);
      const len = Math.max(0.001, (_a.y - 0.15) * this.rope), seg = len / (ROPE_N - 1);
      if (!R.init) { for (let i = 0; i < ROPE_N; i++) { R.p[i].copy(_a); R.q[i].copy(_a); } R.init = true; }
      const sdt = Math.min(dt, 0.033);
      for (let i = 1; i < ROPE_N; i++) {
        const p = R.p[i], q = R.q[i]; _v.subVectors(p, q).multiplyScalar(0.985); q.copy(p);
        const dx = p.x - g.position.x, dz = p.z - g.position.z, d = Math.hypot(dx, dz) + 0.01;
        p.add(_v); p.y -= 22 * sdt * sdt; const w = wash * 9 * sdt * sdt * (0.6 + 0.6 * Math.sin(G.time * 7 + r * 2 + i * 0.5));
        p.x += dx / d * w; p.z += dz / d * w;
      }
      R.p[0].copy(_a);
      for (let it = 0; it < 6; it++) for (let i = 1; i < ROPE_N; i++) {
        const a = R.p[i - 1], b = R.p[i]; _v.subVectors(b, a); const d = _v.length() || 1e-5, diff = (d - seg) / d;
        if (i === 1) b.addScaledVector(_v, -diff); else { a.addScaledVector(_v, diff * 0.5); b.addScaledVector(_v, -diff * 0.5); }
        if (b.y < 0.04) b.y = 0.04;
      }
      const vis = this.rope > 0.02;
      for (let i = 1; i < ROPE_N; i++) {
        const a = R.p[i - 1], b = R.p[i]; _v.subVectors(b, a); const d = _v.length();
        if (!vis || d < 1e-4) { this.ropeMesh.setMatrixAt(k++, _zero); continue; }
        _q.setFromUnitVectors(_Y, _v.multiplyScalar(1 / d)); _v2.addVectors(a, b).multiplyScalar(0.5);
        _m.compose(_v2, _q, _s.set(1, d, 1)); this.ropeMesh.setMatrixAt(k++, _m);
      }
    }
    this.ropeMesh.instanceMatrix.needsUpdate = true;
  }
}
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _Y = new THREE.Vector3(0, 1, 0), _zero = new THREE.Matrix4().makeScale(0, 0, 0);

// ====================== ENEMY APC ======================
export class APC {
  constructor(stopX, z) {
    const g = this.g = new THREE.Group(); G.scene.add(g); this.z = z; this.stopX = stopX; this.startX = 46;
    const hull = M(0x33382f, 0.75, 0.3), dark = M(0x16170f, 0.8, 0.3), haz = M(0xb58a1c, 0.7, 0.2), tire = M(0x0f0f0f, 0.95, 0);
    const lamp = M(0x111111, 0.4, 0, { emissive: 0xffe2a0, emissiveIntensity: 4 }), red = M(0x220000, 0.5, 0, { emissive: 0xff2010, emissiveIntensity: 1.5 });
    this.body = new THREE.Group(); g.add(this.body); const b = this.body;
    bx(b, hull, 5.0, 1.5, 2.7, 0.5, 1.5, 0); bx(b, dark, 6.3, 0.55, 2.3, 0, 0.8, 0);
    const nose = new THREE.Mesh(frustum(1.7, 1.5, 2.7, 0.75, 2.4, -0.3), hull); nose.rotation.y = Math.PI; nose.position.set(-2.85, 1.5, 0); nose.castShadow = true; b.add(nose);
    bx(b, M(0x05080a, 0.2, 0.8, { emissive: 0x334455, emissiveIntensity: 0.4 }), 0.6, 0.32, 2.2, -2.35, 1.95, 0);
    bx(b, hull, 1.4, 0.4, 1.4, 0.4, 2.45, 0); bx(b, dark, 0.5, 0.14, 0.5, 0.4, 2.7, 0); bx(b, dark, 0.04, 1.3, 0.04, 2.4, 2.9, 1.0);
    for (const s of [-1, 1]) { bx(b, lamp, 0.08, 0.16, 0.3, -3.7, 1.2, s * 0.85); bx(b, haz, 2.2, 0.16, 0.04, 1.2, 1.2, s * 1.36); bx(b, dark, 4.4, 0.3, 0.3, 0.4, 0.95, s * 1.35);
      const lb = label('K-9', 0.9, 0.45, '#c9c4b0'); lb.position.set(-0.8, 1.75, s * 1.36); lb.rotation.y = s > 0 ? 0 : Math.PI; b.add(lb); }
    bx(b, red, 0.04, 1.4, 2.1, 2.98, 1.5, 0).castShadow = false;
    this.ramp = new THREE.Group(); this.ramp.position.set(3.03, 0.78, 0); b.add(this.ramp); bx(this.ramp, hull, 0.1, 1.5, 2.2, 0, 0.75, 0); bx(this.ramp, haz, 0.11, 0.2, 2.2, 0, 1.3, 0);
    this.wheels = []; const wg = new THREE.CylinderGeometry(0.62, 0.62, 0.46, 16).rotateX(Math.PI / 2);
    for (const x of [-2.3, 0, 2.3]) for (const s of [-1, 1]) { const w = new THREE.Mesh(wg, tire); w.position.set(x, 0.62, s * 1.3); w.castShadow = true; g.add(w); bx(w, dark, 0.5, 0.5, 0.48); this.wheels.push(w); }
    this.rb = G.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.startX, 0, z));
    const col = G.world.createCollider(RAPIER.ColliderDesc.cuboid(3.4, 1.15, 1.42).setTranslation(-0.2, 1.3, 0).setCollisionGroups(groups(GROUP.WORLD, 0xffff)), this.rb);
    G.colliderInfo.set(col.handle, { type: 'world', mat: 'metal' });
    this.state = 'drive'; this.t = 0; this.open = 0; this.x = this.startX; g.position.set(this.x, 0, z);
  }
  update(dt) {
    const g = this.g; this.t += dt;
    if (this.state === 'drive') {
      const dur = 4.6, u = this.t / dur, nx = lerp(this.startX, this.stopX, ease(u)), v = (this.x - nx) / Math.max(dt, 1e-4);
      for (const w of this.wheels) w.rotation.z += (this.x - nx) / 0.62;
      this.x = nx; g.position.x = nx; this.rb.setNextKinematicTranslation({ x: nx, y: 0, z: this.z });
      this.body.rotation.z = Math.sin(clamp((u - 0.55) / 0.45, 0, 1) * Math.PI) * 0.05; this.body.position.y = Math.sin(this.t * 22) * 0.012 * (1 - u);
      audio.loop('engine', clamp(1 - u * 0.6, 0, 1) * 0.5 * clamp(1.3 - Math.abs(nx) / 40, 0, 1));
      if (v > 2 && Math.random() < 0.7) for (const s of [-1, 1]) { const sh = rand(0.45, 0.58); G.fx.smoke.spawn(nx + 2.5, 0.2, this.z + s * 1.3, rand(1, 3), rand(0.3, 1), rand(-0.6, 0.6), rand(0.7, 1.4), 0.5, rand(1.2, 2.2), sh, sh * 0.95, sh * 0.85, 0.22, -0.1, 1.5); }
      if (u >= 1) { this.state = 'open'; this.t = 0; audio.clunk(); audio.loop('engine', 0.08); G.fx.shake(0.15); this.onStop?.(); }
    } else if (this.state === 'open') {
      this.open = damp(this.open, 1, 6, dt); this.ramp.rotation.z = -this.open * 1.32; this.body.rotation.z = damp(this.body.rotation.z, 0, 4, dt);
      if (this.t > 20) audio.loop('engine', 0);
    }
  }
}
