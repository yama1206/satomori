// 大型獣の考え方と、技の進み方（ホストだけが動かす）
import {T,V,P,rnd,clamp,wrapA,EASE,sample,setAct,blendOut} from './kit.js?v=0.8.1';
import {M,ranged} from './state.js?v=0.8.1';
import {MB,MCL,mkBullClips,bullGait,buildSkinnedBull} from './bull.js?v=0.8.1';
import {chooseMove,moveOf,planMove,placeAt,rollAt,gallopAt} from './boss-moves.js?v=0.8.1';
import {bossAttackPlan,isBossAttack} from './boss-attacks.js?v=0.8.1';
import {hold} from './arena.js?v=0.8.1';
import {shake,ring,dust} from './fx.js?v=0.8.1';
import {authority,localBattle,transport} from './battle.js?v=0.8.1';
import {boss,level,stage} from './stages.js?v=0.8.1';
import {nextOnLane} from './field-map.js?v=0.8.1';

export async function loadBoss(scene){
 Object.assign(M,await buildSkinnedBull());
 for(const bone of ['neck','head','tail1','tail2'])MB[bone]=[0,0,0];
 scene.add(M.o);M.o.scale.setScalar(1.25);mkBullClips(M.rig);
 M.pose=P(M.rig,MB);M.prev=P(M.rig,MB);M.tmp=P(M.rig,MB);M.eyes=[];M.o.traverse(m=>{if(m.name==='eye')M.eyes.push(m)});
 hideBoss();
}
const reset=()=>{Object.assign(M,{hp:1,maxHp:1,y:0,act:'idle',t:0,ph:0,spd:0,wait:0,aggro:false,rage:false,ragedRoar:false,headDmg:0,anyDmg:0,blendT:1,blendDur:.1,ev:{},seen:false,dead:false,deadT:0,recent:[],lane:null});
 M.eyes.forEach(e=>{e.material.color.set(0xffd040);e.material.opacity=0})};
