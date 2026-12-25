import * as THREE from 'three';
import { NAMES } from './names.js';

const rnd = Math.random;
const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.86;
export const LAYOUT = { galaxy: 0, portrait: 1, heart: 2, scatter: 3 };
export const PORTRAIT_H = 10;

const vert = /* glsl */`
attribute vec4 aRect, aGal, aPor, aHeart, aRnd;
attribute vec3 aCol;
attribute float aAspect;
uniform float uFrom, uTo, uT, uTime, uSpin, uBeat, uBurst, uScale, uPortAspect;
varying vec2 vUv, vPhoto; varying vec3 vCol; varying float vPor, vA;

vec4 place(float id) {
  if (id < .5) { float c = cos(uSpin), s = sin(uSpin);
    return vec4(aGal.x*c - aGal.z*s, aGal.y, aGal.x*s + aGal.z*c, aGal.w * uScale); }
  if (id < 1.5) return aPor;
  if (id < 2.5) { vec3 p = aHeart.xyz;
    if (aHeart.w > 0.) p *= uBeat + uBurst * (.25 + aRnd.y * 1.3);
    return vec4(p, aHeart.w); }
  vec3 d = normalize(aRnd.xyz - .5);
  return vec4(d * (22. + aRnd.w * 16.), .3);
}
vec4 tint(float id, vec4 p) {
  if (id < .5) return vec4(aCol, 1.);
  if (id < 1.5) return p.w > 0. ? vec4(.9, .93, 1., 1.) : vec4(aCol, .22);
  if (id < 2.5) {
    vec3 pink = mix(vec3(.86,.30,.56), vec3(1.,.66,.83), aRnd.x);
    if (aRnd.y > .93) pink = vec3(1.,.95,.97);
    if (p.w < 0.) return vec4(pink, .3);
    vec3 n = normalize(normalMatrix * normalize(p.xyz));
    float f = smoothstep(-.25, .75, n.z);
    return vec4(pink, .03 + f * (.72 + .28 * sin(uTime * 1.4 + aRnd.z * 40.) * aRnd.w)); }
  return vec4(aCol, 0.);
}
void main() {
  float S = .9;
  float t = clamp(uT * (1. + S) - aRnd.x * S, 0., 1.);
  t = t * t * t * (t * (t * 6. - 15.) + 10.);
  vec4 a = place(uFrom), b = place(uTo);
  vec4 ca = tint(uFrom, a), cb = tint(uTo, b);
  vec3 p = mix(a.xyz, b.xyz, t);
  vec3 sw = normalize(aRnd.yzw - .5);
  p += sw * sin(t * 3.14159) * 1.7;
  float size = mix(abs(a.w), abs(b.w), t);
  vec4 col = mix(ca, cb, t);
  float isPorA = (uFrom > .5 && uFrom < 1.5 && a.w > 0.) ? 1. : 0.;
  float isPorB = (uTo > .5 && uTo < 1.5 && b.w > 0.) ? 1. : 0.;
  vPor = mix(isPorA, isPorB, t);
  vec2 corner = position.xy * vec2(aAspect, 1.) * size;
  vPhoto = (aPor.xy + corner) / vec2(${PORTRAIT_H.toFixed(1)} * uPortAspect, ${PORTRAIT_H.toFixed(1)}) + .5;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  mv.xy += corner;
  gl_Position = projectionMatrix * mv;
  vUv = aRect.xy + (uv * aRect.zw);
  vCol = col.rgb;
  vA = col.a * smoothstep(.35, 1.6, -mv.z);
}`;

const frag = /* glsl */`
uniform sampler2D uAtlas, uPhoto; uniform float uGlow;
varying vec2 vUv, vPhoto; varying vec3 vCol; varying float vPor, vA;
void main() {
  vec4 t = texture2D(uAtlas, vUv, -.6);
  float lum = texture2D(uPhoto, vPhoto).r;
  float a = t.r + t.g * uGlow * (1. - vPor * .75);
  a *= mix(1., lum * 1.9 + .004, vPor);
  gl_FragColor = vec4(vCol * a * vA, 1.);
}`;

const heartF = (x, y, z) => { const a = x*x + 2.25*z*z + y*y - 1; return a*a*a - x*x*y*y*y - 0.1125*z*z*y*y*y; };

