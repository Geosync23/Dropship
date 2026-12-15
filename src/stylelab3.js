// Look-dev page 3: "Last Flight of the Halcyon". One raid, six art directions, each built from scratch for this page.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LOOKS } from './lab5/looks.js';

const $ = (id) => document.getElementById(id);
let renderer, controls, cur, env, t0 = performance.now();
function resize() {
  if (!cur) return; if (cur.resize) return cur.resize();
  const pr = Math.min(devicePixelRatio || 1, 1.75), w = innerWidth, h = innerHeight, c = cur.camera;
  if (cur.look) { c.top = cur.orthoH / 2; c.bottom = -cur.orthoH / 2; return cur.look.resize(w, h, pr); }
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  if (c.isPerspectiveCamera) { c.aspect = w / h; if (w < h) c.fov = Math.min(70, (cur.fov0 ||= c.fov) * 1.9); else if (cur.fov0) c.fov = cur.fov0; } else { const k = cur.orthoH / 2 * (w < h ? 1.35 : 1); c.left = -k * w / h; c.right = k * w / h; c.top = k; c.bottom = -k; } c.updateProjectionMatrix();
  cur.composer.setPixelRatio(pr); cur.composer.setSize(w, h); cur.fin.uniforms.uRes.value.set(w * pr, h * pr); cur.onResize?.(w * pr, h * pr);
}
function select(i) {
  const L = LOOKS[i], two = !!L.build2d; $('c').style.display = two ? 'none' : 'block'; $('p').style.display = two ? 'block' : 'none'; if (controls) { controls.dispose(); controls = null; }
  if (two) cur = L.build2d($('p'));
  else { renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1; cur = L.build(renderer, env); if (cur.tone) { renderer.toneMapping = cur.tone[0]; renderer.toneMappingExposure = cur.tone[1]; }
    controls = new OrbitControls(cur.camera, $('c')); controls.target.copy(cur.target); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = 1.45; if (cur.orbit) { controls.minAzimuthAngle = cur.orbit.minAz; controls.maxAzimuthAngle = cur.orbit.maxAz; } controls.update(); }
  $('name').textContent = L.info.name; $('kind').textContent = L.info.kind; $('desc').textContent = L.info.desc; $('cost').textContent = L.info.cost; [...$('tabs').children].forEach((b, k) => b.classList.toggle('on', k === i)); location.hash = L.info.id; resize();
}
function frame() { requestAnimationFrame(frame); const t = (performance.now() - t0) / 1000;
  try { if (cur.resize) return cur.tick(t); controls.update(); cur.tick?.(t); if (cur.look) cur.look.render(); else { cur.fin.uniforms.uTime.value = t; cur.composer.render(); } } catch (e) { $('err').textContent = 'Render error: ' + (e.stack || e); } }
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  LOOKS.forEach((L, i) => { const b = document.createElement('button'); b.textContent = (i + 1) + ' · ' + L.info.name; b.addEventListener('click', () => select(i)); $('tabs').appendChild(b); });
  addEventListener('resize', resize); const s = LOOKS.findIndex((L) => location.hash === '#' + L.info.id); select(s < 0 ? 0 : s); frame(); window.__lab = { select, LOOKS };
} catch (e) { $('err').textContent = 'Failed to start: ' + (e.stack || e); }
