import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { VerletChain } from './physics.js';

export class HandSystem {
  constructor({ renderer, scene, camera, onChainClink = null } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.onChainClink = onChainClink;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.handFactory = new XRHandModelFactory();
    this.controllerFactory = new XRControllerModelFactory();

    this.hands = [];
    this.controllers = [];
    this.grips = [];
    this.inputSources = [null, null];
    this.pinching = [false, false];
    this.selecting = [false, false];
    this.handConnected = [false, false];
    this.controllerConnected = [false, false];

    for (let i = 0; i < 2; i++) {
      // Realistic Meta Quest mesh hand
      const hand = this.renderer.xr.getHand(i);
      const model = this.handFactory.createHandModel(hand, 'mesh');
      hand.add(model);
      hand.addEventListener('connected', e => {
        this.handConnected[i] = true;
        this.inputSources[i] = e.data;
      });
      hand.addEventListener('disconnected', () => {
        this.handConnected[i] = false;
        this.pinching[i] = false;
      });
      hand.addEventListener('pinchstart', () => { this.pinching[i] = true; });
      hand.addEventListener('pinchend', () => { this.pinching[i] = false; });
      this.group.add(hand);
      this.hands.push(hand);

      // Controller fallback with subtle ray
      const controller = this.renderer.xr.getController(i);
      const rayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -2.5),
      ]);
      const rayMat = new THREE.LineBasicMaterial({
        color: 0x9fe9dc,
        transparent: true,
        opacity: 0.35,
      });
      const rayLine = new THREE.Line(rayGeo, rayMat);
      rayLine.name = 'laserRay';
      controller.add(rayLine);
      controller.addEventListener('connected', e => {
        this.controllerConnected[i] = true;
        this.inputSources[i] = e.data;
      });
      controller.addEventListener('disconnected', () => {
        this.controllerConnected[i] = false;
        this.selecting[i] = false;
        this.pinching[i] = false;
      });
      controller.addEventListener('selectstart', () => { this.selecting[i] = true; });
      controller.addEventListener('selectend', () => { this.selecting[i] = false; });
      controller.addEventListener('squeezestart', () => { this.pinching[i] = true; });
      controller.addEventListener('squeezeend', () => { this.pinching[i] = false; });
      this.group.add(controller);
      this.controllers.push(controller);

      const grip = this.renderer.xr.getControllerGrip(i);
      grip.add(this.controllerFactory.createControllerModel(grip));
      this.group.add(grip);
      this.grips.push(grip);
    }

    // Broken metallic wrist chain (Verlet physics)
    this.chain = new VerletChain({ segments: 9, segmentLength: 0.036 });
    this.chainLinks = [];
    this.chainGroup = new THREE.Group();
    this.linkGeo = new THREE.TorusGeometry(0.015, 0.0042, 6, 12);
    this.chainMat = new THREE.MeshStandardMaterial({
      color: 0x5c636d,
      metalness: 0.88,
      roughness: 0.32,
      emissive: 0x161920,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 1,
    });
    for (let i = 0; i < this.chain.segments; i++) {
      const m = new THREE.Mesh(this.linkGeo, this.chainMat);
      m.scale.set(1.0, 1.35, 1.0);
      this.chainGroup.add(m);
      this.chainLinks.push(m);
    }
    this.chainShattered = false;
    this.group.add(this.chainGroup);

    // Golden light particles when the chain shatters upon grabbing the Mushaf
    const sparkCount = 160;
    this.sparkPos = new Float32Array(sparkCount * 3);
    this.sparkVel = new Float32Array(sparkCount * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: 0xffe49e,
      size: 0.032,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.visible = false;
    this.sparkPoints.frustumCulled = false;
    this.group.add(this.sparkPoints);
    this.sparkTimer = 0;

    // Desktop fallback pointer (for non-XR testing)
    this.desktopNdc = new THREE.Vector2(0, 0);
    this.desktopDown = false;
    this.desktopRaycaster = new THREE.Raycaster();
    this.desktopTip = new THREE.Vector3();

    // Pause gesture state: palm facing the face for 3 seconds
    this.pauseHoldSeconds = 0;
    this.pauseRequiredSeconds = 3.0;
    this.pauseTriggered = false;
    this.pauseHoldPos = new THREE.Vector3();
    this.lastClinkTime = 0;

    // Reusable temp objects to avoid per-frame allocations
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._q = new THREE.Quaternion();
    this._qTwist = new THREE.Quaternion();
    this._twistAxis = new THREE.Vector3(0, 1, 0);
    this._wind = new THREE.Vector3();
    this._pointers = [];
    this._handPositions = [];
  }

  setDesktopPointer(ndcX, ndcY, down) {
    this.desktopNdc.set(ndcX, ndcY);
    this.desktopDown = Boolean(down);
  }

  setChainWind(vec) {
    this._wind.copy(vec);
  }

  restoreChain() {
    this.chainShattered = false;
    this.chainGroup.visible = true;
    this.chainMat.opacity = 1;
    this.sparkPoints.visible = false;
    this.sparkTimer = 0;
    this.sparkMat.opacity = 0;
    const anchor = this._getChainAnchor();
    this.chain.reset(anchor);
  }

  shatterChainToLight() {
    if (this.chainShattered) return;
    this.chainShattered = true;

    const pts = this.chain.getPoints();
    const origin = pts[Math.floor(pts.length / 2)].clone();
    this.chain.shatter(origin);
    this.chainGroup.visible = false;

    const count = this.sparkPos.length / 3;
    for (let i = 0; i < count; i++) {
      const p = pts[i % pts.length];
      this.sparkPos[i * 3] = p.x + (Math.random() - 0.5) * 0.04;
      this.sparkPos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.04;
      this.sparkPos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.04;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.25 + Math.random() * 0.95;
      this.sparkVel[i * 3] = Math.cos(angle) * speed;
      this.sparkVel[i * 3 + 1] = 0.45 + Math.random() * 1.4;
      this.sparkVel[i * 3 + 2] = Math.sin(angle) * speed;
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkMat.opacity = 1;
    this.sparkPoints.visible = true;
    this.sparkTimer = 4.5;

    // Gentle haptic feedback if controllers are active
    this.pulseHaptic(0, 0.5, 220);
    this.pulseHaptic(1, 0.5, 220);
  }

  pulseHaptic(handIndex, intensity = 0.25, durationMs = 60) {
    const src = this.inputSources[handIndex];
    const actuator = src?.gamepad?.hapticActuators?.[0];
    if (actuator && typeof actuator.pulse === 'function') {
      try { actuator.pulse(intensity, durationMs); } catch {}
    }
  }

  getPointers() {
    return this._pointers;
  }

  getHandPositions() {
    return this._handPositions;
  }

  _getJointPos(hand, name, target) {
    const joint = hand?.joints?.[name];
    if (!joint || !joint.visible) return false;
    joint.getWorldPosition(target);
    return target.lengthSq() > 0.0001;
  }

  _getChainAnchor() {
    const p = this._v4;
    if (this.renderer.xr.isPresenting) {
      if (this._getJointPos(this.hands[0], 'wrist', p)) return p;
      if (this._getJointPos(this.hands[1], 'wrist', p)) return p;
      if (this.controllerConnected[0]) return this.grips[0].getWorldPosition(p);
      if (this.controllerConnected[1]) return this.grips[1].getWorldPosition(p);
      return p.set(-0.22, 1.05, -0.42);
    }
    // Desktop preview: gently dangle near the lower-left edge of the camera view
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const left = new THREE.Vector3(-1, 0, 0).applyQuaternion(this.camera.quaternion);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(this.camera.quaternion);
    return p.copy(this.camera.position)
      .addScaledVector(fwd, 0.62)
      .addScaledVector(left, 0.28)
      .addScaledVector(down, 0.06);
  }

  _updateChain(dt, nowSec) {
    if (!this.chainShattered) {
      const anchor = this._getChainAnchor();
      this.chain.update(dt, anchor, this._wind);
      const pts = this.chain.getPoints();

      for (let i = 0; i < this.chainLinks.length; i++) {
        const link = this.chainLinks[i];
        const a = pts[i];
        const b = pts[Math.min(i + 1, pts.length - 1)];
        const prev = pts[Math.max(i - 1, 0)];
        link.position.copy(a);
        this._dir.subVectors(b, prev);
        if (this._dir.lengthSq() > 0.000001) {
          this._dir.normalize();
          this._q.setFromUnitVectors(this._up, this._dir);
          // Alternate link twist by 90° so it reads like a real chain
          if (i % 2 === 1) {
            this._qTwist.setFromAxisAngle(this._twistAxis, Math.PI * 0.5);
            this._q.multiply(this._qTwist);
          }
          link.quaternion.copy(this._q);
        }
      }

      const clink = this.chain.getClinkIntensity();
      if (clink > 0.22 && this.onChainClink && nowSec - this.lastClinkTime > 0.42) {
        this.lastClinkTime = nowSec;
        this.onChainClink(clink);
      }
    } else if (this.sparkTimer > 0) {
      this.sparkTimer -= dt;
      const count = this.sparkPos.length / 3;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        this.sparkPos[i3] += this.sparkVel[i3] * dt;
        this.sparkPos[i3 + 1] += this.sparkVel[i3 + 1] * dt;
        this.sparkPos[i3 + 2] += this.sparkVel[i3 + 2] * dt;
        // Soft buoyant drift upward
        this.sparkVel[i3] *= 0.985;
        this.sparkVel[i3 + 1] = THREE.MathUtils.lerp(this.sparkVel[i3 + 1], 0.38, 0.02);
        this.sparkVel[i3 + 2] *= 0.985;
      }
      this.sparkGeo.attributes.position.needsUpdate = true;
      this.sparkMat.opacity = THREE.MathUtils.clamp(this.sparkTimer / 2.2, 0, 1);
      if (this.sparkTimer <= 0) {
        this.sparkPoints.visible = false;
      }
    }
  }

  update(dt, nowSec, headPos, headQuat) {
    this._pointers.length = 0;
    this._handPositions.length = 0;
    let pauseHoldingNow = false;
    const headForward = this._v3.set(0, 0, -1).applyQuaternion(headQuat).normalize();

    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i];
      const ctrl = this.controllers[i];
      const rayLine = ctrl.getObjectByName('laserRay');
      const handedness = this.inputSources[i]?.handedness || (i === 0 ? 'left' : 'right');

      const hasHand = this.handConnected[i] && this._getJointPos(hand, 'index-finger-tip', this._v1);
      if (rayLine) rayLine.visible = this.controllerConnected[i] && !hasHand;

      if (hasHand) {
        const tipPos = this._v1.clone();
        const thumbPos = new THREE.Vector3();
        const wristPos = new THREE.Vector3();
        const midMeta = new THREE.Vector3();
        const midTip = new THREE.Vector3();
        const idxMeta = new THREE.Vector3();
        const pinkyMeta = new THREE.Vector3();

        const hasThumb = this._getJointPos(hand, 'thumb-tip', thumbPos);
        const hasWrist = this._getJointPos(hand, 'wrist', wristPos);
        const hasMidMeta = this._getJointPos(hand, 'middle-finger-metacarpal', midMeta);
        const hasMidTip = this._getJointPos(hand, 'middle-finger-tip', midTip);
        const hasIdxMeta = this._getJointPos(hand, 'index-finger-metacarpal', idxMeta);
        const hasPinkyMeta = this._getJointPos(hand, 'pinky-finger-metacarpal', pinkyMeta);

        const pinchDist = hasThumb ? tipPos.distanceTo(thumbPos) : 1;
        const isPinching = this.pinching[i] || pinchDist < 0.038;
        const grabPos = hasThumb ? tipPos.clone().lerp(thumbPos, 0.5) : tipPos.clone();

        // Compute palm position, palm normal, and back-of-hand normal
        const palmPos = (hasWrist && hasMidMeta)
          ? wristPos.clone().lerp(midMeta, 0.65)
          : tipPos.clone();
        const palmNormal = new THREE.Vector3(0, 1, 0);
        if (hasWrist && hasMidMeta && hasIdxMeta && hasPinkyMeta) {
          const vForward = new THREE.Vector3().subVectors(midMeta, wristPos).normalize();
          const vAcross = new THREE.Vector3().subVectors(pinkyMeta, idxMeta).normalize();
          palmNormal.crossVectors(vForward, vAcross).normalize();
          // Flip for left hand so palmNormal always exits the palm surface
          if (handedness === 'left') palmNormal.negate();
        }
        const backOfHandNormal = palmNormal.clone().negate();
        const backOfHandPos = palmPos.clone().addScaledVector(backOfHandNormal, 0.025);

        // Open palm check (not pinching & middle finger reasonably extended)
        const isOpenPalm = !isPinching
          && hasWrist && hasMidTip && hasMidMeta
          && wristPos.distanceTo(midTip) > wristPos.distanceTo(midMeta) * 1.55;

        // Pause gesture: open palm held up facing the viewer's face for 3 seconds
        if (isOpenPalm && headPos) {
          const toPalm = this._v2.subVectors(palmPos, headPos);
          const distToFace = toPalm.length();
          if (distToFace > 0.12 && distToFace < 0.58) {
            const toPalmDir = toPalm.divideScalar(distToFace);
            const inFront = toPalmDir.dot(headForward) > 0.35;
            const facingFace = palmNormal.dot(toPalmDir) < -0.52;
            if (inFront && facingFace) {
              pauseHoldingNow = true;
              this.pauseHoldPos.copy(palmPos);
            }
          }
        }

        this._pointers.push({
          index: i,
          handedness,
          isHand: true,
          position: tipPos,
          touchPos: tipPos,
          grabPos,
          isPinching,
          isGrabbing: isPinching,
          palmPos,
          palmNormal,
          backOfHandPos,
          backOfHandNormal,
          isOpenPalm,
          rayOrigin: tipPos,
          rayDir: headForward.clone(),
        });
        this._handPositions.push(palmPos);
      } else if (this.controllerConnected[i]) {
        const ctrlPos = new THREE.Vector3();
        const ctrlQuat = new THREE.Quaternion();
        ctrl.getWorldPosition(ctrlPos);
        ctrl.getWorldQuaternion(ctrlQuat);
        const rayDir = new THREE.Vector3(0, 0, -1).applyQuaternion(ctrlQuat).normalize();
        const isGrabbing = this.pinching[i] || this.selecting[i];

        this._pointers.push({
          index: i,
          handedness,
          isHand: false,
          position: ctrlPos,
          touchPos: ctrlPos,
          grabPos: ctrlPos,
          isPinching: this.pinching[i],
          isGrabbing,
          palmPos: ctrlPos,
          palmNormal: new THREE.Vector3(0, 1, 0).applyQuaternion(ctrlQuat),
          backOfHandPos: ctrlPos.clone().add(new THREE.Vector3(0, 0.03, 0)),
          backOfHandNormal: new THREE.Vector3(0, 1, 0),
          isOpenPalm: !isGrabbing,
          rayOrigin: ctrlPos,
          rayDir,
        });
        this._handPositions.push(ctrlPos);
      }
    }

    // Desktop mouse fallback when not inside an XR session
    if (!this.renderer.xr.isPresenting) {
      this.desktopRaycaster.setFromCamera(this.desktopNdc, this.camera);
      this.desktopTip
        .copy(this.desktopRaycaster.ray.origin)
        .addScaledVector(this.desktopRaycaster.ray.direction, 1.35);

      this._pointers.push({
        index: -1,
        handedness: 'desktop',
        isHand: false,
        position: this.desktopTip.clone(),
        touchPos: this.desktopTip.clone(),
        grabPos: this.desktopTip.clone(),
        isPinching: this.desktopDown,
        isGrabbing: this.desktopDown,
        palmPos: this.desktopTip.clone(),
        palmNormal: new THREE.Vector3(0, 1, 0),
        backOfHandPos: this.desktopTip.clone(),
        backOfHandNormal: new THREE.Vector3(0, 1, 0),
        isOpenPalm: !this.desktopDown,
        rayOrigin: this.desktopRaycaster.ray.origin.clone(),
        rayDir: this.desktopRaycaster.ray.direction.clone(),
      });
      this._handPositions.push(this.desktopTip.clone());
    }

    // Advance 3-second calm-pause gesture timer
    let justTriggeredPause = false;
    if (pauseHoldingNow) {
      this.pauseHoldSeconds = Math.min(this.pauseRequiredSeconds, this.pauseHoldSeconds + dt);
      if (this.pauseHoldSeconds >= this.pauseRequiredSeconds && !this.pauseTriggered) {
        this.pauseTriggered = true;
        justTriggeredPause = true;
      }
    } else {
      this.pauseHoldSeconds = Math.max(0, this.pauseHoldSeconds - dt * 1.8);
      if (this.pauseHoldSeconds === 0) this.pauseTriggered = false;
    }

    this._updateChain(dt, nowSec);

    return {
      pointers: this._pointers,
      handPositions: this._handPositions,
      pauseProgress: this.pauseHoldSeconds / this.pauseRequiredSeconds,
      pauseTriggered: justTriggeredPause,
      pauseHoldPos: this.pauseHoldPos,
      chainShattered: this.chainShattered,
    };
  }

  dispose() {
    this.linkGeo.dispose();
    this.chainMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.scene.remove(this.group);
  }
}