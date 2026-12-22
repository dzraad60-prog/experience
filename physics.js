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

export class Cloth{
 constructor(w=16,h=20,s=.06){
  Object.assign(this,{w,h,t:0});
  const geo=new THREE.PlaneGeometry((w-1)*s,(h-1)*s,w-1,h-1),a=geo.attributes.position;
  this.p=[...Array(a.count)].map((_,i)=>new THREE.Vector3().fromBufferAttribute(a,i));
  this.o=this.p.map(v=>v.clone());this.c=[];
  const torn=(x,y)=>y>h*.65&&(x*7+y*3)%11<3;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;
   if(x<w-1&&!torn(x,y))this.c.push([i,i+1,s]);if(y<h-1&&!torn(x,y))this.c.push([i,i+w,s])}
  const idx=[...geo.index.array],keep=[];
  for(let i=0;i<idx.length;i+=3){const q=Math.min(idx[i],idx[i+1],idx[i+2]);if(!torn(q%w,q/w|0))keep.push(idx[i],idx[i+1],idx[i+2])}
  geo.setIndex(keep);
  this.mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x6d675e,roughness:1,side:THREE.DoubleSide}));
  this.mesh.frustumCulled=false;
 }
 update(dt){
  const {p,o,c,w}=this;this.t+=dt;const t=this.t,h=Math.min(dt,1/60);
  const gust=4+5*Math.max(0,Math.sin(t*.7)*Math.sin(t*1.9));
  for(let i=0;i<p.length;i++){
   if(i<w&&i%5===0)continue;
   v.subVectors(p[i],o[i]).multiplyScalar(.98);o[i].copy(p[i]);p[i].add(v);
   p[i].y-=9.8*h*h;p[i].x+=gust*.4*h*h;p[i].z+=gust*Math.sin(t*5+p[i].y*7+p[i].x*4)*h*h;
  }
  for(let k=0;k<5;k++)for(const [i,j,l] of c){
   d.subVectors(p[j],p[i]);d.multiplyScalar((1-l/(d.length()||1))*.5);
   if(!(i<w&&i%5===0))p[i].add(d);if(!(j<w&&j%5===0))p[j].sub(d);
  }
  const a=this.mesh.geometry.attributes.position;
  p.forEach((q,i)=>a.setXYZ(i,q.x,q.y,q.z));a.needsUpdate=true;this.mesh.geometry.computeVertexNormals();
 }
}
