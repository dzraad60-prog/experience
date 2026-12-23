import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SparkMod from '@sparkjsdev/spark';
import { VSplatLoader, SplatClipLoader } from '@viggle/splat-engine-three';

const { SplatMesh } = SparkMod;

// ---------------------------------------------------------------------------
// Mixamo FBX -> VSplat skeleton animation bridge
// ---------------------------------------------------------------------------
const VSPLAT_MAP = {
  Hips: 'pelvis', Spine: 'spine_01', Spine1: 'spine_02', Spine2: 'spine_03',
  Neck: 'neck_01', Head: 'head',
};
for (const [side, sfx] of [['Left', '_l'], ['Right', '_r']]) {
  Object.assign(VSPLAT_MAP, {
    [`${side}Shoulder`]: `clavicle${sfx}`, [`${side}Arm`]: `upperarm${sfx}`,
    [`${side}ForeArm`]: `lowerarm${sfx}`, [`${side}Hand`]: `hand${sfx}`,
    [`${side}UpLeg`]: `thigh${sfx}`, [`${side}Leg`]: `calf${sfx}`,
    [`${side}Foot`]: `foot${sfx}`, [`${side}ToeBase`]: `ball${sfx}`,
  });
  for (const [mx, mh] of [['Thumb', 'thumb'], ['Index', 'index'], ['Middle', 'middle'], ['Ring', 'ring'], ['Pinky', 'pinky']]) {
    for (let k = 1; k <= 3; k++) VSPLAT_MAP[`${side}Hand${mx}${k}`] = `${mh}_0${k}${sfx}`;
  }
}
const VSPLAT_PREFER_CHILD = {
  Hips: 'Spine', Spine2: 'Neck', LeftHand: 'LeftHandMiddle1', RightHand: 'RightHandMiddle1',
};
const VSPLAT_ONE = new THREE.Vector3(1, 1, 1);
const vsShort = n => String(n || '').replace(/^mixamorig\d*:?/, '');
const vsPosOf = m => new THREE.Vector3().setFromMatrixPosition(m);
const vsQuatOf = m => {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  m.decompose(p, q, s);
  return q;
};

export function readGlb(buffer) {
  const ab = buffer instanceof ArrayBuffer
    ? buffer
    : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const dv = new DataView(ab);
  if (new TextDecoder().decode(new Uint8Array(ab, 0, 4)) !== 'glTF') {
    throw new Error('Skeleton file is not a valid GLB');
  }
  const clen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, clen)));
  const boff = 20 + clen;
  const blen = dv.getUint32(boff, true);
  return { json, bin: new Uint8Array(ab, boff + 8, blen) };
}

function vsConcat(arrs) {
  const total = arrs.reduce((a, b) => a + b.byteLength, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const a of arrs) {
    out.set(new Uint8Array(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength), o);
    o += a.byteLength;
  }
  return out;
}

function writeGlb(json, parts) {
  let jb = new TextEncoder().encode(JSON.stringify(json));
  jb = vsConcat([jb, new Uint8Array((4 - (jb.length % 4)) % 4).fill(0x20)]);
  const bodyLen = parts.reduce((a, p) => a + p.byteLength, 0);
  const bb = vsConcat([...parts, new Uint8Array((4 - (bodyLen % 4)) % 4)]);
  const out = new ArrayBuffer(12 + 8 + jb.length + 8 + bb.length);
  const dv = new DataView(out);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, jb.length, true); dv.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(out, 20, jb.length).set(jb);
  const bo = 20 + jb.length;
  dv.setUint32(bo, bb.length, true); dv.setUint32(bo + 4, 0x004e4942, true);
  new Uint8Array(out, bo + 8, bb.length).set(bb);
  return out;
}

function makeQuatContinuous(joints, rotArr, N) {
  for (const n of joints) {
    const a = rotArr.get(n);
    for (let f = 1; f < N; f++) {
      const d = a[f * 4] * a[(f - 1) * 4] + a[f * 4 + 1] * a[(f - 1) * 4 + 1]
        + a[f * 4 + 2] * a[(f - 1) * 4 + 2] + a[f * 4 + 3] * a[(f - 1) * 4 + 3];
      if (d < 0) for (let k = 0; k < 4; k++) a[f * 4 + k] = -a[f * 4 + k];
    }
  }
}

