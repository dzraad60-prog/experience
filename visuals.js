import * as THREE from 'three';

// ===========================================================================
// Procedural High-Craft PBR & Optical Texture Utilities
// ===========================================================================
function makeSoftDotTexture(size = 64) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'), h = size * 0.5;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBokehTexture(size = 96) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'), h = size * 0.5;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.52)');
  g.addColorStop(0.84, 'rgba(255,255,255,0.88)');
  g.addColorStop(0.95, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAnamorphicFlareTexture(w = 512, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, 'rgba(255,255,255,0)');
  gx.addColorStop(0.28, 'rgba(255,255,255,0.14)');
  gx.addColorStop(0.46, 'rgba(255,255,255,0.78)');
  gx.addColorStop(0.5, 'rgba(255,255,255,1)');
  gx.addColorStop(0.54, 'rgba(255,255,255,0.78)');
  gx.addColorStop(0.72, 'rgba(255,255,255,0.14)');
  gx.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, h * 0.42, w, h * 0.16);
  // Soft vertical haze halo over center
  const gy = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.46);
  gy.addColorStop(0, 'rgba(255,255,255,0.52)');
  gy.addColorStop(0.3, 'rgba(255,255,255,0.12)');
  gy.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrickFacadeTexture() {
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1118';
  ctx.fillRect(0, 0, w, h);

  // Subtle wet masonry bricks
  const bh = 18, bw = 42;
  for (let row = 0; row < h / bh; row++) {
    const off = (row % 2) * (bw * 0.5);
    for (let col = -1; col < w / bw + 1; col++) {
      const shade = 14 + Math.floor(Math.random() * 14);
      const blue = shade + 6 + Math.floor(Math.random() * 6);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${blue})`;
      ctx.fillRect(col * bw + off + 1, row * bh + 1, bw - 2, bh - 2);
    }
  }

  // Vertical rain-stain streaks running down building
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * w;
    const sw = 4 + Math.random() * 16;
    const sg = ctx.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, 'rgba(4,6,10,0.45)');
    sg.addColorStop(0.6, 'rgba(20,30,45,0.15)');
    sg.addColorStop(1, 'rgba(3,5,8,0.68)');
    ctx.fillStyle = sg;
    ctx.fillRect(x, 0, sw, h);
  }

  // Soft recessed apartment windows — a few glowing warmly inside (emotional contrast!)
  const cols = 4, rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = 34 + col * 118, wy = 44 + r * 116, ww = 60, wh = 76;
      // Stone sill & dark recessed frame
      ctx.fillStyle = '#070a0f';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      ctx.fillStyle = '#18202c';
      ctx.fillRect(wx - 6, wy + wh, ww + 12, 8);

      const litRoll = Math.random();
      if (litRoll < 0.28) {
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (litRoll < 0.19) {
          // Warm amber lamp behind blurred curtain
          wg.addColorStop(0, '#c88442');
          wg.addColorStop(0.55, '#8c5324');
          wg.addColorStop(1, '#362112');
        } else {
          // Cool soft TV/night glow
          wg.addColorStop(0, '#466c96');
          wg.addColorStop(1, '#1c2b3d');
        }
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle window mullion cross
        ctx.fillStyle = 'rgba(10,12,16,0.72)';
        ctx.fillRect(wx + ww * 0.48, wy, 3, wh);
        ctx.fillRect(wx, wy + wh * 0.46, ww, 3);
      } else {
        // Dark reflective rain-glossed pane
        const dg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        dg.addColorStop(0, '#121d2d');
        dg.addColorStop(0.5, '#090f17');
        dg.addColorStop(1, '#182538');
        ctx.fillStyle = dg;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(6,8,12,0.8)';
        ctx.fillRect(wx + ww * 0.48, wy, 3, wh);
        ctx.fillRect(wx, wy + wh * 0.46, ww, 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeConcretePBRTextures() {
  const s = 512;
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  const bc = document.createElement('canvas'); bc.width = s; bc.height = s;
  const bctx = bc.getContext('2d');

  // Base aged poured concrete tone
  ctx.fillStyle = '#4e5258';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);

  // Subtle blotchy concrete mottling & hydration stains
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = 6 + Math.random() * 48;
    const v = 42 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.12)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    const bv = 90 + Math.floor(Math.random() * 80);
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    bctx.beginPath(); bctx.arc(x, y, r * 0.65, 0, Math.PI * 2); bctx.fill();
  }

  // Fine mineral gravel aggregate
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * s, y = Math.random() * s, sz = 1 + Math.random() * 2.2;
    const v = Math.random() > 0.5 ? 110 : 30;
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(x, y, sz, sz);
    bctx.fillStyle = `rgba(${v > 60 ? 190 : 60},${v > 60 ? 190 : 60},${v > 60 ? 190 : 60},0.3)`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Formwork panel joints + recessed tie-rod holes
  ctx.strokeStyle = 'rgba(18,20,24,0.78)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = 'rgba(15,15,15,0.9)';
  bctx.lineWidth = 4;
  for (let p = 0; p <= s; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, s); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(s, p); bctx.stroke();
  }
  for (let py = 32; py < s; py += 128) {
    for (let px = 32; px < s; px += 128) {
      ctx.fillStyle = '#181a1e';
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(92,48,28,0.34)';
      ctx.fillRect(px - 2, py + 3, 4, 28 + Math.random() * 44);
      bctx.fillStyle = '#101010';
      bctx.beginPath(); bctx.arc(px, py, 4, 0, Math.PI * 2); bctx.fill();
    }
  }

  // Stress cracks running downward
  ctx.strokeStyle = 'rgba(16,18,20,0.68)';
  bctx.strokeStyle = 'rgba(10,10,10,0.95)';
  for (let i = 0; i < 6; i++) {
    let cx = Math.random() * s, cy = Math.random() * s * 0.6;
    ctx.lineWidth = 1.2 + Math.random() * 1.4;
    bctx.lineWidth = ctx.lineWidth + 1;
    ctx.beginPath(); bctx.beginPath();
    ctx.moveTo(cx, cy); bctx.moveTo(cx, cy);
    for (let k = 0; k < 12; k++) {
      cx += (Math.random() - 0.5) * 18;
      cy += 8 + Math.random() * 18;
      ctx.lineTo(cx, cy); bctx.lineTo(cx, cy);
    }
    ctx.stroke(); bctx.stroke();
  }

  // Heavy damp water streaks + dark floor & ceiling AO shadow gradients
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * s;
    const g = ctx.createLinearGradient(0, 0, 0, 120 + Math.random() * 240);
    g.addColorStop(0, 'rgba(14,16,20,0.52)');
    g.addColorStop(1, 'rgba(14,16,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 3 + Math.random() * 14, 360);
  }
  const gTop = ctx.createLinearGradient(0, 0, 0, 96);
  gTop.addColorStop(0, 'rgba(8,10,14,0.82)');
  gTop.addColorStop(1, 'rgba(8,10,14,0)');
  ctx.fillStyle = gTop; ctx.fillRect(0, 0, s, 96);
  const gBot = ctx.createLinearGradient(0, s - 150, 0, s);
  gBot.addColorStop(0, 'rgba(8,10,14,0)');
  gBot.addColorStop(0.65, 'rgba(12,14,18,0.52)');
  gBot.addColorStop(1, 'rgba(5,7,10,0.94)');
  ctx.fillStyle = gBot; ctx.fillRect(0, s - 150, s, 150);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 4;
  return { map, bump };
}

function makeLanternTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, '#c86c22');
  g.addColorStop(0.32, '#f2a13e');
  g.addColorStop(0.72, '#ffd982');
  g.addColorStop(0.92, '#fff5cf');
  g.addColorStop(1, '#ffe4a6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 192);
  // Subtle bamboo ribs & warm rice-paper fiber
  ctx.strokeStyle = 'rgba(120,52,14,0.28)';
  ctx.lineWidth = 2;
  for (let y = 26; y < 185; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke(); }
  ctx.lineWidth = 1;
  for (let x = 0; x < 128; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 192); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ===========================================================================
// Ultra-soft Fresnel Volumetric Light Shaft (Zero hard cone edges)
// ===========================================================================
export function createSoftVolumetricShaft({ topRadius = 0.22, bottomRadius = 1.65, height = 7.5, color = 0xffe4a6, opacity = 0.24 } = {}) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 32, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
      }
      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vView)));
        float radial = pow(ndotv, 4.4);
        float vFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        float streaks = 0.65 + 0.35 * sin(vUv.x * 25.13 + uTime * 0.25) * cos(vUv.y * 5.0 - uTime * 0.45);
        float haze = 0.72 + 0.38 * noise(vec2(vUv.x * 9.0 + uTime * 0.08, vUv.y * 5.0 - uTime * 0.18));
        float a = radial * vFade * streaks * haze * uOpacity;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 20;
  return {
    mesh,
    setOpacity(v) { mat.uniforms.uOpacity.value = Math.max(0, v); mesh.visible = v > 0.002; },
    setColor(hex) { mat.uniforms.uColor.value.set(hex); },
    update(t) { mat.uniforms.uTime.value = t; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ===========================================================================
// Subtle Head-Attached 35mm Cinema Lens Atmosphere (WebXR-Safe & Ultra Fast)
// ===========================================================================
export class CinematicLensFX {
  constructor() {
    this.geo = new THREE.PlaneGeometry(1.15, 0.85);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTint: { value: new THREE.Color(0x0c1a2e) },
        uVignette: { value: 0.38 },
        uTintAmount: { value: 0.14 },
        uRainDrops: { value: 0.0 },
        uWarmWash: { value: 0.0 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTint;
        uniform float uVignette;
        uniform float uTintAmount;
        uniform float uRainDrops;
        uniform float uWarmWash;
        varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float bead(vec2 uv, float scale, float speed, float off) {
          vec2 gv = fract(vec2(uv.x * scale, uv.y * scale * 0.72 + uTime * speed + off)) - 0.5;
          vec2 id = floor(vec2(uv.x * scale, uv.y * scale * 0.72 + uTime * speed + off));
          float rnd = hash(id + off);
          if (rnd < 0.76) return 0.0;
          vec2 p = (vec2(rnd, fract(rnd * 23.7)) - 0.5) * 0.52;
          float d = length((gv - p) * vec2(1.0, 0.65));
          return smoothstep(0.11, 0.02, d) * smoothstep(0.65, 0.9, rnd);
        }
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p * vec2(1.0, 1.18));
          // Ultra-soft peripheral film vignette — inner 62% stays crystal clear
          float vig = smoothstep(0.32, 0.68, r) * uVignette;
          vec3 col = uTint;
          float alpha = vig;

          // Subtle fine analog film grain near edges
          float grain = (hash(vUv * 512.0 + fract(uTime * 19.0)) - 0.5) * 0.045;
          col += grain;

          // Soft translucent warm bloom edge-kiss in heavenly scenes
          if (uWarmWash > 0.01) {
            float glow = smoothstep(0.3, 0.7, r) * uWarmWash * 0.24;
            col = mix(col, vec3(1.0, 0.85, 0.58), glow);
            alpha = max(alpha, glow * 0.55);
          }

          // Delicate edge rain-mist beads in Scene 1 storm (never blocks center view)
          if (uRainDrops > 0.01) {
            float edgeMask = smoothstep(0.24, 0.56, r);
            float b = (bead(vUv, 14.0, 0.14, 1.1) + bead(vUv, 22.0, 0.21, 9.7)) * edgeMask * uRainDrops;
            col = mix(col, vec3(0.68, 0.82, 0.98), clamp(b * 0.75, 0.0, 1.0));
            alpha = max(alpha, b * 0.28);
          }

          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.renderOrder = 950;
    this.mesh.frustumCulled = false;
    this._fwd = new THREE.Vector3();
  }
  setMood({ tint = 0x0a1422, vignette = 0.36, rainDrops = 0, warmWash = 0 } = {}) {
    this.mat.uniforms.uTint.value.set(tint);
    this.mat.uniforms.uVignette.value = vignette;
    this.mat.uniforms.uRainDrops.value = rainDrops;
    this.mat.uniforms.uWarmWash.value = warmWash;
  }
  update(time, headPos, headQuat) {
    this.mat.uniforms.uTime.value = time;
    this._fwd.set(0, 0, -0.32).applyQuaternion(headQuat);
    this.mesh.position.copy(headPos).add(this._fwd);
    this.mesh.quaternion.copy(headQuat);
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// ===========================================================================
// SCENE 1: Film-Noir Storm Alley (Brick facades w/ warm windows, detailed cobra streetlamp,
// anamorphic flare, swaying cables, billowing FBM thunderclouds & golden rebirth split!)
// ===========================================================================
export class StormEnvironment {
  constructor() {
    this.group = new THREE.Group();
    this.group.renderOrder = -12;
    this._geos = []; this._mats = []; this._shafts = []; this._texs = [];

    // Multi-layered volumetric FBM thundercloud dome with moonbreak & golden sunrise split
    const skyGeo = new THREE.SphereGeometry(44, 36, 22);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uFlash: { value: 0 }, uRebirth: { value: 0 },
        uFlashDir: { value: new THREE.Vector3(-0.35, 0.45, -0.82) },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uFlash; uniform float uRebirth; uniform vec3 uFlashDir; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
        }
        float fbm(vec2 p){ float v = 0.0, a = 0.52; for(int i=0;i<5;i++){ v += a * noise(p); p *= 2.05; a *= 0.48; } return v; }
        void main(){
          vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
          vec2 uv = d.xz / (h + 0.14);
          float c1 = fbm(uv * 1.1 + vec2(uTime * 0.042, uTime * 0.018));
          float c2 = fbm(uv * 2.4 - vec2(uTime * 0.055, -uTime * 0.025) + c1 * 0.8);
          float cloud = smoothstep(0.26, 0.84, c1 * 0.65 + c2 * 0.42);
          float rim = smoothstep(0.62, 0.25, cloud);

          // Deep indigo storm vault & moody warm urban horizon bounce
          vec3 stormBot = vec3(0.068, 0.095, 0.14);
          vec3 stormDark = vec3(0.008, 0.014, 0.026);
          vec3 stormMid = vec3(0.045, 0.072, 0.118);
          vec3 col = mix(stormBot, mix(stormDark, stormMid, cloud), smoothstep(0.0, 0.44, h));

          // Silver moonlight scattering softly behind thin cloud edges
          vec3 moonDir = normalize(vec3(-0.28, 0.34, -0.9));
          float mGlow = pow(max(dot(d, moonDir), 0.0), 10.0);
          col += vec3(0.36, 0.5, 0.72) * mGlow * (0.28 + rim * 0.72);

          // Warm amber city-glow beneath clouds behind the streetlamp
          vec3 cityDir = normalize(vec3(0.45, 0.06, -0.89));
          col += vec3(0.28, 0.14, 0.06) * pow(max(dot(d, cityDir), 0.0), 5.0) * (1.0 - smoothstep(0.0, 0.32, h)) * 0.9;

          // Internal cloud-to-cloud sheet lightning glow (HDR-feel scatter)
          float fFocus = pow(max(dot(d, normalize(uFlashDir)), 0.0), 3.4);
          col += vec3(0.76, 0.88, 1.0) * uFlash * (0.25 + fFocus * 2.1) * (0.35 + cloud * 0.9);

          // Dramatic Rebirth: storm clouds rip apart into blazing golden dawn!
          float rb = clamp(uRebirth, 0.0, 1.0);
          vec3 dawn = mix(vec3(1.0, 0.72, 0.34), vec3(0.28, 0.56, 0.88), smoothstep(0.0, 0.72, h));
          float sunBreak = pow(max(dot(d, normalize(vec3(0.0, 0.24, -0.97))), 0.0), 8.0);
          dawn += vec3(1.0, 0.92, 0.68) * (sunBreak * 1.45 + rim * 0.55);
          col = mix(col, dawn, smoothstep(0.0, 1.0, rb));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide, depthWrite: false,
    });
    const sky = new THREE.Mesh(skyGeo, this.skyMat); sky.renderOrder = -15;
    this.group.add(sky); this._geos.push(skyGeo); this._mats.push(this.skyMat);

    // Materials
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.88, roughness: 0.34 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x2a1f1a, metalness: 0.58, roughness: 0.68 });
    const woodWetMat = new THREE.MeshStandardMaterial({ color: 0x261d17, metalness: 0.08, roughness: 0.28 });
    this._mats.push(ironMat, rustMat, woodWetMat);

    // Procedural wet brick facades receding down both sides of the alley (lit cozy windows = huge emotional punch!)
    const brickTex = makeBrickFacadeTexture(); this._texs.push(brickTex);
    brickTex.repeat.set(1.4, 1.1);
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickTex, emissiveMap: brickTex, emissive: new THREE.Color(0xffd2a0),
      emissiveIntensity: 0.58, roughness: 0.48, metalness: 0.14,
    });
    this._mats.push(brickMat);
    const bGeo = new THREE.BoxGeometry(2.6, 12.5, 11.5); this._geos.push(bGeo);
    const leftWall = new THREE.Mesh(bGeo, brickMat); leftWall.position.set(-5.65, 6.2, -5.8);
    const rightWall = new THREE.Mesh(bGeo, brickMat); rightWall.position.set(5.95, 6.2, -6.2);
    const farBldg = new THREE.Mesh(new THREE.BoxGeometry(10.5, 14.0, 2.5), brickMat);
    farBldg.position.set(0.3, 7.0, -14.8); this._geos.push(farBldg.geometry);
    this.group.add(leftWall, rightWall, farBldg);

    // Subtle rain-soaked steel cornice & fire-escape silhouette rails on left building
    for (let ry = 2.6; ry < 7.8; ry += 2.6) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 2.8), ironMat);
      ledge.position.set(-3.95, ry, -4.4);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 2.8), ironMat);
      rail.position.set(-3.5, ry + 0.36, -4.4);
      this.group.add(ledge, rail); this._geos.push(ledge.geometry, rail.geometry);
    }

    // Detailed Hero Cobra-Head Cast-Iron Streetlamp
    const lampGroup = new THREE.Group(); lampGroup.position.set(2.25, 0, -3.55);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.28, 12), ironMat); plinth.position.y = 0.14;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.56, 12), ironMat); collar.position.y = 0.56;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.068, 4.15, 12), ironMat); shaft.position.y = 2.45;
    const neckCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 4.3, 0), new THREE.Vector3(-0.35, 4.86, 0), new THREE.Vector3(-1.18, 4.66, 0)
    );
    const armGeo = new THREE.TubeGeometry(neckCurve, 14, 0.03, 8, false);
    const arm = new THREE.Mesh(armGeo, ironMat);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.26), ironMat); hood.position.set(-1.26, 4.68, 0); hood.rotation.z = 0.08;
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xffd796 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), lensMat);
    lens.position.set(-1.26, 4.63, 0); lens.scale.set(1.5, 0.55, 0.85);

    this.haloTex = makeSoftDotTexture(128);
    this.flareTex = makeAnamorphicFlareTexture();
    this._texs.push(this.haloTex, this.flareTex);

    this.haloMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xffb866, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending });
    const halo = new THREE.Sprite(this.haloMat); halo.scale.set(3.2, 3.2, 1); halo.position.set(-1.26, 4.56, 0);

    // Subtle cinematic horizontal anamorphic lens flare on the wet streetlamp!
    this.flareMat = new THREE.SpriteMaterial({ map: this.flareTex, color: 0xffca82, transparent: true, opacity: 0.52, depthWrite: false, blending: THREE.AdditiveBlending });
    const flare = new THREE.Sprite(this.flareMat); flare.scale.set(5.6, 0.52, 1); flare.position.set(-1.26, 4.56, 0);

    const lampShaft = createSoftVolumetricShaft({ topRadius: 0.18, bottomRadius: 2.85, height: 4.9, color: 0xffb45c, opacity: 0.25 });
    lampShaft.mesh.position.set(-1.26, 2.18, 0);
    this._shafts.push(lampShaft);

    // Secondary soft inner bright sodium beam core
    const lampCore = createSoftVolumetricShaft({ topRadius: 0.1, bottomRadius: 1.15, height: 4.6, color: 0xffd794, opacity: 0.14 });
    lampCore.mesh.position.set(-1.26, 2.3, 0);
    this._shafts.push(lampCore);

    this.lampLight = new THREE.PointLight(0xffb45a, 12.0, 14, 1.35);
    this.lampLight.position.set(-1.26, 4.35, 0);
    lampGroup.add(plinth, collar, shaft, arm, hood, lens, halo, flare, lampShaft.mesh, lampCore.mesh, this.lampLight);
    this.group.add(lampGroup);
    this._geos.push(plinth.geometry, collar.geometry, shaft.geometry, armGeo, hood.geometry, lens.geometry);
    this._mats.push(lensMat, this.haloMat, this.flareMat);

    // Opposite weathered wooden utility pole + swaying catenary rain-heavy cables
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.088, 5.1, 10), rustMat); uPole.position.set(-3.35, 2.55, -3.7);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.09), rustMat); cross.position.set(-3.35, 4.58, -3.7);
    this.group.add(uPole, cross); this._geos.push(uPole.geometry, cross.geometry);
    this.cables = [];
    for (let i = 0; i < 4; i++) {
      const yOff = 4.55 - i * 0.16, zOff = -3.45 - i * 0.25;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-3.35 + (i - 1.5) * 0.26, yOff, -3.7),
        new THREE.Vector3(-0.45, yOff - 0.72 - (i % 2) * 0.14, zOff + 0.15),
        new THREE.Vector3(2.25, yOff - 0.2, -3.55)
      );
      const cGeo = new THREE.TubeGeometry(curve, 22, 0.0085, 4, false);
      const cMesh = new THREE.Mesh(cGeo, ironMat);
      this.group.add(cMesh); this._geos.push(cGeo);
      this.cables.push({ mesh: cMesh, phase: i * 1.15 });
    }

    // Wet street curb, knocked ribbed barrel, realistic slatted park bench
    const curb = new THREE.Mesh(new THREE.BoxGeometry(20, 0.15, 0.36), ironMat); curb.position.set(0, 0.055, -4.45);
    const barrelGroup = new THREE.Group(); barrelGroup.position.set(2.45, 0.24, -2.55); barrelGroup.rotation.set(0, 0.6, Math.PI / 2 - 0.05);
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 16), rustMat);
    const bRibGeo = new THREE.TorusGeometry(0.243, 0.015, 6, 16);
    const rib1 = new THREE.Mesh(bRibGeo, ironMat); rib1.position.y = -0.18; rib1.rotation.x = Math.PI / 2;
    const rib2 = rib1.clone(); rib2.position.y = 0.18;
    barrelGroup.add(bBody, rib1, rib2);

    const bench = new THREE.Group(); bench.position.set(-2.55, 0, -2.9); bench.rotation.y = 0.38;
    const slatGeo = new THREE.BoxGeometry(1.42, 0.032, 0.1); this._geos.push(slatGeo);
    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(slatGeo, woodWetMat);
      slat.position.set(0, 0.43, -0.12 + s * 0.12);
      bench.add(slat);
      const bSlat = new THREE.Mesh(slatGeo, woodWetMat);
      bSlat.position.set(0, 0.56 + s * 0.12, -0.21 - s * 0.025);
      bSlat.rotation.x = Math.PI / 2 - 0.22;
      bench.add(bSlat);
    }
    const legGeo = new THREE.BoxGeometry(0.05, 0.44, 0.38); this._geos.push(legGeo);
    const legL = new THREE.Mesh(legGeo, ironMat); legL.position.set(-0.6, 0.22, -0.02);
    const legR = legL.clone(); legR.position.x = 0.6;
    bench.add(legL, legR);
    this.group.add(curb, barrelGroup, bench);
    this._geos.push(curb.geometry, bBody.geometry, bRibGeo);

    // Distant city tower silhouettes + pulsing crimson aviation beacon
    this.beaconMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xff3b3b, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const beacon = new THREE.Sprite(this.beaconMat); beacon.scale.set(1.5, 1.5, 1); beacon.position.set(-5.2, 12.7, -14.2);
    this.group.add(beacon); this._mats.push(this.beaconMat);

    // Soft glowing horizon dawn flare that blooms powerfully during Rebirth
    this.rebirthFlareMat = new THREE.SpriteMaterial({ map: this.flareTex, color: 0xffe49e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.rebirthFlare = new THREE.Sprite(this.rebirthFlareMat);
    this.rebirthFlare.scale.set(24, 3.6, 1); this.rebirthFlare.position.set(0, 3.8, -19.0);
    this.group.add(this.rebirthFlare); this._mats.push(this.rebirthFlareMat);

    // Wind-driven amber embers / sparks catching the sodium streetlamp glow
    this.emberCount = 120; this.emberPos = new Float32Array(this.emberCount * 3);
    for (let i = 0; i < this.emberCount; i++) {
      this.emberPos[i * 3] = (Math.random() - 0.5) * 14;
      this.emberPos[i * 3 + 1] = 0.25 + Math.random() * 4.8;
      this.emberPos[i * 3 + 2] = -0.8 - Math.random() * 9.5;
    }
    this.emberGeo = new THREE.BufferGeometry(); this.emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.emberMat = new THREE.PointsMaterial({ map: this.haloTex, color: 0xffbe68, size: 0.068, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending });
    const embers = new THREE.Points(this.emberGeo, this.emberMat); embers.renderOrder = 23;
    this.group.add(embers); this._geos.push(this.emberGeo); this._mats.push(this.emberMat);
  }

  setFlash(amount, dir = null) {
    this.skyMat.uniforms.uFlash.value = amount;
    if (dir) this.skyMat.uniforms.uFlashDir.value.copy(dir);
  }
  setRebirth(amount) {
    const v = THREE.MathUtils.clamp(amount, 0, 1);
    this.skyMat.uniforms.uRebirth.value = v;
    this.rebirthFlareMat.opacity = v * 0.92;
    this.emberMat.color.set(0xffbe68).lerp(new THREE.Color(0xfff4bd), v);
    this.emberMat.size = 0.068 + v * 0.095;
  }
  setIntensity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this._shafts.forEach((s, idx) => s.setOpacity((idx === 0 ? 0.25 : 0.14) * v));
    this.haloMat.opacity = 0.92 * v;
    this.flareMat.opacity = 0.52 * v;
    this.lampLight.intensity = 12.0 * v;
  }
  update(time, dt = 0.016, frozen = false) {
    this.skyMat.uniforms.uTime.value = time;
    this._shafts.forEach(s => s.update(time));
    const flicker = 0.92 + 0.08 * Math.sin(time * 24.0) * Math.sin(time * 7.7);
    this.lampLight.intensity = 12.0 * flicker;
    this.haloMat.opacity = 0.88 * flicker;
    this.flareMat.opacity = 0.48 * flicker;
    this.beaconMat.opacity = Math.sin(time * 2.2) > 0.3 ? 0.85 : 0.08;
    if (!frozen) {
      for (const cb of this.cables) cb.mesh.position.y = Math.sin(time * 2.8 + cb.phase) * 0.028;
      for (let i = 0; i < this.emberCount; i++) {
        this.emberPos[i * 3] += (4.4 + Math.sin(time * 3.1 + i) * 1.4) * dt;
        this.emberPos[i * 3 + 1] += (Math.sin(time * 4.2 + i * 0.7) * 0.85 + 0.35) * dt;
        if (this.emberPos[i * 3] > 7.5) { this.emberPos[i * 3] = -7.5; this.emberPos[i * 3 + 1] = 0.25 + Math.random() * 4.2; }
      }
      this.emberGeo.attributes.position.needsUpdate = true;
    }
  }
  dispose() {
    this._shafts.forEach(s => s.dispose());
    this._geos.forEach(g => g.dispose());
    this._mats.forEach(m => m.dispose());
    this._texs.forEach(t => t.dispose());
  }
}

// ===========================================================================
// SCENE 1: Film-Quality Wet Asphalt + Puddle Reflections + Lit Rain + Real Ground Splashes!
// ===========================================================================
export class RainSystem {
  constructor({ count = 1350, radius = 12.0, height = 9.8 } = {}) {
    this.group = new THREE.Group();
    this.count = count; this.radius = radius; this.height = height;
    this.frozen = false; this.intensity = 1;
    this.wind = new THREE.Vector3(4.6, 0, 1.45);

    this.floorGeo = new THREE.CircleGeometry(28, 72); this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0.99 }, uFlash: { value: 0 },
        uSkyColor: { value: new THREE.Color(0x213a5a) }, uFogColor: { value: new THREE.Color(0x060b14) },
      },
      vertexShader: `varying vec3 vWorldPos; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; uniform float uOpacity; uniform float uFlash;
        uniform vec3 uSkyColor; uniform vec3 uFogColor; varying vec3 vWorldPos;
        float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash21(i), hash21(i+vec2(1.,0.)), u.x), mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), u.x), u.y);
        }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a * noise(p); p *= 2.08; a *= 0.5; } return v; }
        vec2 rippleNormal(vec2 uv, float scale, float speed, float timeOffset){
          vec2 p = uv * scale, id = floor(p), gv = fract(p) - 0.5;
          float rnd = hash21(id + timeOffset); vec2 c = (vec2(rnd, fract(rnd * 37.3)) - 0.5) * 0.52;
          float t = fract(uTime * speed + rnd * 6.283), d = length(gv - c);
          float ring = sin((d - t * 0.44) * 62.0) * exp(-abs(d - t * 0.44) * 26.0);
          return normalize(gv - c + 0.0001) * ring * smoothstep(0.0, 0.08, t) * smoothstep(0.95, 0.25, t) * 0.65;
        }
        void main(){
          vec2 wp = vWorldPos.xz; float dist = length(cameraPosition - vWorldPos);
          float grain = fbm(wp * 5.2) * 0.55 + noise(wp * 36.0) * 0.45;
          float puddle = smoothstep(0.35, 0.54, fbm(wp * 0.34 + 2.4));

          // Subtle faded painted dashed wet road center line
          float roadDash = smoothstep(0.085, 0.04, abs(wp.x + 0.25)) * smoothstep(0.28, 0.38, fract(wp.y * 0.26));

          vec2 rip = rippleNormal(wp, 1.5, 1.25, 1.0) + rippleNormal(wp, 2.4, 1.5, 11.7) + rippleNormal(wp, 3.6, 1.05, 27.3);
          vec3 N = normalize(vec3(
            rip.x * mix(0.24, 1.38, puddle) + (grain - 0.5) * (1.0 - puddle) * 0.19,
            1.0,
            rip.y * mix(0.24, 1.38, puddle) + (noise(wp * 22.0 + 5.1) - 0.5) * (1.0 - puddle) * 0.19
          ));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.9);

          vec3 asphalt = mix(vec3(0.032, 0.037, 0.045), vec3(0.009, 0.013, 0.02), puddle) * (0.72 + grain * 0.58);
          asphalt += vec3(0.11, 0.105, 0.095) * roadDash * (1.0 - puddle * 0.6) * 0.55;

          vec3 R = reflect(-V, N);
          vec3 refl = mix(uFogColor * 0.55, uSkyColor * (1.5 + uFlash * 5.6), smoothstep(-0.08, 0.58, R.y));

          // Long cinematic wet-street sodium specular streak under cobra lamp
          float dLamp = length(wp - vec2(0.99, -3.55));
          float lampPool = exp(-dLamp * dLamp * 0.075);
          float sLamp = pow(max(dot(R, normalize(vec3(0.99 - wp.x, 4.3, -3.55 - wp.y))), 0.0), mix(18.0, 170.0, puddle));
          // Subtle warm reflected lit-window glow along alley edges
          float winRefl = exp(-pow(abs(wp.x) - 3.6, 2.0) * 0.25) * (0.4 + 0.6 * sin(wp.y * 0.8 + 1.2));
          float sMoon = pow(max(dot(R, normalize(vec3(-0.28, 0.36, -0.9))), 0.0), mix(24.0, 230.0, puddle)) * (0.62 + uFlash * 4.2);

          vec3 col = asphalt
                   + refl * fresnel * mix(0.32, 0.98, puddle)
                   + vec3(1.0, 0.68, 0.32) * (lampPool * 0.28 + sLamp * (0.55 + puddle * 1.15) + winRefl * 0.08)
                   + vec3(0.72, 0.86, 1.0) * sMoon * (0.38 + puddle * 0.72);
          col = mix(col, uFogColor, smoothstep(8.5, 25.0, dist) * 0.92);
          gl_FragColor = vec4(col, uOpacity * (1.0 - smoothstep(15.5, 27.0, length(wp))));
        }
      `,
      transparent: true, depthWrite: false,
    });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floor.position.y = -0.02; this.floor.renderOrder = -4;

    // Fine realistic backlit silver raindrop streak (NOT thick neon lines!)
    const sc = document.createElement('canvas'); sc.width = 16; sc.height = 128;
    const sctx = sc.getContext('2d'), sg = sctx.createLinearGradient(0, 0, 0, 128);
    sg.addColorStop(0, 'rgba(180,210,245,0)');
    sg.addColorStop(0.58, 'rgba(190,218,248,0.22)');
    sg.addColorStop(0.92, 'rgba(235,244,255,0.68)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg; sctx.fillRect(6, 0, 4, 128);
    this.streakTex = new THREE.CanvasTexture(sc);

    this.dropGeo = new THREE.PlaneGeometry(0.008, 0.86);
    this.dropMat = new THREE.MeshBasicMaterial({
      map: this.streakTex, color: 0xbcd8f4, transparent: true, opacity: 0.42,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
    });
    this.drops = new THREE.InstancedMesh(this.dropGeo, this.dropMat, count);
    this.drops.frustumCulled = false; this.drops.renderOrder = 24;
    this.dropPos = new Float32Array(count * 3);
    this.dropSpeed = new Float32Array(count);
    this.dropScale = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = Math.pow(Math.random(), 0.78) * radius, a = Math.random() * Math.PI * 2;
      this.dropPos[i * 3] = Math.cos(a) * r;
      this.dropPos[i * 3 + 1] = Math.random() * height;
      this.dropPos[i * 3 + 2] = Math.sin(a) * r - 1.4;
      this.dropSpeed[i] = 12.8 + Math.random() * 8.2;
      this.dropScale[i] = 0.6 + Math.random() * 1.15;
    }

    // Real puddle ground splash rings popping where rain hits the street!
    this.splashCount = 110;
    this.splashGeo = new THREE.RingGeometry(0.015, 0.042, 16).rotateX(-Math.PI / 2);
    this.splashMat = new THREE.MeshBasicMaterial({ color: 0xc2daf2, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
    this.splashes = new THREE.InstancedMesh(this.splashGeo, this.splashMat, this.splashCount);
    this.splashes.renderOrder = 5;
    this.splashData = [];
    for (let i = 0; i < this.splashCount; i++) {
      this.splashData.push({ x: (Math.random() - 0.5) * 9.0, z: -0.4 - Math.random() * 7.5, life: Math.random() });
    }

    // Low rolling damp ground mist drifting past knees/ankles
    this.mistCount = 120; this.mistPos = new Float32Array(this.mistCount * 3); this.mistVel = new Float32Array(this.mistCount * 3);
    for (let i = 0; i < this.mistCount; i++) this._resetMist(i);
    this.mistGeo = new THREE.BufferGeometry(); this.mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPos, 3));
    this.mistTex = makeSoftDotTexture(64);
    this.mistMat = new THREE.PointsMaterial({ map: this.mistTex, color: 0x8ea9c8, size: 0.58, transparent: true, opacity: 0.068, depthWrite: false });
    this.mist = new THREE.Points(this.mistGeo, this.mistMat); this.mist.frustumCulled = false; this.mist.renderOrder = 8;

    this.group.add(this.floor, this.drops, this.splashes, this.mist);
    this._dummy = new THREE.Object3D(); this._up = new THREE.Vector3(0, 1, 0);
    this._velDir = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._qFace = new THREE.Quaternion();
  }
  _resetMist(i) {
    this.mistPos[i * 3] = (Math.random() - 0.5) * 14;
    this.mistPos[i * 3 + 1] = 0.06 + Math.random() * 0.34;
    this.mistPos[i * 3 + 2] = -3.4 - Math.random() * 10;
    this.mistVel[i * 3] = 1.9 + Math.random() * 2.4;
    this.mistVel[i * 3 + 1] = 0.04 + Math.random() * 0.14;
    this.mistVel[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
  }
  setGoldenFreeze(amount) {
    const v = THREE.MathUtils.clamp(amount, 0, 1);
    this.dropMat.color.set(0xbcd8f4).lerp(new THREE.Color(0xffe69c), v);
    this.dropMat.blending = v > 0.2 ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.dropMat.opacity = (0.42 + v * 0.48) * this.intensity;
    this.splashMat.opacity = 0.34 * (1 - v) * this.intensity;
  }
  setFlash(amount) {
    this.floorMat.uniforms.uFlash.value = amount;
    if (!this.frozen) {
      this.dropMat.opacity = Math.min(0.9, (0.42 + amount * 0.42) * this.intensity);
    }
  }
  setIntensity(a) {
    this.intensity = THREE.MathUtils.clamp(a, 0, 1);
    this.floorMat.uniforms.uOpacity.value = 0.99 * this.intensity;
    this.dropMat.opacity = 0.42 * this.intensity;
    this.splashMat.opacity = 0.34 * this.intensity;
    this.mistMat.opacity = 0.068 * this.intensity;
    this.group.visible = this.intensity > 0.01;
  }
  update(dt, time, headPos = null) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04);
    if (!this.frozen) this.floorMat.uniforms.uTime.value = time;
    const gust = 0.8 + 0.52 * Math.sin(time * 0.9) + 0.28 * Math.sin(time * 2.3);
    const wx = this.wind.x * gust, wz = this.wind.z * gust;
    this._velDir.set(-wx, 14.0, -wz).normalize();
    this._q.setFromUnitVectors(this._up, this._velDir);

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (!this.frozen) {
        this.dropPos[i3] += wx * safeDt;
        this.dropPos[i3 + 1] -= this.dropSpeed[i] * safeDt;
        this.dropPos[i3 + 2] += wz * safeDt;
        if (this.dropPos[i3 + 1] < 0.02) {
          this.dropPos[i3 + 1] = this.height + Math.random() * 2.2;
          this.dropPos[i3] -= wx * 0.62;
          if (Math.abs(this.dropPos[i3]) > this.radius) {
            this.dropPos[i3] = (Math.random() - 0.5) * this.radius * 2;
            this.dropPos[i3 + 2] = (Math.random() - 0.5) * this.radius * 2 - 1.4;
          }
        }
      }
      this._dummy.position.set(this.dropPos[i3], this.dropPos[i3 + 1], this.dropPos[i3 + 2]);
      this._dummy.quaternion.copy(this._q);
      if (headPos) {
        this._qFace.setFromAxisAngle(this._up, Math.atan2(headPos.x - this.dropPos[i3], headPos.z - this.dropPos[i3 + 2]));
        this._dummy.quaternion.multiply(this._qFace);
      }
      const s = this.dropScale[i];
      this._dummy.scale.set(this.frozen ? 1.45 : 0.9, this.frozen ? s * 0.14 : s * 1.15, 1);
      this._dummy.updateMatrix();
      this.drops.setMatrixAt(i, this._dummy.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;

    // Ground puddle splash crowns
    if (!this.frozen) {
      for (let i = 0; i < this.splashCount; i++) {
        const sp = this.splashData[i];
        sp.life += safeDt * 3.4;
        if (sp.life > 1) { sp.life = 0; sp.x = (Math.random() - 0.5) * 9.5; sp.z = -0.3 - Math.random() * 7.8; }
        const sc = 0.2 + sp.life * 2.2;
        this._dummy.position.set(sp.x, 0.012, sp.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(sc, 1, sc);
        this._dummy.updateMatrix();
        this.splashes.setMatrixAt(i, this._dummy.matrix);
      }
      this.splashes.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.mistCount; i++) {
        const i3 = i * 3;
        this.mistPos[i3] += (this.mistVel[i3] + wx * 0.35) * safeDt;
        this.mistPos[i3 + 1] += this.mistVel[i * 3 + 1] * safeDt;
        this.mistPos[i3 + 2] += (this.mistVel[i * 3 + 2] + wz * 0.25) * safeDt;
        if (this.mistPos[i3] > 9 || this.mistPos[i3 + 1] > 0.85) this._resetMist(i);
      }
      this.mistGeo.attributes.position.needsUpdate = true;
    }
  }
  dispose() {
    this.floorGeo.dispose(); this.floorMat.dispose(); this.dropGeo.dispose(); this.dropMat.dispose();
    this.streakTex.dispose(); this.splashGeo.dispose(); this.splashMat.dispose();
    this.mistGeo.dispose(); this.mistMat.dispose(); this.mistTex.dispose();
  }
}

// ===========================================================================
// SCENE 1: Razor-Sharp Branching Fractal Plasma Lightning (NO thick cylinder sticks!)
// ===========================================================================
export class LightningSystem {
  constructor({ onThunder = null, onFlash = null } = {}) {
    this.onThunder = onThunder; this.onFlash = onFlash;
    this.group = new THREE.Group();
    this.light = new THREE.DirectionalLight(0xd4e8ff, 0);
    this.light.position.set(-9, 18, -20); this.group.add(this.light);

    this.boltGroup = new THREE.Group();
    this.coreMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.haloLineMat = new THREE.MeshBasicMaterial({ color: 0x8bc6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.haloTex = makeSoftDotTexture(128);
    this.cloudGlowMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0x8bc2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.cloudGlow = new THREE.Sprite(this.cloudGlowMat); this.cloudGlow.scale.set(32, 18, 1); this.cloudGlow.position.set(0, 12.5, -24);
    this.group.add(this.boltGroup, this.cloudGlow);

    this.active = false; this.flashStrength = 0; this.cooldown = 2.0; this.thunderTimer = -1; this.minInterval = 4.2;
    this._dir = new THREE.Vector3(-0.35, 0.45, -0.82);
    this._rebuildBolt();
  }
  _subdivideBranch(a, b, depth, disp, outSegs) {
    if (depth === 0) { outSegs.push([a, b]); return; }
    const mid = new THREE.Vector3().lerpVectors(a, b, 0.5);
    mid.x += (Math.random() - 0.5) * disp;
    mid.y += (Math.random() - 0.5) * disp * 0.25;
    mid.z += (Math.random() - 0.5) * disp * 0.3;
    this._subdivideBranch(a, mid, depth - 1, disp * 0.52, outSegs);
    this._subdivideBranch(mid, b, depth - 1, disp * 0.52, outSegs);
  }
  _rebuildBolt() {
    while (this.boltGroup.children.length) {
      const ch = this.boltGroup.children.pop();
      ch.geometry?.dispose?.();
    }
    const segs = [];
    const start = new THREE.Vector3(0, 21, 0);
    const end = new THREE.Vector3((Math.random() - 0.5) * 4.5, 4.2, 0);
    this._subdivideBranch(start, end, 5, 4.2, segs);
    // Natural fine side forks
    for (let i = 0; i < 4; i++) {
      const idx = 4 + Math.floor(Math.random() * Math.max(1, segs.length - 10));
      const root = segs[idx][0].clone();
      const side = Math.random() < 0.5 ? -1 : 1;
      const tip = root.clone().add(new THREE.Vector3(side * (2.2 + Math.random() * 2.8), -3.2 - Math.random() * 2.8, 0));
      this._subdivideBranch(root, tip, 3, 1.4, segs);
    }
    const lineVerts = [];
    for (const [a, b] of segs) lineVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    this.boltGroup.add(new THREE.LineSegments(lineGeo, this.coreMat));

    // Delicate glowing cyan-white atmospheric plasma halo around primary bolt
    for (const [a, b] of segs) {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.01) continue;
      const g = new THREE.PlaneGeometry(0.11, len);
      const m = new THREE.Mesh(g, this.haloLineMat);
      m.position.copy(a).lerp(b, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.boltGroup.add(m);
    }
  }
  trigger() {
    this._rebuildBolt();
    const x = (Math.random() - 0.5) * 16, z = -19 - Math.random() * 6;
    this.boltGroup.position.set(x, 0, z);
    this.cloudGlow.position.set(x, 12.5, z - 1.2);
    this._dir.set(x, 12.5, z).normalize();
    this.flashStrength = 1.0;
    this.cooldown = this.minInterval + Math.random() * 3.4;
    this.thunderTimer = 0.35 + Math.random() * 0.72;
  }
  update(dt) {
    if (this.thunderTimer > 0) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) { this.thunderTimer = -1; this.onThunder?.(); }
    }
    if (this.active) { this.cooldown -= dt; if (this.cooldown <= 0) this.trigger(); }
    if (this.flashStrength > 0.004) {
      this.flashStrength = Math.max(0, this.flashStrength - dt * 1.9);
      this.light.intensity = this.flashStrength * 5.6;
      this.coreMat.opacity = Math.min(1, this.flashStrength * 1.8);
      this.haloLineMat.opacity = this.flashStrength * 0.42;
      this.cloudGlowMat.opacity = this.flashStrength * 0.94;
      this.boltGroup.visible = true; this.cloudGlow.visible = true;
      this.onFlash?.(this.flashStrength, this._dir);
    } else {
      this.light.intensity = 0; this.boltGroup.visible = false; this.cloudGlow.visible = false;
      this.onFlash?.(0, this._dir);
    }
  }
  dispose() {
    this.boltGroup.children.forEach(c => c.geometry?.dispose?.());
    this.coreMat.dispose(); this.haloLineMat.dispose();
    this.cloudGlowMat.dispose(); this.haloTex.dispose();
  }
}

export class ShockwaveRings {
  constructor() {
    this.group = new THREE.Group(); this.group.renderOrder = 26;
    this.rings = []; const geo = new THREE.TorusGeometry(1, 0.024, 10, 64);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffdf8e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; this.group.add(mesh);
      this.rings.push({ mesh, mat, active: false, age: 0, delay: i * 0.16, duration: 1.65, maxScale: 11 + i * 3 });
    }
    this.geo = geo;
  }
  fire(origin, color = 0xffe296) {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i]; r.mesh.position.copy(origin); r.mesh.rotation.set(i === 1 ? Math.PI / 2 : 0.25 * i, i * 0.6, 0);
      r.mat.color.set(color); r.mesh.scale.setScalar(0.08); r.mesh.visible = false; r.active = true; r.age = -r.delay;
    }
  }
  update(dt) {
    for (const r of this.rings) {
      if (!r.active) continue; r.age += dt; if (r.age < 0) continue;
      const p = r.age / r.duration; if (p >= 1) { r.active = false; r.mesh.visible = false; continue; }
      r.mesh.visible = true; r.mesh.scale.setScalar(0.1 + (1 - Math.pow(1 - p, 3)) * r.maxScale); r.mat.opacity = Math.pow(1 - p, 1.45) * 0.88;
    }
  }
  dispose() { this.geo.dispose(); this.rings.forEach(r => r.mat.dispose()); }
}

export class TransitionOverlay {
  constructor() {
    this.geo = new THREE.SphereGeometry(0.45, 32, 24);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 }, uMode: { value: 0 }, uColorA: { value: new THREE.Color(0x04060a) }, uColorB: { value: new THREE.Color(0xffe099) }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uProgress; uniform float uMode; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uTime; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a * noise(p); p *= 2.1; a *= 0.5; } return v; }
        void main(){
          float p = clamp(uProgress, 0.0, 1.0); if (p <= 0.002) discard;
          vec3 col = uColorA; float alpha = p;
          if (uMode > 1.5) {
            float ang = atan(vDir.x, -vDir.z), rad = length(vDir.xy);
            float swirl = fbm(vec2(ang * 2.4 + rad * 4.5 - uTime * 1.4, rad * 5.0 - uTime * 0.9));
            float ring = exp(-pow((rad - (1.0 - (p * 1.45 - 0.15 + swirl * 0.55))) * 6.5, 2.0));
            col = mix(vec3(0.03, 0.035, 0.045), mix(vec3(0.92, 0.42, 0.14), vec3(1.0, 0.85, 0.48), swirl), ring * 0.95);
            alpha = clamp(mix(smoothstep(0.0, 1.0, p) * (0.4 + 0.6 * smoothstep(0.1, 0.9, p)), 1.0, ring * p), 0.0, 1.0);
          } else if (uMode > 0.5) {
            float streak = exp(-pow(vDir.y * 5.5, 2.0)) * 0.78, pulse = sin(p * 3.14159);
            col = mix(vec3(1.0, 0.82, 0.42), vec3(1.0, 0.98, 0.92), clamp(pulse * 0.85 + streak * 0.6, 0.0, 1.0));
            alpha = clamp(pow(p, 0.85) + streak * pulse * 0.58, 0.0, 1.0);
          } else {
            float n = fbm(vDir.xy * 4.2 + vec2(uTime * 0.2, vDir.z * 2.0));
            float m = smoothstep(p * 1.35 + 0.18, p * 1.35 - 0.22, n * 0.78 + 0.12);
            col = mix(uColorA, uColorB, (1.0 - m) * 0.2); alpha = clamp(mix(smoothstep(0.0, 1.0, p), 1.0, m * p), 0.0, 1.0);
          }
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.renderOrder = 999; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  set(mode, progress, colorA = 0x04060a, colorB = 0xffe299, time = 0) {
    this.mat.uniforms.uMode.value = mode === 'melt' ? 2 : mode === 'lightwave' ? 1 : 0;
    this.mat.uniforms.uProgress.value = THREE.MathUtils.clamp(progress, 0, 1);
    this.mat.uniforms.uColorA.value.set(colorA); this.mat.uniforms.uColorB.value.set(colorB);
    this.mat.uniforms.uTime.value = time; this.mesh.visible = progress > 0.004;
  }
  followHead(headPos) { this.mesh.position.copy(headPos); }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// ===========================================================================
// SCENE 2: Terrence Malick Golden-Hour Meadow (Curved shader-swaying grass w/ backlit
// translucency, wildflowers, drifting cumulus sunlit sky dome, & interactive bokeh pollen!)
// ===========================================================================
export class SpringAtmosphere {
  constructor() {
    this.group = new THREE.Group();

    // Volumetric golden-hour sky dome with glowing low sun disc & drifting clouds
    const skyGeo = new THREE.SphereGeometry(42, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDrain: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uDrain; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
        }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a * noise(p); p *= 2.06; a *= 0.5; } return v; }
        void main(){
          vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
          vec3 zenith = vec3(0.24, 0.52, 0.84);
          vec3 horizon = vec3(1.0, 0.85, 0.62);
          vec3 col = mix(horizon, zenith, pow(h, 0.58));

          vec3 sunDir = normalize(vec3(0.18, 0.22, -0.96));
          float sunDot = max(dot(d, sunDir), 0.0);
          col += vec3(1.0, 0.78, 0.42) * pow(sunDot, 7.0) * 0.65;
          col += vec3(1.0, 0.96, 0.82) * pow(sunDot, 160.0) * 1.4;

          // Drifting backlit golden cumulus clouds
          vec2 uv = d.xz / (h + 0.22);
          float cl = fbm(uv * 1.2 + vec2(uTime * 0.018, 0.0));
          float cloudMask = smoothstep(0.42, 0.82, cl) * smoothstep(0.02, 0.16, h);
          vec3 cloudCol = mix(vec3(0.88, 0.86, 0.82), vec3(1.0, 0.92, 0.74), pow(sunDot, 2.5));
          col = mix(col, cloudCol, cloudMask * 0.75);

          // Graceful emotional fade to somber overcast grey near end of Scene 2
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 deadCol = vec3(luma * 0.34, luma * 0.36, luma * 0.42);
          col = mix(col, deadCol, clamp(uDrain, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide, depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat); this.skyDome.renderOrder = -16;
    this.group.add(this.skyDome); this.skyGeo = skyGeo;

    // Soft diagonal crepuscular sun-shafts spilling over the meadow
    this.shafts = [];
    for (let i = 0; i < 4; i++) {
      const s = createSoftVolumetricShaft({ topRadius: 0.55, bottomRadius: 2.8, height: 11.5, color: 0xffeba8, opacity: 0.14 });
      s.mesh.position.set(-4.0 + i * 2.9, 4.4, -3.8 - (i % 2) * 1.8);
      s.mesh.rotation.z = -0.36; s.mesh.rotation.x = 0.18;
      this.group.add(s.mesh); this.shafts.push(s);
    }

    // Photorealistic Curved Multi-Segment Blade Grass Clusters (ZERO plastic cones!)
    const bladeCount = 1250;
    const gGeo = new THREE.PlaneGeometry(0.038, 0.62, 1, 4);
    gGeo.translate(0, 0.31, 0);
    // Taper tip gracefully & give natural organic bend curve
    const gp = gGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const y = gp.getY(i);
      const t = y / 0.62;
      const taper = 1.0 - Math.pow(t, 1.6) * 0.94;
      gp.setX(i, gp.getX(i) * taper);
      gp.setZ(i, Math.pow(t, 2.0) * 0.11);
    }
    gGeo.computeVertexNormals();

    this.grassMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDrain: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uDrain;
        varying float vH;
        varying float vRand;
        void main() {
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vRand = fract(sin(dot(wp.xz, vec2(12.9898, 78.233))) * 43758.5453);
          vH = clamp(position.y / 0.62, 0.0, 1.0);

          vec3 p = position;
          // Sweeping wind wave traveling diagonally across the golden meadow
          float gust = sin(uTime * 1.55 + wp.x * 0.65 + wp.z * 0.45) * 0.16
                     + sin(uTime * 3.1 + wp.x * 1.8) * 0.045;
          p.x += gust * vH * vH * (1.0 - uDrain * 0.72);
          p.z += gust * 0.55 * vH * vH;
          // Gentle wilting drop as scene drains
          p.y *= (1.0 - uDrain * 0.32 * vH);

          vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uDrain;
        varying float vH;
        varying float vRand;
        void main() {
          // Deep shaded root → natural olive emerald → translucent backlit golden-amber tip!
          vec3 root = vec3(0.09, 0.14, 0.06);
          vec3 mid = mix(vec3(0.24, 0.42, 0.15), vec3(0.32, 0.48, 0.18), vRand);
          vec3 tip = mix(vec3(0.62, 0.68, 0.24), vec3(0.95, 0.78, 0.36), vRand * 0.75);
          vec3 col = mix(root, mix(mid, tip, smoothstep(0.28, 1.0, vH)), smoothstep(0.0, 0.55, vH));

          // Sad desaturated withered autumn/ash transition
          vec3 dead = mix(vec3(0.09, 0.095, 0.1), vec3(0.28, 0.28, 0.26), vH);
          col = mix(col, dead, clamp(uDrain, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });

    this.grass = new THREE.InstancedMesh(gGeo, this.grassMat, bladeCount);
    this.grass.renderOrder = 6;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bladeCount; i++) {
      const r = 0.75 + Math.pow(Math.random(), 0.7) * 7.8;
      const a = Math.random() * Math.PI * 2;
      dummy.position.set(Math.cos(a) * r, -0.02, Math.sin(a) * r - 0.8);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.18);
      const sy = 0.55 + Math.random() * 0.85;
      dummy.scale.set(0.85 + Math.random() * 0.5, sy, 1);
      dummy.updateMatrix();
      this.grass.setMatrixAt(i, dummy.matrix);
    }
    this.grass.instanceMatrix.needsUpdate = true;
    this.group.add(this.grass);
    this.grassGeo = gGeo;

    // Delicate glowing meadow wildflowers (warm cream, golden buttercup, soft violet)
    this.flowerCount = 95;
    this.fGeo = new THREE.DodecahedronGeometry(0.024, 0);
    this.fMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.flowers = new THREE.InstancedMesh(this.fGeo, this.fMat, this.flowerCount);
    const fColors = [0xfff8dc, 0xffd966, 0xffe0eb, 0xd8c6ff];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < this.flowerCount; i++) {
      const r = 1.0 + Math.random() * 6.5, a = Math.random() * Math.PI * 2;
      dummy.position.set(Math.cos(a) * r, 0.28 + Math.random() * 0.24, Math.sin(a) * r - 0.9);
      dummy.rotation.set(Math.random(), Math.random(), Math.random());
      dummy.scale.set(1.1, 0.55, 1.1);
      dummy.updateMatrix();
      this.flowers.setMatrixAt(i, dummy.matrix);
      tmpCol.set(fColors[i % fColors.length]);
      this.flowers.setColorAt(i, tmpCol);
    }
    this.flowers.instanceMatrix.needsUpdate = true;
    if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
    this.group.add(this.flowers);

    // Backlit glowing bokeh dandelion / pollen seeds swirling gently around your hands
    this.count = 240; this.pos = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * 10.5;
      this.pos[i * 3 + 1] = 0.28 + Math.random() * 4.4;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * 10.5;
    }
    this.pGeo = new THREE.BufferGeometry(); this.pGeo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.bokehTex = makeBokehTexture(96);
    this.pMat = new THREE.PointsMaterial({ map: this.bokehTex, color: 0xfff0be, size: 0.088, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending });
    this.pollen = new THREE.Points(this.pGeo, this.pMat); this.pollen.renderOrder = 22;
    this.group.add(this.pollen);
    this._diff = new THREE.Vector3(); this._pt = new THREE.Vector3();
  }
  setDesaturate(amount) {
    const v = THREE.MathUtils.clamp(amount, 0, 1);
    this.skyMat.uniforms.uDrain.value = v;
    this.grassMat.uniforms.uDrain.value = v;
    this.shafts.forEach(s => s.setOpacity(0.14 * (1 - v)));
    this.pMat.color.set(0xfff0be).lerp(new THREE.Color(0x8a8f98), v);
    this.flowers.visible = v < 0.75;
  }
  update(dt, time, handPositions = []) {
    this.skyMat.uniforms.uTime.value = time;
    this.grassMat.uniforms.uTime.value = time;
    this.shafts.forEach(s => s.update(time));

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.pos[i3] += Math.cos(time * 0.42 + i * 0.7) * 0.19 * dt;
      this.pos[i3 + 1] += (Math.sin(time * 0.65 + i) * 0.09 + 0.06) * dt;
      for (const hp of handPositions) {
        this._pt.set(this.pos[i3], this.pos[i3 + 1], this.pos[i3 + 2]);
        this._diff.subVectors(this._pt, hp);
        const dSq = this._diff.lengthSq();
        if (dSq < 0.28 && dSq > 0.0001) {
          this._diff.divideScalar(Math.sqrt(dSq));
          this.pos[i3] += this._diff.x * dt * 1.7;
          this.pos[i3 + 1] += (this._diff.y + 0.65) * dt * 1.5;
          this.pos[i3 + 2] += this._diff.z * dt * 1.7;
        }
      }
      if (this.pos[i3 + 1] > 4.9) this.pos[i3 + 1] = 0.28;
    }
    this.pGeo.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.skyGeo.dispose(); this.skyMat.dispose();
    this.shafts.forEach(s => s.dispose());
    this.grassGeo.dispose(); this.grassMat.dispose();
    this.fGeo.dispose(); this.fMat.dispose();
    this.pGeo.dispose(); this.pMat.dispose(); this.bokehTex.dispose();
  }
}

// ===========================================================================
// Natural Sculpted Backlit Butterflies (Organic Bezier wings + lift physics)
// ===========================================================================
function makeNaturalButterflyWing(species) {
  const s = 256, c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(14, 128);
  ctx.bezierCurveTo(32, 30, 160, 10, 238, 54);
  ctx.bezierCurveTo(256, 76, 232, 134, 178, 146);
  ctx.bezierCurveTo(214, 178, 186, 232, 126, 240);
  ctx.bezierCurveTo(68, 246, 22, 198, 14, 128);
  ctx.closePath(); ctx.clip();

  const g = ctx.createRadialGradient(28, 128, 12, 124, 128, 200);
  if (species === 'monarch') {
    g.addColorStop(0, '#ffe082'); g.addColorStop(0.54, '#f07c18'); g.addColorStop(0.84, '#6b2206'); g.addColorStop(1, '#120d0a');
  } else if (species === 'morpho') {
    g.addColorStop(0, '#bff3ff'); g.addColorStop(0.45, '#1b94ff'); g.addColorStop(0.78, '#0c3582'); g.addColorStop(1, '#090b10');
  } else {
    g.addColorStop(0, '#fff7cc'); g.addColorStop(0.55, '#ebbf4c'); g.addColorStop(0.84, '#5e4314'); g.addColorStop(1, '#14110c');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(18,12,8,0.68)'; ctx.lineCap = 'round';
  for (const [x0,y0,cx,cy,x1,y1,lw] of [
    [16,126,95,62,224,58,3.6],[16,128,108,92,214,104,3.0],[16,130,102,130,178,144,2.8],
    [16,134,92,168,168,200,2.6],[16,138,68,196,118,232,2.4],
  ]) { ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }

  ctx.strokeStyle = 'rgba(14,10,8,0.9)'; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(14, 128);
  ctx.bezierCurveTo(32, 30, 160, 10, 238, 54);
  ctx.bezierCurveTo(256, 76, 232, 134, 178, 146);
  ctx.bezierCurveTo(214, 178, 186, 232, 126, 240);
  ctx.bezierCurveTo(68, 246, 22, 198, 14, 128);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,250,235,0.72)';
  for (const [px,py,pr] of [[226,64,2.8],[232,82,2.4],[222,100,2.2],[204,122,2.2],[184,186,2.4],[164,212,2.2],[136,228,2.0]]) {
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.4, pr, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

export class ButterflySystem {
  constructor(count = 12) {
    this.group = new THREE.Group(); this.group.renderOrder = 22;
    this.butterflies = []; this.heroState = 'flying'; this.landedTimer = 0; this.heroCooldown = 0;
    const wingGeo = new THREE.PlaneGeometry(0.092, 0.092, 8, 8);
    wingGeo.translate(0.044, 0, 0);
    const wp = wingGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i), wy = wp.getY(i);
      wp.setZ(i, Math.sin((wx / 0.092) * Math.PI) * 0.009 - wy * wy * 0.42);
    }
    wingGeo.computeVertexNormals();
    const bodyGeo = new THREE.CapsuleGeometry(0.0032, 0.048, 4, 8); bodyGeo.rotateX(Math.PI / 2);
    const antL = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,0,-0.025), new THREE.Vector3(-0.009,0.011,-0.044), new THREE.Vector3(-0.016,0.014,-0.054)), 6, 0.0008, 4, false);
    const antR = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,0,-0.025), new THREE.Vector3(0.009,0.011,-0.044), new THREE.Vector3(0.016,0.014,-0.054)), 6, 0.0008, 4, false);
    this.sharedGeos = [wingGeo, bodyGeo, antL, antR]; this.sharedMats = []; this.sharedTexs = [];
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.72 }); this.sharedMats.push(bodyMat);
    const species = ['monarch', 'morpho', 'swallowtail'];

    for (let i = 0; i < count; i++) {
      const tex = makeNaturalButterflyWing(species[i % species.length]); this.sharedTexs.push(tex);
      const wingMat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.35, roughness: 0.34, metalness: 0.16,
        emissive: new THREE.Color(species[i % species.length] === 'morpho' ? 0x0a2e5c : 0x3b2208),
        emissiveIntensity: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.96,
      });
      this.sharedMats.push(wingMat);
      const root = new THREE.Group();
      const rPivot = new THREE.Group(), rWing = new THREE.Mesh(wingGeo, wingMat); rWing.rotation.x = -Math.PI / 2; rPivot.add(rWing);
      const lPivot = new THREE.Group(), lWing = new THREE.Mesh(wingGeo, wingMat); lWing.rotation.x = -Math.PI / 2; lWing.scale.x = -1; lPivot.add(lWing);
      root.add(rPivot, lPivot, new THREE.Mesh(bodyGeo, bodyMat), new THREE.Mesh(antL, bodyMat), new THREE.Mesh(antR, bodyMat));
      root.scale.setScalar(i === 0 ? 1.24 : 0.68 + Math.random() * 0.38);
      this.group.add(root);
      this.butterflies.push({
        root, rPivot, lPivot, phase: Math.random() * 6.28, speed: 0.32 + Math.random() * 0.42,
        radius: 1.25 + Math.random() * 2.8, height: 1.2 + Math.random() * 1.4, isHero: i === 0,
        pos: new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.5, -1.6 - Math.random() * 2.2),
      });
    }
    this.trailCount = 48; this.trailPos = new Float32Array(this.trailCount * 3); this.trailIdx = 0;
    this.trailGeo = new THREE.BufferGeometry(); this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3));
    this.trailTex = makeSoftDotTexture(48);
    this.trailMat = new THREE.PointsMaterial({ map: this.trailTex, color: 0xffe49e, size: 0.042, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
    this.group.add(new THREE.Points(this.trailGeo, this.trailMat));
    this._target = new THREE.Vector3(); this._nextPos = new THREE.Vector3();
  }
  setOpacity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); for (const m of this.sharedMats) m.opacity = v; this.trailMat.opacity = v * 0.65; this.group.visible = v > 0.01; }
  resetHero() { this.heroState = 'flying'; this.landedTimer = 0; this.heroCooldown = 0; }
  update(dt, time, pointers = []) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04); if (this.heroCooldown > 0) this.heroCooldown -= safeDt;
    const openHand = pointers.find(p => p.isOpenPalm && (p.isHand || p.handedness !== 'desktop'));
    for (const b of this.butterflies) {
      const glide = Math.sin(time * 1.25 + b.phase);
      let flapRate = glide > -0.3 ? 17.5 : 2.6, flapAmp = glide > -0.3 ? 1.05 : 0.2;
      const flap = Math.sin(time * flapRate + b.phase) * flapAmp + 0.16;
      const bobLift = -Math.sin(time * flapRate + b.phase) * 0.012;

      if (b.isHero) {
        if (this.heroState === 'flying') {
          this._target.set(Math.cos(time * b.speed + b.phase) * 1.32, 1.44 + Math.sin(time * 1.65 + b.phase) * 0.22 + bobLift, -1.3 + Math.sin(time * b.speed * 0.85) * 0.65);
          b.pos.lerp(this._target, safeDt * 1.6); b.root.position.copy(b.pos); b.root.lookAt(this._target);
          if (openHand && this.heroCooldown <= 0) this.heroState = 'approaching';
        } else if (this.heroState === 'approaching') {
          if (!openHand) this.heroState = 'flying';
          else { this._target.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.028); b.pos.lerp(this._target, safeDt * 2.8); b.root.position.copy(b.pos); b.root.lookAt(this._target); if (b.pos.distanceTo(this._target) < 0.045) { this.heroState = 'landed'; this.landedTimer = 0; } }
        } else if (this.heroState === 'landed') {
          this.landedTimer += safeDt;
          if (!openHand || this.landedTimer >= 3.2) { this.heroState = 'leaving'; this.heroCooldown = 7.0; }
          else { b.pos.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.024); b.root.position.copy(b.pos); flapRate = 1.6; flapAmp = 0.22; }
        } else { b.pos.y += 0.92 * safeDt; b.pos.x += Math.sin(time * 2.2) * 0.45 * safeDt; b.pos.z -= 0.4 * safeDt; b.root.position.copy(b.pos); if (b.pos.y > 3.6) this.heroState = 'flying'; }
        const ti = (this.trailIdx++ % this.trailCount) * 3;
        this.trailPos[ti] = b.pos.x; this.trailPos[ti + 1] = b.pos.y; this.trailPos[ti + 2] = b.pos.z;
        this.trailGeo.attributes.position.needsUpdate = true;
      } else {
        const ang = time * b.speed + b.phase;
        this._nextPos.set(Math.cos(ang) * b.radius, b.height + Math.sin(time * 2.8 + b.phase) * 0.14 + Math.cos(time * 1.4 + b.phase) * 0.22 + bobLift, -1.2 + Math.sin(ang * 1.15) * b.radius);
        b.root.lookAt(this._nextPos); b.root.position.copy(this._nextPos);
      }
      b.rPivot.rotation.z = flap; b.lPivot.rotation.z = -flap;
    }
  }
  dispose() {
    this.sharedGeos.forEach(g => g.dispose()); this.sharedMats.forEach(m => m.dispose());
    this.sharedTexs.forEach(t => t.dispose()); this.trailGeo.dispose(); this.trailMat.dispose(); this.trailTex.dispose();
  }
}

// ===========================================================================
// SCENE 3: Aged Torn Calendar Pages (Arabic Months + Date Grid + Burning Amber Rim)
// ===========================================================================
export class FallingCalendarPages {
  constructor(count = 36) {
    this.count = count;
    const months = [
      ['2019', 'جانفي'], ['2020', 'أفريل'], ['2021', 'جويلية'],
      ['2022', 'أكتوبر'], ['2023', 'فيفري'], ['2024', 'سبتمبر'], ['2025', 'ديسمبر'],
    ];
    this.texs = months.map(([yr, mo]) => {
      const c = document.createElement('canvas'); c.width = 192; c.height = 240;
      const ctx = c.getContext('2d');
      // Aged fibrous yellowed paper gradient
      const bg = ctx.createLinearGradient(0, 0, 192, 240);
      bg.addColorStop(0, '#cfc4ac'); bg.addColorStop(0.55, '#dcd3bf'); bg.addColorStop(1, '#aa9b80');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 192, 240);
      // Burnt/weathered edge vignette
      ctx.strokeStyle = 'rgba(72,46,28,0.45)'; ctx.lineWidth = 10; ctx.strokeRect(0, 0, 192, 240);
      // Classic torn crimson header band
      ctx.fillStyle = '#68201c'; ctx.fillRect(0, 0, 192, 54);
      // Ring binder holes
      ctx.fillStyle = '#1d1b18';
      ctx.beginPath(); ctx.arc(54, 14, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(138, 14, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5eadb'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(`${mo} ${yr}`, 96, 41);
      ctx.fillStyle = '#1e1b18'; ctx.font = 'bold 74px Georgia, serif';
      ctx.fillText(String(1 + Math.floor(Math.random() * 28)), 96, 138);
      // Subtle printed mini calendar grid lines below
      ctx.strokeStyle = 'rgba(40,34,26,0.28)'; ctx.lineWidth = 1.5;
      for (let gx = 24; gx <= 168; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 166); ctx.lineTo(gx, 218); ctx.stroke(); }
      for (let gy = 166; gy <= 218; gy += 17) { ctx.beginPath(); ctx.moveTo(24, gy); ctx.lineTo(168, gy); ctx.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    });

    this.geo = new THREE.PlaneGeometry(0.165, 0.205, 3, 4);
    const p = this.geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i);
      p.setZ(i, Math.sin(y * 14) * 0.015 + x * x * 0.8);
    }
    this.geo.computeVertexNormals();
    this.group = new THREE.Group(); this.group.renderOrder = 19;
    this.mats = this.texs.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, side: THREE.DoubleSide, transparent: true, opacity: 0 }));
    this.items = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.geo, this.mats[i % this.mats.length]);
      m.position.set((Math.random() - 0.5) * 3.4, Math.random() * 3.6 + 0.3, -0.5 - Math.random() * 2.4);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.group.add(m);
      this.items.push({ mesh: m, speed: 0.44 + Math.random() * 0.52, phase: Math.random() * 6.28, rx: (Math.random() - 0.5) * 2.5, ry: (Math.random() - 0.5) * 2.1 });
    }
  }
  setOpacity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); this.mats.forEach(m => m.opacity = v * 0.94); this.group.visible = v > 0.01; }
  update(dt, time) {
    if (!this.group.visible) return;
    for (const it of this.items) {
      it.mesh.position.y -= it.speed * dt;
      it.mesh.position.x += Math.sin(time * 1.45 + it.phase) * 0.26 * dt;
      it.mesh.rotation.x += it.rx * dt; it.mesh.rotation.y += it.ry * dt;
      if (it.mesh.position.y < 0.04) { it.mesh.position.y = 3.55; it.mesh.position.x = (Math.random() - 0.5) * 3.2; }
    }
  }
  dispose() { this.geo.dispose(); this.mats.forEach(m => m.dispose()); this.texs.forEach(t => t.dispose()); }
}

// ===========================================================================
// SCENE 3: Brutalist Damp Poured-Concrete Vault + Caged Edison Filament Bulb + Plaster Debris!
// ===========================================================================
export class ShrinkingRoom {
  constructor({ startRadius = 4.6, minRadius = 1.62, height = 3.6 } = {}) {
    this.startRadius = startRadius; this.minRadius = Math.max(1.55, minRadius); this.height = height;
    this.group = new THREE.Group(); this.group.renderOrder = 4;

    const pbr = makeConcretePBRTextures();
    this.wallTex = pbr.map; this.wallBump = pbr.bump;
    this.wallTex.repeat.set(1.5, 1.0); this.wallBump.repeat.set(1.5, 1.0);

    this.wallMat = new THREE.MeshStandardMaterial({
      map: this.wallTex, bumpMap: this.wallBump, bumpScale: 0.085,
      roughness: 0.84, metalness: 0.08, transparent: true, opacity: 0,
    });
    this.beamMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, metalness: 0.88, roughness: 0.36, transparent: true, opacity: 0 });
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.34, metalness: 0.32, transparent: true, opacity: 0 });
    this.ceilMat = new THREE.MeshStandardMaterial({ color: 0x202329, roughness: 0.96, transparent: true, opacity: 0 });

    const wGeo = new THREE.PlaneGeometry(1, height), beamGeo = new THREE.BoxGeometry(0.18, height, 0.22);
    this.walls = [
      { dir: new THREE.Vector3(0, 0, -1), rotY: 0 }, { dir: new THREE.Vector3(0, 0, 1), rotY: Math.PI },
      { dir: new THREE.Vector3(-1, 0, 0), rotY: Math.PI / 2 }, { dir: new THREE.Vector3(1, 0, 0), rotY: -Math.PI / 2 },
    ].map(cfg => {
      const wrap = new THREE.Group(), panel = new THREE.Mesh(wGeo, this.wallMat);
      const colL = new THREE.Mesh(beamGeo, this.beamMat), colR = new THREE.Mesh(beamGeo, this.beamMat);
      colL.position.set(-0.48, 0, 0.07); colR.position.set(0.48, 0, 0.07);
      wrap.add(panel, colL, colR); wrap.position.y = height * 0.5; wrap.rotation.y = cfg.rotY;
      this.group.add(wrap); return { wrap, panel, colL, colR, dir: cfg.dir };
    });

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.floorMat); this.floor.position.y = 0.002;
    this.ceil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), this.ceilMat); this.ceil.position.y = height;

    // Swinging industrial caged tungsten Edison bulb
    this.lampPivot = new THREE.Group(); this.lampPivot.position.set(0, height, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.68, 6), this.beamMat); cord.position.y = -0.34;
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.09, 10), this.beamMat); socket.position.y = -0.68;
    const cageGeo = new THREE.TorusGeometry(0.095, 0.005, 4, 16);
    const cage1 = new THREE.Mesh(cageGeo, this.beamMat); cage1.position.y = -0.78;
    const cage2 = new THREE.Mesh(cageGeo, this.beamMat); cage2.position.y = -0.78; cage2.rotation.y = Math.PI / 2;
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd79e, transparent: true, opacity: 0 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), this.bulbMat); bulb.position.y = -0.78; bulb.scale.set(0.85, 1.25, 0.85);
    this.haloTex = makeSoftDotTexture(96);
    this.bulbHaloMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xffba6a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const bulbHalo = new THREE.Sprite(this.bulbHaloMat); bulbHalo.scale.set(1.5, 1.5, 1); bulbHalo.position.y = -0.78;
    this.lampShaft = createSoftVolumetricShaft({ topRadius: 0.12, bottomRadius: 1.85, height: 3.1, color: 0xffcb82, opacity: 0 });
    this.lampShaft.mesh.position.y = -2.26;
    this.lampLight = new THREE.PointLight(0xffcb86, 0, 10, 1.35); this.lampLight.position.y = -0.82;
    this.beaconLight = new THREE.PointLight(0xff522c, 0, 8, 1.7); this.beaconLight.position.set(0, height - 0.35, -1.4);
    this.lampPivot.add(cord, socket, cage1, cage2, bulb, bulbHalo, this.lampShaft.mesh, this.lampLight);

    // Falling plaster / dust flakes exploding off the ceiling seams on hydraulic slams!
    const dCount = 260; this.dustPos = new Float32Array(dCount * 3);
    for (let i = 0; i < dCount; i++) {
      this.dustPos[i * 3] = (Math.random() - 0.5) * 4.8;
      this.dustPos[i * 3 + 1] = Math.random() * height;
      this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * 4.8;
    }
    this.dustGeo = new THREE.BufferGeometry(); this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dustMat = new THREE.PointsMaterial({ map: this.haloTex, color: 0xc2c4ca, size: 0.044, transparent: true, opacity: 0, depthWrite: false });
    this.dust = new THREE.Points(this.dustGeo, this.dustMat);

    this.group.add(this.floor, this.ceil, this.lampPivot, this.beaconLight, this.dust);
    this.group.visible = false;
    this._extraGeos = [cord.geometry, socket.geometry, cageGeo, bulb.geometry];
  }
  setState({ radius, opacity, time = 0, moving = false, dt = 0.016, jolt = 0 }) {
    const r = Math.max(this.minRadius, radius), span = r * 2, op = THREE.MathUtils.clamp(opacity, 0, 1);
    this.group.position.set((Math.random() - 0.5) * jolt * 0.048, (Math.random() - 0.5) * jolt * 0.036, 0);
    for (const w of this.walls) { w.wrap.position.x = w.dir.x * r; w.wrap.position.z = w.dir.z * r; w.panel.scale.set(span, 1, 1); w.colL.position.x = -r * 0.94; w.colR.position.x = r * 0.94; }
    this.floor.scale.set(span, span, 1); this.ceil.scale.set(span, span, 1);
    this.wallMat.opacity = op; this.beamMat.opacity = op; this.floorMat.opacity = op; this.ceilMat.opacity = op;

    const swing = moving ? 0.34 + jolt * 0.28 : 0.07;
    this.lampPivot.rotation.z = Math.sin(time * 2.2) * swing;
    this.lampPivot.rotation.x = Math.cos(time * 1.45) * swing * 0.6;
    const flicker = (jolt > 0.35 ? 0.45 + Math.random() * 0.55 : 0.84 + 0.16 * Math.sin(time * 23.0) * Math.sin(time * 6.7));
    this.bulbMat.opacity = op * flicker;
    this.bulbHaloMat.opacity = op * 0.78 * flicker;
    this.lampShaft.setOpacity(op * 0.17 * flicker);
    this.lampShaft.update(time);
    this.lampLight.intensity = op * 6.4 * flicker;
    this.beaconLight.intensity = op * (moving ? (1.6 + 1.8 * Math.sin(time * 4.5)) : 0.52);
    this.dustMat.opacity = op * (moving || jolt > 0.2 ? 0.78 : 0.18);
    if (op > 0.01) {
      for (let i = 0; i < this.dustPos.length / 3; i++) {
        this.dustPos[i * 3 + 1] -= (moving ? 1.45 : 0.18) * dt;
        if (this.dustPos[i * 3 + 1] < 0.04) {
          this.dustPos[i * 3] = (Math.random() - 0.5) * r * 1.92;
          this.dustPos[i * 3 + 1] = this.height - 0.08;
          this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * r * 1.92;
        }
      }
      this.dustGeo.attributes.position.needsUpdate = true;
    }
    this.group.visible = op > 0.01;
  }
  dispose() {
    this.walls[0].panel.geometry.dispose(); this.walls[0].colL.geometry.dispose();
    this.floor.geometry.dispose(); this.ceil.geometry.dispose();
    this._extraGeos.forEach(g => g.dispose());
    this.wallMat.dispose(); this.beamMat.dispose(); this.floorMat.dispose(); this.ceilMat.dispose();
    this.bulbMat.dispose(); this.bulbHaloMat.dispose(); this.haloTex.dispose();
    this.lampShaft.dispose(); this.dustGeo.dispose(); this.dustMat.dispose();
    this.wallTex.dispose(); this.wallBump.dispose();
  }
}

// ===========================================================================
// SCENE 3: Oxidized Antique Brass & Glass Horology Clocks
// ===========================================================================
export class FloatingClocks {
  constructor(count = 6) {
    this.group = new THREE.Group(); this.group.renderOrder = 16;
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d'), bg = ctx.createRadialGradient(256, 256, 28, 256, 256, 248);
    bg.addColorStop(0, '#dbd2bd'); bg.addColorStop(0.7, '#bcae93'); bg.addColorStop(0.92, '#7d705c'); bg.addColorStop(1, '#3e3529');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(256, 256, 244, 0, Math.PI * 2); ctx.fill();
    // Guilloché inner decorative ring
    ctx.strokeStyle = 'rgba(42,36,28,0.45)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(256, 256, 178, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(256, 256, 120, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, isH = i % 5 === 0;
      ctx.strokeStyle = isH ? '#181512' : '#4a4236'; ctx.lineWidth = isH ? 8 : 2.5;
      ctx.beginPath(); ctx.moveTo(256 + Math.cos(a) * (isH ? 186 : 206), 256 + Math.sin(a) * (isH ? 186 : 206));
      ctx.lineTo(256 + Math.cos(a) * 224, 256 + Math.sin(a) * 224); ctx.stroke();
    }
    const nums = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    ctx.fillStyle = '#1b1713'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 34px Georgia, serif';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; ctx.fillText(nums[i], 256 + Math.cos(a) * 148, 256 + Math.sin(a) * 148); }
    // Subtle aged hairline glass crack across dial
    ctx.strokeStyle = 'rgba(255,250,240,0.45)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(86, 120); ctx.lineTo(190, 210); ctx.lineTo(240, 255); ctx.lineTo(318, 390); ctx.stroke();

    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.faceGeo = new THREE.CircleGeometry(0.24, 36); this.rimGeo = new THREE.TorusGeometry(0.248, 0.022, 12, 36);
    this.backGeo = new THREE.CylinderGeometry(0.252, 0.252, 0.06, 36); this.backGeo.rotateX(Math.PI / 2);
    this.faceMat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.42, transparent: true, opacity: 0 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: 0x5c482e, metalness: 0.9, roughness: 0.34, transparent: true, opacity: 0 });
    this.handMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.78, roughness: 0.28, transparent: true, opacity: 0 });
    this.secMat = new THREE.MeshStandardMaterial({ color: 0x7a1e1c, metalness: 0.45, roughness: 0.32, transparent: true, opacity: 0 });
    this.glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0 });

    const makeArrow = (len, w) => {
      const s = new THREE.Shape();
      s.moveTo(-w * 0.5, -len * 0.16); s.lineTo(w * 0.5, -len * 0.16); s.lineTo(w * 0.28, len * 0.78);
      s.lineTo(w * 0.95, len * 0.78); s.lineTo(0, len); s.lineTo(-w * 0.95, len * 0.78); s.lineTo(-w * 0.28, len * 0.78);
      s.closePath(); return new THREE.ShapeGeometry(s);
    };
    this.hourGeo = makeArrow(0.115, 0.015); this.minGeo = makeArrow(0.172, 0.011); this.secGeo = makeArrow(0.194, 0.0055);
    this.pinGeo = new THREE.CircleGeometry(0.014, 12);

    this.items = [];
    const buildClock = scale => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.backGeo, this.rimMat); body.position.z = -0.03;
      const hourPivot = new THREE.Group(); hourPivot.position.z = 0.008; hourPivot.add(new THREE.Mesh(this.hourGeo, this.handMat));
      const minPivot = new THREE.Group(); minPivot.position.z = 0.013; minPivot.add(new THREE.Mesh(this.minGeo, this.handMat));
      const secPivot = new THREE.Group(); secPivot.position.z = 0.018; secPivot.add(new THREE.Mesh(this.secGeo, this.secMat));
      const pin = new THREE.Mesh(this.pinGeo, this.rimMat); pin.position.z = 0.021;
      const glass = new THREE.Mesh(this.faceGeo, this.glassMat); glass.position.z = 0.025;
      g.add(body, new THREE.Mesh(this.faceGeo, this.faceMat), new THREE.Mesh(this.rimGeo, this.rimMat), hourPivot, minPivot, secPivot, pin, glass);
      g.scale.setScalar(scale); return { mesh: g, hourPivot, minPivot, secPivot };
    };
    const giant = buildClock(3.65); giant.mesh.position.set(0, 1.9, -1.59); this.group.add(giant.mesh);
    this.items.push({ ...giant, baseY: 1.9, phase: 0, secAngle: 0, minAngle: 0, hourAngle: 0, isGiant: true });
    for (let i = 0; i < count; i++) {
      const cl = buildClock(0.95), ang = (i / count) * Math.PI * 2 + 0.35, dist = 1.46 + (i % 2) * 0.12;
      cl.mesh.position.set(Math.sin(ang) * dist, 1.45 + (i % 3) * 0.34, -Math.cos(ang) * dist); this.group.add(cl.mesh);
      this.items.push({ ...cl, baseY: cl.mesh.position.y, phase: i * 1.13, secAngle: Math.random() * 6.28, minAngle: Math.random() * 6.28, hourAngle: Math.random() * 6.28, isGiant: false });
    }
  }
  tickStep() { for (const it of this.items) { it.secAngle -= (Math.PI * 2) / 60; it.minAngle -= (Math.PI * 2) / 600; it.hourAngle -= (Math.PI * 2) / 7200; } }
  setOpacity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this.faceMat.opacity = v * 0.88; this.rimMat.opacity = v; this.handMat.opacity = v; this.secMat.opacity = v;
    this.glassMat.opacity = v * 0.11; this.group.visible = v > 0.01;
  }
  update(time, headPos, raceSpeed = 0) {
    if (!this.group.visible) return;
    for (const it of this.items) {
      if (it.isGiant) {
        it.hourPivot.rotation.z -= raceSpeed * 0.04; it.minPivot.rotation.z -= raceSpeed * 0.25; it.secPivot.rotation.z -= raceSpeed * 1.15;
        if (raceSpeed === 0) it.secPivot.rotation.z = THREE.MathUtils.lerp(it.secPivot.rotation.z, it.secAngle, 0.32);
      } else {
        it.mesh.position.y = it.baseY + Math.sin(time * 0.72 + it.phase) * 0.05; if (headPos) it.mesh.lookAt(headPos);
        it.hourPivot.rotation.z = THREE.MathUtils.lerp(it.hourPivot.rotation.z, it.hourAngle - time * 0.02, 0.25);
        it.minPivot.rotation.z = THREE.MathUtils.lerp(it.minPivot.rotation.z, it.minAngle - time * 0.08 - raceSpeed * 0.15, 0.25);
        it.secPivot.rotation.z = THREE.MathUtils.lerp(it.secPivot.rotation.z, it.secAngle - raceSpeed * 0.65, 0.35);
      }
    }
  }
  dispose() {
    this.faceGeo.dispose(); this.rimGeo.dispose(); this.backGeo.dispose(); this.hourGeo.dispose(); this.minGeo.dispose(); this.secGeo.dispose(); this.pinGeo.dispose();
    this.faceMat.dispose(); this.rimMat.dispose(); this.handMat.dispose(); this.secMat.dispose(); this.glassMat.dispose(); this.tex.dispose();
  }
}

// ===========================================================================
// SCENE 3: Torn Glossy Photo Shards w/ Luminous Golden Kintsugi Reassembly Glow
// ===========================================================================
export class ShreddedPhoto {
  constructor(texture, { width = 1.28, height = 0.96, count = 28 } = {}) {
    this.group = new THREE.Group(); this.group.renderOrder = 24;
    this.width = width; this.height = height; this.state = 'shattered';
    this.frontMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.28, metalness: 0.08, emissive: new THREE.Color(0x281e12), emissiveIntensity: 0.25, side: THREE.DoubleSide });
    this.backMat = new THREE.MeshBasicMaterial({ color: 0xe6dcc8, side: THREE.DoubleSide, toneMapped: false });
    this.haloTex = makeSoftDotTexture(128);
    this.glowMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xffd788, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.glow = new THREE.Sprite(this.glowMat);
    this.glow.scale.set(width * 2.1, height * 2.1, 1); this.glow.position.z = -0.05;
    this.group.add(this.glow);

    const seeds = []; for (let i = 0; i < count; i++) seeds.push([0.06 + Math.random() * 0.88, 0.06 + Math.random() * 0.88]);
    const clipPoly = (poly, nx, ny, c) => {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
        if (da <= 0) { out.push(a); if (db > 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
        else if (db <= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      return out;
    };

    this.pieces = []; this.geos = [];
    for (let i = 0; i < seeds.length; i++) {
      const [sx, sy] = seeds[i]; let poly = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (let j = 0; j < seeds.length; j++) { if (i === j) continue; const [ox, oy] = seeds[j], nx = ox - sx, ny = oy - sy; poly = clipPoly(poly, nx, ny, nx * (sx + ox) * 0.5 + ny * (sy + oy) * 0.5); if (poly.length < 3) break; }
      if (poly.length < 3) continue;
      let cx = 0, cy = 0; for (const p of poly) { cx += p[0]; cy += p[1]; } cx /= poly.length; cy /= poly.length;
      const jagged = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k], b = poly[(k + 1) % poly.length]; jagged.push(a);
        const ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey);
        if (len > 0.06) {
          const nx = -ey / len, ny = ex / len, steps = len > 0.16 ? 3 : 2;
          for (let s = 1; s < steps; s++) { const t = s / steps, rip = (Math.random() - 0.5) * 0.015; jagged.push([THREE.MathUtils.clamp(a[0] + ex * t + nx * rip, 0, 1), THREE.MathUtils.clamp(a[1] + ey * t + ny * rip, 0, 1)]); }
        }
      }
      const verts = [], uvs = [], indices = [], expand = 1.03;
      verts.push(0, 0, 0); uvs.push(cx, cy);
      for (let k = 0; k < jagged.length; k++) { const pu = jagged[k][0], pv = jagged[k][1]; verts.push((pu - cx) * width * expand, (pv - cy) * height * expand, 0); uvs.push(pu, pv); }
      for (let k = 1; k <= jagged.length; k++) indices.push(0, k, k === jagged.length ? 1 : k + 1);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals(); this.geos.push(geo);

      const pieceGroup = new THREE.Group(), front = new THREE.Mesh(geo, this.frontMat), back = new THREE.Mesh(geo, this.backMat);
      front.position.z = 0.002; back.scale.setScalar(1.016); pieceGroup.add(back, front); pieceGroup.renderOrder = 24;
      const tx = (cx - 0.5) * width, ty = (cy - 0.5) * height, tz = i * 0.0003;
      const scX = tx * 1.65 + (Math.random() - 0.5) * 0.72, scY = ty * 1.55 + (Math.random() - 0.5) * 0.52, scZ = (Math.random() - 0.5) * 0.65;
      const scRot = new THREE.Euler((Math.random() - 0.5) * 1.35, (Math.random() - 0.5) * 1.35, (Math.random() - 0.5) * 1.45);
      pieceGroup.position.set(scX, scY, scZ); pieceGroup.rotation.copy(scRot); this.group.add(pieceGroup);
      this.pieces.push({ mesh: pieceGroup, targetPos: new THREE.Vector3(tx, ty, tz), scatterPos: new THREE.Vector3(scX, scY, scZ), scatterRot: scRot, orbitAngle: Math.random() * 6.28, orbitRadius: 1.15 + Math.random() * 0.7, orbitY: (Math.random() - 0.4) * 0.85, phase: Math.random() * 6.28 });
    }
    this._v = new THREE.Vector3();
  }
  setState(s) { this.state = s; }
  update(dt, time) {
    const safeDt = Math.min(dt, 0.04);
    const targetGlow = this.state === 'assembling' || this.state === 'whole' ? 0.52 : 0.06;
    this.glowMat.opacity = THREE.MathUtils.lerp(this.glowMat.opacity, targetGlow, safeDt * 2.5);
    this.backMat.color.lerp(new THREE.Color(this.state === 'assembling' ? 0xffdfa0 : 0xe6dcc8), safeDt * 2.0);
    for (const p of this.pieces) {
      if (this.state === 'shattered') {
        this._v.set(p.scatterPos.x + Math.sin(time * 0.85 + p.phase) * 0.04, p.scatterPos.y + Math.cos(time * 0.72 + p.phase) * 0.04, p.scatterPos.z);
        p.mesh.position.lerp(this._v, Math.min(1, safeDt * 3.5));
        p.mesh.rotation.x = p.scatterRot.x + Math.sin(time * 0.78 + p.phase) * 0.14;
        p.mesh.rotation.y = p.scatterRot.y + Math.cos(time * 0.62 + p.phase) * 0.14;
        p.mesh.rotation.z = p.scatterRot.z;
      } else if (this.state === 'assembling' || this.state === 'whole') {
        const rate = Math.min(1, safeDt * 5.2);
        p.mesh.position.lerp(p.targetPos, rate);
        p.mesh.rotation.x = THREE.MathUtils.lerp(p.mesh.rotation.x, 0, rate);
        p.mesh.rotation.y = THREE.MathUtils.lerp(p.mesh.rotation.y, 0, rate);
        p.mesh.rotation.z = THREE.MathUtils.lerp(p.mesh.rotation.z, 0, rate);
      } else if (this.state === 'orbiting') {
        p.orbitAngle += safeDt * 0.62;
        this._v.set(Math.cos(p.orbitAngle) * p.orbitRadius, p.orbitY + Math.sin(time * 1.2 + p.phase) * 0.08, Math.sin(p.orbitAngle) * p.orbitRadius + 1.35);
        p.mesh.position.lerp(this._v, Math.min(1, safeDt * 2.0));
        p.mesh.rotation.x += safeDt * 0.65; p.mesh.rotation.y += safeDt * 0.88;
      }
    }
  }
  dispose() { this.geos.forEach(g => g.dispose()); this.frontMat.dispose(); this.backMat.dispose(); this.glowMat.dispose(); this.haloTex.dispose(); }
}

// ===========================================================================
// SCENE 4: Breath-Taking Sanctuary of Reunion & Prayer
// (Mirror-still rippled water reflection plane + twilight-dawn starry sky + 48 glowing
// ascending rice-paper sky lanterns + diagonal heaven beams + braided particle-ribbon lifelines!)
// ===========================================================================
export class CathedralOfLight {
  constructor() {
    this.group = new THREE.Group();
    this.dotTex = makeSoftDotTexture(64);
    this.bokehTex = makeBokehTexture(96);

    // Twilight-to-Dawn Sanctuary Sky Dome w/ twinkling stars & distant nebula mist
    this.skyGeo = new THREE.SphereGeometry(42, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
          vec3 zenith = vec3(0.015, 0.022, 0.055);
          vec3 mid = vec3(0.068, 0.058, 0.095);
          vec3 dawn = vec3(0.38, 0.21, 0.12);
          vec3 col = mix(dawn, mix(mid, zenith, smoothstep(0.18, 0.85, h)), smoothstep(0.0, 0.42, h));

          // Soft warm sacred glow behind Mom & Dad (-Z horizon)
          vec3 glowDir = normalize(vec3(0.0, 0.12, -1.0));
          float g = pow(max(dot(d, glowDir), 0.0), 6.0);
          col += vec3(0.85, 0.56, 0.28) * g * 0.58;

          // Subtle twinkling celestial starfield
          vec2 sg = floor(d.xz / (h + 0.35) * 95.0);
          float starRnd = hash(sg);
          if (starRnd > 0.986 && h > 0.08) {
            float tw = 0.5 + 0.5 * sin(uTime * 2.5 + starRnd * 140.0);
            col += vec3(1.0, 0.92, 0.78) * tw * 0.85;
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide, depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat); this.skyDome.renderOrder = -18;
    this.group.add(this.skyDome);

    // Infinite Mirror-Still Shallow Water Floor reflecting lantern glow & gentle circular ripples!
    this.floorGeo = new THREE.CircleGeometry(26, 64); this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vWp; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWp = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; varying vec3 vWp;
        void main(){
          float r = length(vWp.xz);
          float rParents = length(vWp.xz - vec2(0.0, -2.0));
          float rip = sin(r * 11.0 - uTime * 1.4) * 0.04 * exp(-r * 0.18)
                    + sin(rParents * 14.0 - uTime * 1.9) * 0.07 * exp(-rParents * 0.32);
          vec3 N = normalize(vec3(rip, 1.0, rip * 0.8));
          vec3 V = normalize(cameraPosition - vWp);
          float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

          vec3 base = vec3(0.012, 0.014, 0.024);
          vec3 goldRefl = vec3(0.95, 0.68, 0.36) * (0.28 + 0.72 * exp(-abs(vWp.x) * 0.45) * smoothstep(2.0, -6.0, vWp.z));
          vec3 col = mix(base, goldRefl, clamp(fresnel * 0.75 + exp(-rParents * 0.55) * 0.38, 0.0, 0.92));
          float a = 1.0 - smoothstep(14.0, 25.0, r);
          gl_FragColor = vec4(col, a * 0.94);
        }
      `,
      transparent: true, depthWrite: false,
    });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floor.position.y = -0.012; this.floor.renderOrder = -3;
    this.group.add(this.floor);

    // 46 Ascending Glowing Rice-Paper Prayer Lanterns (pure touching cinema magic!)
    this.lanternTex = makeLanternTexture();
    this.lanternBodyGeo = new THREE.CylinderGeometry(0.11, 0.082, 0.24, 12, 1, true);
    this.lanternRimGeo = new THREE.TorusGeometry(0.082, 0.008, 6, 12);
    this.lanternBodyMat = new THREE.MeshBasicMaterial({ map: this.lanternTex, side: THREE.DoubleSide, transparent: true, opacity: 0.94 });
    this.lanternRimMat = new THREE.MeshBasicMaterial({ color: 0x3b1f0d });
    this.lanternGlowMat = new THREE.SpriteMaterial({ map: this.dotTex, color: 0xffb852, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    this.lanterns = [];
    for (let i = 0; i < 46; i++) {
      const lg = new THREE.Group();
      const body = new THREE.Mesh(this.lanternBodyGeo, this.lanternBodyMat);
      const rim = new THREE.Mesh(this.lanternRimGeo, this.lanternRimMat); rim.rotation.x = Math.PI / 2; rim.position.y = -0.12;
      const glow = new THREE.Sprite(this.lanternGlowMat); glow.scale.set(0.75, 0.75, 1); glow.position.y = -0.02;
      lg.add(glow, body, rim);
      const rad = 2.0 + Math.random() * 11.5;
      const ang = (i / 46) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      lg.position.set(Math.cos(ang) * rad, 0.4 + Math.random() * 9.5, Math.sin(ang) * rad - 2.2);
      const sc = 0.65 + Math.random() * 0.95; lg.scale.setScalar(sc);
      this.group.add(lg);
      this.lanterns.push({ group: lg, speed: 0.14 + Math.random() * 0.24, phase: Math.random() * 6.28, baseX: lg.position.x });
    }

    // Sweeping diagonal golden god-rays descending softly onto the sanctuary
    this.shafts = [];
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1, row = Math.floor(i / 2);
      const s = createSoftVolumetricShaft({ topRadius: 0.3, bottomRadius: 1.45, height: 11.5, color: 0xffd78c, opacity: 0.11 });
      s.mesh.position.set(side * (2.4 + row * 1.1), 5.2, -3.5 - row * 2.5);
      s.mesh.rotation.z = side * -0.16;
      this.group.add(s.mesh); this.shafts.push(s);
    }

    // Warm golden bokeh stardust motes floating lazily upward
    this.starCount = 280; this.starPos = new Float32Array(this.starCount * 3);
    for (let i = 0; i < this.starCount; i++) {
      const r = 1.4 + Math.random() * 10.5, a = Math.random() * Math.PI * 2;
      this.starPos[i * 3] = Math.cos(a) * r;
      this.starPos[i * 3 + 1] = 0.15 + Math.random() * 6.8;
      this.starPos[i * 3 + 2] = Math.sin(a) * r - 1.6;
    }
    this.starGeo = new THREE.BufferGeometry(); this.starGeo.setAttribute('position', new THREE.BufferAttribute(this.starPos, 3));
    this.starMat = new THREE.PointsMaterial({ map: this.bokehTex, color: 0xffe4a8, size: 0.095, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending });
    this.stars = new THREE.Points(this.starGeo, this.starMat);
    this.group.add(this.stars);

    // Luminous braided particle-ribbon lifelines connecting Mom & Dad's hearts to your hands!
    this.ribbonCount = 90;
    this.ribbonPos = new Float32Array(this.ribbonCount * 3);
    this.ribbonGeo = new THREE.BufferGeometry();
    this.ribbonGeo.setAttribute('position', new THREE.BufferAttribute(this.ribbonPos, 3));
    this.ribbonMat = new THREE.PointsMaterial({ map: this.dotTex, color: 0xffeba8, size: 0.068, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ribbons = new THREE.Points(this.ribbonGeo, this.ribbonMat);
    this.ribbons.renderOrder = 27; this.ribbons.frustumCulled = false;
    this.group.add(this.ribbons);
    this._mid = new THREE.Vector3(); this._pt = new THREE.Vector3();
  }
  updateThreads(momPos, dadPos, handTarget, strength, time) {
    if (strength <= 0.02) { this.ribbonMat.opacity = 0; return; }
    this.ribbonMat.opacity = Math.min(1, strength);
    const half = this.ribbonCount / 2;
    const fillSide = (from, offsetIdx, phaseOff) => {
      this._mid.copy(from).lerp(handTarget, 0.5);
      this._mid.y += Math.sin(time * 2.2 + phaseOff) * 0.16 + 0.22;
      const curve = new THREE.QuadraticBezierCurve3(from, this._mid, handTarget);
      for (let i = 0; i < half; i++) {
        const t = ((i / half) + time * 0.28 + phaseOff) % 1.0;
        curve.getPoint(t, this._pt);
        const swirl = Math.sin(t * Math.PI) * 0.065;
        const idx = (offsetIdx + i) * 3;
        this.ribbonPos[idx] = this._pt.x + Math.cos(time * 3.8 + i) * swirl;
        this.ribbonPos[idx + 1] = this._pt.y + Math.sin(time * 4.2 + i * 0.8) * swirl;
        this.ribbonPos[idx + 2] = this._pt.z + Math.cos(time * 3.2 + i * 0.5) * swirl * 0.5;
      }
    };
    fillSide(momPos, 0, 0);
    fillSide(dadPos, half, 0.5);
    this.ribbonGeo.attributes.position.needsUpdate = true;
  }
  update(dt, time) {
    this.skyMat.uniforms.uTime.value = time;
    this.floorMat.uniforms.uTime.value = time;
    this.shafts.forEach(s => s.update(time));
    for (const l of this.lanterns) {
      l.group.position.y += l.speed * dt;
      l.group.position.x = l.baseX + Math.sin(time * 0.55 + l.phase) * 0.22;
      l.group.rotation.z = Math.sin(time * 0.8 + l.phase) * 0.06;
      if (l.group.position.y > 10.2) l.group.position.y = 0.25;
    }
    for (let i = 0; i < this.starCount; i++) {
      this.starPos[i * 3 + 1] += Math.sin(time * 0.5 + i) * 0.04 * dt + 0.075 * dt;
      if (this.starPos[i * 3 + 1] > 7.1) this.starPos[i * 3 + 1] = 0.15;
    }
    this.starGeo.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.skyGeo.dispose(); this.skyMat.dispose();
    this.floorGeo.dispose(); this.floorMat.dispose();
    this.lanternTex.dispose(); this.lanternBodyGeo.dispose(); this.lanternRimGeo.dispose();
    this.lanternBodyMat.dispose(); this.lanternRimMat.dispose(); this.lanternGlowMat.dispose();
    this.shafts.forEach(s => s.dispose());
    this.starGeo.dispose(); this.starMat.dispose();
    this.ribbonGeo.dispose(); this.ribbonMat.dispose();
    this.dotTex.dispose(); this.bokehTex.dispose();
  }
}

export function createMemoryCloud(texture, size = 1.02) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      void main(){
        vec2 c = (vUv - 0.5) * 2.0; float dist = length(c * vec2(1.0, 1.12));
        float soft = smoothstep(1.0, 0.34, dist);
        float rim = smoothstep(0.92, 0.56, dist) * smoothstep(0.32, 0.68, dist);
        float alpha = soft * uOpacity;
        if (alpha < 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        // Painterly glowing warm golden double-exposure halo rim
        vec3 col = tex.rgb * 1.05 + vec3(1.0, 0.86, 0.58) * rim * 0.42;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(size, size * 0.82), mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 22;
  return {
    mesh,
    update(t, o) { mat.uniforms.uTime.value = t; mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(o, 0, 1); mesh.visible = o > 0.01; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ===========================================================================
// SCENE 5: Sculpted Luminous Islamic Archway Portal (Mihrab of Radiant Dawn!)
// (NO bare CircleGeometry/RingGeometry! Layered ogee arches + spilling floor light carpet + anamorphic glare!)
// ===========================================================================
function createOgeeArchShape(halfW, straightH, peakH) {
  const s = new THREE.Shape();
  s.moveTo(-halfW, 0);
  s.lineTo(-halfW, straightH);
  s.bezierCurveTo(-halfW, straightH + (peakH - straightH) * 0.55, -halfW * 0.25, peakH * 0.92, 0, peakH);
  s.bezierCurveTo(halfW * 0.25, peakH * 0.92, halfW, straightH + (peakH - straightH) * 0.55, halfW, straightH);
  s.lineTo(halfW, 0);
  s.closePath();
  return s;
}

export function createLightPortal() {
  const group = new THREE.Group(); group.renderOrder = 18;

  // Inner blinding radiant doorway light
  const innerGeo = new THREE.ShapeGeometry(createOgeeArchShape(1.08, 1.85, 3.25), 24);
  const innerMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity; uniform float uTime; varying vec2 vUv;
      void main(){
        float h = clamp(vUv.y / 3.25, 0.0, 1.0);
        float pulse = 0.94 + 0.06 * sin(uTime * 1.4);
        vec3 col = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.8, 0.42), h * 0.72) * pulse;
        float glow = 1.0 - smoothstep(0.65, 1.25, abs(vUv.x));
        gl_FragColor = vec4(col, uOpacity * (0.68 + 0.32 * glow));
      }
    `,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat); innerMesh.position.y = -1.65;

  // Ornate triple glowing architectural archway frames
  const frameGeos = [], frameMats = [];
  for (let i = 0; i < 3; i++) {
    const sc = 1.0 + i * 0.14;
    const outerS = createOgeeArchShape(1.12 * sc, 1.88 * sc, 3.3 * sc);
    const hole = new THREE.Path(createOgeeArchShape(1.02 * sc, 1.82 * sc, 3.16 * sc).getPoints(24));
    outerS.holes.push(hole);
    const g = new THREE.ShapeGeometry(outerS, 24); frameGeos.push(g);
    const m = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xfff4d0 : 0xffcf78,
      transparent: true, opacity: 0, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    frameMats.push(m);
    const fMesh = new THREE.Mesh(g, m);
    fMesh.position.set(0, -1.65, 0.04 + i * 0.09);
    group.add(fMesh);
  }

  // Radiant golden light-carpet spilling across the ground toward the viewer's feet!
  const carpetGeo = new THREE.PlaneGeometry(2.6, 5.2).rotateX(-Math.PI / 2);
  const carpetMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity; varying vec2 vUv;
      void main(){
        float widthFade = 1.0 - smoothstep(0.05, 0.5, abs(vUv.x - 0.5));
        float lenFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.06, vUv.y);
        float a = widthFade * lenFade * uOpacity * 0.42;
        if (a < 0.005) discard;
        gl_FragColor = vec4(1.0, 0.88, 0.62, a);
      }
    `,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const carpet = new THREE.Mesh(carpetGeo, carpetMat);
  carpet.position.set(0, -1.64, 2.55);

  const haloTex = makeSoftDotTexture(128);
  const flareTex = makeAnamorphicFlareTexture();
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: 0xffd578, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat); halo.scale.set(6.8, 7.6, 1); halo.position.set(0, 0.1, -0.2);

  const flareMat = new THREE.SpriteMaterial({ map: flareTex, color: 0xffe4a6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const flare = new THREE.Sprite(flareMat); flare.scale.set(11.5, 1.05, 1); flare.position.set(0, 0.25, 0.1);

  group.add(halo, innerMesh, carpet, flare);
  group.position.set(0, 1.72, -3.7);
  group.visible = false;

  return {
    group,
    setState(openAmount, op, time = 0) {
      const s = THREE.MathUtils.clamp(openAmount, 0.01, 1.38);
      group.scale.set(s, s, 1);
      innerMat.uniforms.uOpacity.value = op * 0.92;
      innerMat.uniforms.uTime.value = time;
      frameMats.forEach((m, i) => { m.opacity = op * (0.85 - i * 0.24); });
      carpetMat.uniforms.uOpacity.value = op;
      haloMat.opacity = op * 0.72;
      flareMat.opacity = op * 0.68;
      group.visible = op > 0.01;
    },
    dispose() {
      innerGeo.dispose(); innerMat.dispose();
      frameGeos.forEach(g => g.dispose()); frameMats.forEach(m => m.dispose());
      carpetGeo.dispose(); carpetMat.dispose();
      haloMat.dispose(); flareMat.dispose(); haloTex.dispose(); flareTex.dispose();
    },
  };
}

export function createMosqueAtmosphere() {
  const group = new THREE.Group(); group.renderOrder = 20;
  const shafts = [];
  for (let i = 0; i < 4; i++) {
    const s = createSoftVolumetricShaft({ topRadius: 0.35, bottomRadius: 2.15, height: 9.2, color: 0xffe8b0, opacity: 0 });
    s.mesh.position.set(-2.6 + i * 1.7, 3.6, -2.5 + (i % 2) * 0.6);
    s.mesh.rotation.z = -0.34; s.mesh.rotation.x = 0.14;
    group.add(s.mesh); shafts.push(s);
  }
  const dustCount = 300, pos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 9.5;
    pos[i * 3 + 1] = 0.25 + Math.random() * 4.4;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 9.5;
  }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const bokehTex = makeBokehTexture(96);
  const dustMat = new THREE.PointsMaterial({ color: 0xfff0c6, size: 0.068, map: bokehTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  group.add(new THREE.Points(dustGeo, dustMat));
  return {
    group,
    setIntensity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); shafts.forEach(s => s.setOpacity(v * 0.18)); dustMat.opacity = v * 0.72; group.visible = v > 0.01; },
    update(dt, time) {
      if (!group.visible) return;
      shafts.forEach(s => s.update(time));
      for (let i = 0; i < dustCount; i++) {
        pos[i * 3 + 1] += Math.sin(time * 0.4 + i) * 0.04 * dt + 0.03 * dt;
        pos[i * 3] += Math.cos(time * 0.3 + i * 0.7) * 0.03 * dt;
        if (pos[i * 3 + 1] > 4.8) pos[i * 3 + 1] = 0.25;
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
    dispose() { shafts.forEach(s => s.dispose()); dustGeo.dispose(); dustMat.dispose(); bokehTex.dispose(); },
  };
}

export function createSkyGradient() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(0x0b1320) }, uBottom: { value: new THREE.Color(0x142030) } },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vPos; void main(){ float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.25, 0.9, h)), 1.0); }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const geo = new THREE.SphereGeometry(48, 24, 16), mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -20;
  return { mesh, setColors(t, b) { mat.uniforms.uTop.value.set(t); mat.uniforms.uBottom.value.set(b); }, dispose() { geo.dispose(); mat.dispose(); } };
}

