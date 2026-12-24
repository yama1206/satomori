// 演出：粒・輪・剣の軌跡・ダメージの数字
import {T,V,rnd,gtex} from './kit.js?v=0.8.1';
import {H,view,scene,$} from './state.js?v=0.8.1';
import {HC} from './clips.js?v=0.8.1';
import {sfx} from './sound.js?v=0.8.1';
import {onScreen} from './stage.js?v=0.8.1';
export const shake=a=>{view.shake=Math.max(view.shake,a)};
// ---------- 演出（粒・輪・剣の軌跡） ----------
const FX=[];const fxGeoS=new T.SphereGeometry(1,8,6),ringG=new T.RingGeometry(0.85,1,48).rotateX(-Math.PI/2),roarG=new T.SphereGeometry(1,24,16);
export function addFx(mesh,life,upd){scene.add(mesh);FX.push({mesh,life,t:0,upd})}
export function sparks(p,n,weak){for(let i=0;i<n;i++){const m=new T.Mesh(fxGeoS,new T.MeshBasicMaterial({color:weak?0xffe070:0xfff6e0,transparent:true}));m.position.copy(p);const v=V(rnd(-1,1),rnd(-0.2,1.2),rnd(-1,1)).normalize().multiplyScalar(rnd(4,10));m.scale.setScalar(rnd(0.04,0.08));
  addFx(m,rnd(0.18,0.32),(f,dt)=>{f.mesh.position.addScaledVector(v,dt);v.y-=20*dt;f.mesh.material.opacity=1-f.t/f.life;f.mesh.scale.multiplyScalar(0.96)})}
 const fl=new T.Mesh(fxGeoS,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9}));fl.position.copy(p);addFx(fl,0.12,f=>{f.mesh.scale.setScalar(0.2+f.t*6);f.mesh.material.opacity=0.9*(1-f.t/f.life)})}
export function dust(p,n,sz,color=0xcbb896){for(let i=0;i<n;i++){const m=new T.Mesh(fxGeoS,new T.MeshToonMaterial({color,gradientMap:gtex,transparent:true,opacity:0.8,depthWrite:false}));m.position.set(p.x+rnd(-0.5,0.5)*sz,0.3*sz,p.z+rnd(-0.5,0.5)*sz);
  const v=V(rnd(-1,1),rnd(0.3,1),rnd(-1,1)).multiplyScalar(sz*1.6),s0=rnd(0.25,0.5)*sz;addFx(m,rnd(0.6,1.0),(f,dt)=>{f.mesh.position.addScaledVector(v,dt);v.multiplyScalar(0.94);f.mesh.scale.setScalar(s0*(1+f.t*1.8));f.mesh.material.opacity=0.8*(1-f.t/f.life)})}}
export function ring(p,kind,radius=8){
 if(kind==='wave'){const m=new T.Mesh(ringG,new T.MeshBasicMaterial({color:0xfff0c8,transparent:true,opacity:0.9,depthWrite:false,side:T.DoubleSide}));m.position.set(p.x,0.08,p.z);addFx(m,0.45,f=>{const u=f.t/f.life;m.scale.setScalar(.5+u*(radius-.5));m.material.opacity=0.9*(1-u)})}
 else{const m=new T.Mesh(roarG,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.25,depthWrite:false,side:T.BackSide}));m.position.copy(p);addFx(m,0.5,f=>{const u=f.t/f.life;m.scale.setScalar(1+u*9);m.material.opacity=0.28*(1-u)})}}
export function updFx(dt){for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.t+=dt;f.upd(f,dt);if(f.t>=f.life){scene.remove(f.mesh);f.mesh.material.dispose();FX.splice(i,1)}}}
// 剣の軌跡
let trailMesh;export function initTrail(){const g=new T.BufferGeometry(),N=12;g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*2*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(N*2*4),4));
 const idx=[];for(let i=0;i<N-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(idx);
 trailMesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}));trailMesh.frustumCulled=false;scene.add(trailMesh);H.trail=[];H.trailN=N;
 // 軌跡の先は刃の先に合わせる（大剣は1.75）
 const blade=H.sword.getObjectByName('blade');blade?.geometry.computeBoundingBox();H.tip=Math.min(1.75,blade?.geometry.boundingBox.max.z||1.75)}
