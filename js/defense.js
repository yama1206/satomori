// 守りの決まり：波・炉・木材・設置物・小型獣のねらい。計算はホスト（P1）だけがして、仲間へは様子を送る
import {T,V,SPH,rnd,clamp,wrapA,joint} from './kit.js?v=0.2.0';
import {M,online,scene} from './state.js?v=0.2.0';
import {FIELD,HEARTH} from './stage.js?v=0.2.0';
import {CORE_R,nextOnLane} from './field-map.js?v=0.2.0';
import {createMobs,MOB_DEFS} from './mobs.js?v=0.2.0';
import {createStructures,KINDS} from './structures.js?v=0.2.0';
import {TEAM} from './boons.js?v=0.2.0';
import {authority,transport} from './battle.js?v=0.2.0';
import {activeAttackArea,areaProgress,attackAreaContains} from './boss-battle.js?v=0.2.0';
import {bossComes,hideBoss,mDamage} from './boss.js?v=0.2.0';
import {hDamage} from './hunter.js?v=0.2.0';
import {addFx,dust,shake} from './fx.js?v=0.2.0';
import {sfx} from './sound.js?v=0.2.0';

// 波ごとの獣の数。最後は暴角獣
export const WAVES=[
 {field_rat:6,slime:3},
 {field_rat:8,wild_boar:3,slime:3},
 {wild_boar:6,field_rat:10,slime:4},
 {wild_boar:8,field_rat:14,slime:8},
 {field_rat:8,wild_boar:4,boss:true},
];
const CORE=1000,FIRST=60,REST=45,ALIVE=22;
const fresh=round=>({phase:'prep',wave:1,timer:FIRST,core:CORE,wood:100,ready:[],team:{tower:0,trap:0,fence:0,wood:0},left:0,round});
export let def=fresh(1),MOBS,WORKS;
let queue=[],gap=0,quiet=0,waveSize=0,sendAt=0,struck='';

export async function createDefense(){
 WORKS=createStructures({scene,beasts,power:()=>def.team});
 MOBS=createMobs({T,scene,SPH,V,rnd,clamp,wrapA,joint,addFx,dust,shake,sfx,
  follow:()=>!authority,goal,victims,hurt,
  strike:(m,amount,from)=>transport.send({type:'mob-strike',uid:m.uid,amount,x:from.x,z:from.z}),
  onKill(m){if(authority)def.wood+=Math.round(m.d.wood*(1+def.team.wood))},
  block:(m,r)=>WORKS.block(m,r)});
 await MOBS.load();
}

// ---------- 小型獣のねらい ----------
const hunters=()=>[...authority.players.values()].filter(p=>!p.dead);
const corePoint=m=>{const {x,z}=FIELD.fire,dx=m.x-x,dz=m.z-z,d=Math.hypot(dx,dz)||1;return {id:'core',x:x+dx/d*CORE_R,z:z+dz/d*CORE_R,dist:d-CORE_R}};
function goal(m){
 let best=null,far=m.hate>0?12:6;
 for(const p of hunters()){const d=Math.hypot(p.x-m.x,p.z-m.z);if(d<far){far=d;best=p}}
 if(best)return best;
 for(const s of WORKS.list){if(s.kind==='trap')continue;const n=WORKS.nearest(s,m);if(n.dist<(s.kind==='fence'?3.6:1.4)&&n.dist<far){far=n.dist;best=n}}
 if(best)return best;
 const core=corePoint(m);if(core.dist<8)return core;
 const next=nextOnLane(m,FIELD.lanes[m.lane],3);
 return next?{x:next.x+m.side,z:next.z+m.side,way:true}:{...core,way:core.dist>8};
}
const victims=m=>[...hunters(),corePoint(m),...WORKS.list.filter(s=>s.kind!=='trap').map(s=>WORKS.nearest(s,m))];
function hurt(damage,kind,fx,fz,p){
 if(p.id==='core')hurtCore(damage);
 else if(p.work)WORKS.damage(p.work,damage);
 else if(p.id===transport.id)hDamage(damage,kind,fx,fz);
 else transport.send({type:'mob-hit',to:p.id,damage,kind,fx,fz});
}
function hurtCore(damage){if(def.phase!=='wave')return;def.core=Math.max(0,def.core-damage);HEARTH.hit();sfx('stomp')}

