import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// ---------- config (overridden by Wallpaper Engine user properties) ----------
const cfg = {
  main: new THREE.Color(0.345, 0.396, 0.949),
  accent: new THREE.Color(0.922, 0.271, 0.62),
  dust: 600, spin: 25, audio: true, bloom: 60, parallax: 50, beam: true, quality: 1,
  clock: true, h24: false, statusUrl: "", statusEvery: 30, fps: 0,
};

// ---------- renderer ----------
const canvas = document.getElementById("bg");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060b);
scene.fog = new THREE.FogExp2(0x07080f, 0.045);

const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 200);
const camBase = new THREE.Vector3(0, 1.15, 10.5);
const lookAt = new THREE.Vector3(0, 1.3, 0);
camera.position.copy(camBase);

// ---------- environment map: dark studio with coloured light panels ----------
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0x020205);
const panelMats = [];
function panel(color, w, h, pos, rot, k) {
  const m = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(k), side: THREE.DoubleSide });
  m.userData = { base: color, k };
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.position.set(...pos); p.rotation.set(...rot); envScene.add(p); panelMats.push(m);
}
panel(cfg.main, 6, 2, [-6, 3, 2], [0, Math.PI / 2, 0], 4);
panel(cfg.accent, 6, 2, [6, 2, -1], [0, -Math.PI / 2, 0], 3);
panel(new THREE.Color(1, 1, 1), 4, 4, [0, 8, 0], [Math.PI / 2, 0, 0], 2.5);
panel(new THREE.Color(0.6, 0.65, 1), 10, 0.3, [0, 6, -8], [0, 0, 0], 0.6);
let envRT = null;
function rebuildEnv() {
  // panels 0 and 1 hold cfg.main / cfg.accent by reference, so this picks up colour changes
  for (const m of panelMats) m.color.copy(m.userData.base).multiplyScalar(m.userData.k);
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
}
rebuildEnv();

// ---------- the Astrix emblem ----------
const emblem = new THREE.Group();
emblem.position.set(0, 1.62, 0);
scene.add(emblem);

