import * as THREE from 'three';

function makeSoftDotTexture(size = 64) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const h = size * 0.5;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// SCENE 1: Wet Asphalt Floor (puddles + live raindrop ripples) + 3-layer Rain
// ---------------------------------------------------------------------------
export class RainSystem {
  constructor({ count = 1050, radius = 11.5, height = 9.5 } = {}) {
    this.group = new THREE.Group();
    this.group.renderOrder = 18;
    this.count = count; this.radius = radius; this.height = height;
    this.frozen = false; this.intensity = 1;
    this.wind = new THREE.Vector3(4.6, 0, 1.5);

    this.floorGeo = new THREE.CircleGeometry(24, 64);
    this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.96 },
        uFlash: { value: 0 },
        uSkyColor: { value: new THREE.Color(0x21364f) },
        uFogColor: { value: new THREE.Color(0x09111c) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uFlash;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
          return v;
        }
        vec2 rippleNormal(vec2 uv, float scale, float speed, float timeOffset) {
          vec2 p = uv * scale;
          vec2 id = floor(p), gv = fract(p) - 0.5;
          float rnd = hash21(id + timeOffset);
          vec2 center = (vec2(rnd, fract(rnd * 37.3)) - 0.5) * 0.55;
          float t = fract(uTime * speed + rnd * 6.283);
          float d = length(gv - center);
          float ring = sin((d - t * 0.44) * 58.0) * exp(-abs(d - t * 0.44) * 26.0);
          float fade = smoothstep(0.0, 0.08, t) * smoothstep(0.95, 0.25, t);
          return normalize(gv - center + 0.0001) * ring * fade * 0.52;
        }

        void main() {
          vec2 wp = vWorldPos.xz;
          float dist = length(cameraPosition - vWorldPos);
          float grain = fbm(wp * 4.5) * 0.6 + noise(wp * 26.0) * 0.4;
          float puddle = smoothstep(0.40, 0.56, fbm(wp * 0.36 + 2.4));

          vec2 rip = rippleNormal(wp, 1.4, 1.15, 1.0)
                   + rippleNormal(wp, 2.3, 1.42, 11.7)
                   + rippleNormal(wp, 3.3, 0.96, 27.3);
          vec3 N = normalize(vec3(
            rip.x * mix(0.24, 1.25, puddle) + (grain - 0.5) * (1.0 - puddle) * 0.16,
            1.0,
            rip.y * mix(0.24, 1.25, puddle) + (noise(wp * 19.0 + 5.1) - 0.5) * (1.0 - puddle) * 0.16
          ));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.4);
          vec3 asphalt = mix(vec3(0.044, 0.05, 0.06), vec3(0.014, 0.02, 0.028), puddle) * (0.8 + grain * 0.4);
          vec3 R = reflect(-V, N);
          vec3 refl = mix(uFogColor * 0.7, uSkyColor * (1.25 + uFlash * 4.8), smoothstep(-0.06, 0.55, R.y));

          vec3 Lmoon = normalize(vec3(-0.32, 0.38, -0.86));
          vec3 Llamp = normalize(vec3(0.42, 0.18, -0.88));
          float shin = mix(24.0, 210.0, puddle);
          float sMoon = pow(max(dot(R, Lmoon), 0.0), shin) * (0.5 + uFlash * 3.6);
          float sLamp = pow(max(dot(R, Llamp), 0.0), mix(18.0, 120.0, puddle)) * 0.45;

          vec3 col = asphalt + refl * fresnel * mix(0.3, 0.95, puddle)
                   + vec3(0.72, 0.85, 1.0) * sMoon * (0.35 + puddle * 0.65)
                   + vec3(1.0, 0.72, 0.42) * sLamp * (0.3 + puddle * 0.7);

