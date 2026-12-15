// Shared mutable game context. Rebuilt on every (re)deploy.
export const G = {};
// 'room': one combat room in the pixel-textured look (look 7), no insertion and no squad
export const MODE = (typeof window !== 'undefined' && window.DS_MODE) || '';
export const PIX = MODE === 'room';
export const GROUP = { WORLD: 1, CHUNK: 2, PROP: 4, RAGDOLL: 8, HITBOX: 16 };
export const groups = (member, filter) => ((member << 16) | filter) >>> 0;
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const ARENA = { minX: -30, maxX: 76, minZ: -10, maxZ: 10 };
// mission state shared between the conductor (main), the compound script and the chase
export const S = { phase: 'title', step: 0, t: 0, stopT: 0, stopScale: 1, slowT: 0, slowScale: 1, endT: -1, quick: false, room: 0, camRot: 0, camRotCur: 0 };
