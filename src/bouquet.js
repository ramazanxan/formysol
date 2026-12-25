import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { sin, cos, PI, pow, abs, max, min, random } = Math;
const ss = (a, b, x) => { x = min(1, max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
const mix = (a, b, t) => a+(b-a)*t;

// сетка из функции f(u,v) -> [x,y,z], с цветом col(u,v) -> [r,g,b]
function patch(nu, nv, f, col) {
  const p = [], uv = [], c = [], ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i/nu, v = j/nv; p.push(...f(u, v)); uv.push(v, u); c.push(...(col ? col(u, v) : [1,1,1])); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i*(nv+1)+j, b = a+nv+1; ix.push(a, a+1, b, b, a+1, b+1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}

// мелкая кустовая роза: open 0 бутон, 1 раскрытый цветок
function rose(open) {
  const parts = [], N = 15;
  for (let i = 0; i < N; i++) {
    const t = i/(N-1), a0 = i*2.39996, R = mix(.03+.13*t, .035+.27*pow(t, .8), open), span = mix(1.75, 1.0, t), h = mix(.42, mix(.36, .3, t), open), curl = .17*pow(t, 1.4)*open;
    parts.push(patch(9, 10, (u, v) => {
      const e = v*2-1, a = a0+e*span, r = R*(.4+.6*sin(min(1, u*1.3)*PI/2))+curl*pow(u, 3)+.012*sin(e*6+i)*u*open - .02*e*e*t;
      return [cos(a)*r, u*h*(1-.2*pow(e, 4))-(.17*t*t+.1*curl*pow(u, 6)*6)*open, sin(a)*r];
    }, u => { const k = (.26+.95*pow(u, 1.5))*(.8+.2*t)+ss(.84, .98, u)*.35; return [k*1.08, k*(.62+.38*u), k*(.7+.3*u)]; }));
  }
  return mergeGeometries(parts);
}
// зелёная чашечка под бутоном
function calyx() {
  const parts = [], green = u => [.16+.1*u, .34+.16*u, .14+.06*u];
  for (let k = 0; k < 5; k++) { const a = k*PI*.4; parts.push(patch(6, 4, (u, v) => { const e = v*2-1, w = .075*(1-u*u), r = .07+.14*sin(u*2.2); return [cos(a)*r-sin(a)*e*w, u*.34-.05, sin(a)*r+cos(a)*e*w]; }, green)); }
  parts.push(patch(4, 6, (u, v) => { const a = v*2*PI, r = .03+.06*u; return [cos(a)*r, -.45+.42*u, sin(a)*r]; }, green));
  return mergeGeometries(parts);
}
const leafGeo = () => patch(12, 6, (u, v) => { const e = v*2-1, w = .13*pow(sin(PI*min(.999, u*.96+.02)), .8), a = u*.9; return [e*w, u*.95*cos(a*.6), sin(a)*.32+abs(e)*w*.5]; },
  (u, v) => { const k = .6+.4*u-(abs(v-.5) < .09 ? -.25 : 0); return [k*.13, k*.3, k*.15]; });

const TIE = -1.5, coneR = h => .23+1.36*pow(h, .92);
function paper(phase, scale, lift, tint, notch) {
  return patch(26, 150, (h, v) => {
    const th = v*PI*2, rimUp = .13*sin(th*5+phase)+.07*sin(th*11+phase*2)+lift;
    const r = coneR(h)*scale + h*.055*sin(th*9+phase) + h*.022*sin(th*31+phase*3) + pow(h, 5)*.12;
    return [cos(th)*r, TIE + h*(1.72+rimUp-notch*pow(max(0, cos(th-1.2)), 6)), sin(th)*r];
  }, (h, v) => { const f = .8+.2*sin(v*PI*18+phase)+.09*sin(v*PI*62+phase*3), rim = ss(.955, 1, h)*.45; return tint.map(x => min(1, x*f*(.68+.32*h)+rim)); });
}
const skirt = () => patch(12, 130, (h, v) => { const th = v*PI*2, r = .22+.42*pow(h, .7)+h*.06*sin(th*13)+h*.02*sin(th*29); return [cos(th)*r, TIE-h*(.74+.022*sin(th*13)), sin(th)*r]; },
  (h, v) => { const f = .8+.22*sin(v*PI*26); return [.93*f, .5*f, .6*f]; });
function bow() {
  const parts = [], white = () => [.95,.92,.9];
  for (const s of [-1, 1]) {
    parts.push(patch(26, 4, (u, v) => { const t = u*2*PI, k = (1-cos(t))/2, w = (v-.5)*.22*(.35+.65*k); return [s*.52*k, .3*sin(t)*k+w*.62+.08*k, .27+.1*k+w*.78]; }, white));
    parts.push(patch(16, 4, (u, v) => { const w = (v-.5)*.15; return [s*(.05+.24*u)+w, -.82*u+w*.3*s, .27+.33*pow(u, .7)+.04*sin(u*8+s)]; }, white));
  }
  const kn = new THREE.SphereGeometry(.085, 10, 8); kn.translate(0, 0, .29);
  const ring = new THREE.TorusGeometry(.245, .05, 8, 40); ring.rotateX(PI/2);
  for (const g of [kn, ring]) { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.93), 3)); parts.push(g); }
  const g = mergeGeometries(parts); g.translate(0, TIE, 0); return g;
}

function wingTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const shape = () => { g.beginPath(); g.moveTo(4, 128); g.bezierCurveTo(30, 60, 130, 4, 226, 10); g.bezierCurveTo(262, 20, 240, 100, 190, 132);
    g.bezierCurveTo(226, 150, 206, 226, 160, 240); g.bezierCurveTo(120, 252, 60, 210, 4, 134); g.closePath(); };
  shape(); g.fillStyle = '#0b1026'; g.fill(); g.save(); shape(); g.clip();
  const gr = g.createRadialGradient(40, 122, 8, 90, 118, 150); gr.addColorStop(0, '#0f3fae'); gr.addColorStop(.35, '#1f86ff'); gr.addColorStop(.75, '#46b4ff'); gr.addColorStop(1, '#0d3fa6');
  g.translate(128, 126); g.scale(.84, .84); g.translate(-122, -126); shape(); g.fillStyle = gr; g.fill(); g.restore();
  g.strokeStyle = 'rgba(8,16,60,.55)'; g.lineWidth = 3; for (const [x, y] of [[215,40],[222,80],[180,120],[190,170],[160,215],[110,205]]) { g.beginPath(); g.moveTo(8, 130); g.quadraticCurveTo(x*.5, y*.6+50, x, y); g.stroke(); }
  g.fillStyle = '#fff'; for (const [x, y, r] of [[224,26,5],[236,50,4.5],[230,78,4],[200,168,4],[192,196,4],[172,220,4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createBouquet(low) {
  const scene = new THREE.Scene(), u = { uReveal:{value:-9}, uBloomT:{value:0} };
  const mats = [];
  const make = (opts, inst) => {
    const m = new THREE.MeshStandardMaterial({ side:THREE.DoubleSide, roughness:.62, vertexColors:true, ...opts }); mats.push(m);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uBloomT; ${inst ? 'attribute float aDelay;' : ''} ${inst === 2 ? 'attribute vec3 aClosed;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${inst ? `float bl = clamp((uBloomT - aDelay) / 1.5, 0., 1.); bl = 1. - pow(1. - bl, 3.);
          ${inst === 2 ? 'transformed = mix(aClosed, position, bl);' : ''} transformed *= smoothstep(0., .45, bl) * (.55 + .45 * bl);` : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
        #endif
        vW = (modelMatrix * wq).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uReveal; float hh(vec3 p){return fract(sin(dot(floor(p*38.),vec3(12.99,78.23,37.7)))*43758.5);}`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float dr = uReveal - vW.y - hh(vW) * .28; if (dr < 0.) discard;
        ${inst ? 'float ao = smoothstep(.86, 1.34, length((vW - vec3(0., .2, 0.)) * vec3(1., 1.04, 1.))); gl_FragColor.rgb *= mix(vec3(.16,.1,.17), vec3(1.12), ao);' : ''}
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.72,.84,1.), smoothstep(.55, 0., dr) * .85);`);
    };
    m.customProgramCacheKey = () => 'b' + (inst||0); return m;
  };
  const add = (g, m) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; scene.add(x); return x; };
  const pIn = add(paper(.6, .97, .2, [1,.66,.74], 0), make()), pOut = add(paper(2.4, 1.05, -.12, [1,.5,.62], .3), make());
  add(skirt(), make()); add(bow(), make({ roughness:.4 }));
  const dome = new THREE.SphereGeometry(1.06, 32, 20); dome.scale(1, .95, 1); dome.translate(0, .22, 0);
  { const n = dome.attributes.position.count, c = new Float32Array(n*3); for (let i = 0; i < n; i++) c.set([.03,.075,.04], i*3); dome.setAttribute('color', new THREE.BufferAttribute(c, 3)); dome.setAttribute('aDelay', new THREE.BufferAttribute(new Float32Array(n), 1)); }
  add(dome, make({ roughness:1 }, 1));

  // места для цветов на куполе
  const up = new THREE.Vector3(0, 1, 0), slots = [], N = 31;
  for (let i = 0; i < N; i++) { const y = 1-(i+.35)/N*.93, r = Math.sqrt(1-y*y), a = i*2.39996; slots.push(new THREE.Vector3(cos(a)*r, y, sin(a)*r)); }
  const fib = (n, y0, y1, a0) => Array.from({ length:n }, (_, i) => { const y = mix(y0, y1, i/(n-1)), r = Math.sqrt(1-y*y), a = a0+i*2.39996; return new THREE.Vector3(cos(a)*r, y, sin(a)*r); });
  const inst = (geo, mat, list, place, color, d0) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), q = new THREE.Quaternion(), dl = new Float32Array(list.length);
    list.forEach((dir, i) => { const p = place(dir, i); o.position.copy(p.pos); o.quaternion.setFromUnitVectors(up, p.dir); q.setFromAxisAngle(up, p.roll); o.quaternion.multiply(q); o.scale.setScalar(p.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, color(i)); dl[i] = d0+(1-dir.y)*1.1+random()*.35; });
    geo.setAttribute('aDelay', new THREE.InstancedBufferAttribute(dl, 1)); im.frustumCulled = false; scene.add(im); return im;
  };
  const at = (d, r) => new THREE.Vector3(d.x*r, d.y*r*.97+.2, d.z*r);
  // цветы сидят веточками: у каждой веточки свой оттенок
  const spread = (n, cand, start) => { const out = [...start]; while (out.length < n+start.length) { let b = null, bd = -1; for (const c of cand) { let d = 9; for (const o of out) d = min(d, c.distanceTo(o)); if (d > bd) { bd = d; b = c; } } out.push(b); } return out.slice(start.length); };
  const ros = spread(50, fib(700, .995, .06, 0), [new THREE.Vector3(.25, .95, .18).normalize()]), buds = spread(30, fib(900, .98, .1, 2), ros);
  const sprigs = fib(13, .96, .12, .6), tones = ['#ffb0c8','#ff7aa2','#ffdcd8','#f34a7c','#ffc2bd','#ff96b8','#fff0ec'].map(x => new THREE.Color(x));
  const tone = d => { let b = 0, bd = 9; sprigs.forEach((c, i) => { const q = c.distanceTo(d); if (q < bd) { bd = q; b = i; } }); return tones[b*3%tones.length]; };
  const white = new THREE.Color(1, 1, 1), jit = ros.map(d => d.clone().add(new THREE.Vector3(random()-.5, random()-.3, random()-.5).multiplyScalar(.45)).normalize());
  const rg = rose(1); rg.setAttribute('aClosed', rose(0).attributes.position);
  inst(rg, make({ roughness:.6 }, 2), ros, (d, i) => ({ pos:at(d, .97+(i%3)*.05), dir:jit[i], roll:i*1.7, s:.74+(i*7%5)*.055 }), i => tone(ros[i]), .2);
  const bp = (d, i) => ({ pos:at(d, 1.13+(i%3)*.04), dir:d, roll:i, s:.5+(i%4)*.05 });
  inst(rose(0), make({ roughness:.6 }, 1), buds, bp, i => tone(buds[i]), .5);
  inst(calyx(), make({ roughness:.7 }, 1), buds, bp, () => white, .4);
  const lv = []; for (let i = 0; i < 46; i++) { const y = random()*.85+.06, r = Math.sqrt(1-y*y), a = i*2.39996+.7; lv.push(new THREE.Vector3(cos(a)*r, y, sin(a)*r)); }
  inst(leafGeo(), make({ roughness:.55 }, 1), lv, (d, i) => ({ pos:at(d, .9), dir:d.clone().add(new THREE.Vector3(random()-.5, random()*.4, random()-.5)).normalize(), roll:i*2.1, s:.5+random()*.22 }), () => white, 0);

  scene.add(new THREE.HemisphereLight('#eef0ff', '#a05f78', 1.35));
  const key = new THREE.DirectionalLight('#fff1e2', 2.7), back = new THREE.DirectionalLight('#8fb4ff', 1.5); scene.add(key, back);

  // бабочка
  const fly = new THREE.Group(), wm = new THREE.MeshBasicMaterial({ map:wingTexture(), alphaTest:.5, side:THREE.DoubleSide });
  const wings = [1, -1].map(s => { const g = new THREE.PlaneGeometry(.62, .72); g.translate(.31, 0, 0); g.rotateX(-PI/2); if (s < 0) g.scale(-1, 1, 1); const w = new THREE.Mesh(g, wm); fly.add(w); return w; });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.028, .34, 4, 8).rotateX(PI/2), new THREE.MeshBasicMaterial({ color:'#3a2a2c' })); fly.add(body);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .24, 4).rotateX(PI/2).translate(0, 0, -.12), body.material); a.position.set(0, .02, -.18); a.rotation.set(.5, s*-.4, 0); fly.add(a); }
  fly.scale.setScalar(.8); scene.add(fly);

  const T0 = 1.1, T1 = 4.9, REST = 6.1, perch = new THREE.Vector3(.12, 1.5, .62);
  const revealAt = t => mix(-2.5, 1.25, ss(T0, T1, t)*.35 + .65*min(1, max(0, (t-T0)/(T1-T0))));
  const circle = (t, o) => { const y = revealAt(t), k = min(1, max(0, (t-T0)/(T1-T0))), a = -2.6+k*PI*4.5, r = .95+1.05*ss(-1.6, .6, y); return o.set(cos(a)*r, y+.12, sin(a)*r); };
  const A = new THREE.Vector3(), B = new THREE.Vector3();
  const pathAt = (t, o) => {
    if (t < T0) { const k = max(0, t)/T0, e = ss(0, 1, k); circle(T0, o); return o.lerpVectors(A.set(-4.4, -.6, 1.5), B.copy(o), e).add(A.set(0, sin(k*PI)*.6, 0)); }
    if (t < T1) return circle(t, o);
    circle(T1, B); const e = ss(T1, REST, t); return o.lerpVectors(B, perch, e).add(A.set(0, sin(e*PI)*.5, 0));
  };
  // пыльца летит с крыльев и ложится на бумагу и цветы
  const DN = low ? 5000 : 11000, dp = new Float32Array(DN*3), ds = new Float32Array(DN*3), dt = new Float32Array(DN*2), P = new THREE.Vector3();
  const surf = [pIn.geometry, pOut.geometry].map(g => g.attributes.position);
  for (let i = 0; i < DN; i++) {
    let x, y, z; if (random() < .55) { const s = surf[i%2], j = (random()*s.count)|0; x = s.getX(j); y = s.getY(j); z = s.getZ(j); } else { const d = slots[(random()*N)|0]; x = d.x*1.2+(random()-.5)*.5; y = d.y*1.2+.2+(random()-.5)*.5; z = d.z*1.2+(random()-.5)*.5; }
    let lo = T0, hi = T1; for (let b = 0; b < 14; b++) { const m = (lo+hi)/2; revealAt(m) < y ? lo = m : hi = m; }
    const born = lo-.55+random()*.35; pathAt(born, P); const j = .22;
    dp.set([x, y, z], i*3); ds.set([P.x+(random()-.5)*j, P.y+(random()-.5)*j, P.z+(random()-.5)*j], i*3); dt.set([born, random()], i*2);
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aS', new THREE.BufferAttribute(ds, 3)); dg.setAttribute('aT', new THREE.BufferAttribute(dt, 2));
  const du = { uT:{value:0}, uDpr:{value:1} };
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms:du, transparent:true, depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec3 aS;attribute vec2 aT;uniform float uT,uDpr;varying float vA;varying float vR;void main(){float k=clamp((uT-aT.x)/(.7+aT.y*.7),0.,1.);
      vec3 p=mix(aS,position,k*k*(3.-2.*k));p.y-=sin(k*3.14)*.25*aT.y;p.x+=sin(aT.y*50.+k*4.)*.16*sin(k*3.14);p.z+=cos(aT.y*70.+k*4.)*.16*sin(k*3.14);
      vA=step(.001,k)*(1.-smoothstep(.75,1.,k));vR=aT.y;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(1.2+aT.y*2.)*uDpr*vA*8./-m.z;}`,
    fragmentShader:`varying float vA,vR;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(mix(vec3(.45,.7,1.),vec3(1.,.86,.93),vR)*smoothstep(1.,.3,r)*vA,1.);}` }));
  dust.frustumCulled = false; const dustScene = new THREE.Scene(); dustScene.add(dust);

  const pos = new THREE.Vector3(), prev = new THREE.Vector3(), vel = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), O = new THREE.Vector3();
  let T = 0, hop = null, rest = perch.clone(), flapPh = 0;
  const ray = new THREE.Raycaster(), ball = new THREE.Sphere(new THREE.Vector3(0, .2, 0), 1.35), pl = new THREE.Vector3();
  const api = {
    scene, dustScene,
    start(skip) { T = skip ? 20 : 0; hop = null; rest.copy(perch); pathAt(T, prev); },
    get done() { return T > REST; },
    tap(ndc, camera) { if (T < REST || hop) return; ray.setFromCamera(ndc, camera); const h = ray.ray.intersectSphere(ball, pl); if (!h) return;
      if (h.y < .35) h.y = .35; hop = { a:rest.clone(), b:h.clone(), t:0 }; },
    update(dts, time, camera, dpr) {
      T += dts; u.uReveal.value = T > T1 ? 1.25+(T-T1)*4 : revealAt(T); u.uBloomT.value = T-3.3; du.uT.value = T; du.uDpr.value = dpr; dust.visible = T < 7.5;
      let moving = T < REST ? 1 : 0;
      if (hop) { hop.t += dts/1.5; const e = ss(0, 1, hop.t); pos.lerpVectors(hop.a, hop.b, e); O.copy(pos).sub(ball.center).setY(max(.3, pos.y)).normalize(); pos.addScaledVector(O, sin(min(1, hop.t)*PI)*.8); moving = 1; if (hop.t >= 1) { rest.copy(hop.b); hop = null; } }
      else if (T < REST) pathAt(T, pos); else pos.copy(rest);
      vel.subVectors(pos, prev); prev.copy(pos);
      fly.position.copy(pos); if (moving) fly.position.y += sin(time*9)*.05;
      // крылья всегда хорошо видны: наклоняем спинку к зрителю
      O.subVectors(camera.position, pos).normalize();
      const f = moving && vel.lengthSq() > 1e-8 ? vel.normalize() : A.set(.35, 1, 0); const side = B.crossVectors(f, O).normalize(), fw = P.crossVectors(O, side).normalize();
      M.makeBasis(side, O, fw.negate()); Q.setFromRotationMatrix(M); Q2.setFromAxisAngle(A.set(1, 0, 0), moving ? .55 : .35); Q.multiply(Q2); fly.quaternion.slerp(Q, 1-Math.exp(-dts*7));
      flapPh += dts*(moving ? 24 : 2.2); const fl = moving ? .25+sin(flapPh)*.85 : .45+sin(flapPh)*.38; wings[0].rotation.z = fl; wings[1].rotation.z = -fl;
      key.position.copy(camera.position).add(A.set(-2.5, 2.2, 0)); back.position.copy(camera.position).multiplyScalar(-1).add(A.set(3, 6, 0));
    },
  };
  return api;
}