// 櫓と罠がねらう相手
function beasts(){
 const out=MOBS.list.filter(m=>!m.dead).map(m=>({x:m.x,z:m.z,r:m.d.r*m.scale,hit:n=>MOBS.strike(m,n,null,false)}));
 if(!M.dead)out.push({x:M.x,z:M.z,r:M.bodyR*1.3,hit:n=>mDamage(n,'body')});
 return out;
}
// 暴角獣のねらい：近くの狩人、いなければ炉
export function bossTarget(x,z){
 const near=hunters().map(p=>({p,d:Math.hypot(p.x-x,p.z-z)})).filter(o=>o.d<14).sort((a,b)=>a.d-b.d)[0];
 return near?.p||{id:'core',x:FIELD.fire.x,z:FIELD.fire.z};
}
// 暴角獣の攻撃は、炉と設置物にも当たる（1つの攻撃で1回）
function bossHits(){
 const attack=authority.attack;if(!attack||authority.phase!=='attack'||attack.kind==='roar')return;
 const elapsed=authority.clock-attack.at-attack.windup,inside=(x,z,r)=>attack.areas.some(a=>activeAttackArea(a,elapsed)&&attackAreaContains(a,x,z,areaProgress(a,elapsed,attack.active),r));
 const once=(key,run)=>{key=attack.id+':'+key+';';if(struck.includes(key))return;struck=struck.split(';').slice(-40).join(';')+key;run()};
 if(inside(FIELD.fire.x,FIELD.fire.z,CORE_R))once('core',()=>hurtCore(attack.damage*2.2));
 for(const s of [...WORKS.list])if(s.kind!=='trap'&&inside(s.x,s.z,1))once(s.id,()=>WORKS.damage(s,attack.damage*4));
}

// ---------- 波 ----------
function openWave(){
 const n=authority.players.size,more=1+.6*(n-1),plan=WAVES[def.wave-1];queue=[];
 for(const [id,count] of Object.entries(plan))if(MOB_DEFS[id])for(let i=0;i<Math.round(count*more);i++)queue.push({id,lane:i%2,at:(i+rnd(0,1))/Math.round(count*more)});
 queue.sort((a,b)=>a.at-b.at);waveSize=queue.length;gap=0;quiet=0;
 Object.assign(def,{phase:'wave',timer:0,ready:[]});
 if(plan.boss)bossComes(FIELD.lanes[Math.random()<.5?0:1],1+.7*(n-1));
}
function closeWave(){
 if(def.wave===WAVES.length){def.phase='won';return}
 Object.assign(def,{phase:'prep',wave:def.wave+1,timer:REST,ready:[]});def.wood+=Math.round(60*(1+def.team.wood));
}
function lose(){def.phase='lost';queue=[]}
export const waiting=()=>online&&def.wave===1;
export function defenseStep(dt){
 WORKS.animate(dt);HEARTH.set(def.core/CORE);
 if(!authority)return;
 if(def.phase==='prep'){
  const ids=[...authority.players.keys()],all=ids.every(id=>def.ready.includes(id));
  // 共闘の最初の波は、仲間がそろうまで待つ
  if(!waiting())def.timer-=dt;
  if(all||def.timer<=0)openWave();
 }else if(def.phase==='wave'){
  if((gap-=dt)<=0&&queue.length&&MOBS.alive()<ALIVE){
   const {id,lane}=queue.shift(),at=FIELD.lanes[lane].points[0];
   MOBS.spawn(id,at.x+rnd(-4,4),at.z+rnd(-4,4),{lane,yaw:-Math.PI/2});gap=1.6/(1+.35*(authority.players.size-1));
  }
  bossHits();
  const boss=WAVES[def.wave-1].boss;
  def.left=queue.length+MOBS.alive()+(boss&&!M.dead?1:0);
  if(boss&&M.dead){queue=[];for(const m of MOBS.list)if(!m.dead)MOBS.strike(m,1e6,null)} // 大型獣が倒れたら、残りも散る
  if(!def.left){if((quiet+=dt)>(boss?4:1.5))closeWave()}else quiet=0;
  if(def.core<=0)lose();
 }
 WORKS.work(def.phase==='wave'?dt:0);
}
// 新しい戦い
export function resetDefense(round=def.round+1){
 def=fresh(round);queue=[];struck='';MOBS.clear();WORKS.clear();authority?.cancel();hideBoss();
}