function writeClipGlb(json, bin, joints, rotArr, transArr, frameTimes, clipName) {
  const N = frameTimes.length;
  makeQuatContinuous(joints, rotArr, N);
  const chunks = [];
  let binLen = json.buffers[0].byteLength;
  const base = bin.subarray(0, binLen);
  const addAccessor = (arr, type, count, minmax) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: binLen, byteLength: bytes.byteLength });
    chunks.push(bytes);
    binLen += bytes.byteLength;
    const acc = { bufferView: json.bufferViews.length - 1, componentType: 5126, count, type };
    if (minmax) Object.assign(acc, minmax);
    json.accessors.push(acc);
    return json.accessors.length - 1;
  };
  const timeAcc = addAccessor(new Float32Array(frameTimes), 'SCALAR', N, {
    min: [frameTimes[0]], max: [frameTimes[N - 1]],
  });
  const samplers = [], channels = [];
  for (const n of joints) {
    const rAcc = addAccessor(rotArr.get(n), 'VEC4', N);
    const tAcc = addAccessor(transArr.get(n), 'VEC3', N);
    samplers.push({ input: timeAcc, output: rAcc, interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node: n, path: 'rotation' } });
    samplers.push({ input: timeAcc, output: tAcc, interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node: n, path: 'translation' } });
  }
  json.animations = [{ name: clipName ?? 'mixamo_clip', samplers, channels }];
  json.buffers[0].byteLength = binLen;
  return writeGlb(json, [base, ...chunks]);
}

