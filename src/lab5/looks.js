// Six art directions for the same raid. Three are 3D, one is hand-drawn 2D pixel art, two are pixel art produced by a 3D engine.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { finishPass } from '../lab2/post.js';
import { createPixelLook, toon, glow } from '../../pixel-kit/src/pixel-look.js';
import { buildSet, fireLines, box, CAST } from './geo.js';
import { createPixelScene, makeSprite } from './sprites.js';

const ortho = (h, dir, target) => { const c = new THREE.OrthographicCamera(-1, 1, h / 2, -h / 2, 0.1, 200); c.position.copy(target).addScaledVector(new THREE.Vector3(...dir).normalize(), 60); c.lookAt(target); return c; };
function chain(renderer, scene, camera, { bloom, fin, extra } = {}) {
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  if (bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), bloom[0], bloom[1], bloom[2]));
  composer.addPass(new OutputPass()); const f = finishPass(fin || {}); composer.addPass(f); if (extra) composer.addPass(extra); return { composer, fin: f };
}
// muzzle flashes and tracers shared by the 3D looks
function fireFX(scene, lines, flashMat, tracerMat, lights) {
  const items = lines.map((L, i) => { const dir = L.b.clone().sub(L.a), len = dir.length(); dir.normalize();
    const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), flashMat); flash.position.copy(L.a).addScaledVector(dir, 0.16); flash.lookAt(L.b); scene.add(flash);
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.9), tracerMat); tr.lookAt(dir); scene.add(tr); let pl = null; if (lights) { pl = new THREE.PointLight(lights, 0, 9, 1.6); pl.position.copy(L.a); scene.add(pl); }
    return { L, dir, len, flash, tr, pl, off: i * 0.37 }; });
  return (t) => { for (const it of items) { const ph = (t * 2.4 + it.off) % 1, on = ph < 0.2; it.flash.visible = on; it.flash.scale.set(1 + ph * 6, 1 + ph * 6, 3.4 - ph * 6); it.flash.rotation.z = t * 40;
    const d = ph * 1.25 * it.len; it.tr.visible = d < it.len - 0.9; it.tr.position.copy(it.L.a).addScaledVector(it.dir, d + 0.95); it.tr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), it.dir); if (it.pl) it.pl.intensity = on ? 28 * (1 - ph * 4) : 0; } };
}

// ============ 1. FACETED ============
export const faceted = { info: { id: 'faceted', name: 'Faceted', kind: '3D', desc: 'Hard-edged low-poly forms with flat colour and no textures. Two-tone lighting: warm sun against teal shadow, long crisp shadows, chunky faceted smoke. Reads clearly at phone size and stays cheap.', cost: 'Cost: low' },
  build(renderer) {
    const C = { floor: 0xd9c9a8, line: 0xf5efe0, wall: 0xe6d7ba, trim: 0x8b7d68, concrete: 0xbdb6a6, rubble: 0x9d978b, rebar: 0x8a3f22, crate: 0xe07b39, crate2: 0x3f8f8a, crateEdge: 0x9c4f22, barrel: 0x2f6f7a, barrelBand: 0x1f4a55, metal: 0x5a6672, carton: 0xc9a66b, carton2: 0xa9834f, brass: 0xe8b830, gun: 0x22252b,
      f_cloth: 0x27446b, f_armor: 0xdcc48e, f_gear: 0x1d2430, skin: 0xd9a07a, h_cloth: 0x2b2b33, h_armor: 0x50535e, h_gear: 0x17181d };
    const B = { glass: 0xd7f3f2, lamp: 0xfff1c0, f_accent: 0xffc021, h_accent: 0xff3b30 }, cache = {};
    const M = (s) => cache[s] ||= B[s] ? new THREE.MeshBasicMaterial({ color: B[s] }) : new THREE.MeshLambertMaterial({ color: C[s] ?? 0xff00ff, flatShading: true });
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x17323d); const set = buildSet(M, { prop: { head: 1.12, sh: 1.2, bulk: 1.14 } }); scene.add(set.group);
    scene.add(new THREE.HemisphereLight(0x8fc4d8, 0x1d3a4a, 1.5)); const sun = new THREE.DirectionalLight(0xffe2b0, 3.1); sun.position.set(9, 13, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.radius = 1; scene.add(sun);
    // faceted smoke and dust
    const puffM = new THREE.MeshLambertMaterial({ color: 0xf2ead8, flatShading: true }), puffs = [];
    for (const [x, y, z, n, s] of [[-2.6, 0.6, 3.9, 7, 0.5], [-4.0, 1.3, -0.9, 4, 0.3], [4.0, 0.9, 1.0, 4, 0.26]]) for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(s * (0.6 + Math.random() * 0.7), 0), puffM); p.position.set(x + (Math.random() - 0.5) * 1.3, y + Math.random() * 1.2, z + (Math.random() - 0.5) * 1.1); p.castShadow = true; p.userData.b = p.position.clone(); p.userData.k = Math.random() * 6; scene.add(p); puffs.push(p); }
    const fx = fireFX(scene, fireLines(set.figs), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), new THREE.MeshBasicMaterial({ color: 0xffe07a }));
    const target = new THREE.Vector3(0, 1, 0), camera = ortho(15.5, [1, 0.95, 1.15], target);
    return { scene, camera, target, orthoH: 15.5, ...chain(renderer, scene, camera, { fin: { sat: 1.12, con: 1.06, vig: 0.28 } }), tick(t) { fx(t); for (const p of puffs) { p.position.y = p.userData.b.y + Math.sin(t * 0.6 + p.userData.k) * 0.12; p.rotation.y = t * 0.2 + p.userData.k; } } };
  } };