          // Linear far fade ONLY (keeps foreground < 6m crystal clear!)
          float fogF = smoothstep(7.5, 22.0, dist);
          col = mix(col, uFogColor, fogF * 0.92);
          float edge = 1.0 - smoothstep(14.0, 23.0, length(wp));
          gl_FragColor = vec4(col, uOpacity * edge);
        }
      `,
      transparent: true, depthWrite: true,
    });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floor.position.y = 0.004;
    this.floor.renderOrder = -2;

    const sc = document.createElement('canvas');
    sc.width = 16; sc.height = 128;
    const sctx = sc.getContext('2d');
    const sg = sctx.createLinearGradient(0, 0, 0, 128);
    sg.addColorStop(0, 'rgba(205,228,255,0)');
    sg.addColorStop(0.65, 'rgba(205,228,255,0.48)');
    sg.addColorStop(0.92, 'rgba(245,250,255,0.96)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg; sctx.fillRect(4, 0, 8, 128);
    this.streakTex = new THREE.CanvasTexture(sc);

    this.dropGeo = new THREE.PlaneGeometry(0.011, 0.72);
    this.dropMat = new THREE.MeshBasicMaterial({
      map: this.streakTex, color: 0xd8ebff, transparent: true, opacity: 0.58,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    this.drops = new THREE.InstancedMesh(this.dropGeo, this.dropMat, count);
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 24;

    this.dropPos = new Float32Array(count * 3);
    this.dropSpeed = new Float32Array(count);
    this.dropScale = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = Math.pow(Math.random(), 0.75) * radius;
      const a = Math.random() * Math.PI * 2;
      this.dropPos[i * 3] = Math.cos(a) * r;
      this.dropPos[i * 3 + 1] = Math.random() * height;
      this.dropPos[i * 3 + 2] = Math.sin(a) * r - 1.0;
      this.dropSpeed[i] = 12.0 + Math.random() * 7.5;
      this.dropScale[i] = 0.65 + Math.random() * 1.2;
    }

    this.mistCount = 130;
    this.mistPos = new Float32Array(this.mistCount * 3);
    this.mistVel = new Float32Array(this.mistCount * 3);
    for (let i = 0; i < this.mistCount; i++) this._resetMist(i);
    this.mistGeo = new THREE.BufferGeometry();
    this.mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPos, 3));
    this.mistTex = makeSoftDotTexture(64);
    this.mistMat = new THREE.PointsMaterial({
      map: this.mistTex, color: 0x9cb8d4, size: 0.38, transparent: true, opacity: 0.11, depthWrite: false,
    });
    this.mist = new THREE.Points(this.mistGeo, this.mistMat);
    this.mist.frustumCulled = false;
    this.mist.renderOrder = 19;

    this.group.add(this.floor, this.drops, this.mist);
    this._dummy = new THREE.Object3D();
    this._up = new THREE.Vector3(0, 1, 0);
    this._velDir = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._qFace = new THREE.Quaternion();
  }

  _resetMist(i) {
    this.mistPos[i * 3] = (Math.random() - 0.5) * 14;
    this.mistPos[i * 3 + 1] = 0.06 + Math.random() * 0.35;
    this.mistPos[i * 3 + 2] = -2.2 - Math.random() * 10; // keep misty spray behind hero!
    this.mistVel[i * 3] = 1.9 + Math.random() * 2.4;
    this.mistVel[i * 3 + 1] = 0.06 + Math.random() * 0.22;
    this.mistVel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
  }

  setFlash(amount) {
    this.floorMat.uniforms.uFlash.value = amount;
    this.dropMat.opacity = (0.54 + amount * 0.42) * this.intensity;
  }

  setIntensity(a) {
    this.intensity = THREE.MathUtils.clamp(a, 0, 1);
    this.floorMat.uniforms.uOpacity.value = 0.96 * this.intensity;
    this.dropMat.opacity = 0.56 * this.intensity;
    this.mistMat.opacity = 0.11 * this.intensity;
    this.group.visible = this.intensity > 0.01;
  }

  update(dt, time, headPos = null) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04);
    if (!this.frozen) this.floorMat.uniforms.uTime.value = time;

    const gust = 0.8 + 0.52 * Math.sin(time * 0.95) + 0.3 * Math.sin(time * 2.4);
    const wx = this.wind.x * gust, wz = this.wind.z * gust;
    this._velDir.set(-wx, 13.5, -wz).normalize();
    this._q.setFromUnitVectors(this._up, this._velDir);

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (!this.frozen) {
        this.dropPos[i3] += wx * safeDt;
        this.dropPos[i3 + 1] -= this.dropSpeed[i] * safeDt;
        this.dropPos[i3 + 2] += wz * safeDt;
        if (this.dropPos[i3 + 1] < 0.02) {
          this.dropPos[i3 + 1] = this.height + Math.random() * 2.2;
          this.dropPos[i3] -= wx * 0.65;
          if (Math.abs(this.dropPos[i3]) > this.radius) {
            this.dropPos[i3] = (Math.random() - 0.5) * this.radius * 2;
            this.dropPos[i3 + 2] = (Math.random() - 0.5) * this.radius * 2 - 1.0;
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
      this._dummy.scale.set(0.85, this.frozen ? s * 0.56 : s * 1.18, 1);
      this._dummy.updateMatrix();
      this.drops.setMatrixAt(i, this._dummy.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;

    if (!this.frozen) {
      for (let i = 0; i < this.mistCount; i++) {
        const i3 = i * 3;
        this.mistPos[i3] += (this.mistVel[i3] + wx * 0.35) * safeDt;
        this.mistPos[i3 + 1] += this.mistVel[i3 + 1] * safeDt;
        this.mistPos[i3 + 2] += (this.mistVel[i3 + 2] + wz * 0.25) * safeDt;
        if (this.mistPos[i3] > 9 || this.mistPos[i3 + 1] > 0.95) this._resetMist(i);
      }
      this.mistGeo.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.floorGeo.dispose(); this.floorMat.dispose();
    this.dropGeo.dispose(); this.dropMat.dispose(); this.streakTex.dispose();
    this.mistGeo.dispose(); this.mistMat.dispose(); this.mistTex.dispose();
  }
}

// ---------------------------------------------------------------------------
// SCENE 1: Raging Storm Branching Lightning (safe >= 3.8s cooldown)
// ---------------------------------------------------------------------------
export class LightningSystem {
  constructor({ onThunder = null, onFlash = null } = {}) {
    this.onThunder = onThunder; this.onFlash = onFlash;
    this.group = new THREE.Group();
    this.light = new THREE.DirectionalLight(0xd4e8ff, 0);
    this.light.position.set(-9, 18, -20);
    this.group.add(this.light);

    this.boltGroup = new THREE.Group();
    this.boltMat = new THREE.MeshBasicMaterial({
      color: 0xf6faff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.cloudGlowMat = new THREE.MeshBasicMaterial({
      map: makeSoftDotTexture(128), color: 0x99ccff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.cloudGlow = new THREE.Mesh(new THREE.PlaneGeometry(32, 16), this.cloudGlowMat);
    this.cloudGlow.position.set(0, 11.5, -24);
    this.group.add(this.boltGroup, this.cloudGlow);

    this.active = false;
    this.flashStrength = 0;
    this.cooldown = 1.6; // First dramatic lightning hits quickly!
    this.thunderTimer = -1;
    this.minInterval = 3.8; // Safe: ~0.26 flashes/sec max (well below 3/sec limit)
    this._rebuildBolt();
  }

  _rebuildBolt() {
    while (this.boltGroup.children.length) {
      const c = this.boltGroup.children.pop();
      c.geometry?.dispose?.();
    }
    const addSeg = (a, b, t) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const geo = new THREE.CylinderGeometry(t * 0.6, t, dir.length(), 5);
      const mesh = new THREE.Mesh(geo, this.boltMat);
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.boltGroup.add(mesh);
    };
    const cur = new THREE.Vector3(0, 19, 0);
    for (let i = 0; i < 10; i++) {
      const next = cur.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.1, -1.9 - Math.random() * 0.5, 0));
      addSeg(cur, next, 0.16 - i * 0.01);
      if (i >= 1 && i <= 7 && Math.random() < 0.7) {
        let bc = next.clone();
        const side = Math.random() < 0.5 ? -1 : 1;
        for (let b = 0; b < 4; b++) {
          const bn = bc.clone().add(new THREE.Vector3(side * (0.85 + Math.random() * 1.15), -1.2 - Math.random() * 0.4, 0));
          addSeg(bc, bn, 0.055 - b * 0.01);
          bc = bn;
        }
      }
      cur.copy(next);
    }
  }

  trigger() {
    this._rebuildBolt();
    const x = (Math.random() - 0.5) * 16;
    const z = -19 - Math.random() * 7;
    this.boltGroup.position.set(x, 0, z);
    this.cloudGlow.position.set(x, 11.5, z - 0.8);
    this.flashStrength = 1.0;
    this.cooldown = this.minInterval + Math.random() * 3.4;
    this.thunderTimer = 0.45 + Math.random() * 0.75;
  }

  update(dt) {
    if (this.thunderTimer > 0) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) { this.thunderTimer = -1; this.onThunder?.(); }
    }
    if (this.active) {
      this.cooldown -= dt;
      if (this.cooldown <= 0) this.trigger();
    }
    if (this.flashStrength > 0.005) {
      this.flashStrength = Math.max(0, this.flashStrength - dt * 1.75);
      this.light.intensity = this.flashStrength * 4.8;
      this.boltMat.opacity = Math.min(1, this.flashStrength * 1.5);
      this.cloudGlowMat.opacity = this.flashStrength * 0.85;
      this.boltGroup.visible = true;
      this.cloudGlow.visible = true;
      this.onFlash?.(this.flashStrength);
    } else {
      this.light.intensity = 0;
      this.boltGroup.visible = false;
      this.cloudGlow.visible = false;
      this.onFlash?.(0);
    }
  }

  dispose() {
    this.boltGroup.children.forEach(c => c.geometry?.dispose?.());
    this.boltMat.dispose();
    this.cloudGlow.geometry.dispose();
    this.cloudGlowMat.map?.dispose?.();
    this.cloudGlowMat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Multi-Layer Cinematic GLSL Transition Overlay (fast, organic, zero hard cuts)
// ---------------------------------------------------------------------------
export class TransitionOverlay {
  constructor() {
    this.geo = new THREE.SphereGeometry(0.45, 28, 20);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uMode: { value: 0 }, // 0 = vignette dissolve, 1 = golden anamorphic bloom, 2 = viscous color melt
        uColorA: { value: new THREE.Color(0x05080d) },
        uColorB: { value: new THREE.Color(0xffe099) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        uniform float uMode;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uTime;
        varying vec3 vDir;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          if (p <= 0.002) discard;
          vec3 col = uColorA;
          float alpha = p;

          if (uMode > 1.5) {
            // Turbulent glossy paint melt with multiple dripping columns & amber leading edge
            float az = atan(vDir.x, vDir.z) * 4.0;
            float y = 1.0 - (vDir.y * 0.5 + 0.5);
            float n1 = noise(vec2(az * 2.1, y * 1.1 - uTime * 0.5));
            float n2 = noise(vec2(az * 6.5, y * 2.2 - uTime * 0.85)) * 0.5;
            float drip = n1 * 0.55 + n2 * 0.35 + sin(az * 9.0) * 0.06;
            float front = p * 1.65 - 0.25 + drip * 0.52;
            float mask = smoothstep(front + 0.09, front - 0.06, y);
            float rim = exp(-pow(abs(y - front) * 14.0, 2.0));
            vec3 cooled = mix(vec3(0.09, 0.1, 0.12), vec3(0.26, 0.22, 0.24), n1);
            vec3 molten = mix(vec3(0.95, 0.48, 0.24), vec3(1.0, 0.86, 0.52), n2);
            col = mix(cooled, molten, rim * 0.92);
            alpha = mask * smoothstep(0.0, 0.08, p);
          } else if (uMode > 0.5) {
            // Golden anamorphic sun flare & horizontal lens sweep
            float sweep = exp(-pow(vDir.y * 5.2, 2.0)) * 0.55;
            float core = pow(p, 0.72);
            col = mix(uColorB, vec3(1.0, 0.97, 0.88), clamp(sin(p * 3.14159) + sweep, 0.0, 1.0));
            alpha = clamp(core + sweep * sin(p * 3.14159) * 0.6, 0.0, 1.0);
          } else {
            // Soft cloudy smoke dissolve
            float n = noise(vDir.xy * 4.2 + vDir.z * 2.1 + uTime * 0.25);
            float edge = smoothstep(p * 1.35 + 0.2, p * 1.35 - 0.25, n * 0.75 + 0.15);
            col = mix(uColorA, uColorB, (1.0 - edge) * 0.18);
            alpha = mix(smoothstep(0.0, 1.0, p), 1.0, edge * p);
          }
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.renderOrder = 999;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  set(mode, progress, colorA = 0x05080d, colorB = 0xffe299, time = 0) {
    this.mat.uniforms.uMode.value = mode === 'melt' ? 2 : mode === 'lightwave' ? 1 : 0;
    this.mat.uniforms.uProgress.value = THREE.MathUtils.clamp(progress, 0, 1);
    this.mat.uniforms.uColorA.value.set(colorA);
    this.mat.uniforms.uColorB.value.set(colorB);
    this.mat.uniforms.uTime.value = time;
    this.mesh.visible = progress > 0.004;
  }

  followHead(headPos) { this.mesh.position.copy(headPos); }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

export class LightWave {
  constructor() {
    this.geo = new THREE.SphereGeometry(1, 28, 20);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffe099, transparent: true, opacity: 0, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.visible = false; this.mesh.renderOrder = 25;
    this.active = false; this.progress = 0; this.duration = 1.65;
  }
  start(origin) {
    this.mesh.position.copy(origin); this.mesh.scale.setScalar(0.05);
    this.mesh.visible = true; this.mat.opacity = 0.85; this.progress = 0; this.active = true;
  }
  update(dt) {
    if (!this.active) return 0;
    this.progress = Math.min(1, this.progress + dt / this.duration);
    this.mesh.scale.setScalar(0.05 + (1 - Math.pow(1 - this.progress, 3)) * 24);
    this.mat.opacity = (1 - this.progress) * 0.78;
    if (this.progress >= 1) { this.active = false; this.mesh.visible = false; }
    return this.progress;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

export class ParticleBurst {
  constructor({ count = 280, size = 0.048, color = 0xffe29c, additive = true } = {}) {
    this.count = count;
    this.pos = new Float32Array(count * 3); this.vel = new Float32Array(count * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.tex = makeSoftDotTexture(64);
    this.mat = new THREE.PointsMaterial({
      color, size, map: this.tex, transparent: true, opacity: 0, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.visible = false; this.points.frustumCulled = false; this.points.renderOrder = 22;
    this.active = false; this.age = 0; this.duration = 4.5;
    this.wind = new THREE.Vector3(); this.lift = 0.4;
  }
  emit({ origin, spread = 0.28, color = null, wind = null, lift = 0.5, speed = 0.75, duration = 4.5 }) {
    if (color !== null) this.mat.color.set(color);
    if (wind) this.wind.copy(wind); else this.wind.set(0, 0, 0);
    this.lift = lift; this.duration = duration; this.age = 0;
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
    if (!this.active) return;
    this.age += dt;
    const t = this.age / this.duration;
    if (t >= 1) { this.active = false; this.points.visible = false; this.mat.opacity = 0; return; }
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.vel[i3] += this.wind.x * dt * 0.52;
      this.vel[i3 + 1] += this.lift * dt * 0.42;
      this.vel[i3 + 2] += this.wind.z * dt * 0.45;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.opacity = Math.pow(1 - t, 1.3);
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

// ---------------------------------------------------------------------------
// SCENE 2: Anatomically Realistic 4-Wing Butterflies (Monarch/Morpho/Swallowtail)
//          with antennae, detailed veins, & natural flap-then-glide physics
// ---------------------------------------------------------------------------
function makeRealisticWingTextures(species) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');

  // Rich base wing pigment
  const g = ctx.createRadialGradient(20, 128, 12, 110, 128, 220);
  if (species === 'monarch') {
    g.addColorStop(0, '#ffae33'); g.addColorStop(0.7, '#d95e12'); g.addColorStop(1, '#120d0a');
  } else if (species === 'morpho') {
    g.addColorStop(0, '#32a8ff'); g.addColorStop(0.68, '#0c4ca6'); g.addColorStop(1, '#090b10');
  } else {
    g.addColorStop(0, '#f4e08a'); g.addColorStop(0.72, '#c99b32'); g.addColorStop(1, '#12100c');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate dark outer margin
  ctx.strokeStyle = 'rgba(12, 10, 8, 0.92)';
  ctx.lineWidth = 34;
  ctx.strokeRect(0, 0, 256, 256);

  // Crisp botanical wing venation
  ctx.strokeStyle = 'rgba(15, 11, 9, 0.85)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.quadraticCurveTo(92, 24 + i * 28, 248, 8 + i * 33);
    ctx.stroke();
  }
  // Tiny pearlescent border spots
  ctx.fillStyle = 'rgba(255, 250, 238, 0.9)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(236, 24 + i * 26, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class ButterflySystem {
  constructor(count = 14) {
    this.group = new THREE.Group();
    this.group.renderOrder = 22;
    this.butterflies = [];
    this.heroState = 'flying'; this.landedTimer = 0; this.heroCooldown = 0;

    // Anatomically shaped FORE-wing
    const fore = new THREE.Shape();
    fore.moveTo(0, 0);
    fore.bezierCurveTo(0.018, 0.036, 0.068, 0.056, 0.072, 0.022);
    fore.bezierCurveTo(0.074, 0.002, 0.044, -0.012, 0, -0.006);
    const foreGeo = new THREE.ShapeGeometry(fore, 8);

    // Scalloped HIND-wing
    const hind = new THREE.Shape();
    hind.moveTo(0, -0.004);
    hind.bezierCurveTo(0.036, -0.008, 0.054, -0.024, 0.042, -0.048);
    hind.bezierCurveTo(0.028, -0.062, 0.008, -0.052, 0, -0.022);
    const hindGeo = new THREE.ShapeGeometry(hind, 8);

    const bodyGeo = new THREE.CapsuleGeometry(0.0036, 0.042, 4, 8);
    bodyGeo.rotateX(Math.PI / 2);
    const antCurveL = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.024), new THREE.Vector3(-0.008, 0.01, -0.042), new THREE.Vector3(-0.016, 0.012, -0.052));
    const antCurveR = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.024), new THREE.Vector3(0.008, 0.01, -0.042), new THREE.Vector3(0.016, 0.012, -0.052));
    const antGeoL = new THREE.TubeGeometry(antCurveL, 6, 0.0009, 4, false);
    const antGeoR = new THREE.TubeGeometry(antCurveR, 6, 0.0009, 4, false);

    this.sharedGeos = [foreGeo, hindGeo, bodyGeo, antGeoL, antGeoR];
    this.sharedMats = [];
    this.sharedTexs = [];

    const speciesList = ['monarch', 'morpho', 'swallowtail'];
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.72 });
    this.sharedMats.push(bodyMat);

    for (let i = 0; i < count; i++) {
      const tex = makeRealisticWingTextures(speciesList[i % speciesList.length]);
      this.sharedTexs.push(tex);
      const wingMat = new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.42, metalness: 0.14,
        side: THREE.DoubleSide, transparent: true, opacity: 0.96,
      });
      this.sharedMats.push(wingMat);

      const root = new THREE.Group();
      const rPivot = new THREE.Group();
      rPivot.add(new THREE.Mesh(foreGeo, wingMat), new THREE.Mesh(hindGeo, wingMat));
      const lPivot = new THREE.Group();
      const lf = new THREE.Mesh(foreGeo, wingMat); lf.scale.x = -1;
      const lh = new THREE.Mesh(hindGeo, wingMat); lh.scale.x = -1;
      lPivot.add(lf, lh);

      root.add(rPivot, lPivot, new THREE.Mesh(bodyGeo, bodyMat), new THREE.Mesh(antGeoL, bodyMat), new THREE.Mesh(antGeoR, bodyMat));
      if (i === 0) root.scale.setScalar(1.25);

      this.group.add(root);
      this.butterflies.push({
        root, rPivot, lPivot,
        phase: Math.random() * Math.PI * 2,
        speed: 0.36 + Math.random() * 0.4,
        radius: 1.15 + Math.random() * 2.6,
        height: 1.2 + Math.random() * 1.35,
        isHero: i === 0,
        pos: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, -1.6 - Math.random() * 2),
      });
    }
    this._target = new THREE.Vector3();
    this._nextPos = new THREE.Vector3();
  }

  setOpacity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    for (const m of this.sharedMats) m.opacity = v;
    this.group.visible = v > 0.01;
  }

  resetHero() { this.heroState = 'flying'; this.landedTimer = 0; this.heroCooldown = 0; }

  update(dt, time, pointers = []) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04);
    if (this.heroCooldown > 0) this.heroCooldown -= safeDt;
    const openHand = pointers.find(p => p.isOpenPalm && (p.isHand || p.handedness !== 'desktop'));

    for (const b of this.butterflies) {
      // Natural burst-flap then brief glide rhythm (feels genuinely alive!)
      const glideCycle = Math.sin(time * 1.35 + b.phase);
      let flapRate = glideCycle > -0.35 ? 19.0 : 3.2;
      let flapAmp = glideCycle > -0.35 ? 1.12 : 0.24;

      if (b.isHero) {
        if (this.heroState === 'flying') {
          this._target.set(
            Math.cos(time * b.speed + b.phase) * 1.35,
            1.44 + Math.sin(time * 1.7 + b.phase) * 0.22,
            -1.35 + Math.sin(time * b.speed * 0.85) * 0.65
          );
          b.pos.lerp(this._target, safeDt * 1.6);
          b.root.position.copy(b.pos); b.root.lookAt(this._target);
          if (openHand && this.heroCooldown <= 0) this.heroState = 'approaching';
        } else if (this.heroState === 'approaching') {
          if (!openHand) this.heroState = 'flying';
          else {
            this._target.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.026);
            b.pos.lerp(this._target, safeDt * 2.8);
            b.root.position.copy(b.pos); b.root.lookAt(this._target);
            if (b.pos.distanceTo(this._target) < 0.045) { this.heroState = 'landed'; this.landedTimer = 0; }
          }
        } else if (this.heroState === 'landed') {
          this.landedTimer += safeDt;
          if (!openHand || this.landedTimer >= 3.0) { this.heroState = 'leaving'; this.heroCooldown = 7.0; }
          else {
            b.pos.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.02);
            b.root.position.copy(b.pos);
            flapRate = 1.9; flapAmp = 0.22;
          }
        } else if (this.heroState === 'leaving') {
          b.pos.y += 0.95 * safeDt;
          b.pos.x += Math.sin(time * 2.2) * 0.45 * safeDt;
          b.pos.z -= 0.4 * safeDt;
          b.root.position.copy(b.pos);
          if (b.pos.y > 3.5) this.heroState = 'flying';
        }
      } else {
        const ang = time * b.speed + b.phase;
        const bob = Math.sin(time * 2.9 + b.phase) * 0.14 + Math.cos(time * 1.4 + b.phase) * 0.22;
        this._nextPos.set(Math.cos(ang) * b.radius, b.height + bob, -1.2 + Math.sin(ang * 1.15) * b.radius);
        b.root.lookAt(this._nextPos); b.root.position.copy(this._nextPos);
      }

      const flap = Math.sin(time * flapRate + b.phase) * flapAmp + 0.18;
      b.rPivot.rotation.z = flap;
      b.lPivot.rotation.z = -flap;
    }
  }

  dispose() {
    this.sharedGeos.forEach(g => g.dispose());
    this.sharedMats.forEach(m => m.dispose());
    this.sharedTexs.forEach(t => t.dispose());
  }
}

// ---------------------------------------------------------------------------
// SCENE 3: Heavy Steel-Reinforced Closing Concrete Room + Swaying Dynamic Lamp + Dust
// ---------------------------------------------------------------------------
function createConcreteWallTex() {
  const s = 512;
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a5f66'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 480; i++) {
    const v = 50 + Math.floor(Math.random() * 68);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.18)`;
    ctx.beginPath(); ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 44, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(18,20,24,0.8)'; ctx.lineWidth = 5;
  for (let p = 0; p <= s; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke();
  }
  // Caution weathered dark steel stripe makes inward motion unmistakably visceral
  ctx.fillStyle = 'rgba(18, 20, 24, 0.72)'; ctx.fillRect(0, s - 46, s, 46);
  ctx.fillStyle = 'rgba(155, 62, 42, 0.35)'; ctx.fillRect(0, s - 280, s, 10);

  const gB = ctx.createLinearGradient(0, s - 140, 0, s);
  gB.addColorStop(0, 'rgba(8,10,12,0)'); gB.addColorStop(1, 'rgba(8,10,12,0.78)');
  ctx.fillStyle = gB; ctx.fillRect(0, s - 140, s, 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.0); tex.anisotropy = 4;
  return tex;
}

