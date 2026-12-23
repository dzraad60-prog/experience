import * as THREE from 'three';

function makeSoftDotTexture(size = 64) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'), h = size * 0.5;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.24, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * True buttery-soft Fresnel-faded volumetric light shaft shader.
 * Mathematically ZERO sharp cone edges from any viewing angle!
 */
export function createSoftVolumetricShaft({ topRadius = 0.22, bottomRadius = 1.65, height = 7.5, color = 0xffe4a6, opacity = 0.24 } = {}) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 28, 1, true);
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
      void main() {
        // Ultra-soft edge fade eliminates ANY hard cylinder/cone silhouette!
        float ndotv = abs(dot(normalize(vNormal), normalize(vView)));
        float radial = pow(ndotv, 4.2);
        // Smooth top origin & bottom dissolve fade
        float vFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        // Subtle drifting dusty striations inside the shaft
        float streaks = 0.72 + 0.28 * sin(vUv.x * 18.85 + uTime * 0.35) * cos(vUv.y * 6.0 - uTime * 0.6);
        float dust = 0.84 + 0.16 * sin(vUv.y * 28.0 - uTime * 1.45 + vUv.x * 9.0);
        float a = radial * vFade * streaks * dust * uOpacity;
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

// ---------------------------------------------------------------------------
// SCENE 1: Handcrafted Cinematic Storm Alley (power cables, wet barrel, sodium lamp, thunder dome)
// ---------------------------------------------------------------------------
export class StormEnvironment {
  constructor() {
    this.group = new THREE.Group();
    this.group.renderOrder = -12;
    this._geos = []; this._mats = []; this._shafts = [];

    // Turbulent FBM thundercloud dome lit internally by sheet lightning
    const skyGeo = new THREE.SphereGeometry(42, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uFlash: { value: 0 }, uRebirth: { value: 0 },
        uFlashDir: { value: new THREE.Vector3(-0.35, 0.45, -0.82) },
      },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uFlash; uniform float uRebirth; uniform vec3 uFlashDir; varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; } return v; }
        void main() {
          vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
          vec2 uv = d.xz / (h + 0.16);
          float c1 = fbm(uv * 1.15 + vec2(uTime * 0.05, uTime * 0.025));
          float c2 = fbm(uv * 2.5 - vec2(uTime * 0.065, -uTime * 0.032));
          float cloud = smoothstep(0.28, 0.82, c1 * 0.72 + c2 * 0.38);
          vec3 col = mix(vec3(0.075, 0.105, 0.145), mix(vec3(0.008, 0.015, 0.03), vec3(0.048, 0.078, 0.125), cloud), smoothstep(0.0, 0.38, h));
          col += vec3(0.32, 0.46, 0.68) * pow(max(dot(d, normalize(vec3(-0.32, 0.34, -0.88))), 0.0), 12.0) * (1.0 - cloud * 0.55);
          col += vec3(0.78, 0.9, 1.0) * uFlash * (0.3 + pow(max(dot(d, normalize(uFlashDir)), 0.0), 3.0) * 1.65) * (0.5 + cloud * 0.8);
          col += vec3(0.28, 0.14, 0.06) * pow(max(dot(d, normalize(vec3(0.45, 0.06, -0.89))), 0.0), 6.0) * (1.0 - smoothstep(0.0, 0.28, h)) * 0.72;
          vec3 goldSky = mix(vec3(1.0, 0.78, 0.42), vec3(0.35, 0.64, 0.92), smoothstep(0.0, 0.68, h));
          col = mix(col, goldSky + vec3(1.0, 0.92, 0.7) * (1.0 - cloud) * 0.35, clamp(uRebirth, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide, depthWrite: false,
    });
    const sky = new THREE.Mesh(skyGeo, this.skyMat); sky.renderOrder = -15; this.group.add(sky);
    this._geos.push(skyGeo); this._mats.push(this.skyMat);

    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.86, roughness: 0.42 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x2b201c, metalness: 0.62, roughness: 0.72 });
    this._mats.push(ironMat, rustMat);

    // Grounded weathered streetlamp with SOFT volumetric Fresnel beam
    const lampGroup = new THREE.Group(); lampGroup.position.set(2.35, 0, -3.45);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.32, 10), ironMat); base.position.y = 0.16;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 4.35, 10), ironMat); shaft.position.y = 2.18;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.25, 8), ironMat); arm.rotation.z = Math.PI / 2 - 0.12; arm.position.set(-0.58, 4.3, 0);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.2), ironMat); hood.position.set(-1.12, 4.38, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc878 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), bulbMat); bulb.position.set(-1.12, 4.29, 0);

    this.haloTex = makeSoftDotTexture(128);
    this.haloMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xffae52, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const halo = new THREE.Sprite(this.haloMat); halo.scale.set(2.8, 2.8, 1); halo.position.set(-1.12, 4.26, 0);

    const lampShaft = createSoftVolumetricShaft({ topRadius: 0.16, bottomRadius: 2.35, height: 4.5, color: 0xffb35c, opacity: 0.24 });
    lampShaft.mesh.position.set(-1.12, 2.08, 0);
    this._shafts.push(lampShaft);

    this.lampLight = new THREE.PointLight(0xffb058, 8.8, 12, 1.45); this.lampLight.position.set(-1.12, 4.15, 0);
    lampGroup.add(base, shaft, arm, hood, bulb, halo, lampShaft.mesh, this.lampLight);
    this.group.add(lampGroup);
    this._geos.push(base.geometry, shaft.geometry, arm.geometry, hood.geometry, bulb.geometry);
    this._mats.push(bulbMat, this.haloMat);

    // Opposite wooden utility pole + sagging rain-lashed overhead power cables (instant atmosphere!)
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 4.7, 8), rustMat); uPole.position.set(-3.4, 2.35, -3.7);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.09), rustMat); cross.position.set(-3.4, 4.35, -3.7);
    this.group.add(uPole, cross); this._geos.push(uPole.geometry, cross.geometry);
    this.cables = [];
    for (let i = 0; i < 3; i++) {
      const yOff = 4.28 - i * 0.18, zOff = -3.45 - i * 0.22;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-3.4 + (i - 1) * 0.25, yOff, -3.7),
        new THREE.Vector3(-0.5, yOff - 0.65 - i * 0.12, zOff + 0.1),
        new THREE.Vector3(2.35, yOff - 0.1, -3.45)
      );
      const cGeo = new THREE.TubeGeometry(curve, 18, 0.0085, 4, false);
      const cMesh = new THREE.Mesh(cGeo, ironMat);
      this.group.add(cMesh); this._geos.push(cGeo);
      this.cables.push({ mesh: cMesh, phase: i * 1.1 });
    }

    // Grounded environmental storytelling props: rusted street curb, knocked trash barrel, bench silhouette
    const curb = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 0.34), ironMat); curb.position.set(0, 0.05, -4.35);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12), rustMat);
    barrel.position.set(2.55, 0.24, -2.6); barrel.rotation.z = Math.PI / 2 - 0.04; barrel.rotation.y = 0.55;
    const bench = new THREE.Group(); bench.position.set(-2.65, 0, -2.95); bench.rotation.y = 0.36;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.42), rustMat); seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.38, 0.05), rustMat); back.position.set(0, 0.68, -0.19); back.rotation.x = -0.15;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.42), ironMat); legL.position.set(-0.56, 0.22, 0);
    const legR = legL.clone(); legR.position.x = 0.56;
    bench.add(seat, back, legL, legR);
    this.group.add(curb, barrel, bench);
    this._geos.push(curb.geometry, barrel.geometry, seat.geometry, back.geometry, legL.geometry);

    // Distant silhouette skyline + blinking crimson tower beacon
    const silMat = new THREE.MeshBasicMaterial({ color: 0x05090f });
    const silGeo = new THREE.BoxGeometry(1, 1, 1);
    this._geos.push(silGeo); this._mats.push(silMat);
    for (const b of [
      { x: -11, w: 4.5, h: 9.8, z: -16 }, { x: -6.2, w: 3.6, h: 7.2, z: -18 },
      { x: 6.5, w: 4.2, h: 8.6, z: -17 }, { x: 11.4, w: 5.0, h: 11.5, z: -15 }, { x: 0.4, w: 6.5, h: 3.6, z: -20 },
    ]) { const m = new THREE.Mesh(silGeo, silMat); m.position.set(b.x, b.h * 0.5, b.z); m.scale.set(b.w, b.h, 2.0); this.group.add(m); }

    this.beaconMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xff3b3b, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    const beacon = new THREE.Sprite(this.beaconMat); beacon.scale.set(1.2, 1.2, 1); beacon.position.set(-6.2, 7.35, -17.5);
    this.group.add(beacon); this._mats.push(this.beaconMat);

    // Wind-swept amber embers racing across the lamp cone
    this.emberCount = 95; this.emberPos = new Float32Array(this.emberCount * 3);
    for (let i = 0; i < this.emberCount; i++) {
      this.emberPos[i * 3] = (Math.random() - 0.5) * 14;
      this.emberPos[i * 3 + 1] = 0.25 + Math.random() * 4.2;
      this.emberPos[i * 3 + 2] = -0.8 - Math.random() * 8.5;
    }
    this.emberGeo = new THREE.BufferGeometry(); this.emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.emberMat = new THREE.PointsMaterial({ map: this.haloTex, color: 0xffa852, size: 0.068, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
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
    this.emberMat.color.set(0xffb45a).lerp(new THREE.Color(0xfff1a8), v);
    this.emberMat.size = 0.068 + v * 0.065;
  }
  setIntensity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this._shafts.forEach(s => s.setOpacity(0.24 * v));
    this.haloMat.opacity = 0.85 * v;
    this.lampLight.intensity = 8.8 * v;
  }
  update(time, dt = 0.016, frozen = false) {
    this.skyMat.uniforms.uTime.value = time;
    this._shafts.forEach(s => s.update(time));
    const flicker = 0.9 + 0.1 * Math.sin(time * 27.0) * Math.sin(time * 8.3);
    this.lampLight.intensity = 8.8 * flicker; this.haloMat.opacity = 0.82 * flicker;
    this.beaconMat.opacity = Math.sin(time * 2.4) > 0.25 ? 0.85 : 0.1;
    if (!frozen) {
      // Gentle storm sway on overhead power cables
      for (const cb of this.cables) cb.mesh.position.y = Math.sin(time * 3.1 + cb.phase) * 0.025;
      for (let i = 0; i < this.emberCount; i++) {
        this.emberPos[i * 3] += (4.2 + Math.sin(time * 3 + i) * 1.4) * dt;
        this.emberPos[i * 3 + 1] += (Math.sin(time * 4 + i * 0.7) * 0.9 + 0.35) * dt;
        if (this.emberPos[i * 3] > 7.5) { this.emberPos[i * 3] = -7.5; this.emberPos[i * 3 + 1] = 0.3 + Math.random() * 4.0; }
      }
      this.emberGeo.attributes.position.needsUpdate = true;
    }
  }
  dispose() { this._shafts.forEach(s => s.dispose()); this._geos.forEach(g => g.dispose()); this._mats.forEach(m => m.dispose()); this.haloTex.dispose(); }
}