// ============ 2. NOIR ============
export const noir = { info: { id: 'noir', name: 'Noir', kind: '3D', desc: 'Lighting carries everything. A near-black set, fog, hard pools from hanging lamps and a cold shaft through the loading door. Figures are mostly silhouette, picked out by rim light, a lens glint and muzzle flash. Serious and cinematic; hides low model detail.', cost: 'Cost: high' },
  build(renderer, env) {
    const C = { floor: [0x24272c, 0.3], line: [0x55585c, 0.5], wall: [0x2a2e34, 0.9], trim: [0x1a1c20, 0.8], concrete: [0x4a4c50, 0.9], rubble: [0x3a3c40, 0.9], rebar: [0x4a2a1c, 0.6], crate: [0x3a2c20, 0.85], crate2: [0x26302c, 0.85], crateEdge: [0x1e1814, 0.8], barrel: [0x1c2c30, 0.45], barrelBand: [0x121a1c, 0.5], metal: [0x2a2e34, 0.45], carton: [0x4a4030, 0.9], carton2: [0x3a3226, 0.9], brass: [0xb08a30, 0.3], gun: [0x0c0d10, 0.4],
      f_cloth: [0x1a2434, 0.9], f_armor: [0x4a4636, 0.7], f_gear: [0x0e1014, 0.7], skin: [0x8a6650, 0.7], h_cloth: [0x101014, 0.85], h_armor: [0x1c1e24, 0.35], h_gear: [0x08090b, 0.6] };
    const B = { glass: 0x3a5c7c, lamp: 0xffe6b0, f_accent: 0xffb020, h_accent: 0xff2a1c }, cache = {};
    const M = (s) => cache[s] ||= B[s] ? new THREE.MeshBasicMaterial({ color: new THREE.Color(B[s]).multiplyScalar(s === 'glass' ? 1 : 2.2) }) : new THREE.MeshStandardMaterial({ color: C[s]?.[0] ?? 0xff00ff, roughness: C[s]?.[1] ?? 0.8, metalness: s === 'metal' || s === 'barrel' || s === 'gun' ? 0.6 : 0, flatShading: true });
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030406); scene.fog = new THREE.FogExp2(0x05070b, 0.03); scene.environment = env; scene.environmentIntensity = 0.1;
    const set = buildSet(M, { prop: { head: 0.95, bulk: 0.95, leg: 1.08 } }); scene.add(set.group);
    scene.add(new THREE.HemisphereLight(0x3a5078, 0x080a0e, 1.5)); const rim = new THREE.DirectionalLight(0x7fa8d8, 1.7); rim.position.set(-6, 7, -12); scene.add(rim);
    const coneM = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.014, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    set.lamps.forEach((p, i) => { const s = new THREE.SpotLight(0xffd9a0, 110, 14, 0.72, 0.55, 1.5); s.position.copy(p); s.target.position.set(p.x, 0, p.z); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0008; scene.add(s, s.target);
      for (const k of [1, 0.8, 0.6, 0.4]) { const c = new THREE.Mesh(new THREE.ConeGeometry(3.4 * k, 4.1, 40, 1, true), coneM); c.position.set(p.x, p.y - 2.0, p.z); scene.add(c); } });
    const door = new THREE.SpotLight(0x9fd0ff, 420, 30, 0.42, 0.6, 1.4); door.position.set(-17, 3.2, 0.2); door.target.position.set(4, 0, 0.6); door.castShadow = true; door.shadow.mapSize.set(1024, 1024); door.shadow.bias = -0.0008; scene.add(door, door.target);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(11, 3.2, 5.0).translate(5.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false })); shaft.position.set(-10, 1.6, 0.2); scene.add(shaft);
    const n = 500, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 20, Math.random() * 4.4, (Math.random() - 0.5) * 14], i * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xbfd0e0, size: 0.035, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);
    const fx = fireFX(scene, fireLines(set.figs), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0b0).multiplyScalar(3) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc060).multiplyScalar(2.5) }), 0xffc070);
    const target = new THREE.Vector3(-0.5, 0.6, 0.5), camera = new THREE.PerspectiveCamera(27, 1, 0.5, 120); camera.position.set(19, 9.5, 19);
    return { scene, camera, target, tone: [THREE.ACESFilmicToneMapping, 1.15], ...chain(renderer, scene, camera, { bloom: [0.75, 0.5, 0.72], fin: { sat: 0.72, con: 1.12, low: [0.86, 0.96, 1.1], high: [1.06, 1, 0.92], vig: 0.95, grain: 0.05 } }), tick(t) { fx(t); dust.rotation.y = t * 0.01; dust.position.y = Math.sin(t * 0.2) * 0.1; } };
  } };

