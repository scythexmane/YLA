/* YLA PROJECT — 3D stage.
   A plain three.js port of the two-figure scene from voyc.ai (used with permission).
   The shaders, uniforms, camera, layout maths and motion constants are copied from
   the original; only the React wrapper is replaced by this small runtime.
   See README.md > "3D stage". */
import {
  WebGLRenderer, Scene, PerspectiveCamera, ShaderMaterial, Color, Vector2, Vector3, Euler,
  Quaternion, Matrix4, Box3, Mesh, PlaneGeometry, Group, AnimationMixer, MathUtils,
  GLTFLoader, DRACOLoader, cloneSkinned
} from './vendor/three/three.bundle.min.js';

const MODEL_URL = 'models/human_v5.lite.glb';
const DRACO_PATH = 'vendor/draco/';

const FRAGMENT = `// uniforms are declared in the order the pipeline below applies them
uniform vec3 uColor;
uniform vec3 uColorLight;
uniform vec3 uLightDir;
uniform vec3 uWarm;
uniform vec3 uFaceAnchor;
uniform float uFaceRadius;
uniform float uFaceStrength;
uniform vec3 uHandAnchor;
uniform float uHandRadius;
uniform float uHandStrength;
uniform vec3 uRim;
uniform float uRimPower;
uniform float uRimStrength;
uniform vec3 uDotColor;
uniform float uDotStrength;
uniform float uDotPitch;
uniform float uDotScale;
uniform float uDotAngle;
uniform float uDotSoftness;
uniform float uDotLow;
uniform float uDotHigh;
// the backdrop's stand-in for the window above: a flat field has no lit to read
uniform float uBackdropInk;
uniform float uDotSizeVar;
uniform float uDotFade;
uniform float uDotBlur;
uniform float uDotBlurFade;
uniform float uPixelRatio;
uniform float uUnitPx;
uniform float uTime;
uniform vec3 uWaveDir;
uniform float uWaveScale;
uniform float uWaveSpeed;
uniform float uWaveAmp;
uniform float uWaveSharp;
uniform vec3 uFlowDir;
uniform float uFlowScale;
uniform float uFlowSpeed;
uniform float uFlowAmp;
uniform float uMotionAdd;
uniform vec2 uMouse;
uniform float uMouseRadius;
uniform float uMouseSwell;
uniform float uMouseInk;
uniform float uRippleFreq;
uniform float uRippleSpeed;
// written by the frame, off the cursor's speed
uniform float uMouseBoost;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

// cheap 3d value noise, no sin call: the field FLOW drifts through
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}

// a zeroed direction would normalize to NaN
vec3 unit(vec3 v) {
  return normalize(v + vec3(0.0, 1e-6, 0.0));
}

// the backdrop has no outline to soften toward, and only the cursor uncovers it
#ifdef BACKDROP
  #undef DOT_BLUR
  #undef WAVE
  #undef FLOW
#endif

void main() {
  #ifdef BACKDROP
  // no body: the dots alone, with the page showing between them
  vec3 col = uDotColor;
  float alpha = 0.0;
  #else
  vec3 n = normalize(vWorldNormal);
  vec3 v = normalize(cameraPosition - vWorldPos);

  // two-tone ramp
  float up = dot(n, unit(uLightDir)) * 0.5 + 0.5;
  vec3 col = mix(uColor, uColorLight, smoothstep(0.0, 1.0, up));

  // model space, so the glows stay welded on under any transform
  float face = 1.0 - smoothstep(0.0, uFaceRadius, distance(vLocalPos, uFaceAnchor));
  float hand = 1.0 - smoothstep(0.0, uHandRadius, distance(vLocalPos, uHandAnchor));
  col = mix(col, uWarm,
            clamp(face * uFaceStrength + hand * uHandStrength, 0.0, 1.0));

  // a milky rim; DOT_BLUR reads the same fresnel for its distance to the outline
  float fres = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  col = mix(col, uRim, pow(fres, uRimPower) * uRimStrength);

  float alpha = 1.0;
  #endif

  #ifdef DOTS
    #ifdef BACKDROP
      float ink = uBackdropInk;
    #else
      // uWarm is saturated, so channel max reads "lit" better than luma would
      float lit = max(max(col.r, col.g), col.b);
      float ink = 1.0 - smoothstep(uDotLow, uDotHigh, lit);
    #endif

    #if defined(WAVE) || defined(FLOW)
      float motion = 0.0;

      #ifdef WAVE
        // phase is in cycles; uWaveSharp bends the sine toward a narrow band
        float phase = dot(vWorldPos, unit(uWaveDir)) * uWaveScale
                    - uTime * uWaveSpeed;
        float crest = sin(phase * 6.2831853);
        motion += sign(crest) * pow(abs(crest), uWaveSharp) * uWaveAmp;
      #endif

      #ifdef FLOW
        // minus, so the blobs drift toward +uFlowDir instead of away from it
        float blob = noise(vWorldPos * uFlowScale
                         - unit(uFlowDir) * uTime * uFlowSpeed);
        motion += (blob - 0.5) * 2.0 * uFlowAmp;
      #endif

      // 0 leaves the clean face and rim clean, 1 lets motion draw dots there
      ink = clamp(mix(ink * (1.0 + motion), ink + motion, uMotionAdd), 0.0, 1.0);
    #endif

    #ifdef MOUSE
      // radius in world units like the pitch, so the aura holds its size
      float reach = distance(gl_FragCoord.xy / uPixelRatio, uMouse)
                  / max(uMouseRadius * uUnitPx, 1e-4);
      float aura = 1.0 - smoothstep(0.0, 1.0, reach);

      #ifdef RIPPLE
        // rings out of the cursor: the drive moves, never the grid
        aura *= sin((reach - uTime * uRippleSpeed) * uRippleFreq * 6.2831853);
      #endif

      aura *= uMouseBoost;
      // on the backdrop this is the whole reveal: it has no other ink
      ink = clamp(ink + aura * uMouseInk, 0.0, 1.0);
    #endif

    // world units, so the grid holds its size against the figures everywhere
    float pitch = uDotPitch * uUnitPx;
    float a = radians(uDotAngle);
    vec2 grid = mat2(cos(a), sin(a), -sin(a), cos(a))
              * gl_FragCoord.xy / (uPixelRatio * pitch);

    float dist = length(fract(grid) - 0.5) * pitch;

    float radius = pitch * 0.5 * uDotScale * mix(1.0, ink, uDotSizeVar);
    #ifdef MOUSE
      // a negative radius falls out of the clamp below as no dot at all
      radius *= 1.0 + aura * uMouseSwell;
    #endif
    // derived, not fwidth(dist): dist jumps at every cell edge
    float aa = max(uDotSoftness, 0.01) / uPixelRatio;
    #ifdef DOT_BLUR
      // css px to the outline, extrapolated along fres' own screen gradient
      float rim = (1.0 - fres) / max(fwidth(fres), 1e-4) / uPixelRatio;
      float blur = uDotBlur > 0.0
                 ? 1.0 - clamp(rim / (uDotBlur * pitch), 0.0, 1.0)
                 : 0.0;
      // a growing kernel: the dot's edge widens toward a whole cell
      aa = mix(aa, pitch * 0.5, blur);
      // what the pattern averages to once blurred flat
      float r = max(radius, 0.0);
      float tone = min(3.1415927 * r * r / (pitch * pitch), 1.0);
    #endif
    // the clamp fades a dot out once it is thinner than its own edge
    float mask = (1.0 - smoothstep(radius - aa, radius + aa, dist))
               * clamp(radius / aa, 0.0, 1.0);

    #ifdef DOT_BLUR
      // the pattern settles on its own tone, which then fades into the body
      mask = mix(mask, tone, blur) * (1.0 - blur * uDotBlurFade);
    #endif

    #ifdef BACKDROP
      // ink is the reveal, so no uDotFade below 1 can show it at rest
      alpha = mask * uDotStrength * ink;
    #else
      col = mix(col, uDotColor, mask * uDotStrength * mix(1.0, ink, uDotFade));
    #endif
  #endif

  gl_FragColor = vec4(col, alpha);
}
`;