// ---------------------------------------------------------------------------
// SCENE 1: Wet Asphalt Puddles + Animated Ripples + Rain + Behind-Hero Mist
// ---------------------------------------------------------------------------
export class RainSystem {
  constructor({ count = 1150, radius = 11.5, height = 9.5 } = {}) {
    this.group = new THREE.Group();
    this.count = count; this.radius = radius; this.height = height;
    this.frozen = false; this.intensity = 1;
    this.wind = new THREE.Vector3(4.8, 0, 1.5);

    this.floorGeo = new THREE.CircleGeometry(26, 64); this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0.98 }, uFlash: { value: 0 },
        uSkyColor: { value: new THREE.Color(0x1f3550) }, uFogColor: { value: new THREE.Color(0x060b14) },
      },
      vertexShader: `varying vec3 vWorldPos; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; uniform float uOpacity; uniform float uFlash;
        uniform vec3 uSkyColor; uniform vec3 uFogColor; varying vec3 vWorldPos;
        float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; } return v; }
        vec2 rippleNormal(vec2 uv, float scale, float speed, float timeOffset) {
          vec2 p = uv * scale, id = floor(p), gv = fract(p) - 0.5;
          float rnd = hash21(id + timeOffset); vec2 center = (vec2(rnd, fract(rnd * 37.3)) - 0.5) * 0.55;
          float t = fract(uTime * speed + rnd * 6.283), d = length(gv - center);
          float ring = sin((d - t * 0.44) * 60.0) * exp(-abs(d - t * 0.44) * 26.0);
          return normalize(gv - center + 0.0001) * ring * smoothstep(0.0, 0.08, t) * smoothstep(0.95, 0.25, t) * 0.58;
        }
        void main() {
          vec2 wp = vWorldPos.xz; float dist = length(cameraPosition - vWorldPos);
          float grain = fbm(wp * 4.5) * 0.6 + noise(wp * 28.0) * 0.4;
          float puddle = smoothstep(0.38, 0.55, fbm(wp * 0.35 + 2.4));
          vec2 rip = rippleNormal(wp, 1.45, 1.2, 1.0) + rippleNormal(wp, 2.35, 1.45, 11.7) + rippleNormal(wp, 3.4, 0.98, 27.3);
          vec3 N = normalize(vec3(rip.x * mix(0.26, 1.35, puddle) + (grain - 0.5) * (1.0 - puddle) * 0.16, 1.0, rip.y * mix(0.26, 1.35, puddle) + (noise(wp * 20.0 + 5.1) - 0.5) * (1.0 - puddle) * 0.16));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.2);
          vec3 asphalt = mix(vec3(0.036, 0.042, 0.05), vec3(0.012, 0.016, 0.022), puddle) * (0.8 + grain * 0.45);
          vec3 R = reflect(-V, N);
          vec3 refl = mix(uFogColor * 0.65, uSkyColor * (1.35 + uFlash * 5.2), smoothstep(-0.06, 0.55, R.y));
          float dLamp = length(wp - vec2(1.23, -3.45));
          float lampPool = exp(-dLamp * dLamp * 0.085);
          float sLamp = pow(max(dot(R, normalize(vec3(1.23 - wp.x, 4.1, -3.45 - wp.y))), 0.0), mix(24.0, 180.0, puddle));
          float sMoon = pow(max(dot(R, normalize(vec3(-0.32, 0.36, -0.88))), 0.0), mix(22.0, 220.0, puddle)) * (0.55 + uFlash * 3.8);
          vec3 col = asphalt + refl * fresnel * mix(0.32, 0.96, puddle)
                   + vec3(1.0, 0.68, 0.34) * (lampPool * 0.22 + sLamp * (0.45 + puddle * 0.85))
                   + vec3(0.72, 0.86, 1.0) * sMoon * (0.35 + puddle * 0.65);
          col = mix(col, uFogColor, smoothstep(8.5, 24.0, dist) * 0.92);
          gl_FragColor = vec4(col, uOpacity * (1.0 - smoothstep(15.0, 25.0, length(wp))));
        }
      `,
      transparent: true, depthWrite: false,
    });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat); this.floor.position.y = -0.02; this.floor.renderOrder = -4;

    const sc = document.createElement('canvas'); sc.width = 16; sc.height = 128;
    const sctx = sc.getContext('2d'), sg = sctx.createLinearGradient(0, 0, 0, 128);
    sg.addColorStop(0, 'rgba(210,232,255,0)'); sg.addColorStop(0.65, 'rgba(210,232,255,0.48)');
    sg.addColorStop(0.92, 'rgba(248,252,255,0.98)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg; sctx.fillRect(4, 0, 8, 128);
    this.streakTex = new THREE.CanvasTexture(sc);

    this.dropGeo = new THREE.PlaneGeometry(0.011, 0.78);
    this.dropMat = new THREE.MeshBasicMaterial({ map: this.streakTex, color: 0xdceeff, transparent: true, opacity: 0.54, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.drops = new THREE.InstancedMesh(this.dropGeo, this.dropMat, count); this.drops.frustumCulled = false; this.drops.renderOrder = 24;
    this.dropPos = new Float32Array(count * 3); this.dropSpeed = new Float32Array(count); this.dropScale = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = Math.pow(Math.random(), 0.76) * radius, a = Math.random() * Math.PI * 2;
      this.dropPos[i * 3] = Math.cos(a) * r; this.dropPos[i * 3 + 1] = Math.random() * height; this.dropPos[i * 3 + 2] = Math.sin(a) * r - 1.2;
      this.dropSpeed[i] = 12.2 + Math.random() * 7.8; this.dropScale[i] = 0.65 + Math.random() * 1.25;
    }

    this.mistCount = 100; this.mistPos = new Float32Array(this.mistCount * 3); this.mistVel = new Float32Array(this.mistCount * 3);
    for (let i = 0; i < this.mistCount; i++) this._resetMist(i);
    this.mistGeo = new THREE.BufferGeometry(); this.mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPos, 3));
    this.mistTex = makeSoftDotTexture(64);
    this.mistMat = new THREE.PointsMaterial({ map: this.mistTex, color: 0x9cb8d4, size: 0.44, transparent: true, opacity: 0.08, depthWrite: false });
    this.mist = new THREE.Points(this.mistGeo, this.mistMat); this.mist.frustumCulled = false; this.mist.renderOrder = 8;

    this.group.add(this.floor, this.drops, this.mist);
    this._dummy = new THREE.Object3D(); this._up = new THREE.Vector3(0, 1, 0);
    this._velDir = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._qFace = new THREE.Quaternion();
  }
  _resetMist(i) {
    this.mistPos[i * 3] = (Math.random() - 0.5) * 14; this.mistPos[i * 3 + 1] = 0.05 + Math.random() * 0.28; this.mistPos[i * 3 + 2] = -3.8 - Math.random() * 10;
    this.mistVel[i * 3] = 2.0 + Math.random() * 2.5; this.mistVel[i * 3 + 1] = 0.05 + Math.random() * 0.18; this.mistVel[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
  }
  setGoldenFreeze(amount) {
    const v = THREE.MathUtils.clamp(amount, 0, 1);
    this.dropMat.color.set(0xdceeff).lerp(new THREE.Color(0xffe08a), v);
    this.dropMat.opacity = (0.54 + v * 0.38) * this.intensity;
  }
  setFlash(amount) { this.floorMat.uniforms.uFlash.value = amount; }
  setIntensity(a) {
    this.intensity = THREE.MathUtils.clamp(a, 0, 1);
    this.floorMat.uniforms.uOpacity.value = 0.98 * this.intensity;
    this.dropMat.opacity = 0.54 * this.intensity; this.mistMat.opacity = 0.08 * this.intensity;
    this.group.visible = this.intensity > 0.01;
  }
  update(dt, time, headPos = null) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04); if (!this.frozen) this.floorMat.uniforms.uTime.value = time;
    const gust = 0.8 + 0.54 * Math.sin(time * 0.95) + 0.3 * Math.sin(time * 2.4);
    const wx = this.wind.x * gust, wz = this.wind.z * gust;
    this._velDir.set(-wx, 13.5, -wz).normalize(); this._q.setFromUnitVectors(this._up, this._velDir);
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (!this.frozen) {
        this.dropPos[i3] += wx * safeDt; this.dropPos[i3 + 1] -= this.dropSpeed[i] * safeDt; this.dropPos[i3 + 2] += wz * safeDt;
        if (this.dropPos[i3 + 1] < 0.02) {
          this.dropPos[i3 + 1] = this.height + Math.random() * 2.2; this.dropPos[i3] -= wx * 0.65;
          if (Math.abs(this.dropPos[i3]) > this.radius) { this.dropPos[i3] = (Math.random() - 0.5) * this.radius * 2; this.dropPos[i3 + 2] = (Math.random() - 0.5) * this.radius * 2 - 1.2; }
        }
      }
      this._dummy.position.set(this.dropPos[i3], this.dropPos[i3 + 1], this.dropPos[i3 + 2]);
      this._dummy.quaternion.copy(this._q);
      if (headPos) { this._qFace.setFromAxisAngle(this._up, Math.atan2(headPos.x - this.dropPos[i3], headPos.z - this.dropPos[i3 + 2])); this._dummy.quaternion.multiply(this._qFace); }
      const s = this.dropScale[i]; this._dummy.scale.set(0.85, this.frozen ? s * 0.42 : s * 1.2, 1);
      this._dummy.updateMatrix(); this.drops.setMatrixAt(i, this._dummy.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    if (!this.frozen) {
      for (let i = 0; i < this.mistCount; i++) {
        const i3 = i * 3;
        this.mistPos[i3] += (this.mistVel[i3] + wx * 0.35) * safeDt; this.mistPos[i3 + 1] += this.mistVel[i * 3 + 1] * safeDt; this.mistPos[i3 + 2] += (this.mistVel[i * 3 + 2] + wz * 0.25) * safeDt;
        if (this.mistPos[i3] > 9 || this.mistPos[i3 + 1] > 0.85) this._resetMist(i);
      }
      this.mistGeo.attributes.position.needsUpdate = true;
    }
  }
  dispose() { this.floorGeo.dispose(); this.floorMat.dispose(); this.dropGeo.dispose(); this.dropMat.dispose(); this.streakTex.dispose(); this.mistGeo.dispose(); this.mistMat.dispose(); this.mistTex.dispose(); }
}