export function updTrail(){const c=HC[H.act],w=c?.sweep||c?.hit,on=w&&H.inHand&&H.t>=w[0]-0.06&&H.t<=w[1]+0.08&&!(c.hold!==undefined&&H.t<=c.hold+0.001&&!H.released&&H.chargeT>0);
 if(on){H.trail.unshift([H.sword.localToWorld(V(0,0,H.tip*.26)),H.sword.localToWorld(V(0,-0.05,H.tip))]);if(H.trail.length>H.trailN)H.trail.length=H.trailN}else if(H.trail.length)H.trail.pop();
 const pa=trailMesh.geometry.attributes.position,ca=trailMesh.geometry.attributes.color,N=H.trailN,lv=Math.min(3,HC[H.act]?.hold!==undefined?H.charge:0),col=[[1,1,1],[1,0.95,0.6],[1,0.75,0.35],[1,0.45,0.3]][lv];
 for(let i=0;i<N;i++){const e=H.trail[Math.min(i,H.trail.length-1)];for(let k=0;k<2;k++){const p=e?e[k]:V(0,-99,0);pa.setXYZ(i*2+k,p.x,p.y,p.z);const a=e&&i<H.trail.length?(1-i/N)*(k?0.75:0.15):0;ca.setXYZW(i*2+k,col[0],col[1],col[2],a)}}
 pa.needsUpdate=true;ca.needsUpdate=true}
export function flashCharge(lv){const el=$('chg');el.style.borderColor=['#fff','#fff6a0','#ffb040','#ff5030'][lv];el.style.boxShadow='0 0 18px '+el.style.borderColor;el.animate([{opacity:1,transform:'scale(1.6)'},{opacity:0.0,transform:'scale(0.8)'}],{duration:380});if(lv)sfx('charge'+lv);
 H.bladeMat.emissive.set([0x000000,0x403010,0x603010,0x802010][lv])}
const dmgEls=[];export function dmgNum(p,n,weak,cls){const el=document.createElement('div');el.className='dmg'+(weak?' w':'')+(cls?' '+cls:'');el.textContent=n;$('hud').appendChild(el);dmgEls.push({el,p:p.clone(),t:0})}
export function updDmg(dt){if(msgT>0&&(msgT-=dt)<=0)$('msg').style.opacity=$('sub').style.opacity=0;const v=V();for(let i=dmgEls.length-1;i>=0;i--){const d=dmgEls[i];d.t+=dt;d.p.y+=dt*0.8;onScreen(v.copy(d.p));d.el.style.left=(v.x*0.5+0.5)*innerWidth+'px';d.el.style.top=(-v.y*0.5+0.5)*innerHeight+'px';d.el.style.opacity=v.z<1?Math.min(1,2-d.t*2):0;if(d.t>1){d.el.remove();dmgEls.splice(i,1)}}}
let msgT=0;export function showMsg(a,b){$('msg').textContent=a;$('sub').textContent=b||'';$('msg').style.opacity=1;$('sub').style.opacity=1;msgT=2.4}
// 稲妻：点から点へ、ぎざぎざの光
export function bolt(a,b){
 const points=[];
 for(let i=0;i<=8;i++){const p=a.clone().lerp(b,i/8);if(i&&i<8)p.add(V(rnd(-.35,.35),rnd(-.35,.35),rnd(-.35,.35)));points.push(p)}
 const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,false,'catmullrom',.1),24,.045,4),new T.MeshBasicMaterial({color:0xfff2a0,transparent:true}));
 addFx(mesh,.22,q=>{mesh.material.opacity=1-q.t/q.life;if(q.t>=q.life)mesh.geometry.dispose()});
}