// ---------- 頼みごと：仲間も自分も、同じ入口を通す ----------
export function ask(message){if(authority)accept(transport.id,message);else transport.send(message)}
export function accept(from,m){
 const p=authority.players.get(from);if(!p||!m)return;
 const over=def.phase==='won'||def.phase==='lost';
 if(m.type==='ready'&&def.phase==='prep'){def.ready=def.ready.includes(from)?def.ready.filter(id=>id!==from):[...def.ready,from]}
 else if(m.type==='build'&&!over){
  if(!Object.hasOwn(KINDS,m.kind)||Math.hypot(m.x-p.x,m.z-p.z)>7||WORKS.problem(m.kind,m.x,m.z,m.yaw,def.wood))return;
  def.wood-=KINDS[m.kind].cost;WORKS.build(m.kind,m.x,m.z,m.yaw);
 }else if(m.type==='sell'&&!over){
  const s=WORKS.list.find(q=>q.id===m.id);if(!s||Math.hypot(s.x-p.x,s.z-p.z)>8)return;
  def.wood+=Math.floor(KINDS[s.kind].cost/2);WORKS.remove(s);
 }else if(m.type==='team-boon'){
  if(m.id==='mend')def.core=Math.min(CORE,def.core+CORE*.3);
  else if(Object.hasOwn(TEAM,m.id)){def.team[m.id]+=TEAM[m.id];if(m.id==='fence')for(const s of WORKS.list)if(s.kind==='fence')s.hp+=KINDS.fence.hp*TEAM.fence}
 }else if(m.type==='mob-strike'&&!p.dead&&[m.amount,m.x,m.z].every(Number.isFinite)&&m.amount>0&&m.amount<=3000){
  const mob=MOBS.byUid(m.uid);if(mob&&Math.hypot(mob.x-p.x,mob.z-p.z)<34)MOBS.strike(mob,m.amount,{x:m.x,z:m.z});
 }
}

// ---------- 共闘：様子を1秒に10回送る ----------
export function shareDefense(dt){
 if((sendAt-=dt)>0)return;sendAt=.1;
 transport.send({type:'def',...def,timer:Math.round(def.timer*10)/10,core:Math.ceil(def.core),works:WORKS.pack(),mobs:MOBS.pack()},{latestOnly:true});
}
export function followDefense(m){
 if(!MOBS||!Array.isArray(m.works)||!Array.isArray(m.mobs)||!['prep','wave','won','lost'].includes(m.phase)||![m.wave,m.timer,m.core,m.wood,m.left,m.round].every(Number.isFinite)||!Array.isArray(m.ready)||!m.team)return;
 if(m.core<def.core&&m.phase==='wave')HEARTH.hit();
 const {phase,wave,timer,core,wood,ready,team,left,round}=m;
 if(round!==def.round){MOBS.clear();WORKS.clear()}
 def={phase,wave,timer,core,wood,ready,team:{tower:+team.tower||0,trap:+team.trap||0,fence:+team.fence||0,wood:+team.wood||0},left,round};
 WORKS.unpack(m.works);MOBS.unpack(m.mobs);
}
export const CORE_MAX=CORE;
export const waveShare=()=>def.phase==='wave'&&waveSize?def.left/waveSize:1;