export class LightningSystem {
  constructor({ onThunder = null, onFlash = null } = {}) {
    this.onThunder = onThunder; this.onFlash = onFlash;
    this.group = new THREE.Group();
    this.light = new THREE.DirectionalLight(0xd4e8ff, 0); this.light.position.set(-9, 18, -20); this.group.add(this.light);
    this.boltGroup = new THREE.Group();
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xf6faff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.haloTex = makeSoftDotTexture(128);
    this.cloudGlowMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0x99ccff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.cloudGlow = new THREE.Sprite(this.cloudGlowMat); this.cloudGlow.scale.set(28, 16, 1); this.cloudGlow.position.set(0, 12, -23);
    this.group.add(this.boltGroup, this.cloudGlow);
    this.active = false; this.flashStrength = 0; this.cooldown = 1.6; this.thunderTimer = -1; this.minInterval = 3.8;
    this._dir = new THREE.Vector3(-0.35, 0.45, -0.82); this._rebuildBolt();
  }
  _rebuildBolt() {
    while (this.boltGroup.children.length) this.boltGroup.children.pop().geometry?.dispose?.();
    const addSeg = (a, b, t) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.6, t, dir.length(), 5), this.boltMat);
      mesh.position.copy(a).lerp(b, 0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.boltGroup.add(mesh);
    };
    const cur = new THREE.Vector3(0, 20, 0);
    for (let i = 0; i < 10; i++) {
      const next = cur.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.2, -1.9 - Math.random() * 0.5, 0));
      addSeg(cur, next, 0.17 - i * 0.01);
      if (i >= 1 && i <= 7 && Math.random() < 0.72) {
        let bc = next.clone(); const side = Math.random() < 0.5 ? -1 : 1;
        for (let b = 0; b < 4; b++) { const bn = bc.clone().add(new THREE.Vector3(side * (0.85 + Math.random() * 1.15), -1.2 - Math.random() * 0.4, 0)); addSeg(bc, bn, 0.055 - b * 0.01); bc = bn; }
      }
      cur.copy(next);
    }
  }
  trigger() {
    this._rebuildBolt(); const x = (Math.random() - 0.5) * 16, z = -19 - Math.random() * 6;
    this.boltGroup.position.set(x, 0, z); this.cloudGlow.position.set(x, 12.5, z - 1.0);
    this._dir.set(x, 12.5, z).normalize(); this.flashStrength = 1.0; this.cooldown = this.minInterval + Math.random() * 3.2; this.thunderTimer = 0.4 + Math.random() * 0.7;
  }
  update(dt) {
    if (this.thunderTimer > 0) { this.thunderTimer -= dt; if (this.thunderTimer <= 0) { this.thunderTimer = -1; this.onThunder?.(); } }
    if (this.active) { this.cooldown -= dt; if (this.cooldown <= 0) this.trigger(); }
    if (this.flashStrength > 0.005) {
      this.flashStrength = Math.max(0, this.flashStrength - dt * 1.7);
      this.light.intensity = this.flashStrength * 5.2; this.boltMat.opacity = Math.min(1, this.flashStrength * 1.5);
      this.cloudGlowMat.opacity = this.flashStrength * 0.92; this.boltGroup.visible = true; this.cloudGlow.visible = true;
      this.onFlash?.(this.flashStrength, this._dir);
    } else { this.light.intensity = 0; this.boltGroup.visible = false; this.cloudGlow.visible = false; this.onFlash?.(0, this._dir); }
  }
  dispose() { this.boltGroup.children.forEach(c => c.geometry?.dispose?.()); this.boltMat.dispose(); this.cloudGlowMat.dispose(); this.haloTex.dispose(); }
}

export class ShockwaveRings {
  constructor() {
    this.group = new THREE.Group(); this.group.renderOrder = 26;
    this.rings = []; const geo = new THREE.TorusGeometry(1, 0.032, 8, 48);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffdf8e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; this.group.add(mesh);
      this.rings.push({ mesh, mat, active: false, age: 0, delay: i * 0.16, duration: 1.5, maxScale: 11 + i * 3 });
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
      r.mesh.visible = true; r.mesh.scale.setScalar(0.1 + (1 - Math.pow(1 - p, 3)) * r.maxScale); r.mat.opacity = Math.pow(1 - p, 1.4) * 0.92;
    }
  }
  dispose() { this.geo.dispose(); this.rings.forEach(r => r.mat.dispose()); }
}

