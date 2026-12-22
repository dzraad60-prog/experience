import * as THREE from 'three';
const G=new THREE.Vector3(0,-9.8,0),d=new THREE.Vector3(),v=new THREE.Vector3();
export class VerletChain{
 constructor(n=10,len=.022){
  this.len=len;this.p=[...Array(n)].map(()=>new THREE.Vector3());this.o=this.p.map(x=>x.clone());this.ready=false;
  this.mesh=new THREE.InstancedMesh(new THREE.TorusGeometry(.012,.003,6,12),new THREE.MeshStandardMaterial({color:0x8a8f96,metalness:.9,roughness:.35}),n-1);
  this.mesh.frustumCulled=false;this.dummy=new THREE.Object3D();
 }
 reset(){this.ready=false}
 update(anchor,dt){
  const {p,o,len,dummy}=this;
  if(!this.ready){p.forEach((x,i)=>{x.copy(anchor).y-=i*len;o[i].copy(x)});this.ready=true}
  const h=Math.min(dt,1/60);
  for(let i=1;i<p.length;i++){v.subVectors(p[i],o[i]).multiplyScalar(.97);o[i].copy(p[i]);p[i].add(v).addScaledVector(G,h*h)}
  for(let k=0;k<8;k++){p[0].copy(anchor);for(let i=1;i<p.length;i++){d.subVectors(p[i],p[i-1]);p[i].addScaledVector(d,len/(d.length()||1)-1)}}
  for(let i=0;i<p.length-1;i++){
   dummy.position.lerpVectors(p[i],p[i+1],.5);
   dummy.quaternion.setFromUnitVectors(v.set(1,0,0),d.subVectors(p[i+1],p[i]).normalize());
   dummy.rotateX(i%2*Math.PI/2);dummy.updateMatrix();this.mesh.setMatrixAt(i,dummy.matrix);
  }
  this.mesh.instanceMatrix.needsUpdate=true;
 }
}