export function hideBoss(){reset();Object.assign(M,{x:999,z:999,yaw:0,dead:true});M.o.visible=false}
export function bossComes(lane,share){
 reset();const at=lane.points[0],hp=Math.round(boss.hp*level.hp*share);Object.assign(M,{x:at.x,z:at.z,yaw:Math.atan2(lane.points[1].x-at.x,lane.points[1].z-at.z),lane,step:1,hp,maxHp:hp});
 M.o.visible=true;mStart('roar',.1);
}
export const bossHere=()=>M.x<900;
const way=target=>target.id==='core'&&M.lane&&Math.hypot(target.x-M.x,target.z-M.z)>13?nextOnLane(M,M.lane,3.5):null;
export function mStart(a,blend=0.25){
 if(!authority)return;
 const move=moveOf(stage.boss,a);
 if(move||isBossAttack(a)){
  const target=authority.target(M.x,M.z,false);
  if(!target||authority.attack)return;
  const plan=move?planMove(move,M,target):bossAttackPlan(a,stage.boss,M,target,MCL,boss.charge,0);
  plan.damage=Math.round(plan.damage*level.atk);
  if(!authority.start(plan,target))return;
  if(!move)M.yaw=plan.yaw;
  M.spd=0;if(a!=='roar')M.recent=[...(M.recent||[]),a].slice(-3);
  }else if(['die','flinch'].includes(a))authority.cancel();
 setAct(M,a,blend);
}
function mDecide(){
 if(authority.attack)return;
 const target=authority.target(M.x,M.z,false);
 if(!target){mIdle(1);return}
 // 門まで遠いうちは、道なりに歩く
 if(way(target)){mStart('walk',.3);return}
 const dx=target.x-M.x,dz=target.z-M.z,d=Math.hypot(dx,dz),ang=wrapA(Math.atan2(dx,dz)-M.yaw);
 if(M.rage&&!M.ragedRoar){M.ragedRoar=true;M.eyes.forEach(e=>{e.material.color.set(0xff3020);e.material.opacity=1});mStart('roar');return}
 const next=chooseMove(stage.boss,{distance:d,angle:ang,recent:M.recent,rage:M.rage});
 mStart(next,next==='walk'||next==='turn'?.3:.25);
}
export function mUpdate(dt){
 const target=authority.target(M.x,M.z);
 const speed=M.rage?1.2:1,s=authority.attack?.animationSpeed??speed;
 const dx=(target?.x??M.x)-M.x,dz=(target?.z??M.z)-M.z,d=target?Math.hypot(dx,dz):Infinity;
 const toP=authority.attack?.yaw??Math.atan2(dx,dz),road=target&&!authority.attack&&way(target);
 const c=MCL[M.act];M.t+=dt*(c?s:1);M.y=0;
 const turnTo=(a,rate)=>{const dd=wrapA(a-M.yaw),st=clamp(dd,-rate*dt,rate*dt);M.yaw+=st;return st};
 const fwd=(v)=>{M.x+=Math.sin(M.yaw)*v*dt;M.z+=Math.cos(M.yaw)*v*dt};
 if(M.dead){M.deadT+=dt;sample(MCL.die,M.t,M.tmp);blendOut(M,M.tmp,dt);return}
 switch(M.act){
 case 'headLift':
 case 'rearKick':
 case 'leapSlam':
 case 'shockFan':
 case 'sideCheck':{
  sample(c,M.t,M.tmp);
  moveClip(M,c,dt*s);
  const attack=authority.attack;
  if(M.act==='sideCheck'&&attack?.attackId==='sideCheck'){
   const [start,end]=c.shift;
   const move=EASE.sio(clamp((M.t-start)/(end-start),0,1));
   const prev=EASE.sio(clamp((M.t-dt*s-start)/(end-start),0,1));
   const offset=(move-prev)*attack.side*1.45;
   M.x+=Math.cos(M.yaw)*offset;M.z-=Math.sin(M.yaw)*offset;
  }
  if(M.t>=c.impact&&!M.ev.impact){
   M.ev.impact=true;
   if(M.act==='leapSlam'){
    const center=V(M.x,0,M.z);
    ring(center,'wave',attack?.areas[0].radius||4.45);dust(center,8,1.6);
   }
  }
  if(M.act==='shockFan'&&attack?.attackId==='shockFan'){
   for(const [i,area] of attack.areas.entries()){
    if(M.t<c.impact+c.beat*i||M.ev['pulse'+i])continue;
    M.ev['pulse'+i]=true;
    ring(V(area.x,0,area.z),'wave',area.radius);dust(V(area.x,0,area.z),4,area.radius*.45);
   }
  }
  if(M.t>=c.dur)mIdle(.47);
  break;
 }
 case 'idle':{M.spd*=Math.exp(-dt*6);fwd(M.spd);M.ph+=M.spd*dt/3.6;const tm=performance.now()/1000;const o=bullGait(null,M.ph,Math.min(1,M.spd/2),'walk');const n=M.rig.n*3;o[n]+=Math.sin(tm*1.8)*0.03;o[1*3+1]=Math.sin(tm*0.9)*0.15;M.tmp.set(o);if(M.t>M.wait)mDecide();break}
 case 'turn':{const st=turnTo(toP,(M.rage?2.4:1.8));M.ph+=Math.abs(st)*0.9;M.tmp.set(bullGait(null,M.ph,0.7,'walk'));if(Math.abs(wrapA(toP-M.yaw))<0.2||M.t>2.5)mDecide();break}
 case 'walk':{const pace=(road?4.8:3.6)*(boss.quick||1);turnTo(road?Math.atan2(road.x-M.x,road.z-M.z):toP,road?2:1.3);M.spd+=(pace*s-M.spd)*dt*3;fwd(M.spd);M.ph+=M.spd*dt/3.6;M.tmp.set(bullGait(null,M.ph,1,'walk'));if(!road&&d<7.5&&M.t>.5||M.t>3.2)mDecide();break}
 case 'cprep':{turnTo(toP,2.2);const prepTime=M.t/(boss.charge?.windup||1);sample(c,prepTime,M.tmp);for(const k of c.scrape)if(prepTime>=k&&!M.ev[k]){M.ev[k]=1;dust(M.o.localToWorld(V(-M.LX,0,M.FZ)),4,0.7)}
  if(prepTime>=c.dur){M.dashT=0;setAct(M,'dash',0.15)}break}
 case 'dash':{
  const attack=authority.attack;
  if(attack?.attackId!=='cprep'){mIdle(.25);break}
  const lane=attack.areas[0],elapsed=authority.clock-attack.at-attack.windup;
  const progress=clamp(elapsed/attack.active,0,1);
  const oldX=M.x,oldZ=M.z;
  M.dashT=progress*attack.active;if(boss.charge?.pounce)M.y=.8*Math.sin(Math.PI*progress);
  M.x=T.MathUtils.lerp(lane.x,lane.endX,progress);M.z=T.MathUtils.lerp(lane.z,lane.endZ,progress);
  M.ph+=Math.hypot(M.x-oldX,M.z-oldZ)/7.5;M.tmp.set(bullGait(null,M.ph,1,'gallop'));
  if(Math.random()<dt*14)dust(M.o.localToWorld(V(rnd(-0.7,0.7),0,rnd(-1.5,1.5))),1,0.6);
  if(progress>=1){M.spd=0;mStart('brake',0.15)}break}
 case 'brake':{M.spd*=Math.exp(-dt*4);fwd(M.spd);if(Math.random()<dt*25)dust(M.o.localToWorld(V(rnd(-0.8,0.8),0,M.FZ)),1,0.9);sample(c,M.t,M.tmp);if(M.t>=c.dur)mIdle(0.6);break}
 case 'roar':{sample(c,M.t,M.tmp);if(M.t>=c.shout&&M.t<c.shoutEnd){const n=M.rig.n*3;M.tmp[1*3+1]+=Math.sin(M.t*55)*0.06;M.tmp[0]+=Math.sin(M.t*41)*0.04;if(!M.ev.s){M.ev.s=1;shake(0.25);}
  if(Math.floor(M.t*3)!==M.ev.r){M.ev.r=Math.floor(M.t*3);ring(M.J.head.localToWorld(V(0,0,1)),'roar')}shake(0.06)}
  if(M.t>=c.dur){M.seen=true;mIdle(0.3)}break}
 case 'stomp':{if(M.t<0.5)turnTo(toP,1.5);sample(c,M.t,M.tmp);if(M.t>=c.slam&&!M.ev.slam){M.ev.slam=1;const p=M.o.localToWorld(V(0,0,M.FZ+0.3));shake(0.5);ring(p,'wave');dust(p,14,1.6);}
  if(M.t>=c.dur)mIdle(0.7);break}
 case 'butt':{if(M.t<0.4)turnTo(toP,2.0);sample(c,M.t,M.tmp);moveClip(M,c,dt*s);if(!M.ev.w&&M.t>0.5)M.ev.w=1
  if(M.t>=c.dur)mIdle(0.5);break}
 case 'crocBite':
 case 'crocSweep':{const bite=M.act==='crocBite';if(bite&&M.t<.43)turnTo(toP,1.3);sample(c,M.t,M.tmp);moveClip(M,c,dt*s);if(M.t>=c.dur)mIdle(bite?.52:.66);break}
 default:moveStep(c,dt*s);break;
 case 'flinch':{sample(c,M.t,M.tmp);if(M.t>=c.dur)mIdle(0.2);break}
 }
 blendOut(M,M.tmp,dt);
 hold(M,47,1.5)}