// ============ 3. SCHEMATIC ============
function label(text, color) { const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d'); x.font = 'bold 26px "Arial Narrow", Arial, sans-serif'; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, 6, 25); x.fillRect(0, 44, x.measureText(text).width + 12, 2);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(3.2, 0.6, 1); s.center.set(0, 0.5); s.renderOrder = 10; return s; }
export const schematic = { info: { id: 'schematic', name: 'Schematic', kind: '3D', desc: 'The fight as the Halcyon\'s tactical display: dark fills, glowing edge lines, colour only for meaning (crew cyan, hostiles red, cover white). Sightlines, move orders and callsigns are part of the picture. Very cheap, very readable, and unlike anything else on a phone.', cost: 'Cost: very low' },
  build(renderer) {
    const FILL = { floor: 0x07111a, wall: 0x0a1824, env: 0x0a1620, cover: 0x10283a, rubble: 0x0d2030, friendly: 0x08302e, hostile: 0x34100a, glass: 0x0f2a3a, glow: 0x57b8e0 }, LINE = { floor: 0x1d4a66, wall: 0x35769c, env: 0x2a5f80, cover: 0xa8dcff, rubble: 0x4a88a8, friendly: 0x3dffd2, hostile: 0xff5a3c, glass: 0x57b8e0, glow: 0xffffff };
    const fm = {}, lm = {}, dummy = new THREE.MeshBasicMaterial(), M = () => dummy;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050b11); const set = buildSet(M, { duct: false }); scene.add(set.group);
    const meshes = []; set.group.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) { const cat = o.userData.cat || 'env'; o.material = fm[cat] ||= new THREE.MeshBasicMaterial({ color: FILL[cat], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if (cat === 'floor' && o.geometry.attributes.position.count && o.scale.x === 1 && o.position.y > -0.1) { o.material = fm.lane ||= new THREE.MeshBasicMaterial({ color: 0x163a50 }); continue; }
      o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 25), lm[cat] ||= new THREE.LineBasicMaterial({ color: new THREE.Color(LINE[cat]).multiplyScalar(cat === 'friendly' || cat === 'hostile' ? 1.5 : cat === 'cover' ? 0.8 : 1) }))); }
    const grid = []; for (let x = -10; x <= 10; x++) grid.push(x, 0.01, -7, x, 0.01, 7); for (let z = -7; z <= 7; z++) grid.push(-10, 0.01, z, 10, 0.01, z); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3)); scene.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x0f2a3a })));
    const flat = (geo, color, op, x, z, ry = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.rotation.z = ry; m.position.set(x, 0.03, z); scene.add(m); return m; };
    const cones = []; let fi = 0;
    for (const f of set.figs) { const c = f.cast, col = c.team === 'f' ? 0x3dffd2 : 0xff5a3c; flat(new THREE.RingGeometry(0.5, 0.58, 32), col, 0.9, c.x, c.z);
      if (c.team === 'h' && c.pose !== 'hit') cones.push(flat(new THREE.CircleGeometry(8, 24, -0.38, 0.76), 0xff5a3c, 0.07, c.x, c.z, c.face > 0 ? 0 : Math.PI));
      const l = label(c.team === 'f' ? 'HALCYON-' + (++fi) : c.pose === 'hit' ? 'DOWN' : 'HOSTILE', c.team === 'f' ? '#3dffd2' : '#ff7a5c'); l.position.set(c.x + 0.5, 2.5, c.z); scene.add(l); }
    { const l = label('COVER 58%', '#a8dcff'); l.position.set(4.4, 0.3, 3.4); scene.add(l); const l2 = label('PILLAR FAILING', '#ffd070'); l2.position.set(-2.7, 3.4, 3.6); scene.add(l2); }
    // a move order for the runner: dashed path to his next cover, with a marker on it
    const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(8.1, 0.04, 4.3), new THREE.Vector3(5.6, 0.04, 4.6), new THREE.Vector3(3.9, 0.04, 4.1)]), new THREE.LineDashedMaterial({ color: 0x3dffd2, dashSize: 0.3, gapSize: 0.2 })); path.computeLineDistances(); scene.add(path);
    const mark = flat(new THREE.RingGeometry(0.34, 0.44, 4), 0x3dffd2, 1, 3.9, 4.1);
    const fl = fireLines(set.figs), shots = fl.map((L) => { const g = new THREE.BufferGeometry().setFromPoints([L.a, L.b]); const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: L.team === 'f' ? 0xc8fff2 : 0xffb0a0, transparent: true })); scene.add(ln); return ln; });
    const target = new THREE.Vector3(0, 0.6, 0), camera = ortho(16.5, [0.8, 1.45, 1.0], target);
    return { scene, camera, target, orthoH: 16.5, ...chain(renderer, scene, camera, { bloom: [0.55, 0.35, 0.25], fin: { con: 1.05, vig: 0.55, grain: 0.03 } }), tick(t) { shots.forEach((s, i) => { s.material.opacity = ((t * 2.4 + i * 0.37) % 1) < 0.25 ? 1 : 0.12; }); mark.rotation.z = t; cones.forEach((c, i) => { c.material.opacity = 0.06 + 0.02 * Math.sin(t * 2 + i); }); } };
  } };