export class TransitionOverlay {
  constructor() {
    this.geo = new THREE.SphereGeometry(0.45, 32, 24);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0 }, uMode: { value: 0 }, uColorA: { value: new THREE.Color(0x04060a) }, uColorB: { value: new THREE.Color(0xffe099) }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uProgress; uniform float uMode; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uTime; varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.1; a *= 0.5; } return v; }
        void main() {
          float p = clamp(uProgress, 0.0, 1.0); if (p <= 0.002) discard;
          vec3 col = uColorA; float alpha = p;
          if (uMode > 1.5) {
            float ang = atan(vDir.x, -vDir.z), rad = length(vDir.xy);
            float swirl = fbm(vec2(ang * 2.4 + rad * 4.5 - uTime * 1.4, rad * 5.0 - uTime * 0.9));
            float ring = exp(-pow((rad - (1.0 - (p * 1.45 - 0.15 + swirl * 0.55))) * 6.5, 2.0));
            col = mix(vec3(0.03, 0.035, 0.045), mix(vec3(0.92, 0.42, 0.14), vec3(1.0, 0.85, 0.48), swirl), ring * 0.95);
            alpha = clamp(mix(smoothstep(0.0, 1.0, p) * (0.4 + 0.6 * smoothstep(0.1, 0.9, p)), 1.0, ring * p), 0.0, 1.0);
          } else if (uMode > 0.5) {
            float streak = exp(-pow(vDir.y * 5.5, 2.0)) * 0.72, pulse = sin(p * 3.14159);
            col = mix(vec3(1.0, 0.82, 0.42), vec3(1.0, 0.98, 0.92), clamp(pulse * 0.85 + streak * 0.6, 0.0, 1.0));
            alpha = clamp(pow(p, 0.85) + streak * pulse * 0.55, 0.0, 1.0);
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

// ---------------------------------------------------------------------------
// SCENE 2: Living Sunlit Meadow Grass + Soft Volumetric Sun-Shafts + Dandelion Fluff
// ---------------------------------------------------------------------------
export class SpringAtmosphere {
  constructor() {
    this.group = new THREE.Group();
    this.shafts = [];
    for (let i = 0; i < 4; i++) {
      const s = createSoftVolumetricShaft({ topRadius: 0.45, bottomRadius: 2.35, height: 10.5, color: 0xffe9aa, opacity: 0.16 });
      s.mesh.position.set(-4.2 + i * 2.8, 4.4, -3.5 - (i % 2) * 1.5);
      s.mesh.rotation.z = -0.34; s.mesh.rotation.x = 0.16;
      this.group.add(s.mesh); this.shafts.push(s);
    }

    // 360 swaying sunlit meadow grass blades growing softly around the viewer
    this.grassCount = 360;
    const gGeo = new THREE.ConeGeometry(0.022, 0.58, 3, 1);
    gGeo.translate(0, 0.29, 0);
    this.grassMat = new THREE.MeshStandardMaterial({ color: 0x6ea655, roughness: 0.85, side: THREE.DoubleSide });
    this.grass = new THREE.InstancedMesh(gGeo, this.grassMat, this.grassCount);
    this.grass.renderOrder = 6;
    this.grassData = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < this.grassCount; i++) {
      const r = 0.85 + Math.pow(Math.random(), 0.72) * 5.8, a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 0.6;
      const scale = 0.6 + Math.random() * 0.95;
      this.grassData.push({ x, z, scale, phase: Math.random() * 6.28, yaw: Math.random() * Math.PI });
    }
    this.group.add(this.grass); this.grassGeo = gGeo;

    // Backlit floating dandelion/pollen seeds reacting to hand proximity
    this.count = 220; this.pos = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * 9.5;
      this.pos[i * 3 + 1] = 0.35 + Math.random() * 4.2;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * 9.5;
    }
    this.pGeo = new THREE.BufferGeometry(); this.pGeo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.dotTex = makeSoftDotTexture(48);
    this.pMat = new THREE.PointsMaterial({ map: this.dotTex, color: 0xfff4c8, size: 0.068, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
    this.pollen = new THREE.Points(this.pGeo, this.pMat); this.pollen.renderOrder = 22;
    this.group.add(this.pollen);
    this._diff = new THREE.Vector3(); this._pt = new THREE.Vector3();
  }
  setDesaturate(amount) {
    const v = THREE.MathUtils.clamp(amount, 0, 1);
    this.shafts.forEach(s => s.setOpacity(0.16 * (1 - v)));
    this.pMat.color.set(0xfff4c8).lerp(new THREE.Color(0x9096a0), v);
    this.grassMat.color.set(0x6ea655).lerp(new THREE.Color(0x4a4d46), v);
  }
  update(dt, time, handPositions = []) {
    this.shafts.forEach(s => s.update(time));
    for (let i = 0; i < this.grassCount; i++) {
      const g = this.grassData[i];
      this._dummy.position.set(g.x, -0.02, g.z);
      this._dummy.rotation.set(Math.sin(time * 1.4 + g.phase) * 0.18, g.yaw, Math.cos(time * 1.1 + g.phase) * 0.16);
      this._dummy.scale.set(1, g.scale, 1);
      this._dummy.updateMatrix();
      this.grass.setMatrixAt(i, this._dummy.matrix);
    }
    this.grass.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.pos[i3] += Math.cos(time * 0.45 + i * 0.7) * 0.18 * dt;
      this.pos[i3 + 1] += (Math.sin(time * 0.7 + i) * 0.08 + 0.06) * dt;
      for (const hp of handPositions) {
        this._pt.set(this.pos[i3], this.pos[i3 + 1], this.pos[i3 + 2]);
        this._diff.subVectors(this._pt, hp);
        const dSq = this._diff.lengthSq();
        if (dSq < 0.25 && dSq > 0.0001) {
          this._diff.divideScalar(Math.sqrt(dSq));
          this.pos[i3] += this._diff.x * dt * 1.6;
          this.pos[i3 + 1] += (this._diff.y + 0.6) * dt * 1.4;
          this.pos[i3 + 2] += this._diff.z * dt * 1.6;
        }
      }
      if (this.pos[i3 + 1] > 4.7) this.pos[i3 + 1] = 0.3;
    }
    this.pGeo.attributes.position.needsUpdate = true;
  }
  dispose() { this.shafts.forEach(s => s.dispose()); this.grassGeo.dispose(); this.grassMat.dispose(); this.pGeo.dispose(); this.pMat.dispose(); this.dotTex.dispose(); }
}

// ---------------------------------------------------------------------------
// Realistic Curved 3D Butterflies (NO strokeRect! Organic Bezier alpha wings!)
// ---------------------------------------------------------------------------
function makeNaturalButterflyWing(species) {
  const s = 256;
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  // Draw organic rounded biological butterfly wing silhouette (fore + hind lobe)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(14, 128);
  // Sweeping upper forewing leading edge to rounded apex
  ctx.bezierCurveTo(32, 34, 158, 12, 236, 56);
  ctx.bezierCurveTo(256, 76, 232, 134, 178, 146);
  // Delicate scalloped hindwing margin
  ctx.bezierCurveTo(212, 176, 186, 232, 126, 240);
  ctx.bezierCurveTo(68, 246, 22, 198, 14, 128);
  ctx.closePath();
  ctx.clip();

  // Natural iridescent scale gradient
  const g = ctx.createRadialGradient(28, 128, 12, 120, 128, 200);
  if (species === 'monarch') {
    g.addColorStop(0, '#ffd470'); g.addColorStop(0.55, '#f27c18'); g.addColorStop(0.84, '#6b2408'); g.addColorStop(1, '#120d0a');
  } else if (species === 'morpho') {
    g.addColorStop(0, '#a6ecff'); g.addColorStop(0.45, '#1b94ff'); g.addColorStop(0.78, '#0c3582'); g.addColorStop(1, '#090b10');
  } else {
    g.addColorStop(0, '#fff4be'); g.addColorStop(0.55, '#e8bc4a'); g.addColorStop(0.84, '#5e4314'); g.addColorStop(1, '#14110c');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Delicate curved organic veins (thin tapering strokes, NOT spokes)
  ctx.strokeStyle = 'rgba(18,12,8,0.68)';
  ctx.lineCap = 'round';
  const veins = [
    [16,126, 95,62, 224,58, 3.6],
    [16,128, 108,92, 214,104, 3.0],
    [16,130, 102,130, 178,144, 2.8],
    [16,134, 92,168, 168,200, 2.6],
    [16,138, 68,196, 118,232, 2.4],
  ];
  for (const [x0,y0,cx,cy,x1,y1,lw] of veins) {
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
  }

  // Natural feathered soft dark outer border rim
  ctx.strokeStyle = 'rgba(14,10,8,0.88)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(14, 128);
  ctx.bezierCurveTo(32, 34, 158, 12, 236, 56);
  ctx.bezierCurveTo(256, 76, 232, 134, 178, 146);
  ctx.bezierCurveTo(212, 176, 186, 232, 126, 240);
  ctx.bezierCurveTo(68, 246, 22, 198, 14, 128);
  ctx.stroke();

  // Subtle translucent highlights along apex margin (tiny irregular flecks)
  ctx.fillStyle = 'rgba(255,250,235,0.65)';
  for (const [px, py, pr] of [[226,64,2.8],[232,82,2.4],[222,100,2.2],[204,122,2.2],[184,186,2.4],[164,212,2.2],[136,228,2.0]]) {
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.4, pr, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class ButterflySystem {
  constructor(count = 10) {
    this.group = new THREE.Group(); this.group.renderOrder = 22;
    this.butterflies = []; this.heroState = 'flying'; this.landedTimer = 0; this.heroCooldown = 0;

    // Subdivided cambered 3D wing mesh (NOT flat cardboard!)
    const wingGeo = new THREE.PlaneGeometry(0.088, 0.088, 8, 8);
    wingGeo.translate(0.042, 0, 0);
    const wp = wingGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i), wy = wp.getY(i);
      wp.setZ(i, Math.sin((wx / 0.088) * Math.PI) * 0.008 - wy * wy * 0.4);
    }
    wingGeo.computeVertexNormals();

    const bodyGeo = new THREE.CapsuleGeometry(0.0032, 0.046, 4, 8); bodyGeo.rotateX(Math.PI / 2);
    const antL = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.024), new THREE.Vector3(-0.008, 0.011, -0.042), new THREE.Vector3(-0.015, 0.013, -0.052)), 6, 0.0008, 4, false);
    const antR = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.024), new THREE.Vector3(0.008, 0.011, -0.042), new THREE.Vector3(0.015, 0.013, -0.052)), 6, 0.0008, 4, false);
    this.sharedGeos = [wingGeo, bodyGeo, antL, antR]; this.sharedMats = []; this.sharedTexs = [];

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.72 }); this.sharedMats.push(bodyMat);
    const species = ['monarch', 'morpho', 'swallowtail'];

    for (let i = 0; i < count; i++) {
      const tex = makeNaturalButterflyWing(species[i % species.length]); this.sharedTexs.push(tex);
      const wingMat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.35, roughness: 0.38, metalness: 0.18,
        side: THREE.DoubleSide, transparent: true, opacity: 0.96,
      });
      this.sharedMats.push(wingMat);

      const root = new THREE.Group();
      const rPivot = new THREE.Group();
      const rWing = new THREE.Mesh(wingGeo, wingMat); rWing.rotation.x = -Math.PI / 2; rPivot.add(rWing);
      const lPivot = new THREE.Group();
      const lWing = new THREE.Mesh(wingGeo, wingMat); lWing.rotation.x = -Math.PI / 2; lWing.scale.x = -1; lPivot.add(lWing);

      root.add(rPivot, lPivot, new THREE.Mesh(bodyGeo, bodyMat), new THREE.Mesh(antL, bodyMat), new THREE.Mesh(antR, bodyMat));
      root.scale.setScalar(i === 0 ? 1.18 : 0.72 + Math.random() * 0.32);
      this.group.add(root);
      this.butterflies.push({ root, rPivot, lPivot, phase: Math.random() * 6.28, speed: 0.34 + Math.random() * 0.38, radius: 1.2 + Math.random() * 2.5, height: 1.25 + Math.random() * 1.2, isHero: i === 0, pos: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, -1.6 - Math.random() * 2) });
    }

    this.trailCount = 42; this.trailPos = new Float32Array(this.trailCount * 3); this.trailIdx = 0;
    this.trailGeo = new THREE.BufferGeometry(); this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3));
    this.trailTex = makeSoftDotTexture(48);
    this.trailMat = new THREE.PointsMaterial({ map: this.trailTex, color: 0xffe49e, size: 0.036, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    this.group.add(new THREE.Points(this.trailGeo, this.trailMat));
    this._target = new THREE.Vector3(); this._nextPos = new THREE.Vector3();
  }
  setOpacity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); for (const m of this.sharedMats) m.opacity = v; this.trailMat.opacity = v * 0.6; this.group.visible = v > 0.01; }
  resetHero() { this.heroState = 'flying'; this.landedTimer = 0; this.heroCooldown = 0; }
  update(dt, time, pointers = []) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04); if (this.heroCooldown > 0) this.heroCooldown -= safeDt;
    const openHand = pointers.find(p => p.isOpenPalm && (p.isHand || p.handedness !== 'desktop'));
    for (const b of this.butterflies) {
      const glide = Math.sin(time * 1.3 + b.phase);
      let flapRate = glide > -0.3 ? 18.0 : 2.8, flapAmp = glide > -0.3 ? 1.05 : 0.22;
      if (b.isHero) {
        if (this.heroState === 'flying') {
          this._target.set(Math.cos(time * b.speed + b.phase) * 1.3, 1.44 + Math.sin(time * 1.7 + b.phase) * 0.2, -1.35 + Math.sin(time * b.speed * 0.85) * 0.65);
          b.pos.lerp(this._target, safeDt * 1.6); b.root.position.copy(b.pos); b.root.lookAt(this._target);
          if (openHand && this.heroCooldown <= 0) this.heroState = 'approaching';
        } else if (this.heroState === 'approaching') {
          if (!openHand) this.heroState = 'flying';
          else { this._target.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.028); b.pos.lerp(this._target, safeDt * 2.8); b.root.position.copy(b.pos); b.root.lookAt(this._target); if (b.pos.distanceTo(this._target) < 0.045) { this.heroState = 'landed'; this.landedTimer = 0; } }
        } else if (this.heroState === 'landed') {
          this.landedTimer += safeDt;
          if (!openHand || this.landedTimer >= 3.0) { this.heroState = 'leaving'; this.heroCooldown = 7.0; }
          else { b.pos.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.024); b.root.position.copy(b.pos); flapRate = 1.8; flapAmp = 0.2; }
        } else { b.pos.y += 0.95 * safeDt; b.pos.x += Math.sin(time * 2.2) * 0.45 * safeDt; b.pos.z -= 0.4 * safeDt; b.root.position.copy(b.pos); if (b.pos.y > 3.5) this.heroState = 'flying'; }
        const ti = (this.trailIdx++ % this.trailCount) * 3;
        this.trailPos[ti] = b.pos.x; this.trailPos[ti + 1] = b.pos.y; this.trailPos[ti + 2] = b.pos.z;
        this.trailGeo.attributes.position.needsUpdate = true;
      } else {
        const ang = time * b.speed + b.phase;
        this._nextPos.set(Math.cos(ang) * b.radius, b.height + Math.sin(time * 2.9 + b.phase) * 0.14 + Math.cos(time * 1.4 + b.phase) * 0.2, -1.2 + Math.sin(ang * 1.15) * b.radius);
        b.root.lookAt(this._nextPos); b.root.position.copy(this._nextPos);
      }
      const flap = Math.sin(time * flapRate + b.phase) * flapAmp + 0.18;
      b.rPivot.rotation.z = flap; b.lPivot.rotation.z = -flap;
    }
  }
  dispose() { this.sharedGeos.forEach(g => g.dispose()); this.sharedMats.forEach(m => m.dispose()); this.sharedTexs.forEach(t => t.dispose()); this.trailGeo.dispose(); this.trailMat.dispose(); this.trailTex.dispose(); }
}