function retargetFbxToGlb(FBXLoaderClass, fbxBuffer, skeletonBuffer, { clipName } = {}) {
  const fbx = new FBXLoaderClass().parse(fbxBuffer, '');
  fbx.updateMatrixWorld(true);
  const clip = fbx.animations[0];
  if (!clip) throw new Error('FBX contains no animation clip');

  const srcBones = [];
  fbx.traverse(o => { if (o.isBone) srcBones.push(o); });
  const srcIdx = new Map(srcBones.map((b, i) => [vsShort(b.name), i]));
  const hipsI = srcIdx.get('Hips');
  if (hipsI === undefined) throw new Error('No mixamorig:Hips bone in FBX');

  const srcBase = srcBones[hipsI].parent ? srcBones[hipsI].parent.matrixWorld.clone() : new THREE.Matrix4();
  const srcRest = srcBones.map(b => ({ p: b.position.clone(), q: b.quaternion.clone() }));
  const interps = new Map();
  let times = null, fallbackTimes = null;

  for (const tr of clip.tracks) {
    const dot = tr.name.lastIndexOf('.');
    if (dot < 0) continue;
    const bn = tr.name.slice(0, dot), prop = tr.name.slice(dot + 1);
    const i = srcIdx.get(vsShort(bn));
    if (i === undefined || (prop !== 'position' && prop !== 'quaternion')) continue;
    interps.set(`${i}.${prop}`, tr.createInterpolant());
    if (i === hipsI && prop === 'position') times = Array.from(tr.times);
    if (!fallbackTimes || tr.times.length > fallbackTimes.length) fallbackTimes = Array.from(tr.times);
  }
  if (!times) times = fallbackTimes;
  if (!times || !times.length) throw new Error('FBX animation has no keyframe times');

  const frameTimes = times.map(t => t - times[0]);
  const N = frameTimes.length;
  const srcLocals = t => srcBones.map((_, i) => {
    let p = srcRest[i].p, q = srcRest[i].q;
    const pI = interps.get(`${i}.position`), qI = interps.get(`${i}.quaternion`);
    if (pI) { const v = pI.evaluate(t); p = new THREE.Vector3(v[0], v[1], v[2]); }
    if (qI) { const v = qI.evaluate(t); q = new THREE.Quaternion(v[0], v[1], v[2], v[3]); }
    return { p, q };
  });
  const srcWorlds = locals => {
    const W = new Array(srcBones.length);
    for (let i = 0; i < srcBones.length; i++) {
      const b = srcBones[i];
      const pIdx = b.parent && b.parent.isBone ? srcBones.indexOf(b.parent) : -1;
      W[i] = (pIdx >= 0 ? W[pIdx] : srcBase).clone().multiply(new THREE.Matrix4().compose(locals[i].p, locals[i].q, VSPLAT_ONE));
    }
    return W;
  };
  const srcRestW = srcWorlds(srcRest);
  const srcRestPos = i => vsPosOf(srcRestW[i]);

  const { json, bin } = readGlb(skeletonBuffer);
  const nodes = json.nodes;
  if (!json.skins?.[0]?.joints?.length) throw new Error('Skeleton GLB has no skin joints.');
  const joints = json.skins[0].joints;
  const jointSet = new Set(joints);
  const tgtParent = new Map();
  for (const j of joints) for (const c of nodes[j].children ?? []) if (jointSet.has(c)) tgtParent.set(c, j);
  const rootNode = joints.find(j => !tgtParent.has(j));
  const tgtOrder = [];
  (function walk(n) {
    tgtOrder.push(n);
    for (const c of nodes[n].children ?? []) if (jointSet.has(c)) walk(c);
  })(rootNode);
  if (tgtOrder.length !== joints.length) throw new Error('Skeleton joint hierarchy is not one tree');

  const tgtByName = new Map(joints.map(j => [nodes[j].name, j]));
  const restT = new Map(joints.map(n => [n, new THREE.Vector3(...(nodes[n].translation ?? [0, 0, 0]))]));
  const nodeLocal = n => new THREE.Matrix4().compose(
    new THREE.Vector3(...(n.translation ?? [0, 0, 0])),
    new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
    new THREE.Vector3(...(n.scale ?? [1, 1, 1]))
  );
  const W0 = new Map();
  for (const n of tgtOrder) {
    const p = tgtParent.get(n);
    W0.set(n, (p === undefined ? new THREE.Matrix4() : W0.get(p).clone()).multiply(nodeLocal(nodes[n])));
  }
  const W0rot = new Map(tgtOrder.map(n => [n, vsQuatOf(W0.get(n))]));
  const tgtRestPos = n => vsPosOf(W0.get(n));
  const tPos = name => tgtRestPos(tgtByName.get(name));
  const sPos = name => srcRestPos(srcIdx.get(name));

  const anatomyBasis = (up, lat) => {
    const u = up.clone().normalize();
    const l = lat.clone().sub(u.clone().multiplyScalar(lat.dot(u))).normalize();
    const f = new THREE.Vector3().crossVectors(l, u).normalize();
    return new THREE.Matrix4().makeBasis(l, u, f);
  };
  const Ms = anatomyBasis(sPos('Head').sub(sPos('Hips')), sPos('LeftArm').sub(sPos('RightArm')));
  const Mt = anatomyBasis(tPos('head').sub(tPos('pelvis')), tPos('upperarm_l').sub(tPos('upperarm_r')));
  const B = new THREE.Matrix4().multiplyMatrices(Mt, Ms.clone().transpose());
  const qB = vsQuatOf(B);
  const qBinv = qB.clone().invert();
  const scale = tPos('pelvis').distanceTo(tPos('foot_l')) / sPos('Hips').distanceTo(sPos('LeftFoot'));

  const pairs = [];
  for (const [sName, tName] of Object.entries(VSPLAT_MAP)) {
    const s = srcIdx.get(sName), t = tgtByName.get(tName);
    if (s !== undefined && t !== undefined) pairs.push({ s, t, sName });
  }
  const srcOfTgt = new Map(pairs.map(p => [p.t, p.s]));
  const isDescendant = (m, n) => {
    for (let p = tgtParent.get(m); p !== undefined; p = tgtParent.get(p)) if (p === n) return true;
    return false;
  };
  const childInfo = new Map();
  for (const { s, t, sName } of pairs) {
    const cands = srcBones[s].children
      .filter(c => c.isBone && VSPLAT_MAP[vsShort(c.name)] !== undefined
        && tgtByName.has(VSPLAT_MAP[vsShort(c.name)])
        && isDescendant(tgtByName.get(VSPLAT_MAP[vsShort(c.name)]), t))
      .map(c => srcBones.indexOf(c));
    if (!cands.length) continue;
    const ci = cands.find(i => vsShort(srcBones[i].name) === VSPLAT_PREFER_CHILD[sName]) ?? cands[0];
    const u0 = srcRestPos(ci).sub(srcRestPos(s)).normalize().applyQuaternion(qB);
    const t0 = tgtRestPos(tgtByName.get(VSPLAT_MAP[vsShort(srcBones[ci].name)])).sub(tgtRestPos(t)).normalize();
    childInfo.set(t, { sChild: ci, u0, t0 });
  }

  const rotArr = new Map(joints.map(n => [n, new Float32Array(N * 4)]));
  const transArr = new Map(joints.map(n => [n, new Float32Array(N * 3)]));
  for (let f = 0; f < N; f++) {
    const Ws = srcWorlds(srcLocals(times[f]));
    const Dt = new Map();
    for (const n of tgtOrder) {
      if (n === rootNode) { Dt.set(n, new THREE.Quaternion()); continue; }
      if (!srcOfTgt.has(n)) { Dt.set(n, Dt.get(tgtParent.get(n)).clone()); continue; }
      const si = srcOfTgt.get(n);
      const Ds = vsQuatOf(Ws[si]).multiply(vsQuatOf(srcRestW[si]).invert());
      const Dfull = qB.clone().multiply(Ds).multiply(qBinv);
      const ci = childInfo.get(n);
      if (!ci) { Dt.set(n, Dfull); continue; }
      const uF = vsPosOf(Ws[ci.sChild]).sub(vsPosOf(Ws[si])).normalize().applyQuaternion(qB);
      const theta = 2 * Math.atan2(new THREE.Vector3(Dfull.x, Dfull.y, Dfull.z).dot(ci.u0), Dfull.w);
      const twist = new THREE.Quaternion().setFromAxisAngle(ci.t0, theta);
      const swing = new THREE.Quaternion().setFromUnitVectors(ci.t0, uF);
      Dt.set(n, swing.multiply(twist));
    }
    const dy = vsPosOf(Ws[hipsI]).sub(vsPosOf(srcRestW[hipsI])).applyQuaternion(qB).multiplyScalar(scale).y;
    for (const n of tgtOrder) {
      const wGlb = Dt.get(n).clone().multiply(W0rot.get(n));
      let rOut;
      if (n === rootNode) rOut = new THREE.Quaternion();
      else if (tgtParent.get(n) === rootNode) rOut = wGlb;
      else {
        const p = tgtParent.get(n);
        rOut = Dt.get(p).clone().multiply(W0rot.get(p)).invert().multiply(wGlb);
      }
      const tOut = restT.get(n).clone();
      if (n === tgtByName.get('pelvis')) tOut.y += dy;
      if (n === rootNode) tOut.set(0, 0, 0);
      rotArr.get(n).set([rOut.x, rOut.y, rOut.z, rOut.w], f * 4);
      transArr.get(n).set([tOut.x, tOut.y, tOut.z], f * 3);
    }
  }
  return writeClipGlb(json, bin, joints, rotArr, transArr, frameTimes, clipName);
}