export function createWords(atlas, meta, count, portraitAspect) {
  const rects = meta.rects, n = NAMES.length;
  const iRect = new Float32Array(count*4), iAsp = new Float32Array(count), iGal = new Float32Array(count*4),
    iPor = new Float32Array(count*4), iHeart = new Float32Array(count*4), iRnd = new Float32Array(count*4), iCol = new Float32Array(count*3);
  const info = [], ink = [];
  const core = new THREE.Color('#ffe2ad'), mid = new THREE.Color('#c9d8ff'), rim = new THREE.Color('#7d8cff'),
    gold = new THREE.Color('#ffc566'), pink = new THREE.Color('#ff86b8'), c = new THREE.Color();
  const R = 9;
  for (let i = 0; i < count; i++) {
    const q = rnd(), k = q < .2 ? 0 : q < .34 ? 3 : Math.floor(rnd()*n);
    const r = rects[k];
    iRect.set([r[0]/meta.w, 1-(r[1]+r[3])/meta.h, r[2]/meta.w, r[3]/meta.h], i*4);
    iAsp[i] = r[2]/r[3]; ink.push((r[2]-meta.pad*2)/r[3]);
    info.push([k, Math.floor(rnd()*NAMES[k][1].length)]);
    iRnd.set([rnd(), rnd(), rnd(), rnd()], i*4);
    // спираль
    let x, y, z, rad;
    if (rnd() < .13) { const s = 1.15; x = gauss()*s; y = gauss()*s*.55; z = gauss()*s; rad = Math.hypot(x, z); }
    else {
      rad = .9 + (R-.9)*Math.pow(rnd(), .78);
      const arm = rnd() < .78 ? Math.floor(rnd()*2)*Math.PI : (Math.floor(rnd()*2)+.5)*Math.PI;
      const loose = rnd() < .22 ? 3 : 1;
      const th = arm + Math.log(rad/.9)*2.75 + gauss()*.34*loose*(1.25-rad/R*.5);
      const rr = rad + gauss()*.34*loose;
      x = Math.cos(th)*rr; z = Math.sin(th)*rr; y = gauss()*(.34*Math.exp(-rad*.35)+.09)*loose;
    }
    iGal.set([x, y, z, .12 + rnd()*rnd()*rnd()*.3], i*4);
    const f = rad/R;
    f < .32 ? c.lerpColors(core, mid, f/.32) : c.lerpColors(mid, rim, Math.min(1,(f-.32)/.68));
    const h = rnd(); if (h > .965) c.copy(gold); else if (h > .93) c.copy(pink);
    c.multiplyScalar(.45 + rnd()*.55);
    iCol.set([c.r, c.g, c.b], i*3);
  }
  // портрет: плотные строки текста
  const rows = Math.min(104, Math.floor(Math.sqrt(count*.78*3.1/portraitAspect))), W = PORTRAIT_H*portraitAspect, rh = PORTRAIT_H/rows, size = rh/.47;
  let idx = 0;
  for (let j = 0; j < rows && idx < count; j++) {
    let x = -W/2 - rnd()*rh*2;
    while (x < W/2 && idx < count) { const w = ink[idx]*size; iPor.set([x+w/2, PORTRAIT_H/2-(j+.5)*rh, 0, size], idx*4); x += w + size*.09; idx++; }
  }
  for (; idx < count; idx++) iPor.set([(rnd()-.5)*46, (rnd()-.5)*34, -7-rnd()*14, rnd() < .1 ? -(.15+rnd()*.2) : 0], idx*4);
  // сердце: слова лежат строками на поверхности
  const HS = 3.3, hs = .27*Math.sqrt(5200/Math.min(count,7000)), hrow = hs*.42, taken = new Map(); idx = 0;
  const want = Math.floor(count*.86);
  for (let tries = 0; tries < want*14 && idx < want; tries++) {
    const u = rnd()*2-1, ph = rnd()*Math.PI*2, s = Math.sqrt(1-u*u), dx = s*Math.cos(ph), dy = u, dz = s*Math.sin(ph);
    let lo = 0, hi = 1.6;
    for (let b = 0; b < 18; b++) { const m = (lo+hi)/2; heartF(dx*m, dy*m, dz*m) < 0 ? lo = m : hi = m; }
    const row = Math.round(dy*lo*HS/hrow), px = dx*lo*HS, py = row*hrow, pz = dz*lo*HS;
    const list = taken.get(row) || taken.set(row, []).get(row), w = ink[idx]*hs;
    if (list.some(o => (o[0]-px)**2 + (o[1]-pz)**2 < ((o[2]+w)*.36)**2)) continue;
    list.push([px, pz, w]); iHeart.set([px, py, pz, hs], idx*4); idx++;
  }
  for (; idx < count; idx++) { const a = rnd()*6.283, d = 5+rnd()*9; iHeart.set([Math.cos(a)*d, (rnd()-.5)*13, Math.sin(a)*d, rnd() < .16 ? -(.13+rnd()*.12) : 0], idx*4); }

  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
  const add = (name, arr, s) => g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, s));
  add('aRect', iRect, 4); add('aAspect', iAsp, 1); add('aGal', iGal, 4); add('aPor', iPor, 4); add('aHeart', iHeart, 4); add('aRnd', iRnd, 4); add('aCol', iCol, 3);
  g.instanceCount = count;
  const u = { uAtlas:{value:atlas}, uPhoto:{value:null}, uGlow:{value:.42}, uFrom:{value:3}, uTo:{value:0}, uT:{value:0}, uTime:{value:0}, uSpin:{value:0},
    uBeat:{value:1}, uBurst:{value:0}, uScale:{value:1}, uPortAspect:{value:portraitAspect} };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms:u, vertexShader:vert, fragmentShader:frag, transparent:true, depthTest:false, depthWrite:false,
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcColorFactor }));
  mesh.frustumCulled = false;

  const v = new THREE.Vector3();
  // ближайшее к пальцу имя
  function pick(px, py, camera, W, H, cy) {
    const id = u.uTo.value, cs = Math.cos(u.uSpin.value), sn = Math.sin(u.uSpin.value), arr = id === 2 ? iHeart : iGal;
    const ppu = H/2/Math.tan(camera.fov*Math.PI/360); let best = -1, score = 1e9;
    for (let i = 0; i < count; i++) {
      const o = i*4; let x = arr[o], y = arr[o+1], z = arr[o+2];
      if (id === 0) { const t = x*cs - z*sn; z = x*sn + z*cs; x = t; }
      v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const d = -v.z; if (d < .6) continue;
      const s = Math.abs(arr[o+3])*(id === 0 ? u.uScale.value : 1)*ppu/d;
      const X = W/2 + v.x*ppu/d, Y = cy - v.y*ppu/d;
      const ex = Math.max(0, Math.abs(X-px) - ink[i]*s/2), ey = Math.max(0, Math.abs(Y-py) - s*.25), e = Math.hypot(ex, ey);
      if (e > 26) continue;
      const sc = e*3 + d*2; if (sc < score) { score = sc; best = i; }
    }
    return best < 0 ? null : { key: info[best][0], lang: NAMES[info[best][0]][1][info[best][1]], text: NAMES[info[best][0]][0] };
  }
  return { mesh, u, pick };
}

// тонкая пыль между словами
export function createDust(count) {
  const p = new Float32Array(count*3), c = new Float32Array(count*3), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const bulge = rnd() < .25, r = bulge ? Math.abs(gauss())*1.6 : .6+9.4*Math.pow(rnd(), .8);
    const th = bulge ? rnd()*6.283 : Math.floor(rnd()*2)*Math.PI + Math.log(Math.max(r,.9)/.9)*2.75 + gauss()*.42;
    p.set([Math.cos(th)*r, gauss()*(bulge ? .5 : .13), Math.sin(th)*r], i*3);
    col.set(r < 2.4 ? '#ffd9a0' : rnd() < .12 ? '#ff9cc6' : '#93a5ff').multiplyScalar(.25+rnd()*.6); c.set([col.r, col.g, col.b], i*3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.PointsMaterial({ size:.045, vertexColors:true, transparent:true, depthWrite:false, depthTest:false, blending:THREE.AdditiveBlending, opacity:0 });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}