export class ShrinkingRoom {
  constructor({ startRadius = 4.2, minRadius = 1.62, height = 3.5 } = {}) {
    this.startRadius = startRadius;
    this.minRadius = Math.max(1.55, minRadius);
    this.height = height;
    this.group = new THREE.Group();
    this.group.renderOrder = 4;

    this.wallTex = createConcreteWallTex();
    this.wallMat = new THREE.MeshStandardMaterial({
      map: this.wallTex, bumpMap: this.wallTex, bumpScale: 0.055,
      roughness: 0.88, metalness: 0.06, transparent: true, opacity: 0,
    });
    this.beamMat = new THREE.MeshStandardMaterial({
      color: 0x24282e, metalness: 0.84, roughness: 0.42, transparent: true, opacity: 0,
    });
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.72, metalness: 0.14, transparent: true, opacity: 0 });
    this.ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.95, transparent: true, opacity: 0 });

    const wGeo = new THREE.PlaneGeometry(1, height);
    const beamGeo = new THREE.BoxGeometry(0.16, height, 0.18);
    this.walls = [
      { dir: new THREE.Vector3(0, 0, -1), rotY: 0 },
      { dir: new THREE.Vector3(0, 0, 1), rotY: Math.PI },
      { dir: new THREE.Vector3(-1, 0, 0), rotY: Math.PI / 2 },
      { dir: new THREE.Vector3(1, 0, 0), rotY: -Math.PI / 2 },
    ].map(cfg => {
      const wrap = new THREE.Group();
      const panel = new THREE.Mesh(wGeo, this.wallMat);
      const colL = new THREE.Mesh(beamGeo, this.beamMat);
      const colR = new THREE.Mesh(beamGeo, this.beamMat);
      colL.position.set(-0.48, 0, 0.06); colR.position.set(0.48, 0, 0.06);
      wrap.add(panel, colL, colR);
      wrap.position.y = height * 0.5;
      wrap.rotation.y = cfg.rotY;
      this.group.add(wrap);
      return { wrap, panel, colL, colR, dir: cfg.dir };
    });

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.floorMat);
    this.floor.position.y = 0.002;
    this.ceil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), this.ceilMat);
    this.ceil.position.y = height;

    // Dynamic swinging overhead cold bulb creating moving dramatic shadows & pools!
    this.lampPivot = new THREE.Group();
    this.lampPivot.position.set(0, height, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.65, 6), this.beamMat);
    cord.position.y = -0.325;
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4b8, transparent: true, opacity: 0 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), this.bulbMat);
    bulb.position.y = -0.68;
    this.lampLight = new THREE.PointLight(0xffdfb0, 0, 10, 1.35);
    this.lampLight.position.y = -0.74;
    this.coldRim = new THREE.PointLight(0x7ca6d8, 0, 8, 1.6);
    this.coldRim.position.set(0, 0.9, -1.2);
    this.lampPivot.add(cord, bulb, this.lampLight);

    // Falling concrete dust shaken loose from the ceiling while walls close in
    const dCount = 120;
    this.dustPos = new Float32Array(dCount * 3);
    for (let i = 0; i < dCount; i++) {
      this.dustPos[i * 3] = (Math.random() - 0.5) * 4.5;
      this.dustPos[i * 3 + 1] = Math.random() * height;
      this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dustMat = new THREE.PointsMaterial({ color: 0xc2c5cc, size: 0.032, transparent: true, opacity: 0, depthWrite: false });
    this.dust = new THREE.Points(this.dustGeo, this.dustMat);

    this.group.add(this.floor, this.ceil, this.lampPivot, this.coldRim, this.dust);
    this.group.visible = false;
  }

  setState({ radius, opacity, time = 0, moving = false, dt = 0.016 }) {
    const r = Math.max(this.minRadius, radius);
    const span = r * 2;
    const op = THREE.MathUtils.clamp(opacity, 0, 1);

    for (const w of this.walls) {
      w.wrap.position.x = w.dir.x * r;
      w.wrap.position.z = w.dir.z * r;
      w.panel.scale.set(span, 1, 1);
      w.colL.position.x = -r * 0.94;
      w.colR.position.x = r * 0.94;
    }
    this.floor.scale.set(span, span, 1);
    this.ceil.scale.set(span, span, 1);

    this.wallMat.opacity = op;
    this.beamMat.opacity = op;
    this.floorMat.opacity = op;
    this.ceilMat.opacity = op;

    // Dramatic swaying pendulum bulb + subtle electrical flicker
    const swing = moving ? 0.24 : 0.07;
    this.lampPivot.rotation.z = Math.sin(time * 1.9) * swing;
    this.lampPivot.rotation.x = Math.cos(time * 1.3) * swing * 0.6;
    const flicker = 0.85 + 0.15 * Math.sin(time * 24.0) * Math.sin(time * 7.1);
    this.bulbMat.opacity = op * flicker;
    this.lampLight.intensity = op * 5.2 * flicker;
    this.coldRim.intensity = op * 2.2;

    this.dustMat.opacity = op * (moving ? 0.55 : 0.16);
    if (op > 0.01) {
      for (let i = 0; i < this.dustPos.length / 3; i++) {
        this.dustPos[i * 3 + 1] -= (moving ? 0.85 : 0.18) * dt;
        if (this.dustPos[i * 3 + 1] < 0.05) {
          this.dustPos[i * 3] = (Math.random() - 0.5) * r * 1.9;
          this.dustPos[i * 3 + 1] = this.height - 0.1;
          this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * r * 1.9;
        }
      }
      this.dustGeo.attributes.position.needsUpdate = true;
    }
    this.group.visible = op > 0.01;
  }

  dispose() {
    this.walls[0].panel.geometry.dispose(); this.walls[0].colL.geometry.dispose();
    this.floor.geometry.dispose(); this.ceil.geometry.dispose();
    this.wallMat.dispose(); this.beamMat.dispose(); this.floorMat.dispose(); this.ceilMat.dispose();
    this.bulbMat.dispose(); this.dustGeo.dispose(); this.dustMat.dispose(); this.wallTex.dispose();
  }
}

