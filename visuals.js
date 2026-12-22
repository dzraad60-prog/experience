import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Shared procedural soft-circle texture for glowing particles & dust motes
// ---------------------------------------------------------------------------
function makeSoftDotTexture(size = 64) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Scene 1: Instanced wind-driven rain + wet reflective floor + ripple rings
// ---------------------------------------------------------------------------
export class RainSystem {
  constructor({ count = 680, rippleCount = 56, radius = 10, height = 9 } = {}) {
    this.group = new THREE.Group();
    this.count = count;
    this.rippleCount = rippleCount;
    this.radius = radius;
    this.height = height;
    this.frozen = false;
    this.intensity = 1;
    this.wind = new THREE.Vector3(2.8, 0, 1.1);

    // Rain streaks
    this.dropGeo = new THREE.CylinderGeometry(0.0032, 0.0022, 0.42, 4, 1, true);
    this.dropMat = new THREE.MeshBasicMaterial({
      color: 0xaec8e6,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.drops = new THREE.InstancedMesh(this.dropGeo, this.dropMat, count);
    this.drops.frustumCulled = false;

    this.dropPos = new Float32Array(count * 3);
    this.dropSpeed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.dropPos[i * 3] = (Math.random() - 0.5) * radius * 2;
      this.dropPos[i * 3 + 1] = Math.random() * height;
      this.dropPos[i * 3 + 2] = (Math.random() - 0.5) * radius * 2;
      this.dropSpeed[i] = 9.5 + Math.random() * 6.5;
    }

    // Wet reflective ground plane
    this.floorGeo = new THREE.CircleGeometry(18, 40);
    this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x0d1520,
      roughness: 0.14,
      metalness: 0.72,
      transparent: true,
      opacity: 0.86,
    });
    this.floor = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floor.position.y = 0.002;