// ---------------------------------------------------------------------------
// SCENE 3: Falling Calendar Pages (lost years literally raining past you!)
// ---------------------------------------------------------------------------
export class FallingCalendarPages {
  constructor(count = 32) {
    this.count = count;
    const texs = ['2019', '2020', '2021', '2022', '2023', '2024', '2025'].map(yr => {
      const c = document.createElement('canvas'); c.width = 160; c.height = 200;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ddd6c6'; ctx.fillRect(0, 0, 160, 200);
      ctx.fillStyle = '#782824'; ctx.fillRect(0, 0, 160, 44);
      ctx.fillStyle = '#fff5ea'; ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(yr, 80, 31);
      ctx.fillStyle = '#262320'; ctx.font = 'bold 62px Georgia, serif'; ctx.fillText(String(1 + Math.floor(Math.random() * 28)), 80, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    });
    this.texs = texs;
    this.geo = new THREE.PlaneGeometry(0.16, 0.2, 2, 3);
    const p = this.geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 14) * 0.012);
    this.geo.computeVertexNormals();
    this.group = new THREE.Group(); this.group.renderOrder = 19;
    this.mats = texs.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, side: THREE.DoubleSide, transparent: true, opacity: 0 }));
    this.items = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.geo, this.mats[i % this.mats.length]);
      m.position.set((Math.random() - 0.5) * 3.4, Math.random() * 3.6 + 0.3, -0.5 - Math.random() * 2.4);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.group.add(m);
      this.items.push({ mesh: m, speed: 0.48 + Math.random() * 0.55, phase: Math.random() * 6.28, rx: (Math.random() - 0.5) * 2.6, ry: (Math.random() - 0.5) * 2.2 });
    }
  }
  setOpacity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); this.mats.forEach(m => m.opacity = v * 0.92); this.group.visible = v > 0.01; }
  update(dt, time) {
    if (!this.group.visible) return;
    for (const it of this.items) {
      it.mesh.position.y -= it.speed * dt;
      it.mesh.position.x += Math.sin(time * 1.4 + it.phase) * 0.25 * dt;
      it.mesh.rotation.x += it.rx * dt; it.mesh.rotation.y += it.ry * dt;
      if (it.mesh.position.y < 0.04) { it.mesh.position.y = 3.5; it.mesh.position.x = (Math.random() - 0.5) * 3.2; }
    }
  }
  dispose() { this.geo.dispose(); this.mats.forEach(m => m.dispose()); this.texs.forEach(t => t.dispose()); }
}

// ---------------------------------------------------------------------------
// SCENE 3: Heavy Steel-Reinforced Concrete Vault + Hydraulic Slams + Soft Bulb Cone
// ---------------------------------------------------------------------------
function createConcreteWallTex() {
  const s = 512, c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#5a5f66'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 480; i++) { const v = 50 + Math.floor(Math.random() * 68); ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.18)`; ctx.beginPath(); ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 44, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(18,20,24,0.82)'; ctx.lineWidth = 5;
  for (let p = 0; p <= s; p += 128) { ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke(); }
  ctx.fillStyle = 'rgba(18,20,24,0.72)'; ctx.fillRect(0, s - 46, s, 46);
  ctx.fillStyle = 'rgba(165,58,38,0.42)'; ctx.fillRect(0, s - 280, s, 10);
  const gB = ctx.createLinearGradient(0, s - 140, 0, s); gB.addColorStop(0, 'rgba(8,10,12,0)'); gB.addColorStop(1, 'rgba(8,10,12,0.84)');
  ctx.fillStyle = gB; ctx.fillRect(0, s - 140, s, 140);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1.5, 1.0); tex.anisotropy = 4; return tex;
}

