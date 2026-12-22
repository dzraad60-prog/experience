import * as THREE from 'three';

/**
 * Verlet particle chain for the broken metallic wrist chain.
 * Supports smooth hand-velocity impulses, soft clink detection,
 * and shattering into rising golden light particles.
 */
export class VerletChain {
  constructor({ segments = 9, segmentLength = 0.036, gravity = -9.81, damping = 0.965 } = {}) {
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
      // Drifting upwards slowly if still queried
      for (let i = 0; i < this.segments; i++) {
        this.positions[i].addScaledVector(this.velocities[i], safeDt);
        this.velocities[i].y += 0.35 * safeDt;
        this.velocities[i].multiplyScalar(0.985);
      }
      this.clinkIntensity *= 0.85;
      return;
    }

    // Measure anchor acceleration for subtle metallic clink audio
    const anchorSpeed = this._tmpA.subVectors(anchorPos, this._lastAnchor).length() / safeDt;
    this._lastAnchor.copy(anchorPos);
    const targetClink = THREE.MathUtils.clamp((anchorSpeed - 0.55) * 0.45, 0, 1);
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
      const sway = (i / this.segments) * 1.4;
      cur.x += vx + this._wind.x * sway * dtSq;
      cur.y += vy + (this.gravity + this._wind.y * 0.4) * dtSq;
      cur.z += vz + this._wind.z * sway * dtSq;
    }

    // Distance constraint solver (5 iterations keeps chain crisp at 72fps)
    for (let iter = 0; iter < 5; iter++) {
      this.positions[0].copy(anchorPos);
      for (let i = 0; i < this.segments - 1; i++) {
        const a = this.positions[i];
        const b = this.positions[i + 1];
        this._delta.subVectors(b, a);
        const dist = this._delta.length() || 0.0001;
        const diff = (dist - this.segmentLength) / dist;
        if (i === 0) {
          b.addScaledVector(this._delta, -diff);
        } else {
          a.addScaledVector(this._delta, diff * 0.5);
          b.addScaledVector(this._delta, -diff * 0.5);
        }
      }
    }
  }

  shatter(origin = null) {
    this.shattered = true;
    for (let i = 0; i < this.segments; i++) {
      const dir = origin ? this._tmpB.subVectors(this.positions[i], origin).normalize() : new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      this.velocities[i].set(
        dir.x * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.3,
        0.5 + Math.random() * 1.1,
        dir.z * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.3
      );
    }
  }

  getPoints() {
    return this.positions;
  }

  getClinkIntensity() {
    return this.clinkIntensity;
  }
}

/**
 * Torn cloth simulation (Verlet grid with irregular tattered bottom edge)
 * blown by gusting storm wind in Scene 1.
 */
export class TornCloth {
  constructor({ cols = 12, rows = 14, width = 1.15, height = 1.65, color = 0x3b4652 } = {}) {
    this.cols = cols;
    this.rows = rows;
    this.width = width;
    this.height = height;
    const count = cols * rows;

    this.pos = new Float32Array(count * 3);
    this.prev = new Float32Array(count * 3);
    this.pinned = new Uint8Array(count);
    this.constraints = [];

    const dx = width / (cols - 1);
    const dy = height / (rows - 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = (c - (cols - 1) * 0.5) * dx;
        const y = -r * dy;
        this.pos[i * 3] = x;
        this.pos[i * 3 + 1] = y;
        this.pos[i * 3 + 2] = 0;
        this.prev[i * 3] = x;
        this.prev[i * 3 + 1] = y;
        this.prev[i * 3 + 2] = 0;
        // Pin top edge sparsely so edges whip wildly
        if (r === 0 && (c === 0 || c === Math.floor(cols / 2) || c === cols - 1 || c === 3 || c === cols - 4)) {
          this.pinned[i] = 1;
        }
      }
    }

