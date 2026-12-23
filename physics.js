import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Procedural fabric texture (dark rain-soaked tattered canvas + frayed holes)
// ---------------------------------------------------------------------------
function createTatteredClothTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  // Rain-soaked heavy charcoal/umber canvas base
  const bg = cctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#1e2228');
  bg.addColorStop(0.55, '#2b2d31');
  bg.addColorStop(1, '#121417');
  cctx.fillStyle = bg;
  cctx.fillRect(0, 0, size, size);

  // Subtle woven warp & weft fabric threads
  for (let i = 0; i < size; i += 3) {
    cctx.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    cctx.fillRect(i, 0, 1, size);
    cctx.fillRect(0, i, size, 1);
  }

  // Wet grime streaks & darker bottom soaked edge
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 10 + Math.random() * 44;
    const h = 40 + Math.random() * 160;
    const g = cctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(8,10,14,0)');
    g.addColorStop(0.5, 'rgba(8,10,14,0.28)');
    g.addColorStop(1, 'rgba(8,10,14,0)');
    cctx.fillStyle = g;
    cctx.fillRect(x, y, w, h);
  }

  // Alpha mask for ripped slashes, frayed holes, and shredded bottom edge
  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = size;
  alphaCanvas.height = size;
  const actx = alphaCanvas.getContext('2d');
  actx.fillStyle = '#ffffff';
  actx.fillRect(0, 0, size, size);

  actx.fillStyle = '#000000';
  // Deep vertical storm tears along the bottom third
  const tears = [
    { x: 96, w: 22, len: 220 },
    { x: 215, w: 30, len: 270 },
    { x: 342, w: 26, len: 205 },
    { x: 432, w: 20, len: 250 },
  ];
  for (const t of tears) {
    actx.beginPath();
    actx.moveTo(t.x - t.w, size);
    actx.lineTo(t.x - t.w * 0.35 + (Math.random() - 0.5) * 14, size - t.len * 0.6);
    actx.lineTo(t.x + (Math.random() - 0.5) * 8, size - t.len);
    actx.lineTo(t.x + t.w * 0.45 + (Math.random() - 0.5) * 14, size - t.len * 0.5);
    actx.lineTo(t.x + t.w, size);
    actx.closePath();
    actx.fill();
  }

  // Ragged shredded bottom silhouette
  actx.beginPath();
  actx.moveTo(0, size);
  for (let x = 0; x <= size; x += 6) {
    const jag = 18 + Math.abs(Math.sin(x * 0.047) * 58) + Math.abs(Math.cos(x * 0.13) * 32) + Math.random() * 24;
    actx.lineTo(x, size - jag);
  }
  actx.lineTo(size, size);
  actx.closePath();
  actx.fill();

  // Scattered small torn holes in the cloth body
  for (let i = 0; i < 16; i++) {
    const hx = 40 + Math.random() * (size - 80);
    const hy = 110 + Math.random() * 280;
    actx.beginPath();
    actx.ellipse(hx, hy, 3 + Math.random() * 8, 6 + Math.random() * 22, (Math.random() - 0.5) * 0.5, 0, Math.PI * 2);
    actx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.anisotropy = 4;

  // Normal-like bump map from weave
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const bright = ((x + y) / 4) % 2 === 0 ? 185 : 75;
      bctx.fillStyle = `rgb(${bright},${bright},${bright})`;
      bctx.fillRect(x, y, 2, 2);
    }
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 5);

  return { map, alphaMap, bumpMap };
}

