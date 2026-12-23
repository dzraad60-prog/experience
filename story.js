import * as THREE from 'three';
const V = THREE.Vector3, rnd = (a = 1) => (Math.random() - .5) * 2 * a;
const sm = THREE.MathUtils.smoothstep;

function grain(base, spread, rep = 2) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * spread})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * (i % 40 ? 3 : 30));
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.colorSpace = THREE.SRGBColorSpace; return t;
}
const std = (o) => new THREE.MeshStandardMaterial({ transparent: true, ...o });
const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };

const SCENES = {
  // 1: المطر يتجمد، وعروق سوداء تلتف على يديك
  1(g) {
    const n = 900, drops = new THREE.InstancedMesh(new THREE.CylinderGeometry(.003, .006, .09, 5),
      new THREE.MeshPhysicalMaterial({ color: 0xbfd6ee, roughness: .05, metalness: .3, transparent: true, opacity: .7 }), n);
    const P = Array.from({ length: n }, () => new V(rnd(4), Math.random() * 4, rnd(4) - 1)), d = new THREE.Object3D();
    g.add(drops);
    const vm = std({ color: 0x050307, roughness: .2, metalness: .5 });
    const veins = [0, 1].map(() => {
      const h = new THREE.Group(); g.add(h);
      for (let k = 0; k < 6; k++) {
        const pts = Array.from({ length: 24 }, (_, i) => { const a = i * .5 + k; return new V(Math.cos(a) * (.05 + rnd(.012)), Math.sin(a) * (.05 + rnd(.012)), i * .011 - .05 + rnd(.01)); });
        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .0035, 5), vm, h);
      }
      return h;
    });
    return (t, dt, head, hands) => {
      const speed = 1 - sm(t, 8, 11) + sm(t, 17, 20); // يتجمد ثم يعود
      P.forEach((p, i) => { p.y -= dt * 3.5 * speed; if (p.y < 0) p.y += 4; d.position.copy(p); d.updateMatrix(); drops.setMatrixAt(i, d.matrix); });
      drops.instanceMatrix.needsUpdate = true;
      veins.forEach((v, i) => {
        v.visible = !!hands[i] && t > 6; if (!v.visible) return;
        v.position.copy(hands[i]);
        v.children.forEach((c, k) => c.geometry.setDrawRange(0, Math.floor(c.geometry.index.count * sm(t, 6 + k, 14 + k * 2) / 3) * 3));
      });
    };
  },
  // 2: ورود تتفتح حولك ثم تتعفن
  2(g) {
    const pg = new THREE.SphereGeometry(.06, 10, 6); pg.scale(.7, .12, 1.3); pg.translate(0, 0, .07);
    const stem = std({ color: 0x2f5a26 });
    const flowers = Array.from({ length: 70 }, (_, i) => {
      const f = new THREE.Group(), a = rnd(3.14), r = .8 + Math.random() * 3, h = .25 + Math.random() * .7;
      f.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r); g.add(f);
      mesh(new THREE.CylinderGeometry(.006, .009, h, 5), stem, f, 0, h / 2);
      const m = std({ color: 0xd9486b, roughness: .55, side: 2 }), head = new THREE.Group(); head.position.y = h; f.add(head);
      for (let k = 0; k < 14; k++) { const p = mesh(pg, m, head); p.rotation.order = 'YXZ'; p.rotation.y = k * 2.4; p.userData.k = k / 14; }
      return { f, head, m, delay: i * .09 };
    });
    const live = new THREE.Color(0xd9486b), dead = new THREE.Color(0x1b130d);
    return t => flowers.forEach(x => {
      const bloom = sm(t - x.delay, 0, 2), rot = sm(t - x.delay * .5, 9, 15);
      x.f.scale.setScalar(.01 + bloom);
      x.m.color.copy(live).lerp(dead, rot);
      x.head.rotation.z = rot * 1.9;
      x.head.children.forEach(p => { p.rotation.x = -1.3 + bloom * (.5 + p.userData.k * .7) + rot * p.userData.k; });
    });
  },
  // 3: مائدة العائلة: كرسيك فارغ، وهاتف يرنّ باسم أمك
  3(g) {
    const wood = std({ map: grain('#4a2f1d', .14), roughness: .6 }), table = new THREE.Group(); table.position.set(-1.5, 0, -1.7); g.add(table);
    mesh(new THREE.BoxGeometry(1.2, .06, .8), wood, table, 0, .75);
    for (const x of [-.55, .55]) for (const z of [-.35, .35]) mesh(new THREE.BoxGeometry(.06, .75, .06), wood, table, x, .37, z);
    const chair = new THREE.Group(); table.add(chair); chair.position.set(0, 0, .75);
    mesh(new THREE.BoxGeometry(.45, .05, .45), wood, chair, 0, .45); mesh(new THREE.BoxGeometry(.45, .55, .05), wood, chair, 0, .75, .22);
    for (const x of [-.19, .19]) for (const z of [-.19, .19]) mesh(new THREE.BoxGeometry(.04, .45, .04), wood, chair, x, .22, z);
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#0b1420'; x.fillRect(0, 0, 256, 512); x.fillStyle = '#fff'; x.textAlign = 'center';
    x.font = 'bold 72px Cairo, sans-serif'; x.fillText('أمي', 128, 170); x.font = '30px Cairo, sans-serif'; x.fillText('مكالمة واردة', 128, 230);
    x.fillStyle = '#2fbf5f'; x.beginPath(); x.arc(128, 400, 46, 0, 7); x.fill();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const phone = new THREE.Group(); g.add(phone); phone.position.set(.65, 1.15, -1.1);
    mesh(new THREE.BoxGeometry(.17, .34, .016), std({ color: 0x0a0a0c, metalness: .8, roughness: .25 }), phone);
    const sc = mesh(new THREE.PlaneGeometry(.155, .32), new THREE.MeshBasicMaterial({ map: tx, transparent: true }), phone, 0, 0, .0095);
    return (t, dt, head) => {
      const ring = t % 4 < 2 && t < 24;
      phone.lookAt(head); phone.rotation.z += ring ? Math.sin(t * 60) * .08 : 0;
      sc.material.color.setScalar(ring ? 1 : .08);
      chair.position.z = .75 + sm(t, 14, 22) * .5; chair.rotation.x = sm(t, 22, 23) * 1.4;
    };
  },
  // 4: خيوط من معصميك إلى أمك وأبيك، تتقطع ثم تعود
  4(g) {
    const m = std({ color: 0xc81e28, emissive: 0x500508 });
    const threads = [-.55, -.55, -.55, .55, .55, .55].map((sx, i) => ({ sx, i, o: mesh(new THREE.BufferGeometry(), m, g) }));
    return (t, dt, head, hands) => threads.forEach(({ sx, i, o }) => {
      const side = sx < 0 ? 0 : 1, a = hands[side] || new V(sx * .35, head.y - .45, head.z - .4), b = new V(sx, 1.28, -1.72);
      const mid = a.clone().lerp(b, .5); mid.y -= .2 - (i % 3) * .05; mid.x += Math.sin(t * 2 + i) * .04;
      o.geometry.dispose(); o.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 24, .0025, 5);
      o.visible = t < 6 + (i % 3) * 2 || t > 14 + (i % 3);
    });
  },
  // 5: القيود تنكسر، والجدران تسقط، ويدخل نور الصباح
  5(g) {
    const iron = std({ map: grain('#55504a', .2, 1), metalness: .9, roughness: .5 }), link = new THREE.TorusGeometry(.03, .008, 8, 20);
    const links = Array.from({ length: 36 }, (_, i) => { const l = mesh(link, iron, g); l.userData.v = new V(rnd(1.2), Math.random() * 1.5, rnd(1.2)); return l; });
    const brick = std({ map: grain('#54504c', .2, 3), roughness: .95, side: 2 });
    const walls = [0, 1, 2, 3].map(i => {
      const pivot = new THREE.Group(); pivot.rotation.y = i * Math.PI / 2; g.add(pivot);
      const hinge = new THREE.Group(); hinge.position.z = -2.6; pivot.add(hinge);
      mesh(new THREE.PlaneGeometry(5.2, 3.2), brick, hinge, 0, 1.6); return hinge;
    });
    const sun = new THREE.DirectionalLight(0xffd9a0, 0); sun.position.set(1, 2, -6); g.add(sun);
    return (t, dt, head, hands) => {
      links.forEach((l, i) => {
        const h = hands[i % 2] || new V(i % 2 ? .22 : -.22, head.y - .45, head.z - .4);
        if (t < 4) { l.position.set(h.x + Math.sin(t * 40 + i) * .002 * t, h.y - (i >> 1) * .042, h.z); l.rotation.y = (i >> 1) % 2 * 1.57; }
        else if (l.position.y > .02) { l.userData.v.y -= 9.8 * dt; l.position.addScaledVector(l.userData.v, dt); l.rotation.x += dt * 6; }
      });
      walls.forEach((w, i) => { w.rotation.x = -Math.pow(sm(t, 4.5 + i * .5, 7 + i * .5), 2) * 1.57; });
      brick.opacity = 1 - sm(t, 9, 12); sun.intensity = sm(t, 5, 10) * 3;
    };
  },
};

export function createStory(scene) {
  let id, group, tick, t = 0;
  return {
    update(dt, sceneId, head, hands = []) {
      if (sceneId !== id) {
        if (group) { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
        id = sceneId; t = 0; group = new THREE.Group(); scene.add(group);
        tick = SCENES[id]?.(group);
      }
      t += dt; tick?.(t, dt, head, hands);
    },
  };
}