    // Instanced water ripples where drops strike the wet floor
    this.rippleGeo = new THREE.RingGeometry(0.04, 0.068, 16);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.rippleMat = new THREE.MeshBasicMaterial({
      color: 0x99bddf,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ripples = new THREE.InstancedMesh(this.rippleGeo, this.rippleMat, rippleCount);
    this.ripples.frustumCulled = false;
    this.rippleAge = new Float32Array(rippleCount);
    this.rippleLife = new Float32Array(rippleCount);
    this.rippleX = new Float32Array(rippleCount);
    this.rippleZ = new Float32Array(rippleCount);
    for (let i = 0; i < rippleCount; i++) {
      this.rippleAge[i] = Math.random() * 0.9;
      this.rippleLife[i] = 0.55 + Math.random() * 0.55;
      this.rippleX[i] = (Math.random() - 0.5) * 9;
      this.rippleZ[i] = (Math.random() - 0.5) * 9;
    }

    // Tiny spray splash particles above wet floor
    this.splashCount = 110;
    this.splashPos = new Float32Array(this.splashCount * 3);
    this.splashVel = new Float32Array(this.splashCount * 3);
    for (let i = 0; i < this.splashCount; i++) {
      this._resetSplash(i);
    }
    this.splashGeo = new THREE.BufferGeometry();
    this.splashGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPos, 3));
    this.splashMat = new THREE.PointsMaterial({
      color: 0xc2daf2,
      size: 0.036,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.splashes = new THREE.Points(this.splashGeo, this.splashMat);
    this.splashes.frustumCulled = false;

    this.group.add(this.floor, this.drops, this.ripples, this.splashes);
    this._dummy = new THREE.Object3D();
    this._up = new THREE.Vector3(0, 1, 0);
    this._velDir = new THREE.Vector3();
    this._q = new THREE.Quaternion();
  }

  _resetSplash(i) {
    this.splashPos[i * 3] = (Math.random() - 0.5) * 8;
    this.splashPos[i * 3 + 1] = 0.02;
    this.splashPos[i * 3 + 2] = (Math.random() - 0.5) * 8;
    this.splashVel[i * 3] = (Math.random() - 0.5) * 0.9;
    this.splashVel[i * 3 + 1] = 0.6 + Math.random() * 1.1;
    this.splashVel[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
  }

  setWind(x, y, z) {
    this.wind.set(x, y, z);
  }

  setIntensity(a) {
    this.intensity = THREE.MathUtils.clamp(a, 0, 1);
    this.dropMat.opacity = 0.46 * this.intensity;
    this.rippleMat.opacity = 0.36 * this.intensity;
    this.splashMat.opacity = 0.42 * this.intensity;
    this.floorMat.opacity = 0.86 * this.intensity;
    this.group.visible = this.intensity > 0.01;
  }

  update(dt, time) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04);
    const gust = 0.72 + 0.42 * Math.sin(time * 0.9) + 0.25 * Math.sin(time * 2.1);
    const wx = this.wind.x * gust;
    const wz = this.wind.z * gust;

    this._velDir.set(-wx, 12.5, -wz).normalize();
    this._q.setFromUnitVectors(this._up, this._velDir);

    let rCursor = 0;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (!this.frozen) {
        this.dropPos[i3] += wx * safeDt;
        this.dropPos[i3 + 1] -= this.dropSpeed[i] * safeDt;
        this.dropPos[i3 + 2] += wz * safeDt;
        if (this.dropPos[i3 + 1] < 0.02) {
          if (rCursor < this.rippleCount && Math.random() < 0.14) {
            this.rippleX[rCursor] = this.dropPos[i3];
            this.rippleZ[rCursor] = this.dropPos[i3 + 2];
            this.rippleAge[rCursor] = 0;
            rCursor++;
          }
          this.dropPos[i3] = (Math.random() - 0.5) * this.radius * 2;
          this.dropPos[i3 + 1] = this.height + Math.random() * 2;
          this.dropPos[i3 + 2] = (Math.random() - 0.5) * this.radius * 2;
        }
      }
      this._dummy.position.set(this.dropPos[i3], this.dropPos[i3 + 1], this.dropPos[i3 + 2]);
      this._dummy.quaternion.copy(this._q);
      this._dummy.scale.set(1, this.frozen ? 0.65 : 1.0, 1);
      this._dummy.updateMatrix();
      this.drops.setMatrixAt(i, this._dummy.matrix);
    }
    this.drops.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.rippleCount; i++) {
      if (!this.frozen) {
        this.rippleAge[i] += safeDt;
        if (this.rippleAge[i] >= this.rippleLife[i]) {
          this.rippleAge[i] = 0;
          this.rippleX[i] = (Math.random() - 0.5) * 9;
          this.rippleZ[i] = (Math.random() - 0.5) * 9;
        }
      }
      const p = THREE.MathUtils.clamp(this.rippleAge[i] / this.rippleLife[i], 0, 1);
      const scale = 0.4 + p * 3.8;
      this._dummy.position.set(this.rippleX[i], 0.012, this.rippleZ[i]);
      this._dummy.quaternion.identity();
      this._dummy.scale.setScalar(scale * (1 - p * 0.15));
      this._dummy.updateMatrix();
      this.ripples.setMatrixAt(i, this._dummy.matrix);
    }
    this.ripples.instanceMatrix.needsUpdate = true;

    if (!this.frozen) {
      for (let i = 0; i < this.splashCount; i++) {
        const i3 = i * 3;
        this.splashPos[i3] += (this.splashVel[i3] + wx * 0.2) * safeDt;
        this.splashPos[i3 + 1] += this.splashVel[i3 + 1] * safeDt;
        this.splashPos[i3 + 2] += (this.splashVel[i3 + 2] + wz * 0.2) * safeDt;
        this.splashVel[i3 + 1] -= 4.5 * safeDt;
        if (this.splashPos[i3 + 1] < 0.01) this._resetSplash(i);
      }
      this.splashGeo.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.dropGeo.dispose();
    this.dropMat.dispose();
    this.floorGeo.dispose();
    this.floorMat.dispose();
    this.rippleGeo.dispose();
    this.rippleMat.dispose();
    this.splashGeo.dispose();
    this.splashMat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Scene 1: Safe Lightning System (minimum 5s cooldown, strictly < 3 flashes/sec)
// ---------------------------------------------------------------------------
export class LightningSystem {
  constructor({ onThunder = null } = {}) {
    this.onThunder = onThunder;
    this.group = new THREE.Group();

    this.light = new THREE.DirectionalLight(0xcbe0ff, 0);
    this.light.position.set(-8, 14, -18);
    this.group.add(this.light);

    // Distant stylized branching bolt silhouette
    this.boltMat = new THREE.LineBasicMaterial({
      color: 0xe6f2ff,
      transparent: true,
      opacity: 0,
    });
    const pts = [
      new THREE.Vector3(0, 16, 0),
      new THREE.Vector3(-0.8, 12.8, 0),
      new THREE.Vector3(0.7, 9.6, 0),
      new THREE.Vector3(-0.9, 6.2, 0),
      new THREE.Vector3(0.3, 3.0, 0),
      new THREE.Vector3(-0.2, 0.0, 0),
    ];
    this.boltGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.bolt = new THREE.Line(this.boltGeo, this.boltMat);
    this.bolt.position.set(-6, 0, -24);
    this.group.add(this.bolt);

    this.active = false;
    this.flashStrength = 0;
    this.cooldown = 4.5;
    this.thunderTimer = -1;
    this.minInterval = 5.2; // Safe: max ~0.19 flashes/sec (far below 3/sec limit)
  }

  trigger() {
    this.bolt.position.set((Math.random() - 0.5) * 18, 0, -22 - Math.random() * 8);
    this.bolt.rotation.z = (Math.random() - 0.5) * 0.28;
    this.flashStrength = 1.0;
    this.cooldown = this.minInterval + Math.random() * 5.0;
    // Realistic delayed thunder after lightning flash
    this.thunderTimer = 0.75 + Math.random() * 1.15;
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
      // Smooth single-pulse decay (no harsh strobing)
      this.flashStrength = Math.max(0, this.flashStrength - dt * 2.1);
      this.light.intensity = this.flashStrength * 2.6;
      this.boltMat.opacity = Math.min(1, this.flashStrength * 1.2);
      this.bolt.visible = true;
    } else {
      this.light.intensity = 0;
      this.boltMat.opacity = 0;
      this.bolt.visible = false;
    }
  }

  dispose() {
    this.boltGeo.dispose();
    this.boltMat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Expanding golden light wave transition (Storm -> Spring)
// ---------------------------------------------------------------------------
export class LightWave {
  constructor() {
    this.geo = new THREE.SphereGeometry(1, 24, 18);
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
    this.active = false;
    this.progress = 0;
    this.duration = 2.6;
  }

  start(origin) {
    this.mesh.position.copy(origin);
    this.mesh.scale.setScalar(0.05);
    this.mesh.visible = true;
    this.mat.opacity = 0.72;
    this.progress = 0;
    this.active = true;
  }

  update(dt) {
    if (!this.active) return 0;
    this.progress = Math.min(1, this.progress + dt / this.duration);
    const ease = 1 - Math.pow(1 - this.progress, 3);
    this.mesh.scale.setScalar(0.05 + ease * 26);
    this.mat.opacity = (1 - this.progress) * 0.68;
    if (this.progress >= 1) {
      this.active = false;
      this.mesh.visible = false;
    }
    return this.progress;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Versatile particle burst (ash dissolving in wind OR rising warm light)
// ---------------------------------------------------------------------------
export class ParticleBurst {
  constructor({ count = 240, size = 0.042, color = 0xffe29c, additive = true } = {}) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.tex = makeSoftDotTexture(64);
    this.mat = new THREE.PointsMaterial({
      color,
      size,
      map: this.tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.visible = false;
    this.points.frustumCulled = false;

    this.active = false;
    this.age = 0;
    this.duration = 4.5;
    this.wind = new THREE.Vector3();
    this.lift = 0.4;
  }

  emit({ origin, spread = 0.28, color = null, wind = null, lift = 0.5, speed = 0.7, duration = 4.5 }) {
    if (color !== null) this.mat.color.set(color);
    if (wind) this.wind.copy(wind);
    else this.wind.set(0, 0, 0);
    this.lift = lift;
    this.duration = duration;
    this.age = 0;
    this.active = true;
    this.points.visible = true;
    this.mat.opacity = 1;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.pos[i3] = origin.x + (Math.random() - 0.5) * spread;
      this.pos[i3 + 1] = origin.y + (Math.random() - 0.5) * spread * 1.4;
      this.pos[i3 + 2] = origin.z + (Math.random() - 0.5) * spread;
      this.vel[i3] = (Math.random() - 0.5) * speed;
      this.vel[i3 + 1] = (Math.random() * 0.9) * speed + lift * 0.5;
      this.vel[i3 + 2] = (Math.random() - 0.5) * speed;
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  update(dt) {
    if (!this.active) return;
    this.age += dt;
    const t = this.age / this.duration;
    if (t >= 1) {
      this.active = false;
      this.points.visible = false;
      this.mat.opacity = 0;
      return;
    }
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      this.vel[i3] += this.wind.x * dt * 0.45;
      this.vel[i3 + 1] += this.lift * dt * 0.4;
      this.vel[i3 + 2] += this.wind.z * dt * 0.45;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.opacity = Math.pow(1 - t, 1.35);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}

// ---------------------------------------------------------------------------
// Scene 2: Organic fluttering butterflies (one hero lands on back of open hand for 3s)
// ---------------------------------------------------------------------------
export class ButterflySystem {
  constructor(count = 14) {
    this.group = new THREE.Group();
    this.butterflies = [];
    this.heroState = 'flying'; // 'flying' | 'approaching' | 'landed' | 'leaving'
    this.landedTimer = 0;
    this.heroCooldown = 0;

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.032, 0.038, 0.068, 0.025, 0.056, -0.008);
    wingShape.bezierCurveTo(0.052, -0.036, 0.022, -0.042, 0, -0.015);
    const wingGeo = new THREE.ShapeGeometry(wingShape, 5);
    const bodyGeo = new THREE.CylinderGeometry(0.003, 0.0025, 0.052, 5);
    bodyGeo.rotateX(Math.PI / 2);

    this.sharedGeos = [wingGeo, bodyGeo];
    this.sharedMats = [];

    const palette = [0xffc46b, 0xffe29a, 0xf79bb5, 0xa8e8e0, 0xffd18c, 0xfce7b2];

    for (let i = 0; i < count; i++) {
      const root = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        emissive: palette[i % palette.length],
        emissiveIntensity: i === 0 ? 0.55 : 0.3,
        roughness: 0.4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
      });
      this.sharedMats.push(mat);

      const rightWing = new THREE.Mesh(wingGeo, mat);
      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.scale.x = -1;
      const body = new THREE.Mesh(bodyGeo, mat);
      root.add(rightWing, leftWing, body);
      if (i === 0) root.scale.setScalar(1.3); // subtle hero butterfly

      this.group.add(root);
      this.butterflies.push({
        root,
        leftWing,
        rightWing,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.45,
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

  resetHero() {
    this.heroState = 'flying';
    this.landedTimer = 0;
    this.heroCooldown = 0;
  }

  update(dt, time, pointers = []) {
    if (!this.group.visible) return;
    const safeDt = Math.min(dt, 0.04);
    if (this.heroCooldown > 0) this.heroCooldown -= safeDt;

    // Look for an open hand for the hero butterfly to land softly on its back
    const openHand = pointers.find(p => p.isOpenPalm && (p.isHand || p.handedness !== 'desktop'));

    for (const b of this.butterflies) {
      let flapRate = 16;
      let flapAmp = 1.05;

      if (b.isHero) {
        if (this.heroState === 'flying') {
          this._target.set(
            Math.cos(time * b.speed + b.phase) * 1.45,
            1.42 + Math.sin(time * 1.4 + b.phase) * 0.25,
            -1.4 + Math.sin(time * b.speed * 0.8) * 0.7
          );
          b.pos.lerp(this._target, safeDt * 1.5);
          b.root.position.copy(b.pos);
          b.root.lookAt(this._target);
          if (openHand && this.heroCooldown <= 0) {
            this.heroState = 'approaching';
          }
        } else if (this.heroState === 'approaching') {
          if (!openHand) {
            this.heroState = 'flying';
          } else {
            this._target.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.025);
            b.pos.lerp(this._target, safeDt * 2.8);
            b.root.position.copy(b.pos);
            b.root.lookAt(this._target);
            if (b.pos.distanceTo(this._target) < 0.045) {
              this.heroState = 'landed';
              this.landedTimer = 0;
            }
          }
        } else if (this.heroState === 'landed') {
          this.landedTimer += safeDt;
          if (!openHand || this.landedTimer >= 3.0) {
            this.heroState = 'leaving';
            this.heroCooldown = 7.0;
          } else {
            b.pos.copy(openHand.backOfHandPos).addScaledVector(openHand.backOfHandNormal, 0.02);
            b.root.position.copy(b.pos);
            // Gentle breathing wing motion while perched
            flapRate = 2.6;
            flapAmp = 0.28;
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
        const x = Math.cos(ang) * b.radius;
        const z = -1.2 + Math.sin(ang * 1.15) * b.radius;
        const y = b.height + Math.sin(time * 2.1 + b.phase) * 0.34;
        this._nextPos.set(x, y, z);
        b.root.lookAt(this._nextPos);
        b.root.position.copy(this._nextPos);
      }

      const flap = Math.sin(time * flapRate + b.phase) * flapAmp;
      b.rightWing.rotation.z = flap;
      b.leftWing.rotation.z = -flap;
    }
  }

  dispose() {
    this.sharedGeos.forEach(g => g.dispose());
    this.sharedMats.forEach(m => m.dispose());
  }
}

// ---------------------------------------------------------------------------
// Scene 2 Finale: Downward color-melt curtain veil
// ---------------------------------------------------------------------------
export class ColorMeltVeil {
  constructor() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, 'rgba(255, 212, 138, 0.95)');
    g.addColorStop(0.35, 'rgba(240, 146, 152, 0.78)');
    g.addColorStop(0.7, 'rgba(130, 120, 136, 0.85)');
    g.addColorStop(1, 'rgba(55, 58, 66, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Paint organic dripping vertical streaks
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 512;
      const w = 6 + Math.random() * 24;
      const h = 160 + Math.random() * 352;
      ctx.fillStyle = `rgba(255, 200, 160, ${0.12 + Math.random() * 0.25})`;
      ctx.beginPath();
      ctx.roundRect(x, 0, w, h, w * 0.5);
      ctx.fill();
    }

    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.geo = new THREE.CylinderGeometry(3.2, 3.2, 5.5, 28, 1, true);
    this.mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.y = 2.6;
    this.mesh.visible = false;
  }

  setProgress(p) {
    const v = THREE.MathUtils.clamp(p, 0, 1);
    this.mesh.visible = v > 0.01 && v < 0.99;
    this.mat.opacity = Math.sin(v * Math.PI) * 0.88;
    // Slide downward so colors melt & run toward the floor
    this.mesh.position.y = THREE.MathUtils.lerp(4.4, -0.8, v);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}

// ---------------------------------------------------------------------------
// Scene 3: Slowly shrinking gray room (strictly stops at >= 1.5m radius!)
// ---------------------------------------------------------------------------
export class ShrinkingRoom {
  constructor({ startRadius = 4.6, minRadius = 1.65, height = 3.8 } = {}) {
    this.startRadius = startRadius;
    this.minRadius = Math.max(1.5, minRadius); // Safety rule: never closer than 1.5m
    this.currentRadius = startRadius;
    this.geo = new THREE.BoxGeometry(2, height, 2);
    this.mat = new THREE.MeshStandardMaterial({
      color: 0x5c6068,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.y = height * 0.5;
    this.mesh.scale.set(startRadius, 1, startRadius);
    this.mesh.visible = false;
  }

  setState({ radius, opacity }) {
    this.currentRadius = Math.max(this.minRadius, radius);
    this.mesh.scale.set(this.currentRadius, 1, this.currentRadius);
    this.mat.opacity = THREE.MathUtils.clamp(opacity, 0, 1);
    this.mesh.visible = this.mat.opacity > 0.01;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Scene 3: Floating clocks with NO hands
// ---------------------------------------------------------------------------
export class FloatingClocks {
  constructor(count = 7) {
    this.group = new THREE.Group();
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e7e4dc';
    ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3e4249';
    ctx.lineWidth = 10;
    ctx.stroke();
    // Hour tick marks ONLY — deliberately no hands!
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const inner = i % 3 === 0 ? 82 : 92;
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
      ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
      ctx.stroke();
    }
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.faceGeo = new THREE.CircleGeometry(0.24, 24);
    this.rimGeo = new THREE.TorusGeometry(0.245, 0.018, 8, 24);
    this.faceMat = new THREE.MeshStandardMaterial({
      map: this.tex,
      roughness: 0.65,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.rimMat = new THREE.MeshStandardMaterial({
      color: 0x3b3e44,
      metalness: 0.55,
      roughness: 0.4,
      transparent: true,
      opacity: 0,
    });

    this.items = [];
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(this.faceGeo, this.faceMat), new THREE.Mesh(this.rimGeo, this.rimMat));
      const angle = (i / count) * Math.PI * 2;
      const dist = 2.0 + (i % 2) * 0.7;
      g.position.set(Math.sin(angle) * dist, 1.3 + (i % 3) * 0.42, -Math.cos(angle) * dist);
      this.group.add(g);
      this.items.push({ mesh: g, baseY: g.position.y, phase: i * 1.13 });
    }
  }

  setOpacity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this.faceMat.opacity = v;
    this.rimMat.opacity = v;
    this.group.visible = v > 0.01;
  }

  update(time, headPos) {
    if (!this.group.visible) return;
    for (const item of this.items) {
      item.mesh.position.y = item.baseY + Math.sin(time * 0.75 + item.phase) * 0.09;
      if (headPos) item.mesh.lookAt(headPos);
      item.mesh.rotation.z += Math.sin(time * 0.4 + item.phase) * 0.06;
    }
  }

  dispose() {
    this.faceGeo.dispose();
    this.rimGeo.dispose();
    this.faceMat.dispose();
    this.rimMat.dispose();
    this.tex.dispose();
  }
}

// ---------------------------------------------------------------------------
// Scene 3: Family image particle cloud (shatters -> reassembles on touch -> orbits)
// ---------------------------------------------------------------------------
export class ImageParticleCloud {
  constructor(texture, { cols = 72, rows = 54, width = 1.35, height = 1.0 } = {}) {
    this.cols = cols;
    this.rows = rows;
    this.count = cols * rows;
    this.state = 'shattered'; // 'shattered' | 'assembling' | 'whole' | 'orbiting'
    this.progress = 0;

    // Sample pixel colors from texture into offscreen canvas
    const img = texture.image;
    const sc = document.createElement('canvas');
    sc.width = cols;
    sc.height = rows;
    const sctx = sc.getContext('2d');
    if (img) sctx.drawImage(img, 0, 0, cols, rows);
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
        const i = r * cols + c;
        const i3 = i * 3;
        const i4 = i * 4;
        const tx = (c / (cols - 1) - 0.5) * width;
        const ty = (0.5 - r / (rows - 1)) * height;
        this.targetPos[i3] = tx;
        this.targetPos[i3 + 1] = ty;
        this.targetPos[i3 + 2] = 0;

        this.scatterPos[i3] = tx + (Math.random() - 0.5) * 2.2;
        this.scatterPos[i3 + 1] = ty + (Math.random() - 0.5) * 1.8;
        this.scatterPos[i3 + 2] = (Math.random() - 0.5) * 1.8;

        this.curPos[i3] = this.scatterPos[i3];
        this.curPos[i3 + 1] = this.scatterPos[i3 + 1];
        this.curPos[i3 + 2] = this.scatterPos[i3 + 2];

        this.colors[i3] = data[i4] / 255;
        this.colors[i3 + 1] = data[i4 + 1] / 255;
        this.colors[i3 + 2] = data[i4 + 2] / 255;

        this.orbitAngle[i] = Math.random() * Math.PI * 2;
        this.orbitRadius[i] = 1.45 + Math.random() * 1.3;
        this.orbitY[i] = (Math.random() - 0.35) * 1.45;
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.curPos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.tex = makeSoftDotTexture(32);
    this.mat = new THREE.PointsMaterial({
      size: 0.03,
      map: this.tex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
  }

  setState(newState) {
    this.state = newState;
    this.progress = 0;
  }

  update(dt, time) {
    const safeDt = Math.min(dt, 0.04);
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (this.state === 'shattered') {
        const sx = this.scatterPos[i3] + Math.sin(time * 0.7 + i * 0.13) * 0.08;
        const sy = this.scatterPos[i3 + 1] + Math.cos(time * 0.6 + i * 0.17) * 0.08;
        const sz = this.scatterPos[i3 + 2];
        this.curPos[i3] = THREE.MathUtils.lerp(this.curPos[i3], sx, 0.08);
        this.curPos[i3 + 1] = THREE.MathUtils.lerp(this.curPos[i3 + 1], sy, 0.08);
        this.curPos[i3 + 2] = THREE.MathUtils.lerp(this.curPos[i3 + 2], sz, 0.08);
      } else if (this.state === 'assembling' || this.state === 'whole') {
        const rate = this.state === 'assembling' ? safeDt * 2.8 : safeDt * 6.0;
        this.curPos[i3] = THREE.MathUtils.lerp(this.curPos[i3], this.targetPos[i3], Math.min(1, rate));
        this.curPos[i3 + 1] = THREE.MathUtils.lerp(this.curPos[i3 + 1], this.targetPos[i3 + 1], Math.min(1, rate));
        this.curPos[i3 + 2] = THREE.MathUtils.lerp(this.curPos[i3 + 2], this.targetPos[i3 + 2], Math.min(1, rate));
      } else if (this.state === 'orbiting') {
        this.orbitAngle[i] += safeDt * (0.28 + (i % 7) * 0.03);
        const ox = Math.cos(this.orbitAngle[i]) * this.orbitRadius[i];
        const oz = Math.sin(this.orbitAngle[i]) * this.orbitRadius[i] + 1.5; // orbit around viewer
        const oy = this.orbitY[i] + Math.sin(time * 1.1 + i * 0.2) * 0.08;
        this.curPos[i3] = THREE.MathUtils.lerp(this.curPos[i3], ox, safeDt * 1.4);
        this.curPos[i3 + 1] = THREE.MathUtils.lerp(this.curPos[i3 + 1], oy, safeDt * 1.4);
        this.curPos[i3 + 2] = THREE.MathUtils.lerp(this.curPos[i3 + 2], oz, safeDt * 1.4);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}

// ---------------------------------------------------------------------------
// Scene 4: Thought-cloud fuzzy memory (no hard rectangular frame!)
// ---------------------------------------------------------------------------
export function createMemoryCloud(texture, size = 0.72) {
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
        vec2 centered = (vUv - 0.5) * 2.0;
        float angle = atan(centered.y, centered.x);
        float wobble = sin(angle * 4.0 + uTime * 1.3) * 0.09
                     + cos(angle * 7.0 - uTime * 0.9) * 0.05;
        float dist = length(centered) + wobble;
        float alpha = smoothstep(0.95, 0.34, dist) * uOpacity;
        if (alpha < 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        vec3 warm = mix(tex.rgb, vec3(1.0, 0.92, 0.78), smoothstep(0.32, 0.9, dist) * 0.35);
        gl_FragColor = vec4(warm, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const geo = new THREE.PlaneGeometry(size, size);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 8;

  return {
    mesh,
    update(time, opacity) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(opacity, 0, 1);
      mesh.visible = opacity > 0.01;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Scene 5: Light portal, sunbeams & golden floating dust motes
// ---------------------------------------------------------------------------
export function createLightPortal() {
  const group = new THREE.Group();
  const outerGeo = new THREE.RingGeometry(0.95, 1.38, 36);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a1,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerGeo = new THREE.CircleGeometry(1.02, 36);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e2,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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
      const s = THREE.MathUtils.clamp(openAmount, 0.01, 1.35);
      group.scale.set(s, s * 1.25, 1);
      outerMat.opacity = opacity * 0.72;
      innerMat.opacity = opacity * 0.85;
      group.visible = opacity > 0.01;
    },
    dispose() {
      outerGeo.dispose(); outerMat.dispose();
      innerGeo.dispose(); innerMat.dispose();
    },
  };
}

export function createMosqueAtmosphere() {
  const group = new THREE.Group();

  // Warm diagonal sunbeam cones streaming from upper side windows
  const beamGeo = new THREE.ConeGeometry(1.15, 7.2, 20, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe7ad,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beams = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(-1.8 + i * 1.8, 3.0, -2.5 + i * 0.5);
    b.rotation.z = -0.36;
    b.rotation.x = 0.14;
    group.add(b);
    beams.push(b);
  }

  // Serene golden dust motes floating lazily in sunlight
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
    color: 0xffefc2,
    size: 0.042,
    map: dustTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  return {
    group,
    setIntensity(a) {
      const v = THREE.MathUtils.clamp(a, 0, 1);
      beamMat.opacity = v * 0.09;
      dustMat.opacity = v * 0.65;
      group.visible = v > 0.01;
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
    dispose() {
      beamGeo.dispose(); beamMat.dispose();
      dustGeo.dispose(); dustMat.dispose(); dustTex.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Atmospheric fallback sky sphere (when .spz environments aren't loaded)
// ---------------------------------------------------------------------------
export function createSkyGradient() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(0x0b1320) },
      uBottom: { value: new THREE.Color(0x142030) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.25, 0.9, h)), 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const geo = new THREE.SphereGeometry(42, 24, 16);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return {
    mesh,
    setColors(topHex, bottomHex) {
      mat.uniforms.uTop.value.set(topHex);
      mat.uniforms.uBottom.value.set(bottomHex);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Spatial & Cross-fading Audio Engine (MP3 + gentle WebAudio synthesized fallbacks)
// ---------------------------------------------------------------------------
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.tracks = new Map();
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  async playLoop(name, url, volume = 0.65, fadeSec = 2.0) {
    this.unlock();
    if (!this.ctx) return;

    const existing = this.tracks.get(name);
    if (existing) {
      this._fadeGain(existing.gain, volume, fadeSec);
      return;
    }

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.master);

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ab = await res.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(ab);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      src.start();
      this.tracks.set(name, { src, gain });
      this._fadeGain(gain, volume, fadeSec);
    } catch {
      // Gentle procedural fallback so scenes always carry emotional audio presence
      const fallback = this._startProceduralLoop(name, gain);
      if (fallback) {
        this.tracks.set(name, { src: fallback, gain });
        this._fadeGain(gain, volume * 0.6, fadeSec);
      }
    }
  }

  fadeOut(name, fadeSec = 2.0) {
    const t = this.tracks.get(name);
    if (!t || !this.ctx) return;
    this._fadeGain(t.gain, 0.0001, fadeSec);
  }

  fadeOutAll(fadeSec = 1.5) {
    for (const name of this.tracks.keys()) this.fadeOut(name, fadeSec);
  }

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
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;
      src.connect(lp);
      lp.connect(destGain);
      src.start();
      return src;
    }
    if (name === 'spring' || name === 'mosque') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = name === 'spring' ? 220 : 174.61;
      const g = this.ctx.createGain();
      g.gain.value = 0.08;
      osc.connect(g);
      g.connect(destGain);
      osc.start();
      return osc;
    }
    return null;
  }

  playThunder() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3.2, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 1.1));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.65, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    src.connect(lp); lp.connect(gain); gain.connect(this.master);
    src.start(now);
  }

  playClockTick(volume = 0.25) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.03);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain); gain.connect(this.master);
    osc.start(now); osc.stop(now + 0.06);
  }

  playHeartbeat(volume = 0.5) {
    if (!this.ctx) return;
    const pulse = (offset, freq, amp) => {
      const now = this.ctx.currentTime + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain); gain.connect(this.master);
      osc.start(now); osc.stop(now + 0.24);
    };
    pulse(0, 74, volume);
    pulse(0.24, 62, volume * 0.72);
  }

  playChainClink(intensity = 0.4) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2800 + Math.random() * 900, now);
    gain.gain.setValueAtTime(0.045 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    osc.connect(gain); gain.connect(this.master);
    osc.start(now); osc.stop(now + 0.1);
  }

  playChime(volume = 0.25) {
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.45, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);
      osc.connect(gain); gain.connect(this.master);
      osc.start(now); osc.stop(now + 2.3);
    });
  }

  dispose() {
    this.tracks.forEach(t => {
      try { t.src.stop?.(); } catch {}
    });
    this.tracks.clear();
    try { this.ctx?.close?.(); } catch {}
  }
}