const ARM = 2.6, R = 0.22;
const coreMat = new THREE.ShaderMaterial({
  uniforms: { uMain: { value: cfg.main }, uAccent: { value: cfg.accent }, uI: { value: 3 }, uT: { value: 0 } },
  vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ vY = position.y; vN = normalize(normalMatrix*normal);
      vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uMain; uniform vec3 uAccent; uniform float uI; uniform float uT;
    varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ float t = clamp(vY/${ARM.toFixed(2)}+.5,0.,1.);
      vec3 c = mix(uMain,uAccent,t);
      float rim = pow(1.-abs(dot(vN,vV)),2.);
      float flow = .85+.15*sin(vY*6.-uT*2.5);
      gl_FragColor = vec4(c*uI*flow*(.6+rim), 1.); }`,
});
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.18, ior: 1.4,
  iridescence: 0.35, iridescenceIOR: 1.3, clearcoat: 1, clearcoatRoughness: 0.05,
  envMapIntensity: 1.6, attenuationColor: new THREE.Color(0.75, 0.78, 1), attenuationDistance: 12,
});
const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xb8bcc8, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 });

for (let i = 0; i < 3; i++) {
  const arm = new THREE.Group();
  arm.rotation.z = (i * Math.PI) / 3;
  const shell = new THREE.Mesh(new THREE.CapsuleGeometry(R, ARM, 12, 48), glassMat);
  const core = new THREE.Mesh(new THREE.CapsuleGeometry(R * 0.24, ARM * 0.96, 8, 24), coreMat);
  arm.add(shell, core);
  for (const s of [-1, 1]) {           // chrome ferrules near each tip
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, R * 0.12, 16, 48), chromeMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = s * ARM * 0.38; arm.add(ring);
  }
  emblem.add(arm);
}
const hub = new THREE.Mesh(new THREE.SphereGeometry(R * 1.9, 48, 32), glassMat);
const hubCore = new THREE.Mesh(new THREE.SphereGeometry(R * 0.7, 32, 16), coreMat);
const hubRing = new THREE.Mesh(new THREE.TorusGeometry(R * 2.05, R * 0.09, 16, 96), chromeMat);
emblem.add(hub, hubCore, hubRing);

// light the emblem casts on the floor
const glowA = new THREE.PointLight(cfg.main, 18, 9, 1.6);
const glowB = new THREE.PointLight(cfg.accent, 10, 7, 1.6);
glowA.position.set(-0.8, 1.5, 0.6); glowB.position.set(0.8, 1.3, 0.4);
scene.add(glowA, glowB);
const key = new THREE.SpotLight(0xdfe4ff, 35, 20, 0.32, 0.6, 1.5);
key.position.set(0, 9, 1.5); key.target.position.set(0, 0, 0);
scene.add(key, key.target);
scene.add(new THREE.AmbientLight(0x404660, 0.15));

// ---------- wet floor: mirror underneath, rough damp surface on top ----------
const mirror = new Reflector(new THREE.PlaneGeometry(120, 120), {
  textureWidth: 1024, textureHeight: 1024, color: 0x6c707b, clipBias: 0.003,
});
mirror.rotation.x = -Math.PI / 2;
scene.add(mirror);

function noiseTexture(size, seed) {   // value-noise puddle mask, tileable enough at this scale
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), img = g.createImageData(size, size);
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const grid = 16, pts = Array.from({ length: (grid + 1) ** 2 }, rnd);
  const at = (x, y) => pts[(y % grid) * (grid + 1) + (x % grid)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, amp = 0.55, f = 1;
    for (let o = 0; o < 4; o++) {
      const fx = (x / size) * grid * f, fy = (y / size) * grid * f;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = at(ix, iy), b = at(ix + 1, iy), cc = at(ix, iy + 1), d = at(ix + 1, iy + 1);
      v += amp * (a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy);
      amp *= 0.5; f *= 2;
    }
    const k = (y * size + x) * 4, n = Math.min(255, Math.max(0, (v - 0.3) * 260));
    img.data[k] = img.data[k + 1] = img.data[k + 2] = n; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9);
  return t;
}
const puddles = noiseTexture(512, 1337);
const damp = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({
  color: 0x0c0e15, roughness: 0.95, metalness: 0.0, transparent: true, opacity: 0.62,
  alphaMap: puddles, envMapIntensity: 0.1, fog: false,
}));
damp.material.onBeforeCompile = sh => {   // invert alpha: dark where dry, see-through where puddles are
  sh.fragmentShader = sh.fragmentShader.replace("#include <alphamap_fragment>",
    "diffuseColor.a *= 1.0 - 0.35*texture2D(alphaMap, vAlphaMapUv).g;");
};
damp.rotation.x = -Math.PI / 2; damp.position.y = 0.002;
scene.add(damp);

// ---------- horizon glow backdrop ----------
const backMat = new THREE.ShaderMaterial({
  depthWrite: false, fog: false,
  uniforms: { uMain: { value: cfg.main }, uAccent: { value: cfg.accent } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 uMain; uniform vec3 uAccent; varying vec2 vUv;
    void main(){ vec2 p = vUv-vec2(.5,.03);
      float g = exp(-pow(p.y*9.,2.))*exp(-pow(p.x*1.8,2.));
      vec3 c = mix(uMain,uAccent,smoothstep(.25,.75,vUv.x))*g*.11 + vec3(.008,.009,.016);
      gl_FragColor = vec4(c,1.); }`,
});
const back = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), backMat);
back.position.set(0, 33, -40); back.renderOrder = -2;
scene.add(back);

