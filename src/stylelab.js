// Art style lab: one combat vignette from the game, re-rendered in several looks. Standalone page, no game code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
let renderer, scene, camera, controls, composer, env, gradePass, cur, t0 = performance.now();

// ---------- procedural textures ----------
function canvasTex(size, draw, repeat = 1) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; return t; }
const gray = (t) => { t.colorSpace = THREE.NoColorSpace; return t; };
const TX = {};
function tex(name) {
  if (TX[name]) return TX[name];
  const speck = (x, S, n, lo, hi, a, w = 2) => { for (let i = 0; i < n; i++) { const v = (lo + Math.random() * (hi - lo)) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(Math.random() * S, Math.random() * S, w, w); } };
  const stains = (x, S, n, col) => { for (let i = 0; i < n; i++) { const cx = Math.random() * S, cy = Math.random() * S, r = 20 + Math.random() * 120, g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } };
  const make = {
    concrete: () => canvasTex(1024, (x, S) => { x.fillStyle = '#6f6e6a'; x.fillRect(0, 0, S, S); speck(x, S, 60000, 70, 150, 0.35); stains(x, S, 40, 'rgba(40,34,26,0.35)'); stains(x, S, 14, 'rgba(210,205,190,0.2)');
      x.strokeStyle = 'rgba(30,30,30,0.6)'; x.lineWidth = 3; for (const p of [0, S / 2]) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); }
      x.strokeStyle = 'rgba(20,20,20,0.5)'; x.lineWidth = 1.5; for (let i = 0; i < 14; i++) { let cx = Math.random() * S, cy = Math.random() * S; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 9; k++) { cx += (Math.random() - 0.5) * 90; cy += (Math.random() - 0.5) * 90; x.lineTo(cx, cy); } x.stroke(); }
      x.strokeStyle = 'rgba(214,170,40,0.85)'; x.lineWidth = 12; x.beginPath(); x.moveTo(0, S * 0.3); x.lineTo(S, S * 0.3); x.stroke(); }, 2),
    concreteBump: () => gray(canvasTex(512, (x, S) => { x.fillStyle = '#808080'; x.fillRect(0, 0, S, S); speck(x, S, 30000, 60, 200, 0.5); stains(x, S, 30, 'rgba(0,0,0,0.25)'); x.strokeStyle = '#202020'; x.lineWidth = 3; for (const p of [0, S / 2]) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); } }, 2)),
    brick: () => canvasTex(512, (x, S) => { x.fillStyle = '#6e675f'; x.fillRect(0, 0, S, S); const bw = S / 4, bh = S / 10, cols = ['#8a4a3a', '#7d4335', '#94553f', '#6f3d31', '#85503f', '#9a5a44', '#5f3a30'];
      for (let r = 0; r < 10; r++) for (let c = -1; c < 4; c++) { x.fillStyle = cols[(Math.random() * cols.length) | 0]; x.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 3, r * bh + 3, bw - 6, bh - 6); } speck(x, S, 9000, 0, 80, 0.14); stains(x, S, 10, 'rgba(20,16,12,0.4)'); }, 1),
    brickBump: () => gray(canvasTex(512, (x, S) => { x.fillStyle = '#303030'; x.fillRect(0, 0, S, S); const bw = S / 4, bh = S / 10; x.fillStyle = '#c0c0c0'; for (let r = 0; r < 10; r++) for (let c = -1; c < 4; c++) x.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 3, r * bh + 3, bw - 6, bh - 6); speck(x, S, 8000, 80, 220, 0.3); })),
    scuff: () => gray(canvasTex(256, (x, S) => { x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, S, S); speck(x, S, 6000, 60, 230, 0.4); for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(${Math.random() < 0.5 ? 255 : 30},${128},${128},0.25)`; x.beginPath(); const a = Math.random() * S, b = Math.random() * S; x.moveTo(a, b); x.lineTo(a + rnd(-40, 40), b + rnd(-40, 40)); x.stroke(); } })),
    painted: () => canvasTex(512, (x, S) => { x.fillStyle = '#bfb6a4'; x.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { const v = rnd(-16, 16); x.fillStyle = `rgba(${(191 + v) | 0},${(182 + v) | 0},${(164 + v * 1.3) | 0},0.55)`; x.beginPath(); x.ellipse(Math.random() * S, Math.random() * S, rnd(30, 120), rnd(14, 50), Math.random() * 3, 0, 6.3); x.fill(); }
      x.strokeStyle = 'rgba(232,180,60,0.95)'; x.lineWidth = 16; x.beginPath(); x.moveTo(0, S * 0.3); x.lineTo(S, S * 0.3); x.stroke(); x.strokeStyle = 'rgba(70,62,54,0.5)'; x.lineWidth = 4; for (const p of [0, S / 2]) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); } }, 2),
    toonBrick: () => canvasTex(512, (x, S) => { x.fillStyle = '#b5593f'; x.fillRect(0, 0, S, S); const bw = S / 4, bh = S / 8; x.strokeStyle = '#7c3a2a'; x.lineWidth = 5; for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { if (Math.random() < 0.22) { x.fillStyle = Math.random() < 0.5 ? '#c96d4c' : '#9e4a35'; x.fillRect(c * bw + (r % 2 ? bw / 2 : 0), r * bh, bw, bh); } if (Math.random() < 0.55) x.strokeRect(c * bw + (r % 2 ? bw / 2 : 0), r * bh, bw, bh); } }, 1),
  };
  return (TX[name] = make[name]());
}
const ramp = (steps) => { const d = new Uint8Array(steps.length * 4); steps.forEach((v, i) => d.set([v, v, v, 255], i * 4)); const t = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };

// ---------- post shaders ----------
const GRADE = { uniforms: { tDiffuse: { value: null }, uSat: { value: 1 }, uCon: { value: 1 }, uLow: { value: new THREE.Color(1, 1, 1) }, uHigh: { value: new THREE.Color(1, 1, 1) }, uVig: { value: 0 }, uGrain: { value: 0 }, uTime: { value: 0 }, uTilt: { value: 0 }, uMode: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon, uVig, uGrain, uTime, uTilt, uMode; uniform vec3 uLow, uHigh; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 tap(vec2 uv){ return texture2D(tDiffuse, uv).rgb; }
    void main(){
      vec3 c;
      if (uTilt > 0.0) { // miniature tilt-shift: blur grows away from a focus band
        float r = uTilt * smoothstep(0.08, 0.5, abs(vUv.y - 0.56)); c = vec3(0.0); float n = 0.0;
        for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) { c += tap(vUv + vec2(float(i), float(j)) * r / uRes); n += 1.0; } c /= n;
      } else c = tap(vUv);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      if (uMode > 0.5) { // ink: paper, halftone mid-tone, solid black, one spot colour
        vec3 paper = vec3(0.93, 0.89, 0.80), ink = vec3(0.07, 0.07, 0.09), spot = vec3(0.86, 0.33, 0.09);
        float isSpot = step(0.34, c.r) * step(c.g * 1.55, c.r) * step(c.b * 1.9, c.r);
        vec2 g = vUv * uRes / 5.0; g = mat2(0.707, -0.707, 0.707, 0.707) * g; float d = length(fract(g) - 0.5);
        float mid = step(d, (0.78 - l) * 1.05); vec3 o = l > 0.74 ? paper : (l > 0.16 ? mix(paper, ink, mid) : ink);
        o = mix(o, spot * (0.55 + l), isSpot); o *= 0.96 + 0.06 * hash(floor(vUv * uRes / 2.0)); gl_FragColor = vec4(o, 1.0); return;
      }
      c = mix(vec3(l), c, uSat); c = (c - 0.5) * uCon + 0.5; c *= mix(uLow, uHigh, smoothstep(0.0, 0.9, l));
      vec2 q = vUv - 0.5; c *= 1.0 - uVig * dot(q, q) * 1.6; c += (hash(vUv * uRes + uTime) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }` };
const HULL = { vertexShader: 'uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t, 1.0); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }' };

// ---------- the looks ----------
const STYLES = [
  { id: 'gritty', name: 'Gritty tactical · day', desc: 'Leans realistic but still reads as a game: physically based materials with scuffed roughness and bump, a hard warm key light against cool fill, ambient occlusion, bloom on hot spots, teal-and-orange grade, grain and vignette.', cost: 'Cost: high · fine on desktop, mid on recent phones',
    kind: 'pbr', bg: 0x1a1d20, fog: [0x1a1d20, 16, 42], sun: [0xffd2a0, 3.4, [-7, 9, 4]], hemi: [0x7f9fc4, 0x2a2420, 0.5], rim: [0x6fa8ff, 1.2], env: 0.45, exposure: 0.82, ao: 1, bloom: [0.22, 0.4, 1.0], grade: { sat: 1.08, con: 1.2, low: [0.86, 0.98, 1.08], high: [1.1, 1.0, 0.9], vig: 0.9, grain: 0.045 } },
  { id: 'night', name: 'Gritty tactical · night', desc: 'Same materials after dark: sodium work lamps, a cold moon rim, wet floor reflections, glowing optics and muzzle flash doing the lighting. Highest contrast of the set.', cost: 'Cost: high · best on desktop',
    kind: 'pbr', night: true, bg: 0x05070a, fog: [0x05070a, 12, 34], sun: [0x8fb4ff, 0.7, [6, 10, -5]], hemi: [0x1c2a40, 0x0a0806, 0.3], rim: [0x4f7fd0, 0.5], env: 0.18, exposure: 0.85, ao: 1, bloom: [0.4, 0.5, 0.92], grade: { sat: 1.1, con: 1.22, low: [0.8, 0.95, 1.2], high: [1.15, 1.0, 0.82], vig: 1.25, grain: 0.06 } },
  { id: 'chunky', name: 'Chunky cel · day', desc: 'Stylised, not cartoony: oversized heads, hands and boots so characters read at phone size, three-band cel shading, ink outlines, flat saturated colour and painted floor. Cheapest look that still has a strong identity.', cost: 'Cost: low · runs well on phones',
    kind: 'toon', chunky: true, outline: [0.02, 0x1a1512], bg: 0x9fc4c9, fog: [0x9fc4c9, 26, 60], sun: [0xfff0d0, 3.0, [-6, 10, 5]], hemi: [0xbfe3ff, 0x8a6a4a, 1.5], exposure: 1.0, shadow: 0.62, grade: { sat: 1.22, con: 1.06, low: [1.0, 1.0, 1.06], high: [1.04, 1.0, 0.95], vig: 0.35, grain: 0 } },
  { id: 'dusk', name: 'Chunky cel · dusk', desc: 'The same cel treatment with a bolder palette: magenta-orange low sun, violet shadows, lit windows. Shows how far lighting alone moves the mood in this style.', cost: 'Cost: low · runs well on phones',
    kind: 'toon', chunky: true, dusk: true, outline: [0.02, 0x1c1026], bg: 0x3b2a55, fog: [0x4a3160, 20, 52], sun: [0xffb890, 1.9, [-9, 4.5, 3]], hemi: [0x8f8ad8, 0x4a3a58, 1.25], exposure: 1.0, shadow: 0.75, grade: { sat: 1.08, con: 1.08, low: [0.92, 0.92, 1.18], high: [1.06, 0.98, 0.92], vig: 0.6, grain: 0 } },
  { id: 'ink', name: 'Ink & halftone', desc: 'Graphic-novel treatment: everything reduced to paper, halftone dots and solid black with heavy outlines, and one spot colour (orange) reserved for the things that matter: your unit markings, muzzle flash, hazards.', cost: 'Cost: low–mid · one extra full-screen pass',
    kind: 'toon', chunky: false, mono: true, outline: [0.03, 0x0a0a0c], bg: 0xd8d2c4, fog: [0xd8d2c4, 30, 70], sun: [0xffffff, 3.4, [-7, 9, 4]], hemi: [0xffffff, 0x555555, 0.9], exposure: 1.0, shadow: 1, ink: true },
  { id: 'clay', name: 'Clay diorama', desc: 'Tabletop miniature: soft matte clay surfaces, rounded forms, pastel palette, gentle shadows with strong contact occlusion, and tilt-shift blur so the fight looks like a model on a desk.', cost: 'Cost: mid · occlusion + blur passes',
    kind: 'clay', chunky: true, bg: 0xe9dfd2, fog: [0xe9dfd2, 30, 70], sun: [0xfff2e0, 2.6, [-5, 11, 6]], hemi: [0xffffff, 0xd9c4b0, 1.5], exposure: 1.0, shadow: 0.55, ao: 1.3, plinth: true, grade: { sat: 1.12, con: 1.02, low: [1.0, 0.98, 1.0], high: [1.02, 1.0, 0.97], vig: 0.3, grain: 0.012, tilt: 1.7 } },
];
const PAL = { // role -> [pbr, toon, clay]
  floor: [0xffffff, 0xffffff, 0xd9cdbb], wall: [0xffffff, 0xffffff, 0xcf8f78], concrete: [0x9a9892, 0xb9b3a4, 0xd4ccbe], hazard: [0xc9a227, 0xf0b92c, 0xf0c56a], hazardDk: [0x232323, 0x2a2622, 0x5a5048],
  carton: [0xa8834f, 0xd29a55, 0xe0b98a], carton2: [0x8f7a5a, 0xb9854a, 0xd2a878], wood: [0x7a5c3e, 0x9a6a3c, 0xc09a72], forklift: [0xd9a514, 0xf2b51c, 0xf3cd6c], steel: [0x2c2f34, 0x3a3f48, 0x8e949c], steelBlue: [0x2f4f7a, 0x3b68a8, 0x8fb1d8], orange: [0xd0661c, 0xf07a1e, 0xf0a060],
  barrel: [0x8e2a1e, 0xd0402c, 0xe08a78], drum: [0x2d4a63, 0x3c6d96, 0x90b4d0], rubber: [0x121213, 0x25232a, 0x5c5a60],
  fatigue: [0x596151, 0x6f8a55, 0xa8bf96], kit: [0x24272b, 0x2f343c, 0x6f747c], armor: [0x4d5560, 0x5d6b7c, 0x9aa6b5], unit: [0xe0701c, 0xff7a1a, 0xf59a5a], lens: [0x1b2a33, 0x1f5a70, 0x6ab0c4], skin: [0xc68f5f, 0xe0a070, 0xeec2a0], skin2: [0x8a5a38, 0xa86a40, 0xc99a78],
  jacket: [0x5c2a2a, 0x9a3a34, 0xd48a80], jacket2: [0x2b3445, 0x3d4f78, 0x8fa0c8], jeans: [0x30353d, 0x3c4a66, 0x8a96b0], cloth: [0x1c1c1e, 0x2a2730, 0x6a6870], band: [0xc81e14, 0xff3020, 0xf07060], gun: [0x15161a, 0x23252c, 0x55585f], shoe: [0x1b1c1e, 0x2a2420, 0x6a6058],
};

function build(st) {
  scene = new THREE.Scene(); scene.background = new THREE.Color(st.bg); scene.fog = new THREE.Fog(...st.fog);
  const ci = st.kind === 'pbr' ? 0 : st.kind === 'toon' ? 1 : 2, grad = ramp(st.mono ? [40, 150, 255] : [110, 180, 255]), outl = [];
  const hullMat = st.outline ? new THREE.ShaderMaterial({ ...HULL, uniforms: { t: { value: st.outline[0] }, c: { value: new THREE.Color(st.outline[1]) } }, side: THREE.BackSide }) : null;
  const lum = (hex) => { const c = new THREE.Color(hex); const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return new THREE.Color(l, l, l); };
  // material factory: one call site per surface, the style decides what it becomes
  const mat = (role, o = {}) => {
    let color = new THREE.Color(PAL[role] ? PAL[role][ci] : 0xffffff);
    if (st.mono && !['unit', 'hazard', 'band', 'barrel', 'orange'].includes(role)) color = role === 'wall' ? new THREE.Color(0x6e6e6e) : role === 'floor' ? new THREE.Color(0xbdbdbd) : lum(color);
    if (st.mono && ['unit', 'hazard', 'band', 'barrel', 'orange'].includes(role)) color = new THREE.Color(0xe0531a);
    if (st.kind === 'pbr') return new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0.05, map: o.map ? tex(o.map) : null, bumpMap: o.bump ? tex(o.bump) : (o.scuff === false ? null : tex('scuff')), bumpScale: o.bump ? 1.6 : 0.35, roughnessMap: o.map || o.scuff === false ? null : tex('scuff'), envMapIntensity: st.env, emissive: o.glow ? new THREE.Color(o.glow) : 0x000000, emissiveIntensity: o.glow ? (st.night ? 2.2 : 0.8) : 0 });
    if (st.kind === 'toon') return new THREE.MeshToonMaterial({ color, gradientMap: grad, map: o.toonMap && !st.mono ? tex(o.toonMap) : null, emissive: o.glow ? new THREE.Color(o.glow) : 0x000000, emissiveIntensity: o.glow ? (st.dusk ? 0.9 : 0.5) : 0 });
    return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, emissive: o.glow ? new THREE.Color(o.glow) : 0x000000, emissiveIntensity: o.glow ? 0.5 : 0 });
  };
  const add = (parent, geo, m, x = 0, y = 0, z = 0, noOutline) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); if (hullMat && !noOutline) outl.push(me); return me; };
  const rb = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
  const cap = (r, len) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 6, 14), sph = (r) => new THREE.SphereGeometry(r, 20, 14), cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 22);
  const soft = st.kind === 'clay' ? 0.09 : st.kind === 'toon' ? 0.06 : 0.025;

  // lights
  scene.add(new THREE.HemisphereLight(st.hemi[0], st.hemi[1], st.hemi[2]));
  const sun = new THREE.DirectionalLight(st.sun[0], st.sun[1]); sun.position.set(...st.sun[2]); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -11; sc.right = 11; sc.top = 11; sc.bottom = -11; sc.far = 40; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = st.kind === 'clay' ? 9 : st.kind === 'pbr' ? 3 : 1.5; if (st.shadow !== undefined) sun.shadow.intensity = st.shadow; scene.add(sun);
  if (st.rim) { const r = new THREE.DirectionalLight(st.rim[0], st.rim[1]); r.position.set(6, 5, -8); scene.add(r); }
  scene.environment = st.kind === 'pbr' ? env : null;

  // ground + walls
  if (st.plinth) { add(scene, rb(17, 1.2, 13, 0.5), mat('floor'), 0, -0.6, 0, true); const desk = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe9dfd2, roughness: 1 })); desk.position.y = -1.2; desk.receiveShadow = true; scene.add(desk); }
  else { const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), mat('floor', st.kind === 'pbr' ? { map: 'concrete', bump: 'concreteBump', rough: st.night ? 0.32 : 0.78 } : { toonMap: 'painted' }));
    const m = f.material.map; if (m) { f.material.map = m.clone(); f.material.map.repeat.set(10, 10); f.material.map.needsUpdate = true; if (f.material.bumpMap) { f.material.bumpMap = f.material.bumpMap.clone(); f.material.bumpMap.repeat.set(10, 10); f.material.bumpMap.needsUpdate = true; } } f.receiveShadow = true; scene.add(f); }
  const wallM = () => { const m = mat('wall', st.kind === 'pbr' ? { map: 'brick', bump: 'brickBump', rough: 0.9 } : { toonMap: 'toonBrick' }); return m; };
  const wall = (w, x, z, ry) => { const m = wallM(); for (const k of ['map', 'bumpMap']) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(w / 1.6, 2); m[k].needsUpdate = true; } const me = add(scene, rb(w, 3.2, 0.5, soft), m, x, 1.6, z); me.rotation.y = ry; return me; };
  wall(15, 0, -5.6, 0); wall(11.2, 7.25, 0, Math.PI / 2);
  if (st.dusk || st.night) for (const wx of [-4.5, -1, 2.5]) add(scene, rb(1.6, 0.9, 0.1, 0.03), mat('lens', { glow: st.dusk ? 0xffb060 : 0xffc070, scuff: false }), wx, 2.45, -5.33, true);

  // pillar with a bite out of it, rebar core showing
  const pil = new THREE.Group(); pil.position.set(1.6, 0, -1.2); scene.add(pil);
  add(pil, rb(1, 1.0, 1, soft), mat('hazard'), 0, 0.5, 0); add(pil, rb(1.02, 0.22, 1.02, soft), mat('hazardDk'), 0, 1.11, 0); add(pil, rb(1, 3.0, 1, soft), mat('concrete'), 0, 2.72, 0);
  add(pil, rb(0.62, 0.95, 0.62, 0.03), mat('kit'), -0.2, 1.95, 0.2); add(pil, rb(0.4, 0.5, 0.5, 0.03), mat('kit'), 0.31, 2.5, 0.26); for (const [rx, rz] of [[-0.46, 0.46], [-0.46, 0.12], [-0.12, 0.46]]) add(pil, cyl(0.02, 0.02, 1.0), mat('orange', { metal: 0.6, rough: 0.6 }), rx, 1.95, rz, true);
  for (let i = 0; i < 16; i++) { const s = rnd(0.07, 0.22), m = add(scene, rb(s, s * rnd(0.6, 1), s * rnd(0.7, 1.2), soft * 0.5), mat('concrete'), 1.6 + rnd(-1.4, 1.2), s / 2, -1.2 + rnd(0.5, 2.2)); m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); }

  // pallet of cartons (the trooper's cover)
  const pal = new THREE.Group(); pal.position.set(-2.6, 0, 0.6); scene.add(pal);
  for (let i = 0; i < 4; i++) add(pal, rb(1.3, 0.05, 0.16, 0.01), mat('wood'), 0, 0.1, -0.45 + i * 0.3); for (const z of [-0.45, 0, 0.45]) add(pal, rb(0.14, 0.08, 1.0, 0.01), mat('wood'), 0, 0.04, 0).position.set(z * 1.2, 0.04, 0);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { if (k === 1 && i === 1 && j === 0) continue; const b = add(pal, rb(0.62, 0.52, 0.5, soft), mat((i + j + k) % 2 ? 'carton' : 'carton2'), (i - 0.5) * 0.64 + rnd(-0.02, 0.02), 0.4 + k * 0.53, (j - 0.5) * 0.52); b.rotation.y = rnd(-0.05, 0.05); add(b, rb(0.63, 0.06, 0.12, 0.005), mat('wood'), 0, 0.235, 0, true); }
  const fallen = add(scene, rb(0.62, 0.52, 0.5, soft), mat('carton'), -1.35, 0.27, 1.5); fallen.rotation.set(0.1, 0.6, 1.5);

  // forklift
  const fk = new THREE.Group(); fk.position.set(4.6, 0, 1.6); fk.rotation.y = -1.9; scene.add(fk);
  add(fk, rb(2.0, 0.7, 1.15, 0.12), mat('forklift', { rough: 0.5, metal: 0.3 }), 0, 0.65, 0); add(fk, rb(0.9, 0.5, 1.15, 0.14), mat('forklift', { rough: 0.5, metal: 0.3 }), -0.55, 1.2, 0); add(fk, rb(0.5, 0.18, 0.5, 0.05), mat('kit'), 0.15, 1.08, 0);
  for (const [px, pz] of [[-0.6, -0.5], [-0.6, 0.5], [0.55, -0.5], [0.55, 0.5]]) add(fk, cyl(0.035, 0.035, 1.25), mat('steel', { metal: 0.6, rough: 0.4 }), px, px < 0 ? 2.05 : 1.6, pz); add(fk, rb(1.4, 0.07, 1.15, 0.02), mat('steel', { metal: 0.6, rough: 0.4 }), -0.02, 2.25, 0);
  for (const pz of [-0.36, 0.36]) { add(fk, rb(0.12, 2.7, 0.12, 0.02), mat('steel', { metal: 0.6, rough: 0.4 }), 1.08, 1.35, pz); add(fk, rb(0.9, 0.06, 0.12, 0.02), mat('steel', { metal: 0.6, rough: 0.4 }), 1.6, 0.3, pz); }
  for (const [px, pz] of [[-0.62, -0.56], [-0.62, 0.56], [0.62, -0.56], [0.62, 0.56]]) { const w = add(fk, cyl(0.3, 0.3, 0.22), mat('rubber', { rough: 0.95 }), px, 0.3, pz); w.rotation.x = Math.PI / 2; }
  // racking in the corner, barrels
  const rk = new THREE.Group(); rk.position.set(5.2, 0, -4.4); scene.add(rk);
  for (const px of [-1.75, 0, 1.75]) for (const pz of [-0.4, 0.4]) add(rk, rb(0.09, 3.1, 0.09, 0.01), mat('steelBlue', { metal: 0.5, rough: 0.5 }), px, 1.55, pz);
  for (const y of [1.3, 2.4]) { for (const pz of [-0.4, 0.4]) add(rk, rb(3.6, 0.1, 0.07, 0.01), mat('orange', { metal: 0.4, rough: 0.5 }), 0, y, pz); add(rk, rb(3.5, 0.04, 0.8, 0.01), mat('wood'), 0, y + 0.07, 0); }
  for (let i = 0; i < 5; i++) { const h = rnd(0.45, 0.95); add(rk, rb(0.6, h, 0.6, soft), mat(i % 2 ? 'carton' : 'carton2'), -1.4 + i * 0.7, h / 2, 0); if (i !== 2) { const h2 = rnd(0.4, 0.7); add(rk, rb(0.58, h2, 0.6, soft), mat(i % 2 ? 'carton2' : 'carton'), -1.4 + i * 0.7, 1.39 + h2 / 2, 0); } }
  const barrel = (x, z, role, tip) => { const g = new THREE.Group(); g.position.set(x, 0.46, z); scene.add(g); add(g, cyl(0.3, 0.3, 0.9), mat(role, { rough: 0.45, metal: 0.4 })); for (const y of [-0.28, 0.28]) add(g, cyl(0.315, 0.315, 0.05), mat('kit'), 0, y, 0, true); if (tip) { g.rotation.z = 1.57; g.position.y = 0.31; g.rotation.y = 0.7; } };
  barrel(-0.4, -3.9, 'barrel'); barrel(0.3, -4.2, 'barrel'); barrel(-5.4, -3.6, 'drum'); barrel(3.2, 3.4, 'drum', true);

  // ---------- characters ----------
  const figure = (o) => {
    const ch = !!st.chunky, K = { head: ch ? 1.42 : 1, limb: ch ? 1.38 : 1, hand: ch ? 1.6 : 1, foot: ch ? 1.5 : 1, leg: ch ? 0.84 : 1, wide: ch ? 1.2 : 1, torso: ch ? 0.92 : 1 }, p = o.pose, T = o.trooper;
    const root = new THREE.Group(); root.position.set(o.x, 0, o.z); root.rotation.y = o.yaw; scene.add(root);
    const top = mat(T ? 'fatigue' : o.top), pants = mat(T ? 'fatigue' : 'jeans'), skin = mat(o.skin || 'skin', { rough: 0.6 }), kit = mat('kit'), armor = mat('armor', { rough: 0.6, metal: 0.2 }), shoe = mat('shoe');
    const UL = 0.44 * K.leg, LL = 0.46 * K.leg, hipH = (UL + LL + 0.05) * (p.hip ?? 1);
    const hips = new THREE.Group(); hips.position.y = hipH; hips.rotation.y = p.twist || 0; root.add(hips); add(hips, cap(0.15 * K.wide, 0.34 * K.wide), pants).rotation.z = Math.PI / 2; add(hips, rb(0.36 * K.wide, 0.07, 0.25 * K.wide, 0.02), kit, 0, 0.08, 0);
    const spine = new THREE.Group(); spine.position.y = 0.1; spine.rotation.x = p.spine; hips.add(spine);
    const tl = 0.5 * K.torso; add(spine, cap(0.165 * K.wide, tl + 0.1), top, 0, tl / 2, 0).scale.set(1.15, 1, 0.78);
    if (T) { add(spine, rb(0.4 * K.wide, 0.34, 0.33 * K.wide, 0.07), armor, 0, tl * 0.56, 0.005); for (const px of [-0.1, 0, 0.1]) add(spine, rb(0.085 * K.wide, 0.14, 0.06, 0.02), kit, px * K.wide, tl * 0.3, 0.16 * K.wide); add(spine, rb(0.28 * K.wide, 0.32, 0.14, 0.05), kit, 0.02, tl * 0.56, -0.21 * K.wide); add(spine, cyl(0.007, 0.007, 0.45), kit, 0.12, tl + 0.2, -0.22, true); add(spine, rb(0.07, 0.05, 0.02, 0.008), mat('unit'), -0.12 * K.wide, tl * 0.82, 0.172 * K.wide, true); }
    else if (o.vest) add(spine, rb(0.39 * K.wide, 0.3, 0.3 * K.wide, 0.06), mat('cloth'), 0, tl * 0.56, 0);
    const neck = new THREE.Group(); neck.position.y = tl + 0.06; neck.rotation.x = p.neck || 0; spine.add(neck);
    const hd = new THREE.Group(); hd.position.y = 0.11 * K.head; hd.scale.setScalar(K.head); neck.add(hd);
    if (T) { add(hd, sph(0.105), kit).scale.set(1, 1.15, 1.05); add(hd, sph(0.128), armor, 0, 0.045, -0.008).scale.set(1, 0.88, 1.08); add(hd, rb(0.2, 0.062, 0.06, 0.025), mat('lens', { rough: 0.12, metal: 0.3, glow: 0x35b8e0, scuff: false }), 0, 0.012, 0.1); add(hd, rb(0.12, 0.085, 0.09, 0.03), kit, 0, -0.065, 0.075); for (const ex of [-0.122, 0.122]) add(hd, sph(0.042), kit, ex, -0.012, -0.012).scale.set(0.7, 1.15, 1); add(hd, rb(0.03, 0.022, 0.24, 0.008), mat('unit'), 0, 0.158, -0.02, true); }
    else { add(hd, sph(0.105), skin).scale.set(1, 1.18, 1.06); for (const ex of [-0.038, 0.038]) add(hd, sph(0.014), mat('kit'), ex, 0.02, 0.098, true); add(hd, sph(0.11), mat(o.hat || 'cloth'), 0, 0.05, -0.012).scale.set(1.03, 0.9, 1.08); if (o.mask) add(hd, rb(0.17, 0.085, 0.1, 0.03), mat('band'), 0, -0.055, 0.06); }
    const arm = (sg, sh, el, sz) => { const s = new THREE.Group(); s.position.set(sg * 0.25 * K.wide, tl - 0.04, 0); s.rotation.set(sh, 0, sz); spine.add(s); add(s, cap(0.055 * K.limb, 0.32), top, 0, -0.15, 0); if (T) add(s, sph(0.085 * K.limb), armor, sg * 0.01, -0.03, 0).scale.set(1, 0.85, 1); else if (sg > 0) add(s, cyl(0.06 * K.limb, 0.06 * K.limb, 0.05), mat('band'), 0, -0.14, 0, true);
      const e = new THREE.Group(); e.position.y = -0.3; e.rotation.x = el; s.add(e); add(e, cap(0.046 * K.limb, 0.3), T || o.sleeves ? top : skin, 0, -0.15, 0); add(e, sph(0.05 * K.hand), T ? kit : skin, 0, -0.32, 0); return e; };
    const eR = arm(-1, p.rs, p.re, 0.12), eL = arm(1, p.ls, p.le, p.lz ?? -0.5);
    const leg = (sg, th, kn) => { const h = new THREE.Group(); h.position.set(sg * 0.1 * K.wide, -0.06, 0); h.rotation.x = th; hips.add(h); add(h, cap(0.08 * K.limb, UL + 0.04), pants, 0, -UL / 2, 0); if (T) add(h, rb(0.1 * K.limb, 0.16, 0.05, 0.02), kit, sg * 0.07 * K.limb, -UL * 0.4, 0.0);
      const k = new THREE.Group(); k.position.y = -UL; k.rotation.x = kn; h.add(k); add(k, cap(0.062 * K.limb, LL), pants, 0, -LL / 2, 0); if (T) add(k, sph(0.075 * K.limb), kit, 0, -0.02, 0.035); add(k, rb(0.13 * K.foot, 0.11 * K.foot, 0.28 * K.foot, 0.045), shoe, 0, -LL - 0.01, 0.05 * K.foot); };
    leg(1, p.tL, p.kL); leg(-1, p.tR, p.kR);
    const gun = new THREE.Group(); gun.position.set(0.02, -0.36, 0.03); eR.add(gun); const gm = mat('gun', { rough: 0.45, metal: 0.6 });
    add(gun, rb(0.06, 0.46, 0.11, 0.015), gm, 0, -0.08, 0); add(gun, rb(0.05, 0.24, 0.08, 0.015), gm, 0, 0.26, -0.01); add(gun, cyl(0.017, 0.017, 0.32), gm, 0, -0.46, 0.02); add(gun, rb(0.045, 0.1, 0.17, 0.012), gm, 0, -0.1, -0.12); add(gun, rb(0.032, 0.14, 0.04, 0.01), mat(T ? 'unit' : 'wood'), 0, -0.02, 0.075, true);
    const mz = new THREE.Object3D(); mz.position.set(0, -0.64, 0.02); gun.add(mz); root.updateMatrixWorld(true); return { root, mz };
  };
  const AIM = { spine: 0.1, rs: -0.8, re: -0.77, ls: -1.25, le: -0.35, tL: -0.12, kL: 0.2, tR: 0.22, kR: 0.25, neck: -0.05 };
  const RUN = { spine: 0.32, rs: -0.2, re: -1.3, ls: -0.95, le: -1.0, tL: -0.95, kL: 0.5, tR: 0.7, kR: 1.5, neck: -0.2, hip: 0.95 };
  const HIT = { spine: -0.45, rs: -2.0, re: -0.4, ls: 0.6, le: -0.5, lz: 0.9, tL: 0.5, kL: 1.2, tR: -0.5, kR: 0.4, neck: -0.6, hip: 0.9, twist: 0.6 };
  const tr = figure({ trooper: true, x: -3.5, z: 0.75, yaw: 1.42, pose: AIM });
  const e1 = figure({ x: 2.7, z: -1.7, yaw: -1.75, pose: { ...AIM, spine: 0.2 }, top: 'jacket', hat: 'cloth', mask: true, vest: true, sleeves: true, skin: 'skin2' });
  const e2 = figure({ x: 0.9, z: 2.0, yaw: -2.3, pose: HIT, top: 'jacket2', hat: 'jacket', sleeves: false }); e2.root.rotation.z = 0.25; e2.root.position.y = 0.06;
  figure({ x: 5.0, z: -2.4, yaw: -1.2, pose: RUN, top: 'cloth', hat: 'band', vest: false, sleeves: true });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: st.mono ? 0xe0531a : 0x35d6ff, transparent: true, opacity: 0.8 })); ring.position.set(-3.5, 0.03, 0.75); scene.add(ring);

  // gunfire: tracer, muzzle flash, impact on the falling hostile
  const a = new THREE.Vector3(), b = new THREE.Vector3(); tr.mz.getWorldPosition(a); b.set(0.9, 1.25, 2.0);
  const fxMat = new THREE.MeshBasicMaterial({ color: st.mono ? 0xe0531a : 0xffe2a0 }); fxMat.toneMapped = false; if (st.kind === 'pbr') fxMat.color.multiplyScalar(2.2);
  const trc = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1), fxMat); trc.position.copy(a).lerp(b, 0.5); trc.lookAt(b); trc.scale.z = a.distanceTo(b) * 0.8; scene.add(trc);
  const fl = new THREE.Group(); fl.position.copy(a); fl.lookAt(b); scene.add(fl); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6).rotateX(Math.PI / 2), fxMat); c.position.z = 0.25; c.rotation.z = i * 2.1; c.scale.set(i ? 2.2 : 1, i ? 0.3 : 1, i ? 0.5 : 1.3); fl.add(c); }
  const ml = new THREE.PointLight(0xffb060, st.night ? 7 : st.kind === 'pbr' ? 3.5 : 1.2, 7, 1.8); ml.position.copy(a); scene.add(ml);
  for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, rnd(0.08, 0.3)), fxMat); s.position.copy(b).add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.3, 0.6), rnd(-0.5, 0.5))); s.lookAt(b); scene.add(s); }
  if (st.night) { for (const [lx, lz] of [[-1, -4.9], [5.6, 2.6]]) { const l = new THREE.PointLight(0xff9a3c, 9, 13, 1.7); l.position.set(lx, 2.9, lz); l.castShadow = false; scene.add(l); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(2.5) })); bulb.position.copy(l.position); scene.add(bulb); } }
  for (const m of outl) { const h = new THREE.Mesh(m.geometry, hullMat); m.add(h); }

  // post chain
  composer = new EffectComposer(renderer); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  if (st.ao) { const ao = new GTAOPass(scene, camera, innerWidth, innerHeight); ao.blendIntensity = st.ao; ao.updateGtaoMaterial({ radius: st.kind === 'clay' ? 0.7 : 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.2, samples: 12 }); composer.addPass(ao); }
  if (st.bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), ...st.bloom));
  composer.addPass(new OutputPass());
  gradePass = new ShaderPass(GRADE); const u = gradePass.uniforms, g = st.grade || {};
  u.uSat.value = g.sat ?? 1; u.uCon.value = g.con ?? 1; u.uLow.value.setRGB(...(g.low || [1, 1, 1])); u.uHigh.value.setRGB(...(g.high || [1, 1, 1])); u.uVig.value = g.vig || 0; u.uGrain.value = g.grain || 0; u.uTilt.value = g.tilt || 0; u.uMode.value = st.ink ? 1 : 0;
  composer.addPass(gradePass);
  renderer.toneMappingExposure = st.exposure; renderer.toneMapping = st.kind === 'toon' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
}