export class ShrinkingRoom {
  constructor({ startRadius = 4.6, minRadius = 1.62, height = 3.6 } = {}) {
    this.startRadius = startRadius; this.minRadius = Math.max(1.55, minRadius); this.height = height;
    this.group = new THREE.Group(); this.group.renderOrder = 4;
    this.wallTex = createConcreteWallTex();
    this.wallMat = new THREE.MeshStandardMaterial({ map: this.wallTex, bumpMap: this.wallTex, bumpScale: 0.06, roughness: 0.88, metalness: 0.06, transparent: true, opacity: 0 });
    this.beamMat = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.86, roughness: 0.4, transparent: true, opacity: 0 });
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.65, metalness: 0.22, transparent: true, opacity: 0 });
    this.ceilMat = new THREE.MeshStandardMaterial({ color: 0x26292f, roughness: 0.95, transparent: true, opacity: 0 });
    const wGeo = new THREE.PlaneGeometry(1, height), beamGeo = new THREE.BoxGeometry(0.16, height, 0.18);
    this.walls = [
      { dir: new THREE.Vector3(0, 0, -1), rotY: 0 }, { dir: new THREE.Vector3(0, 0, 1), rotY: Math.PI },
      { dir: new THREE.Vector3(-1, 0, 0), rotY: Math.PI / 2 }, { dir: new THREE.Vector3(1, 0, 0), rotY: -Math.PI / 2 },
    ].map(cfg => {
      const wrap = new THREE.Group(), panel = new THREE.Mesh(wGeo, this.wallMat);
      const colL = new THREE.Mesh(beamGeo, this.beamMat), colR = new THREE.Mesh(beamGeo, this.beamMat);
      colL.position.set(-0.48, 0, 0.06); colR.position.set(0.48, 0, 0.06);
      wrap.add(panel, colL, colR); wrap.position.y = height * 0.5; wrap.rotation.y = cfg.rotY;
      this.group.add(wrap); return { wrap, panel, colL, colR, dir: cfg.dir };
    });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.floorMat); this.floor.position.y = 0.002;
    this.ceil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), this.ceilMat); this.ceil.position.y = height;
    this.lampPivot = new THREE.Group(); this.lampPivot.position.set(0, height, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.65, 6), this.beamMat); cord.position.y = -0.325;
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4b8, transparent: true, opacity: 0 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), this.bulbMat); bulb.position.y = -0.68;
    this.haloTex = makeSoftDotTexture(64);
    this.bulbHaloMat = new THREE.SpriteMaterial({ map: this.haloTex, color: 0xffd088, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const bulbHalo = new THREE.Sprite(this.bulbHaloMat); bulbHalo.scale.set(1.2, 1.2, 1); bulbHalo.position.y = -0.68;
    this.lampShaft = createSoftVolumetricShaft({ topRadius: 0.12, bottomRadius: 1.45, height: 2.8, color: 0xffd796, opacity: 0 });
    this.lampShaft.mesh.position.y = -2.08;
    this.lampLight = new THREE.PointLight(0xffdfb0, 0, 10, 1.3); this.lampLight.position.y = -0.74;
    this.beaconLight = new THREE.PointLight(0xff4e2a, 0, 8, 1.6); this.beaconLight.position.set(0, height - 0.3, -1.4);
    this.lampPivot.add(cord, bulb, bulbHalo, this.lampShaft.mesh, this.lampLight);

    const dCount = 180; this.dustPos = new Float32Array(dCount * 3);
    for (let i = 0; i < dCount; i++) { this.dustPos[i * 3] = (Math.random() - 0.5) * 4.5; this.dustPos[i * 3 + 1] = Math.random() * height; this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5; }
    this.dustGeo = new THREE.BufferGeometry(); this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dustMat = new THREE.PointsMaterial({ color: 0xc2c5cc, size: 0.036, transparent: true, opacity: 0, depthWrite: false });
    this.dust = new THREE.Points(this.dustGeo, this.dustMat);
    this.group.add(this.floor, this.ceil, this.lampPivot, this.beaconLight, this.dust); this.group.visible = false;
  }
  setState({ radius, opacity, time = 0, moving = false, dt = 0.016, jolt = 0 }) {
    const r = Math.max(this.minRadius, radius), span = r * 2, op = THREE.MathUtils.clamp(opacity, 0, 1);
    this.group.position.set((Math.random() - 0.5) * jolt * 0.04, (Math.random() - 0.5) * jolt * 0.03, 0);
    for (const w of this.walls) { w.wrap.position.x = w.dir.x * r; w.wrap.position.z = w.dir.z * r; w.panel.scale.set(span, 1, 1); w.colL.position.x = -r * 0.94; w.colR.position.x = r * 0.94; }
    this.floor.scale.set(span, span, 1); this.ceil.scale.set(span, span, 1);
    this.wallMat.opacity = op; this.beamMat.opacity = op; this.floorMat.opacity = op; this.ceilMat.opacity = op;
    const swing = moving ? 0.28 + jolt * 0.25 : 0.08;
    this.lampPivot.rotation.z = Math.sin(time * 2.1) * swing; this.lampPivot.rotation.x = Math.cos(time * 1.4) * swing * 0.6;
    const flicker = 0.8 + 0.2 * Math.sin(time * 26.0) * Math.sin(time * 7.1);
    this.bulbMat.opacity = op * flicker; this.bulbHaloMat.opacity = op * 0.72 * flicker;
    this.lampShaft.setOpacity(op * 0.16 * flicker); this.lampShaft.update(time);
    this.lampLight.intensity = op * 5.8 * flicker;
    this.beaconLight.intensity = op * (moving ? (1.8 + 1.8 * Math.sin(time * 5.0)) : 0.65);
    this.dustMat.opacity = op * (moving ? 0.7 : 0.16);
    if (op > 0.01) {
      for (let i = 0; i < this.dustPos.length / 3; i++) {
        this.dustPos[i * 3 + 1] -= (moving ? 1.15 : 0.18) * dt;
        if (this.dustPos[i * 3 + 1] < 0.05) { this.dustPos[i * 3] = (Math.random() - 0.5) * r * 1.9; this.dustPos[i * 3 + 1] = this.height - 0.1; this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * r * 1.9; }
      }
      this.dustGeo.attributes.position.needsUpdate = true;
    }
    this.group.visible = op > 0.01;
  }
  dispose() {
    this.walls[0].panel.geometry.dispose(); this.walls[0].colL.geometry.dispose(); this.floor.geometry.dispose(); this.ceil.geometry.dispose();
    this.wallMat.dispose(); this.beamMat.dispose(); this.floorMat.dispose(); this.ceilMat.dispose(); this.bulbMat.dispose();
    this.bulbHaloMat.dispose(); this.haloTex.dispose(); this.lampShaft.dispose(); this.dustGeo.dispose(); this.dustMat.dispose(); this.wallTex.dispose();
  }
}