// ---------- volumetric beam ----------
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0.75, 0.8, 1) }, uA: { value: 0.045 } },
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main(){ vP = position; vN = normalize(normalMatrix*normal);
      vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uT; uniform vec3 uC; uniform float uA; varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ float y = vP.y/9.+.5;                       // 0 bottom .. 1 top
      float edge = pow(abs(dot(vN,vV)),1.5);
      float shafts = .6+.4*n(vec2(atan(vP.z,vP.x)*6., y*2.-uT*.15));
      float a = uA*edge*shafts*smoothstep(0.,.25,y)*smoothstep(1.,.55,y);
      gl_FragColor = vec4(uC*a,1.); }`,
});
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 3.0, 9, 64, 1, true), beamMat);
beam.position.set(0, 4.5, 0.8);
scene.add(beam);
{ // keep the beam out of the floor reflection; a mirrored light cone reads as a hot spot, not a reflection
  const draw = mirror.onBeforeRender.bind(mirror);
  mirror.onBeforeRender = (...a) => { beam.visible = false; draw(...a); beam.visible = cfg.beam; };
}

// ---------- dust motes ----------
const dustMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 }, uPR: { value: 1 }, uLift: { value: 0 } },
  vertexShader: `attribute float aS; attribute float aP; uniform float uT; uniform float uPR; uniform float uLift; varying float vA;
    void main(){ vec3 p = position;
      p.y = mod(p.y + uT*(.05+aS*.05) + uLift, 7.);
      p.x += sin(uT*.3+aP)*.25; p.z += cos(uT*.25+aP*1.3)*.25;
      vec4 mv = modelViewMatrix*vec4(p,1.);
      float inBeam = smoothstep(2.6,.2,length(p.xz-vec2(0.,.8)));
      vA = (.12+.88*inBeam)*(.4+.6*aS)*smoothstep(0.,.6,p.y);
      gl_PointSize = (2.+aS*5.)*uPR*(8./-mv.z); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5);
      float a = smoothstep(.5,.0,d)*vA; gl_FragColor = vec4(vec3(1.,.96,.9)*a,1.); }`,
});
let dust = null;
function buildDust() {
  if (dust) { scene.remove(dust); dust.geometry.dispose(); }
  const n = cfg.dust, pos = new Float32Array(n * 3), s = new Float32Array(n), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 12; pos[i * 3 + 1] = Math.random() * 7; pos[i * 3 + 2] = (Math.random() - 0.5) * 9;
    s[i] = Math.random(); ph[i] = Math.random() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
  g.setAttribute("aP", new THREE.BufferAttribute(ph, 1));
  dust = new THREE.Points(g, dustMat); dust.frustumCulled = false; scene.add(dust);
}
buildDust();

// ---------- distant bokeh (out-of-focus city/stage lights) ----------
const bokehMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uT: { value: 0 }, uPR: { value: 1 }, uMain: { value: cfg.main }, uAccent: { value: cfg.accent } },
  vertexShader: `attribute float aS; attribute float aK; uniform float uT; uniform float uPR; varying float vK; varying float vA;
    void main(){ vK = aK; vA = .55+.45*sin(uT*(.2+aS*.4)+aS*40.);
      vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = (14.+aS*38.)*uPR; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uMain; uniform vec3 uAccent; varying float vK; varying float vA;
    void main(){ float d = length(gl_PointCoord-.5)*2.; if(d>1.) discard;
      float disc = smoothstep(1.,.86,d)*(.55+.45*smoothstep(.55,.95,d));   // bright rim like a real lens
      vec3 c = vK<.4 ? uMain : (vK<.75 ? uAccent : vec3(1.,.72,.45));
      gl_FragColor = vec4(c*disc*vA*.09,1.); }`,
});
{
  const n = 38, pos = new Float32Array(n * 3), s = new Float32Array(n), k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 90; pos[i * 3 + 1] = 1.5 + Math.random() * 12; pos[i * 3 + 2] = -45 - Math.random() * 30;
    s[i] = Math.random(); k[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
  g.setAttribute("aK", new THREE.BufferAttribute(k, 1));
  const b = new THREE.Points(g, bokehMat); b.frustumCulled = false; b.renderOrder = -1; scene.add(b);
}

// ---------- post processing ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.45, 0.88);
composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 c = vUv-.5; float r2 = dot(c,c);
      vec2 off = c*r2*.012;                                      // chromatic aberration toward edges
      vec3 col = vec3(texture2D(tDiffuse,vUv+off).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv-off).b);
      col *= smoothstep(.95,.18,r2*1.6);                         // vignette
      col += (h(vUv*uRes+fract(uT)*100.)-.5)*.035;               // film grain
      gl_FragColor = vec4(col,1.); }`,
});
composer.addPass(lens);
composer.addPass(new OutputPass());

// ---------- sizing ----------
function resize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2) * cfg.quality;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w / h < 1.4 ? 42 : 32;                           // keep the emblem framed on taller screens
  camera.updateProjectionMatrix();
  lens.uniforms.uRes.value.set(w * pr, h * pr);
  dustMat.uniforms.uPR.value = pr; bokehMat.uniforms.uPR.value = pr;
}
addEventListener("resize", resize);

// ---------- input: mouse parallax + audio ----------
const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
addEventListener("mousemove", e => mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1));
let level = 0;
if (window.wallpaperRegisterAudioListener) {
  window.wallpaperRegisterAudioListener(a => {
    if (!cfg.audio) return;
    let s = 0; for (let i = 0; i < 12; i++) s += a[i] + a[i + 64];
    level = Math.max(level, Math.min(1, s / 10));
  });
}