export class ParticleBurst {
  constructor({ count = 360, size = 0.068, color = 0xffe29c, additive = true } = {}) {
    this.count = count; this.pos = new Float32Array(count * 3); this.vel = new Float32Array(count * 3);
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.tex = additive ? makeBokehTexture(96) : makeSoftDotTexture(64);
    this.mat = new THREE.PointsMaterial({ color, size, map: this.tex, transparent: true, opacity: 0, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(this.geo, this.mat); this.points.visible = false; this.points.frustumCulled = false; this.points.renderOrder = 22;
    this.active = false; this.age = 0; this.duration = 4.5; this.wind = new THREE.Vector3(); this.lift = 0.4; this.convergeTarget = null;
  }
  emit({ origin, spread = 0.28, color = null, wind = null, lift = 0.5, speed = 0.75, duration = 4.5, convergeTarget = null }) {
    if (color !== null) this.mat.color.set(color); if (wind) this.wind.copy(wind); else this.wind.set(0, 0, 0);
    this.lift = lift; this.duration = duration; this.convergeTarget = convergeTarget; this.age = 0;
    this.active = true; this.points.visible = true; this.mat.opacity = 1;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.pos[i3] = origin.x + (Math.random() - 0.5) * spread;
      this.pos[i3 + 1] = origin.y + (Math.random() - 0.5) * spread * 1.4;
      this.pos[i3 + 2] = origin.z + (Math.random() - 0.5) * spread;
      this.vel[i3] = (Math.random() - 0.5) * speed;
      this.vel[i3 + 1] = Math.random() * 0.9 * speed + lift * 0.5;
      this.vel[i3 + 2] = (Math.random() - 0.5) * speed;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
  update(dt) {
    if (!this.active) return; this.age += dt; const t = this.age / this.duration;
    if (t >= 1) { this.active = false; this.points.visible = false; this.mat.opacity = 0; return; }
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (this.convergeTarget && t > 0.28) {
        this.pos[i3] = THREE.MathUtils.lerp(this.pos[i3], this.convergeTarget.x, dt * 1.85);
        this.pos[i3 + 1] = THREE.MathUtils.lerp(this.pos[i3 + 1], this.convergeTarget.y, dt * 1.85);
        this.pos[i3 + 2] = THREE.MathUtils.lerp(this.pos[i3 + 2], this.convergeTarget.z, dt * 1.85);
      } else {
        this.vel[i3] += this.wind.x * dt * 0.52; this.vel[i3 + 1] += this.lift * dt * 0.42; this.vel[i3 + 2] += this.wind.z * dt * 0.45;
        this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.opacity = Math.pow(1 - t, 1.15);
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

// ===========================================================================
// Emotional Cinema Audio Engine (Original MP3s + Lush Reactive Score Pads & Realistic Foley!)
// ===========================================================================
export class AudioEngine {
  constructor() {
    this.ctx = null; this.master = null; this.tracks = new Map();
    this.musicGain = null; this.musicStarted = false; this.unlocked = false;
    this.padGain = null; this.padNodes = [];
  }
  unlock() {
    if (this.unlocked) return;
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    this.ctx = new Ctx(); this.master = this.ctx.createGain();
    this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }
  async playMusicLoop(url = './audio/motivation.mp3', volume = 0.52) {
    this.unlock(); if (!this.ctx || this.musicStarted) return;
    this.musicStarted = true; this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.001; this.musicGain.connect(this.master);
    try {
      const res = await fetch(url); if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
      src.connect(this.musicGain); src.start();
      this._fadeGain(this.musicGain, volume, 2.2);
    } catch (err) { this.musicStarted = false; console.warn('[AudioEngine] motivation.mp3:', err?.message || err); }
  }
  // Emotional cinematic ambient pad chord layer blending gently underneath motivation.mp3
  setEmotionalPad(mood) {
    this.unlock(); if (!this.ctx) return;
    if (this.padGain) {
      const oldG = this.padGain, oldNodes = this.padNodes;
      this._fadeGain(oldG, 0.0001, 2.4);
      setTimeout(() => { oldNodes.forEach(n => { try { n.stop?.(); } catch {} }); }, 2800);
    }
    const chords = {
      1: [110.0, 164.81, 130.81],                 // Lonely minor drone (A2 E3 C3)
      2: [174.61, 220.0, 261.63, 329.63],         // Warm glowing Fmaj7
      3: [65.41, 98.0, 103.83],                   // Tense low vault rumble
      4: [174.61, 220.0, 261.63, 329.63, 392.0],  // Heart-melting Fmaj9 sanctuary swell
      5: [130.81, 196.0, 246.94, 293.66, 392.0],  // Radiant triumphant Cmaj9 resolution
      calm: [146.83, 220.0, 293.66],
    };
    const notes = chords[mood];
    if (!notes) { this.padGain = null; this.padNodes = []; return; }

    const gain = this.ctx.createGain(); gain.gain.value = 0.0001;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = mood === 3 ? 220 : mood === 1 ? 360 : mood === 4 ? 640 : 780;
    gain.connect(lp); lp.connect(this.master);
    const nodes = [];
    for (const f of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = mood === 3 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain(); g.gain.value = 0.022;
      osc.connect(g); g.connect(gain); osc.start(); nodes.push(osc);
      // Warm gentle chorus detune pair
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine'; osc2.frequency.value = f * 1.0028;
      const g2 = this.ctx.createGain(); g2.gain.value = 0.015;
      osc2.connect(g2); g2.connect(gain); osc2.start(); nodes.push(osc2);
    }
    this.padGain = gain; this.padNodes = nodes;
    this._fadeGain(gain, mood === 4 ? 0.52 : mood === 5 ? 0.46 : 0.34, 3.0);
  }
  async playLoop(name, url, volume = 0.55, fadeSec = 1.6) {
    this.unlock(); if (!this.ctx) return;
    const ex = this.tracks.get(name); if (ex) { this._fadeGain(ex.gain, volume, fadeSec); return; }
    const gain = this.ctx.createGain(); gain.gain.value = 0.0001; gain.connect(this.master);
    try {
      const res = await fetch(url); if (!res.ok) throw new Error();
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.connect(gain); src.start();
      this.tracks.set(name, { src, gain }); this._fadeGain(gain, volume, fadeSec);
    } catch {
      if (name === 'storm') {
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0, b1 = 0;
        for (let i = 0; i < d.length; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.96 * b0 + w * 0.06;
          b1 = 0.65 * b1 + w * 0.25;
          d[i] = (b0 + b1) * 0.65;
        }
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 920;
        src.connect(lp); lp.connect(gain); src.start();
        this.tracks.set(name, { src, gain }); this._fadeGain(gain, volume * 0.65, fadeSec);
      }
    }
  }
  fadeOut(name, sec = 1.2) { const t = this.tracks.get(name); if (t && this.ctx) this._fadeGain(t.gain, 0.0001, sec); }
  fadeOutAll(sec = 1.0) { for (const k of this.tracks.keys()) this.fadeOut(k, sec); }
  _fadeGain(g, target, sec) {
    const now = this.ctx.currentTime; g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.05, sec));
  }
  playThunder() {
    if (!this.ctx) return; const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 4.4, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const env = Math.exp(-i / (this.ctx.sampleRate * 1.45)) * (1 + 0.35 * Math.sin(i * 0.0018));
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(240, now); lp.frequency.exponentialRampToValueAtTime(85, now + 3.2);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.92, now + 0.09); g.gain.exponentialRampToValueAtTime(0.001, now + 4.2);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }
  playHydraulicSlam() {
    if (!this.ctx) return; const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(98, now); o.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.82, now + 0.035); g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 1.05);
    this.playWallScrape(1.7);
  }
  playWallScrape(duration = 1.4) {
    if (!this.ctx) return; const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.25;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 92; lp.Q.value = 1.9;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.35, now + 0.2); g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }
  playClockTick(v = 0.28) {
    if (!this.ctx) return; const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1120, now); o.frequency.exponentialRampToValueAtTime(185, now + 0.034);
    g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.068);
  }
  playHeartbeat(v = 0.65) {
    if (!this.ctx) return;
    const p = (off, f, a) => {
      const now = this.ctx.currentTime + off, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(30, now + 0.19);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(a, now + 0.025); g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.27);
    };
    p(0, 74, v); p(0.24, 60, v * 0.72);
  }
  playChainClink(intensity = 0.4) {
    if (!this.ctx) return; const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(2800 + Math.random() * 900, now);
    g.gain.setValueAtTime(0.045 * intensity, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.1);
  }
  playChime(v = 0.34) {
    if (!this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      const now = this.ctx.currentTime + idx * 0.14, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(v * 0.42, now + 0.05); g.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 2.9);
    });
  }
  dispose() {
    this.tracks.forEach(t => { try { t.src.stop?.(); } catch {} }); this.tracks.clear();
    this.padNodes.forEach(n => { try { n.stop?.(); } catch {} }); this.padNodes = [];
    try { this.ctx?.close?.(); } catch {}
  }
}

