import * as THREE from 'three';
// لوحة نص عربي: canvas باتجاه RTL على سطح ثلاثي الأبعاد
export function textPanel(text,width=.9){
 const c=document.createElement('canvas');c.width=1024;c.height=512;
 const g=c.getContext('2d');g.direction='rtl';g.textAlign='center';g.textBaseline='middle';
 g.font='600 58px "Noto Naskh Arabic","Noto Sans Arabic",serif';g.fillStyle='#fff6df';g.shadowColor='#ffc66b';g.shadowBlur=24;
 const lines=[];let line='';
 for(const w of text.split(' ')){const t=line?line+' '+w:w;if(g.measureText(t).width>940&&line){lines.push(line);line=w}else line=t}
 lines.push(line);
 lines.forEach((l,i)=>g.fillText(l,512,256+(i-(lines.length-1)/2)*96));
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(width,width/2),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false}));
 m.renderOrder=10;
 m.userData.dispose=()=>{m.removeFromParent();map.dispose();m.geometry.dispose();m.material.dispose()};
 return m;
}
export function touchTarget(label='المس هنا بيدك'){
 const g=new THREE.Group();
 const orb=new THREE.Mesh(new THREE.SphereGeometry(.07,24,16),new THREE.MeshBasicMaterial({color:0xffd28a,transparent:true,opacity:.8}));
 const text=textPanel(label,.5);text.position.y=.17;g.add(orb,text);
 g.userData.dispose=()=>{text.userData.dispose();orb.geometry.dispose();orb.material.dispose();g.removeFromParent()};
 return g;
}
const p=new THREE.Vector3(),to=new THREE.Vector3();
export const touching=(hands,obj,r=.1)=>hands.list.find(h=>h.active&&h.tip.distanceTo(obj.getWorldPosition(p))<r);
// رفع الكف نحو الوجه 3 ثوانٍ = توقف
export function stopGesture(hands,camera,onStop){
 let held=0;
 return dt=>{
  camera.getWorldPosition(p);
  const up=hands.list.some(h=>h.active&&h.normal.lengthSq()>0&&h.wrist.distanceTo(p)<.5&&h.normal.dot(to.subVectors(p,h.wrist).normalize())>.7);
  held=up?held+dt:0;
  if(held>=3){held=0;onStop()}
 };
}