// ---------------------------------------------------------------------------
// Atmospheric Fallbacks
// ---------------------------------------------------------------------------
function makeFallbackTexture(type = 'frame', label = '') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = type === 'memory' ? 512 : 384;
  const ctx = c.getContext('2d');
  if (type === 'family') {
    const g = ctx.createRadialGradient(256, 170, 24, 256, 192, 270);
    g.addColorStop(0, '#ffd89b'); g.addColorStop(0.55, '#8c5a3e'); g.addColorStop(1, '#14131a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = 'rgba(255,240,210,0.92)';
    const person = (x, y, r, w, h) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.roundRect(x - w / 2, y + r + 8, w, h, 26); ctx.fill();
    };
    person(170, 150, 34, 86, 175);
    person(342, 156, 31, 78, 168);
    ctx.fillStyle = 'rgba(255,214,148,0.96)';
    person(256, 198, 25, 62, 134);
  } else {
    const g = ctx.createLinearGradient(0, 0, 512, 384);
    g.addColorStop(0, '#2a2622'); g.addColorStop(0.55, '#4b433b'); g.addColorStop(1, '#14161a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = 'rgba(240,224,200,0.55)';
    ctx.beginPath(); ctx.arc(256, 145, 42, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.roundRect(190, 200, 132, 145, 32); ctx.fill();
    ctx.direction = 'rtl'; ctx.textAlign = 'center';
    ctx.font = 'bold 28px "Cairo", Tahoma, sans-serif';
    ctx.fillStyle = 'rgba(255,244,225,0.85)';
    ctx.fillText(label || 'صورة', 256, 336);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDrugFallback() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.24, 0.085),
    new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.36, metalness: 0.55, emissive: 0x3b131a, emissiveIntensity: 0.55 })
  );
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.184, 0.028, 0.089),
    new THREE.MeshStandardMaterial({ color: 0x6b222c, roughness: 0.3, metalness: 0.35, emissive: 0x5c1824, emissiveIntensity: 0.65 })
  );
  band.position.y = 0.04;
  group.add(body, band);
  return group;
}