// ---------------------------------------------------------------------------
// High-resolution rain-soaked Torn Cloth with exaggerated storm wind physics
// ---------------------------------------------------------------------------
export class TornCloth {
  constructor({ cols = 22, rows = 26, width = 2.1, height = 2.75 } = {}) {
    this.cols = cols;
    this.rows = rows;
    this.width = width;
    this.height = height;
    const count = cols * rows;

    this.pos = new Float32Array(count * 3);
    this.prev = new Float32Array(count * 3);
    this.uvs = new Float32Array(count * 2);
    this.pinned = new Uint8Array(count);
    this.constraints = [];

    const dx = width / (cols - 1);
    const dy = height / (rows - 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = (c - (cols - 1) * 0.5) * dx;
        const y = -r * dy;
        // Tiny initial wrinkle so wind catches immediately
        const z = Math.sin(c * 0.9 + r * 0.4) * 0.04;
        this.pos[i * 3] = x;
        this.pos[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = z;
        this.prev[i * 3] = x;
        this.prev[i * 3 + 1] = y;
        this.prev[i * 3 + 2] = z;
        this.uvs[i * 2] = c / (cols - 1);
        this.uvs[i * 2 + 1] = 1 - r / (rows - 1);

        // Pin only a few top anchor points so corners whip dramatically
        if (r === 0 && (c === 0 || c === 6 || c === 11 || c === 15 || c === cols - 1)) {
          this.pinned[i] = 1;
        }
      }
    }

    const addConstraint = (a, b, stiffness = 1) => {
      const rest = Math.hypot(
        this.pos[b * 3] - this.pos[a * 3],
        this.pos[b * 3 + 1] - this.pos[a * 3 + 1],
        this.pos[b * 3 + 2] - this.pos[a * 3 + 2]
      );
      this.constraints.push({ a, b, rest, stiffness });
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1) addConstraint(i, i + 1, 0.98);
        if (r < rows - 1) addConstraint(i, i + cols, 0.98);
        if (c < cols - 1 && r < rows - 1) {
          addConstraint(i, i + cols + 1, 0.55);
          addConstraint(i + 1, i + cols, 0.55);
        }
        // Bending constraints keep billowing folds natural instead of crumpling
        if (c < cols - 2) addConstraint(i, i + 2, 0.25);
        if (r < rows - 2) addConstraint(i, i + cols * 2, 0.25);
      }
    }

    const indices = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setIndex(indices);
    this.geometry.computeVertexNormals();

    this.textures = createTatteredClothTextures();
    this.material = new THREE.MeshStandardMaterial({
      map: this.textures.map,
      alphaMap: this.textures.alphaMap,
      bumpMap: this.textures.bumpMap,
      bumpScale: 0.025,
      alphaTest: 0.42, // Sharp realistic torn fabric edges
      roughness: 0.48, // Wet cloth catches lightning & sky sheen
      metalness: 0.14,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 22;

    // Optional weathered steel bar supporting the pinned top edge
    this.rodGeo = new THREE.CylinderGeometry(0.022, 0.022, width + 0.18, 10);
    this.rodGeo.rotateZ(Math.PI / 2);
    this.rodMat = new THREE.MeshStandardMaterial({ color: 0x262a30, metalness: 0.85, roughness: 0.35 });
    this.rod = new THREE.Mesh(this.rodGeo, this.rodMat);
    this.rod.position.set(0, 0.02, 0);
    this.mesh.add(this.rod);

    this._normalTick = 0;
  }

  update(dt, time, windVec) {
    const safeDt = Math.min(Math.max(dt, 0.002), 0.028);
    const dtSq = safeDt * safeDt;
    const damping = 0.962;
    const count = this.cols * this.rows;

    // Dramatic exaggerated storm gusts with violent whip peaks
    const baseGust = 0.85 + 0.72 * Math.sin(time * 1.45) + 0.48 * Math.sin(time * 3.7 + 1.1);
    const surge = Math.pow(Math.max(0, Math.sin(time * 0.62 - 0.3)), 4.0) * 2.8;
    const totalGust = baseGust + surge;

    const wx = windVec.x * totalGust * 1.95;
    const wy = windVec.y * totalGust;
    const wz = windVec.z * totalGust * 2.65;

    const normAttr = this.geometry.attributes.normal;

    for (let i = 0; i < count; i++) {
      if (this.pinned[i]) continue;
      const i3 = i * 3;
      const r = Math.floor(i / this.cols);
      const c = i % this.cols;
      const vWeight = 0.3 + (r / (this.rows - 1)) * 1.5; // Bottom whips hardest!

      const x = this.pos[i3], y = this.pos[i3 + 1], z = this.pos[i3 + 2];
      const vx = (x - this.prev[i3]) * damping;
      const vy = (y - this.prev[i3 + 1]) * damping;
      const vz = (z - this.prev[i3 + 2]) * damping;
      this.prev[i3] = x;
      this.prev[i3 + 1] = y;
      this.prev[i3 + 2] = z;

      // Traveling sinusoidal wave turbulence across the fabric
      const waveA = Math.sin(time * 9.5 - c * 0.72 - r * 0.45) * 14.5 * vWeight;
      const waveB = Math.cos(time * 15.2 + r * 0.85 - c * 0.42) * 8.2 * vWeight;
      const edgeSnap = (c < 3 || c > this.cols - 4) ? Math.sin(time * 22.0 + r * 1.1) * 11.0 : 0;

      // Aerodynamic normal push so wind inflates and billows folds realistically
      const nx = normAttr.array[i3];
      const ny = normAttr.array[i3 + 1];
      const nz = normAttr.array[i3 + 2];
      const aero = Math.abs(nx * wx + ny * wy + nz * wz) * 0.32;

      const fx = wx * vWeight + waveA * 0.42 + edgeSnap * 0.55 + nx * aero;
      const fy = -8.6 + wy * 0.45 + Math.abs(waveB) * 0.25 + surge * 2.2 * vWeight;
      const fz = wz * vWeight + waveA + waveB * 0.65 + edgeSnap + nz * aero;

      this.pos[i3] = x + vx + fx * dtSq;
      this.pos[i3 + 1] = y + vy + fy * dtSq;
      this.pos[i3 + 2] = z + vz + fz * dtSq;
    }

    // 4 solver iterations keep fabric taut & energetic at 72fps
    for (let iter = 0; iter < 4; iter++) {
      for (let k = 0; k < this.constraints.length; k++) {
        const c = this.constraints[k];
        const a3 = c.a * 3, b3 = c.b * 3;
        const dx = this.pos[b3] - this.pos[a3];
        const dy = this.pos[b3 + 1] - this.pos[a3 + 1];
        const dz = this.pos[b3 + 2] - this.pos[a3 + 2];
        const dist = Math.hypot(dx, dy, dz) || 0.0001;
        const diff = ((dist - c.rest) / dist) * c.stiffness;
        const pinA = this.pinned[c.a];
        const pinB = this.pinned[c.b];
        if (!pinA && !pinB) {
          this.pos[a3] += dx * diff * 0.5;
          this.pos[a3 + 1] += dy * diff * 0.5;
          this.pos[a3 + 2] += dz * diff * 0.5;
          this.pos[b3] -= dx * diff * 0.5;
          this.pos[b3 + 1] -= dy * diff * 0.5;
          this.pos[b3 + 2] -= dz * diff * 0.5;
        } else if (!pinA && pinB) {
          this.pos[a3] += dx * diff;
          this.pos[a3 + 1] += dy * diff;
          this.pos[a3 + 2] += dz * diff;
        } else if (pinA && !pinB) {
          this.pos[b3] -= dx * diff;
          this.pos[b3 + 1] -= dy * diff;
          this.pos[b3 + 2] -= dz * diff;
        }
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    if (++this._normalTick % 2 === 0) this.geometry.computeVertexNormals();
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.textures.map.dispose();
    this.textures.alphaMap.dispose();
    this.textures.bumpMap.dispose();
    this.rodGeo.dispose();
    this.rodMat.dispose();
  }
}

// ---------------------------------------------------------------------------
// Realistic Wind-Blown Flying Papers (crumpled damp pages tumbling in storm)
// ---------------------------------------------------------------------------
function createPaperTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  // Aged damp paper tone
  const g = ctx.createLinearGradient(0, 0, 256, 320);
  g.addColorStop(0, '#c8c0b0');
  g.addColorStop(0.5, '#b7ae9c');
  g.addColorStop(1, '#938b7d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 320);

  // Subtle printed newspaper/letter lines
  ctx.fillStyle = 'rgba(42, 38, 34, 0.55)';
  ctx.fillRect(22, 24, 212, 14);
  for (let y = 56; y < 292; y += 13) {
    const w = 130 + Math.sin(y * 0.4) * 62;
    ctx.fillStyle = 'rgba(48, 44, 40, 0.36)';
    ctx.fillRect(22, y, w, 4);
  }
  // Rain blotches
  for (let i = 0; i < 8; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 320;
    const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, 28 + Math.random() * 24);
    rg.addColorStop(0, 'rgba(30, 32, 36, 0.25)');
    rg.addColorStop(1, 'rgba(30, 32, 36, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(rx, ry, 52, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FlyingPapers {
  constructor(count = 36) {
    this.count = count;
    // Subdivided sheet bent into an organic crumpled wave
    this.geometry = new THREE.PlaneGeometry(0.24, 0.31, 5, 6);
    const pos = this.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      pos.setZ(i, Math.sin(px * 18.0) * 0.022 + Math.cos(py * 12.0) * 0.018);
    }
    this.geometry.computeVertexNormals();

    this.texture = createPaperTexture();
    this.material = new THREE.MeshStandardMaterial({
      map: this.texture,
      roughness: 0.58,
      metalness: 0.06,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 21;

    this.positions = [];
    this.velocities = [];
    this.rotations = [];
    this.angVels = [];
    this.phases = [];
    this._dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      this.positions.push(new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        0.2 + Math.random() * 4.4,
        -0.4 - Math.random() * 9.5
      ));
      this.velocities.push(new THREE.Vector3(
        2.5 + Math.random() * 3.8,
        (Math.random() - 0.4) * 1.4,
        (Math.random() - 0.5) * 1.8
      ));
      this.rotations.push(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      this.angVels.push(new THREE.Vector3(
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 4.2
      ));
      this.phases.push(Math.random() * Math.PI * 2);
    }
  }

  setIntensity(a) {
    const v = THREE.MathUtils.clamp(a, 0, 1);
    this.material.opacity = v * 0.92;
    this.mesh.visible = v > 0.01;
  }

  update(dt, time, windVec, frozen = false) {
    if (!this.mesh.visible) return;
    const safeDt = Math.min(dt, 0.04);
    for (let i = 0; i < this.count; i++) {
      const p = this.positions[i];
      if (!frozen) {
        const v = this.velocities[i];
        const r = this.rotations[i];
        const av = this.angVels[i];
        const ph = this.phases[i];

        const swirlY = Math.sin(time * 2.6 + ph) * 1.6 + Math.cos(time * 5.1 + p.x) * 0.65;
        const swirlZ = Math.cos(time * 1.8 + ph * 1.4) * 1.1;

        p.x += (v.x + windVec.x * 1.15) * safeDt;
        p.y += (swirlY + windVec.y * 0.25) * safeDt;
        p.z += (v.z + windVec.z * 0.65 + swirlZ) * safeDt;

        // Bounce softly off wet floor without disappearing
        if (p.y < 0.08) {
          p.y = 0.08;
          p.x += windVec.x * safeDt * 0.8;
        }
        if (p.y > 5.0) p.y = 4.9;

        // Respawn upwind once blown off screen
        if (p.x > 8.5) {
          p.set(-8.5 - Math.random() * 2, 0.25 + Math.random() * 3.8, -0.6 - Math.random() * 9.0);
        } else if (p.x < -10.5) {
          p.x = 8.2;
        }

        r.x += av.x * safeDt;
        r.y += av.y * safeDt;
        r.z += av.z * safeDt;
      }

      this._dummy.position.copy(p);
      this._dummy.rotation.copy(this.rotations[i]);
      const sc = 0.78 + Math.sin(this.phases[i]) * 0.28;
      this._dummy.scale.setScalar(sc);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}

// ---------------------------------------------------------------------------
// Verlet broken metallic wrist chain
// ---------------------------------------------------------------------------
export class VerletChain {
  constructor({ segments = 10, segmentLength = 0.034, gravity = -9.81, damping = 0.962 } = {}) {
    this.segments = segments;
    this.segmentLength = segmentLength;
    this.gravity = gravity;
    this.damping = damping;
    this.positions = [];
    this.prevPositions = [];
    this.velocities = [];
    this.shattered = false;
    this.clinkIntensity = 0;
    this._lastAnchor = new THREE.Vector3();
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._delta = new THREE.Vector3();
    this._wind = new THREE.Vector3();
    this.reset(new THREE.Vector3(0, 1.2, -0.3));
  }

  reset(anchorPos) {
    this.shattered = false;
    this.clinkIntensity = 0;
    this._lastAnchor.copy(anchorPos);
    this.positions.length = 0;
    this.prevPositions.length = 0;
    this.velocities.length = 0;
    for (let i = 0; i < this.segments; i++) {
      const p = new THREE.Vector3(anchorPos.x, anchorPos.y - i * this.segmentLength, anchorPos.z);
      this.positions.push(p);
      this.prevPositions.push(p.clone());
      this.velocities.push(new THREE.Vector3());
    }
  }

  update(dt, anchorPos, windVec = null) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.033);
    const dtSq = safeDt * safeDt;

    if (this.shattered) {
      for (let i = 0; i < this.segments; i++) {
        this.positions[i].addScaledVector(this.velocities[i], safeDt);
        this.velocities[i].y += 0.35 * safeDt;
        this.velocities[i].multiplyScalar(0.985);
      }
      this.clinkIntensity *= 0.85;
      return;
    }

    const anchorSpeed = this._tmpA.subVectors(anchorPos, this._lastAnchor).length() / safeDt;
    this._lastAnchor.copy(anchorPos);
    const targetClink = THREE.MathUtils.clamp((anchorSpeed - 0.52) * 0.45, 0, 1);
    this.clinkIntensity = THREE.MathUtils.lerp(this.clinkIntensity, targetClink, 0.22);

    this.positions[0].copy(anchorPos);
    this.prevPositions[0].copy(anchorPos);
    if (windVec) this._wind.copy(windVec);
    else this._wind.set(0, 0, 0);

    for (let i = 1; i < this.segments; i++) {
      const cur = this.positions[i];
      const prev = this.prevPositions[i];
      const vx = (cur.x - prev.x) * this.damping;
      const vy = (cur.y - prev.y) * this.damping;
      const vz = (cur.z - prev.z) * this.damping;
      prev.copy(cur);
      const sway = (i / this.segments) * 1.9;
      cur.x += vx + this._wind.x * sway * dtSq;
      cur.y += vy + (this.gravity + this._wind.y * 0.45) * dtSq;
      cur.z += vz + this._wind.z * sway * dtSq;
    }

    for (let iter = 0; iter < 6; iter++) {
      this.positions[0].copy(anchorPos);
      for (let i = 0; i < this.segments - 1; i++) {
        const a = this.positions[i];
        const b = this.positions[i + 1];
        this._delta.subVectors(b, a);
        const dist = this._delta.length() || 0.0001;
        const diff = (dist - this.segmentLength) / dist;
        if (i === 0) b.addScaledVector(this._delta, -diff);
        else {
          a.addScaledVector(this._delta, diff * 0.5);
          b.addScaledVector(this._delta, -diff * 0.5);
        }
      }
    }
  }

  shatter(origin = null) {
    this.shattered = true;
    for (let i = 0; i < this.segments; i++) {
      const dir = origin
        ? this._tmpB.subVectors(this.positions[i], origin).normalize()
        : new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      this.velocities[i].set(
        dir.x * (0.45 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.3,
        0.6 + Math.random() * 1.2,
        dir.z * (0.45 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.3
      );
    }
  }

  getPoints() { return this.positions; }
  getClinkIntensity() { return this.clinkIntensity; }
}

// ---------------------------------------------------------------------------
// Realistic velvety Rose Petals reacting to hands (Scene 2)
// ---------------------------------------------------------------------------
export class PetalSystem {
  constructor(count = 260) {
    this.count = count;
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.024);
    shape.bezierCurveTo(0.032, -0.016, 0.034, 0.022, 0, 0.036);
    shape.bezierCurveTo(-0.034, 0.022, -0.032, -0.016, 0, -0.024);
    const geom = new THREE.ShapeGeometry(shape, 6);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      pos.setZ(i, px * px * 5.5 - py * py * 2.2);
    }
    geom.computeVertexNormals();

    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
      emissive: 0x42101e,
      emissiveIntensity: 0.22,
    });

    this.mesh = new THREE.InstancedMesh(geom, this.material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;

    this.positions = [];
    this.velocities = [];
    this.rotations = [];
    this.phases = [];
    this._dummy = new THREE.Object3D();
    this._diff = new THREE.Vector3();

    const palette = [
      new THREE.Color(0xc93b5a),
      new THREE.Color(0xe66785),
      new THREE.Color(0xf7b2c1),
      new THREE.Color(0xa6263f),
      new THREE.Color(0xffd6cc),
    ];

    for (let i = 0; i < count; i++) {
      this.positions.push(new THREE.Vector3((Math.random() - 0.5) * 9, 0.4 + Math.random() * 4.6, (Math.random() - 0.5) * 9));
      this.velocities.push(new THREE.Vector3((Math.random() - 0.5) * 0.25, -0.22 - Math.random() * 0.3, (Math.random() - 0.5) * 0.25));
      this.rotations.push(new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI));
      this.phases.push(Math.random() * Math.PI * 2);
      this.mesh.setColorAt(i, palette[i % palette.length]);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.melting = false;
  }

  setOpacity(a) {
    this.material.opacity = THREE.MathUtils.clamp(a, 0, 1);
    this.mesh.visible = a > 0.01;
  }

  update(dt, time, handPositions = []) {
    if (!this.mesh.visible) return;
    const safeDt = Math.min(dt, 0.04);
    for (let i = 0; i < this.count; i++) {
      const p = this.positions[i];
      const v = this.velocities[i];
      const r = this.rotations[i];
      const ph = this.phases[i];

      const swirlX = Math.sin(time * 0.95 + ph) * 0.42;
      const swirlZ = Math.cos(time * 0.72 + ph * 1.3) * 0.42;

      if (this.melting) {
        v.y -= 2.8 * safeDt;
      } else {
        v.x = THREE.MathUtils.lerp(v.x, swirlX, 0.05);
        v.z = THREE.MathUtils.lerp(v.z, swirlZ, 0.05);
        v.y = THREE.MathUtils.lerp(v.y, -0.28 - Math.sin(time * 1.6 + ph) * 0.12, 0.06);
      }

      for (let h = 0; h < handPositions.length; h++) {
        this._diff.subVectors(p, handPositions[h]);
        const dSq = this._diff.lengthSq();
        if (dSq < 0.2 && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          v.addScaledVector(this._diff.divideScalar(d), (0.45 - d) * 6.0 * safeDt);
          v.y += 0.45 * safeDt;
        }
      }

      p.addScaledVector(v, safeDt);
      r.x += (1.15 + Math.sin(ph) * 0.6) * safeDt;
      r.y += (0.85 + Math.cos(ph) * 0.45) * safeDt;
      r.z += 0.65 * safeDt;

      if (!this.melting && p.y < 0.04) {
        p.set((Math.random() - 0.5) * 8.5, 4.3 + Math.random() * 1.4, (Math.random() - 0.5) * 8.5);
        v.set(0, -0.26, 0);
      }

      this._dummy.position.copy(p);
      this._dummy.rotation.copy(r);
      const s = 0.8 + 0.45 * Math.sin(ph);
      this._dummy.scale.set(s, this.melting ? s * 2.6 : s, s);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}