// boss-moves.js の表にある攻撃：動き・体の移動・向き
function moveStep(c,dt){
 const move=moveOf(stage.boss,M.act),attack=authority.attack;if(!move)return;
 if(attack?.attackId!==move.id&&M.t<move.beat){mIdle(.25);return}
 if(gallopAt(move,M.t)){
  M.ph+=dt*2.2;M.tmp.set(bullGait(null,M.ph,1,'gallop'));
 }else sample(c,M.t,M.tmp);
 if(attack?.attackId===move.id)Object.assign(M,placeAt(attack,move,M.t));
 if(M.t>=move.dur){M.yaw=wrapA(M.yaw);mIdle(.55)}
}
// 転がる攻撃：体の真ん中を軸に横回転させる（見た目だけ。仲間の画面でも同じ）
export function rollBoss(){
 const angle=M.dead?0:rollAt(moveOf(stage.boss,M.act),M.t),h=.75,side=h*Math.sin(angle);
 M.o.rotation.z=angle;if(!angle)return;
 M.o.position.x+=Math.cos(M.yaw)*side;M.o.position.z-=Math.sin(M.yaw)*side;M.o.position.y+=h*(1-Math.cos(angle));
}
function mIdle(w){mStart('idle',0.3);M.wait=w*(M.rage?0.55:1)+rnd(0,0.4)}
function moveClip(ch,c,dt){if(!c.move)return;const t0=ch.t-dt;for(const [a,b,dist] of c.move){const u0=clamp((t0-a)/(b-a),0,1),u1=clamp((ch.t-a)/(b-a),0,1),d=(EASE.sio(u1)-EASE.sio(u0))*dist;ch.x+=Math.sin(ch.yaw)*d;ch.z+=Math.cos(ch.yaw)*d}}
// stun：頭に当てた時、ひるみにだけ足す分（槌・盾打ち）
export function mDamage(dmg,part,stun=0){
 if(M.dead)return;
 if(!authority){localBattle.sendState();transport.send({type:'strike',damage:dmg,part,ranged,stun});return}
 M.hp-=dmg;M.aggro=true;
 if(part==='head')M.headDmg+=dmg+stun;M.anyDmg+=dmg;if(M.hp<M.maxHp*0.5)M.rage=true;
 if(M.hp<=0){M.dead=true;mStart('die',0.2);return}
 if((M.headDmg>380||M.anyDmg>700)&&!['roar','flinch'].includes(M.act)){
  M.headDmg=0;M.anyDmg=0;mStart('flinch',0.08)
 }}