export class FloatingClocks {
  constructor(count = 6) {
    this.group = new THREE.Group(); this.group.renderOrder = 16;
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d'), bg = ctx.createRadialGradient(256, 256, 30, 256, 256, 248);
    bg.addColorStop(0, '#eee9dc'); bg.addColorStop(0.75, '#d7d0be'); bg.addColorStop(1, '#9f9681');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(256, 256, 244, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, isH = i % 5 === 0;
      ctx.strokeStyle = isH ? '#1f1d1a' : '#4a453d'; ctx.lineWidth = isH ? 8 : 2.5;
      ctx.beginPath(); ctx.moveTo(256 + Math.cos(a) * (isH ? 186 : 204), 256 + Math.sin(a) * (isH ? 186 : 204));
      ctx.lineTo(256 + Math.cos(a) * 224, 256 + Math.sin(a) * 224); ctx.stroke();
    }
    const nums = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    ctx.fillStyle = '#1f1d1a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 34px Georgia, serif';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; ctx.fillText(nums[i], 256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150); }
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.faceGeo = new THREE.CircleGeometry(0.24, 32); this.rimGeo = new THREE.TorusGeometry(0.248, 0.022, 10, 32);
    this.backGeo = new THREE.CylinderGeometry(0.252, 0.252, 0.055, 32); this.backGeo.rotateX(Math.PI / 2);
    this.faceMat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.45, transparent: true, opacity: 0 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: 0x3b3328, metalness: 0.85, roughness: 0.34, transparent: true, opacity: 0 });
    this.handMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.72, roughness: 0.28, transparent: true, opacity: 0 });
    this.secMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, metalness: 0.35, roughness: 0.35, transparent: true, opacity: 0 });
    const makeArrow = (len, w) => {
      const s = new THREE.Shape();
      s.moveTo(-w * 0.5, -len * 0.16); s.lineTo(w * 0.5, -len * 0.16); s.lineTo(w * 0.28, len * 0.78);
      s.lineTo(w * 0.95, len * 0.78); s.lineTo(0, len); s.lineTo(-w * 0.95, len * 0.78); s.lineTo(-w * 0.28, len * 0.78);
      s.closePath(); return new THREE.ShapeGeometry(s);
    };
    this.hourGeo = makeArrow(0.115, 0.016); this.minGeo = makeArrow(0.172, 0.011); this.secGeo = makeArrow(0.192, 0.006); this.pinGeo = new THREE.CircleGeometry(0.014, 12);

    this.items = [];
    const buildClock = scale => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.backGeo, this.rimMat); body.position.z = -0.028;
      const hourPivot = new THREE.Group(); hourPivot.position.z = 0.008; hourPivot.add(new THREE.Mesh(this.hourGeo, this.handMat));
      const minPivot = new THREE.Group(); minPivot.position.z = 0.013; minPivot.add(new THREE.Mesh(this.minGeo, this.handMat));
      const secPivot = new THREE.Group(); secPivot.position.z = 0.018; secPivot.add(new THREE.Mesh(this.secGeo, this.secMat));
      const pin = new THREE.Mesh(this.pinGeo, this.rimMat); pin.position.z = 0.021;
      g.add(body, new THREE.Mesh(this.faceGeo, this.faceMat), new THREE.Mesh(this.rimGeo, this.rimMat), hourPivot, minPivot, secPivot, pin);
      g.scale.setScalar(scale); return { mesh: g, hourPivot, minPivot, secPivot };
    };
    const giant = buildClock(3.6); giant.mesh.position.set(0, 1.9, -1.58); this.group.add(giant.mesh);
    this.items.push({ ...giant, baseY: 1.9, phase: 0, secAngle: 0, minAngle: 0, hourAngle: 0, isGiant: true });
    for (let i = 0; i < count; i++) {
      const cl = buildClock(0.95), ang = (i / count) * Math.PI * 2 + 0.35, dist = 1.46 + (i % 2) * 0.12;
      cl.mesh.position.set(Math.sin(ang) * dist, 1.45 + (i % 3) * 0.34, -Math.cos(ang) * dist); this.group.add(cl.mesh);
      this.items.push({ ...cl, baseY: cl.mesh.position.y, phase: i * 1.13, secAngle: Math.random() * 6.28, minAngle: Math.random() * 6.28, hourAngle: Math.random() * 6.28, isGiant: false });
    }
  }
  tickStep() { for (const it of this.items) { it.secAngle -= (Math.PI * 2) / 60; it.minAngle -= (Math.PI * 2) / 600; it.hourAngle -= (Math.PI * 2) / 7200; } }
  setOpacity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); this.faceMat.opacity = v * 0.92; this.rimMat.opacity = v; this.handMat.opacity = v; this.secMat.opacity = v; this.group.visible = v > 0.01; }
  update(time, headPos, raceSpeed = 0) {
    if (!this.group.visible) return;
    for (const it of this.items) {
      if (it.isGiant) {
        it.hourPivot.rotation.z -= raceSpeed * 0.04; it.minPivot.rotation.z -= raceSpeed * 0.25; it.secPivot.rotation.z -= raceSpeed * 1.1;
        if (raceSpeed === 0) it.secPivot.rotation.z = THREE.MathUtils.lerp(it.secPivot.rotation.z, it.secAngle, 0.3);
      } else {
        it.mesh.position.y = it.baseY + Math.sin(time * 0.72 + it.phase) * 0.05; if (headPos) it.mesh.lookAt(headPos);
        it.hourPivot.rotation.z = THREE.MathUtils.lerp(it.hourPivot.rotation.z, it.hourAngle - time * 0.02, 0.25);
        it.minPivot.rotation.z = THREE.MathUtils.lerp(it.minPivot.rotation.z, it.minAngle - time * 0.08 - raceSpeed * 0.15, 0.25);
        it.secPivot.rotation.z = THREE.MathUtils.lerp(it.secPivot.rotation.z, it.secAngle - raceSpeed * 0.6, 0.35);
      }
    }
  }
  dispose() {
    this.faceGeo.dispose(); this.rimGeo.dispose(); this.backGeo.dispose(); this.hourGeo.dispose(); this.minGeo.dispose(); this.secGeo.dispose(); this.pinGeo.dispose();
    this.faceMat.dispose(); this.rimMat.dispose(); this.handMat.dispose(); this.secMat.dispose(); this.tex.dispose();
  }
}

export class ShreddedPhoto {
  constructor(texture, { width = 1.28, height = 0.96, count = 28 } = {}) {
    this.group = new THREE.Group(); this.group.renderOrder = 24;
    this.width = width; this.height = height; this.state = 'shattered';
    this.frontMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false });
    this.backMat = new THREE.MeshBasicMaterial({ color: 0xeae4d6, side: THREE.DoubleSide, toneMapped: false });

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
          for (let s = 1; s < steps; s++) { const t = s / steps, rip = (Math.random() - 0.5) * 0.018; jagged.push([THREE.MathUtils.clamp(a[0] + ex * t + nx * rip, 0, 1), THREE.MathUtils.clamp(a[1] + ey * t + ny * rip, 0, 1)]); }
        }
      }
      const verts = [], uvs = [], indices = [], expand = 1.04;
      verts.push(0, 0, 0); uvs.push(cx, cy);
      for (let k = 0; k < jagged.length; k++) { const pu = jagged[k][0], pv = jagged[k][1]; verts.push((pu - cx) * width * expand, (pv - cy) * height * expand, 0); uvs.push(pu, pv); }
      for (let k = 1; k <= jagged.length; k++) indices.push(0, k, k === jagged.length ? 1 : k + 1);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); this.geos.push(geo);

      const pieceGroup = new THREE.Group(), front = new THREE.Mesh(geo, this.frontMat), back = new THREE.Mesh(geo, this.backMat);
      front.position.z = 0.002; back.scale.setScalar(1.028); pieceGroup.add(back, front); pieceGroup.renderOrder = 24;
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
  dispose() { this.geos.forEach(g => g.dispose()); this.frontMat.dispose(); this.backMat.dispose(); }
}

