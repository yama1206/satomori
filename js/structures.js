// 設置物：トゲ罠・弓櫓・柵。働きはホストだけが計算し、姿は全員の画面で同じ列（pack）から作る
import {T,V,part,CYL,rnd,clamp} from './kit.js?v=0.8.0';
import {FIELD} from './stage.js?v=0.8.0';
import {addFx,dust} from './fx.js?v=0.8.0';
import {sfx} from './sound.js?v=0.8.0';

export const KINDS={
 trap:{name:'トゲ罠',cost:25,r:1.5,text:'踏んだ獣を傷つける（14回で壊れる）。飛ぶ獣には効かない',uses:14,every:.8,damage:40},
 tower:{name:'弓櫓',cost:60,r:1.05,text:'近くの獣を矢で射る',hp:300,range:17,every:1.2,damage:34},
 fence:{name:'柵',cost:30,r:.35,half:2.3,text:'獣を足止めする。飛ぶ獣は越えてくる',hp:500},
};
const IDS=Object.keys(KINDS),LIMIT=32;
const box=(o,size,color,pos,rot)=>part(o,new T.BoxGeometry(...size),color,pos,null,rot,.014);

function model(kind){
 const o=new T.Group();
 if(kind==='trap'){
  part(o,CYL,0x4b3626,[0,.05,0],[1.5,.1,1.5],null,.02);
  const spikes=new T.Group();o.add(spikes);o.userData.spikes=spikes;
  for(let i=0;i<13;i++){const a=i*2.4,r=i?.38*Math.sqrt(i):0;part(spikes,new T.ConeGeometry(.09,.62,6),0xb9bfc4,[Math.cos(a)*r,.36,Math.sin(a)*r],null,null,.01)}
 }else if(kind==='tower'){
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])box(o,[.16,3.3,.16],0x7a5332,[x*.7,1.6,z*.7],[-z*.09,0,x*.09]);
  for(const y of [1,2.1])for(const s of [-1,1]){box(o,[1.5,.1,.1],0x8a6038,[0,y,s*.72]);box(o,[.1,.1,1.5],0x8a6038,[s*.72,y+.12,0])}
  box(o,[1.9,.14,1.9],0x8a6038,[0,3.2,0]);
  for(const s of [-1,1]){box(o,[1.9,.5,.08],0x6b4527,[0,3.5,s*.9]);box(o,[.08,.5,1.9],0x6b4527,[s*.9,3.5,0])}
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])box(o,[.1,1.5,.1],0x7a5332,[x*.8,4,z*.8]);
  part(o,new T.ConeGeometry(1.7,.9,4),0x39424a,[0,5.1,0],null,[0,Math.PI/4,0],.03);
  const bow=new T.Group();bow.position.y=3.95;o.add(bow);o.userData.bow=bow;
  part(bow,new T.TorusGeometry(.6,.05,6,14,Math.PI),0x4a2c18,[0,0,.1],null,[Math.PI/2,0,0],.01);box(bow,[.1,.1,1.1],0x5d3a20,[0,0,.1]);
 }else{
  for(let i=0;i<8;i++){part(o,CYL,i%2?0x7a5332:0x8a6038,[-2.1+i*.6,.8,0],[.14,1.6,.14],[.08*(i%2?1:-1),0,0],.014);part(o,new T.ConeGeometry(.14,.35,7),0xa87a4a,[-2.1+i*.6,1.75,0],null,null,.01)}
  for(const y of [.5,1.15])box(o,[4.7,.12,.12],0x5d3a20,[0,y,.16]);
 }
 return o;
}

const arrowGeometry=new T.ConeGeometry(.05,.7,5).rotateX(Math.PI/2),arrowMaterial=()=>new T.MeshBasicMaterial({color:0xf3e0b0});