// ---------------------------------------------------------------------------
// SCENE 3: Vintage Clocks WITH real animated hour/minute/second arrows!
// ---------------------------------------------------------------------------
export class FloatingClocks {
  constructor(count = 6) {
    this.group = new THREE.Group();
    this.group.renderOrder = 16;

    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const bg = ctx.createRadialGradient(256, 256, 30, 256, 256, 248);
    bg.addColorStop(0, '#eee9dc'); bg.addColorStop(0.75, '#d7d0be'); bg.addColorStop(1, '#9f9681');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(256, 256, 244, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, isH = i % 5 === 0;
      ctx.strokeStyle = isH ? '#1f1d1a' : '#4a453d'; ctx.lineWidth = isH ? 8 : 2.5;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * (isH ? 186 : 204), 256 + Math.sin(a) * (isH ? 186 : 204));
      ctx.lineTo(256 + Math.cos(a) * 224, 256 + Math.sin(a) * 224); ctx.stroke();
    }
    const nums = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    ctx.fillStyle = '#1f1d1a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 34px Georgia, serif';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(nums[i], 256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150);
    }

    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.faceGeo = new THREE.CircleGeometry(0.24, 32);
    this.rimGeo = new THREE.TorusGeometry(0.248, 0.022, 10, 32);
    this.backGeo = new THREE.CylinderGeometry(0.252, 0.252, 0.055, 32); this.backGeo.rotateX(Math.PI / 2);

    this.faceMat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.45, transparent: true, opacity: 0 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: 0x3b3328, metalness: 0.85, roughness: 0.34, transparent: true, opacity: 0 });
    this.handMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.72, roughness: 0.28, transparent: true, opacity: 0 });
    this.secMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, metalness: 0.35, roughness: 0.35, transparent: true, opacity: 0 });

    const makeArrow = (len, w) => {
      const s = new THREE.Shape();
      s.moveTo(-w * 0.5, -len * 0.16); s.lineTo(w * 0.5, -len * 0.16);
      s.lineTo(w * 0.28, len * 0.78); s.lineTo(w * 0.95, len * 0.78);
      s.lineTo(0, len); s.lineTo(-w * 0.95, len * 0.78); s.lineTo(-w * 0.28, len * 0.78);
      s.closePath(); return new THREE.ShapeGeometry(s);
    };
    this.hourGeo = makeArrow(0.115, 0.016); this.minGeo = makeArrow(0.172, 0.011); this.secGeo = makeArrow(0.192, 0.006);
    this.pinGeo = new THREE.CircleGeometry(0.014, 12);

    this.items = [];
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.backGeo, this.rimMat); body.position.z = -0.028;
      const hourPivot = new THREE.Group(); hourPivot.position.z = 0.008; hourPivot.add(new THREE.Mesh(this.hourGeo, this.handMat));
      const minPivot = new THREE.Group(); minPivot.position.z = 0.013; minPivot.add(new THREE.Mesh(this.minGeo, this.handMat));
      const secPivot = new THREE.Group(); secPivot.position.z = 0.018; secPivot.add(new THREE.Mesh(this.secGeo, this.secMat));
      const pin = new THREE.Mesh(this.pinGeo, this.rimMat); pin.position.z = 0.021;
      g.add(body, new THREE.Mesh(this.faceGeo, this.faceMat), new THREE.Mesh(this.rimGeo, this.rimMat), hourPivot, minPivot, secPivot, pin);
      const ang = (i / count) * Math.PI * 2 + 0.35;
      const dist = 1.48 + (i % 2) * 0.1;
      g.position.set(Math.sin(ang) * dist, 1.45 + (i % 3) * 0.34, -Math.cos(ang) * dist);
      this.group.add(g);
      this.items.push({ mesh: g, hourPivot, minPivot, secPivot, baseY: g.position.y, phase: i * 1.13, secAngle: Math.random() * 6.28, minAngle: Math.random() * 6.28, hourAngle: Math.random() * 6.28 });
    }
  }

  tickStep() {
    for (const it of this.items) {
      it.secAngle -= (Math.PI * 2) / 60; it.minAngle -= (Math.PI * 2) / 600; it.hourAngle -= (Math.PI * 2) / 7200;
    }
  }
  setOpacity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this.faceMat.opacity = v; this.rimMat.opacity = v; this.handMat.opacity = v; this.secMat.opacity = v;
    this.group.visible = v > 0.01;
  }
  update(time, headPos, slowFactor = 1) {
    if (!this.group.visible) return;
    for (const it of this.items) {
      it.mesh.position.y = it.baseY + Math.sin(time * 0.72 + it.phase) * 0.05;
      if (headPos) it.mesh.lookAt(headPos);
      it.hourPivot.rotation.z = THREE.MathUtils.lerp(it.hourPivot.rotation.z, it.hourAngle - time * 0.01 * slowFactor, 0.25);
      it.minPivot.rotation.z = THREE.MathUtils.lerp(it.minPivot.rotation.z, it.minAngle - time * 0.06 * slowFactor, 0.25);
      it.secPivot.rotation.z = THREE.MathUtils.lerp(it.secPivot.rotation.z, it.secAngle, 0.35);
    }
  }
  dispose() {
    this.faceGeo.dispose(); this.rimGeo.dispose(); this.backGeo.dispose();
    this.hourGeo.dispose(); this.minGeo.dispose(); this.secGeo.dispose(); this.pinGeo.dispose();
    this.faceMat.dispose(); this.rimMat.dispose(); this.handMat.dispose(); this.secMat.dispose(); this.tex.dispose();
  }
}