function select(i) {
  cur = STYLES[i]; build(cur); $('name').textContent = cur.name; $('desc').textContent = cur.desc; $('cost').textContent = cur.cost;
  [...$('tabs').children].forEach((b, k) => b.classList.toggle('on', k === i)); resize();
}
function resize() {
  const pr = Math.min(devicePixelRatio || 1, 1.75); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); gradePass.uniforms.uRes.value.set(innerWidth * pr, innerHeight * pr); }
}
function frame() {
  requestAnimationFrame(frame); controls.update(); gradePass.uniforms.uTime.value = (performance.now() - t0) / 1000;
  try { composer.render(); } catch (e) { $('err').textContent = 'Render error: ' + (e.stack || e); }
}
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.5, 200); camera.position.set(-6.5, 10.5, 15);
  controls = new OrbitControls(camera, $('c')); controls.target.set(0.6, 1.0, -0.4); controls.enableDamping = true; controls.minDistance = 7; controls.maxDistance = 30; controls.maxPolarAngle = 1.45; controls.autoRotate = true; controls.autoRotateSpeed = 0.5; controls.enablePan = false;
  env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  STYLES.forEach((s, i) => { const b = document.createElement('button'); b.textContent = s.name; b.addEventListener('click', () => select(i)); $('tabs').appendChild(b); });
  addEventListener('resize', resize);
  const start = STYLES.findIndex((s) => location.hash === '#' + s.id); select(start < 0 ? 0 : start); frame(); window.__lab = { select, STYLES };
} catch (e) { $('err').textContent = 'Failed to start: ' + (e.stack || e); }
