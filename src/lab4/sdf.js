// Sculpted bodies: the figure is described as a signed distance field (blended volumes, like clay), then turned into
// one continuous mesh with surface nets. No visible joins between "parts", because there are no parts.
import * as THREE from 'three';

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// tapered capsule from A (radius ra) to B (radius rb)
export const cap = (x, y, z, a, b, ra, rb) => { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = x - a.x, py = y - a.y, pz = z - a.z; const l2 = bx * bx + by * by + bz * bz; let t = l2 > 1e-9 ? (px * bx + py * by + pz * bz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); };
// ellipsoid / rounded box in a bone's frame (e = inverse matrix elements of that frame)
const loc = (e, x, y, z, o) => { o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; };
const _l = [0, 0, 0];
export const ell = (x, y, z, e, c, r) => { loc(e, x, y, z, _l); const px = (_l[0] - c[0]) / r[0], py = (_l[1] - c[1]) / r[1], pz = (_l[2] - c[2]) / r[2], k0 = Math.sqrt(px * px + py * py + pz * pz), k1 = Math.sqrt(px * px / (r[0] * r[0]) + py * py / (r[1] * r[1]) + pz * pz / (r[2] * r[2])); return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1; };
export const rbox = (x, y, z, e, c, h, r) => { loc(e, x, y, z, _l); const qx = Math.abs(_l[0] - c[0]) - h[0] + r, qy = Math.abs(_l[1] - c[1]) - h[1] + r, qz = Math.abs(_l[2] - c[2]) - h[2] + r; const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0); return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r; };
// cheap 3D value noise for cloth wrinkles
const hsh = (i, j, k) => { let n = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz); const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hsh(i, j, k), hsh(i + 1, j, k), u), L(hsh(i, j + 1, k), hsh(i + 1, j + 1, k), u), v), L(L(hsh(i, j, k + 1), hsh(i + 1, j, k + 1), u), L(hsh(i, j + 1, k + 1), hsh(i + 1, j + 1, k + 1), u), v), w); };

// Naive surface nets: one vertex per cell the surface crosses, quads between neighbouring cells. Smooth normals from the field.
export function meshSDF(f, min, max, res, uvScale = 1.3) {
  const nx = Math.ceil((max[0] - min[0]) / res) + 1, ny = Math.ceil((max[1] - min[1]) / res) + 1, nz = Math.ceil((max[2] - min[2]) / res) + 1, g = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  // narrow band: sample a coarse lattice first and only evaluate the fine grid in blocks the surface can pass through
  const B = 4, far = B * res * 1.9 + 0.03, at = (i, j, k) => f(min[0] + i * res, min[1] + j * res, min[2] + k * res); g.fill(NaN);
  const cx = Math.ceil((nx - 1) / B), cy = Math.ceil((ny - 1) / B), cz = Math.ceil((nz - 1) / B), cg = new Float32Array((cx + 1) * (cy + 1) * (cz + 1)), CI = (a, b, c) => a + (cx + 1) * (b + (cy + 1) * c);
  for (let c = 0; c <= cz; c++) for (let b = 0; b <= cy; b++) for (let a = 0; a <= cx; a++) cg[CI(a, b, c)] = at(Math.min(a * B, nx - 1), Math.min(b * B, ny - 1), Math.min(c * B, nz - 1));
  for (let c = 0; c < cz; c++) for (let b = 0; b < cy; b++) for (let a = 0; a < cx; a++) {
    let near = false, v0 = cg[CI(a, b, c)]; for (let q = 0; q < 8 && !near; q++) { const v = cg[CI(a + (q & 1), b + ((q >> 1) & 1), c + (q >> 2))]; if (Math.abs(v) < far || (v < 0) !== (v0 < 0)) near = true; }
    const i1 = Math.min(a * B + B, nx - 1), j1 = Math.min(b * B + B, ny - 1), k1 = Math.min(c * B + B, nz - 1);
    for (let k = c * B; k <= k1; k++) for (let j = b * B; j <= j1; j++) for (let i = a * B; i <= i1; i++) { const n = I(i, j, k); if (near) { if (!(g[n] === g[n]) || Math.abs(g[n]) === 9) g[n] = at(i, j, k); } else if (!(g[n] === g[n])) g[n] = v0 < 0 ? -9 : 9; }
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const e of E) { const a = g[I(i + e[0], j + e[1], k + e[2])], b = g[I(i + e[3], j + e[4], k + e[5])]; if ((a < 0) === (b < 0)) continue; const t = a / (a - b); sx += e[0] + (e[3] - e[0]) * t; sy += e[1] + (e[4] - e[1]) * t; sz += e[2] + (e[5] - e[2]) * t; n++; }
    if (!n) continue; vid[I(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * res, min[1] + (j + sy / n) * res, min[2] + (k + sz / n) * res);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = g[I(i, j, k)] < 0;
    if (a !== (g[I(i + 1, j, k)] < 0)) quad(vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i, j - 1, k)], !a);
    if (a !== (g[I(i, j + 1, k)] < 0)) quad(vid[I(i - 1, j, k - 1)], vid[I(i - 1, j, k)], vid[I(i, j, k)], vid[I(i, j, k - 1)], !a);
    if (a !== (g[I(i, j, k + 1)] < 0)) quad(vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i, j, k)], vid[I(i - 1, j, k)], !a);
  }
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), h = res * 0.5;
  for (let v = 0; v < nv; v++) { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h); const l = Math.hypot(gx, gy, gz) || 1; nor[v * 3] = gx / l; nor[v * 3 + 1] = gy / l; nor[v * 3 + 2] = gz / l; uv[v * 2] = (x + z * 0.7) * uvScale; uv[v * 2 + 1] = y * uvScale; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); return geo;
}

