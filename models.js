import * as THREE from 'three';
import {SplatMesh} from '@sparkjsdev/spark';
import {VSplatLoader,SplatClipLoader} from '@viggle/splat-engine-three';
const say=t=>console.log('[models]',t);
let fbxLoader=null;
// Mixamo FBX -> VSplat skeleton animation conversion (same fixed anatomy bridge as the source engine).
let FBXLoaderClass = null;
    const BONE_ALIASES = {
      pelvis:'hips', hip:'hips', root:'hips', rootmotion:'hips', waist:'hips', cog:'hips',
      abdomen:'spine', spine01:'spine', spine1:'spine1', spine02:'spine1', midspine:'spine1',
      chest:'spine2', upperchest:'spine2', spine03:'spine2', spine3:'spine2', ribcage:'spine2',
      neck01:'neck', neck1:'neck',
      collarl:'leftshoulder', claviclel:'leftshoulder', lclavicle:'leftshoulder', shoulderl:'leftshoulder', leftclavicle:'leftshoulder', leftcollar:'leftshoulder',
      collarr:'rightshoulder', clavicler:'rightshoulder', rclavicle:'rightshoulder', shoulderr:'rightshoulder', rightclavicle:'rightshoulder', rightcollar:'rightshoulder',
      upperarml:'leftarm', lupperarm:'leftarm', arml:'leftarm', leftupperarm:'leftarm',
      upperarmr:'rightarm', rupperarm:'rightarm', armr:'rightarm', rightupperarm:'rightarm',
      lowerarml:'leftforearm', llowerarm:'leftforearm', forearml:'leftforearm', leftlowerarm:'leftforearm',
      lowerarmr:'rightforearm', rlowerarm:'rightforearm', forearmr:'rightforearm', rightlowerarm:'rightforearm',
      handl:'lefthand', lhand:'lefthand', wristl:'lefthand', leftwrist:'lefthand',
      handr:'righthand', rhand:'righthand', wristr:'righthand', rightwrist:'righthand',
      thighl:'leftupleg', upperlegl:'leftupleg', lthigh:'leftupleg', leftthigh:'leftupleg', leftupperleg:'leftupleg',
      thighr:'rightupleg', upperlegr:'rightupleg', rthigh:'rightupleg', rightthigh:'rightupleg', rightupperleg:'rightupleg',
      calfl:'leftleg', shinl:'leftleg', lowerlegl:'leftleg', lcalf:'leftleg', leftcalf:'leftleg', leftshin:'leftleg', leftlowerleg:'leftleg',
      calfr:'rightleg', shinr:'rightleg', lowerlegr:'rightleg', rcalf:'rightleg', rightcalf:'rightleg', rightshin:'rightleg', rightlowerleg:'rightleg',
      footl:'leftfoot', lfoot:'leftfoot', anklel:'leftfoot', leftankle:'leftfoot',
      footr:'rightfoot', rfoot:'rightfoot', ankler:'rightfoot', rightankle:'rightfoot',
      toel:'lefttoebase', toebasel:'lefttoebase', lefttoe:'lefttoebase', balll:'lefttoebase', leftball:'lefttoebase',
      toer:'righttoebase', toebaser:'righttoebase', righttoe:'righttoebase', ballr:'righttoebase', rightball:'righttoebase'
    };
    const FINGER_SUB_RE = /^(left|right)(?:hand)?(thumb|index|middle|ring|pinky)(?:finger)?0?([1-4])$/;
    function canonicalBoneKey(rawName) {
      let s = String(rawName || '').replace(/^mixamorig\d*:?/i, '').replace(/^(armature|character\d*|bip\d*|def|org|mch)[_:\-]?/i, '').replace(/\.\d+$/, '').toLowerCase();
      if (/([._\-])l$/.test(s) || /_left$/.test(s)) s = 'left' + s.replace(/([._\-]l|_left)$/, '');
      else if (/([._\-])r$/.test(s) || /_right$/.test(s)) s = 'right' + s.replace(/([._\-]r|_right)$/, '');
      else if (/^l[._\-]/.test(s)) s = 'left' + s.slice(2);
      else if (/^r[._\-]/.test(s)) s = 'right' + s.slice(2);
      s = s.replace(/[^a-z0-9]/g, '');
      const fm = s.match(FINGER_SUB_RE);
      if (fm) return `${fm[1]}hand${fm[2]}${fm[3]}`;
      return BONE_ALIASES[s] || s;
    }

    async function getFBXLoader() {
      if (!fbxLoader) {
        const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
        FBXLoaderClass = FBXLoader;
        fbxLoader = new FBXLoader();
      }
      return fbxLoader;
    }

    let vsplatSkeletonBytes = null, vsplatSkeletonName = '', vsplatBaking = false;
    let defaultSkeletonPromise = null;
    let cachedSkelTemplate = null, defaultVSplatSkelPromise = null;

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
    const VSPLAT_PREFER_CHILD = { Hips: 'Spine', Spine2: 'Neck', LeftHand: 'LeftHandMiddle1', RightHand: 'RightHandMiddle1' };
    const VSPLAT_ONE = new THREE.Vector3(1, 1, 1);
    const vsShort = n => String(n || '').replace(/^mixamorig\d*:?/, '');
    const vsPosOf = m => new THREE.Vector3().setFromMatrixPosition(m);
    const vsQuatOf = m => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); return q; };

    function readGlb(buffer) {
      const ab = buffer instanceof ArrayBuffer ? buffer : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
      const dv = new DataView(ab);
      if (new TextDecoder().decode(new Uint8Array(ab, 0, 4)) !== 'glTF') throw new Error('Skeleton file is not a GLB');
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
      for (const a of arrs) { out.set(new Uint8Array(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength), o); o += a.byteLength; }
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
          const d = a[f * 4] * a[(f - 1) * 4] + a[f * 4 + 1] * a[(f - 1) * 4 + 1] + a[f * 4 + 2] * a[(f - 1) * 4 + 2] + a[f * 4 + 3] * a[(f - 1) * 4 + 3];
          if (d < 0) for (let k = 0; k < 4; k++) a[f * 4 + k] = -a[f * 4 + k];
        }
      }
    }
    function bakeFrameTimes(bake) {
      const M = Math.max(2, Math.ceil(bake.duration * bake.fps) + 1);
      return Array.from({ length: M }, (_, k) => k / bake.fps);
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
      const timeAcc = addAccessor(new Float32Array(frameTimes), 'SCALAR', N, { min: [frameTimes[0]], max: [frameTimes[N - 1]] });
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

    function retargetFbxToGlb(fbxBuffer, skeletonBuffer, { clipName, bake, blinkFace } = {}) {
      const fbx = new FBXLoaderClass().parse(fbxBuffer, '');
      fbx.updateMatrixWorld(true);
      const clip = fbx.animations[0];
      if (!clip) throw new Error('FBX contains no animation');

      const srcBones = [];
      fbx.traverse(o => { if (o.isBone) srcBones.push(o); });
      const srcIdx = new Map(srcBones.map((b, i) => [vsShort(b.name), i]));
      const hipsI = srcIdx.get('Hips');
      if (hipsI === undefined) throw new Error('No mixamorigHips bone in the FBX');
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
      const srcT0 = times[0], srcDur = times[times.length - 1] - times[0];
      const frameTimes = bake ? bakeFrameTimes(bake) : times.map(t => t - times[0]);
      const evalTimes = bake ? frameTimes.map(t => srcT0 + (srcDur > 0 ? t % srcDur : 0)) : times;
      const N = frameTimes.length;
      const face = bake?.face ?? blinkFace ?? null;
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
      (function walk(n) { tgtOrder.push(n); for (const c of nodes[n].children ?? []) if (jointSet.has(c)) walk(c); })(rootNode);
      if (tgtOrder.length !== joints.length) throw new Error('Skeleton joint hierarchy is not one tree');
      const tgtByName = new Map(joints.map(j => [nodes[j].name, j]));
      const restT = new Map(joints.map(n => [n, new THREE.Vector3(...(nodes[n].translation ?? [0, 0, 0]))]));
      const nodeLocal = n => new THREE.Matrix4().compose(
        new THREE.Vector3(...(n.translation ?? [0, 0, 0])),
        new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
        new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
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
      const isDescendant = (m, n) => { for (let p = tgtParent.get(m); p !== undefined; p = tgtParent.get(p)) if (p === n) return true; return false; };
      const childInfo = new Map();
      for (const { s, t, sName } of pairs) {
        const cands = srcBones[s].children
          .filter(c => c.isBone && VSPLAT_MAP[vsShort(c.name)] !== undefined && tgtByName.has(VSPLAT_MAP[vsShort(c.name)]) && isDescendant(tgtByName.get(VSPLAT_MAP[vsShort(c.name)]), t))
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
        if (face) face.setFrame(frameTimes[f]);
        const Ws = srcWorlds(srcLocals(evalTimes[f]));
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
          else { const p = tgtParent.get(n); rOut = Dt.get(p).clone().multiply(W0rot.get(p)).invert().multiply(wGlb); }
          const tOut = restT.get(n).clone();
          if (n === tgtByName.get('pelvis')) tOut.y += dy;
          if (n === rootNode) tOut.set(0, 0, 0);
          const fo = face ? face.pose(nodes[n].name) : null;
          if (fo) { rOut.set(fo.q[0], fo.q[1], fo.q[2], fo.q[3]); tOut.set(fo.t[0], fo.t[1], fo.t[2]); }
          rotArr.get(n).set([rOut.x, rOut.y, rOut.z, rOut.w], f * 4);
          transArr.get(n).set([tOut.x, tOut.y, tOut.z], f * 3);
        }
      }
      return writeClipGlb(json, bin, joints, rotArr, transArr, frameTimes, clipName);
    }

async function ensureFBXLoader(){ if(!FBXLoaderClass){ const m=await import('three/addons/loaders/FBXLoader.js'); FBXLoaderClass=m.FBXLoader; } }
async function loadAnimation(current,file){
 if(!current || !current.userData?.isVsplat) throw new Error('Load a VSplat character first.');
 const ext=file.name.split('.').pop().toLowerCase();
 say(`Preparing animation ${file.name}…`);
 let bytes=await file.arrayBuffer();
 if(ext==='fbx'){
  if(!vsplatSkeletonBytes && defaultSkeletonPromise) await defaultSkeletonPromise;
  if(!vsplatSkeletonBytes) throw new Error('Default rig not found. Add models/skeleton.glb to the repository, then reload.');
  await ensureFBXLoader();
  const glb=retargetFbxToGlb(bytes,vsplatSkeletonBytes,{clipName:file.name.replace(/\.fbx$/i,'')});
  bytes=glb;
 }else if(ext!=='vsplat' && ext!=='glb'){
  throw new Error('Use .vsplat / animation .glb, or a Mixamo .fbx with its VSplat skeleton GLB.');
 }
 const clip=await new SplatClipLoader().parseAsync(bytes.slice(0));
 if(!clip) throw new Error('SplatClipLoader returned an empty animation clip.');
 if(typeof current.stop==='function') current.stop();
 current.userData.clip=clip;
 try{current.play(clip,{loop:true})}catch{current.play(clip)}
 current.paused=false;
 if(typeof current.time==='number') current.time=0;
 current.update(0);
 say(`Animation playing: ${file.name} (${clip.duration?.toFixed?.(2) ?? '?'} s)`);
}
async function loadDefaultSkeleton(){
 try{
  const url=new URL('./models/skeleton.glb',import.meta.url);
  const response=await fetch(url,{cache:'no-cache'});
  if(!response.ok) throw new Error(`HTTP ${response.status} while fetching ${url.pathname}`);
  const bytes=await response.arrayBuffer();
  const {json}=readGlb(bytes);
  const joints=json.skins?.[0]?.joints;
  if(!joints?.length) throw new Error('models/skeleton.glb has no skin joints.');
  vsplatSkeletonBytes=bytes;vsplatSkeletonName='models/skeleton.glb';
  say(`Default skeleton ready: ${vsplatSkeletonName} (${joints.length} joints)`);
  return true;
 }catch(err){
  vsplatSkeletonBytes=null;
  say(`Default skeleton unavailable: ${err.message}. Add models/skeleton.glb to the repository.`);
  return false;
 }
}
defaultSkeletonPromise=loadDefaultSkeleton();

async function fetchFile(url){
 const r=await fetch(url);if(!r.ok)throw new Error(`${url}: HTTP ${r.status}`);
 return new File([await r.arrayBuffer()],url.split('/').pop());
}
export async function loadSplat(url){
 const file=await fetchFile(url),bytes=await file.arrayBuffer();
 if(url.endsWith('.spz')){
  const m=new SplatMesh({fileBytes:bytes,fileName:file.name,lod:true});
  await m.initialized;m.frustumCulled=false;m.rotation.x=Math.PI;m.updateMatrixWorld(true);return m;
 }
 const m=await new VSplatLoader().parseAsync(bytes);
 m.traverse(n=>{n.userData.isVsplat=true;n.frustumCulled=false});return m;
}
export async function loadCharacter(url,anim){
 const m=await loadSplat(url);
 try{await loadAnimation(m,await fetchFile(anim))}catch(e){console.warn(e)}
 return m;
}
export function disposeModel(m){if(!m)return;try{m.stop?.()}catch{} m.removeFromParent();m.traverse?.(n=>n.dispose?.())}

// يقدّر ارتفاع أرضية splat: أكثر طبقة كثافة تحت نقطة التصوير
export function floorAlign(m){
 try{
  const bins=new Map(),v=new THREE.Vector3();m.updateMatrixWorld(true);
  m.forEachSplat((i,c,s,q,opacity)=>{
   if(opacity<.5)return;v.copy(c).applyMatrix4(m.matrixWorld);
   if(Math.hypot(v.x,v.z)>3||v.y>-.3||v.y<-5)return;
   const k=Math.round(v.y*20);bins.set(k,(bins.get(k)||0)+1);
  });
  const best=[...bins].sort((a,b)=>b[1]-a[1])[0];
  if(best)m.position.y-=best[0]/20;else console.warn('لم تُكتشف أرضية');
 }catch(e){console.warn('floorAlign',e)}
}