// ============ 4. TRUE PIXEL (2D) ============
export const pixel2d = { info: { id: 'pixel', name: 'True pixel', kind: '2D pixel art', desc: 'Actual 2D pixel art, drawn pixel by pixel on a ' + '230-line canvas with a fixed palette and no 3D or filters. Sprites are shaded in three tones with an ink outline; light is dithered. The game would be redrawn as a 2D game, so the camera could not rotate and physics debris would become sprite animation.', cost: 'Cost: lowest to run, highest to draw' },
  build2d(canvas) { let sc = null; const ctx = canvas.getContext('2d');
    // whole screen pixels only: pick an integer scale that gives roughly 225 lines, then size the art to fit
    const resize = () => { const dpr = devicePixelRatio || 1, k = Math.max(1, Math.round(innerHeight * dpr / 225)), H = Math.ceil(innerHeight * dpr / k), W = Math.max(340, Math.ceil(innerWidth * dpr / k)); canvas.width = W; canvas.height = H; canvas.style.width = (W * k / dpr) + 'px'; canvas.style.height = (H * k / dpr) + 'px'; canvas.style.left = Math.min(0, (innerWidth - W * k / dpr) / 2) + 'px'; ctx.imageSmoothingEnabled = false; sc = createPixelScene(W, H); };
    resize(); return { resize, tick(t) { sc.draw(ctx, t); } }; } };