// Sculpt a posed figure from its skeleton (the bone groups made by body.js). Returns meshes parented to the figure root.
export function sculpt(h, M, o = {}) {
  const root = h.root; root.updateMatrixWorld(true); const rinv = root.matrixWorld.clone().invert(), K = o.bulk || 1, W = o.wrinkle ?? 0.007;
  const P = (obj, x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(obj.matrixWorld).applyMatrix4(rinv);
  const F = (obj) => new THREE.Matrix4().multiplyMatrices(rinv, obj.matrixWorld).invert().elements;
  const sp = F(h.spine), hp = F(h.hips), hd = F(h.head), arms = [h.armL, h.armR].map((a) => ({ s: P(a.up), e: P(a.fo), w: P(a.hand), hf: F(a.hand) }));
  const legs = [h.legL, h.legR].map((l) => { const hj = P(l.th), kn = P(l.sh), an = P(l.ft), back = P(l.sh, 0, -0.14, -0.022); return { hj, kn, an, back, ff: F(l.ft) }; });
  const nb = P(h.neck, 0, -0.03, 0), nt = P(h.head, 0, -0.07, -0.004);
  const bounds = (pts, pad) => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of pts) { mn[0] = Math.min(mn[0], p.x); mn[1] = Math.min(mn[1], p.y); mn[2] = Math.min(mn[2], p.z); mx[0] = Math.max(mx[0], p.x); mx[1] = Math.max(mx[1], p.y); mx[2] = Math.max(mx[2], p.z); } return [mn.map((v) => v - pad), mx.map((v) => v + pad)]; };
  const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  // fatigues: torso, arms and legs as one garment, with cloth wrinkles
  const cloth = (x, y, z) => {
    let d = ell(x, y, z, sp, [0, 0.14, 0.004], [0.166 * K, 0.17, 0.118 * K]);
    d = smin(d, ell(x, y, z, sp, [0, 0.315, 0.012], [0.198 * K, 0.165, 0.136 * K]), 0.05); d = smin(d, ell(x, y, z, sp, [0, 0.44, -0.004], [0.205 * K, 0.08, 0.108]), 0.035);
    d = smin(d, ell(x, y, z, hp, [0, -0.01, 0], [0.174, 0.125, 0.128]), 0.05); d = smin(d, ell(x, y, z, hp, [0, -0.1, 0.004], [0.11, 0.09, 0.105]), 0.04);
    for (const a of arms) { d = smin(d, cap(x, y, z, a.s, a.s, 0.076 * K, 0.076 * K), 0.03); d = smin(d, cap(x, y, z, a.s, a.e, 0.062 * K, 0.05), 0.03); d = smin(d, cap(x, y, z, a.e, a.w, 0.053, 0.037), 0.025); }
    for (const l of legs) { d = smin(d, cap(x, y, z, l.hj, l.kn, 0.102 * K, 0.074), 0.04); d = smin(d, cap(x, y, z, l.kn, l.an, 0.072, 0.054), 0.03); d = smin(d, cap(x, y, z, l.back, l.back, 0.066, 0.066), 0.045); }
    return d + (noise(x * 21, y * 9, z * 21) - 0.5) * W * 2 + (noise(x * 47, y * 31, z * 47) - 0.5) * W * 0.8;
  };
  const cb = bounds([...arms.flatMap((a) => [a.s, a.e, a.w]), ...legs.flatMap((l) => [l.hj, l.kn, l.an]), P(h.spine, 0, 0.5, 0), P(h.hips)], 0.16);
  const out = { cloth: put(meshSDF(cloth, cb[0], cb[1], o.res || 0.0135), M.top) };
  // head and neck
  const head = (x, y, z) => { let d = ell(x, y, z, hd, [0, 0.006, 0], [0.083, 0.108, 0.098]); d = smin(d, ell(x, y, z, hd, [0, -0.07, 0.022], [0.062, 0.054, 0.07]), 0.03); d = smin(d, ell(x, y, z, hd, [0, -0.02, 0.094], [0.016, 0.026, 0.02]), 0.012); d = smin(d, cap(x, y, z, nb, nt, 0.058, 0.052), 0.022);
    if (o.brow !== false) d = smin(d, ell(x, y, z, hd, [0, 0.03, 0.078], [0.062, 0.012, 0.02]), 0.012); return d; };
  const hb = bounds([P(h.head, 0, 0.12, 0), nb, P(h.head, 0, -0.1, 0.1), P(h.head, 0, 0, -0.1)], 0.07); out.head = put(meshSDF(head, hb[0], hb[1], 0.0075, 6), M.head || M.skin);
  // boots and gloves: their own surfaces so the material edge stays crisp
  const boots = (x, y, z) => { let d = 1e9; for (const l of legs) { let b = rbox(x, y, z, l.ff, [0, -0.046, 0.058], [0.052, 0.043, 0.136], 0.03); b = smin(b, rbox(x, y, z, l.ff, [0, 0.05, 0.0], [0.05, 0.085, 0.056], 0.04), 0.02); d = Math.min(d, b); } return d; };
  const bb = bounds(legs.flatMap((l) => [l.an, l.an.clone().add(new THREE.Vector3(0.2, -0.1, 0.2)), l.an.clone().add(new THREE.Vector3(-0.2, 0.12, -0.2))]), 0.06); out.boots = put(meshSDF(boots, bb[0], bb[1], 0.01, 5), M.boot);
  const gloves = (x, y, z) => { let d = 1e9; for (const [i, a] of arms.entries()) { const sg = i ? 1 : -1; let g = rbox(x, y, z, a.hf, [0, -0.052, 0.004], [0.041, 0.052, 0.024], 0.02); g = smin(g, rbox(x, y, z, a.hf, [sg * 0.036, -0.035, 0.02], [0.012, 0.03, 0.012], 0.011), 0.012); g = smin(g, rbox(x, y, z, a.hf, [0, 0.012, 0], [0.04, 0.02, 0.038], 0.016), 0.01); d = Math.min(d, g); } return d; };
  const gb = bounds(arms.flatMap((a) => [a.w]), 0.16); out.gloves = put(meshSDF(gloves, gb[0], gb[1], 0.0075, 8), M.glove);
  return out;
}