export function buildQuranFallback() {
  const group = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x0b3d2e, roughness: 0.44, metalness: 0.28, emissive: 0x08261c, emissiveIntensity: 0.38 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be63, roughness: 0.22, metalness: 0.92, emissive: 0x9c721a, emissiveIntensity: 0.32 });
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd4, roughness: 0.85, emissive: 0xffdf99, emissiveIntensity: 0.14 });
  const book = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.056), coverMat);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.304, 0.042), pagesMat); pages.position.x = 0.008;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.322, 0.062), goldMat); spine.position.x = -0.114;
  const frameGeo = new THREE.RingGeometry(0.055, 0.068, 8);
  const fFront = new THREE.Mesh(frameGeo, goldMat); fFront.position.set(0.01, 0, 0.0295);
  const fBack = fFront.clone(); fBack.rotation.y = Math.PI; fBack.position.z = -0.0295;
  book.add(cover, pages, spine, fFront, fBack);
  book.rotation.x = -0.2; group.add(book);
  return group;
}

function buildCharacterFallback({ color = 0xd6cfc7, emissive = 0x1a1f28, pose = 'standing' } = {}) {
  const root = new THREE.Group();
  root.renderOrder = 15;
  const mat = new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity: 0.42, roughness: 0.62, metalness: 0.08,
    transparent: true, opacity: 0.95, fog: false,
  });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 8, 16), mat); torso.position.y = 1.12;
  const headPivot = new THREE.Group(); headPivot.position.y = 1.54;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), mat); head.position.y = 0.09; headPivot.add(head);
  const armL = new THREE.Group(); armL.position.set(-0.24, 1.38, 0);
  const armLM = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.46, 6, 12), mat); armLM.position.y = -0.24; armL.add(armLM);
  const armR = new THREE.Group(); armR.position.set(0.24, 1.38, 0);
  const armRM = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.46, 6, 12), mat); armRM.position.y = -0.24; armR.add(armRM);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.68, 6, 12), mat); legL.position.set(-0.1, 0.44, 0);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.68, 6, 12), mat); legR.position.set(0.1, 0.44, 0);
  root.add(torso, headPivot, armL, armR, legL, legR);

  let elapsed = 0;
  return {
    object: root, isVsplat: false, hasAnimation: true,
    update(dt) {
      elapsed += dt;
      if (pose === 'broken') {
        const lift = THREE.MathUtils.clamp((elapsed - 5) / 7, 0, 1);
        torso.rotation.x = THREE.MathUtils.lerp(0.38, 0.05, lift);
        torso.position.x = (1 - lift * 0.7) * Math.sin(elapsed * 26) * 0.008;
        headPivot.rotation.x = THREE.MathUtils.lerp(0.55, -0.05, lift);
        armL.rotation.x = THREE.MathUtils.lerp(-0.5, -0.1, lift);
        armR.rotation.x = THREE.MathUtils.lerp(-0.5, -0.1, lift);
      } else if (pose === 'openArms') {
        const b = Math.sin(elapsed * 1.4) * 0.03;
        armL.rotation.x = -1.15 + b; armL.rotation.z = 0.25;
        armR.rotation.x = -1.15 - b; armR.rotation.z = -0.25;
      } else {
        torso.position.y = 1.12 + Math.sin(elapsed * 1.6) * 0.014;
      }
    },
    setOpacity(a) { mat.opacity = THREE.MathUtils.clamp(a, 0, 1); root.visible = a > 0.01; },
    stop() {},
    dispose() { root.traverse(n => { n.geometry?.dispose?.(); }); mat.dispose(); },
    getCenterWorld(t = new THREE.Vector3()) { return root.getWorldPosition(t).add(new THREE.Vector3(0, 1.1, 0)); },
  };
}

