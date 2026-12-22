import * as THREE from 'three';

/**
 * Wrap Arabic text safely by explicit newlines and approximate line width
 * while keeping RTL direction and diacritics intact.
 */
function wrapArabicLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Create a glowing RTL Arabic 3D panel drawn on a high-res Canvas texture.
 * Never uses TextGeometry so Arabic shaping and diacritics stay accurate.
 */
export function createArabicTextPanel(
  initialText,
  {
    width = 1.05,
    fontSize = 54,
    textColor = '#fff8e8',
    glowColor = '#7cf0d8',
    bgColor = 'rgba(8, 16, 28, 0.56)',
    borderColor = 'rgba(124, 240, 216, 0.42)',
    canvasWidth = 1024,
    paddingX = 56,
    paddingY = 38,
    lineHeight = 1.48,
    showPanel = true,
    fontFamily = '"Cairo", "Tajawal", "Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif',
    fontWeight = '700',
    opacity = 1,
  } = {}
) {
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const geometry = new THREE.PlaneGeometry(width, width * 0.25);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;

  let currentText = '';
  let currentHeight = width * 0.25;
  let currentOpacity = opacity;
  let disposed = false;

  function draw(text) {
    if (disposed) return;
    currentText = String(text ?? '');

    const fontSpec = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.font = fontSpec;
    const maxTextWidth = canvasWidth - paddingX * 2;
    const lines = wrapArabicLines(ctx, currentText, maxTextWidth);
    const step = fontSize * lineHeight;
    const rawHeight = Math.ceil(Math.max(1, lines.length) * step + paddingY * 2);
    // Keep height even & crisp
    const canvasHeight = Math.min(1024, Math.max(128, rawHeight + (rawHeight % 2)));

    if (canvas.height !== canvasHeight) {
      canvas.height = canvasHeight;
      currentHeight = width * (canvasHeight / canvasWidth);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.PlaneGeometry(width, currentHeight);
    }

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec;

    if (showPanel) {
      const rx = 18;
      const ry = 18;
      const rw = canvasWidth - 36;
      const rh = canvasHeight - 36;
      const radius = Math.min(34, rh * 0.42);

      // Soft outer glow behind panel
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 24;
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, radius);
      ctx.fill();
      ctx.restore();

      // Subtle glowing border
      ctx.save();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, radius);
      ctx.stroke();
      ctx.restore();
    }

    // Glowing RTL Arabic text
    const startY = canvasHeight * 0.5 - ((lines.length - 1) * step) * 0.5;
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = textColor;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], canvasWidth * 0.5, startY + i * step);
    }
    // Second crisp pass for high legibility in VR
    ctx.shadowBlur = 0;
    ctx.fillStyle = textColor;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], canvasWidth * 0.5, startY + i * step);
    }
    ctx.restore();

    texture.needsUpdate = true;
  }

  draw(initialText);

  // Redraw once web fonts finish loading (if available)
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!disposed) draw(currentText);
    });
  }

  const _target = new THREE.Vector3();

  return {
    mesh,
    get text() { return currentText; },
    get height() { return currentHeight; },
    setText(newText) {
      if (newText !== currentText) draw(newText);
    },
    setOpacity(a) {
      currentOpacity = THREE.MathUtils.clamp(a, 0, 1);
      material.opacity = currentOpacity;
      mesh.visible = currentOpacity > 0.01;
    },
    getOpacity() {
      return currentOpacity;
    },
    setTint(hex) {
      material.color.set(hex);
    },
    lookAtFlat(worldTarget) {
      _target.set(worldTarget.x, mesh.position.y, worldTarget.z);
      mesh.lookAt(_target);
    },
    dispose() {
      disposed = true;
      mesh.geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}

/**
 * Ray-sphere intersection distance squared helper for controller/desktop fallback.
 */
function rayHitsSphere(origin, dir, center, radius) {
  const ocX = center.x - origin.x;
  const ocY = center.y - origin.y;
  const ocZ = center.z - origin.z;
  const tProj = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  if (tProj < 0 || tProj > 5.0) return false;
  const perpSq = (ocX * ocX + ocY * ocY + ocZ * ocZ) - tProj * tProj;
  return perpSq <= radius * radius;
}

/**
 * Manages VR touch/pinch/grab interactions, gentle delayed hints,
 * the permanent 3D "توقف" safety button, and the 3-second palm-hold progress ring.
 */
export class InteractionManager {
  constructor({ scene, camera, onPause = null, onHaptic = null } = {}) {
    this.scene = scene;
    this.camera = camera;
    this.onPause = onPause;
    this.onHaptic = onHaptic;

    this.uiGroup = new THREE.Group();
    this.scene.add(this.uiGroup);

    // Permanent subtle "توقف" button positioned calmly below the user's peripheral view
    this.pausePanel = createArabicTextPanel('توقف', {
      width: 0.24,
      fontSize: 56,
      canvasWidth: 384,
      paddingX: 30,
      paddingY: 20,
      textColor: '#fff0ee',
      glowColor: '#ff8a8a',
      bgColor: 'rgba(42, 16, 22, 0.62)',
      borderColor: 'rgba(255, 148, 148, 0.55)',
    });
    this.pausePanel.mesh.position.set(-0.34, 0.92, -0.82);
    this.pausePanel.mesh.renderOrder = 25;
    this.uiGroup.add(this.pausePanel.mesh);

    this.pauseButtonVisible = true;
    this.pauseHovering = false;
    this.pauseCooldown = 0;
    this._pauseAnchor = new THREE.Vector3();
    this._pauseTarget = new THREE.Vector3();

    // 3-second palm-to-face pause progress ring (drawn smoothly on canvas)
    this.ringCanvas = document.createElement('canvas');
    this.ringCanvas.width = 256;
    this.ringCanvas.height = 256;
    this.ringCtx = this.ringCanvas.getContext('2d');
    this.ringTex = new THREE.CanvasTexture(this.ringCanvas);
    this.ringTex.colorSpace = THREE.SRGBColorSpace;
    this.ringMat = new THREE.MeshBasicMaterial({
      map: this.ringTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    this.ringGeo = new THREE.PlaneGeometry(0.18, 0.18);
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.renderOrder = 30;
    this.ringMesh.visible = false;
    this.uiGroup.add(this.ringMesh);
    this._lastRingProgress = -1;

    // Gentle floating hint panel (used in waiting scenes after 30 seconds)
    this.hintPanel = createArabicTextPanel('', {
      width: 0.92,
      fontSize: 40,
      canvasWidth: 960,
      textColor: '#e8fff9',
      glowColor: '#7cf0d8',
      bgColor: 'rgba(8, 22, 32, 0.52)',
      borderColor: 'rgba(124, 240, 216, 0.36)',
      opacity: 0,
    });
    this.hintPanel.mesh.renderOrder = 15;
    this.uiGroup.add(this.hintPanel.mesh);
    this.hintActive = false;
    this.hintOpacity = 0;
    this.hintTargetPos = new THREE.Vector3(0, 1.12, -1.05);

    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._left = new THREE.Vector3();
    this._down = new THREE.Vector3();
  }

  /**
   * Returns closest pointer touching (index-finger-tip) or pointing (controller/desktop ray)
   * inside the interaction sphere around worldCenter.
   */
  checkTouch(pointers, worldCenter, radius = 0.22) {
    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < pointers.length; i++) {
      const p = pointers[i];
      if (p.isHand) {
        const d = p.touchPos.distanceTo(worldCenter);
        if (d <= radius && d < bestDist) {
          bestDist = d;
          best = p;
        }
      } else if (p.handedness === 'desktop') {
        if (p.isGrabbing && rayHitsSphere(p.rayOrigin, p.rayDir, worldCenter, radius * 1.15)) {
          best = p;
          bestDist = p.rayOrigin.distanceTo(worldCenter);
        }
      } else {
        // Controller fallback: either physical proximity or pressing trigger/squeeze on ray
        const d = p.touchPos.distanceTo(worldCenter);
        if (d <= radius && d < bestDist) {
          bestDist = d;
          best = p;
        } else if (p.isGrabbing && rayHitsSphere(p.rayOrigin, p.rayDir, worldCenter, radius * 1.25)) {
          best = p;
          bestDist = d;
        }
      }
    }

    return { hit: Boolean(best), pointer: best, dist: bestDist };
  }

  /**
   * Returns pointer actively pinching/grabbing near worldCenter.
   */
  checkGrab(pointers, worldCenter, radius = 0.28) {
    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < pointers.length; i++) {
      const p = pointers[i];
      if (!p.isGrabbing) continue;

      if (p.isHand) {
        const d = p.grabPos.distanceTo(worldCenter);
        if (d <= radius && d < bestDist) {
          bestDist = d;
          best = p;
        }
      } else {
        const d = p.grabPos.distanceTo(worldCenter);
        if ((d <= radius || rayHitsSphere(p.rayOrigin, p.rayDir, worldCenter, radius * 1.35)) && d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
    }

    return { hit: Boolean(best), pointer: best, dist: bestDist };
  }

  /**
   * Finds the nearest pointer/hand distance to worldCenter (used for warm glow reactions).
   */
  checkDistanceTo(pointers, worldCenter) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < pointers.length; i++) {
      const p = pointers[i];
      if (p.handedness === 'desktop') {
        const d = p.rayOrigin.distanceTo(worldCenter);
        if (rayHitsSphere(p.rayOrigin, p.rayDir, worldCenter, 0.55) && d < bestDist) {
          bestDist = d;
          best = p;
        }
        continue;
      }
      const d = p.palmPos.distanceTo(worldCenter);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return { dist: bestDist, pointer: best };
  }

  /**
   * Gentle non-intrusive hint text (e.g., after waiting 30s without touching).
   */
  showHint(text, worldPos = null) {
    if (text) this.hintPanel.setText(text);
    if (worldPos) this.hintTargetPos.copy(worldPos);
    this.hintActive = true;
  }

  hideHint() {
    this.hintActive = false;
  }

  setPauseButtonVisible(visible) {
    this.pauseButtonVisible = Boolean(visible);
    this.pausePanel.mesh.visible = this.pauseButtonVisible;
  }

  _drawPauseRing(progress) {
    const quantized = Math.round(progress * 100);
    if (quantized === this._lastRingProgress) return;
    this._lastRingProgress = quantized;

    const ctx = this.ringCtx;
    ctx.clearRect(0, 0, 256, 256);
    if (progress <= 0.01) {
      this.ringTex.needsUpdate = true;
      return;
    }

    // Track
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Progress arc
    ctx.beginPath();
    ctx.arc(128, 128, 86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.strokeStyle = '#ffaba3';
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.shadowColor = '#ff7d70';
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Arabic label inside ring
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5f4';
    ctx.font = 'bold 40px "Cairo", "Tajawal", system-ui';
    ctx.fillText('توقف', 128, 128);

    this.ringTex.needsUpdate = true;
  }

  update(dt, pointers, headPos, headQuat, pauseProgress = 0, pauseHoldPos = null) {
    if (this.pauseCooldown > 0) this.pauseCooldown -= dt;

    // Smoothly lazy-follow the viewer's lower-left comfort zone (never rigid/forced)
    if (this.pauseButtonVisible && headPos && headQuat) {
      this._fwd.set(0, 0, -1).applyQuaternion(headQuat);
      this._fwd.y = 0;
      if (this._fwd.lengthSq() > 0.0001) this._fwd.normalize();
      else this._fwd.set(0, 0, -1);
      this._left.crossVectors(THREE.Object3D.DEFAULT_UP, this._fwd).normalize();

      this._pauseTarget
        .copy(headPos)
        .addScaledVector(this._fwd, 0.92)
        .addScaledVector(this._left, 0.42);
      this._pauseTarget.y = Math.max(0.75, headPos.y - 0.34);

      if (this._pauseAnchor.lengthSq() < 0.001) {
        this._pauseAnchor.copy(this._pauseTarget);
      } else if (this._pauseAnchor.distanceTo(this._pauseTarget) > 0.35) {
        this._pauseAnchor.lerp(this._pauseTarget, Math.min(1, dt * 1.4));
      }

      this.pausePanel.mesh.position.copy(this._pauseAnchor);
      this.pausePanel.mesh.lookAt(headPos);

      // Touch or select the 3D "توقف" button
      const touch = this.checkTouch(pointers, this.pausePanel.mesh.position, 0.14);
      this.pauseHovering = touch.hit;
      this.pausePanel.mesh.scale.setScalar(touch.hit ? 1.12 : 1.0);
      this.pausePanel.setOpacity(touch.hit ? 0.98 : 0.72);

      if (touch.hit && this.pauseCooldown <= 0) {
        this.pauseCooldown = 2.0;
        if (this.onHaptic && touch.pointer && touch.pointer.index >= 0) {
          this.onHaptic(touch.pointer.index, 0.35, 80);
        }
        this.onPause?.('button');
      }
    }

    // Visual ring for 3-second palm-facing-face pause gesture
    if (pauseProgress > 0.02 && pauseHoldPos && headPos) {
      this._drawPauseRing(pauseProgress);
      this.ringMesh.visible = true;
      this.ringMat.opacity = Math.min(1, pauseProgress * 2.5);
      // Place slightly closer to eye than palm so hand mesh doesn't occlude it
      this._v1.copy(pauseHoldPos).lerp(headPos, 0.16);
      this.ringMesh.position.copy(this._v1);
      this.ringMesh.lookAt(headPos);
    } else if (this.ringMesh.visible) {
      this.ringMat.opacity = Math.max(0, this.ringMat.opacity - dt * 4);
      if (this.ringMat.opacity <= 0.01) this.ringMesh.visible = false;
    }

    // Smooth hint fade
    const targetHintAlpha = this.hintActive ? 0.94 : 0;
    this.hintOpacity = THREE.MathUtils.lerp(this.hintOpacity, targetHintAlpha, Math.min(1, dt * 2.2));
    this.hintPanel.setOpacity(this.hintOpacity);
    if (this.hintOpacity > 0.01 && headPos) {
      this.hintPanel.mesh.position.copy(this.hintTargetPos);
      this.hintPanel.lookAtFlat(headPos);
    }
  }

  dispose() {
    this.pausePanel.dispose();
    this.hintPanel.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.ringTex.dispose();
    this.scene.remove(this.uiGroup);
  }
}