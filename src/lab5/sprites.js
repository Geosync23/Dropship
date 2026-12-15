// Genuine 2D pixel art: every sprite is painted pixel by pixel onto a tiny canvas with a fixed palette (no 3D, no filters).
// Figures are drawn limb by limb, then shaded with a three-tone ramp lit from the top-left and given a one-pixel ink outline.
const hex = (h) => '#' + h.toString(16).padStart(6, '0');
export const INK = 0x0b0d14;
export const TEAM = {
  f: { cloth: [0x16223c, 0x25365c, 0x3a5486], armor: [0x3e4c38, 0x62745a, 0x95a888], accent: [0xffc23a, 0xffc23a, 0xffe890], skin: [0x8a5a44, 0xc98a66, 0xeab58c], gear: [0x0f1116, 0x1c1f26, 0x2e323c], gun: [0x0b0d14, 0x23262e, 0x464a56] },
  h: { cloth: [0x18181e, 0x2a2a32, 0x40404c], armor: [0x3a3d46, 0x5c606c, 0x8a8e9a], accent: [0xff3b30, 0xff3b30, 0xff8a70], skin: [0x3a3d46, 0x5c606c, 0x8a8e9a], gear: [0x0f1116, 0x1c1f26, 0x2e323c], gun: [0x0b0d14, 0x23262e, 0x464a56] },
};
const MAT = ['', 'cloth', 'armor', 'skin', 'gear', 'gun', 'accent', 'cloth'];
// joints, in pixels from the feet (x right, y up is negative). All figures face right; mirror the sprite to face left.
const POSE = {
  aim: { hip: [0, -17], neck: [1, -27], head: [2, -31], legB: [[-3, -9], [-4, -1]], legF: [[3, -9], [3, -1]], gun: [[3, -26], [16, -26]], armF: [[2, -22], [7, -24]], armB: [11, -25] },
  kneel: { hip: [-2, -9], neck: [1, -19], head: [2, -23], legB: [[-3, -2], [-9, -1]], legF: [[4, -9], [4, -1]], gun: [[3, -18], [16, -18]], armF: [[2, -14], [7, -16]], armB: [11, -17] },
  duck: { hip: [-2, -8], neck: [2, -15], head: [4, -18], legB: [[-3, -2], [-9, -1]], legF: [[4, -8], [4, -1]], gun: [[3, -11], [11, -16]], armF: [[3, -10], [6, -12]], armB: [8, -14] },
  run: { hip: [0, -16], neck: [4, -25], head: [6, -29], legB: [[-3, -10], [-9, -5]], legF: [[5, -11], [3, -3]], gun: [[2, -20], [13, -25]], armF: [[4, -19], [7, -21]], armB: [10, -23] },
  run2: { hip: [0, -17], neck: [4, -26], head: [6, -30], legB: [[-1, -9], [-5, -2]], legF: [[3, -10], [5, -1]], gun: [[2, -21], [13, -26]], armF: [[4, -20], [7, -22]], armB: [10, -24] },
  hit: { hip: [0, -13], neck: [-6, -21], head: [-9, -24], legB: [[2, -6], [8, -5]], legF: [[4, -8], [7, -1]], armF: [[-3, -26], [-1, -30]], armB: [-10, -29], nogun: true },
  stand: { hip: [0, -17], neck: [0, -27], head: [1, -31], legB: [[-2, -9], [-2, -1]], legF: [[2, -9], [2, -1]], gun: [[-1, -20], [9, -17]], armF: [[1, -22], [4, -19]], armB: [6, -18] },
};
export function makeSprite(team, poseName, bob = 0) {
  const W = 44, H = 46, OX = 18, OY = 43, m = new Uint8Array(W * H), p = POSE[poseName], pal = TEAM[team];
  const set = (x, y, v) => { x = Math.round(x + OX); y = Math.round(y + OY); if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = v; };
  const dot = (x, y, w, v) => { if (w <= 1) return set(x, y, v); if (w === 2) { set(x, y, v); set(x + 1, y, v); set(x, y + 1, v); set(x + 1, y + 1, v); return; } const r = w / 2; for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) if (dx * dx + dy * dy <= r * r + 0.3) set(x + dx, y + dy, v); };
  const line = (a, b, w, v) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1); for (let i = 0; i <= n; i++) dot(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, w, v); };
  const up = (q) => [q[0], q[1] - bob], hip = p.hip, neck = up(p.neck), head = up(p.head), sh = [neck[0], neck[1] + 1];
  line(sh, up(p.armB), 3, 7); // far arm
  line(hip, p.legB[0], 4, 7); line(p.legB[0], p.legB[1], 3, 7); line(p.legB[1], [p.legB[1][0] + 2, p.legB[1][1]], 2, 4); // far leg + boot
  if (team === 'f') line([neck[0] - 5, neck[1] + 2], [hip[0] - 4, hip[1] - 4], 4, 4); // pack
  line(hip, neck, 6, 1); line([hip[0] + (neck[0] - hip[0]) * 0.35, hip[1] + (neck[1] - hip[1]) * 0.35], [neck[0], neck[1] + 1], 7, 2); // torso, then the plate carrier over it
  line([hip[0] - 2, hip[1]], [hip[0] + 2, hip[1]], 2, 4); // belt
  line(hip, p.legF[0], 4, 1); line(p.legF[0], p.legF[1], 3, 1); line(p.legF[1], [p.legF[1][0] + 3, p.legF[1][1]], 2, 4); dot(p.legF[0][0], p.legF[0][1], 2, 2); // near leg, boot, knee pad
  // head: skin disc, helmet over the crown and back, a lens strip
  dot(head[0], head[1], 7, team === 'f' ? 3 : 2);
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dy * dy <= 13 && (dy <= -1 || dx <= -2)) set(head[0] + dx, head[1] + dy, 2);
  if (team === 'f') { set(head[0] + 1, head[1], 6); set(head[0] + 2, head[1], 6); set(head[0] - 1, head[1], 4); set(head[0], head[1], 4); set(head[0] + 3, head[1] - 1, 2); }
  else { set(head[0] + 1, head[1], 6); set(head[0] + 2, head[1], 6); set(head[0] + 3, head[1], 6); set(head[0] + 2, head[1] + 2, 4); set(head[0] + 3, head[1] + 2, 4); }
  if (!p.nogun) { const g = [up(p.gun[0]), up(p.gun[1])], dx = g[1][0] - g[0][0], dy = g[1][1] - g[0][1]; line(g[0], [g[0][0] + dx * 0.62, g[0][1] + dy * 0.62], 2, 5); line(g[0], g[1], 1, 5); line([g[0][0] - 3, g[0][1] + 1], g[0], 2, 5); const mx = g[0][0] + dx * 0.4, my = g[0][1] + dy * 0.4; line([mx, my + 2], [mx + 1, my + 4], 2, 5); }
  line(sh, up(p.armF[0]), 3, 1); line(up(p.armF[0]), up(p.armF[1]), 3, 1); dot(up(p.armF[1])[0], up(p.armF[1])[1], 2, 4); dot(sh[0] - 1, sh[1], 3, 2); // near arm, glove, shoulder cap
  // shade + outline
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), at = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : m[j * W + i]);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = m[j * W + i];
    if (!v) { if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) { x.fillStyle = hex(INK); x.fillRect(i, j, 1, 1); } continue; }
    let tone = at(i, j - 1) !== v ? 2 : (at(i, j + 1) !== v || at(i + 1, j) !== v) ? 0 : 1; if (v === 7) tone = Math.max(0, tone - 1); if (v === 5 && tone === 2 && (i & 1)) tone = 1;
    x.fillStyle = hex(pal[MAT[v]][tone]); x.fillRect(i, j, 1, 1); }
  return { canvas: c, ox: OX, oy: OY, muzzle: p.nogun ? null : [p.gun[1][0] + 1, p.gun[1][1] - bob] };
}

