// Real 3D airliner models (CC-BY, see CREDITS.md) repainted at runtime with the player's livery.
// Models are normalised offline: nose -X, tail +X, up +Y, ground at y=0, real length in metres.
(function () {
  const U = BY.U, M = BY.M;
  const T3 = window.THREE;
  if (!T3 || !T3.GLTFLoader) { BY.P3 = BY.P3PROC; return; }
  if (T3.ColorManagement) T3.ColorManagement.legacyMode = false;

  const MAP = {
    AT76: 'ATR72', DH8D: 'Q400', CRJ9: 'CRJ200', E175: 'E175', E295: 'E175', BCS3: 'A220', B712: 'CRJ200',
    A320: 'A320neo', A20N: 'A320neo', A21N: 'A321neo', A21X: 'A321neo', B738: 'B738', B38M: 'B38M', B752: 'B752', B763: 'B763',
    A333: 'A330', A339: 'A330', A346: 'A340', B789: 'B789', B78X: 'B789', A359: 'A359', A35K: 'A35K',
    B77W: 'B777', B779: 'B777', MD11: 'DC10', B744: 'B748', B748: 'B748', A388: 'A380',
  };
  const STRETCH = { CRJ9: 1, E295: 1, B712: 1, A333: 1, A339: 1, A346: 1, B78X: 1, B779: 1, MD11: 1, B744: 1 };
  const P3 = { cache: {}, models: {}, pending: {}, mounts: [] };
  // Real fuselage height (m) of each model's base aircraft.
  const FUS_D = { ATR72: 2.57, Q400: 2.7, CRJ200: 2.69, E175: 3.0, A220: 3.7, A320neo: 3.95, A321neo: 3.95, B738: 3.76, B38M: 3.76, B752: 3.76, B763: 5.03,
    A330: 5.64, A340: 5.64, B789: 5.77, A359: 5.96, A35K: 5.96, B777: 6.19, DC10: 6.02, B748: 6.5, A380: 8.4 };
  // Measure the fuselage tube from every vertex in the section just aft of the wing (no wings, engines or gear there).
  const FUS_FIX = { A330: [1.3, 6.94] };
  function measure(scene, meta, name) {
    scene.updateMatrixWorld(true);
    const L = meta.length, D = FUS_D[name] || 4, v = new T3.Vector3();
    const collect = (fn) => { const out = []; scene.traverse((o) => {
      if (!o.isMesh) return; const pos = o.geometry.attributes.position; if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 60000));
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); const r = fn(v); if (r !== undefined) out.push(r); }
    }); return out; };
    // 1. Centre line: z-midpoint of the forward fuselage (cockpit to wing has nothing but fuselage).
    const zs = collect((p) => (p.x > -L * 0.36 && p.x < -L * 0.2 && p.y > 0.4 ? p.z : undefined)).sort((a, b) => a - b);
    if (zs.length > 50) {
      const zc = (zs[Math.floor(zs.length * 0.01)] + zs[Math.floor(zs.length * 0.99)]) / 2;
      if (Math.abs(zc) > 0.05) { scene.children.forEach((c) => (c.position.z -= zc)); scene.updateMatrixWorld(true); }
      meta.zShift = zc;
    }
    // 2. Fuselage top & bottom from the skin in that section.
    const ys = collect((p) => (p.x > -L * 0.33 && p.x < -L * 0.17 && Math.abs(p.z) < D * 0.55 ? p.y : undefined)).sort((a, b) => a - b);
    if (ys.length > 50) {
      const bot = ys[Math.floor(ys.length * 0.002)], top = ys[Math.floor(ys.length * 0.998)];
      if (top - bot > D * 0.8 && top - bot < D * 1.3) { meta.fusBottom = bot; meta.fusTop = top; return; }
    }
    meta.fusTop = meta.fusBottom + D;
  }
  function applyFix(meta, name) { if (FUS_FIX[name]) { meta.fusBottom = FUS_FIX[name][0]; meta.fusTop = FUS_FIX[name][1]; } }
  const loader = new T3.GLTFLoader();
  if (window.MeshoptDecoder) loader.setMeshoptDecoder(window.MeshoptDecoder);
  const base = (document.currentScript && document.currentScript.src.replace(/js\/fleet3d\.js.*$/, '')) || '';
  function loadModel(name) {
    if (P3.models[name]) return Promise.resolve(P3.models[name]);
    if (P3.pending[name]) return P3.pending[name];
    P3.pending[name] = Promise.all([
      (window.MeshoptDecoder ? window.MeshoptDecoder.ready : Promise.resolve()),
      fetch(`${base}models/${name}.json`).then((r) => r.json()),
    ]).then(([, meta]) => new Promise((res, rej) => loader.load(`${base}models/${name}.glb`, (g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
      measure(g.scene, meta, name); applyFix(meta, name);
      P3.models[name] = { scene: g.scene, meta };
      res(P3.models[name]);
    }, undefined, rej))).catch((e) => { console.warn('model load failed', name, e); P3.models[name] = null; throw e; });
    return P3.pending[name];
  }
  P3.preload = (typeIds) => typeIds.forEach((id) => MAP[id] && loadModel(MAP[id]).catch(() => {}));

  // ---------- Livery textures ----------
  function textCanvas(text, color, w = 2048, h = 256, font = '700 170px "Space Grotesk", "Inter", sans-serif') {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.clearRect(0, 0, w, h); x.font = font; x.fillStyle = color; x.textBaseline = 'middle';
    let tw = x.measureText(text).width; const sc = Math.min(1, (w * 0.96) / tw);
    x.save(); x.translate(w * 0.02, h / 2); x.scale(sc, 1); x.fillText(text, 0, 0); x.restore();
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function logoCanvas(code, color) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.font = '700 300px "Space Grotesk", "Inter", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color;
    x.save(); x.translate(256, 270); x.transform(1, 0, -0.25, 1, 0, 0); x.fillText((code || '').slice(0, 2), 0, 0); x.restore();
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; return t;
  }

  // ---------- Livery shader ----------
  const VERT_HEAD = `uniform mat4 uRootInv;\nvarying vec3 vAirPos;\nvarying vec3 vAirN;\n`;
  const VERT_BODY = `vAirPos = (uRootInv * modelMatrix * vec4(transformed, 1.0)).xyz;\nvAirN = normalize(mat3(uRootInv) * mat3(modelMatrix) * objectNormal);\n`;
  const FRAG_HEAD = `
uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uWing;
uniform float uDebug; uniform float uL; uniform float uBot; uniform float uTop; uniform float uH; uniform float uOld; uniform float uGrime; uniform float uPaint;
uniform sampler2D uTitle; uniform sampler2D uLogo; uniform float uHasTitle;
varying vec3 vAirPos; varying vec3 vAirN;
float lvHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lvNoise(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lvHash(i), lvHash(i + vec3(1,0,0)), f.x), mix(lvHash(i + vec3(0,1,0)), lvHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(lvHash(i + vec3(0,0,1)), lvHash(i + vec3(1,0,1)), f.x), mix(lvHash(i + vec3(0,1,1)), lvHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
  const FRAG_BODY = `
{
  vec3 p = vAirPos; vec3 n = normalize(vAirN);
  vec3 orig = diffuseColor.rgb;
  float lum = dot(orig, vec3(0.2126, 0.7152, 0.0722));
  float mx = max(orig.r, max(orig.g, orig.b));
  float sat = (mx - min(orig.r, min(orig.g, orig.b))) / max(mx, 0.001);
  float R = (uTop - uBot) * 0.5; float cy = (uTop + uBot) * 0.5;
  float u = (p.x + uL * 0.5) / uL;
  vec3 col = orig;
  if (uPaint > 0.5) {
    bool below = p.y < uBot * 0.55 && abs(p.z) < R * 1.6;
    bool fin = u > 0.68 && p.y > uTop + 0.08 * R && abs(p.z) < R * 0.45;
    bool onFus = abs(p.z) < R * 1.22 && p.y > uBot * 0.55 && p.y < uTop + 0.3 * R;
    if (below) {
      col = orig;
    } else if (fin) {
      float fh = clamp((p.y - uTop) / max(0.5, uH - uTop), 0.0, 1.0);
      col = uC1;
      if (fh > 0.72 - (u - 0.82) * 2.6) col = uC2;
      vec2 luv = vec2((u - 0.80) / 0.17, (fh - 0.12) / 0.7);
      if (p.z < 0.0) luv.x = 1.0 - luv.x;
      if (luv.x > 0.0 && luv.x < 1.0 && luv.y > 0.0 && luv.y < 1.0) { vec4 lg = texture2D(uLogo, luv); col = mix(col, vec3(1.0), lg.a); }
    } else if (onFus) {
      bool winBand = abs(p.y - (cy + 0.14 * R)) < 0.2 * R && abs(n.y) < 0.6;
      bool cockpit = u < 0.11 && p.y > cy - 0.1 * R;
      if (lum < 0.13 && sat < 0.45 && (winBand || cockpit)) {
        col = orig;
      } else if (orig.b > orig.r * 1.15 && orig.b > 0.2 && sat > 0.1 && sat < 0.55 && (winBand || cockpit) && lum < 0.45) {
        col = orig; // tinted glass
      } else {
        col = vec3(0.93, 0.94, 0.955);
        float bandY = cy - 0.30 * R + R * 1.55 * smoothstep(0.55, 0.9, u) - 0.18 * R * (1.0 - smoothstep(0.02, 0.18, u));
        if (u > 0.035 && p.y < bandY) col = uC1;
        else if (u > 0.05 && p.y < bandY + 0.07 * R) col = uC2;
        if (uHasTitle > 0.5 && abs(n.z) > 0.35) {
          vec2 tuv = vec2((u - 0.13) / 0.36, (p.y - (cy + 0.36 * R)) / (0.34 * R));
          if (p.z < 0.0) tuv.x = 1.0 - tuv.x;
          if (tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) { vec4 tt = texture2D(uTitle, tuv); col = mix(col, tt.rgb, tt.a); }
        }
      }
    } else {
      if (abs(n.y) > 0.78) {
        col = (lum > 0.6 || sat > 0.35) ? uWing : orig;
      } else if (n.x < -0.55 || n.x > 0.7) {
        col = (lum > 0.62 || sat > 0.4) ? uC1 : orig; // fan faces and exhausts keep their metal
      } else {
        col = (lum < 0.5 && sat < 0.25 && p.y < uBot) ? orig : uC1;
      }
    }
  } else {
    float g = dot(orig, vec3(0.3333));
    col = mix(orig, vec3(g), 0.45) * vec3(0.92, 0.9, 0.84);
  }
  if (uDebug > 0.5) {
    float R2 = (uTop - uBot) * 0.5;
    if (p.y < uBot * 0.55 && abs(p.z) < R2 * 1.6) col = vec3(1.0, 0.0, 0.0);
    else if (((p.x + uL * 0.5) / uL) > 0.68 && p.y > uTop + 0.08 * R2 && abs(p.z) < R2 * 0.45) col = vec3(0.0, 1.0, 0.0);
    else if (abs(p.z) < R2 * 1.22 && p.y > uBot * 0.55 && p.y < uTop + 0.3 * R2) col = vec3(0.8);
    else col = vec3(1.0, 0.85, 0.0);
  }
  if (uGrime > 0.01) {
    float nz = lvNoise(p * vec3(0.35, 1.2, 0.35)) * 0.65 + lvNoise(p * 2.7) * 0.35;
    float streak = lvNoise(vec3(p.x * 2.0, p.y * 0.25, p.z * 2.0));
    col *= 1.0 - uGrime * (0.28 * smoothstep(0.35, 0.85, nz) + 0.18 * streak);
    col = mix(col, col * vec3(1.0, 0.93, 0.8), uGrime * 0.5);
  }
  diffuseColor.rgb = col;
}
`;
  function paintScene(root, opts, meta) {
    const C1 = new T3.Color(opts.color || '#1d4ed8'), C2 = new T3.Color(opts.color2 || '#f5c35b');
    const [r1, g1, b1] = U.hexToRgb(opts.color || '#1d4ed8'); const lum1 = (0.2126 * r1 + 0.7152 * g1 + 0.0722 * b1) / 255;
    const titleColor = lum1 > 0.72 ? (opts.color2 || '#333') : (opts.color || '#1d4ed8');
    const paint = !opts.old;
    const shared = {
      uRootInv: { value: new T3.Matrix4() }, uC1: { value: C1 }, uC2: { value: C2 }, uWing: { value: new T3.Color('#cfd4dc') },
      uL: { value: meta.length }, uBot: { value: meta.fusBottom }, uTop: { value: meta.fusTop }, uH: { value: meta.height },
      uOld: { value: opts.old ? 1 : 0 }, uDebug: { value: opts.debug ? 1 : 0 }, uPaint: { value: paint ? 1 : 0 }, uGrime: { value: U.clamp((0.92 - (opts.cond ?? 1)) * 1.2, 0, 0.9) },
      uTitle: { value: paint && opts.name ? textCanvas(opts.name, titleColor) : null }, uHasTitle: { value: paint && opts.name ? 1 : 0 },
      uLogo: { value: paint ? logoCanvas(opts.code, '#ffffff') : null },
    };
    const blank = new T3.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
    if (!shared.uTitle.value) shared.uTitle.value = blank;
    if (!shared.uLogo.value) shared.uLogo.value = blank;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m0) => {
        const m = m0.clone();
        const nm = (m.name || '').toLowerCase();
        if (m.transparent && m.opacity < 0.95) {
          const hsl = {}; m.color.getHSL(hsl);
          if (paint && (m.map || (hsl.s > 0.3 && !/glass|window|wind/.test(nm)) || m.opacity < 0.05)) m.visible = false; // old-airline decals
          return m;
        }
        if (m.transparent && m.map && paint && !/glass|window|wind/.test(nm)) { m.visible = false; return m; } // alpha-textured decals
        if (/beacon|strobe|landing|light|glass|lens/.test(nm)) return m;
        m.roughness = Math.min(m.roughness ?? 0.6, 0.5); m.metalness = Math.min(m.metalness ?? 0, 0.25); m.envMapIntensity = 0.9;
        m.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, shared);
          sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
          sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_BODY);
        };
        m.customProgramCacheKey = () => 'boneyard-livery';
        return m;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    return shared;
  }

  // ---------- Scene / renderer ----------
  let R = null;
  function envFor(r) {
    const pm = new T3.PMREMGenerator(r); const sc = new T3.Scene();
    const geo = new T3.SphereGeometry(50, 32, 16); const cols = []; const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; const c = new T3.Color(); if (y > 0.02) c.setRGB(U.lerp(0.95, 0.45, y), U.lerp(0.97, 0.65, y), U.lerp(1.0, 0.95, y)); else c.setRGB(0.35 + y, 0.33 + y, 0.3 + y); cols.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(cols, 3));
    sc.add(new T3.Mesh(geo, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.BackSide })));
    const sun = new T3.Mesh(new T3.SphereGeometry(5, 16, 8), new T3.MeshBasicMaterial({ color: 0xffffff })); sun.position.set(-25, 30, 20); sc.add(sun);
    const tex = pm.fromScene(sc, 0.02).texture; pm.dispose(); return tex;
  }
  function renderer() {
    if (R) return R;
    const r = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.setPixelRatio(1);
    R = { r, env: envFor(r) }; return R;
  }
  function stage(env) {
    const sc = new T3.Scene(); sc.environment = env;
    sc.add(new T3.HemisphereLight(0xe6efff, 0x4a4136, 0.55));
    const key = new T3.DirectionalLight(0xfff4e6, 2.2); key.position.set(-40, 60, 50); sc.add(key);
    const rim = new T3.DirectionalLight(0xa9c8ff, 0.7); rim.position.set(50, 20, -40); sc.add(rim);
    return sc;
  }
  function shadowPlane(meta) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.6, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const m = new T3.Mesh(new T3.PlaneGeometry(meta.length * 1.1, meta.span * 0.95), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03; return m;
  }
  function instance(type, opts) {
    const name = MAP[type.id]; const mdl = P3.models[name]; if (!mdl) return null;
    const meta = Object.assign({}, mdl.meta);
    const root = mdl.scene.clone(true);
    const k = type.length / meta.length;
    const holder = new T3.Group(); holder.add(root);
    root.scale.set(k, STRETCH[type.id] ? 1 : k, STRETCH[type.id] ? 1 : k);
    root.updateMatrixWorld(true);
    const shared = paintScene(root, opts, meta);
    const syncRoot = () => { root.updateMatrixWorld(true); shared.uRootInv.value.copy(root.matrixWorld).invert(); };
    const dims = { L: type.length, span: meta.span * (STRETCH[type.id] ? 1 : k), H: meta.height * (STRETCH[type.id] ? 1 : k) };
    return { holder, root, shared, syncRoot, dims, meta };
  }
  function cameraFor(dims, view, aspect) {
    const { L, span, H } = dims;
    if (view === 'side') {
      const cam = new T3.PerspectiveCamera(14, aspect, 1, 4000);
      const d = (L * 0.56) / Math.tan(T3.MathUtils.degToRad(14) / 2) / aspect;
      cam.position.set(0, H * 0.32, d); cam.lookAt(0, H * 0.32, 0); return cam;
    }
    const cam = new T3.PerspectiveCamera(24, aspect, 1, 4000);
    const Rr = Math.max(L, span) * 1.32;
    cam.position.set(-Rr * 0.62, Rr * 0.3, Rr * 0.74); cam.lookAt(L * 0.02, H * 0.18, 0); return cam;
  }
  function disposeTree(o) { o.traverse((m) => { if (m.isMesh) { const mats = Array.isArray(m.material) ? m.material : [m.material]; mats.forEach((x) => x.dispose()); } }); }

  // ---------- Static images (cached) ----------
  const notify = U.uid ? (() => { let t = 0; return () => { clearTimeout(t); t = setTimeout(() => { if (BY.UI && BY.UI.panel) BY.UI.render(); if (BY.UI) BY.UI.renderCard(); }, 60); }; })() : () => {};
  P3.image = function (type, o = {}, view = 'hero', w = 1200, h = 560) {
    const key = [type.id, o.color, o.color2, o.name, o.code, !!o.old, Math.round((o.cond ?? 1) * 10), view, w, h].join('|');
    if (P3.cache[key]) return P3.cache[key];
    const name = MAP[type.id];
    if (!name || P3.models[name] === null) return BY.P3PROC ? BY.P3PROC.image(type, o, view, w, h) : null;
    if (!P3.models[name]) { loadModel(name).then(notify).catch(() => {}); return BY.P3PROC ? BY.P3PROC.image(type, o, view, w, h) : null; }
    try {
      const { r, env } = renderer();
      r.setSize(w, h, false); r.setClearColor(0x000000, 0);
      const inst = instance(type, o); const sc = stage(env);
      sc.add(inst.holder); if (view !== 'side') sc.add(shadowPlane(inst.meta));
      inst.syncRoot();
      r.render(sc, cameraFor(inst.dims, view, w / h));
      const url = r.domElement.toDataURL('image/png');
      disposeTree(inst.holder);
      P3.cache[key] = url;
      const keys = Object.keys(P3.cache); if (keys.length > 80) delete P3.cache[keys[0]];
      return url;
    } catch (e) { console.warn('render failed', e); return BY.P3PROC ? BY.P3PROC.image(type, o, view, w, h) : null; }
  };
  P3.forAircraft = (ac, al, extra = {}) => Object.assign({ color: al.color, color2: al.color2, name: al.name, code: al.code, reg: ac.reg, old: ac.painted === false, oldSeed: ac.msn, cond: ac.cond, stored: ac.status === 'stored' && ac.cond < 0.5 }, extra);

  // ---------- Interactive viewer ----------
  P3.mount = function (el, type, o) {
    let alive = true, dispose = () => { alive = false; };
    const name = MAP[type.id];
    const start = () => {
      if (!alive || !document.body.contains(el)) return;
      const w = el.clientWidth || 600, h = el.clientHeight || 300;
      const r = new T3.WebGLRenderer({ antialias: true, alpha: true });
      r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(w, h); r.setClearColor(0, 0);
      const hint = el.querySelector('.p3-hint');
      el.innerHTML = ''; el.appendChild(r.domElement); if (hint) el.appendChild(hint);
      const env = envFor(r); const sc = stage(env);
      const inst = instance(type, o); const pivot = new T3.Group();
      inst.holder.position.x = 0; pivot.add(inst.holder); pivot.add(shadowPlane(inst.meta)); sc.add(pivot);
      const cam = cameraFor(inst.dims, 'hero', w / h);
      let yaw = 0, pitch = 0, drag = null, last = performance.now(), idle = 0;
      el.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * 0.008; pitch = U.clamp(drag[3] + (e.clientY - drag[1]) * 0.004, -0.2, 0.45); idle = 0; });
      el.addEventListener('pointerup', () => (drag = null));
      const loop = (now) => {
        if (!alive) return;
        if (!document.body.contains(el)) { dispose(); return; }
        const dt = (now - last) / 1000; last = now; idle += dt;
        if (!drag && idle > 2.5) yaw += dt * 0.16;
        pivot.rotation.y = yaw; pivot.rotation.x = pitch;
        inst.syncRoot(); r.render(sc, cam);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      dispose = () => { alive = false; disposeTree(inst.holder); env.dispose(); r.dispose(); try { r.forceContextLoss(); } catch (e) {} };
    };
    if (!name) { if (BY.P3PROC) return BY.P3PROC.mount(el, type, o); return () => {}; }
    if (P3.models[name]) start();
    else {
      el.insertAdjacentHTML('afterbegin', `<div class="p3-loading">Loading ${U.esc(type.name)}…</div>`);
      loadModel(name).then(start).catch(() => { if (alive && BY.P3PROC) BY.P3PROC.mount(el, type, o); });
    }
    return () => dispose();
  };

  P3.credits = BY_DATA.modelCredits || [];
  BY.P3 = P3;
})();