// ---------------------------------------------------------------------------
// Asset Manager (pre-decodes spring.spz & mosque.spz ahead of time!)
// ---------------------------------------------------------------------------
export class AssetManager {
  constructor({ onLog = console.warn } = {}) {
    this.onLog = onLog;
    this.gltfLoader = new GLTFLoader();
    this.FBXLoaderClass = null;
    this.skeletonBytes = null;
    this.skeletonJointCount = 0;
    this.skeletonPromise = null;
    this.byteCache = new Map();
    this.splatCache = new Map(); // Stores pre-decoded SplatMesh wrapper promises!
    this.textureCache = new Map();
    this.manifestCache = null;
    this.warned = new Set();
  }

  warnOnce(key, msg) {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.warn('[AssetManager]', msg);
    this.onLog(msg);
  }

  async ensureFBXLoader() {
    if (!this.FBXLoaderClass) {
      const m = await import('three/addons/loaders/FBXLoader.js');
      this.FBXLoaderClass = m.FBXLoader;
    }
    return this.FBXLoaderClass;
  }

  async fetchBytes(url) {
    if (this.byteCache.has(url)) return this.byteCache.get(url);
    const p = fetch(url, { cache: 'default' }).then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    }).catch(err => {
      this.byteCache.delete(url);
      throw err;
    });
    this.byteCache.set(url, p);
    return p;
  }

  loadDefaultSkeleton() {
    if (this.skeletonPromise) return this.skeletonPromise;
    this.skeletonPromise = (async () => {
      try {
        const url = new URL('./models/skeleton.glb', import.meta.url).href;
        const bytes = await this.fetchBytes(url);
        const { json } = readGlb(bytes);
        const joints = json.skins?.[0]?.joints;
        if (!joints?.length) throw new Error('skeleton.glb has no skin joints.');
        this.skeletonBytes = bytes;
        this.skeletonJointCount = joints.length;
        return true;
      } catch (err) {
        this.skeletonBytes = null;
        this.warnOnce('skel', `تعذّر تحميل models/skeleton.glb (${err.message}).`);
        return false;
      }
    })();
    return this.skeletonPromise;
  }

  /**
   * Pre-fetches AND pre-decodes a SplatMesh in the background so it displays instantly on entry!
   */
  warmSplat(url, rotationX = 0, lod = true) {
    if (this.splatCache.has(url)) return this.splatCache.get(url);
    const p = (async () => {
      try {
        const bytes = await this.fetchBytes(url);
        const splat = new SplatMesh({ fileBytes: bytes.slice(0), fileName: url.split('/').pop(), lod });
        await splat.initialized;
        splat.frustumCulled = false;
        splat.rotation.x = rotationX;
        splat.renderOrder = -10;
        splat.traverse?.(n => {
          n.renderOrder = -10;
          const mats = Array.isArray(n.material) ? n.material : (n.material ? [n.material] : []);
          for (const m of mats) m.depthWrite = false;
        });
        splat.updateMatrixWorld(true);
        return {
          object: splat,
          isFallback: false,
          setOpacity(a) {
            const v = THREE.MathUtils.clamp(a, 0, 1);
            splat.opacity = v;
            splat.visible = v > 0.01;
          },
          flip() {
            splat.rotation.x = Math.abs(splat.rotation.x) > 1.0 ? 0 : Math.PI;
            splat.updateMatrixWorld(true);
            return splat.rotation.x;
          },
          setRotationX(rad) {
            splat.rotation.x = rad;
            splat.updateMatrixWorld(true);
          },
          dispose() { /* kept warm in cache; call evictSplat() only if low VRAM */ },
        };
      } catch (err) {
        this.splatCache.delete(url);
        this.warnOnce(url, `لم يُعثر على ${url} (${err.message})`);
        return null;
      }
    })();
    this.splatCache.set(url, p);
    return p;
  }

  /**
   * Non-blocking preload of all assets (storm.spz completely removed!).
   * Immediately starts pre-decoding spring.spz and mosque.spz in the background.
   */
  preloadAll(spzRotations = { spring: 0, mosque: 0 }) {
    const all = [
      './audio/motivation.mp3',
      './models/skeleton.glb',
      './models/myfriend.fbx',
      './models/mom.fbx',
      './models/dad.fbx',
      './models/drug.glb',
      './models/quran.glb',
      './models/myfriend.vsplat',
      './models/mom.vsplat',
      './models/dad.vsplat',
      './pictures/manifest.json',
    ];
    for (const u of all) this.fetchBytes(u).catch(() => {});

    // Start decoding spring.spz right away so Scene 2 opens instantaneously!
    this.warmSplat('./models/spring.spz', spzRotations.spring ?? 0, true);
    // Queue mosque.spz shortly after so spring.spz gets full priority first
    setTimeout(() => this.warmSplat('./models/mosque.spz', spzRotations.mosque ?? 0, true), 1500);

    this.loadPictureManifest().then(m => {
      for (const f of m.frames) this.loadTextureSafe(f, 'frame');
      this.loadTextureSafe(m.family, 'family');
      for (const mem of m.memories) this.loadTextureSafe(mem, 'memory');
    }).catch(() => {});
  }

  loadSplat(url, { rotationX = 0, lod = true } = {}) {
    return this.warmSplat(url, rotationX, lod);
  }

  async loadVSplatCharacter({ modelUrl, animUrl, fallbackPose = 'standing', fallbackColor = 0xd6cfc7, fallbackEmissive = 0x1a1f28 }) {
    try {
      const modelBytes = await this.fetchBytes(modelUrl);
      const model = await new VSplatLoader().parseAsync(modelBytes.slice(0));
      model.renderOrder = 15;
      model.frustumCulled = false;
      model.traverse(n => {
        n.userData.isVsplat = true;
        n.frustumCulled = false;
        n.renderOrder = 15;
        const mats = Array.isArray(n.material) ? n.material : (n.material ? [n.material] : []);
        for (const m of mats) {
          m.fog = false;
          m.depthWrite = false;
          m.depthTest = false;
        }
      });

      let clip = null;
      if (animUrl) {
        try {
          const ext = animUrl.split('.').pop().toLowerCase();
          let animBytes = await this.fetchBytes(animUrl);
          if (ext === 'fbx') {
            await this.loadDefaultSkeleton();
            if (!this.skeletonBytes) throw new Error('models/skeleton.glb missing');
            const FBXLoaderClass = await this.ensureFBXLoader();
            animBytes = retargetFbxToGlb(FBXLoaderClass, animBytes.slice(0), this.skeletonBytes, {
              clipName: animUrl.split('/').pop().replace(/\.fbx$/i, ''),
            });
          }
          clip = await new SplatClipLoader().parseAsync(animBytes.slice(0));
          if (clip) {
            try { model.play(clip, { loop: true }); } catch { model.play(clip); }
            model.paused = false;
            if (typeof model.time === 'number') model.time = 0;
            model.update?.(0);
          }
        } catch (animErr) {
          this.warnOnce(animUrl, `تعذّر ربط أنيميشن ${animUrl}: ${animErr.message}`);
        }
      }

      return {
        object: model, isVsplat: true, hasAnimation: Boolean(clip),
        update(dt) { if (clip && !model.paused && typeof model.update === 'function') model.update(dt); },
        setOpacity(a) {
          model.visible = a > 0.01;
          model.traverse?.(n => { if (n.opacity !== undefined) n.opacity = THREE.MathUtils.clamp(a, 0, 1); });
        },
        stop() { try { model.stop?.(); } catch {} },
        dispose() { try { model.stop?.(); } catch {} model.traverse?.(n => { if (n.dispose) n.dispose(); }); },
        getCenterWorld(t = new THREE.Vector3()) { return model.getWorldPosition(t).add(new THREE.Vector3(0, 1.05, 0)); },
      };
    } catch (err) {
      this.warnOnce(modelUrl, `لم يُعثر على ${modelUrl} (${err.message}) — شخصية بديلة.`);
      return buildCharacterFallback({ color: fallbackColor, emissive: fallbackEmissive, pose: fallbackPose });
    }
  }

  async loadGlbOrFallback(url, fallbackBuilder, targetHeight = null) {
    try {
      const bytes = await this.fetchBytes(url);
      const gltf = await new Promise((res, rej) => this.gltfLoader.parse(bytes.slice(0), '', res, rej));
      const obj = gltf.scene;
      if (targetHeight) {
        const s = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
        if (s.y > 0.001) obj.scale.multiplyScalar(targetHeight / s.y);
      }
      obj.traverse(n => { n.renderOrder = 22; });
      return {
        object: obj, isFallback: false,
        dispose() { obj.traverse(n => { n.geometry?.dispose?.(); (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m?.dispose?.()); }); },
      };
    } catch (err) {
      this.warnOnce(url, `لم يُعثر على ${url} (${err.message}) — مجسم بديل.`);
      const obj = fallbackBuilder();
      obj.traverse(n => { n.renderOrder = 22; });
      return {
        object: obj, isFallback: true,
        dispose() { obj.traverse(n => { n.geometry?.dispose?.(); (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m?.dispose?.()); }); },
      };
    }
  }

  loadDrugModel(url = './models/drug.glb') { return this.loadGlbOrFallback(url, buildDrugFallback, 0.24); }
  loadQuranModel(url = './models/quran.glb') { return this.loadGlbOrFallback(url, buildQuranFallback, 0.34); }

  async loadPictureManifest() {
    if (this.manifestCache) return this.manifestCache;
    const norm = n => {
      const s = String(n || '').trim();
      if (!s) return '';
      return (s.startsWith('./') || s.startsWith('http') || s.startsWith('/')) ? s : `./pictures/${s}`;
    };
    try {
      const res = await fetch('./pictures/manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (Array.isArray(json)) {
        const list = json.map(norm).filter(Boolean);
        this.manifestCache = {
          frames: list.filter(u => /frame/i.test(u)),
          family: list.find(u => /family/i.test(u)) || './pictures/family.png',
          memories: list.filter(u => /memory/i.test(u)),
        };
      } else {
        this.manifestCache = {
          frames: (json.frames || json.images || []).map(norm).filter(Boolean),
          family: json.family ? norm(json.family) : './pictures/family.png',
          memories: (json.memories || []).map(norm).filter(Boolean),
        };
      }
      if (!this.manifestCache.frames.length) this.manifestCache.frames = ['./pictures/frame1.png', './pictures/frame2.png', './pictures/frame3.png'];
      if (!this.manifestCache.memories.length) this.manifestCache.memories = ['./pictures/memory1.png', './pictures/memory2.png', './pictures/memory3.png'];
    } catch (err) {
      this.warnOnce('manifest', `لم يُعثر على pictures/manifest.json (${err.message}).`);
      this.manifestCache = {
        frames: ['./pictures/frame1.png', './pictures/frame2.png', './pictures/frame3.png'],
        family: './pictures/family.png',
        memories: ['./pictures/memory1.png', './pictures/memory2.png', './pictures/memory3.png'],
      };
    }
    return this.manifestCache;
  }

  async loadTextureSafe(url, fallbackType = 'frame', label = '') {
    if (this.textureCache.has(url)) return this.textureCache.get(url);
    const loader = new THREE.TextureLoader();
    const base = url.replace(/\.(png|jpe?g|webp)$/i, '');
    const unique = [...new Set([url, `${base}.png`, `${base}.jpg`, `${base}.jpeg`, `${base}.webp`])];

    const promise = (async () => {
      for (const candidate of unique) {
        const tex = await new Promise(resolve => {
          loader.load(candidate, loaded => {
            loaded.colorSpace = THREE.SRGBColorSpace;
            loaded.anisotropy = 4;
            loaded.minFilter = THREE.LinearMipmapLinearFilter;
            resolve(loaded);
          }, undefined, () => resolve(null));
        });
        if (tex) return tex;
      }
      this.warnOnce(url, `تعذّر تحميل ${url} — عرض بديل.`);
      return makeFallbackTexture(fallbackType, label);
    })();
    this.textureCache.set(url, promise);
    return promise;
  }
}
// END OF models.js