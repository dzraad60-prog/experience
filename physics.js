import * as THREE from 'three';

function createTatteredClothTextures() {
  const size = 512;
  const cc = document.createElement('canvas');
  cc.width = size; cc.height = size;
  const ctx = cc.getContext('2d');

  // Rain-soaked heavy weathered canvas
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#2a2e34');
  bg.addColorStop(0.55, '#1f2328');
  bg.addColorStop(1, '#101215');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven fabric fibers
  for (let i = 0; i < size; i += 3) {
    ctx.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  // Water streaks & faded stripe detail
  ctx.fillStyle = 'rgba(130, 42, 42, 0.24)';
  ctx.fillRect(0, 82, size, 28);
  ctx.fillRect(0, 126, size, 10);
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const h = 45 + Math.random() * 140;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(5,7,10,0)');
    g.addColorStop(0.5, 'rgba(5,7,10,0.34)');
    g.addColorStop(1, 'rgba(5,7,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 8 + Math.random() * 28, h);
  }

  // Alpha mask for realistic frayed tears
  const ac = document.createElement('canvas');
  ac.width = size; ac.height = size;
  const actx = ac.getContext('2d');
  actx.fillStyle = '#fff';
  actx.fillRect(0, 0, size, size);
  actx.fillStyle = '#000';

  for (const t of [
    { x: 118, w: 22, len: 210 },
    { x: 262, w: 30, len: 255 },
    { x: 396, w: 24, len: 195 },
  ]) {
    actx.beginPath();
    actx.moveTo(t.x - t.w, size);
    actx.lineTo(t.x - t.w * 0.3 + (Math.random() - 0.5) * 12, size - t.len * 0.6);
    actx.lineTo(t.x, size - t.len);
    actx.lineTo(t.x + t.w * 0.4 + (Math.random() - 0.5) * 12, size - t.len * 0.5);
    actx.lineTo(t.x + t.w, size);
    actx.closePath();
    actx.fill();
  }

  actx.beginPath();
  actx.moveTo(0, size);
  for (let x = 0; x <= size; x += 6) {
    const jag = 18 + Math.abs(Math.sin(x * 0.05) * 52) + Math.abs(Math.cos(x * 0.14) * 28) + Math.random() * 20;
    actx.lineTo(x, size - jag);
  }
  actx.lineTo(size, size);
  actx.closePath();
  actx.fill();

  for (let i = 0; i < 12; i++) {
    actx.beginPath();
    actx.ellipse(45 + Math.random() * (size - 90), 110 + Math.random() * 260, 3 + Math.random() * 7, 7 + Math.random() * 18, (Math.random() - 0.5) * 0.5, 0, Math.PI * 2);
    actx.fill();
  }

  const map = new THREE.CanvasTexture(cc);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const alphaMap = new THREE.CanvasTexture(ac);
  alphaMap.anisotropy = 4;

  const bc = document.createElement('canvas');
  bc.width = 256; bc.height = 256;
  const bctx = bc.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const v = ((x + y) / 4) % 2 === 0 ? 185 : 75;
      bctx.fillStyle = `rgb(${v},${v},${v})`;
      bctx.fillRect(x, y, 2, 2);
    }
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 4);

  return { map, alphaMap, bumpMap };
}

/**
 * Smaller realistic storm banner bolted to a GROUNDED weathered steel pole
 * with bracket arm, metal grommets, base flange, and concrete footing block.
 * Place `group.position.set(x, 0, z)` so the pole always sits solidly on the floor!
 */
