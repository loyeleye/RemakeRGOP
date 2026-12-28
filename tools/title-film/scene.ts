/**
 * The official title: LANTERNFALL standing in dark water, a flame in place of the bar of each A, and one of the game's
 * floating islands over it. Drawn frame by frame by film.mjs; not part of the game's own code.
 * frame(t) draws the 14 s loop: the firelight spreads, then leaves the island first and the name after it.
 */
// @ts-nocheck
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { makeIsland } from "../../src/client/islands.js";
import FONTS from "./letters.json";
const V2 = THREE.Vector2, V3 = THREE.Vector3;
const NOISE = `
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+17.1;a*=.5;}return s;}`;
/** Standard material whose bump, tint and polish come from noise in the piece's own space. */
function mat(kind, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.rough, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 1 });
  const H = { stone: "(fbm(p*3.)*.05+fbm(p*14.)*.018+smoothstep(.62,.5,fbm(p*6.+9.))*-.02+n3(p*60.)*.002)", iron: "(fbm(p*2.6)*.03+n3(p*7.)*.006+fbm(p*30.)*.0018)", floor: "(fbm(p*1.3)*.05+fbm(p*7.)*.012)" }[kind];
  m.onBeforeCompile = (s) => {
    if (o.reflect) { s.uniforms.tRef = o.reflect.t; s.uniforms.uRes = o.reflect.r; }
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n#define CLN ${o.clean ? "0." : "1."}\nvarying vec3 vP;${NOISE}\nfloat HH(vec3 p){return ${H};}${o.reflect ? "uniform sampler2D tRef;uniform vec2 uRes;" : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat tone=fbm(vP*${kind === "floor" ? "1.1" : "2.3"}+4.);${kind === "iron" ? "float rust=smoothstep(.52,.8,fbm(vP*5.1+31.))*.7;diffuseColor.rgb=mix(diffuseColor.rgb*(.75+tone*.5),vec3(.17,.075,.035),CLN*rust*.35);" : "diffuseColor.rgb*=.45+tone*1.1;"}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${kind === "iron" ? "roughnessFactor=mix(roughnessFactor+(tone-.5)*.35,.85,rust*CLN);" : kind === "floor" ? "float wet=smoothstep(.38,.62,fbm(vP*vec3(.55,1.,.8)+2.));roughnessFactor=mix(.95,.42,wet);" : ""}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${kind === "iron" ? "metalnessFactor*=1.-rust*.8*CLN;" : ""}`)
      .replace("#include <normal_fragment_maps>", `{vec3 e=vec3(${kind === "floor" ? ".012" : ".006"},0,0);float h0=HH(vP);vec3 g=(vec3(HH(vP+e.xyy),HH(vP+e.yxy),HH(vP+e.yyx))-h0)/e.x;vec3 gv=(viewMatrix*vec4(g,0.)).xyz;gv-=dot(gv,normal)*normal;normal=normalize(normal-gv*${(o.bump ?? 1).toFixed(2)});}`);
    if (o.reflect) s.fragmentShader = s.fragmentShader.replace("#include <lights_pars_begin>", THREE.ShaderChunk.lights_pars_begin.replace("light.color = pointLight.color;", "light.color = pointLight.color * step(0., (inverse(viewMatrix) * vec4(pointLight.position, 1.)).y);"));
    if (o.reflect) s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `{vec2 q=gl_FragCoord.xy/uRes;vec3 wn=inverseTransformDirection(normal,viewMatrix);float f=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
      vec3 c=vec3(0.);float spread=${o.calm ? "mix(.016,.006,wet)" : "mix(.05,.012,wet)"};for(int i=0;i<10;i++){float k=(float(i)-4.5)/4.5;c+=texture2D(tRef,q+wn.xz*vec2(.05,.09)+vec2(k*spread*.22,k*spread)).rgb;}
      outgoingLight+=c*.1*mix(.12,1.,wet)*(.22+f*.75);}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => kind + JSON.stringify([o.bump, !!o.reflect, o.clean, o.calm]); return m;
}
const shapes = (font, ch, k) => FONTS[font].g[ch].p.map((q) => { const f = (a) => a.map(([x, y]) => new V2(x * k, y * k)); const s = new THREE.Shape(f(q.o)); s.holes = q.h.map((h) => new THREE.Path(f(h))); return s; });
function row(font, cap) { const F = FONTS[font], T = "LANTERNFALL"; let x = 0; const r = [...T].map((ch, i) => { const l = { ch, x, w: F.g[ch].w * cap }; x += l.w + (F.gap[T.slice(i, i + 2)] ?? 0) * cap; return l; }); const W = r.at(-1).x + r.at(-1).w; r.forEach((l) => (l.x -= W / 2)); r.W = W; return r; }
const n3 = (() => { const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }; return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t; return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); }; })();
/** A flame as a sheet facing the camera. */
const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, seed: { value: 0 }, gain: { value: 1 } },
  vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: `varying vec2 u;uniform float t,seed,gain;${NOISE}
  void main(){float y=u.y*1.12-.04;float x=(u.x-.5)*2.;
   float lift=smoothstep(.12,1.,y);
   x+=(n3(vec3(y*2.2-t*1.7,seed,t*.5))-.5)*.55*lift+(n3(vec3(y*6.-t*3.4,seed+5.,t))-.5)*.26*lift*lift;
   float tip=.86+.12*n3(vec3(t*1.6,seed,3.));float v=clamp(y/tip,0.,1.);
   float w=.60*pow(max(v,0.),.42)*pow(1.-v,.78)*1.35;
   float lick=(fbm(vec3(x*2.6,y*3.2-t*2.3,seed+t*.35))-.47)*.36*lift; w+=lick*step(.001,w);
   float d=w-abs(x); float edge=mix(.04,.16,lift);
   float body=smoothstep(0.,edge,d)*step(0.,y);
   float core=smoothstep(.02,.34,d)*(1.-smoothstep(.45,.95,v));
   float hollow=1.-.62*(1.-smoothstep(.02,.24,v))*smoothstep(0.,.2,d);
   vec3 c=mix(vec3(2.6,.42,.035),vec3(5.2,1.75,.28),smoothstep(0.,.2,d));
   c=mix(c,vec3(8.5,4.9,1.9),core);
   c*=hollow*mix(1.,.55,smoothstep(.55,1.,v));
   vec3 blue=vec3(.05,.16,.75)*(1.-smoothstep(.0,.17,v));
   float a=body;gl_FragColor=vec4((c*a*smoothstep(-.02,.13,v)+blue*a)*gain,1.);}` });
const haloMat = (g) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { g: { value: g } }, vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 u;uniform float g;void main(){float r=length(u);float a=max(0.,1.-r);gl_FragColor=vec4(vec3(1.,.36,.09)*g*(a*a*a*.8+pow(a,9.)*1.6),1.);}" });

const shaftMat = (g) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { g: { value: g } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 u;uniform float g;${NOISE}void main(){float w=mix(.10,.5,u.y);float x=abs(u.x-.5)*2./w;float a=exp(-x*x*2.2)*pow(1.-u.y,.8)*smoothstep(0.,.05,u.y);a*=.75+.5*fbm(vec3(u.x*9.,u.y*3.,2.));gl_FragColor=vec4(vec3(1.,.42,.12)*a*g,1.);}` });

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const U = { t: { value: 0 }, reach: { value: 3 }, pulse: { value: 0 }, tide: { value: 0 }, fl: { value: new THREE.Vector4() }, tRef: { value: null }, uRes: { value: new V2() }, cap: { value: 2 }, rest: { value: 1 }, amb: { value: 1 }, haze: { value: 0.006 } };
window.setup = async function ({ W, H, font = "cormorant", margin = 1.42, lookY = 1.3, camY = 1.05 }) {
  const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.setSize(W, H); document.body.appendChild(R.domElement); R.toneMapping = THREE.NoToneMapping;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 200), cap = 2; S.background = new THREE.Color(0, 0, 0); U.uRes.value.set(W, H);
  const L = row(font, cap), As = L.filter((l) => l.ch === "A"), cx = As.map((l) => l.x + l.w * FONTS[font].g.A.c); U.fl.value.set(cx[0], cx[1], 0, 0);
  // The name: flat, with no thickness and no texture. Only the light on it changes.
  const lm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec3 p;uniform vec4 fl;uniform float pulse,t,rest;${NOISE}
    void main(){float y=p.y-.55;float a=dot(vec2(p.x-fl.x,y),vec2(p.x-fl.x,y)),b=dot(vec2(p.x-fl.y,y),vec2(p.x-fl.y,y));float k=mix(.34,.17,pulse);float g=1./(1.+a*k)+1./(1.+b*k);
    vec3 c=mix(vec3(.50,.30,.17),vec3(1.,.74,.46),clamp(g,0.,1.));gl_FragColor=vec4(c*(.10+g*mix(.62,.95,pulse))*mix(.035,1.,rest)*smoothstep(0.,.12,rest),1.);}` });
  L.forEach((l) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(shapes(font, l.ch, cap)), lm); m.position.x = 0; m.geometry.translate(l.x, 0, 0); S.add(m); });
  const flames = cx.map((x, i) => { const h = cap * 0.62, m = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.44, h).translate(0, h / 2, 0), flameMat.clone()); m.material.uniforms.seed.value = 3.7 + i * 11.3; m.position.set(x, 0.02, 0.03); S.add(m); const hl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMat(0.05)); hl.position.set(x, h * 0.45, 0.02); hl.userData.halo = 1; S.add(hl); return { m, hl, h }; });
  const lamps = cx.map((x) => { const l = new THREE.PointLight("#ff9348", 10, 0, 2); l.position.set(x, cap * 1.2, 1.6); S.add(l); return l; });
  const moon = new THREE.DirectionalLight("#8ba3d6", 0.55); moon.position.set(-5, 8, -7); S.add(moon);
  // The island over it.
  const rock = mat("stone", { color: "#5b5650", rough: 0.95, bump: 1.2 }); rock.side = THREE.DoubleSide; rock.flatShading = true; const isles = [];
  for (const [rx, rz, depth, x, y, z, seed] of [[L.W * 0.40, 4.6, 5.6, 0.3, cap * 4.62, -3.6, 7]]) {
    const isl = makeIsland({ rx, rz, depth, squareness: 2.5, seed, lobes: 0.35, spires: 22, crag: true, noTop: true, segments: 320, rings: 80 }); isl.traverse((m) => { if (!m.isMesh) return; m.material = rock; const P = m.geometry.attributes.position;
      for (let j = 0; j < P.count; j++) { const X = P.getX(j), Y = P.getY(j), Z = P.getZ(j), c = Math.abs(n3(X * 0.55 + seed, 3, Z * 0.55) - 0.5) * 2; P.setY(j, Y - (Math.pow(1 - c, 4) * 0.8 + Math.pow(n3(X * 1.7, 9, Z * 1.7 + seed), 3) * 2.2 + Math.pow(n3(X * 4.1, 5, Z * 4.1), 2) * 0.9) * Math.min(1, Math.max(0, -Y))); } m.geometry.computeVertexNormals(); }); { // Hills on top, so it reads as land against the dark and not as a slab.
      const g = new THREE.PlaneGeometry(2, 2, 260, 90), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const u = P.getX(j), v = P.getY(j), q = Math.sqrt(u * u + v * v), k = q > 1 ? 1 / q : 1, X = u * k * rx * 1.04, Z = v * k * rz * 1.04, e = Math.max(0, 1 - q * q);
        const ridge = 1 - Math.abs(n3(X * 0.42 + 5, 2, Z * 0.5) - 0.5) * 2, h = Math.pow(e, 0.55) * (0.25 + Math.pow(ridge, 3) * 1.5 * (0.35 + n3(X * 0.21 + 3, 7, 1) * 1.1) + n3(X * 2.1, 3, Z * 2.1) * 0.28 + n3(X * 6, 4, Z * 6) * 0.09); P.setXYZ(j, X, -0.12 + h, -Z); }
      g.computeVertexNormals(); isl.add(new THREE.Mesh(g, rock)); }
    isl.position.set(x, y, z); isl.userData.y = y; isles.push(isl); S.add(isl); }
  const shafts = cx.map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(cap * 0.8, cap * 1.7), shaftMat(0.1)); m.position.set(x, cap * 1.0 + cap * 0.85, -0.2); S.add(m); return m; });
  const refl = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); U.tRef.value = refl.texture;
  // Water: slow swell in and out (tide), two ripples crossing it, and the firelight spreading over it.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 300), new THREE.ShaderMaterial({ uniforms: U, vertexShader: "varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: `varying vec3 p;uniform sampler2D tRef;uniform vec2 uRes;uniform float t,reach,pulse,tide,rest,amb,haze;uniform vec4 fl;${NOISE}
    float hh(vec2 q){float z=q.y+tide*1.1;float s=sin(z*1.15-t*.85+n3(vec3(q.x*.22,t*.12,z*.2))*5.)*.10;return s+(fbm(vec3(q.x*.55,t*.22,z*1.5-t*.18))-.5)*.34+(fbm(vec3(q.x*1.7+t*.12,t*.5,z*4.2+tide))-.5)*.075;}
    void main(){vec2 q=p.xz;float e=.03;float h0=hh(q);vec2 g=vec2(hh(q+vec2(e,0))-h0,hh(q+vec2(0,e))-h0)/e;vec3 V=normalize(cameraPosition-p);vec3 N=normalize(vec3(-g.x,1.,-g.y));
    float far=length(cameraPosition-p);float fr=.05+.95*pow(1.-max(dot(vec3(0,1,0),V),0.),4.);
    vec2 uv=gl_FragCoord.xy/uRes;vec3 c=vec3(0);for(int i=0;i<8;i++){float k=(float(i)-3.5)/3.5;c+=texture2D(tRef,uv+vec2(g.x*.012,g.y*.022)+vec2(k*.001,k*.004)).rgb;}c/=8.;
    vec3 o=c*(.42+fr*.5)*(.75+.5*smoothstep(-.1,.12,h0));
    // Firelight on the water: a front that travels out from each flame and falls back.
    vec3 warm=vec3(1.,.40,.10);float gl=0.;float grain=smoothstep(.0,.42,dot(-g,vec2(0.,1.))+.10);for(int i=0;i<2;i++){vec2 F=vec2(i==0?fl.x:fl.y,.1);vec2 dv=q-F;float d=length(dv*vec2(.8,dv.y>0.?.42:.72));float lit=exp(-d/(reach*.42))*(1.-smoothstep(reach*.1,reach,d));
      vec3 Ld=normalize(vec3(F.x,1.1,F.y)-p);vec3 Hv=normalize(Ld+V);float sp=pow(max(dot(N,Hv),0.),140.);float crest=smoothstep(.02,.5,dot(-g,normalize(dv+1e-3))*1.6);{float zz=dv.y;float wd=.4+zz*.10;float pa=exp(-dv.x*dv.x/(wd*wd))*smoothstep(-.1,.4,zz)*(1.-smoothstep(reach*.5,reach*1.7,zz));gl+=pa*(.05+grain*1.5)*exp(-zz/(reach*1.3));}gl+=lit*(.05+crest*.42+sp*5.);}
    o+=warm*gl*(.55+pulse*.9)*rest;
    o+=mix(.4,1.,rest)*vec3(.0030,.0046,.0085)*(.35+2.2*smoothstep(-.05,.3,g.y));o*=exp(-far*haze)*amb;gl_FragColor=vec4(o,1.);}` })); floor.rotation.x = -Math.PI / 2; S.add(floor);
  const sg = new THREE.PlaneGeometry(1, 1), sparks = []; cx.forEach((x, i) => { for (let j = 0; j < 9; j++) { const s = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); S.add(s); sparks.push({ s, x, i, j }); } });
  const half = L.W / 2 * margin, dist = half / Math.tan(12 * Math.PI / 180) / (W / H); const look = new V3(0, cap * lookY, 0); U.haze.value = 0.24 / dist; cam.position.set(0, cap * camY, dist); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const ft = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, one = new THREE.WebGLRenderTarget(W, H, { ...ft, type: THREE.HalfFloatType }); let A = new THREE.WebGLRenderTarget(W, H, ft), B = A.clone();
  const add = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, z: { value: 1 } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D a,b;uniform float k,z;void main(){gl_FragColor=vec4(texture2D(a,u).rgb*z+min(texture2D(b,u).rgb,vec3(30.))*k,1.);}" }));
  const mcam = cam.clone(), gain = 1, T = 14;
  const bl = new UnrealBloomPass(new V2(W, H), 0.32, 0.75, 1.0); const src = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: A.texture } }, vertexShader: add.material.vertexShader, fragmentShader: "varying vec2 u;uniform sampler2D a;void main(){gl_FragColor=texture2D(a,u);}" })); bl.renderToScreen = false;
  const fin = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: src.texture }, e: { value: gain } }, vertexShader: add.material.vertexShader, fragmentShader: `varying vec2 u;uniform sampler2D a;uniform float e;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec3 c=texture2D(a,u).rgb*e*1.15;vec2 q=u-.5;c*=1.-dot(q,q)*.7;c=aces(c*.8);c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy)-.5)*.009;gl_FragColor=vec4(c,1.);}` }));

  window.frame = (t, samples = 3, type = "image/jpeg", open = -1) => { // open: seconds into the opening, which runs up to t = T
    let p = ((t % T) + T) % T, up = ss(1.6, 5.6, p), off = (a, b) => 1 - ss(a, b, p), back = ss(12, 14, p),
      // The light leaves the island first, then the name, its flames and the water. The name never goes fully dark.
      isl = up * off(7.6, 9.8), islRest = Math.max(off(7.6, 9.8), back), s = up * off(9.6, 12), rest = Math.max(off(9.6, 12), back) * 0.6 + 0.4, fk = (i) => 1 + 0.10 * (n3(t * 3.1 + i * 9, 1, 2) - 0.5) + 0.06 * (n3(t * 9 + i * 5, 4, 2) - 0.5);
    let ignite = 1; U.amb.value = 1; moon.userData.k = 1;
    if (open >= 0) { s = isl = 0; ignite = ss(0.5, 1.25, open); rest = ss(0.7, 2.6, open); islRest = ss(1.7, 3.5, open); U.amb.value = moon.userData.k = ss(1.0, 3.4, open); }
    U.t.value = t; U.tide.value = Math.sin((p / T) * Math.PI * 2 - 1.2); U.pulse.value = s; U.rest.value = rest; U.reach.value = 2.6 + 17 * s;
    flames.forEach(({ m, hl, h }, i) => { m.material.uniforms.t.value = t; m.material.uniforms.gain.value = (0.85 + s * 0.3) * (0.25 + 0.75 * rest) * fk(i); m.scale.set((1 + s * 0.1) * (0.4 + 0.6 * rest), (0.92 + s * 0.22) * (0.3 + 0.7 * rest) * Math.max(0.001, ignite) * (0.5 + 0.5 * fk(i)), 1); hl.scale.setScalar(h * (4.6 + s * 3) * fk(i)); hl.material.uniforms.g.value = (0.045 + s * 0.03) * (0.12 + 0.88 * rest) * ignite; });
    lamps.forEach((l, i) => (l.intensity = (9 + isl * 40) * islRest * fk(i))); shafts.forEach((m, i) => (m.material.uniforms.g.value = (0.05 + isl * 0.13) * islRest * fk(i))); isles.forEach((o, i) => (o.position.y = o.userData.y + Math.sin((p / T) * Math.PI * 2 + i) * 0.05));
    sparks.forEach(({ s: o, x, i, j }) => { const r = (k) => { const v = Math.sin((i * 31 + j * 7.3 + k * 91.7) * 12.9898) * 43758.5; return v - Math.floor(v); }, life = (r(1) + t * (0.10 + r(2) * 0.08)) % 1; o.material.color.setRGB(4.5, 1.5, 0.3).multiplyScalar(ss(0, 0.1, life) * (1 - life) * 0.7 * rest); o.scale.set(0.011, 0.016 + r(5) * 0.02, 1); o.position.set(x + (r(3) - 0.5) * 0.8 * life * cap + Math.sin(life * 6 + j) * 0.08, cap * (0.5 + life * 1.1), 0.1); });
    floor.visible = false; cam.clearViewOffset(); mcam.position.copy(cam.position); mcam.position.y *= -1; mcam.up.set(0, 1, 0); mcam.lookAt(look.x, -look.y, look.z); mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrix.elements[5] *= -1; mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
    moon.intensity = 0; R.setRenderTarget(refl); R.clear(); S.traverse((o) => { if (o.isMesh) { o.userData.ds = o.material.side; o.material.side = THREE.DoubleSide; } }); R.render(S, mcam); S.traverse((o) => { if (o.isMesh) o.material.side = o.userData.ds; }); floor.visible = true; moon.intensity = 1.5 * moon.userData.k;
    for (let k = 0; k < samples; k++) { cam.setViewOffset(W, H, ((k + 0.5) / samples - 0.5), (((k * 2) % samples + 0.5) / samples - 0.5), W, H); R.setRenderTarget(one); R.clear(); R.render(S, cam); const u = add.material.uniforms; u.a.value = A.texture; u.b.value = one.texture; u.k.value = 1 / samples; u.z.value = k ? 1 : 0; R.setRenderTarget(B); add.render(R); [A, B] = [B, A]; }
    copy.material.uniforms.a.value = A.texture; R.setRenderTarget(src); copy.render(R); bl.render(R, null, src, 0, false); R.setRenderTarget(null); fin.render(R); return R.domElement.toDataURL(type, 0.95);
  };
};
window.ready = 1;