// ---------- the scene ----------
const WALL = [0x121824, 0x1a2230, 0x243044, 0x31425a, 0x435a74], FLOOR = [0x15171f, 0x1f222c, 0x2a2d38, 0x3a3e4a, 0x4f5360, 0x6b6a6c, 0x8f8672, 0xb8ab88];
const CONC = [0x33363f, 0x4a4e58, 0x6a6e76, 0x9a9c9c], WOOD = [0x2e1a12, 0x4a2c1c, 0x7a4a26, 0xa9703a, 0xd09a55], TEAL = [0x0e262b, 0x163a40, 0x1f5a5e, 0x2f8f86], HAZ = 0xe8b830, HOT = 0xffe890, WHITE = 0xf2f0e0, GLASS = [0x5f9fb4, 0x9fd8e8, 0xdff4f0];
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bayer = (x, y) => (B4[(x & 3) + (y & 3) * 4] + 0.5) / 16;
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
export function createPixelScene(W, H) {
  const WY = 66, bg = document.createElement('canvas'); bg.width = W; bg.height = H; const b = bg.getContext('2d');
  const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = hex(c); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const wins = [], nW = Math.max(3, Math.floor((W - 90) / 78)); for (let i = 0; i < nW; i++) wins.push(84 + i * ((W - 100) / nW));
  // floor: tiles, grime, and light falling in from the windows and the open door, dithered between ramp steps
  const img = b.createImageData(W, H), d = img.data, put = (x, y, c) => { const i = (y * W + x) * 4; d[i] = c >> 16; d[i + 1] = (c >> 8) & 255; d[i + 2] = c & 255; d[i + 3] = 255; };
  for (let y = WY; y < H; y++) for (let x = 0; x < W; x++) {
    let l = 2.1 + (hash(x >> 4, y >> 4) - 0.5) * 0.7 + (hash(x, y) - 0.5) * 0.5; if (x % 16 === 0 || y % 16 === 2) l -= 0.9; if (hash(x >> 1, y >> 1) > 0.985) l -= 1.2;
    for (const wx of wins) { const sx = x - (wx + (y - WY) * 0.55), fy = (y - WY - 6) / 62; if (sx > 0 && sx < 44 && fy > 0 && fy < 1) l += 3.1 * Math.min(1, Math.min(sx, 44 - sx) / 4) * Math.min(1, Math.min(fy, 1 - fy) * 5) * (((sx / 11) | 0) === sx / 11 ? 0.4 : 1); }
    { const dy = y - (WY + 26), dx = x - 30; if (dx > 0 && Math.abs(dy) < 16 + dx * 0.28) l += 2.6 * Math.max(0, 1 - dx / 170) * Math.min(1, (16 + dx * 0.28 - Math.abs(dy)) / 5); }
    l -= Math.max(0, (y - (H - 30)) / 30) * 1.6 + Math.max(0, (WY + 5 - y) / 5) * 1.3; l += (Math.abs(y - (H - 44)) < 1.5 && ((x >> 3) % 3 !== 0)) ? 0 : 0;
    const k = Math.max(0, Math.min(FLOOR.length - 1.001, l)), i0 = Math.floor(k); put(x, y, FLOOR[k - i0 > bayer(x, y) ? i0 + 1 : i0]);
  }
  b.putImageData(img, 0, 0);
  for (let x = 0; x < W; x += 1) if ((x >> 3) % 3 !== 0) R(b, x, H - 46, 1, 2, hash(x >> 2, 3) > 0.25 ? HAZ : 0x8a6a20); // worn lane line
  // wall: panels, skirting, a pipe run, tall windows, the loading door
  R(b, 0, 0, W, WY, WALL[2]); for (let x = 0; x < W; x += 32) { R(b, x, 0, 1, WY, WALL[1]); R(b, x + 1, 0, 1, WY, WALL[3]); } for (let y = 6; y < WY - 8; y++) for (let x = 0; x < W; x++) if (hash(x, y) > 0.93) R(b, x, y, 1, 1, WALL[1]);
  R(b, 0, 0, W, 5, WALL[0]); R(b, 0, 5, W, 1, WALL[1]); R(b, 0, WY - 7, W, 7, WALL[1]); R(b, 0, WY - 7, W, 1, WALL[3]); R(b, 0, WY - 1, W, 1, WALL[0]);
  R(b, 0, 44, W, 3, WALL[4]); R(b, 0, 47, W, 1, WALL[0]); R(b, 0, 44, W, 1, 0x6f8aa4); for (let x = 20; x < W; x += 52) { R(b, x, 42, 3, 7, WALL[0]); R(b, x, 42, 1, 7, WALL[3]); }
  for (const wx of wins) { R(b, wx - 2, 8, 48, 30, WALL[0]); R(b, wx, 10, 44, 26, GLASS[1]); R(b, wx, 10, 44, 9, GLASS[2]); R(b, wx, 30, 44, 6, GLASS[0]); for (const mx of [10, 21, 32]) R(b, wx + mx, 10, 2, 26, WALL[1]); R(b, wx, 22, 44, 1, WALL[1]); R(b, wx - 2, 38, 48, 2, WALL[4]); }
  R(b, 14, 14, 50, WY - 14, WALL[0]); R(b, 18, 18, 42, WY - 18, 0xc8e0e0); R(b, 18, 18, 42, 10, WALL[1]); for (let y = 19; y < 28; y += 2) R(b, 18, y, 42, 1, WALL[3]); R(b, 18, 28, 42, 12, GLASS[2]); R(b, 18, 40, 42, WY - 40, 0xc8e0e0); R(b, 18, 52, 42, WY - 52, 0x9fb8b4);
  for (let y = 14; y < WY; y += 6) { R(b, 14, y, 4, 3, HAZ); R(b, 60, y, 4, 3, HAZ); }
  // racking with cartons against the wall
  const rack = (x0) => { for (const dx of [0, 34, 68]) { R(b, x0 + dx, 12, 2, WY + 2 - 12, 0x0e1016); R(b, x0 + dx + 2, 12, 1, WY + 2 - 12, 0x4a5262); } for (const y of [24, 44, 62]) { R(b, x0, y, 70, 2, 0x4a5262); R(b, x0, y + 2, 70, 1, 0x0e1016); for (let i = 0; i < 5; i++) { if (hash(x0 + i, y) < 0.25) continue; const w = 9 + ((hash(i, y + x0) * 5) | 0), h = 7 + ((hash(i + 3, y) * 9) | 0), c = hash(i, x0) > 0.5 ? WOOD : [0x3a3424, 0x5a5236, 0x8a7e52, 0xb8aa74, 0xd8cc98]; R(b, x0 + 4 + i * 13, y - h, w, h, c[2]); R(b, x0 + 4 + i * 13, y - h, w, 1, c[4]); R(b, x0 + 4 + i * 13 + w - 2, y - h + 1, 2, h - 1, c[1]); R(b, x0 + 6 + i * 13, y - h + 3, 3, 2, c[4]); } } };
  rack(Math.round(W * 0.62)); if (W > 420) rack(Math.round(W * 0.3));
  // ---- foreground pieces, drawn back to front each frame ----
  const shadow = (ctx, cx, cy, rx, ry) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1 && ((x + y + cx + cy) & 1)) R(ctx, cx + x, cy + y, 1, 1, FLOOR[0]); };
  const crate = (ctx, x, y, w = 22, h = 17, c = WOOD) => { shadow(ctx, x + w / 2 + 3, y + 1, w / 2 + 3, 3); R(ctx, x - 1, y - h - 8, w + 2, h + 9, INK); R(ctx, x, y - h, w, h, c[2]); R(ctx, x, y - h - 7, w, 7, c[4]); R(ctx, x, y - h - 1, w, 1, c[3]); for (let i = 5; i < w; i += 6) R(ctx, x + i, y - h, 1, h, c[1]); R(ctx, x, y - h, 2, h, c[3]); R(ctx, x + w - 2, y - h, 2, h, c[1]); R(ctx, x, y - 3, w, 3, c[1]); R(ctx, x + 2, y - h - 5, w - 4, 1, c[3]); R(ctx, x + w / 2 - 3, y - h + 5, 6, 4, c[0]); };
  const barrel = (ctx, x, y, c = TEAL) => { shadow(ctx, x + 8, y, 8, 2); R(ctx, x - 1, y - 18, 14, 19, INK); R(ctx, x, y - 14, 12, 14, c[2]); R(ctx, x, y - 14, 3, 14, c[3]); R(ctx, x + 9, y - 14, 3, 14, c[1]); R(ctx, x, y - 17, 12, 4, c[3]); R(ctx, x + 1, y - 18, 10, 1, c[3]); R(ctx, x + 2, y - 16, 8, 2, c[1]); R(ctx, x, y - 9, 12, 1, c[0]); R(ctx, x, y - 4, 12, 1, c[0]); R(ctx, x + 4, y - 8, 4, 3, HAZ); };
  const pillar = (ctx, x, y, broken) => { shadow(ctx, x + 14, y + 1, 14, 4); const top = Math.max(-4, y - 150); R(ctx, x - 3, y - 7, 24, 8, INK); R(ctx, x - 2, y - 6, 22, 6, CONC[1]); R(ctx, x - 2, y - 6, 22, 1, CONC[3]); R(ctx, x - 1, top, 20, y - 6 - top, INK); R(ctx, x, top, 18, y - 6 - top, CONC[2]); R(ctx, x, top, 3, y - 6 - top, CONC[3]); R(ctx, x + 13, top, 5, y - 6 - top, CONC[1]); for (let j = top + 9; j < y - 8; j += 17) R(ctx, x, j, 18, 1, CONC[1]);
    if (broken) { for (const [bx, by, bw, bh] of [[9, -58, 9, 20], [5, -48, 13, 12], [12, -70, 6, 12], [0, -34, 6, 9], [11, -30, 7, 7]]) { R(ctx, x + bx, y + by, bw, bh, CONC[0]); R(ctx, x + bx, y + by, bw, 1, INK); } R(ctx, x + 12, y - 66, 1, 34, 0xa9703a); R(ctx, x + 15, y - 60, 1, 28, 0x7a4a26); R(ctx, x + 8, y - 46, 1, 12, 0xa9703a);
      for (let i = 0; i < 26; i++) { const rx = x + 12 + ((hash(i, 5) * 34) | 0), ry = y - 3 + ((hash(i, 9) * 12) | 0), s = 1 + ((hash(i, 2) * 3) | 0); R(ctx, rx, ry, s + 1, s, CONC[1 + (i % 3)]); R(ctx, rx, ry + s, s + 1, 1, FLOOR[0]); } } };
  const barrier = (ctx, x, y) => { shadow(ctx, x + 8, y + 1, 9, 3); const hs = [0, 0, 5, 8, 3, 0, 0, 0, 4, 0]; R(ctx, x - 1, y - 44, 12, 45, INK); for (let i = 0; i < 10; i++) { const yy = y - 31 + i * 3, cut = hs[i]; R(ctx, x, yy - 12 + cut, 10, 3, CONC[3]); R(ctx, x, yy - 9 + cut, 10, 12 - cut, CONC[2]); R(ctx, x + 7, yy - 9 + cut, 3, 12 - cut, CONC[1]); } R(ctx, x, y - 2, 10, 2, CONC[0]); R(ctx, x + 2, y - 14, 6, 2, HAZ); R(ctx, x + 2, y - 10, 6, 2, HAZ); for (let i = 0; i < 9; i++) R(ctx, x + 12 + ((hash(i, 1) * 16) | 0), y - 20 + ((hash(i, 4) * 22) | 0), 2, 1, CONC[2 + (i & 1)]); };
  const SP = {}; for (const t of ['f', 'h']) for (const p of Object.keys(POSE)) for (const bob of [0, 1]) SP[t + p + bob] = makeSprite(t, p, bob);
  const Fx = W * 0.5, K = (W - 80) / 2; // layout: friendlies left, hostiles right
  const cast = [ { t: 'f', p: 'kneel', x: Fx - K * 0.34, y: 150, dir: 1, fire: 0.0 }, { t: 'f', p: 'aim', x: Fx - K * 0.56, y: 112, dir: 1, fire: 0.37 }, { t: 'f', p: 'run', x: Fx - K * 0.86, y: 186, dir: 1 },
    { t: 'h', p: 'aim', x: Fx + K * 0.5, y: 128, dir: -1, fire: 0.2 }, { t: 'h', p: 'hit', x: Fx + K * 0.16, y: 164, dir: -1 }, { t: 'h', p: 'duck', x: Fx + K * 0.72, y: 184, dir: -1 }, { t: 'h', p: 'run', x: Fx + K * 0.88, y: 98, dir: -1 } ];
  const props = [ { y: 152, d: (c) => barrier(c, Fx - K * 0.34 + 14, 168) }, { y: 114, d: (c) => pillar(c, Fx - K * 0.56 + 13, 118) }, { y: 100, d: (c) => pillar(c, Fx - K * 0.06, 106, true) },
    { y: 130, d: (c) => { crate(c, Fx + K * 0.5 - 34, 136); crate(c, Fx + K * 0.5 - 30, 119, 18, 14, [0x1c2a1e, 0x2c4430, 0x426a48, 0x5f9068, 0x86b88c]); } }, { y: 142, d: (c) => crate(c, Fx + K * 0.5 - 26, 150, 24, 16) },
    { y: 186, d: (c) => { barrel(c, Fx + K * 0.72 - 24, 188); barrel(c, Fx + K * 0.72 - 12, 194); } }, { y: 178, d: (c) => barrel(c, Fx + K * 0.72 - 16, 180, [0x3a1612, 0x5a2018, 0x8a2c20, 0xc04030]) },
    { y: 92, d: (c) => crate(c, Fx - K * 0.3, 96, 26, 18) }, { y: 200, d: (c) => crate(c, Fx + K * 0.05, 206, 24, 17) }, { y: 206, d: (c) => crate(c, Fx - K * 0.62, 212, 24, 16, [0x1c2a1e, 0x2c4430, 0x426a48, 0x5f9068, 0x86b88c]) }, { y: 84, d: (c) => barrel(c, Fx + K * 0.42, 86) } ];
  const line = (ctx, x0, y0, x1, y1, c, f0 = 0, f1 = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = (n * f0) | 0; i <= n * f1; i++) R(ctx, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1, 1, c); };
  function draw(ctx, t) {
    ctx.drawImage(bg, 0, 0); const fr = Math.floor(t * 4) & 1, items = props.map((p) => ({ y: p.y, d: p.d }));
    for (const c of cast) items.push({ y: c.y, d: (g) => { const run = c.p === 'run', s = SP[c.t + (run && (Math.floor(t * 7) & 1) ? 'run2' : c.p) + (run || c.p === 'hit' ? 0 : fr)], hx = c.p === 'hit' ? Math.sin(t * 2.2) * 1.5 : 0;
      shadow(g, Math.round(c.x), Math.round(c.y), 9, 2); g.save(); g.translate(Math.round(c.x + hx), Math.round(c.y)); g.scale(c.dir, 1); g.drawImage(s.canvas, -s.ox, -s.oy); g.restore();
      if (c.fire != null) { const ph = (t * 2.6 + c.fire * 5) % 1, mx = Math.round(c.x + c.dir * s.muzzle[0]), my = Math.round(c.y + s.muzzle[1]), tx = mx + c.dir * (c.t === 'f' ? K * 0.62 : K * 0.72), ty = my + (c.p === 'kneel' ? 4 : c.t === 'h' ? 10 : 6);
        if (ph < 0.3) { R(g, mx - 1, my - 1, 3, 3, WHITE); R(g, mx + c.dir * 2 - 1, my - 2, 3, 5, HOT); R(g, mx + c.dir * 4, my - 1, 2, 3, HAZ); R(g, mx + c.dir * 6, my, 2, 1, HAZ); R(g, mx, my - 3, 1, 7, HOT); }
        line(g, mx, my, tx, ty, HOT, ph * 0.9, Math.min(1, ph * 0.9 + 0.16)); line(g, mx, my, tx, ty, WHITE, ph * 0.9 + 0.1, Math.min(1, ph * 0.9 + 0.16));
        if (ph > 0.75) for (let i = 0; i < 7; i++) { const a = hash(i, c.y | 0) * 6.28, r = (ph - 0.75) * 40 * hash(i, 3); R(g, tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.6 - (ph - 0.75) * 12, 1, 1, i & 1 ? HOT : HAZ); }
        for (let i = 0; i < 3; i++) { const q = (t * 1.3 + i * 0.33 + c.fire) % 1; R(g, c.x - c.dir * (2 + q * 9), c.y - 20 + q * q * 20, 1, 1, HAZ); } } } });
    // the hit man's rifle, dust knocked off the pillar, drifting smoke
    items.push({ y: 170, d: (g) => { const a = t * 5, x = Fx + K * 0.16 - 14, y = 138 + Math.sin(t * 2.2) * 2; line(g, x - Math.cos(a) * 6, y - Math.sin(a) * 4, x + Math.cos(a) * 6, y + Math.sin(a) * 4, INK); line(g, x - Math.cos(a) * 5, y - Math.sin(a) * 4 - 1, x + Math.cos(a) * 5, y + Math.sin(a) * 4 - 1, 0x464a56); } });
    items.sort((a, c) => a.y - c.y); for (const it of items) it.d(ctx);
    for (let i = 0; i < 46; i++) { const q = (t * 0.12 + hash(i, 7)) % 1, x = (hash(i, 1) * W + q * 30) % W, y = WY + 10 + hash(i, 2) * (H - WY - 20) - q * 26; if (((i + Math.floor(t * 3)) % 5) < 3) R(ctx, x, y, 1, 1, i % 3 ? 0x8f8672 : 0xdff4f0); }
    for (let i = 0; i < 16; i++) { const q = (t * 0.25 + i / 16) % 1, x = Fx - K * 0.06 + 14 + Math.sin(i * 2.1 + t) * 7 + q * 10, y = 84 - q * 40; if (bayer(x | 0, y | 0) > q) R(ctx, x, y, 2 + ((1 - q) * 3 | 0), 2, q < 0.5 ? CONC[3] : CONC[2]); }
    // dark corners, stepped
    for (let y = 0; y < H; y++) for (let x = (y & 1); x < W; x += 2) { const ex = Math.min(x, W - 1 - x), k = (12 - ex) / 12 + Math.max(0, (y - (H - 16)) / 16); if (k > bayer(x >> 1, y >> 1) * 1.2) R(ctx, x, y, 1, 1, INK); }
  }
  return { draw, sprites: SP };
}