export class TornCloth {
  constructor({ cols = 18, rows = 22, width = 1.05, height = 1.38, poleHeight = 2.65 } = {}) {
    this.cols = cols;
    this.rows = rows;
    this.width = width;
    this.height = height;
    this.poleHeight = poleHeight;

    // Grounded parent group (y = 0 is the wet asphalt ground!)
    this.group = new THREE.Group();
    this.group.renderOrder = 22;

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x2d3138, metalness: 0.86, roughness: 0.42,
    });
    const rustMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c25, metalness: 0.65, roughness: 0.68,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x2a2d32, roughness: 0.94, metalness: 0.04,
    });

    // Concrete footing block seated on the floor
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 12), concreteMat);
    footing.position.y = 0.07;

    // Bolted steel base collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.1, 12), rustMat);
    collar.position.y = 0.17;

    // Vertical grounded steel pole
    const poleX = -(width * 0.5 + 0.08);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, poleHeight, 14), steelMat);
    pole.position.set(poleX, poleHeight * 0.5, 0);

    // Finial top cap
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), rustMat);
    cap.position.set(poleX, poleHeight + 0.02, 0);

    // Top horizontal crossbar bracket holding the hanging cloth
    const armY = poleHeight - 0.12;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, width + 0.18, 10), steelMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-0.02, armY, 0);

    // Diagonal brace strut from pole to crossbar
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), rustMat);
    brace.position.set(poleX + 0.14, armY - 0.14, 0);
    brace.rotation.z = -Math.PI / 4;

    // Lower pole ring clamping left edge slightly? No, free whipping bottom is more dramatic!
    const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.01, 6, 12), rustMat);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.set(poleX, armY, 0);

    this.group.add(footing, collar, pole, cap, arm, brace, clamp);
    footing.position.x = poleX;
    collar.position.x = poleX;

    // Subtle metallic tie-rings along the top bar
    this.ringGeo = new THREE.TorusGeometry(0.026, 0.005, 6, 10);
    for (const rx of [-width * 0.48, -width * 0.16, width * 0.16, width * 0.48]) {
      const ring = new THREE.Mesh(this.ringGeo, rustMat);
      ring.position.set(rx, armY, 0);
      this.group.add(ring);
    }

    // Cloth simulation grid anchored precisely to the crossbar at y = armY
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
        const z = Math.sin(c * 0.8 + r * 0.4) * 0.03;
        this.pos[i * 3] = x;
        this.pos[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = z;
        this.prev[i * 3] = x;
        this.prev[i * 3 + 1] = y;
        this.prev[i * 3 + 2] = z;
        this.uvs[i * 2] = c / (cols - 1);
        this.uvs[i * 2 + 1] = 1 - r / (rows - 1);

        if (r === 0 && (c === 0 || c === 6 || c === 11 || c === cols - 1)) {
          this.pinned[i] = 1;
        }
      }
    }

    const addC = (a, b, s = 1) => {
      const rest = Math.hypot(
        this.pos[b * 3] - this.pos[a * 3],
        this.pos[b * 3 + 1] - this.pos[a * 3 + 1],
        this.pos[b * 3 + 2] - this.pos[a * 3 + 2]
      );
      this.constraints.push({ a, b, rest, stiffness: s });
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1) addC(i, i + 1, 0.98);
        if (r < rows - 1) addC(i, i + cols, 0.98);
        if (c < cols - 1 && r < rows - 1) { addC(i, i + cols + 1, 0.55); addC(i + 1, i + cols, 0.55); }
        if (c < cols - 2) addC(i, i + 2, 0.25);
        if (r < rows - 2) addC(i, i + cols * 2, 0.25);
      }
    }

    const indices = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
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
      alphaTest: 0.42,
      roughness: 0.46,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });

    this.clothMesh = new THREE.Mesh(this.geometry, this.material);
    this.clothMesh.position.set(0, armY - 0.02, 0);
    this.clothMesh.frustumCulled = false;
    this.clothMesh.renderOrder = 22;
    this.group.add(this.clothMesh);

    // Keep alias .mesh pointing to the grounded whole assembly so positioning never floats
    this.mesh = this.group;
    this._mats = [steelMat, rustMat, concreteMat];
    this._geos = [footing.geometry, collar.geometry, pole.geometry, cap.geometry, arm.geometry, brace.geometry, clamp.geometry, this.ringGeo];
    this._normalTick = 0;
  }

  update(dt, time, windVec) {
    const safeDt = Math.min(Math.max(dt, 0.002), 0.028);
    const dtSq = safeDt * safeDt;
    const damping = 0.962;
    const count = this.cols * this.rows;

    const baseGust = 0.9 + 0.72 * Math.sin(time * 1.5) + 0.48 * Math.sin(time * 3.8 + 1.1);
    const surge = Math.pow(Math.max(0, Math.sin(time * 0.65 - 0.3)), 4.0) * 3.0;
    const g = baseGust + surge;
    const wx = windVec.x * g * 1.9;
    const wy = windVec.y * g;
    const wz = windVec.z * g * 2.7;
    const normAttr = this.geometry.attributes.normal;

    for (let i = 0; i < count; i++) {
      if (this.pinned[i]) continue;
      const i3 = i * 3;
      const r = Math.floor(i / this.cols);
      const c = i % this.cols;
      const vW = 0.25 + (r / (this.rows - 1)) * 1.55;

      const x = this.pos[i3], y = this.pos[i3 + 1], z = this.pos[i3 + 2];
      const vx = (x - this.prev[i3]) * damping;
      const vy = (y - this.prev[i3 + 1]) * damping;
      const vz = (z - this.prev[i3 + 2]) * damping;
      this.prev[i3] = x; this.prev[i3 + 1] = y; this.prev[i3 + 2] = z;

      const waveA = Math.sin(time * 10.2 - c * 0.72 - r * 0.45) * 15.0 * vW;
      const waveB = Math.cos(time * 16.0 + r * 0.85 - c * 0.42) * 8.5 * vW;
      const nx = normAttr.array[i3], ny = normAttr.array[i3 + 1], nz = normAttr.array[i3 + 2];
      const aero = Math.abs(nx * wx + ny * wy + nz * wz) * 0.34;

      this.pos[i3] = x + vx + (wx * vW + waveA * 0.45 + nx * aero) * dtSq;
      this.pos[i3 + 1] = y + vy + (-8.8 + wy * 0.4 + Math.abs(waveB) * 0.25 + surge * 2.0 * vW) * dtSq;
      this.pos[i3 + 2] = z + vz + (wz * vW + waveA + waveB * 0.6 + nz * aero) * dtSq;
    }

    for (let iter = 0; iter < 4; iter++) {
      for (let k = 0; k < this.constraints.length; k++) {
        const c = this.constraints[k];
        const a3 = c.a * 3, b3 = c.b * 3;
        const dx = this.pos[b3] - this.pos[a3];
        const dy = this.pos[b3 + 1] - this.pos[a3 + 1];
        const dz = this.pos[b3 + 2] - this.pos[a3 + 2];
        const dist = Math.hypot(dx, dy, dz) || 0.0001;
        const diff = ((dist - c.rest) / dist) * c.stiffness;
        const pA = this.pinned[c.a], pB = this.pinned[c.b];
        if (!pA && !pB) {
          this.pos[a3] += dx * diff * 0.5; this.pos[a3 + 1] += dy * diff * 0.5; this.pos[a3 + 2] += dz * diff * 0.5;
          this.pos[b3] -= dx * diff * 0.5; this.pos[b3 + 1] -= dy * diff * 0.5; this.pos[b3 + 2] -= dz * diff * 0.5;
        } else if (!pA && pB) {
          this.pos[a3] += dx * diff; this.pos[a3 + 1] += dy * diff; this.pos[a3 + 2] += dz * diff;
        } else if (pA && !pB) {
          this.pos[b3] -= dx * diff; this.pos[b3 + 1] -= dy * diff; this.pos[b3 + 2] -= dz * diff;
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
    this._geos.forEach(g => g.dispose());
    this._mats.forEach(m => m.dispose());
  }
}

// ---------------------------------------------------------------------------
// Realistic Wind-Blown Flying Papers
// ---------------------------------------------------------------------------
function createPaperTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 320;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 320);
  g.addColorStop(0, '#c8c0b0'); g.addColorStop(0.5, '#b7ae9c'); g.addColorStop(1, '#938b7d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = 'rgba(42,38,34,0.55)'; ctx.fillRect(22, 24, 212, 14);
  for (let y = 56; y < 292; y += 13) {
    ctx.fillStyle = 'rgba(48,44,40,0.36)';
    ctx.fillRect(22, y, 130 + Math.sin(y * 0.4) * 62, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FlyingPapers {
  constructor(count = 36) {
    this.count = count;
    this.geometry = new THREE.PlaneGeometry(0.24, 0.31, 5, 6);
    const pos = this.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, Math.sin(pos.getX(i) * 18.0) * 0.022 + Math.cos(pos.getY(i) * 12.0) * 0.018);
    }
    this.geometry.computeVertexNormals();
    this.texture = createPaperTexture();
    this.material = new THREE.MeshStandardMaterial({
      map: this.texture, roughness: 0.56, metalness: 0.06, side: THREE.DoubleSide, transparent: true, opacity: 0.92,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 21;

    this.positions = []; this.velocities = []; this.rotations = []; this.angVels = []; this.phases = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      this.positions.push(new THREE.Vector3((Math.random() - 0.5) * 14, 0.25 + Math.random() * 4.2, -0.5 - Math.random() * 9.0));
      this.velocities.push(new THREE.Vector3(2.8 + Math.random() * 3.8, (Math.random() - 0.4) * 1.4, (Math.random() - 0.5) * 1.6));
      this.rotations.push(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      this.angVels.push(new THREE.Vector3((Math.random() - 0.5) * 5.2, (Math.random() - 0.5) * 5.2, (Math.random() - 0.5) * 4.2));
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
        const v = this.velocities[i], r = this.rotations[i], av = this.angVels[i], ph = this.phases[i];
        p.x += (v.x + windVec.x * 1.15) * safeDt;
        p.y += (Math.sin(time * 2.6 + ph) * 1.6 + Math.cos(time * 5.1 + p.x) * 0.65 + windVec.y * 0.25) * safeDt;
        p.z += (v.z + windVec.z * 0.65 + Math.cos(time * 1.8 + ph * 1.4) * 1.1) * safeDt;
        if (p.y < 0.08) p.y = 0.08;
        if (p.y > 4.9) p.y = 4.8;
        if (p.x > 8.5) p.set(-8.5 - Math.random() * 2, 0.25 + Math.random() * 3.8, -0.6 - Math.random() * 8.5);
        r.x += av.x * safeDt; r.y += av.y * safeDt; r.z += av.z * safeDt;
      }
      this._dummy.position.copy(p);
      this._dummy.rotation.copy(this.rotations[i]);
      this._dummy.scale.setScalar(0.78 + Math.sin(this.phases[i]) * 0.26);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.geometry.dispose(); this.material.dispose(); this.texture.dispose(); }
}

// ---------------------------------------------------------------------------
// Verlet broken metallic wrist chain
// ---------------------------------------------------------------------------
export class VerletChain {
  constructor({ segments = 10, segmentLength = 0.034, gravity = -9.81, damping = 0.962 } = {}) {
    this.segments = segments; this.segmentLength = segmentLength;
    this.gravity = gravity; this.damping = damping;
    this.positions = []; this.prevPositions = []; this.velocities = [];
    this.shattered = false; this.clinkIntensity = 0;
    this._lastAnchor = new THREE.Vector3();
    this._tmpA = new THREE.Vector3(); this._tmpB = new THREE.Vector3();
    this._delta = new THREE.Vector3(); this._wind = new THREE.Vector3();
    this.reset(new THREE.Vector3(0, 1.2, -0.3));
  }

  reset(anchorPos) {
    this.shattered = false; this.clinkIntensity = 0;
    this._lastAnchor.copy(anchorPos);
    this.positions.length = 0; this.prevPositions.length = 0; this.velocities.length = 0;
    for (let i = 0; i < this.segments; i++) {
      const p = new THREE.Vector3(anchorPos.x, anchorPos.y - i * this.segmentLength, anchorPos.z);
      this.positions.push(p); this.prevPositions.push(p.clone()); this.velocities.push(new THREE.Vector3());
    }
  }

  update(dt, anchorPos, windVec = null) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.033), dtSq = safeDt * safeDt;
    if (this.shattered) {
      for (let i = 0; i < this.segments; i++) {
        this.positions[i].addScaledVector(this.velocities[i], safeDt);
        this.velocities[i].y += 0.35 * safeDt;
        this.velocities[i].multiplyScalar(0.985);
      }
      this.clinkIntensity *= 0.85; return;
    }
    const anchorSpeed = this._tmpA.subVectors(anchorPos, this._lastAnchor).length() / safeDt;
    this._lastAnchor.copy(anchorPos);
    this.clinkIntensity = THREE.MathUtils.lerp(this.clinkIntensity, THREE.MathUtils.clamp((anchorSpeed - 0.52) * 0.45, 0, 1), 0.22);

    this.positions[0].copy(anchorPos); this.prevPositions[0].copy(anchorPos);
    if (windVec) this._wind.copy(windVec); else this._wind.set(0, 0, 0);

    for (let i = 1; i < this.segments; i++) {
      const cur = this.positions[i], prev = this.prevPositions[i];
      const vx = (cur.x - prev.x) * this.damping, vy = (cur.y - prev.y) * this.damping, vz = (cur.z - prev.z) * this.damping;
      prev.copy(cur);
      const sway = (i / this.segments) * 1.9;
      cur.x += vx + this._wind.x * sway * dtSq;
      cur.y += vy + (this.gravity + this._wind.y * 0.45) * dtSq;
      cur.z += vz + this._wind.z * sway * dtSq;
    }

    for (let iter = 0; iter < 6; iter++) {
      this.positions[0].copy(anchorPos);
      for (let i = 0; i < this.segments - 1; i++) {
        const a = this.positions[i], b = this.positions[i + 1];
        this._delta.subVectors(b, a);
        const dist = this._delta.length() || 0.0001;
        const diff = (dist - this.segmentLength) / dist;
        if (i === 0) b.addScaledVector(this._delta, -diff);
        else { a.addScaledVector(this._delta, diff * 0.5); b.addScaledVector(this._delta, -diff * 0.5); }
      }
    }
  }

  shatter(origin = null) {
    this.shattered = true;
    for (let i = 0; i < this.segments; i++) {
      const dir = origin ? this._tmpB.subVectors(this.positions[i], origin).normalize() : new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      this.velocities[i].set(dir.x * (0.45 + Math.random() * 0.9), 0.6 + Math.random() * 1.2, dir.z * (0.45 + Math.random() * 0.9));
    }
  }

  getPoints() { return this.positions; }
  getClinkIntensity() { return this.clinkIntensity; }
}

// ---------------------------------------------------------------------------
// Velvety Rose Petals (Scene 2)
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
      pos.setZ(i, pos.getX(i) * pos.getX(i) * 5.5 - pos.getY(i) * pos.getY(i) * 2.2);
    }
    geom.computeVertexNormals();

    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.78, side: THREE.DoubleSide,
      transparent: true, opacity: 0.94, emissive: 0x42101e, emissiveIntensity: 0.22,
    });
    this.mesh = new THREE.InstancedMesh(geom, this.material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;

    this.positions = []; this.velocities = []; this.rotations = []; this.phases = [];
    this._dummy = new THREE.Object3D(); this._diff = new THREE.Vector3();
    const palette = [0xc93b5a, 0xe66785, 0xf7b2c1, 0xa6263f, 0xffd6cc].map(h => new THREE.Color(h));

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
      const p = this.positions[i], v = this.velocities[i], r = this.rotations[i], ph = this.phases[i];
      if (this.melting) v.y -= 2.8 * safeDt;
      else {
        v.x = THREE.MathUtils.lerp(v.x, Math.sin(time * 0.95 + ph) * 0.42, 0.05);
        v.z = THREE.MathUtils.lerp(v.z, Math.cos(time * 0.72 + ph * 1.3) * 0.42, 0.05);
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

  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}