// ============ 5. HD-2D ============
function ptex(kind) {
  const N = 32, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), h = (a, b) => { let n = (a * 374761393 + b * 668265263 + kind.length * 7919) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
  const R = { floor: ['#2a2d38', '#3a3e4a', '#4f5360', '#63666e'], wall: ['#243044', '#31425a', '#435a74', '#56708c'], concrete: ['#4a4e58', '#6a6e76', '#868a8e', '#9a9c9c'], wood: ['#4a2c1c', '#7a4a26', '#a9703a', '#c08a4a'], wood2: ['#2c4430', '#426a48', '#5f9068', '#74a47c'], metal: ['#22262e', '#343a46', '#4a5262', '#5c6676'], teal: ['#163a40', '#1f5a5e', '#2f8f86', '#3aa39a'], carton: ['#5a5236', '#8a7e52', '#b8aa74', '#c8ba88'], dark: ['#0f1116', '#1c1f26', '#2e323c', '#3a3e48'], navy: ['#16223c', '#25365c', '#30487a', '#3a5486'], olive: ['#3e4c38', '#62745a', '#7c8e70', '#95a888'], coal: ['#18181e', '#2a2a32', '#363640', '#40404c'], steel: ['#3a3d46', '#5c606c', '#747884', '#8a8e9a'], skin: ['#8a5a44', '#c98a66', '#d8a078', '#eab58c'] }[kind];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let l = 1 + (h(i >> 3, j >> 3) > 0.55 ? 1 : 0) + (h(i, j) > 0.95 ? 1 : 0) - (h(i, j) < 0.03 ? 1 : 0);
    if (kind === 'floor' && (i % 16 === 0 || j % 16 === 0)) l = 0; if (kind === 'wall' && (i === 0 || j % 16 === 0)) l = 0; if (kind === 'wall' && i === 1) l = 3; if ((kind === 'wood' || kind === 'wood2') && j % 8 === 0) l = 0; if ((kind === 'wood' || kind === 'wood2') && j % 8 === 1) l = 3; if (kind === 'concrete' && j % 16 === 0) l = 0; if (kind === 'metal' && j % 8 === 0) l = 0; if (kind === 'teal' && (j % 16 < 2)) l = 0;
    x.fillStyle = R[Math.max(0, Math.min(3, l))]; x.fillRect(i, j, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TILT = { uniforms: { tDiffuse: { value: null }, uAmt: { value: 0.006 }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt, uAsp; varying vec2 vUv; void main(){ float k = smoothstep(0.3, 0.52, abs(vUv.y - 0.5)) * uAmt; if (k < 0.0004) { gl_FragColor = texture2D(tDiffuse, vUv); return; } vec3 c = vec3(0.0); float n = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 16.0); c += texture2D(tDiffuse, vUv + vec2(cos(a) / uAsp, sin(a)) * r * k).rgb; n += 1.0; } gl_FragColor = vec4(c / n, 1.0); }` };
const HD = [{ id: 'hd2d', name: 'HD-2D', kind: 'Pixel art in 3D', desc: 'Hand-drawn pixel sprites standing in a real 3D set. The room is 3D geometry with pixel-art textures, so it keeps real lights, shadows, muzzle-flash lighting, bloom and a tilt-shift blur, and the physics destruction still works. Characters are flat sprites, so they need frames drawn for each facing.', cost: 'Cost: medium' },
  { id: 'hd3d', name: 'HD-2D · 3D cast', kind: 'Pixel art in 3D', desc: 'Look 5 with the sprites swapped for full 3D characters. They wear the same pixel-art textures as the room and are lit by the same lamps and muzzle flashes, so they cast real shadows, can be seen from any side and can ragdoll. Drag to turn the camera all the way round.', cost: 'Cost: medium' }];
const hdBuild = (solid) => function (renderer) {
    const T = {}, tex = (k) => T[k] ||= ptex(k), MAP = { f_cloth: 'navy', f_armor: 'olive', f_gear: 'dark', skin: 'skin', h_cloth: 'coal', h_armor: 'steel', h_gear: 'dark', floor: 'floor', line: 'carton', wall: 'wall', trim: 'dark', concrete: 'concrete', rubble: 'concrete', rebar: 'wood', crate: 'wood', crate2: 'wood2', crateEdge: 'dark', barrel: 'teal', barrelBand: 'dark', metal: 'metal', carton: 'carton', carton2: 'wood', brass: 'carton', gun: 'dark' }, cache = {};
    const M = (s) => cache[s] ||= s === 'glass' ? new THREE.MeshBasicMaterial({ color: 0x6fa8c0 }) : s === 'lamp' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe8a0).multiplyScalar(3) }) : s === 'f_accent' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc23a).multiplyScalar(1.6) }) : s === 'h_accent' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b30).multiplyScalar(2.2) }) : new THREE.MeshStandardMaterial({ map: tex(MAP[s] || 'dark'), roughness: 0.9, flatShading: true });
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x06080e); scene.fog = new THREE.Fog(0x06080e, 26, 44); const set = buildSet(M, { figs: solid, duct: false, prop: { head: 1.1, sh: 1.12, bulk: 1.1 } }); set.group.scale.x = -1; scene.add(set.group);
    scene.add(new THREE.HemisphereLight(0x8aa6d0, 0x2a2c34, 1.7)); const moon = new THREE.DirectionalLight(0xc0d8ff, 1.3); moon.position.set(4, 9, 9); scene.add(moon);
    set.lamps.forEach((p, i) => { const s = new THREE.SpotLight(0xffc880, 90, 13, 0.8, 0.6, 1.5); s.position.set(-p.x, p.y, p.z); s.target.position.set(-p.x, 0, p.z); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.001; scene.add(s, s.target); });
    const door = new THREE.SpotLight(0xa8e0ff, 300, 30, 0.42, 0.6, 1.4); door.position.set(17, 3.2, 0.2); door.target.position.set(-4, 0, 0.6); door.castShadow = true; door.shadow.bias = -0.001; scene.add(door, door.target);
    // sprites: one upright card per character, feet on the floor
    const PX = 1.82 / 34, cards = [], flashes = [], blob = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false });
    if (solid) { scene.updateMatrixWorld(true); for (const L of fireLines(set.figs)) { L.b.x *= -1; flashes.push(L); } }
    else for (const c of CAST) { const frames = [0, 1].map((b) => { const s = makeSprite(c.team, c.pose === 'run' && b ? 'run2' : c.pose, c.pose === 'run' || c.pose === 'hit' ? 0 : b), t = new THREE.CanvasTexture(s.canvas); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return { s, t }; });
      const s = frames[0].s, w = s.canvas.width * PX, h = s.canvas.height * PX, dir = c.team === 'f' ? 1 : -1, x = -c.x, z = c.z + (c.pose === 'aim' && c.team === 'f' ? 1.3 : 0);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: frames[0].t, alphaTest: 0.5, side: THREE.DoubleSide })); m.scale.x = dir; m.position.set(x + dir * (s.canvas.width / 2 - s.ox) * PX, h / 2 - (s.canvas.height - s.oy) * PX, z); scene.add(m); cards.push({ m, frames, run: c.pose === 'run' });
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), blob); sh.rotation.x = -Math.PI / 2; sh.scale.set(1, 0.55, 1); sh.position.set(x, 0.02, z); scene.add(sh);
      if (c.fire && s.muzzle) { const a = new THREE.Vector3(x + dir * s.muzzle[0] * PX, -s.muzzle[1] * PX, z + 0.03), b = a.clone().add(new THREE.Vector3(dir * 8.5, c.team === 'f' ? 0.1 : -0.3, c.team === 'f' ? (c.pose === 'kneel' ? 0.5 : 2.6) : 2.0)); flashes.push({ a, b, team: c.team }); } }
    const fx = fireFX(scene, flashes, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0b0).multiplyScalar(3) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd070).multiplyScalar(2.5) }), 0xffc070);
    const target = new THREE.Vector3(0, 1.0, -0.6), camera = new THREE.PerspectiveCamera(23, 1, 1, 120); camera.position.set(solid ? -7.5 : 0, solid ? 8.0 : 8.4, solid ? 15.5 : 18.5); if (solid) { const rim = new THREE.DirectionalLight(0xbfe0ff, 2.2); rim.position.set(3, 6, -12); scene.add(rim); }
    const tilt = new ShaderPass(TILT), ch = chain(renderer, scene, camera, { bloom: [0.35, 0.4, 0.9], fin: { sat: 1.15, con: 1.08, vig: 0.6 }, extra: tilt });
    return { scene, camera, target, tone: [THREE.ACESFilmicToneMapping, 1.2], ...ch, orbit: solid ? null : { minAz: -0.5, maxAz: 0.5 }, onResize(w, h) { tilt.uniforms.uAsp.value = w / h; }, tick(t) { fx(t); const f = Math.floor(t * 4) & 1, r = Math.floor(t * 7) & 1; for (const c of cards) c.m.material.map = c.frames[c.run ? r : f].t; } };
  };
export const hd2d = { info: HD[0], build: hdBuild(false) }, hd3d = { info: HD[1], build: hdBuild(true) };

// ============ 6. RENDERED PIXEL ============
const DUSK = [0x0b0d14, 0x151a26, 0x1f2a3c, 0x2c3e5a, 0x3f5c7a, 0x6a8aa0, 0xa8c4c8, 0xf2f0e0, 0x2a2420, 0x4a3c30, 0x6f5c44, 0x9a8460, 0xc9b488, 0xead9b0, 0x33363f, 0x55585f, 0x7c7e80, 0xa6a69e, 0x4a2414, 0x8a421e, 0xc96a2c, 0xf09a3c, 0xffd070, 0x0f2a2e, 0x1c4a4c, 0x2f7a74, 0x58b09a, 0x7a1c18, 0xd93a2c, 0xff8a60, 0x16223c, 0x27406a];
export const pixel3d = { info: { id: 'pixel3d', name: 'Pixel render', kind: 'Pixel art in 3D', desc: 'Everything is a full 3D model, drawn at about 300 lines with inked edges, banded light and a fixed 32-colour palette, so each frame lands as pixel art. Nothing changes underneath: the camera still rotates, ragdolls and debris still simulate. Drag to turn it and watch the pixels redraw.', cost: 'Cost: low' },
  build(renderer) {
    const C = { floor: 0x7c7e80, line: 0xead9b0, wall: 0x3f5c7a, trim: 0x1f2a3c, concrete: 0xa6a69e, rubble: 0x7c7e80, rebar: 0x8a421e, crate: 0xc96a2c, crate2: 0x2f7a74, crateEdge: 0x4a2414, barrel: 0x2f7a74, barrelBand: 0x0f2a2e, metal: 0x3f5c7a, carton: 0x9a8460, carton2: 0x6f5c44, brass: 0xffd070, gun: 0x151a26,
      f_cloth: 0x27406a, f_armor: 0xa6a69e, f_gear: 0x151a26, skin: 0xd9a07a, h_cloth: 0x33363f, h_armor: 0x55585f, h_gear: 0x0b0d14 }, B = { glass: [0xa8c4c8, 1.5], lamp: [0xffd070, 1.6], f_accent: [0xffd070, 1.5], h_accent: [0xd93a2c, 1.6] }, cache = {};
    const M = (s) => cache[s] ||= B[s] ? glow(B[s][0], B[s][1]) : toon(C[s] ?? 0xff00ff);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0d14); const set = buildSet(M, { prop: { head: 1.18, sh: 1.15, bulk: 1.18 } }); scene.add(set.group);
    scene.add(new THREE.HemisphereLight(0x6a8aa0, 0x1f2a3c, 1.3)); const sun = new THREE.DirectionalLight(0xfff2e0, 2.1); sun.position.set(8, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 50 }); sun.shadow.bias = -0.0008; scene.add(sun);
    const fx = fireFX(scene, fireLines(set.figs), glow(0xfff0b0, 2), glow(0xffd070, 1.6));
    const target = new THREE.Vector3(0, 1, 0), camera = ortho(13.2, [1, 0.9, 1.15], target), look = createPixelLook(renderer, scene, camera, { lines: 300, palette: DUSK, normalEdge: 0.35, depthEdge: 0.55, dither: 0.03, saturation: 1.0, contrast: 1.08 });
    return { scene, camera, target, orthoH: 13.2, look, tick: fx };
  } };
export const LOOKS = [faceted, noir, schematic, pixel2d, hd2d, pixel3d, hd3d];