// ---------- loop ----------
let last = 0, rot = 0, prev = performance.now(), t = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (cfg.fps > 0 && now - last < 1000 / cfg.fps - 1) return;
  last = now;
  const dt = Math.min((now - prev) / 1000, 0.1); prev = now; t += dt;
  level *= Math.pow(0.04, dt);

  rot += dt * (0.05 + cfg.spin / 100 * 0.6);
  emblem.rotation.set(Math.sin(t * 0.35) * 0.12, rot, Math.sin(t * 0.27) * 0.06);
  emblem.position.y = 1.62 + Math.sin(t * 0.8) * 0.06;

  const pulse = 0.5 + 0.5 * Math.sin(t * 1.3);
  coreMat.uniforms.uI.value = 2.8 + pulse * 0.6 + level * 4;
  coreMat.uniforms.uT.value = t;
  glowA.intensity = 10 + pulse * 2 + level * 20;
  glowB.intensity = 6 + pulse * 1.5 + level * 12;
  bloom.strength = (cfg.bloom / 100) * 0.8 * (1 + level * 0.6);
  beamMat.uniforms.uT.value = t; beam.visible = cfg.beam;
  dustMat.uniforms.uT.value = t; dustMat.uniforms.uLift.value += level * dt * 0.6;
  bokehMat.uniforms.uT.value = t; lens.uniforms.uT.value = t;

  const p = cfg.parallax / 100;
  mouseS.lerp(mouse, 1 - Math.pow(0.02, dt));
  camera.position.set(
    camBase.x + (mouseS.x * 1.4 + Math.sin(t * 0.07) * 0.5) * p,
    camBase.y + (-mouseS.y * 0.5 + Math.sin(t * 0.11) * 0.15) * p,
    camBase.z);
  camera.lookAt(lookAt);

  composer.render(dt);
}

// ---------- HUD: clock + optional bot status ----------
const $ = id => document.getElementById(id);
function tick() {
  const d = new Date();
  $("time").textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !cfg.h24 });
  $("date").textContent = d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}
let statusTimer = null;
// Expects JSON like {"status":"online","guilds":12,"ping":"42 ms","uptime":"76 h"}; each plain top-level value is a row.
async function pollStatus() {
  const box = $("status"), rows = $("rows");
  if (!cfg.statusUrl) { box.style.display = "none"; return; }
  box.style.display = "block";
  try {
    const res = await fetch(cfg.statusUrl, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    rows.replaceChildren(...Object.entries(data).filter(([, v]) => v === null || typeof v !== "object").map(([k, v]) => {
      const row = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span");
      row.className = "row"; a.textContent = k; b.textContent = v; row.append(a, b); return row;
    }));
  } catch (e) {
    const er = document.createElement("div"); er.className = "err"; er.textContent = "Unreachable: " + e.message;
    rows.replaceChildren(er);
  }
}
function restartStatus() {
  clearInterval(statusTimer); pollStatus();
  if (cfg.statusUrl) statusTimer = setInterval(pollStatus, cfg.statusEvery * 1000);
}

// ---------- Wallpaper Engine bridge ----------
const weColor = v => { const [r, g, b] = v.split(" ").map(Number); return new THREE.Color(r, g, b); };
const css = c => `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`;
window.wallpaperPropertyListener = {
  applyUserProperties(p) {
    let env = false;
    if (p.schemecolor) { cfg.main.copy(weColor(p.schemecolor.value)); glowA.color.copy(cfg.main); env = true; }
    if (p.accentcolor) { cfg.accent.copy(weColor(p.accentcolor.value)); glowB.color.copy(cfg.accent); env = true; }
    if (env) {
      rebuildEnv();
      document.documentElement.style.setProperty("--main", css(cfg.main));
      document.documentElement.style.setProperty("--accent", css(cfg.accent));
    }
    if (p.botname) $("name").textContent = p.botname.value;
    if (p.tagline) $("tagline").textContent = p.tagline.value;
    if (p.showtitle) $("title").style.display = p.showtitle.value ? "" : "none";
    if (p.showclock) { cfg.clock = p.showclock.value; $("clock").style.display = cfg.clock ? "" : "none"; }
    if (p.use24h) { cfg.h24 = p.use24h.value; tick(); }
    if (p.particles) { cfg.dust = p.particles.value; buildDust(); }
    if (p.spin) cfg.spin = p.spin.value;
    if (p.bloom) cfg.bloom = p.bloom.value;
    if (p.parallax) cfg.parallax = p.parallax.value;
    if (p.beam) cfg.beam = p.beam.value;
    if (p.audioreact) cfg.audio = p.audioreact.value;
    if (p.quality) { cfg.quality = Number(p.quality.value); resize(); }
    if (p.statusinterval) cfg.statusEvery = p.statusinterval.value;
    if (p.statusurl) cfg.statusUrl = p.statusurl.value.trim();
    if (p.statusurl || p.statusinterval) restartStatus();
  },
  applyGeneralProperties(p) { if (p.fps !== undefined) cfg.fps = p.fps; },
};

resize(); tick(); setInterval(tick, 1000);
requestAnimationFrame(frame);
