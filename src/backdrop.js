import * as THREE from 'three';
export const MOODS = {
  galaxy:  ['#0a0f33', '#04061a', '#4a4fa8'],
  heart:   ['#2a0a20', '#0d0410', '#8c2f62'],
  flowers: ['#0b2030', '#030a12', '#1f5a78'],
};
export function createBackdrop() {
  const u = { uA:{value:new THREE.Color()}, uB:{value:new THREE.Color()}, uC:{value:new THREE.Color()}, uAsp:{value:1} };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms:u, depthTest:false, depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`varying vec2 v;uniform vec3 uA,uB,uC;uniform float uAsp;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
    void main(){vec2 p=(v-.5)*vec2(uAsp,1.);
      vec3 c=mix(uA,uB,smoothstep(.0,.85,length(p-vec2(0.,.05))));
      float d=dot(p,normalize(vec2(.62,-.78)))-.22+(fbm(p*2.5)-.5)*.3;
      float band=exp(-d*d*16.)*(.25+.9*fbm(p*4.+3.));
      c+=uC*band*.42; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)/160.;}` }));
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  const target = MOODS.galaxy.map(x => new THREE.Color(x)); [u.uA, u.uB, u.uC].forEach((x, i) => x.value.copy(target[i]));

  const N = 1500, pos = new Float32Array(N*3), s = new Float32Array(N*2);
  for (let i = 0; i < N; i++) { const z = Math.random()*2-1, a = Math.random()*6.283, r = Math.sqrt(1-z*z)*70; pos.set([Math.cos(a)*r, z*70, Math.sin(a)*r], i*3);
    s.set([Math.random() < .05 ? 9+Math.random()*10 : 1+Math.random()*1.6, Math.random()*6.283], i*2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const su = { uTime:{value:0}, uDpr:{value:1} };
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms:su, transparent:true, depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec2 aS;uniform float uTime,uDpr;varying float vB,vK;void main(){vK=step(6.,aS.x);vB=.55+.45*sin(uTime*(.6+aS.y*.2)+aS.y*9.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aS.x*uDpr*(vK>.5?(.7+.5*vB):1.);}`,
    fragmentShader:`varying float vB,vK;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
      float a=vK>.5?(exp(-r*r*30.)+max(0.,1.-abs(p.x)*18.)*pow(max(0.,1.-abs(p.y)),2.)+max(0.,1.-abs(p.y)*18.)*pow(max(0.,1.-abs(p.x)),2.)):smoothstep(1.,.2,r)*.7;
      gl_FragColor=vec4(vec3(.86,.9,1.)*a*vB,1.);}` }));
  stars.frustumCulled = false; stars.renderOrder = -9;
  return { mesh, stars, u, su, mood(k) { MOODS[k].forEach((x, i) => target[i].set(x)); },
    update(dt, t) { const k = 1-Math.exp(-dt*2); u.uA.value.lerp(target[0], k); u.uB.value.lerp(target[1], k); u.uC.value.lerp(target[2], k); su.uTime.value = t; } };
}
