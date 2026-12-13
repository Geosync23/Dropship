import * as THREE from 'three';

// Simple grid A* with path smoothing.
export class Nav {
  constructor(minX, maxX, minZ, maxZ, cell = 0.5) {
    this.minX = minX; this.minZ = minZ; this.cell = cell;
    this.w = Math.ceil((maxX - minX) / cell); this.h = Math.ceil((maxZ - minZ) / cell);
    this.grid = new Uint8Array(this.w * this.h);
  }
  cx(x) { return Math.max(0, Math.min(this.w - 1, Math.floor((x - this.minX) / this.cell))); }
  cz(z) { return Math.max(0, Math.min(this.h - 1, Math.floor((z - this.minZ) / this.cell))); }
  wx(cx) { return this.minX + (cx + 0.5) * this.cell; }
  wz(cz) { return this.minZ + (cz + 0.5) * this.cell; }
  block(minX, maxX, minZ, maxZ, delta = 1) {
    const c = this.cell, x0 = Math.max(0, Math.ceil((minX - this.minX) / c - 0.5)), x1 = Math.min(this.w - 1, Math.floor((maxX - this.minX) / c - 0.5));
    const z0 = Math.max(0, Math.ceil((minZ - this.minZ) / c - 0.5)), z1 = Math.min(this.h - 1, Math.floor((maxZ - this.minZ) / c - 0.5));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const i = z * this.w + x; this.grid[i] = Math.max(0, this.grid[i] + delta);
    }
  }
  blockedCell(cx, cz) { return cx < 0 || cz < 0 || cx >= this.w || cz >= this.h || this.grid[cz * this.w + cx] > 0; }
  blocked(x, z) {
    const fx = (x - this.minX) / this.cell, fz = (z - this.minZ) / this.cell;
    return this.blockedCell(Math.floor(fx), Math.floor(fz));
  }
  nearestFree(cx, cz) {
    if (!this.blockedCell(cx, cz)) return [cx, cz];
    for (let r = 1; r < 14; r++) {
      let best = null, bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (!this.blockedCell(cx + dx, cz + dz)) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = [cx + dx, cz + dz]; } }
      }
      if (best) return best;
    }
    return [cx, cz];
  }
  lineFree(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (this.cell * 0.4));
    for (let i = 1; i < n; i++) { const t = i / n; if (this.blocked(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  findPath(from, to) {
    const tx = Math.max(this.minX + 0.3, Math.min(this.minX + this.w * this.cell - 0.3, to.x));
    const tz = Math.max(this.minZ + 0.3, Math.min(this.minZ + this.h * this.cell - 0.3, to.z));
    const [sx, sz] = this.nearestFree(this.cx(from.x), this.cz(from.z));
    const [gx, gz] = this.nearestFree(this.cx(tx), this.cz(tz));
    const goalExact = !this.blocked(tx, tz);
    const end = new THREE.Vector3(goalExact ? tx : this.wx(gx), 0, goalExact ? tz : this.wz(gz));
    if (!this.blocked(from.x, from.z) && this.lineFree(from.x, from.z, end.x, end.z)) return [end];
    const W = this.w, N = W * this.h;
    const g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = []; // [f, idx]
    const push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let p = 0; for (;;) { let l = p * 2 + 1, r = l + 1, m = p; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === p) break; [heap[p], heap[m]] = [heap[m], heap[p]]; p = m; } } return top; };
    const si = sz * W + sx, gi = gz * W + gx;
    g[si] = 0; push(0, si);
    let found = false;
    while (heap.length) {
      const [, i] = pop(); if (closed[i]) continue; closed[i] = 1;
      if (i === gi) { found = true; break; }
      const x = i % W, z = (i / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = x + dx, nz = z + dz; if (this.blockedCell(nx, nz)) continue;
        if (dx && dz && (this.blockedCell(x + dx, z) || this.blockedCell(x, z + dz))) continue;
        const ni = nz * W + nx; if (closed[ni]) continue;
        const ng = g[i] + (dx && dz ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; came[ni] = i; push(ng + Math.hypot(gx - nx, gz - nz), ni); }
      }
    }
    if (!found) return [end];
    const cells = []; for (let i = gi; i !== -1; i = came[i]) cells.push(i); cells.reverse();
    const pts = cells.map((i) => new THREE.Vector3(this.wx(i % W), 0, this.wz((i / W) | 0)));
    pts[pts.length - 1] = end;
    // string pulling
    const out = []; let ax = from.x, az = from.z, k = 0;
    if (this.blocked(ax, az)) { ax = pts[0].x; az = pts[0].z; out.push(pts[0]); }
    while (k < pts.length) {
      let far = k;
      for (let j = pts.length - 1; j > k; j--) if (this.lineFree(ax, az, pts[j].x, pts[j].z)) { far = j; break; }
      out.push(pts[far]); ax = pts[far].x; az = pts[far].z; k = far + 1;
    }
    return out;
  }
}
