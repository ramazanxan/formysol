import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createWords, createDust, LAYOUT, PORTRAIT_H } from './words.js';
import { createBackdrop } from './backdrop.js';
import { portraitTexture, PORTRAIT_ASPECT } from './photo.js';
import { createBouquet, createMosaic } from './bouquet.js';
import { TEXTS } from './texts.js';
import meta from '../assets/atlas.json';
import atlasUrl from '../assets/atlas.png';
import photoUrl from 'virtual:photo';

const $ = s => document.querySelector(s), body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const low = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
const ease = t => t < .5 ? 4*t*t*t : 1-Math.pow(-2*t+2, 3)/2;

async function main() {
  const canvas = $('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:false, powerPreference:'high-performance' });
  renderer.autoClear = false;
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 200);
  const ctl = new OrbitControls(camera, canvas);
  Object.assign(ctl, { enableDamping:true, dampingFactor:.06, enablePan:false, rotateSpeed:.6, zoomSpeed:.9 });

  const atlas = await new THREE.TextureLoader().loadAsync(atlasUrl);
  atlas.anisotropy = 4; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter;
  const words = createWords(atlas, meta, low ? 5200 : 8600, PORTRAIT_ASPECT), dust = createDust(low ? 7000 : 15000), back = createBackdrop();
  words.u.uPhoto.value = await portraitTexture(photoUrl, TEXTS.name);
  const scene = new THREE.Scene(), bg = new THREE.Scene(); scene.add(dust, words.mesh); bg.add(back.mesh, back.stars);
  let bouquet = null; const mosaic = createMosaic();
  const getBouquet = () => bouquet || (bouquet = createBouquet(low));

  let W = 1, H = 1, dpr = 1;
  const TOP = () => H < 520 ? 44 : W < 700 ? 74 : 88, BOT = () => H < 520 ? 120 : 212;
  const fit = (w, h) => { h *= H/(H-TOP()-BOT()); const t = Math.tan(camera.fov*Math.PI/360); return Math.max(h/2/t, w/2/(t*camera.aspect)); };
  const VIEWS = {
    galaxy:   () => ({ d:fit(W < H ? 18.5 : 21, 9.5), az:.35, pol:1.08, ty:0, min:1.6, max:46 }),
    portrait: () => ({ d:fit(PORTRAIT_H*PORTRAIT_ASPECT*1.06, PORTRAIT_H*(H < 520 ? 1 : 1.02)), az:0, pol:Math.PI/2, ty:0, min:5, max:32 }),
    heart:    () => ({ d:fit(8.4, 8.3), az:0, pol:1.5, ty:.25, min:3.4, max:26 }),
    flowers:  () => ({ d:fit(3.9, 4.75), az:0, pol:1.2, ty:-.22, min:1.9, max:13 }),
  };
  const sph = new THREE.Spherical(), off = new THREE.Vector3();
  let view = 'galaxy', cam = null, morph = null, dustO = 0, flowerO = 0, idleAt = 0;

  function flyTo(name, dur) {
    const v = VIEWS[name](); view = name; ctl.enabled = false; ctl.autoRotate = false; ctl.minDistance = .1; ctl.maxDistance = 100;
    ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; ctl.minPolarAngle = .05; ctl.maxPolarAngle = Math.PI-.05;
    sph.setFromVector3(off.subVectors(camera.position, ctl.target)); let az = sph.theta; const two = Math.PI*2; az = v.az + ((az-v.az+Math.PI)%two+two)%two-Math.PI;
    cam = { t:0, dur, a:{ d:sph.radius, az, pol:sph.phi, ty:ctl.target.y }, b:v };
  }
  function setCam(d, az, pol, ty) { ctl.target.set(0, ty, 0); camera.position.setFromSphericalCoords(d, pol, az).add(ctl.target); camera.lookAt(ctl.target); }
  function morphTo(id, dur) {
    const u = words.u; if (morph && u.uT.value < .5) u.uTo.value = u.uFrom.value; // прервали в начале: летим из прежней фигуры
    if (u.uTo.value === id && u.uT.value >= .5) return;
    u.uFrom.value = u.uTo.value; u.uTo.value = id; u.uT.value = 0; morph = { t:0, dur:calm ? .6 : dur };
  }

  // ---------- страницы ----------
  const btn = $('#act'), line = $('#line'), hint = $('#hint'), found = $('#found'), title = $('#title');
  let page = null, portrait = false, timer = 0;
  const say = (h, l, b, showName) => { hint.textContent = h; hint.hidden = !h; line.textContent = l; line.hidden = !l; btn.textContent = b; btn.hidden = !b; title.classList.toggle('low', !!showName); };
  function go(name, first) {
    if (name === page) return; page = name; portrait = false; clearTimeout(timer); hideFound(); body.dataset.page = name; back.mood(name);
    document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#'+name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (name === 'galaxy') { morphTo(LAYOUT.galaxy, first ? 3.4 : 2.6); flyTo('galaxy', first ? 3.6 : 2.4); say(TEXTS.galaxyHint, '', TEXTS.galaxyButton); }
    if (name === 'heart') { morphTo(LAYOUT.heart, 2.8); flyTo('heart', 2.4); say(TEXTS.heartHint, TEXTS.heartLine, ''); }
    if (name === 'flowers') { morphTo(LAYOUT.scatter, 1.8); flyTo('flowers', 1.6); getBouquet().start(calm); say('', '', ''); timer = setTimeout(flowersReady, calm ? 300 : 6800); }
  }
  const flowersReady = () => page === 'flowers' && say(TEXTS.flowersHint, TEXTS.flowersLine, TEXTS.flowersAgain);
  btn.onclick = () => {
    if (page === 'galaxy') {
      portrait = !portrait; hideFound(); body.classList.toggle('portrait', portrait);
      morphTo(portrait ? LAYOUT.portrait : LAYOUT.galaxy, 3); flyTo(portrait ? 'portrait' : 'galaxy', 2.8);
      portrait ? say('', TEXTS.confession, TEXTS.galaxyBack, true) : say(TEXTS.galaxyHint, '', TEXTS.galaxyButton);
    } else if (page === 'flowers') { bouquet.start(calm); say('', '', ''); clearTimeout(timer); timer = setTimeout(flowersReady, calm ? 300 : 6800); }
  };
  const route = first => go(({ '#heart':'heart', '#flowers':'flowers' })[location.hash] || 'galaxy', first);
  addEventListener('hashchange', () => { body.classList.remove('portrait'); route(); });

  // ---------- касания ----------
  let hideT = 0; const hideFound = () => { found.classList.remove('on'); hint.classList.remove('off'); };
  function showFound(r) {
    const [x, y, w, h] = meta.rects[r.key], c = $('#word'), g = c.getContext('2d'); c.width = w; c.height = h; g.drawImage(atlas.image, x, y, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { d.data[i+3] = d.data[i]; d.data[i] = 255; d.data[i+1] = 240; d.data[i+2] = 214; } g.putImageData(d, 0, 0);
    c.style.aspectRatio = w+'/'+h; $('#lang').textContent = r.lang; c.setAttribute('aria-label', r.text); found.classList.add('on'); hint.classList.add('off'); clearTimeout(hideT); hideT = setTimeout(hideFound, 4200);
  }
  let burst = 0, down = null; const ndc = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; idleAt = clock+5; ctl.autoRotate = false; });
  canvas.addEventListener('wheel', () => { idleAt = clock+5; ctl.autoRotate = false; }, { passive:true });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX-down[0], e.clientY-down[1]) > 7 || performance.now()-down[2] > 500 || cam) return;
    if (page === 'flowers') { ndc.set(e.clientX/W*2-1, 1-e.clientY/H*2); bouquet.tap(ndc, camera); return; }
    if (portrait) return;
    const r = words.pick(e.clientX, e.clientY, camera, W, H, H/2-(BOT()-TOP())/2); if (r) showFound(r); if (page === 'heart') burst = 1;
  });
  addEventListener('keydown', e => {
    if (cam || !ctl.enabled || e.target.closest('a,button') && !e.key.startsWith('Arrow') && !'+-='.includes(e.key)) return;
    sph.setFromVector3(off.subVectors(camera.position, ctl.target)); const k = e.key;
    if (k === 'ArrowLeft') sph.theta -= .12; else if (k === 'ArrowRight') sph.theta += .12; else if (k === 'ArrowUp') sph.phi -= .1; else if (k === 'ArrowDown') sph.phi += .1;
    else if (k === '+' || k === '=') sph.radius *= .88; else if (k === '-') sph.radius *= 1.13; else return;
    e.preventDefault(); sph.makeSafe(); camera.position.setFromSpherical(sph).add(ctl.target); idleAt = clock+5; ctl.autoRotate = false;
  });

  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    camera.aspect = W/H; camera.setViewOffset(W, H, 0, (BOT()-TOP())/2, W, H); back.u.uAsp.value = W/H; back.su.uDpr.value = dpr; words.u.uScale.value = W < H ? 1.45 : 1;
    mosaic.resize(W, H, dpr > 1.4 ? 2.6 : 3);
    if (page && !cam) flyTo(view, .5);
  }
  addEventListener('resize', resize); resize();
  { const v = VIEWS.galaxy(); setCam(v.d*1.9, v.az-1.1, .75, v.ty); }

  let clock = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now-last)/1000); last = now; clock += dt; const u = words.u;
    if (cam) {
      cam.t += dt/cam.dur; const k = ease(Math.min(1, cam.t)), { a, b } = cam; setCam(a.d*Math.pow(b.d/a.d, k), a.az+(b.az-a.az)*k, a.pol+(b.pol-a.pol)*k, a.ty+(b.ty-a.ty)*k);
      if (cam.t >= 1) { const v = b; cam = null; ctl.enabled = true; ctl.minDistance = v.min; ctl.maxDistance = Math.max(v.max, v.d*1.3); ctl.update(); idleAt = clock;
        if (view === 'portrait') { ctl.minAzimuthAngle = -.6; ctl.maxAzimuthAngle = .6; ctl.minPolarAngle = 1.1; ctl.maxPolarAngle = 2; } if (view === 'flowers') ctl.maxPolarAngle = 1.75; }
    } else {
      if (!calm && clock > idleAt) { ctl.autoRotate = view === 'heart' || view === 'flowers'; ctl.autoRotateSpeed = view === 'heart' ? 2.6 : 1.5; }
      if (view === 'flowers') { // чем ближе, тем выше взгляд: на сами цветы
        const v = VIEWS.flowers(), z = Math.min(1, Math.max(0, (v.d-ctl.getDistance())/(v.d-v.min))), dy = (v.ty+z*.95-ctl.target.y)*(1-Math.exp(-dt*6)); ctl.target.y += dy; camera.position.y += dy; }
      ctl.update(dt);
    }
    if (morph) { morph.t += dt/morph.dur; u.uT.value = Math.min(1, morph.t); if (morph.t >= 1) morph = null; }
    u.uTime.value = clock; if (!calm) { u.uSpin.value += dt*.035; }
    const bt = clock%1.5; u.uBeat.value = calm ? 1 : 1+.045*Math.exp(-(((bt-.12)/.07)**2))+.03*Math.exp(-(((bt-.38)/.09)**2));
    burst = Math.max(0, burst-dt*.75); u.uBurst.value = calm ? 0 : Math.sin(Math.pow(burst, 1.6)*Math.PI)*.75;
    dust.rotation.y = -u.uSpin.value;
    const gal = page === 'galaxy' && !portrait; dustO += ((gal ? .75 : 0)-dustO)*(1-Math.exp(-dt*1.6)); dust.material.opacity = dustO; dust.visible = dustO > .01;
    back.update(dt, clock);
    renderer.setClearColor(0, 1); renderer.clear(); renderer.render(bg, camera);
    words.mesh.visible = !(u.uTo.value === 3 && u.uT.value >= 1); renderer.render(scene, camera);
    flowerO += ((page === 'flowers' ? 1 : 0)-flowerO)*(1-Math.exp(-dt*6));
    if (bouquet && flowerO > .01) { bouquet.update(dt, clock, camera, dpr); mosaic.u.uO.value = Math.min(1, flowerO*1.02); mosaic.render(renderer, bouquet.scene, camera); if (page === 'flowers') renderer.render(bouquet.dustScene, camera); }
    requestAnimationFrame(frame);
  }
  title.textContent = TEXTS.name; route(true); body.classList.add('ready'); requestAnimationFrame(t => { last = t; frame(t); });
}
main().catch(e => { console.error(e); $('#hint').hidden = false; $('#hint').textContent = 'Браузер не смог запустить 3D. Открой страницу в свежем Chrome или Safari.'; body.classList.add('ready'); });