// ---------------------------------------------------------------------------
// SCENE 3: Razor-Sharp Shredded Photo (48 crisp HD torn paper shards -> ZERO pixelation!)
// ---------------------------------------------------------------------------
export class ShreddedPhoto {
  constructor(texture, { cols = 8, rows = 6, width = 1.28, height = 0.96 } = {}) {
    this.group = new THREE.Group();
    this.group.renderOrder = 24;
    this.width = width; this.height = height;
    this.state = 'shattered'; // 'shattered' | 'assembling' | 'whole' | 'orbiting'

    this.frontMat = new THREE.MeshBasicMaterial({
      map: texture, side: THREE.DoubleSide, transparent: true, opacity: 0.98,
    });

    const pw = width / cols;
    const ph = height / rows;
    this.pieces = [];
    this.geos = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Tiny overlap (1.03) hides seams completely when assembled into a crystal-clear photo!
        const geo = new THREE.PlaneGeometry(pw * 1.035, ph * 1.035, 1, 1);
        const uv = geo.attributes.uv;
        const u0 = c / cols, u1 = (c + 1) / cols;
        const v0 = 1 - (r + 1) / rows, v1 = 1 - r / rows;
        uv.setXY(0, u0, v1); uv.setXY(1, u1, v1);
        uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
        uv.needsUpdate = true;
        this.geos.push(geo);

        const mesh = new THREE.Mesh(geo, this.frontMat);
        mesh.renderOrder = 24;
        const tx = (c - (cols - 1) * 0.5) * pw;
        const ty = ((rows - 1) * 0.5 - r) * ph;

        const sx = tx * 1.45 + (Math.random() - 0.5) * 0.85;
        const sy = ty * 1.35 + (Math.random() - 0.5) * 0.58;
        const sz = (Math.random() - 0.5) * 0.72;
        const sRot = new THREE.Euler((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.2);

        mesh.position.set(sx, sy, sz);
        mesh.rotation.copy(sRot);
        this.group.add(mesh);

        this.pieces.push({
          mesh,
          targetPos: new THREE.Vector3(tx, ty, 0),
          scatterPos: new THREE.Vector3(sx, sy, sz),
          scatterRot: sRot,
          orbitAngle: Math.random() * Math.PI * 2,
          orbitRadius: 1.15 + Math.random() * 0.75,
          orbitY: (Math.random() - 0.4) * 0.9,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
    this._v = new THREE.Vector3();
  }

  setState(newState) { this.state = newState; }

  update(dt, time) {
    const safeDt = Math.min(dt, 0.04);
    for (const p of this.pieces) {
      if (this.state === 'shattered') {
        this._v.set(
          p.scatterPos.x + Math.sin(time * 0.9 + p.phase) * 0.045,
          p.scatterPos.y + Math.cos(time * 0.75 + p.phase) * 0.045,
          p.scatterPos.z
        );
        p.mesh.position.lerp(this._v, Math.min(1, safeDt * 3.5));
        p.mesh.rotation.x = p.scatterRot.x + Math.sin(time * 0.8 + p.phase) * 0.14;
        p.mesh.rotation.y = p.scatterRot.y + Math.cos(time * 0.65 + p.phase) * 0.14;
        p.mesh.rotation.z = p.scatterRot.z;
      } else if (this.state === 'assembling' || this.state === 'whole') {
        const rate = Math.min(1, safeDt * 4.8);
        p.mesh.position.lerp(p.targetPos, rate);
        p.mesh.rotation.x = THREE.MathUtils.lerp(p.mesh.rotation.x, 0, rate);
        p.mesh.rotation.y = THREE.MathUtils.lerp(p.mesh.rotation.y, 0, rate);
        p.mesh.rotation.z = THREE.MathUtils.lerp(p.mesh.rotation.z, 0, rate);
      } else if (this.state === 'orbiting') {
        p.orbitAngle += safeDt * 0.55;
        this._v.set(
          Math.cos(p.orbitAngle) * p.orbitRadius,
          p.orbitY + Math.sin(time * 1.2 + p.phase) * 0.08,
          Math.sin(p.orbitAngle) * p.orbitRadius + 1.35
        );
        p.mesh.position.lerp(this._v, Math.min(1, safeDt * 2.0));
        p.mesh.rotation.x += safeDt * 0.6;
        p.mesh.rotation.y += safeDt * 0.85;
      }
    }
  }

  dispose() {
    this.geos.forEach(g => g.dispose());
    this.frontMat.dispose();
  }
}

// ---------------------------------------------------------------------------
// SCENE 4: Thought-Cloud Fuzzy Memories
// ---------------------------------------------------------------------------
export function createMemoryCloud(texture, size = 0.92) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float ang = atan(c.y, c.x);
        float wob = sin(ang * 5.0 + uTime * 1.4) * 0.075 + cos(ang * 9.0 - uTime * 1.1) * 0.04;
        float dist = length(c) + wob;
        float alpha = smoothstep(0.97, 0.44, dist) * uOpacity;
        if (alpha < 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        gl_FragColor = vec4(mix(tex.rgb, vec3(1.0, 0.9, 0.72), smoothstep(0.55, 0.94, dist) * 0.3), alpha);
      }
    `,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 22;
  return {
    mesh,
    update(t, o) { mat.uniforms.uTime.value = t; mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(o, 0, 1); mesh.visible = o > 0.01; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ---------------------------------------------------------------------------
// SCENE 5: Light Portal & Volumetric Mosque Sunbeams + Dust Motes
// ---------------------------------------------------------------------------
export function createLightPortal() {
  const group = new THREE.Group(); group.renderOrder = 18;
  const outerGeo = new THREE.RingGeometry(0.95, 1.52, 40);
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xffe4a1, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const innerGeo = new THREE.CircleGeometry(1.02, 40);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const inner = new THREE.Mesh(innerGeo, innerMat); inner.position.z = -0.02;
  group.add(new THREE.Mesh(outerGeo, outerMat), inner);
  group.position.set(0, 1.75, -3.6); group.visible = false;
  return {
    group,
    setState(openAmount, op) {
      const s = THREE.MathUtils.clamp(openAmount, 0.01, 1.38);
      group.scale.set(s, s * 1.25, 1); outerMat.opacity = op * 0.72; innerMat.opacity = op * 0.85; group.visible = op > 0.01;
    },
    dispose() { outerGeo.dispose(); outerMat.dispose(); innerGeo.dispose(); innerMat.dispose(); },
  };
}

export function createMosqueAtmosphere() {
  const group = new THREE.Group(); group.renderOrder = 20;
  const beamGeo = new THREE.ConeGeometry(1.25, 7.6, 24, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe7ad, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(-1.8 + i * 1.8, 3.0, -2.5 + i * 0.5); b.rotation.z = -0.36; b.rotation.x = 0.14;
    group.add(b);
  }
  const dustCount = 260, pos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 9; pos[i * 3 + 1] = 0.3 + Math.random() * 4.2; pos[i * 3 + 2] = (Math.random() - 0.5) * 9;
  }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustTex = makeSoftDotTexture(48);
  const dustMat = new THREE.PointsMaterial({ color: 0xffefc2, size: 0.044, map: dustTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  group.add(new THREE.Points(dustGeo, dustMat));
  return {
    group,
    setIntensity(a) { const v = THREE.MathUtils.clamp(a, 0, 1); beamMat.opacity = v * 0.1; dustMat.opacity = v * 0.68; group.visible = v > 0.01; },
    update(dt, time) {
      if (!group.visible) return;
      for (let i = 0; i < dustCount; i++) {
        pos[i * 3 + 1] += Math.sin(time * 0.4 + i) * 0.04 * dt + 0.025 * dt;
        pos[i * 3] += Math.cos(time * 0.3 + i * 0.7) * 0.03 * dt;
        if (pos[i * 3 + 1] > 4.6) pos[i * 3 + 1] = 0.35;
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
    dispose() { beamGeo.dispose(); beamMat.dispose(); dustGeo.dispose(); dustMat.dispose(); dustTex.dispose(); },
  };
}

export function createSkyGradient() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(0x0b1320) }, uBottom: { value: new THREE.Color(0x142030) } },
    vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vPos; void main() { float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.25, 0.9, h)), 1.0); }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const geo = new THREE.SphereGeometry(48, 24, 16);
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -20;
  return { mesh, setColors(t, b) { mat.uniforms.uTop.value.set(t); mat.uniforms.uBottom.value.set(b); }, dispose() { geo.dispose(); mat.dispose(); } };
}

// ---------------------------------------------------------------------------
// Spatial Audio Engine (with thunder, clock ticks, heartbeat, wall scrape!)
// ---------------------------------------------------------------------------
export class AudioEngine {
  constructor() { this.ctx = null; this.master = null; this.tracks = new Map(); this.unlocked = false; }
  unlock() {
    if (this.unlocked) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx(); this.master = this.ctx.createGain(); this.master.gain.value = 0.88;
    this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }
  async playLoop(name, url, volume = 0.65, fadeSec = 1.6) {
    this.unlock(); if (!this.ctx) return;
    const ex = this.tracks.get(name);
    if (ex) { this._fadeGain(ex.gain, volume, fadeSec); return; }
    const gain = this.ctx.createGain(); gain.gain.value = 0.0001; gain.connect(this.master);
    try {
      const res = await fetch(url); if (!res.ok) throw new Error();
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.connect(gain); src.start();
      this.tracks.set(name, { src, gain }); this._fadeGain(gain, volume, fadeSec);
    } catch {
      if (name === 'storm') {
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
        const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.42;
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 820;
        src.connect(lp); lp.connect(gain); src.start();
        this.tracks.set(name, { src, gain }); this._fadeGain(gain, volume * 0.65, fadeSec);
      }
    }
  }
  fadeOut(name, sec = 1.2) { const t = this.tracks.get(name); if (t && this.ctx) this._fadeGain(t.gain, 0.0001, sec); }
  fadeOutAll(sec = 1.0) { for (const k of this.tracks.keys()) this.fadeOut(k, sec); }
  _fadeGain(g, target, sec) {
    const now = this.ctx.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.05, sec));
  }
  playThunder() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3.8, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 1.25));
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 165;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.85, now + 0.12); g.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }
  playWallScrape(duration = 1.4) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.25;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 95; lp.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now); g.gain.linearRampToValueAtTime(0.32, now + 0.2); g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }
  playClockTick(v = 0.28) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1050, now); o.frequency.exponentialRampToValueAtTime(190, now + 0.032);
    g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.065);
  }
  playHeartbeat(v = 0.6) {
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
    if (!this.ctx) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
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