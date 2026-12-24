// アニメ調の材料・形・関節と、姿勢の仕組み（狩人も獣も同じ）
import * as T from 'three';
export {T};

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a)); // 角度を -π〜π に

// ---------- アニメ調（セル塗り3段＋黒い輪郭） ----------
export const gtex=new T.DataTexture(new Uint8Array([95,95,95,255,175,175,175,255,255,255,255,255]),3,1);gtex.minFilter=gtex.magFilter=T.NearestFilter;gtex.needsUpdate=true;
export const MC={};export function toon(c,o){const k=c+(o?JSON.stringify(o):'');return MC[k]||(MC[k]=new T.MeshToonMaterial(Object.assign({color:c,gradientMap:gtex},o||{})))}
export const OLC={};export function olMat(th){th=Math.max(0.002,Math.round(th*1000)/1000);if(!OLC[th]){const m=new T.MeshBasicMaterial({color:0x1c120c,side:T.BackSide});
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normalize(normal)*'+th.toFixed(4)+';')};m.customProgramCacheKey=()=>'ol'+th;OLC[th]=m}return OLC[th]}
export const SPH=new T.SphereGeometry(1,18,12),SPHL=new T.SphereGeometry(1,8,6),CYL=new T.CylinderGeometry(1,1,1,14);
export const capC={};export function CAP(len,r){const k=len+'_'+r;return capC[k]||(capC[k]=new T.CapsuleGeometry(r,len,4,12))}
export function part(parent,geo,color,pos,scl,rot,ol=0.016,mat){const m=new T.Mesh(geo,mat||toon(color));if(pos)m.position.set(...pos);if(scl)m.scale.set(...scl);if(rot)m.rotation.set(...rot);
 m.castShadow=true;parent.add(m);if(ol){const s=scl?(Math.abs(scl[0])+Math.abs(scl[1])+Math.abs(scl[2]))/3:1;m.add(new T.Mesh(geo,olMat(ol/s)))}return m}
export function boxPart(parent,w,h,d,color,pos,rot,ol=0.012,mat){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat||toon(color));if(pos)m.position.set(...pos);if(rot)m.rotation.set(...rot);m.castShadow=true;parent.add(m);
 if(ol)m.add(new T.Mesh(new T.BoxGeometry(w+ol*2,h+ol*2,d+ol*2),new T.MeshBasicMaterial({color:0x1c120c,side:T.BackSide})));return m}
export function taper(pts,r0,r1,rs=8){const c=new T.CatmullRomCurve3(pts),n=14,pos=[],idx=[];
 for(let i=0;i<=n;i++){const u=i/n,p=c.getPointAt(u),t=c.getTangentAt(u),a=Math.abs(t.y)<0.9?V(0,1,0):V(1,0,0),b1=V().crossVectors(t,a).normalize(),b2=V().crossVectors(t,b1),r=r0+(r1-r0)*u;
  for(let j=0;j<rs;j++){const q=j/rs*Math.PI*2;pos.push(p.x+(b1.x*Math.cos(q)+b2.x*Math.sin(q))*r,p.y+(b1.y*Math.cos(q)+b2.y*Math.sin(q))*r,p.z+(b1.z*Math.cos(q)+b2.z*Math.sin(q))*r)}}
 for(let i=0;i<n;i++)for(let j=0;j<rs;j++){const a=i*rs+j,b=i*rs+(j+1)%rs,c2=a+rs,d=b+rs;idx.push(a,c2,b,b,c2,d)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
export function joint(name,parent,x,y,z){const j=new T.Group();j.name=name;j.position.set(x,y,z);parent.add(j);return j}

// ---------- 姿勢の仕組み：関節ごとの回転[x,y,z]＋根元[高さ,前後,回転] ----------
export const EASE={lin:u=>u,io:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,in:u=>u*u*u,out:u=>1-Math.pow(1-u,3),in2:u=>u*u,out2:u=>1-(1-u)*(1-u),sio:u=>u*u*(3-2*u),dodge:u=>1-Math.pow(1-u,1.6)};
export function P(rig,o){const a=new Float32Array(rig.n*3+3);rig.names.forEach((nm,i)=>{const v=o[nm];if(v){a[i*3]=v[0]||0;a[i*3+1]=v[1]||0;a[i*3+2]=v[2]||0}});const r=o._r;if(r){a[rig.n*3]=r[0]||0;a[rig.n*3+1]=r[1]||0;a[rig.n*3+2]=r[2]||0}return a}
export function clip(rig,base,keys,o){return Object.assign({dur:keys[keys.length-1][0],keys:keys.map(([t,ov,e])=>({t,p:P(rig,Object.assign({},base,ov)),e:EASE[e||'io']}))},o||{})}
export function sample(c,t,out){const k=c.keys;if(t<=k[0].t){out.set(k[0].p);return out}
 for(let i=1;i<k.length;i++)if(t<=k[i].t){const a=k[i-1],b=k[i],u=b.e((t-a.t)/(b.t-a.t||1));for(let j=0;j<out.length;j++)out[j]=a.p[j]+(b.p[j]-a.p[j])*u;return out}
 out.set(k[k.length-1].p);return out}
export function lerpP(a,b,u,out){for(let j=0;j<out.length;j++)out[j]=a[j]+(b[j]-a[j])*u;return out}
export function applyPose(ch,p){const rig=ch.rig;for(let i=0;i<rig.n;i++)rig.J[rig.names[i]].rotation.set(p[i*3],p[i*3+1],p[i*3+2]);const n=rig.n*3;ch.body.position.set(ch.bx,ch.by+p[n],ch.bz+p[n+1]);ch.pivot.rotation.x=p[n+2];ch.mouth?.(ch)}
export function setAct(ch,act,blend=0.12){ch.prev.set(ch.pose);const n=ch.rig.n*3+2;ch.prev[n]=wrapA(ch.prev[n]);ch.blendT=0;ch.blendDur=blend;ch.act=act;ch.t=0;ch.hitDone=false;ch.ev={}}
export function blendOut(ch,tgt,dt){if(ch.blendT<ch.blendDur){ch.blendT+=dt;lerpP(ch.prev,tgt,EASE.sio(Math.min(1,ch.blendT/ch.blendDur)),ch.pose)}else ch.pose.set(tgt)}
// ---------- 2関節IK（大剣を両手で握る左腕） ----------
const _S=V(),_E=V(),_d=V(),_pp=V(),_x=V(),_y=V(),_z=V(),_m=new T.Matrix4(),_q=new T.Quaternion(),_qp=new T.Quaternion();
export function aimBone(b,dir,pole){_y.copy(dir).normalize().negate();_z.copy(pole).addScaledVector(_y,-pole.dot(_y)).normalize().negate();_x.crossVectors(_y,_z).normalize();_z.crossVectors(_x,_y);
 _m.makeBasis(_x,_y,_z);_q.setFromRotationMatrix(_m);b.parent.getWorldQuaternion(_qp);b.quaternion.copy(_qp.invert().multiply(_q));b.updateMatrixWorld(true)}
export function ik2(up,lo,a,b,tgt,poleW){up.getWorldPosition(_S);_d.subVectors(tgt,_S);let d=_d.length();d=clamp(d,Math.abs(a-b)+0.01,a+b-0.002);_d.normalize();
 _pp.subVectors(poleW,_S);_pp.addScaledVector(_d,-_pp.dot(_d)).normalize();const ca=(a*a+d*d-b*b)/(2*a*d),sa=Math.sqrt(Math.max(0,1-ca*ca));
 _E.copy(_S).addScaledVector(_d,a*ca).addScaledVector(_pp,a*sa);const pole=_pp.clone();aimBone(up,_E.clone().sub(_S),pole);const t2=tgt.clone().sub(_E);aimBone(lo,t2,pole)}
// ---------- 色 ----------
export const C={skin:0xf2c9a0,fur:0x7a3a24,furL:0xa85c36,lea:0x5a3a24,leaD:0x3a2618,iron:0x8a929c,ivory:0xeadfc4,cloth:0x3a3550,gold:0xc8a040,hoof:0x2c2420,eye:0x18100c};
