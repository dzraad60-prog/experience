import * as THREE from 'three';
const V = THREE.Vector3, R = (a = 1) => (Math.random() - .5) * 2 * a, ADD = THREE.AdditiveBlending;

function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export function createCinema(scene, renderer) {
  const tex = dotTex(), live = [];
  const pm = (color, size) => new THREE.PointsMaterial({ map: tex, color, size, transparent: true, depthWrite: false, blending: ADD, fog: false });
  const cloud = (n, fn, color, size) => {
    const a = new Float32Array(n * 3), v = new V();
    for (let i = 0; i < n; i++) { fn(v, i / n, i); v.toArray(a, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const p = new THREE.Points(g, pm(color, size)); p.frustumCulled = false; p.userData.base = a.slice(); return p;
  };
  // تحريك كل نقطة انطلاقاً من موضعها الأصلي
  const warp = (p, fn) => {
    const at = p.geometry.attributes.position, b = p.userData.base;
    for (let i = 0; i < at.count; i++) { const j = i * 3; fn(at.array, j, b[j], b[j + 1], b[j + 2], i); }
    at.needsUpdate = true;
  };

  const FX = {
    // حوت من نور يسبح فوق الرأس
    whale(c) {
      const o = cloud(2200, (v, u, i) => {
        if (i > 1900) { const s = R(); v.set(s * .9, R(.04), 2.3 + Math.abs(s) * .5 + R(.12)); return; }
        if (i > 1700) { const s = i % 2 ? 1 : -1, k = Math.random(); v.set(s * (.6 + k), -.2 - k * .3, -.5 + k * .7 + R(.1)); return; }
        const z = R(), r = Math.sqrt(1 - z * z) * (z > 0 ? 1 - z * .65 : 1), a = Math.random() * 6.283;
        v.set(Math.cos(a) * r * .75, Math.sin(a) * r * .55, z * 2.3);
      }, c, .06);
      return { o, life: 11, tick(p, t) {
        warp(o, (a, j, x, y, z) => { a[j + 1] = y + Math.sin(t * 2.2 - z * 1.3) * .12 * (z + 2.4); });
        o.position.set(9 - p * 18, 3.3 + Math.sin(p * 6) * .5, -5.5); o.rotation.y = Math.PI / 2;
      } };
    },
    // انفجارات نارية
    fireworks(c) {
      const o = new THREE.Group(); o.position.set(R(3), 3 + R(1), -5 + R(1));
      const s = cloud(700, v => v.randomDirection().multiplyScalar(.8 + Math.random() * .2), c, .11); o.add(s);
      return { o, life: 3, boom: true, tick(p) { s.scale.setScalar(.05 + (1 - (1 - p) ** 4) * 3); o.position.y -= p * p * .012; } };
    },
    // شهب بذيول
    meteors(c) {
      const o = cloud(900, (v, u, i) => { const m = i % 15, k = Math.floor(i / 15) / 60; v.set((m - 7) * 1.3 + k * 1.6, (m * 7 % 5) * .7 + k * 1.6, -(m * 3 % 7)); }, c, .09);
      o.position.z = -5;
      return { o, life: 3.5, boom: true, tick(p) { o.position.set(6 - p * 13, 8 - p * 9, -5); } };
    },
    // دوامة مجرّة تحيط بك
    galaxy(c) {
      const o = cloud(2500, (v, u, i) => { const r = .8 + u * 4, a = r * 2 + (i % 4) * 1.571 + R(.25); v.set(Math.cos(a) * r, R(.18), Math.sin(a) * r); }, c, .055);
      return { o, life: 9, tick(p, t) { o.rotation.y = t * .9; o.position.y = .1 + p * 3; o.scale.setScalar(.4 + Math.sin(p * 3.14)); } };
    },
    // سرب طيور مضيئة
    birds(c) {
      const o = new THREE.Group(), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .1, .35, 0, -.08, 0, 0, -.06], 3));
      const m = new THREE.MeshBasicMaterial({ color: c, side: 2, transparent: true, blending: ADD, depthWrite: false });
      for (let i = 0; i < 70; i++) {
        const b = new THREE.Group(), l = new THREE.Mesh(g, m), r = new THREE.Mesh(g, m); r.scale.x = -1;
        b.add(l, r); b.position.set(R(2), R(1.2), R(2)); o.add(b);
      }
      return { o, life: 8, tick(p, t) {
        o.position.set(-8 + p * 16, 1 + p * 3, -4 + Math.sin(p * 3.14) * 2.5); o.rotation.y = Math.PI / 2;
        o.children.forEach((b, i) => { const f = Math.sin(t * 11 + i) * .8; b.children[0].rotation.z = f; b.children[1].rotation.z = -f; });
      } };
    },
    // فوانيس تصعد من الأرض
    lanterns() {
      const o = new THREE.Group(), g = new THREE.CylinderGeometry(.12, .085, .24, 12, 1, true);
      const m = new THREE.MeshBasicMaterial({ color: 0xff9a3c, side: 2, transparent: true });
      for (let i = 0; i < 80; i++) {
        const l = new THREE.Mesh(g, m), a = Math.random() * 6.283, r = 1.5 + Math.random() * 6;
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffb050, transparent: true, blending: ADD, depthWrite: false }));
        h.scale.setScalar(.7); l.add(h); l.position.set(Math.cos(a) * r, -Math.random() * 4, Math.sin(a) * r); o.add(l);
      }
      return { o, life: 14, tick(p, t, dt) { o.children.forEach((l, i) => { l.position.y += dt * (.45 + (i % 5) * .09); l.position.x += Math.sin(t + i) * dt * .1; }); } };
    },
    // شجرة نور تنمو
    tree(c) {
      const pts = [];
      (function grow(a, d, len, n) {
        const b = a.clone().addScaledVector(d, len);
        for (let k = 0; k < 14; k++) pts.push(a.clone().lerp(b, k / 14));
        if (n) for (let i = 0; i < 3; i++) grow(b, d.clone().add(new V(R(.9), R(.3), R(.9))).normalize(), len * .72, n - 1);
      })(new V(), new V(0, 1, 0), 1.3, 5);
      pts.sort((a, b) => a.y - b.y);
      const o = cloud(pts.length, (v, u, i) => v.copy(pts[i]), c, .05); o.position.set(R(1) < 0 ? -2.6 : 2.6, 0, -4.5);
      return { o, life: 12, tick(p) { o.geometry.setDrawRange(0, pts.length * Math.min(1, p * 2.5)); } };
    },
    // قمر يتحطم إلى شظايا
    shatter(c) {
      const o = new THREE.Group(), g = new THREE.TetrahedronGeometry(.2);
      const m = new THREE.MeshStandardMaterial({ color: 0x99a6bb, emissive: c, emissiveIntensity: .6, roughness: .25, metalness: .7, transparent: true });
      for (let i = 0; i < 160; i++) { const s = new THREE.Mesh(g, m), d = new V().randomDirection(); s.userData.d = d; s.rotation.set(R(3), R(3), R(3)); o.add(s); }
      o.position.set(0, 3.4, -6);
      return { o, life: 8, boom: true, tick(p, t, dt) {
        const k = p < .3 ? 1 : 1 + ((p - .3) * 5) ** 2;
        o.children.forEach(s => { s.position.copy(s.userData.d).multiplyScalar(k); s.rotation.x += dt * (p > .3 ? 3 : .2); });
      } };
    },
    // شفق قطبي
    aurora(c) {
      const o = cloud(4000, (v, u, i) => { const k = (i % 200) / 200, h = Math.floor(i / 200) / 20; v.set((k - .5) * 20, 3 + h * 3.5, -9 + Math.sin(k * 9) * 2); }, c, .16);
      return { o, life: 12, tick(p, t) { warp(o, (a, j, x, y) => { a[j] = x + Math.sin(t + y * 1.5 + x * .4) * .5; a[j + 1] = y + Math.sin(t * 1.6 + x * .7) * .5; }); } };
    },
  };

  const SHOW = {
    1: [0x6fa8ff, ['shatter', 'meteors', 'whale', 'galaxy', 'meteors']],
    2: [0x7dffd4, ['birds', 'galaxy', 'fireworks', 'whale', 'tree']],
    3: [0xff7a4d, ['meteors', 'shatter', 'galaxy', 'birds', 'fireworks']],
    4: [0xffc870, ['lanterns', 'whale', 'tree', 'fireworks', 'galaxy']],
    5: [0xffe6a0, ['aurora', 'tree', 'lanterns', 'fireworks', 'birds', 'whale', 'fireworks']],
  };

  // غبار نور يتبع يديك
  const trail = cloud(300, v => v.set(0, -9, 0), 0xffe9b0, .035); scene.add(trail);
  let ti = 0;

  let ac, out;
  const audio = () => { if (!ac) { ac = new AudioContext(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); } ac.resume(); };
  addEventListener('pointerdown', audio); renderer.xr.addEventListener('sessionstart', audio);
  const tone = (f, dur, vol, type = 'sine', end = f, delay = 0) => {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + .04); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  };

  const drop = e => { scene.remove(e.o); e.o.traverse(n => { n.geometry?.dispose(); n.material?.dispose(); }); };
  let id, next = 0, step = 0, beat = 0, n = 0, T = 0;
  return {
    update(dt, sceneId, headPos, hands = []) {
      T += dt;
      if (sceneId !== id) { id = sceneId; next = .2; step = 0; live.splice(0).forEach(drop); }
      const show = SHOW[id];
      if (show && (next -= dt) <= 0) {
        const name = show[1][step++ % show[1].length];
        const e = FX[name](show[0]); e.age = 0; scene.add(e.o); live.push(e);
        if (e.boom) tone(110, 1.6, .35, 'sine', 35);
        tone(200, 1.2, .05, 'sawtooth', 900);
        next = 2.6;
      }
      for (let i = live.length; i--;) {
        const e = live[i]; e.age += dt; const p = e.age / e.life;
        if (p >= 1) { drop(e); live.splice(i, 1); continue; }
        e.tick(p, T, dt);
        const fade = Math.min(1, p * 8, (1 - p) * 4);
        e.o.traverse(m => { if (m.material) m.material.opacity = fade; });
      }
      hands.forEach(h => { for (let k = 0; k < 3; k++) { ti = (ti + 1) % 300; trail.geometry.attributes.position.setXYZ(ti, h.x + R(.03), h.y + R(.03), h.z + R(.03)); } });
      const a = trail.geometry.attributes.position;
      for (let i = 0; i < 300; i++) a.setY(i, a.getY(i) + dt * .15);
      a.needsUpdate = true;
      // لحن متصاعد ونبض
      if (show && (beat -= dt) <= 0) {
        const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
        const ch = chords[Math.floor(n / 8) % 4];
        tone(ch[n % 3] * (n % 8 > 4 ? 4 : 2), 1.6, .09, 'triangle');
        if (n % 4 === 0) { tone(70, .5, .3, 'sine', 40); ch.forEach(f => tone(f / 2, 3, .035, 'sawtooth')); }
        n++; beat = id === 5 ? .32 : .46;
      }
    },
  };
}
