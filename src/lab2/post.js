import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// one finishing pass: grade, vignette, grain, chromatic fringe; or palette + ordered dither for the pixel look
const SH = { uniforms: { tDiffuse: { value: null }, uSat: { value: 1 }, uCon: { value: 1 }, uLow: { value: new THREE.Color(1, 1, 1) }, uHigh: { value: new THREE.Color(1, 1, 1) }, uVig: { value: 0 }, uGrain: { value: 0 }, uCA: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uPix: { value: 0 }, uPal: { value: [] }, uLift: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon, uVig, uGrain, uCA, uTime, uPix, uLift; uniform vec3 uLow, uHigh; uniform vec2 uRes; uniform vec3 uPal[24]; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4; float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; float v = 0.; for (int k = 0; k < 16; k++) if (k == i) v = m[k]; return v / 16.0 - 0.47; }
    void main(){
      vec2 q = vUv - 0.5; vec3 c;
      if (uPix > 0.5) { // snap to the low-res grid, dither, then pull every pixel to the nearest palette colour
        vec2 cell = floor(vUv * uRes / uPix); c = texture2D(tDiffuse, (cell + 0.5) * uPix / uRes).rgb; c = (c - 0.5) * uCon + 0.5 + uLift; float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat);
        c += bayer(cell) * 0.055; float best = 1e9; vec3 o = c; for (int i = 0; i < 24; i++) { vec3 d = c - uPal[i]; float e = dot(d * vec3(0.9, 1.2, 0.8), d); if (e < best) { best = e; o = uPal[i]; } }
        gl_FragColor = vec4(o, 1.0); return;
      }
      if (uCA > 0.0) { vec2 off = q * uCA * dot(q, q); c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b); } else c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat); c = (c - 0.5) * uCon + 0.5 + uLift; c *= mix(uLow, uHigh, smoothstep(0.0, 0.85, l));
      c *= 1.0 - uVig * dot(q, q) * 1.6; c += (hash(vUv * uRes + uTime) - 0.5) * uGrain; gl_FragColor = vec4(c, 1.0);
    }` };
export function finishPass(o = {}) {
  const p = new ShaderPass(SH), u = p.uniforms; u.uSat.value = o.sat ?? 1; u.uCon.value = o.con ?? 1; u.uLow.value.setRGB(...(o.low || [1, 1, 1])); u.uHigh.value.setRGB(...(o.high || [1, 1, 1])); u.uVig.value = o.vig || 0; u.uGrain.value = o.grain || 0; u.uCA.value = o.ca || 0; u.uPix.value = o.pix || 0; u.uLift.value = o.lift || 0;
  const pal = (o.pal || []).map((h) => new THREE.Color(h).convertLinearToSRGB()); while (pal.length < 24) pal.push(pal[pal.length - 1] || new THREE.Color(0)); u.uPal.value = pal.map((c) => new THREE.Vector3(c.r, c.g, c.b));
  return p;
}
