// Look-dev page 2: three separately built scenes, each a different visual direction for the game.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as tactical from './lab2/tactical.js';
import * as cartoon from './lab2/cartoon.js';
import * as pixel from './lab2/pixel.js';

const LOOKS = [tactical, cartoon, pixel];
const $ = (id) => document.getElementById(id);
let renderer, controls, cur, env, t0 = performance.now();
function resize() {
  const pr = Math.min(devicePixelRatio || 1, 1.75), w = innerWidth, h = innerHeight; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); if (!cur) return;
  const c = cur.camera; if (c.isPerspectiveCamera) c.aspect = w / h; else { const k = cur.orthoH / 2; c.left = -k * w / h; c.right = k * w / h; c.top = k; c.bottom = -k; } c.updateProjectionMatrix();
  cur.composer.setPixelRatio(pr); cur.composer.setSize(w, h); cur.fin.uniforms.uRes.value.set(w * pr, h * pr); cur.onResize?.(w * pr, h * pr);
}
function select(i) {
  const L = LOOKS[i]; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1; cur = L.build(renderer, env);
  if (controls) controls.dispose(); controls = new OrbitControls(cur.camera, $('c')); controls.target.copy(cur.target); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = 1.5; controls.autoRotate = !!cur.auto; controls.autoRotateSpeed = cur.auto || 0; controls.minDistance = 4; controls.maxDistance = 40; controls.enableZoom = !cur.noZoom;
  $('name').textContent = L.info.name; $('desc').textContent = L.info.desc; $('cost').textContent = L.info.cost; [...$('tabs').children].forEach((b, k) => b.classList.toggle('on', k === i)); resize();
}
function frame() { requestAnimationFrame(frame); const t = (performance.now() - t0) / 1000; controls.update(); cur.fin.uniforms.uTime.value = t; try { cur.tick?.(t); cur.composer.render(); } catch (e) { $('err').textContent = 'Render error: ' + (e.stack || e); } }
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  LOOKS.forEach((L, i) => { const b = document.createElement('button'); b.textContent = L.info.name; b.addEventListener('click', () => select(i)); $('tabs').appendChild(b); });
  addEventListener('resize', resize); const s = LOOKS.findIndex((L) => location.hash === '#' + L.info.id); select(s < 0 ? 0 : s); frame(); window.__lab = { select, LOOKS };
} catch (e) { $('err').textContent = 'Failed to start: ' + (e.stack || e); }
