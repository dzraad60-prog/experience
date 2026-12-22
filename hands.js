import * as THREE from 'three';
import {XRHandModelFactory} from 'three/addons/webxr/XRHandModelFactory.js';
import {XRControllerModelFactory} from 'three/addons/webxr/XRControllerModelFactory.js';
import {VerletChain} from './physics.js';

export function createHands(renderer,scene){
 const handModels=new XRHandModelFactory(),ctrlModels=new XRControllerModelFactory();
 const list=[0,1].map(i=>{
  const hand=renderer.xr.getHand(i),grip=renderer.xr.getControllerGrip(i),ray=renderer.xr.getController(i);
  hand.add(handModels.createHandModel(hand,'mesh'));grip.add(ctrlModels.createControllerModel(grip));
  const chain=new VerletChain();chain.mesh.visible=false;
  scene.add(hand,grip,ray,chain.mesh);
  const h={hand,grip,chain,source:null,active:false,pinch:false,pinchStart:false,trigger:false,
   tip:new THREE.Vector3(),wrist:new THREE.Vector3(),normal:new THREE.Vector3()};
  ray.addEventListener('connected',e=>h.source=e.data);
  ray.addEventListener('disconnected',()=>h.source=null);
  ray.addEventListener('selectstart',()=>h.trigger=true);
  ray.addEventListener('selectend',()=>h.trigger=false);
  return h;
 });
 const a=new THREE.Vector3(),b=new THREE.Vector3();
 function update(dt){
  for(const h of list){
   const was=h.pinch,j=h.hand.joints||{};
   const tip=j['index-finger-tip'],thumb=j['thumb-tip'],wrist=j['wrist'],ix=j['index-finger-phalanx-proximal'],pk=j['pinky-finger-phalanx-proximal'];
   h.normal.set(0,0,0);
   if(h.source?.hand&&tip&&thumb&&wrist&&ix&&pk&&h.hand.visible){
    h.active=true;tip.getWorldPosition(h.tip);wrist.getWorldPosition(h.wrist);
    const gap=thumb.getWorldPosition(a).distanceTo(h.tip);
    h.pinch=was?gap<.035:gap<.02;
    ix.getWorldPosition(a).sub(h.wrist);pk.getWorldPosition(b).sub(h.wrist);
    h.normal.crossVectors(a,b).normalize();if(h.source.handedness==='left')h.normal.negate();
   }else if(h.source&&!h.source.hand){
    h.active=true;h.grip.getWorldPosition(h.wrist);h.tip.copy(h.wrist);h.pinch=h.trigger;
   }else{h.active=false;h.pinch=false}
   h.pinchStart=h.pinch&&!was;
   h.chain.mesh.visible=h.active;
   if(h.active)h.chain.update(h.wrist,dt);else h.chain.reset();
  }
 }
 function pulse(h){h.source?.gamepad?.hapticActuators?.[0]?.pulse(.3,60)}
 return {list,update,pulse};
}