    const addConstraint = (a, b, stiffness = 1) => {
      const ax = this.pos[a * 3], ay = this.pos[a * 3 + 1], az = this.pos[a * 3 + 2];
      const bx = this.pos[b * 3], by = this.pos[b * 3 + 1], bz = this.pos[b * 3 + 2];
      const rest = Math.hypot(bx - ax, by - ay, bz - az);
      this.constraints.push({ a, b, rest, stiffness });
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1) addConstraint(i, i + 1, 0.95);
        if (r < rows - 1) addConstraint(i, i + cols, 0.95);
        if (c < cols - 1 && r < rows - 1) {
          addConstraint(i, i + cols + 1, 0.5);
          addConstraint(i + 1, i + cols, 0.5);
        }
      }
    }

    // Build geometry skipping tattered bottom triangles
    const indices = [];
    const tornCut = (c, r) => {
      if (r < rows - 5) return false;
      const wave = Math.sin(c * 1.9 + 0.4) * 2.1 + Math.cos(c * 3.7) * 1.4;
      const tearLimit = rows - 2 + wave;
      if (c === 4 && r > rows - 6) return true; // vertical rip
      if (c === 8 && r > rows - 4) return true; // second rip
      return r > tearLimit;
    };

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        if (tornCut(c, r)) continue;
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setIndex(indices);
    this.geometry.computeVertexNormals();

    this.material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.92,
      metalness: 0.05,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this._normalTick = 0;
  }

  update(dt, time, windVec) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.03);
    const dtSq = safeDt * safeDt;
    const damping = 0.968;
    const count = this.cols * this.rows;

    const gust = 0.65 + 0.55 * Math.sin(time * 1.7) + 0.35 * Math.sin(time * 4.3 + 1.2);
    const wx = windVec.x * gust;
    const wy = windVec.y * gust;
    const wz = windVec.z * gust;

    for (let i = 0; i < count; i++) {
      if (this.pinned[i]) continue;
      const i3 = i * 3;
      const x = this.pos[i3], y = this.pos[i3 + 1], z = this.pos[i3 + 2];
      const vx = (x - this.prev[i3]) * damping;
      const vy = (y - this.prev[i3 + 1]) * damping;
      const vz = (z - this.prev[i3 + 2]) * damping;
      this.prev[i3] = x;
      this.prev[i3 + 1] = y;
      this.prev[i3 + 2] = z;

      const flutter = Math.sin(time * 7.5 + x * 6.0 + y * 4.5) * 1.8;
      this.pos[i3] = x + vx + (wx + flutter * 0.45) * dtSq;
      this.pos[i3 + 1] = y + vy + (-9.4 + wy * 0.3) * dtSq;
      this.pos[i3 + 2] = z + vz + (wz + flutter) * dtSq;
    }

    for (let iter = 0; iter < 3; iter++) {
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
    // Update normals every 2nd frame for Quest performance
    if (++this._normalTick % 2 === 0) this.geometry.computeVertexNormals();
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Instanced falling rose petals with hand-proximity swirl/push physics (Scene 2).
 */
export class PetalSystem {
  constructor(count = 220) {
    this.count = count;
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.022);
    shape.bezierCurveTo(0.028, -0.015, 0.032, 0.02, 0, 0.032);
    shape.bezierCurveTo(-0.032, 0.02, -0.028, -0.015, 0, -0.022);
    const geom = new THREE.ShapeGeometry(shape, 4);

    // Slight organic cup curve
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      pos.setZ(i, px * px * 5.0);
    }
    geom.computeVertexNormals();

    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.02,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      emissive: 0x3b0f1b,
      emissiveIntensity: 0.28,
    });

    this.mesh = new THREE.InstancedMesh(geom, this.material, count);
    this.mesh.frustumCulled = false;

    this.positions = [];
    this.velocities = [];
    this.rotations = [];
    this.phases = [];
    this._dummy = new THREE.Object3D();
    this._diff = new THREE.Vector3();

    const palette = [
      new THREE.Color(0xf8a5b8),
      new THREE.Color(0xf47a96),
      new THREE.Color(0xffcad4),
      new THREE.Color(0xffe0b2),
      new THREE.Color(0xf78fa7),
    ];

    for (let i = 0; i < count; i++) {
      this.positions.push(new THREE.Vector3(
        (Math.random() - 0.5) * 9,
        0.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 9
      ));
      this.velocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 0.25,
        -0.25 - Math.random() * 0.35,
        (Math.random() - 0.5) * 0.25
      ));
      this.rotations.push(new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI));
      this.phases.push(Math.random() * Math.PI * 2);
      this.mesh.setColorAt(i, palette[i % palette.length]);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.melting = false;
  }

  setOpacity(a) {
    this.material.opacity = THREE.MathUtils.clamp(a, 0, 1);
  }

  update(dt, time, handPositions = []) {
    const safeDt = Math.min(dt, 0.04);
    for (let i = 0; i < this.count; i++) {
      const p = this.positions[i];
      const v = this.velocities[i];
      const r = this.rotations[i];
      const ph = this.phases[i];

      const swirlX = Math.sin(time * 0.9 + ph) * 0.38;
      const swirlZ = Math.cos(time * 0.7 + ph * 1.3) * 0.38;

      if (this.melting) {
        v.y -= 2.4 * safeDt;
      } else {
        v.x = THREE.MathUtils.lerp(v.x, swirlX, 0.04);
        v.z = THREE.MathUtils.lerp(v.z, swirlZ, 0.04);
        v.y = THREE.MathUtils.lerp(v.y, -0.32 - Math.sin(time * 1.5 + ph) * 0.1, 0.06);
      }

      // Interactive hand repulsion
      for (let h = 0; h < handPositions.length; h++) {
        const hp = handPositions[h];
        this._diff.subVectors(p, hp);
        const distSq = this._diff.lengthSq();
        if (distSq < 0.18 && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const force = (0.42 - dist) * 5.2 * safeDt;
          v.addScaledVector(this._diff.divideScalar(dist), force);
          v.y += 0.35 * safeDt;
        }
      }

      p.addScaledVector(v, safeDt);
      r.x += (1.1 + Math.sin(ph) * 0.5) * safeDt;
      r.y += (0.8 + Math.cos(ph) * 0.4) * safeDt;
      r.z += 0.6 * safeDt;

      if (!this.melting && p.y < 0.04) {
        p.set((Math.random() - 0.5) * 8.5, 4.2 + Math.random() * 1.4, (Math.random() - 0.5) * 8.5);
        v.set(0, -0.3, 0);
      }

      this._dummy.position.copy(p);
      this._dummy.rotation.copy(r);
      const s = 0.85 + 0.45 * Math.sin(ph);
      this._dummy.scale.set(s, this.melting ? s * 2.2 : s, s);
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