// ---------------------------------------------------------------------------
// SCENE 4: Cathedral of Light (obsidian mirror floor + soft glowing pillars + rising lantern prayers!)
// ---------------------------------------------------------------------------
export class CathedralOfLight {
  constructor() {
    this.group = new THREE.Group();
    this.dotTex = makeSoftDotTexture(64);
    this.floorGeo = new THREE.CircleGeometry(20, 48); this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.14, metalness: 0.88, transparent: true, opacity: 0.92 });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat); this.floor.position.y = -0.015; this.floor.renderOrder = -3;

    this.shafts = [];
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1, row = Math.floor(i / 2);
      const s = createSoftVolumetricShaft({ topRadius: 0.25, bottomRadius: 0.95, height: 11.0, color: 0xffd78c, opacity: 0.1 });
      s.mesh.position.set(side * (2.6 + row * 0.7), 5.2, -3.2 - row * 2.6);
      this.group.add(s.mesh); this.shafts.push(s);
    }

    // Warm rising prayer-lantern motes drifting heavenward around the viewer
    this.starCount = 260; this.starPos = new Float32Array(this.starCount * 3);
    for (let i = 0; i < this.starCount; i++) {
      const r = 1.6 + Math.random() * 10, a = Math.random() * Math.PI * 2;
      this.starPos[i * 3] = Math.cos(a) * r; this.starPos[i * 3 + 1] = 0.2 + Math.random() * 6.5; this.starPos[i * 3 + 2] = Math.sin(a) * r - 1.5;
    }
    this.starGeo = new THREE.BufferGeometry(); this.starGeo.setAttribute('position', new THREE.BufferAttribute(this.starPos, 3));
    this.starMat = new THREE.PointsMaterial({ map: this.dotTex, color: 0xffdf9e, size: 0.082, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
    this.stars = new THREE.Points(this.starGeo, this.starMat);

    this.threadMatL = new THREE.LineBasicMaterial({ color: 0xffe3a3, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
    this.threadMatR = new THREE.LineBasicMaterial({ color: 0xffe3a3, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
    this.threadGeoL = new THREE.BufferGeometry(); this.threadGeoR = new THREE.BufferGeometry();
    this.threadL = new THREE.Line(this.threadGeoL, this.threadMatL); this.threadL.renderOrder = 26;
    this.threadR = new THREE.Line(this.threadGeoR, this.threadMatR); this.threadR.renderOrder = 26;
    this.group.add(this.floor, this.stars, this.threadL, this.threadR);
    this._mid = new THREE.Vector3();
  }
  updateThreads(momPos, dadPos, handTarget, strength, time) {
    const draw = (from, geo, mat) => {
      if (strength <= 0.02) { mat.opacity = 0; return; }
      this._mid.copy(from).lerp(handTarget, 0.5); this._mid.y += Math.sin(time * 3.0) * 0.14 + 0.18;
      geo.setFromPoints(new THREE.QuadraticBezierCurve3(from, this._mid, handTarget).getPoints(18));
      mat.opacity = Math.min(1, strength);
    };
    draw(momPos, this.threadGeoL, this.threadMatL); draw(dadPos, this.threadGeoR, this.threadMatR);
  }
  update(dt, time) {
    this.shafts.forEach(s => s.update(time));
    for (let i = 0; i < this.starCount; i++) {
      this.starPos[i * 3 + 1] += Math.sin(time * 0.5 + i) * 0.04 * dt + 0.06 * dt;
      if (this.starPos[i * 3 + 1] > 6.8) this.starPos[i * 3 + 1] = 0.2;
    }
    this.starGeo.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.floorGeo.dispose(); this.floorMat.dispose(); this.shafts.forEach(s => s.dispose());
    this.starGeo.dispose(); this.starMat.dispose(); this.threadGeoL.dispose(); this.threadGeoR.dispose();
    this.threadMatL.dispose(); this.threadMatR.dispose(); this.dotTex.dispose();
  }
}

export function createMemoryCloud(texture, size = 0.94) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0; float ang = atan(c.y, c.x);
        float wob = sin(ang * 5.0 + uTime * 1.4) * 0.075 + cos(ang * 9.0 - uTime * 1.1) * 0.04;
        float dist = length(c) + wob; float alpha = smoothstep(0.97, 0.44, dist) * uOpacity;
        if (alpha < 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        gl_FragColor = vec4(mix(tex.rgb, vec3(1.0, 0.9, 0.72), smoothstep(0.55, 0.94, dist) * 0.34), alpha);
      }
    `,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(size, size), mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 22;
  return { mesh, update(t, o) { mat.uniforms.uTime.value = t; mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(o, 0, 1); mesh.visible = o > 0.01; }, dispose() { geo.dispose(); mat.dispose(); } };
}

export function createLightPortal() {
  const group = new THREE.Group(); group.renderOrder = 18;
  const outerGeo = new THREE.RingGeometry(0.95, 1.56, 44);
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xffe4a1, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const innerGeo = new THREE.CircleGeometry(1.02, 44);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const haloTex = makeSoftDotTexture(128);
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: 0xffd578, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat); halo.scale.set(5.4, 6.4, 1);
  const inner = new THREE.Mesh(innerGeo, innerMat); inner.position.z = -0.02;
  group.add(halo, new THREE.Mesh(outerGeo, outerMat), inner); group.position.set(0, 1.75, -3.6); group.visible = false;
  return {
    group,
    setState(openAmount, op) { const s = THREE.MathUtils.clamp(openAmount, 0.01, 1.42); group.scale.set(s, s * 1.28, 1); outerMat.opacity = op * 0.78; innerMat.opacity = op * 0.88; haloMat.opacity = op * 0.65; group.visible = op > 0.01; },
    dispose() { outerGeo.dispose(); outerMat.dispose(); innerGeo.dispose(); innerMat.dispose(); haloMat.dispose(); haloTex.dispose(); },
  };
}

// Soft Fresnel volumetric mosque sunbeams (zero sharp edges!)
export function createMosqueAtmosphere() {
  const group = new THREE.Group(); group.renderOrder = 20;
  const shafts = [];
  for (let i = 0; i < 4; i++) {
    const s = createSoftVolumetricShaft({ topRadius: 0.35, bottomRadius: 1.95, height: 8.8, color: 0xffe8b0, opacity: 0 });
    s.mesh.position.set(-2.4 + i * 1.6, 3.4, -2.6 + (i % 2) * 0.6);
    s.mesh.rotation.z = -0.34; s.mesh.rotation.x = 0.14;
    group.add(s.mesh); shafts.push(s);
  }
  const dustCount = 260, pos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) { pos[i * 3] = (Math.random() - 0.5) * 9; pos[i * 3 + 1] = 0.3 + Math.random() * 4.2; pos[i * 3 + 2] = (Math.random() - 0.5) * 9; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustTex = makeSoftDotTexture(48);
  const dustMat = new THREE.PointsMaterial({ color: 0xffefc2, size: 0.048, map: dustTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  group.add(new THREE.Points(dustGeo, dustMat));
  return {
    group,
    setIntensity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); shafts.forEach(s => s.setOpacity(v * 0.18)); dustMat.opacity = v * 0.72; group.visible = v > 0.01; },
    update(dt, time) {
      if (!group.visible) return;
      shafts.forEach(s => s.update(time));
      for (let i = 0; i < dustCount; i++) { pos[i * 3 + 1] += Math.sin(time * 0.4 + i) * 0.04 * dt + 0.025 * dt; pos[i * 3] += Math.cos(time * 0.3 + i * 0.7) * 0.03 * dt; if (pos[i * 3 + 1] > 4.6) pos[i * 3 + 1] = 0.35; }
      dustGeo.attributes.position.needsUpdate = true;
    },
    dispose() { shafts.forEach(s => s.dispose()); dustGeo.dispose(); dustMat.dispose(); dustTex.dispose(); },
  };
}

export function createSkyGradient() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(0x0b1320) }, uBottom: { value: new THREE.Color(0x142030) } },
    vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vPos; void main() { float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.25, 0.9, h)), 1.0); }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const geo = new THREE.SphereGeometry(48, 24, 16), mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -20;
  return { mesh, setColors(t, b) { mat.uniforms.uTop.value.set(t); mat.uniforms.uBottom.value.set(b); }, dispose() { geo.dispose(); mat.dispose(); } };
}

export class ParticleBurst {
  constructor({ count = 340, size = 0.055, color = 0xffe29c, additive = true } = {}) {
    this.count = count; this.pos = new Float32Array(count * 3); this.vel = new Float32Array(count * 3);
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.tex = makeSoftDotTexture(64);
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
      this.pos[i3] = origin.x + (Math.random() - 0.5) * spread; this.pos[i3 + 1] = origin.y + (Math.random() - 0.5) * spread * 1.4; this.pos[i3 + 2] = origin.z + (Math.random() - 0.5) * spread;
      this.vel[i3] = (Math.random() - 0.5) * speed; this.vel[i3 + 1] = Math.random() * 0.9 * speed + lift * 0.5; this.vel[i3 + 2] = (Math.random() - 0.5) * speed;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
  update(dt) {
    if (!this.active) return; this.age += dt; const t = this.age / this.duration;
    if (t >= 1) { this.active = false; this.points.visible = false; this.mat.opacity = 0; return; }
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (this.convergeTarget && t > 0.28) {
        this.pos[i3] = THREE.MathUtils.lerp(this.pos[i3], this.convergeTarget.x, dt * 1.8);
        this.pos[i3 + 1] = THREE.MathUtils.lerp(this.pos[i3 + 1], this.convergeTarget.y, dt * 1.8);
        this.pos[i3 + 2] = THREE.MathUtils.lerp(this.pos[i3 + 2], this.convergeTarget.z, dt * 1.8);
      } else {
        this.vel[i3] += this.wind.x * dt * 0.52; this.vel[i3 + 1] += this.lift * dt * 0.42; this.vel[i3 + 2] += this.wind.z * dt * 0.45;
        this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.mat.opacity = Math.pow(1 - t, 1.15);
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

export class AudioEngine {
  constructor() { this.ctx = null; this.master = null; this.tracks = new Map(); this.musicGain = null; this.musicStarted = false; this.unlocked = false; }
  unlock() {
    if (this.unlocked) return; const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    this.ctx = new Ctx(); this.master = this.ctx.createGain(); this.master.gain.value = 0.88; this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); this.unlocked = true;
  }
  async playMusicLoop(url = './audio/motivation.mp3', volume = 0.52) {
    this.unlock(); if (!this.ctx || this.musicStarted) return;
    this.musicStarted = true; this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.001; this.musicGain.connect(this.master);
    try {
      const res = await fetch(url); if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.connect(this.musicGain); src.start();
      this._fadeGain(this.musicGain, volume, 2.2);
    } catch (err) { this.musicStarted = false; console.warn('[AudioEngine] motivation.mp3:', err?.message || err); }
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
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
        const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.36;
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 780;
        src.connect(lp); lp.connect(gain); src.start();
        this.tracks.set(name, { src, gain }); this._fadeGain(gain, volume * 0.6, fadeSec);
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
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3.8, this.ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 1.25));
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 165;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.85, now + 0.12); g.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }
  playHydraulicSlam() {
    if (!this.ctx) return; const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(92, now); o.frequency.exponentialRampToValueAtTime(26, now + 0.65);
    g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.75, now + 0.04); g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.95);
    this.playWallScrape(1.6);
  }
  playWallScrape(duration = 1.4) {
    if (!this.ctx) return; const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.25;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 95; lp.Q.value = 1.8;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.32, now + 0.2); g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }
  playClockTick(v = 0.28) {
    if (!this.ctx) return; const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1050, now); o.frequency.exponentialRampToValueAtTime(190, now + 0.032);
    g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.065);
  }
  playHeartbeat(v = 0.62) {
    if (!this.ctx) return;
    const p = (off, f, a) => {
      const now = this.ctx.currentTime + off, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(32, now + 0.18);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(a, now + 0.025); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.26);
    };
    p(0, 74, v); p(0.24, 62, v * 0.72);
  }
  playChainClink(intensity = 0.4) {
    if (!this.ctx) return; const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(2800 + Math.random() * 900, now);
    g.gain.setValueAtTime(0.045 * intensity, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.1);
  }
  playChime(v = 0.3) {
    if (!this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const now = this.ctx.currentTime + idx * 0.15, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(v * 0.45, now + 0.04); g.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 2.3);
    });
  }
  dispose() { this.tracks.forEach(t => { try { t.src.stop?.(); } catch {} }); this.tracks.clear(); try { this.ctx?.close?.(); } catch {} }
}
// END OF visuals.js