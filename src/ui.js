import * as THREE from 'three';
import { G } from './g.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3();
export const ui = {
  callouts: [], actionCb: null, bannerT: 0, lastCall: 0,
  init() {
    this.el = { hp: $('hpbar').firstElementChild, obj: $('obj'), foes: $('foes'), banner: $('banner'), action: $('action'), br: $('br'), ammo: $('ammo'), nade: $('nade'), reload: $('reload'), reticle: $('reticle'), hold: $('holdring'), vig: $('vig'), calls: $('callouts'), hint: $('hint') };
    this.el.action.addEventListener('click', () => { const cb = this.actionCb; if (!cb) return; this.clearAction(); audio.click(); cb(); });
    this.el.reload.addEventListener('click', () => G.player?.reload());
    this.el.toast = $('toast'); this.el.walk = $('walkbtn'); this.el.dodge = $('dodge'); this.el.fade = $('fade'); this.el.cam = $('camctl'); this.el.mv = $('moveprompt');
    this.el.mv.addEventListener('click', () => { const cb = this.mvCb; this.movePrompt(); if (cb) { audio.click(); cb(); } });
    this.el.nade.addEventListener('click', () => { if (G.player && G.player.grenades > 0 && G.player.control) { G.nadeMode = !G.nadeMode; audio.click(); } });
    for (let i = 0; i < 4; i++) { const d = document.createElement('div'); d.className = 'callout'; this.el.calls.appendChild(d); this.callouts.push({ d, t: 0, ch: null }); }
  },
  holdRing(x, y, ms) {
    const h = this.el.hold; h.style.animation = 'none'; h.style.display = 'none'; if (x === undefined) return;
    h.style.left = x + 'px'; h.style.top = y + 'px'; h.style.display = 'block'; void h.offsetWidth; h.style.animation = `holdfill ${ms}ms linear forwards`;
  },
  movePrompt(x, y, cb) {
    const m = this.el.mv; this.mvCb = cb || null; if (!cb) { m.style.display = 'none'; return; }
    m.style.left = Math.max(80, Math.min(innerWidth - 80, x)) + 'px'; m.style.top = Math.max(70, y - 34) + 'px'; m.style.display = 'block'; this.mvT = 3.5;
  },
  fade(cb) { const f = this.el.fade; f.style.opacity = 1; setTimeout(() => { cb(); setTimeout(() => { f.style.opacity = 0; }, 250); }, 650); },
  toast(text, dur = 1.8) { const t = this.el.toast; t.textContent = text; t.style.opacity = 1; this.toastT = dur; },
  setAction(text, cb) { this.actionCb = cb; this.el.action.textContent = text; this.el.action.style.display = 'block'; },
  clearAction() { this.actionCb = null; this.el.action.style.display = 'none'; },
  banner(title, sub = '', dur = 2.6) { const b = this.el.banner; b.children[0].textContent = title; b.children[1].textContent = sub; b.classList.add('on'); this.bannerT = dur; },
  hint(html) { this.el.hint.innerHTML = html; this.el.hint.style.display = 'block'; this.hintT = 12; },
  objective(t) { this.el.obj.textContent = t; },
  combatHud(on) { this.el.br.style.display = on ? 'flex' : 'none'; this.el.hint.style.display = on ? 'block' : 'none'; this.hintT = 14; this._n = -1; },
  hurt() { this.el.vig.style.transition = 'none'; this.el.vig.style.opacity = 0.9; requestAnimationFrame(() => { this.el.vig.style.transition = 'opacity .6s'; this.el.vig.style.opacity = G.player && G.player.hp < 40 ? 0.45 : 0; }); },
  hitmark(head) { const r = this.el.reticle; r.classList.add(head ? 'head' : 'hit'); clearTimeout(this.hmT); this.hmT = setTimeout(() => r.classList.remove('hit', 'head'), 90); },
  callout(ch, text) {
    if (G.time - this.lastCall < 1.2) return; this.lastCall = G.time;
    const c = this.callouts.find((c) => c.t <= 0) || this.callouts[0]; c.ch = ch; c.t = 1.6; c.d.textContent = text; c.d.style.opacity = 1;
  },
  project(p, out) {
    _v.copy(p).project(G.camera); out.x = (_v.x * 0.5 + 0.5) * innerWidth; out.y = (-_v.y * 0.5 + 0.5) * innerHeight; out.behind = _v.z > 1; return out;
  },
  update(rdt) {
    const P = G.player, e = this.el; if (!P) return;
    e.hp.style.width = P.hp + '%'; e.hp.style.background = P.hp < 40 ? '#ff5a3a' : '#35d6ff';
    if (P.sinceHit > 1 && !P.dead) e.vig.style.opacity = P.hp < 40 ? 0.4 : 0;
    const am = P.reloadT > 0 ? '--' : P.ammo; if (am !== this._am) { this._am = am; e.ammo.firstElementChild.textContent = am; e.ammo.classList.toggle('low', P.ammo <= 10); }
    if (P.grenades !== this._gr) { this._gr = P.grenades; e.nade.lastElementChild.textContent = P.grenades; }
    if (this.mvT > 0) { this.mvT -= rdt; if (this.mvT <= 0 || P.dead) this.movePrompt(); }
    if (this.toastT > 0) { this.toastT -= rdt; if (this.toastT <= 0) e.toast.style.opacity = 0; }
    e.nade.classList.toggle('armed', !!G.nadeMode); e.reload.classList.toggle('armed', P.reloadT > 0);
    if (!G.chase) { const n = G.enemies.filter((x) => !x.dead).length; if (n !== this._n) { this._n = n; e.foes.innerHTML = n ? `Hostiles <b>${n}</b>` : ''; } }
    const fw = !!G.freeWalk; if (fw !== this._fw) { this._fw = fw; e.walk.classList.toggle('armed', fw); }
    const cm = !G.chase; if (cm !== this._cm) { this._cm = cm; e.cam.style.display = cm ? 'flex' : 'none'; e.walk.style.display = cm ? 'block' : 'none'; e.dodge.style.display = cm ? 'block' : 'none'; }
    const dc = (P.cdT || 0) > 0; if (dc !== this._dc) { this._dc = dc; e.dodge.style.opacity = dc ? 0.4 : 1; }
    if (this.bannerT > 0) { this.bannerT -= rdt; if (this.bannerT <= 0) e.banner.classList.remove('on'); }
    if (this.hintT > 0) { this.hintT -= rdt; if (this.hintT <= 0) e.hint.style.display = 'none'; }
    const o = {};
    const t = P.target; if (t && t.alive() && !P.dead) { t.aimPoint(_v2, P.ch.eye(_v3)); this.project(_v2, o); e.reticle.style.display = 'block'; e.reticle.style.left = o.x + 'px'; e.reticle.style.top = o.y + 'px'; } else e.reticle.style.display = 'none';
    for (const c of this.callouts) { if (c.t <= 0) continue; c.t -= rdt; if (c.t <= 0 || c.ch.dead) { c.t = 0; c.d.style.opacity = 0; continue; } c.ch.head(_v2); _v2.y += 0.5; this.project(_v2, o); c.d.style.left = o.x + 'px'; c.d.style.top = o.y + 'px'; }
  },
  end(title, sub) { $('endT').innerHTML = title; $('endP').textContent = sub; $('end').style.display = 'flex'; },
};
const _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
