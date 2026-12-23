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
// SCENE 1: Photorealistic Wet Asphalt Floor (puddles + live raindrop ripples)
//          + 3-layer velocity-stretched rain streaks + ground splash mist
// ---------------------------------------------------------------------------
export class RainSystem {
  constructor({ count = 950, radius = 11, height = 9.5 } = {}) {
    this.group = new THREE.Group();
    this.group.renderOrder = 18;
    this.count = count;
    this.radius = radius;
    this.height = height;
    this.frozen = false;
    this.intensity = 1;
    this.wind = new THREE.Vector3(4.2, 0, 1.4);

    // Real-time shader wet asphalt with FBM puddles, animated raindrop ripple normals,
    // Fresnel sky reflection, warm distant sodium streetlamp glint, and lightning flash response
    this.floorGeo = new THREE.CircleGeometry(24, 64);
    this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.94 },
        uFlash: { value: 0 },
        uSkyColor: { value: new THREE.Color(0x1f3147) },
        uFogColor: { value: new THREE.Color(0x09111c) },
        uFogDensity: { value: 0.06 },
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
        uniform float uFogDensity;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.07;
            a *= 0.5;
          }
          return v;
        }

        // Animated raindrop ripple ring contribution across tiled cells
        vec2 rippleNormal(vec2 uv, float scale, float speed, float timeOffset) {
          vec2 p = uv * scale;
          vec2 id = floor(p);
          vec2 gv = fract(p) - 0.5;
          float rnd = hash21(id + timeOffset);
          vec2 center = (vec2(rnd, fract(rnd * 37.3)) - 0.5) * 0.55;
          float t = fract(uTime * speed + rnd * 6.283);
          float d = length(gv - center);
          float ring = sin((d - t * 0.44) * 58.0) * exp(-abs(d - t * 0.44) * 26.0);
          float fade = smoothstep(0.0, 0.08, t) * smoothstep(0.95, 0.25, t);
          vec2 dir = normalize(gv - center + 0.0001);
          return dir * ring * fade * 0.45;
        }

        void main() {
          vec2 wp = vWorldPos.xz;
          float dist = length(cameraPosition - vWorldPos);

          // Rough asphalt grain + large realistic rainwater puddles
          float grain = fbm(wp * 4.2) * 0.6 + noise(wp * 26.0) * 0.4;
          float puddleRaw = fbm(wp * 0.34 + 2.4);
          float puddle = smoothstep(0.42, 0.58, puddleRaw);

          // Live concentric rain ripples strongest inside puddles
          vec2 rip = rippleNormal(wp, 1.35, 1.05, 1.0)
                   + rippleNormal(wp, 2.25, 1.35, 11.7)
                   + rippleNormal(wp, 3.1, 0.92, 27.3);
          vec3 N = normalize(vec3(
            rip.x * mix(0.22, 1.15, puddle) + (grain - 0.5) * (1.0 - puddle) * 0.16,
            1.0,
            rip.y * mix(0.22, 1.15, puddle) + (noise(wp * 19.0 + 5.1) - 0.5) * (1.0 - puddle) * 0.16
          ));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 3.6);

          // Base dark wet asphalt albedo (darker inside water puddles)
          vec3 asphalt = mix(vec3(0.042, 0.048, 0.056), vec3(0.015, 0.02, 0.028), puddle);
          asphalt *= 0.8 + grain * 0.4;

          // Sky + lightning reflection distorted by ripples
          vec3 R = reflect(-V, N);
          float skyGrad = smoothstep(-0.08, 0.55, R.y);
          vec3 reflColor = mix(uFogColor * 0.65, uSkyColor * (1.2 + uFlash * 3.8), skyGrad);

          // Distant moody sodium-vapor & storm-moon specular reflections across the puddles
          vec3 Lmoon = normalize(vec3(-0.32, 0.38, -0.86));
          vec3 Llamp = normalize(vec3(0.45, 0.18, -0.88));
          float shininess = mix(22.0, 190.0, puddle);
          float specMoon = pow(max(dot(R, Lmoon), 0.0), shininess) * (0.45 + uFlash * 2.8);
          float specLamp = pow(max(dot(R, Llamp), 0.0), mix(18.0, 110.0, puddle)) * 0.36;

          vec3 col = asphalt;
          col += reflColor * fresnel * mix(0.28, 0.92, puddle);
          col += vec3(0.68, 0.82, 1.0) * specMoon * (0.35 + puddle * 0.65);
          col += vec3(1.0, 0.72, 0.42) * specLamp * (0.3 + puddle * 0.7);

          // Distance rim fog blending cleanly into storm horizon / storm.spz
          float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.7));
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.96));

          float edgeFade = 1.0 - smoothstep(13.0, 23.0, length(wp));
          gl_FragColor = vec4(col, uOpacity * edgeFade);
        }
      `,
      transparent: true,
      depthWrite: true,
    });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floor.position.y = 0.004;
    this.floor.renderOrder = -2;

    // Velocity-stretched tapered rain streaks (sharp luminous head + trailing tail)
    const streakCanvas = document.createElement('canvas');
    streakCanvas.width = 16; streakCanvas.height = 128;
    const sctx = streakCanvas.getContext('2d');
    const sg = sctx.createLinearGradient(0, 0, 0, 128);
    sg.addColorStop(0, 'rgba(200,225,255,0)');
    sg.addColorStop(0.65, 'rgba(200,225,255,0.42)');
    sg.addColorStop(0.92, 'rgba(240,248,255,0.95)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(4, 0, 8, 128);
    this.streakTex = new THREE.CanvasTexture(streakCanvas);

    this.dropGeo = new THREE.PlaneGeometry(0.011, 0.68);
    this.dropMat = new THREE.MeshBasicMaterial({
      map: this.streakTex,
      color: 0xd0e5ff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.drops = new THREE.InstancedMesh(this.dropGeo, this.dropMat, count);
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 24;

    this.dropPos = new Float32Array(count * 3);
    this.dropSpeed = new Float32Array(count);
    this.dropScale = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Cluster denser closer to viewer for rich parallax depth
      const r = Math.pow(Math.random(), 0.72) * radius;
      const a = Math.random() * Math.PI * 2;
      this.dropPos[i * 3] = Math.cos(a) * r;
      this.dropPos[i * 3 + 1] = Math.random() * height;
      this.dropPos[i * 3 + 2] = Math.sin(a) * r - 1.2;
      this.dropSpeed[i] = 11.5 + Math.random() * 7.5;
      this.dropScale[i] = 0.65 + Math.random() * 1.15;
    }

    // Ground spray mist billowing across the wet asphalt
    this.mistCount = 140;
    this.mistPos = new Float32Array(this.mistCount * 3);
    this.mistVel = new Float32Array(this.mistCount * 3);
    for (let i = 0; i < this.mistCount; i++) this._resetMist(i);
    this.mistGeo = new THREE.BufferGeometry();
    this.mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPos, 3));
    this.mistTex = makeSoftDotTexture(64);
    this.mistMat = new THREE.PointsMaterial({
      map: this.mistTex,
      color: 0x9ab4cf,
      size: 0.42,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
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
    this.mistPos[i * 3 + 1] = 0.08 + Math.random() * 0.45;
    this.mistPos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 1.5;
    this.mistVel[i * 3] = 1.6 + Math.random() * 2.2;
    this.mistVel[i * 3 + 1] = 0.08 + Math.random() * 0.25;
    this.mistVel[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
  }

  setFlash(amount) {
    this.floorMat.uniforms.uFlash.value = amount;
    this.dropMat.opacity = (0.52 + amount * 0.35) * this.intensity;
  }

  setIntensity(a) {
    this.intensity = THREE.MathUtils.clamp(a, 0, 1);
    this.floorMat.uniforms.uOpacity.value = 0.94 * this.intensity;
    this.dropMat.opacity = 0.54 * this.intensity;
    this.mistMat.opacity = 0.14 * this.intensity;
    this.group.visible = this.intensity > 0.01;
  }

  setFloorVisible(visible) {
    this.floor.visible = visible;
  }

  update(dt, time, headPos = null) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04);
    if (!this.frozen) {
      this.floorMat.uniforms.uTime.value = time;
    }

    const gust = 0.78 + 0.5 * Math.sin(time * 0.92) + 0.28 * Math.sin(time * 2.3);
    const wx = this.wind.x * gust;
    const wz = this.wind.z * gust;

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
            this.dropPos[i3 + 2] = (Math.random() - 0.5) * this.radius * 2 - 1.2;
          }
        }
      }
      this._dummy.position.set(this.dropPos[i3], this.dropPos[i3 + 1], this.dropPos[i3 + 2]);
      this._dummy.quaternion.copy(this._q);
      // Turn streak plane around its axis toward viewer when available
      if (headPos) {
        const dx = headPos.x - this.dropPos[i3];
        const dz = headPos.z - this.dropPos[i3 + 2];
        this._qFace.setFromAxisAngle(this._up, Math.atan2(dx, dz));
        this._dummy.quaternion.multiply(this._qFace);
      }
      const s = this.dropScale[i];
      this._dummy.scale.set(0.85, this.frozen ? s * 0.58 : s * 1.15, 1);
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
        if (this.mistPos[i3] > 9 || this.mistPos[i3 + 1] > 1.1) this._resetMist(i);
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
// SCENE 1: Dramatic Branching Lightning (safe >= 5.5s cooldown)
// ---------------------------------------------------------------------------
export class LightningSystem {
  constructor({ onThunder = null, onFlash = null } = {}) {
    this.onThunder = onThunder;
    this.onFlash = onFlash;
    this.group = new THREE.Group();

    this.light = new THREE.DirectionalLight(0xcbe2ff, 0);
    this.light.position.set(-10, 18, -22);
    this.group.add(this.light);

    // Multi-forked jagged lightning mesh built from glowing segments
    this.boltGroup = new THREE.Group();
    this.boltMat = new THREE.MeshBasicMaterial({
      color: 0xf2f8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.cloudGlowMat = new THREE.MeshBasicMaterial({
      map: makeSoftDotTexture(128),
      color: 0xaad2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.cloudGlow = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), this.cloudGlowMat);
    this.cloudGlow.position.set(0, 12, -26);
    this.group.add(this.boltGroup, this.cloudGlow);

    this.active = false;
    this.flashStrength = 0;
    this.cooldown = 3.8;
    this.thunderTimer = -1;
    this.minInterval = 5.5; // Safe: strictly < 0.2 flashes/sec (well under 3/sec)
    this._rebuildBolt();
  }

  _rebuildBolt() {
    while (this.boltGroup.children.length) {
      const c = this.boltGroup.children.pop();
      c.geometry?.dispose?.();
    }
    const addSeg = (a, b, thickness) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const geo = new THREE.CylinderGeometry(thickness * 0.65, thickness, len, 5);
      const mesh = new THREE.Mesh(geo, this.boltMat);
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.boltGroup.add(mesh);
    };
    const cur = new THREE.Vector3(0, 19, 0);
    for (let i = 0; i < 9; i++) {
      const next = cur.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.8, -2.0 - Math.random() * 0.6, 0));
      addSeg(cur, next, 0.14 - i * 0.01);
      if (i > 1 && i < 7 && Math.random() < 0.55) {
        let bCur = next.clone();
        const side = Math.random() < 0.5 ? -1 : 1;
        for (let b = 0; b < 3; b++) {
          const bNext = bCur.clone().add(new THREE.Vector3(side * (0.9 + Math.random() * 1.1), -1.3 - Math.random() * 0.5, 0));
          addSeg(bCur, bNext, 0.045 - b * 0.01);
          bCur = bNext;
        }
      }
      cur.copy(next);
    }
  }

  trigger() {
    this._rebuildBolt();
    const x = (Math.random() - 0.5) * 18;
    const z = -22 - Math.random() * 8;
    this.boltGroup.position.set(x, 0, z);
    this.cloudGlow.position.set(x, 12.5, z - 0.5);
    this.flashStrength = 1.0;
    this.cooldown = this.minInterval + Math.random() * 4.5;
    this.thunderTimer = 0.65 + Math.random() * 1.1;
  }

  update(dt) {
    if (this.thunderTimer > 0) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = -1;
        this.onThunder?.();
      }
    }
    if (this.active) {
      this.cooldown -= dt;
      if (this.cooldown <= 0) this.trigger();
    }
    if (this.flashStrength > 0.005) {
      this.flashStrength = Math.max(0, this.flashStrength - dt * 1.9);
      this.light.intensity = this.flashStrength * 3.8;
      this.boltMat.opacity = Math.min(1, this.flashStrength * 1.35);
      this.cloudGlowMat.opacity = this.flashStrength * 0.65;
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
// FULL-SCREEN CINEMATIC TRANSITION SHELL (works in BOTH desktop & Quest stereo!)
// Zero hard cuts: viscous color-melt drip, golden light wave, atmospheric dissolve
// ---------------------------------------------------------------------------
export class TransitionOverlay {
  constructor() {
    this.geo = new THREE.SphereGeometry(0.45, 24, 18);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uMode: { value: 0 }, // 0 = dissolve, 1 = golden light wave, 2 = viscous color melt
        uColorA: { value: new THREE.Color(0x05080d) },
        uColorB: { value: new THREE.Color(0xffe099) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vDir;
        void main() {
          vUv = uv;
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
        varying vec2 vUv;
        varying vec3 vDir;

        float hash(float n) { return fract(sin(n) * 43758.5453); }
        float noise1(float x) {
          float i = floor(x);
          float f = fract(x);
          return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
        }

        void main() {
          float p = clamp(uProgress, 0.0, 1.0);
          if (p <= 0.002) discard;

          vec3 col = uColorA;
          float alpha = p;

          if (uMode > 1.5) {
            // Viscous FBM downward color melt / paint drip (Scene 2 -> Scene 3)
            float angle = atan(vDir.x, vDir.z) * 3.5;
            float drips = noise1(angle * 2.2) * 0.45
                        + noise1(angle * 6.4 + 3.1) * 0.25
                        + sin(angle * 11.0) * 0.08;
            float yCoord = 1.0 - (vDir.y * 0.5 + 0.5); // 0 top -> 1 bottom
            float edge = p * 1.55 - 0.15 + drips * 0.42;
            float mask = smoothstep(edge + 0.14, edge - 0.1, yCoord);
            float streakGlow = smoothstep(0.18, 0.0, abs(yCoord - edge));
            col = mix(vec3(0.24, 0.24, 0.28), vec3(0.95, 0.58, 0.36), streakGlow * 0.85);
            col = mix(col, vec3(0.96, 0.82, 0.56), smoothstep(0.08, 0.0, abs(yCoord - edge)) * 0.55);
            alpha = mask * smoothstep(0.0, 0.08, p);
          } else if (uMode > 0.5) {
            // Blazing golden radial light wave bloom (Scene 1 -> Scene 2)
            float flare = sin(p * 3.14159);
            col = mix(uColorB, vec3(1.0, 0.96, 0.86), flare * 0.85);
            alpha = pow(p, 0.72);
          } else {
            // Silky atmospheric fade dissolve
            float soft = smoothstep(0.0, 1.0, p);
            col = mix(uColorA, uColorB, soft * 0.18);
            alpha = soft;
          }

          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.BackSide,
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

  followHead(headPos) {
    this.mesh.position.copy(headPos);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Expanding volumetric light wave sphere (radiates physically from drug touch point)
// ---------------------------------------------------------------------------
export class LightWave {
  constructor() {
    this.geo = new THREE.SphereGeometry(1, 28, 20);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffdf99,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.visible = false;
    this.mesh.renderOrder = 25;
    this.active = false;
    this.progress = 0;
    this.duration = 2.6;
  }

  start(origin) {
    this.mesh.position.copy(origin);
    this.mesh.scale.setScalar(0.05);
    this.mesh.visible = true;
    this.mat.opacity = 0.8;
    this.progress = 0;
    this.active = true;
  }

  update(dt) {
    if (!this.active) return 0;
    this.progress = Math.min(1, this.progress + dt / this.duration);
    const ease = 1 - Math.pow(1 - this.progress, 3);
    this.mesh.scale.setScalar(0.05 + ease * 24);
    this.mat.opacity = (1 - this.progress) * 0.72;
    if (this.progress >= 1) {
      this.active = false;
      this.mesh.visible = false;
    }
    return this.progress;
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------------------
// Versatile particle burst (wind-blown ash OR warm rising golden light)
// ---------------------------------------------------------------------------
export class ParticleBurst {
  constructor({ count = 280, size = 0.048, color = 0xffe29c, additive = true } = {}) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.tex = makeSoftDotTexture(64);
    this.mat = new THREE.PointsMaterial({
      color, size, map: this.tex,
      transparent: true, opacity: 0, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.visible = false;
    this.points.frustumCulled = false;
    this.points.renderOrder = 22;
    this.active = false;
    this.age = 0;
    this.duration = 4.5;
    this.wind = new THREE.Vector3();
    this.lift = 0.4;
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
    if (t >= 1) {
      this.active = false; this.points.visible = false; this.mat.opacity = 0; return;
    }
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
// SCENE 2: Organic butterflies (one hero lands on back of open hand for 3s)
// ---------------------------------------------------------------------------
function makeButterflyWingTex(baseHex, rimHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(24, 64, 6, 48, 64, 86);
  g.addColorStop(0, baseHex);
  g.addColorStop(0.72, rimHex);
  g.addColorStop(1, '#1a120c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle natural wing veins
  ctx.strokeStyle = 'rgba(20,12,8,0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(8, 64);
    ctx.quadraticCurveTo(56, 18 + i * 18, 122, 10 + i * 21);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ButterflySystem {
  constructor(count = 14) {
    this.group = new THREE.Group();
    this.group.renderOrder = 22;
    this.butterflies = [];
    this.heroState = 'flying';
    this.landedTimer = 0;
    this.heroCooldown = 0;

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.032, 0.042, 0.072, 0.026, 0.058, -0.009);
    wingShape.bezierCurveTo(0.054, -0.038, 0.022, -0.044, 0, -0.015);
    const wingGeo = new THREE.ShapeGeometry(wingShape, 6);
    const bodyGeo = new THREE.CylinderGeometry(0.0028, 0.0022, 0.052, 5);
    bodyGeo.rotateX(Math.PI / 2);

    this.sharedGeos = [wingGeo, bodyGeo];
    this.sharedMats = [];
    this.sharedTexs = [];

    const palettes = [
      ['#f7a93c', '#cf5c19'],
      ['#f7d06b', '#d98a2b'],
      ['#d68ba1', '#823b56'],
      ['#98cfc8', '#447875'],
    ];

    for (let i = 0; i < count; i++) {
      const [bCol, rCol] = palettes[i % palettes.length];
      const tex = makeButterflyWingTex(bCol, rCol);
      this.sharedTexs.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.52, metalness: 0.04,
        side: THREE.DoubleSide, transparent: true, opacity: 0.96,
      });
      this.sharedMats.push(mat);

      const root = new THREE.Group();
      const rightWing = new THREE.Mesh(wingGeo, mat);
      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.scale.x = -1;
      const body = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: 0x1a1510, roughness: 0.8 }));
      root.add(rightWing, leftWing, body);
      if (i === 0) root.scale.setScalar(1.28);

      this.group.add(root);
      this.butterflies.push({
        root, leftWing, rightWing,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.42,
        radius: 1.2 + Math.random() * 2.8,
        height: 1.15 + Math.random() * 1.4,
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
      let flapRate = 17, flapAmp = 1.08;
      if (b.isHero) {
        if (this.heroState === 'flying') {
          this._target.set(
            Math.cos(time * b.speed + b.phase) * 1.45,
            1.42 + Math.sin(time * 1.4 + b.phase) * 0.25,
            -1.4 + Math.sin(time * b.speed * 0.8) * 0.7
          );
          b.pos.lerp(this._target, safeDt * 1.5);
          b.root.position.copy(b.pos); b.root.lookAt(this._target);
          if (openHand && this.heroCooldown <= 0) this.heroState = 'approaching';
        } else if (this.heroState === 'approaching') {
          if (!openHand) this.heroState = 'flying';
          else {
            this._target.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.025);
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
            flapRate = 2.6; flapAmp = 0.28;
          }
        } else if (this.heroState === 'leaving') {
          b.pos.y += 0.95 * safeDt;
          b.pos.x += Math.sin(time * 2.2) * 0.45 * safeDt;
          b.pos.z -= 0.4 * safeDt;
          b.root.position.copy(b.pos);
          if (b.pos.y > 3.6) this.heroState = 'flying';
        }
      } else {
        const ang = time * b.speed + b.phase;
        this._nextPos.set(Math.cos(ang) * b.radius, b.height + Math.sin(time * 2.1 + b.phase) * 0.34, -1.2 + Math.sin(ang * 1.15) * b.radius);
        b.root.lookAt(this._nextPos); b.root.position.copy(this._nextPos);
      }
      const flap = Math.sin(time * flapRate + b.phase) * flapAmp;
      b.rightWing.rotation.z = flap;
      b.leftWing.rotation.z = -flap;
    }
  }

  dispose() {
    this.sharedGeos.forEach(g => g.dispose());
    this.sharedMats.forEach(m => m.dispose());
    this.sharedTexs.forEach(t => t.dispose());
  }
}

// ---------------------------------------------------------------------------
// SCENE 3: Heavy Realistic Raw-Concrete Shrinking Room (walls unmistakably close in!)
// ---------------------------------------------------------------------------
function createConcreteWallTextures() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#5c6066';
  ctx.fillRect(0, 0, size, size);

  // Mottled poured concrete noise & damp vertical streaks
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 44;
    const v = 56 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.16)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Formwork panel seams (makes inward movement DRAMATICALLY unmistakable!)
  ctx.strokeStyle = 'rgba(24,26,30,0.65)';
  ctx.lineWidth = 4;
  for (let p = 0; p <= size; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
  }
  // Tie-rod bolt indentations
  ctx.fillStyle = 'rgba(18,20,24,0.75)';
  for (let y = 32; y < size; y += 128) {
    for (let x = 32; x < size; x += 128) {
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Dark floor/ceiling ambient occlusion band along bottom & top
  const botGrad = ctx.createLinearGradient(0, size - 130, 0, size);
  botGrad.addColorStop(0, 'rgba(12,13,16,0)');
  botGrad.addColorStop(1, 'rgba(12,13,16,0.72)');
  ctx.fillStyle = botGrad; ctx.fillRect(0, size - 130, size, 130);
  const topGrad = ctx.createLinearGradient(0, 0, 0, 90);
  topGrad.addColorStop(0, 'rgba(10,11,14,0.62)');
  topGrad.addColorStop(1, 'rgba(10,11,14,0)');
  ctx.fillStyle = topGrad; ctx.fillRect(0, 0, size, 90);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.0);
  map.anisotropy = 4;
  return map;
}

export class ShrinkingRoom {
  constructor({ startRadius = 4.8, minRadius = 1.65, height = 3.6 } = {}) {
    this.startRadius = startRadius;
    this.minRadius = Math.max(1.55, minRadius); // Always comfortable >= 1.5m
    this.height = height;
    this.group = new THREE.Group();
    this.group.renderOrder = 4;

    this.wallTex = createConcreteWallTextures();
    this.wallMat = new THREE.MeshStandardMaterial({
      map: this.wallTex,
      bumpMap: this.wallTex,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
    });
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.78,
      metalness: 0.1,
      transparent: true,
      opacity: 0,
    });
    this.ceilMat = new THREE.MeshStandardMaterial({
      color: 0x35383e,
      roughness: 0.95,
      transparent: true,
      opacity: 0,
    });

    const wGeo = new THREE.PlaneGeometry(1, height);
    this.walls = [
      { mesh: new THREE.Mesh(wGeo, this.wallMat), dir: new THREE.Vector3(0, 0, -1), rotY: 0 },
      { mesh: new THREE.Mesh(wGeo, this.wallMat), dir: new THREE.Vector3(0, 0, 1), rotY: Math.PI },
      { mesh: new THREE.Mesh(wGeo, this.wallMat), dir: new THREE.Vector3(-1, 0, 0), rotY: Math.PI / 2 },
      { mesh: new THREE.Mesh(wGeo, this.wallMat), dir: new THREE.Vector3(1, 0, 0), rotY: -Math.PI / 2 },
    ];
    for (const w of this.walls) {
      w.mesh.position.y = height * 0.5;
      w.mesh.rotation.y = w.rotY;
      this.group.add(w.mesh);
    }

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.floorMat);
    this.floor.position.y = 0.002;
    this.ceil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), this.ceilMat);
    this.ceil.position.y = height;

    // Cold overhead fluorescent light fixture casting oppressive downward pool
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xe6f0fa, transparent: true, opacity: 0 });
    this.lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.14), this.lampMat);
    this.lamp.position.set(0, height - 0.06, 0);
    this.lampLight = new THREE.PointLight(0xd9e8f8, 0, 9.5);
    this.lampLight.position.set(0, height - 0.35, 0);

    this.group.add(this.floor, this.ceil, this.lamp, this.lampLight);
    this.group.visible = false;
  }

  setState({ radius, opacity, time = 0 }) {
    const r = Math.max(this.minRadius, radius);
    const span = r * 2;
    const op = THREE.MathUtils.clamp(opacity, 0, 1);

    for (const w of this.walls) {
      w.mesh.position.x = w.dir.x * r;
      w.mesh.position.z = w.dir.z * r;
      w.mesh.scale.set(span, 1, 1);
    }
    this.floor.scale.set(span, span, 1);
    this.ceil.scale.set(span, span, 1);

    this.wallMat.opacity = op;
    this.floorMat.opacity = op;
    this.ceilMat.opacity = op;
    const flicker = 0.88 + 0.12 * Math.sin(time * 21.0) * Math.sin(time * 7.3);
    this.lampMat.opacity = op * flicker;
    this.lampLight.intensity = op * 2.8 * flicker;
    this.group.visible = op > 0.01;
  }

  dispose() {
    this.walls[0].mesh.geometry.dispose();
    this.floor.geometry.dispose();
    this.ceil.geometry.dispose();
    this.lamp.geometry.dispose();
    this.wallMat.dispose();
    this.floorMat.dispose();
    this.ceilMat.dispose();
    this.lampMat.dispose();
    this.wallTex.dispose();
  }
}

// ---------------------------------------------------------------------------
// SCENE 3: Realistic Vintage Floating Clocks WITH animated hour/minute/second arrows!
// ---------------------------------------------------------------------------
export class FloatingClocks {
  constructor(count = 6) {
    this.group = new THREE.Group();
    this.group.renderOrder = 16;

    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    // Aged ivory parchment dial
    const bg = ctx.createRadialGradient(256, 256, 30, 256, 256, 248);
    bg.addColorStop(0, '#eee9dc');
    bg.addColorStop(0.75, '#d7d0be');
    bg.addColorStop(1, '#9f9681');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(256, 256, 244, 0, Math.PI * 2); ctx.fill();

    // Subtle minute track
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const isHour = i % 5 === 0;
      ctx.strokeStyle = isHour ? '#1f1d1a' : '#4a453d';
      ctx.lineWidth = isHour ? 8 : 2.5;
      const rIn = isHour ? 186 : 204;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * rIn, 256 + Math.sin(a) * rIn);
      ctx.lineTo(256 + Math.cos(a) * 224, 256 + Math.sin(a) * 224);
      ctx.stroke();
    }
    // Classic Roman numerals
    const numerals = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    ctx.fillStyle = '#1f1d1a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px Georgia, serif';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(numerals[i], 256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150);
    }

    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.faceGeo = new THREE.CircleGeometry(0.24, 32);
    this.rimGeo = new THREE.TorusGeometry(0.248, 0.022, 10, 32);
    this.backGeo = new THREE.CylinderGeometry(0.252, 0.252, 0.055, 32);
    this.backGeo.rotateX(Math.PI / 2);

    this.faceMat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.45, transparent: true, opacity: 0 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: 0x3b3328, metalness: 0.85, roughness: 0.34, transparent: true, opacity: 0 });
    this.handMat = new THREE.MeshStandardMaterial({ color: 0x161412, metalness: 0.72, roughness: 0.28, transparent: true, opacity: 0 });
    this.secMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, metalness: 0.35, roughness: 0.35, transparent: true, opacity: 0 });

    // Real 3D arrow geometries (hour, minute, second)
    const makeArrowGeo = (len, width) => {
      const s = new THREE.Shape();
      s.moveTo(-width * 0.5, -len * 0.16);
      s.lineTo(width * 0.5, -len * 0.16);
      s.lineTo(width * 0.28, len * 0.78);
      s.lineTo(width * 0.95, len * 0.78);
      s.lineTo(0, len);
      s.lineTo(-width * 0.95, len * 0.78);
      s.lineTo(-width * 0.28, len * 0.78);
      s.closePath();
      return new THREE.ShapeGeometry(s);
    };
    this.hourGeo = makeArrowGeo(0.115, 0.016);
    this.minGeo = makeArrowGeo(0.172, 0.011);
    this.secGeo = makeArrowGeo(0.192, 0.006);
    this.pinGeo = new THREE.CircleGeometry(0.014, 12);

    this.items = [];
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.backGeo, this.rimMat);
      body.position.z = -0.028;
      const face = new THREE.Mesh(this.faceGeo, this.faceMat);
      const rim = new THREE.Mesh(this.rimGeo, this.rimMat);

      const hourPivot = new THREE.Group();
      hourPivot.position.z = 0.008;
      hourPivot.add(new THREE.Mesh(this.hourGeo, this.handMat));

      const minPivot = new THREE.Group();
      minPivot.position.z = 0.013;
      minPivot.add(new THREE.Mesh(this.minGeo, this.handMat));

      const secPivot = new THREE.Group();
      secPivot.position.z = 0.018;
      secPivot.add(new THREE.Mesh(this.secGeo, this.secMat));

      const pin = new THREE.Mesh(this.pinGeo, this.rimMat);
      pin.position.z = 0.021;

      g.add(body, face, rim, hourPivot, minPivot, secPivot, pin);
      const angle = (i / count) * Math.PI * 2 + 0.35;
      // Place inside the shrinking room comfort envelope
      const dist = 1.48 + (i % 2) * 0.14;
      g.position.set(Math.sin(angle) * dist, 1.38 + (i % 3) * 0.38, -Math.cos(angle) * dist);
      this.group.add(g);
      this.items.push({
        mesh: g, hourPivot, minPivot, secPivot,
        baseY: g.position.y, phase: i * 1.13,
        secAngle: Math.random() * Math.PI * 2,
        minAngle: Math.random() * Math.PI * 2,
        hourAngle: Math.random() * Math.PI * 2,
      });
    }
  }

  tickStep() {
    // Advance every clock's arrows crisply in sync with the slowing tick sound
    for (const item of this.items) {
      item.secAngle -= (Math.PI * 2) / 60;
      item.minAngle -= (Math.PI * 2) / 600;
      item.hourAngle -= (Math.PI * 2) / 7200;
    }
  }

  setOpacity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this.faceMat.opacity = v;
    this.rimMat.opacity = v;
    this.handMat.opacity = v;
    this.secMat.opacity = v;
    this.group.visible = v > 0.01;
  }

  update(time, headPos, slowFactor = 1) {
    if (!this.group.visible) return;
    for (const item of this.items) {
      item.mesh.position.y = item.baseY + Math.sin(time * 0.72 + item.phase) * 0.06;
      if (headPos) item.mesh.lookAt(headPos);
      // Smooth slight drift plus crisp tick arrows
      item.hourPivot.rotation.z = THREE.MathUtils.lerp(item.hourPivot.rotation.z, item.hourAngle - time * 0.01 * slowFactor, 0.25);
      item.minPivot.rotation.z = THREE.MathUtils.lerp(item.minPivot.rotation.z, item.minAngle - time * 0.06 * slowFactor, 0.25);
      item.secPivot.rotation.z = THREE.MathUtils.lerp(item.secPivot.rotation.z, item.secAngle, 0.35);
    }
  }

  dispose() {
    this.faceGeo.dispose(); this.rimGeo.dispose(); this.backGeo.dispose();
    this.hourGeo.dispose(); this.minGeo.dispose(); this.secGeo.dispose(); this.pinGeo.dispose();
    this.faceMat.dispose(); this.rimMat.dispose(); this.handMat.dispose(); this.secMat.dispose();
    this.tex.dispose();
  }
}

// ---------------------------------------------------------------------------
// SCENE 3: Family image particle cloud (shattered -> whole on touch -> orbits)
// ---------------------------------------------------------------------------
export class ImageParticleCloud {
  constructor(texture, { cols = 80, rows = 60, width = 1.32, height = 0.98 } = {}) {
    this.cols = cols; this.rows = rows; this.count = cols * rows;
    this.state = 'shattered';

    const sc = document.createElement('canvas');
    sc.width = cols; sc.height = rows;
    const sctx = sc.getContext('2d');
    if (texture.image) sctx.drawImage(texture.image, 0, 0, cols, rows);
    const data = sctx.getImageData(0, 0, cols, rows).data;

    this.targetPos = new Float32Array(this.count * 3);
    this.scatterPos = new Float32Array(this.count * 3);
    this.curPos = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.orbitAngle = new Float32Array(this.count);
    this.orbitRadius = new Float32Array(this.count);
    this.orbitY = new Float32Array(this.count);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c, i3 = i * 3, i4 = i * 4;
        const tx = (c / (cols - 1) - 0.5) * width;
        const ty = (0.5 - r / (rows - 1)) * height;
        this.targetPos[i3] = tx; this.targetPos[i3 + 1] = ty; this.targetPos[i3 + 2] = 0;
        this.scatterPos[i3] = tx + (Math.random() - 0.5) * 1.9;
        this.scatterPos[i3 + 1] = ty + (Math.random() - 0.5) * 1.45;
        this.scatterPos[i3 + 2] = (Math.random() - 0.5) * 1.25;
        this.curPos[i3] = this.scatterPos[i3];
        this.curPos[i3 + 1] = this.scatterPos[i3 + 1];
        this.curPos[i3 + 2] = this.scatterPos[i3 + 2];
        this.colors[i3] = data[i4] / 255;
        this.colors[i3 + 1] = data[i4 + 1] / 255;
        this.colors[i3 + 2] = data[i4 + 2] / 255;
        this.orbitAngle[i] = Math.random() * Math.PI * 2;
        this.orbitRadius[i] = 1.2 + Math.random() * 1.1;
        this.orbitY[i] = (Math.random() - 0.35) * 1.3;
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.curPos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.tex = makeSoftDotTexture(32);
    this.mat = new THREE.PointsMaterial({
      size: 0.028, map: this.tex, vertexColors: true,
      transparent: true, opacity: 0.96, depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 22;
  }

  setState(newState) { this.state = newState; }

  update(dt, time) {
    const safeDt = Math.min(dt, 0.04);
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (this.state === 'shattered') {
        const sx = this.scatterPos[i3] + Math.sin(time * 0.7 + i * 0.13) * 0.07;
        const sy = this.scatterPos[i3 + 1] + Math.cos(time * 0.6 + i * 0.17) * 0.07;
        this.curPos[i3] = THREE.MathUtils.lerp(this.curPos[i3], sx, 0.08);
        this.curPos[i3 + 1] = THREE.MathUtils.lerp(this.curPos[i3 + 1], sy, 0.08);
        this.curPos[i3 + 2] = THREE.MathUtils.lerp(this.curPos[i3 + 2], this.scatterPos[i3 + 2], 0.08);
      } else if (this.state === 'assembling' || this.state === 'whole') {
        const rate = Math.min(1, safeDt * 3.1);
        this.curPos[i3] = THREE.MathUtils.lerp(this.curPos[i3], this.targetPos[i3], rate);
        this.curPos[i3 + 1] = THREE.MathUtils.lerp(this.curPos[i3 + 1], this.targetPos[i3 + 1], rate);
        this.curPos[i3 + 2] = THREE.MathUtils.lerp(this.curPos[i3 + 2], this.targetPos[i3 + 2], rate);
      } else if (this.state === 'orbiting') {
        this.orbitAngle[i] += safeDt * (0.3 + (i % 7) * 0.03);
        const ox = Math.cos(this.orbitAngle[i]) * this.orbitRadius[i];
        const oz = Math.sin(this.orbitAngle[i]) * this.orbitRadius[i] + 1.35;
        const oy = this.orbitY[i] + Math.sin(time * 1.1 + i * 0.2) * 0.08;
        this.curPos[i3] = THREE.MathUtils.lerp(this.curPos[i3], ox, safeDt * 1.5);
        this.curPos[i3 + 1] = THREE.MathUtils.lerp(this.curPos[i3 + 1], oy, safeDt * 1.5);
        this.curPos[i3 + 2] = THREE.MathUtils.lerp(this.curPos[i3 + 2], oz, safeDt * 1.5);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}

// ---------------------------------------------------------------------------
// SCENE 4: Billowing hazy thought-cloud memories (rich photo visibility, soft edges)
// ---------------------------------------------------------------------------
export function createMemoryCloud(texture, size = 0.88) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float ang = atan(c.y, c.x);
        float wobble = sin(ang * 5.0 + uTime * 1.4) * 0.08 + cos(ang * 9.0 - uTime * 1.1) * 0.045;
        float dist = length(c) + wobble;
        float alpha = smoothstep(0.96, 0.42, dist) * uOpacity;
        if (alpha < 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        vec3 rim = mix(tex.rgb, vec3(1.0, 0.9, 0.72), smoothstep(0.5, 0.92, dist) * 0.35);
        gl_FragColor = vec4(rim, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 22;
  return {
    mesh,
    update(time, opacity) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(opacity, 0, 1);
      mesh.visible = opacity > 0.01;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ---------------------------------------------------------------------------
// SCENE 5: Light Portal & Volumetric Mosque Sunbeams + Dust Motes
// ---------------------------------------------------------------------------
export function createLightPortal() {
  const group = new THREE.Group();
  group.renderOrder = 18;
  const outerGeo = new THREE.RingGeometry(0.95, 1.48, 40);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a1, transparent: true, opacity: 0,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const innerGeo = new THREE.CircleGeometry(1.02, 40);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e2, transparent: true, opacity: 0,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = -0.02;
  group.add(outer, inner);
  group.position.set(0, 1.75, -3.6);
  group.visible = false;
  return {
    group,
    setState(openAmount, opacity) {
      const s = THREE.MathUtils.clamp(openAmount, 0.01, 1.38);
      group.scale.set(s, s * 1.25, 1);
      outerMat.opacity = opacity * 0.72;
      innerMat.opacity = opacity * 0.85;
      group.visible = opacity > 0.01;
    },
    dispose() { outerGeo.dispose(); outerMat.dispose(); innerGeo.dispose(); innerMat.dispose(); },
  };
}

export function createMosqueAtmosphere() {
  const group = new THREE.Group();
  group.renderOrder = 20;
  const beamGeo = new THREE.ConeGeometry(1.25, 7.6, 24, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe7ad, transparent: true, opacity: 0,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(-1.8 + i * 1.8, 3.0, -2.5 + i * 0.5);
    b.rotation.z = -0.36; b.rotation.x = 0.14;
    group.add(b);
  }
  const dustCount = 260;
  const pos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 9;
    pos[i * 3 + 1] = 0.3 + Math.random() * 4.2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 9;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustTex = makeSoftDotTexture(48);
  const dustMat = new THREE.PointsMaterial({
    color: 0xffefc2, size: 0.044, map: dustTex,
    transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Points(dustGeo, dustMat));
  return {
    group,
    setIntensity(a) {
      const v = THREE.MathUtils.clamp(a, 0, 1);
      beamMat.opacity = v * 0.1; dustMat.opacity = v * 0.68; group.visible = v > 0.01;
    },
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
    uniforms: {
      uTop: { value: new THREE.Color(0x0b1320) },
      uBottom: { value: new THREE.Color(0x142030) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.25, 0.9, h)), 1.0);
      }
    `,
    side: THREE.BackSide, depthWrite: false,
  });
  const geo = new THREE.SphereGeometry(48, 24, 16);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -20;
  return {
    mesh,
    setColors(topHex, bottomHex) {
      mat.uniforms.uTop.value.set(topHex);
      mat.uniforms.uBottom.value.set(bottomHex);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ---------------------------------------------------------------------------
// Spatial & Cross-Fading Audio Engine
// ---------------------------------------------------------------------------
export class AudioEngine {
  constructor() { this.ctx = null; this.master = null; this.tracks = new Map(); this.unlocked = false; }

  unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.88;
    this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  async playLoop(name, url, volume = 0.65, fadeSec = 2.0) {
    this.unlock();
    if (!this.ctx) return;
    const existing = this.tracks.get(name);
    if (existing) { this._fadeGain(existing.gain, volume, fadeSec); return; }
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.master);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      const src = this.ctx.createBufferSource();
      src.buffer = buffer; src.loop = true; src.connect(gain); src.start();
      this.tracks.set(name, { src, gain });
      this._fadeGain(gain, volume, fadeSec);
    } catch {
      const fallback = this._startProceduralLoop(name, gain);
      if (fallback) {
        this.tracks.set(name, { src: fallback, gain });
        this._fadeGain(gain, volume * 0.65, fadeSec);
      }
    }
  }

  fadeOut(name, fadeSec = 1.6) {
    const t = this.tracks.get(name);
    if (t && this.ctx) this._fadeGain(t.gain, 0.0001, fadeSec);
  }

  fadeOutAll(fadeSec = 1.4) { for (const name of this.tracks.keys()) this.fadeOut(name, fadeSec); }

  _fadeGain(gainNode, target, sec) {
    const now = this.ctx.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
    gainNode.gain.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.05, sec));
  }

  _startProceduralLoop(name, destGain) {
    if (!this.ctx) return null;
    if (name === 'storm') {
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.4;
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 780;
      src.connect(lp); lp.connect(destGain); src.start();
      return src;
    }
    return null;
  }

  playThunder() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3.8, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 1.25));
    }
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 155;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.75, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(now);
  }

  playClockTick(volume = 0.28) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1050, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.032);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g); g.connect(this.master); osc.start(now); osc.stop(now + 0.065);
  }

  playHeartbeat(volume = 0.58) {
    if (!this.ctx) return;
    const pulse = (off, f, a) => {
      const now = this.ctx.currentTime + off;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(32, now + 0.18);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(a, now + 0.025); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.26);
    };
    pulse(0, 74, volume); pulse(0.24, 62, volume * 0.72);
  }

  playChainClink(intensity = 0.4) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(2800 + Math.random() * 900, now);
    g.gain.setValueAtTime(0.045 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.1);
  }

  playChime(volume = 0.28) {
    if (!this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.16;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(volume * 0.45, now + 0.04); g.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 2.3);
    });
  }

  dispose() {
    this.tracks.forEach(t => { try { t.src.stop?.(); } catch {} });
    this.tracks.clear();
    try { this.ctx?.close?.(); } catch {}
  }
}