const VERTEX = `// three defines USE_SKINNING and binds the bones itself for a SkinnedMesh
#include <skinning_pars_vertex>

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  #include <skinbase_vertex>
  vec3 objectNormal = normal;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>

  vec4 worldPos = modelMatrix * vec4(transformed, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
  // bind pose, not skinned: the warm glows ride the hand as it moves
  vLocalPos = position;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

/* ---------- material (values as shipped by the original) ---------- */
const DEFINES = { DOTS: true, WAVE: false, FLOW: true, MOUSE: true, RIPPLE: false, DOT_BLUR: true };
const U = v => ({ value: v });
const BASE = {
  uColor: U(new Color('#E6E6EF')), uColorLight: U(new Color('#DFDDF2')), uLightDir: U(new Vector3(0, 1, 1)),
  uWarm: U(new Color('#FFCEB6')),
  uFaceAnchor: U(new Vector3(-.0125, 1.4506, .2031)), uFaceRadius: U(.18), uFaceStrength: U(1),
  uHandAnchor: U(new Vector3(.1075, 1.1506, .2631)), uHandRadius: U(.325), uHandStrength: U(1.5),
  uRim: U(new Color('#FFFFFF')), uRimPower: U(2.5), uRimStrength: U(.6),
  uDotColor: U(new Color('#FFFFFF')), uDotStrength: U(1), uDotPitch: U(.0035316), uDotScale: U(.437),
  uDotAngle: U(30), uDotSoftness: U(.25), uDotLow: U(.8), uDotHigh: U(1), uBackdropInk: U(0),
  uDotSizeVar: U(0), uDotFade: U(1), uDotBlur: U(0), uDotBlurFade: U(1),
  uPixelRatio: U(1), uUnitPx: U(1), uTime: U(0),
  uWaveDir: U(new Vector3(0, 1, 0)), uWaveScale: U(3.52), uWaveSpeed: U(.15), uWaveAmp: U(.6), uWaveSharp: U(1),
  uFlowDir: U(new Vector3(.4, 1, .7)), uFlowScale: U(10), uFlowSpeed: U(1.5), uFlowAmp: U(1), uMotionAdd: U(0),
  uMouse: U(new Vector2(-1e4, -1e4)), uMouseRadius: U(.5), uMouseSwell: U(.5), uMouseInk: U(.2),
  uRippleFreq: U(1), uRippleSpeed: U(0), uMouseBoost: U(1)
};
const FOOTER = {
  uColor: U(new Color('#6D6D6D')), uColorLight: U(new Color('#6D6D6D')), uWarm: U(new Color('#787878')),
  uRim: U(new Color('#6D6D6D')), uDotColor: U(new Color('#ADADAD')), uDotStrength: U(.6),
  uDotPitch: U(.0035316), uDotLow: U(.15), uDotHigh: U(.19), uDotBlur: U(4), uDotBlurFade: U(1)
};
const BACKDROP = { uDotColor: U(new Color('#000000')), uDotStrength: U(.3), uBackdropInk: U(0), uDotScale: U(1), uDotSizeVar: U(1), uMouseSwell: U(1.75) };
const BACKDROP_FOOTER = { uDotColor: U(new Color('#FFFFFF')), uDotStrength: U(.3), uBackdropInk: U(0), uDotScale: U(1), uDotSizeVar: U(1), uMouseSwell: U(1.75) };

const bodyMaterial = (over = {}) => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: true, defines: DEFINES, uniforms: { ...BASE, ...over } });
const backdropMaterial = over => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, defines: { ...DEFINES, BACKDROP: true }, uniforms: { ...BASE, ...over } });

/* ---------- camera, layout and motion constants ---------- */
const CAMERA = { fov: 35, position: [0, -.1, 1.16], near: .1, far: 1e3 };
const POINTER = { sway: .05, tilt: 0, mirror: false, pivot: 1, damping: 2.2, lag: 1, speedBoost: 0 };
const LAYOUT = { offset: .06, y: -.1, z: 0, scale: 1, rotationL: -.61, rotationR: -.35, mobile: { offset: .1, rotationL: -.61, rotationR: -.35, y: -.1, scale: 1 } };
const CLIP_WEIGHT = .35, HOLD = -1.6, EASE_IN = .8, NODS = [2.4, 6.9], NOD_DEG = 2, BREATH = 4.5;
const drift = (e, t) => Math.sin(.37 * e + t) + .6 * Math.sin(.61 * e + 1.7 * t);
const easeIn = e => e < EASE_IN ? Math.max(e, 0) ** 2 / (2 * EASE_IN) : e - EASE_IN / 2;
const _v = new Vector3(), _e = new Euler(), _q = new Quaternion();

/* how far out a figure must stand so its nearest point clears the copy block */
function clearance(verts, turn, side, { copyHalf, scale, y, z, camera }) {
  const a = Math.PI * turn, cos = Math.cos(a), sin = Math.sin(a);
  const d = camera.position.length(), h = -camera.position.y / d, f = -camera.position.z / d;
  let best = -Infinity;
  for (let i = 0; i < verts.length; i += 3) {
    const x = verts[i], zz = side * verts[i + 2];
    const m = scale * (x * cos + zz * sin);
    const g = copyHalf * (1 + ((y + scale * verts[i + 1]) * h + (z + scale * (zz * cos - x * sin)) * f) / d) - side * m;
    if (g > best) best = g;
  }
  return best;
}

/* bind-pose vertices of the whole model, centred on its box */
function bindVerts(root) {
  const out = [], m = new Matrix4(), p = new Vector3();
  root.traverse(o => {
    if (!o.isMesh) return;
    m.identity();
    let a = o;
    while (a && a !== root) { a.updateMatrix(); m.premultiply(a.matrix); a = a.parent; }
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(m); out.push(p.x, p.y, p.z); }
  });
  const arr = new Float32Array(out), c = new Box3().setFromArray(arr).getCenter(new Vector3());
  for (let i = 0; i < arr.length; i += 3) { arr[i] -= c.x; arr[i + 1] -= c.y; arr[i + 2] -= c.z; }
  return arr;
}

/* ---------- model: loaded once, shared by every stage ---------- */
let modelPromise = null;
function loadModel() {
  if (modelPromise) return modelPromise;
  modelPromise = new Promise((resolve, reject) => {
    const draco = new DRACOLoader(); draco.setDecoderPath(DRACO_PATH);
    const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    loader.load(MODEL_URL, g => { resolve({ scene: g.scene, clip: g.animations[0], verts: bindVerts(g.scene) }); draco.dispose(); }, undefined, reject);
  });
  modelPromise.catch(() => { modelPromise = null; });
  return modelPromise;
}

function makeFigure(model, material, turn) {
  const scene = cloneSkinned(model.scene);
  scene.traverse(o => { if (o.isMesh) { o.material = material; o.frustumCulled = false; } });
  scene.updateMatrixWorld(true);
  const centre = new Box3().setFromObject(scene).getCenter(new Vector3()).multiplyScalar(-1);
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(model.clip).play().setEffectiveWeight(CLIP_WEIGHT);
  const bone = n => { const b = scene.getObjectByName(n); return b ? { bone: b, rest: b.quaternion.clone() } : null; };
  const bones = { chest: bone('spine3'), shoulderL: bone('l_shoulder'), shoulderR: bone('r_shoulder'), neck: bone('neck1'), head: bone('head') };
  const inner = new Group(); inner.position.copy(centre); inner.add(scene);
  const body = new Group(); body.add(inner);       /* placed, turned and scaled */
  const sway = new Group(); sway.add(body);        /* follows the pointer */
  const duration = model.clip.duration;
  function update(elapsed, still) {
    const t = duration + EASE_IN / 2 + HOLD, r = elapsed + turn * t, n = r % (2 * t);
    mixer.setTime(still ? 0 : Math.min(easeIn(n), duration));
    const k = still ? 0 : MathUtils.DEG2RAD;
    const set = (name, x, y, z) => { const b = bones[name]; if (b) b.bone.quaternion.copy(b.rest).multiply(_q.setFromEuler(_e.set(x * k, y * k, z * k))); };
    const c = Math.sin(2 * Math.PI * r / BREATH);
    set('chest', -.5 * c, 0, 0); set('shoulderL', 0, 0, .5 * c); set('shoulderR', 0, 0, -.5 * c);
    set('neck', 1.2 * drift(r, 0), 1.8 * drift(r, 2.1), drift(r, 4.3));
    const f = easeIn((n + t) % (2 * t));
    set('head', NOD_DEG * NODS.reduce((a, at) => a + Math.sin(Math.PI * MathUtils.clamp(f - at, 0, 1)) ** 2, 0), 0, 0);
  }
  return { sway, body, update };
}

/* ---------- one stage per [data-stage] host ---------- */
const stages = new Map();
const pointer = { cx: -1e4, cy: -1e4, moved: 0 };
const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const variantOf = host => (host.dataset.stage === 'footer' || document.documentElement.getAttribute('data-theme') === 'dark') ? 'footer' : 'hero';

function createStage(key, host) {
  const variant = variantOf(host);
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) { host.classList.add('stageFailed'); return null; }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
  camera.position.set(...CAMERA.position); camera.lookAt(0, 0, 0);
  const material = variant === 'footer' ? bodyMaterial(FOOTER) : bodyMaterial();
  const backMat = variant === 'footer' ? backdropMaterial({ ...FOOTER, ...BACKDROP_FOOTER }) : backdropMaterial(BACKDROP);
  const backdrop = new Mesh(new PlaneGeometry(), backMat); backdrop.renderOrder = -1; backdrop.frustumCulled = false; scene.add(backdrop);

  const st = {
    key, host, variant, renderer, canvas, scene, camera, material, backMat, backdrop,
    left: null, right: null, verts: null, raf: 0, visible: true, dead: false,
    size: { w: 1, h: 1, dpr: 1 }, view: { w: 1, h: 1, factor: 1, aspect: 1 }, copyW: 0,
    eo: .22, el: .22, y: LAYOUT.y, z: LAYOUT.z,
    damp: { lx: 0, ly: 0, rx: 0, ry: 0, speed: 0 }, start: performance.now(), last: performance.now(),
    cap: window.matchMedia('(pointer: coarse)').matches ? 1.5 : 1.25, slow: 0
  };

  st.attach = h => {
    st.host = h; h.appendChild(canvas);
    st.ro && st.ro.disconnect(); st.io && st.io.disconnect(); st.cro && st.cro.disconnect();
    st.ro = new ResizeObserver(() => st.resize()); st.ro.observe(h);
    st.io = new IntersectionObserver(es => { st.visible = es[0].isIntersecting; if (st.visible) st.kick(); }, { rootMargin: '120px' });
    st.io.observe(h);
    const copy = h.dataset.stageCopy && document.querySelector(h.dataset.stageCopy);
    st.copyW = 0;
    if (copy) { st.cro = new ResizeObserver(([e]) => { st.copyW = e.contentRect.width; st.layout(); }); st.cro.observe(copy); }
    if (st.left) h.classList.add('stageReady');
    st.resize();
  };

  st.resize = () => {
    const r = st.host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, st.cap);
    st.size = { w, h, dpr };
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    canvas.style.width = '100%'; canvas.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const dist = camera.position.length();
    const vh = 2 * Math.tan(MathUtils.degToRad(camera.fov) / 2) * dist, vw = vh * (w / h);
    st.view = { w: vw, h: vh, factor: w / vw, aspect: w / h };
    backdrop.scale.set(1.5 * vw, 1.5 * vh, 1);
    st.layout(); st.kick();
  };

  st.layout = () => {
    const { view } = st, q = MathUtils.smoothstep(view.aspect, .5, 1.3), mix = (a, b) => MathUtils.lerp(a, b, q);
    const offset = mix(LAYOUT.mobile.offset, LAYOUT.offset), rotL = mix(LAYOUT.mobile.rotationL, LAYOUT.rotationL), rotR = mix(LAYOUT.mobile.rotationR, LAYOUT.rotationR);
    const y = mix(LAYOUT.mobile.y, LAYOUT.y), scale = mix(LAYOUT.mobile.scale, LAYOUT.scale), z = LAYOUT.z;
    const footer = st.host.dataset.stage === 'footer';
    if (!st.verts || (!st.copyW && !footer)) { st.eo = .22; st.el = .22; }
    else {
      const o = { copyHalf: (st.copyW || Math.min(480, view.w * view.factor - 32)) / 2 / view.factor, scale, y, z, camera };
      st.eo = clearance(st.verts, rotL, -1, o) - offset; st.el = clearance(st.verts, rotR, 1, o) - offset;
    }
    st.y = y; st.z = z;
    if (st.left) { st.left.body.position.set(-st.eo, y, z); st.left.body.rotation.y = Math.PI * rotL; st.left.body.scale.set(scale, scale, -scale); }
    if (st.right) { st.right.body.position.set(st.el, y, z); st.right.body.rotation.y = Math.PI * rotR; st.right.body.scale.setScalar(scale); }
  };

  st.frame = now => {
    st.raf = 0;
    if (st.dead || !st.visible || !st.canvas.isConnected || document.hidden || st.host.closest('footer.parked')) return;
    if (window.YLA_TIER === 'lite') {             /* 30 fps at 1x on modest hardware */
      if (st.cap > 1) { st.cap = 1; st.resize(); }
      if (now - (st.drawn || 0) < 31) { st.kick(); return; }
      st.drawn = now;
    }
    const dt = Math.min((now - st.last) / 1000, .1); st.last = now;
    const elapsed = (now - st.start) / 1000, still = reduced();
    /* shared uniforms are written per stage, right before it draws */
    BASE.uTime.value = elapsed; BASE.uPixelRatio.value = st.size.dpr; BASE.uUnitPx.value = st.view.factor;
    const r = st.canvas.getBoundingClientRect();
    const mx = pointer.cx - r.left, my = r.height - (pointer.cy - r.top);
    BASE.uMouse.value.set(mx, my);
    const nx = mx / r.width * 2 - 1, ny = my / r.height * 2 - 1;
    const d = st.damp, P = POINTER;
    const sp = pointer.moved / Math.max(dt, 1e-4) / 2500; pointer.moved = 0;
    d.speed = MathUtils.damp(d.speed, Math.min(sp, 1), 4, dt);
    BASE.uMouseBoost.value = 1 + d.speed * P.speedBoost;
    const on = still || pointer.cx < -1e3 ? 0 : 1;
    d.lx = MathUtils.damp(d.lx, nx * on, P.damping, dt); d.ly = MathUtils.damp(d.ly, ny * on, P.damping, dt);
    d.rx = MathUtils.damp(d.rx, nx * on, P.damping * P.lag, dt); d.ry = MathUtils.damp(d.ry, ny * on, P.damping * P.lag, dt);
    const pivot = (g, x) => g.position.set(x, st.y, st.z).applyEuler(g.rotation).sub(_v.set(x, st.y, st.z)).multiplyScalar(-P.pivot);
    if (st.left) { st.left.sway.rotation.y = Math.PI * P.sway * d.lx; st.left.sway.rotation.x = Math.PI * P.tilt * d.ly; pivot(st.left.sway, -st.eo); st.left.update(elapsed, still); }
    if (st.right) { st.right.sway.rotation.y = Math.PI * P.sway * (P.mirror ? -1 : 1) * d.rx; st.right.sway.rotation.x = Math.PI * P.tilt * d.ry; pivot(st.right.sway, st.el); st.right.update(elapsed, still); }
    renderer.render(scene, camera);
    /* slow devices: drop the pixel ratio once instead of stuttering */
    if (dt > .028 && st.cap > 1) { if (++st.slow > 24) { st.cap = 1; st.slow = 0; st.resize(); } } else if (st.slow > 0) st.slow--;
    st.kick();
  };
  st.kick = () => { if (!st.raf && !st.dead) { st.last = performance.now(); st.raf = requestAnimationFrame(st.frame); } };

  st.destroy = () => {
    st.dead = true; cancelAnimationFrame(st.raf);
    st.ro && st.ro.disconnect(); st.io && st.io.disconnect(); st.cro && st.cro.disconnect();
    st.host.classList.remove('stageReady');
    material.dispose(); backMat.dispose(); backdrop.geometry.dispose();
    renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
    canvas.remove(); stages.delete(key);
  };

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (st.dead) return; st.host.classList.remove('stageReady'); st.host.classList.add('stageFailed'); });
  canvas.addEventListener('webglcontextrestored', () => { if (st.dead) return; st.host.classList.remove('stageFailed'); if (st.left) st.host.classList.add('stageReady'); st.kick(); });

  st.attach(host);
  loadModel().then(model => {
    if (st.dead) return;
    st.verts = model.verts;
    st.left = makeFigure(model, material, 0); st.right = makeFigure(model, material, 1);
    scene.add(st.left.sway, st.right.sway);
    st.layout(); st.host.classList.add('stageReady'); st.kick();
  }).catch(() => { st.host.classList.add('stageFailed'); });
  stages.set(key, st);
  return st;
}

function mount() {
  if (window.YLA_TIER === 'static') {            /* no WebGL at all: one still picture in the hero */
    const host = document.querySelector('#landing [data-stage="hero"]');
    if (host && !host.querySelector('.heroPoster')) {
      const img = document.createElement('img');
      img.className = 'heroPoster'; img.src = 'img/hero-poster.webp'; img.alt = '';
      host.appendChild(img); host.classList.add('stageReady');
    }
    return;
  }
  const hosts = document.querySelectorAll('[data-stage]');
  const seen = new Set();
  hosts.forEach(host => {
    const key = host.dataset.stage; seen.add(key);
    let st = stages.get(key);
    if (st && st.variant !== variantOf(host)) { st.destroy(); st = null; }
    if (!st) { createStage(key, host); return; }
    if (st.host !== host || !st.canvas.isConnected) st.attach(host); else st.kick();
  });
  /* a page without the host (member area): release the context */
  stages.forEach((st, key) => { if (!seen.has(key)) st.destroy(); });
  onScroll();
}

function onScroll() {
  const y = window.scrollY || 0;
  const top = document.querySelector('#landing .top');
  if (top) top.classList.toggle('scrolled', y > 24);
  const foot = document.querySelector('#landing footer');
  /* a pinned footer sits under the last panel: its visible top edge is that panel's bottom */
  const edge = !foot ? 1e9 : foot.classList.contains('stackFooter') && foot.previousElementSibling ? foot.previousElementSibling.getBoundingClientRect().bottom : foot.getBoundingClientRect().top;
  if (top) top.classList.toggle('inv', edge < 40 && !top.classList.contains('open'));
  /* write only on the one element that reads it, and only while the hero is on screen */
  const stream = y < window.innerHeight * 1.5 && document.querySelector('.heroStream');
  if (stream) stream.style.setProperty('--parallax', (reduced() ? 0 : Math.min(y, 1400) * .08).toFixed(1) + 'px');
}

window.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  if (pointer.cx > -1e3) pointer.moved += Math.hypot(e.clientX - pointer.cx, e.clientY - pointer.cy);
  pointer.cx = e.clientX; pointer.cy = e.clientY;
}, { passive: true });
let scrollQueued = false;
window.addEventListener('scroll', () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; onScroll(); });
}, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) stages.forEach(s => s.kick()); });
window.addEventListener('yla:render', () => mount());

window.addEventListener('yla:static', () => { stages.forEach(s => s.destroy()); mount(); });
window.YLA_STAGE = { mount, stop: () => stages.forEach(s => s.destroy()), wake: () => stages.forEach(s => s.kick()) };
mount();