// рисует сцену мозаикой из букв SOLEDAD
export function createMosaic() {
  const S = 32, word = 'SOLEDAD ', c = document.createElement('canvas'); c.width = S*word.length; c.height = S*1.34|0; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '700 37px Consolas, Menlo, monospace'; g.textAlign = 'center'; [...word].forEach((ch, i) => g.fillText(ch, (i+.5)*S, 34));
  const letters = new THREE.CanvasTexture(c); letters.generateMipmaps = true; letters.minFilter = THREE.LinearMipmapLinearFilter; letters.wrapS = THREE.RepeatWrapping;
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples:4, type:THREE.HalfFloatType, minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter });
  const u = { uT:{value:rt.texture}, uL:{value:letters}, uN:{value:new THREE.Vector2()}, uO:{value:1} };
  const scene = new THREE.Scene(), cam = new THREE.Camera(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms:u, transparent:true, depthTest:false, depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D uT,uL;uniform vec2 uN;uniform float uO;varying vec2 v;void main(){vec2 p=v*uN,i=floor(p),f=p-i;vec4 t=texture2D(uT,(i+.5)/uN);if(t.a<.3)discard;
      vec3 c=t.rgb/max(t.a,.001);float col=mod(i.x+floor(i.y*3.),8.);vec2 lu=vec2((col+f.x)/8.,f.y);
      float l=textureGrad(uL,lu,dFdx(p)/vec2(8.,1.),dFdy(p)/vec2(8.,1.)).r;c*=.66+l*.9;
      gl_FragColor=vec4(c,uO*smoothstep(.3,.6,t.a));
      #include <colorspace_fragment>
    }` })); q.frustumCulled = false; scene.add(q);
  return { u, resize(W, H, cell) { const nx = Math.round(W/cell), ny = Math.round(H/(cell*1.34)); rt.setSize(nx, ny); u.uN.value.set(nx, ny); },
    render(r, s, camera) { r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, camera); r.setRenderTarget(null); r.render(scene, cam); } };
}