// beasts()：櫓と罠がねらう相手 {x,z,r,fly,hit(damage)}　power：チームの強化
export function createStructures({scene,beasts,power}){
 const list=[];let serial=0;
 // p にいちばん近い、設置物の表面の点
 function nearest(s,p){
  const k=KINDS[s.kind],along=k.half?clamp((p.x-s.x)*Math.cos(s.yaw)-(p.z-s.z)*Math.sin(s.yaw),-k.half,k.half):0;
  const cx=s.x+Math.cos(s.yaw)*along,cz=s.z-Math.sin(s.yaw)*along,dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz)||1e-4;
  return {x:cx+dx/d*Math.min(k.r,d),z:cz+dz/d*Math.min(k.r,d),dist:d-k.r,nx:dx/d,nz:dz/d,work:s};
 }
 function add(s){
  s.o=model(s.kind);s.o.position.set(s.x,0,s.z);s.o.rotation.y=s.yaw;scene.add(s.o);list.push(s);
  s.pop=0;dust(V(s.x,0,s.z),6,.7);sfx('build',{at:s});return s;
 }
 function remove(s,seen=true){
  scene.remove(s.o);list.splice(list.indexOf(s),1);if(!seen)return;
  const whole=s.kind==='trap'?s.uses>1:s.hp>60; // まだ使える物がなくなった＝片付けた
  dust(V(s.x,.5,s.z),10,1,0x8a6038);sfx(whole?'sell':'break',{at:s});
 }
 const maxHp=kind=>Math.round((KINDS[kind].hp||0)*(kind==='fence'?1+power().fence:1));
 // 置けない時は、その理由
 function problem(kind,x,z,yaw,wood){
  const k=KINDS[kind];if(!k||![x,z,yaw].every(Number.isFinite))return '置けません';
  if(wood<k.cost)return '木材が足りません';
  if(list.length>=LIMIT)return 'これ以上は置けません';
  const ends=k.half?[-k.half,0,k.half]:[0];
  for(const e of ends){
   const p={x:x+Math.cos(yaw)*e,z:z-Math.sin(yaw)*e};
   if(FIELD.room(p.x,p.z)<(k.half&&e?-.6:k.r*.6))return 'ここには置けません';
   for(const s of list)if(nearest(s,p).dist<(k.half?.2:k.r+.15))return 'ほかの設置物と重なります';
  }
  return '';
 }
 function build(kind,x,z,yaw){return add({id:++serial,kind,x,z,yaw,hp:maxHp(kind),uses:KINDS[kind].uses||0,wait:.6,n:0,tx:0,tz:0})}
 function damage(s,amount){if(!s.hp||!list.includes(s))return;s.hp-=amount;s.shakeT=.25;if(s.hp<=0)remove(s)}

 // ホスト：罠と櫓を働かせる
 function work(dt){
  for(const s of [...list]){
   const k=KINDS[s.kind];if((s.wait-=dt)>0||s.kind==='fence')continue;
   if(s.kind==='trap'){
    const on=beasts().filter(b=>!b.fly&&Math.hypot(b.x-s.x,b.z-s.z)<k.r+b.r);if(!on.length)continue;
    for(const b of on)b.hit(k.damage*(1+power().trap));
    s.wait=k.every;s.n++;if(--s.uses<=0)remove(s);
   }else{
    const at=beasts().map(b=>({b,d:Math.hypot(b.x-s.x,b.z-s.z)-b.r})).filter(o=>o.d<k.range).sort((a,b)=>a.d-b.d)[0];if(!at)continue;
    s.tx=at.b.x;s.tz=at.b.z;s.n++;s.wait=k.every/(1+power().tower);at.b.hit(k.damage);
   }
  }
 }
 // 全員：矢・罠の動き
 function show(s){
  if(s.kind==='trap'){s.pop=.35;sfx('trap',{at:s});return}
  sfx('tower',{at:s});const from=V(s.x,3.95,s.z),to=V(s.tx,.6,s.tz),mesh=new T.Mesh(arrowGeometry,arrowMaterial());
  s.o.userData.bow.rotation.y=Math.atan2(to.x-from.x,to.z-from.z)-s.yaw;mesh.position.copy(from);mesh.lookAt(to);
  addFx(mesh,.2,f=>{mesh.position.lerpVectors(from,to,Math.min(1,f.t/f.life))});
 }
 function animate(dt){
  for(const s of list){
   if(s.n!==(s.shown??s.n))show(s);s.shown=s.n;
   if(s.o.userData.spikes){s.pop=Math.max(0,s.pop-dt);s.o.userData.spikes.position.y=-.38+.5*Math.min(1,s.pop/.12)+.12}
   s.shakeT=Math.max(0,(s.shakeT||0)-dt);s.o.position.x=s.x+(s.shakeT?rnd(-.05,.05):0);
  }
 }
 // 体（太さ r）を、櫓と柵から押し出す
 function block(o,r){
  for(const s of list){if(s.kind==='trap')continue;const n=nearest(s,o);if(n.dist<r){o.x+=n.nx*(r-n.dist);o.z+=n.nz*(r-n.dist)}}
 }
 const r2=v=>Math.round(v*100)/100;
 const pack=()=>list.map(s=>[s.id,IDS.indexOf(s.kind),r2(s.x),r2(s.z),r2(s.yaw),Math.ceil(s.hp),s.uses,s.n,r2(s.tx),r2(s.tz)]);
 function unpack(rows){
  const seen=new Set();
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==10||!row.every(Number.isFinite)||!IDS[row[1]])continue;
   const [id,kind,x,z,yaw,hp,uses,n,tx,tz]=row;seen.add(id);
   let s=list.find(q=>q.id===id);if(!s)s=add({id,kind:IDS[kind],x,z,yaw,hp,n});
   if(hp<s.hp)s.shakeT=.25;Object.assign(s,{hp,uses,n,tx,tz});
  }
  for(const s of [...list])if(!seen.has(s.id))remove(s);
 }
 return {list,nearest,problem,build,damage,remove,work,animate,block,pack,unpack,maxHp,clear(){while(list.length)remove(list[0],false)}};
}

// 置く場所を示す、半透明の姿
export function createGhost(scene){
 const material=new T.MeshBasicMaterial({color:0x70e080,transparent:true,opacity:.45,depthWrite:false}),models={};let now=null;
 for(const kind of IDS){const o=models[kind]=model(kind);o.traverse(m=>{if(m.isMesh){m.material=material;m.castShadow=false}});o.visible=false;scene.add(o)}
 const circle=new T.Mesh(new T.RingGeometry(.985,1,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffe9a8,transparent:true,opacity:.7,depthWrite:false}));circle.scale.setScalar(KINDS.tower.range);circle.position.y=.1;models.tower.add(circle);
 return {show(kind,x,z,yaw,ok){if(now)now.visible=false;now=kind?models[kind]:null;if(!now)return;now.visible=true;now.position.set(x,0,z);now.rotation.y=yaw;material.color.setHex(ok?0x70e080:0xf06050)}};
}
