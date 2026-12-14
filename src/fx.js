import * as THREE from 'three';
import { G, rand } from './g.js';

const VERT = `
attribute vec3 offset; attribute float size; attribute vec4 color; attribute vec2 corner;
varying vec2 vUv; varying vec4 vColor;
void main(){ vUv = corner; vColor = color;
  vec4 mv = modelViewMatrix * vec4(offset, 1.0);
  mv.xy += corner * size;
  gl_Position = projectionMatrix * mv; }`;
const FRAG = `
varying vec2 vUv; varying vec4 vColor;
void main(){ float d = length(vUv) * 2.0; float a = smoothstep(1.0, 0.15, d) * vColor.a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

class Billboards {
  constructor(cap, additive) {
    this.cap = cap; this.i = 0;
    const g = new THREE.InstancedBufferGeometry();
    // the quad's real corners live in 'corner'; 'position' is degenerate so depth/normal pre-passes (contact shadows) draw nothing for particles
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute([-.5, -.5, .5, -.5, .5, .5, -.5, .5], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.off = new Float32Array(cap * 3); this.sz = new Float32Array(cap); this.col = new Float32Array(cap * 4);
    this.aOff = new THREE.InstancedBufferAttribute(this.off, 3).setUsage(THREE.DynamicDrawUsage);
    this.aSz = new THREE.InstancedBufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('offset', this.aOff); g.setAttribute('size', this.aSz); g.setAttribute('color', this.aCol);
    g.instanceCount = cap;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 11 : 10;
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.s0 = new Float32Array(cap); this.s1 = new Float32Array(cap); this.a0 = new Float32Array(cap);
    this.grav = new Float32Array(cap); this.drag = new Float32Array(cap);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = 1) {
    const i = this.i; this.i = (i + 1) % this.cap;
    this.off[i * 3] = x; this.off[i * 3 + 1] = y; this.off[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
    this.grav[i] = grav; this.drag[i] = drag; this.sz[i] = s0;
  }
  update(dt) {
    const { off, vel, life, max, cap } = this;
    for (let i = 0; i < cap; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { this.sz[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      const t = 1 - life[i] / max[i], k = Math.exp(-this.drag[i] * dt), j = i * 3;
      vel[j] *= k; vel[j + 1] = vel[j + 1] * k - this.grav[i] * dt; vel[j + 2] *= k;
      off[j] += vel[j] * dt; off[j + 1] += vel[j + 1] * dt; off[j + 2] += vel[j + 2] * dt;
      if (off[j + 1] < 0.03 && this.grav[i] > 0) { off[j + 1] = 0.03; vel[j + 1] *= -0.35; }
      this.sz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - (1 - t) * (1 - t));
      this.col[i * 4 + 3] = this.a0[i] * Math.min(1, t * 10) * (1 - t);
    }
    this.aOff.needsUpdate = this.aSz.needsUpdate = this.aCol.needsUpdate = true;
  }
}

// Small tumbling debris cubes: cheap ballistic sim, bounce on ground.
class Bits {
  constructor(cap) {
    this.cap = cap; this.i = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 }), cap);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    this.p = []; const m = new THREE.Matrix4().makeScale(0, 0, 0), c = new THREE.Color();
    for (let i = 0; i < cap; i++) {
      this.p.push({ life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), s: new THREE.Vector3(), rest: false, grav: 1, bounce: 0.35 });
      this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, c);
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3();
  }
  spawn(pos, vel, size, color, life = 4, grav = 1, flat = false) {
    const i = this.i; this.i = (i + 1) % this.cap; const b = this.p[i];
    b.life = life; b.max = life; b.pos.copy(pos); b.vel.copy(vel); b.rest = false; b.grav = grav;
    b.s.set(size * rand(0.6, 1.4), flat ? size * 0.08 : size * rand(0.5, 1.2), size * rand(0.6, 1.4));
    b.rot.set(rand(6), rand(6), rand(6)); b.spin.set(rand(-14, 14), rand(-14, 14), rand(-14, 14));
    b.bounce = flat ? 0.1 : 0.38;
    this.mesh.setColorAt(i, color); this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.cap; i++) {
      const b = this.p[i]; if (b.life <= 0) continue; any = true;
      b.life -= dt;
      if (!b.rest) {
        b.vel.y -= 16 * b.grav * dt;
        if (b.grav < 0.5) { b.vel.x *= 1 - 1.5 * dt; b.vel.z *= 1 - 1.5 * dt; b.vel.y = Math.max(b.vel.y, -1.5); }
        b.pos.addScaledVector(b.vel, dt);
        b.rot.x += b.spin.x * dt; b.rot.y += b.spin.y * dt; b.rot.z += b.spin.z * dt;
        if (b.pos.y < b.s.y * 0.5 + 0.01) {
          b.pos.y = b.s.y * 0.5 + 0.01;
          if (Math.abs(b.vel.y) < 1.2) { b.rest = true; b.rot.x = 0; b.rot.z = 0; }
          else { b.vel.y *= -b.bounce; b.vel.x *= 0.6; b.vel.z *= 0.6; b.spin.multiplyScalar(0.6); }
        }
      }
      const k = b.life <= 0 ? 0 : Math.min(1, b.life * 2);
      this._s.copy(b.s).multiplyScalar(k); this._q.setFromEuler(b.rot);
      this._m.compose(b.pos, this._q, this._s); this.mesh.setMatrixAt(i, this._m);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

class Tracers {
  constructor(n) {
    this.pool = []; this.i = 0;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
      m.visible = false; m.frustumCulled = false;
      this.pool.push({ m, a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0, t: 0, on: false });
    }
  }
  fire(a, b, color, width = 0.05) {
    const p = this.pool[this.i]; this.i = (this.i + 1) % this.pool.length;
    p.a.copy(a); p.d.subVectors(b, a); p.len = p.d.length(); if (p.len < 0.01) return; p.d.multiplyScalar(1 / p.len);
    p.t = 0; p.on = true; p.w = width; p.m.material.color.setHex(color); p.m.visible = true;
    p.m.quaternion.setFromUnitVectors(_Z, p.d); this.place(p);
  }
  place(p) {
    const speed = 170, seg = 5.5;
    const head = Math.min(p.len, p.t * speed + 1.2), tail = Math.max(0, head - seg);
    const L = Math.max(0.01, head - tail);
    p.m.position.copy(p.a).addScaledVector(p.d, (head + tail) / 2); p.m.scale.set(p.w, p.w, L);
    if (p.t * speed - seg > p.len) { p.on = false; p.m.visible = false; }
  }
  update(dt) { for (const p of this.pool) if (p.on) { p.t += dt; this.place(p); } }
}
const _Z = new THREE.Vector3(0, 0, 1);

function radialTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.55, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  // ragged edge
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) { const a = rand(6.28), r = rand(48, 64); x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, rand(3, 9), 0, 6.3); x.fill(); }
  return new THREE.CanvasTexture(c);
}

let scorchTex, ringTex;
export class FX {
  constructor(scene) {
    this.smoke = new Billboards(900, false); this.glow = new Billboards(500, true);
    this.bits = new Bits(700); this.tracers = new Tracers(56);
    scene.add(this.smoke.mesh, this.glow.mesh, this.bits.mesh);
    for (const p of this.tracers.pool) scene.add(p.m);
    this.lights = [];
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffc070, 0, 14, 1.6); l.userData.decay = 20; scene.add(l); this.lights.push(l); }
    this.li = 0; this.trauma = 0;
    scorchTex ||= radialTex('rgba(8,7,6,0.85)', 'rgba(8,7,6,0)');
    this.decals = []; this.di = 0;
    const dg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.visible = false; m.renderOrder = 2; scene.add(m); this.decals.push(m);
    }
    this._c = new THREE.Color(); this._v = new THREE.Vector3(); this._p = new THREE.Vector3();
  }
  shake(a) { this.trauma = Math.min(1.2, this.trauma + a); }
  flash(pos, color, intensity, decay = 22, dist = 14) {
    const l = this.lights[this.li]; this.li = (this.li + 1) % this.lights.length;
    l.position.copy(pos); l.color.setHex(color); l.intensity = intensity; l.distance = dist; l.userData.decay = decay;
  }
  scorch(pos, size) {
    const m = this.decals[this.di]; this.di = (this.di + 1) % this.decals.length;
    m.position.set(pos.x, 0.025 + this.di * 0.001, pos.z); m.scale.set(size, 1, size); m.rotation.y = rand(6.28); m.visible = true; m.material.opacity = 1;
  }
  dust(pos, n, spread, speed, size, shade = 0.55, alpha = 0.35, life = 1.4) {
    for (let i = 0; i < n; i++) {
      const a = rand(6.28), s = rand(0.3, 1) * speed, sh = shade * rand(0.85, 1.1);
      this.smoke.spawn(pos.x + rand(-spread, spread), pos.y + rand(0, spread * 0.5), pos.z + rand(-spread, spread),
        Math.cos(a) * s, rand(0.2, 0.9) * speed * 0.6, Math.sin(a) * s, life * rand(0.6, 1.3), size * 0.4, size * rand(1, 1.8),
        sh, sh * 0.94, sh * 0.84, alpha, -0.15, 1.6);
    }
  }
  sparks(pos, normal, n, speed = 9) {
    for (let i = 0; i < n; i++) {
      this._v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).addScaledVector(normal, 1.1).normalize().multiplyScalar(rand(0.3, 1) * speed);
      this.glow.spawn(pos.x, pos.y, pos.z, this._v.x, this._v.y, this._v.z, rand(0.12, 0.45), 0.09, 0.02, 1, 0.75, 0.3, 1, 14, 1.5);
    }
  }
  chips(pos, normal, n, color, speed = 5, size = 0.07) {
    for (let i = 0; i < n; i++) {
      this._v.set(rand(-1, 1), rand(-0.2, 1.3), rand(-1, 1)).addScaledVector(normal, 1.2).normalize().multiplyScalar(rand(0.3, 1) * speed);
      this._c.set(color).multiplyScalar(rand(0.7, 1.15));
      this.bits.spawn(pos, this._v, size, this._c, rand(2.5, 6));
    }
  }
  // bullet impact, by surface material
  impact(pos, normal, mat, color) {
    const metal = mat === 'metal';
    this.sparks(pos, normal, metal ? 9 : 3, metal ? 10 : 6);
    this.glow.spawn(pos.x, pos.y, pos.z, 0, 0, 0, 0.06, 0.5, 0.2, 1, 0.8, 0.5, 0.9);
    if (mat === 'flesh') return;
    const shade = mat === 'wood' ? 0.5 : mat === 'brick' ? 0.48 : 0.6;
    this._p.copy(pos).addScaledVector(normal, 0.08);
    for (let i = 0; i < (metal ? 2 : 4); i++) {
      const s = shade * rand(0.85, 1.1);
      this.smoke.spawn(this._p.x, this._p.y, this._p.z, normal.x * rand(0.5, 2.5) + rand(-0.6, 0.6), normal.y * rand(0.5, 2) + rand(0.2, 1), normal.z * rand(0.5, 2.5) + rand(-0.6, 0.6),
        rand(0.5, 1.1), 0.15, rand(0.6, 1.1), s, s * 0.95, s * 0.86, 0.4, -0.2, 2.2);
    }
    this.chips(this._p, normal, metal ? 2 : 6, color ?? 0x777777, 5.5, mat === 'wood' ? 0.06 : 0.055);
  }
  blood(pos, dir) {
    for (let i = 0; i < 5; i++) {
      this.smoke.spawn(pos.x, pos.y, pos.z, dir.x * rand(1, 4) + rand(-1, 1), dir.y * 2 + rand(0, 1.5), dir.z * rand(1, 4) + rand(-1, 1),
        rand(0.25, 0.5), 0.08, rand(0.3, 0.55), 0.35, 0.02, 0.02, 0.7, 4, 2);
    }
    this._c.set(0x5a0a0a);
    for (let i = 0; i < 4; i++) {
      this._v.copy(dir).multiplyScalar(rand(1, 4)).add(this._p.set(rand(-1, 1), rand(0.5, 2), rand(-1, 1)));
      this.bits.spawn(pos, this._v, 0.035, this._c, 3);
    }
  }
  muzzle(pos, dir, big = 1) {
    this.glow.spawn(pos.x, pos.y, pos.z, dir.x * 2, dir.y * 2, dir.z * 2, 0.05, 0.7 * big, 0.3, 1, 0.8, 0.45, 1);
    this.glow.spawn(pos.x + dir.x * 0.3, pos.y + dir.y * 0.3, pos.z + dir.z * 0.3, dir.x * 5, dir.y * 5, dir.z * 5, 0.06, 0.4 * big, 0.15, 1, 0.9, 0.6, 1);
    const s = 0.75;
    this.smoke.spawn(pos.x, pos.y, pos.z, dir.x * 1.5 + rand(-0.3, 0.3), 0.5, dir.z * 1.5 + rand(-0.3, 0.3), 0.5, 0.1, 0.5, s, s, s, 0.16, -0.3, 2);
    this.flash(pos, 0xffb060, 9 * big, 28, 9);
  }
  casing(pos, right) {
    this._v.copy(right).multiplyScalar(rand(1.5, 2.8)); this._v.y = rand(2, 3.4);
    this._c.set(0xc9a13b); this.bits.spawn(pos, this._v, 0.035, this._c, 5);
  }
  explosion(pos, radius) {
    const p = this._p.copy(pos); p.y = Math.max(p.y, 0.3);
    this.flash(p, 0xff9040, 60, 5, radius * 6);
    this.glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.12, radius * 0.8, radius * 2.6, 1, 0.9, 0.7, 1);
    for (let i = 0; i < 16; i++) {
      const a = rand(6.28), s = rand(1, 5);
      this.glow.spawn(p.x, p.y, p.z, Math.cos(a) * s, rand(1, 6), Math.sin(a) * s, rand(0.25, 0.55), radius * 0.35, radius * rand(0.5, 0.9), 1, rand(0.35, 0.6), 0.1, 0.9, -1, 2.5);
    }
    for (let i = 0; i < 22; i++) {
      const a = rand(6.28), s = rand(0.5, 4), g = rand(0.1, 0.28);
      this.smoke.spawn(p.x + Math.cos(a) * 0.4, p.y + rand(0.8), p.z + Math.sin(a) * 0.4, Math.cos(a) * s, rand(1.5, 5.5), Math.sin(a) * s,
        rand(1.6, 3.4), radius * 0.3, radius * rand(0.7, 1.2), g, g, g, 0.75, -0.5, 1.3);
    }
    // ground shock ring of dust
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.28 + rand(0.2), s = rand(5, 9);
      this.smoke.spawn(p.x, 0.15, p.z, Math.cos(a) * s, rand(0.2, 1), Math.sin(a) * s, rand(0.8, 1.5), 0.4, rand(1.2, 2), 0.56, 0.52, 0.46, 0.4, 0, 2.6);
    }
    this.sparks(p, _UP, 40, 17);
    this.chips(p, _UP, 26, 0x2a2826, 12, 0.09);
    this.scorch(p, radius * 1.5);
    this.shake(0.75);
  }
  update(dt, rdt) {
    this.smoke.update(dt); this.glow.update(dt); this.bits.update(dt); this.tracers.update(dt);
    for (const l of this.lights) if (l.intensity > 0) { l.intensity *= Math.exp(-l.userData.decay * dt); if (l.intensity < 0.05) l.intensity = 0; }
    this.trauma = Math.max(0, this.trauma - rdt * 1.9);
  }
}
const _UP = new THREE.Vector3(0, 1, 0);

export function ringTexture() {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 56, 0, 6.3); x.stroke();
  x.globalAlpha = 0.18; x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 56, 0, 6.3); x.fill();
  return (ringTex = new THREE.CanvasTexture(c));
}
export function makeRing(color, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: ringTexture(), color, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  m.scale.set(size, 1, size); m.renderOrder = 3; m.position.y = 0.04; return m;
}
