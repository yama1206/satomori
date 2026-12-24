// 守りの決まり：波・里の門・木材・設置物・小型獣のねらい。計算はホスト（P1）だけがして、仲間へは様子を送る
import {T,V,SPH,rnd,clamp,wrapA,joint} from './kit.js?v=0.8.1';
import {M,online,scene} from './state.js?v=0.8.1';
import {level,stage} from './stages.js?v=0.8.1';
import {FIELD,GATE} from './stage.js?v=0.8.1';
import {GATE_HALF,nextOnLane} from './field-map.js?v=0.8.1';
import {createMobs,MOB_DEFS,MOB_NAMES} from './mobs.js?v=0.8.1';
import {createStructures,KINDS} from './structures.js?v=0.8.1';
import {TEAM} from './boons.js?v=0.8.1';
import {authority,transport} from './battle.js?v=0.8.1';
import {activeAttackArea,areaProgress,attackAreaContains} from './boss-battle.js?v=0.8.1';
import {bossComes,hideBoss,mDamage} from './boss.js?v=0.8.1';
import {hDamage} from './hunter.js?v=0.8.1';
import {addFx,dust,shake} from './fx.js?v=0.8.1';

const CORE=1000,FIRST=60,REST=45,ALIVE=22,MATE_ALIVE=3,MATE_WOOD=30; // 一度に出る獣の数と、仲間1人ごとに増える数・持ってくる木材
const fresh=round=>({phase:'prep',wave:1,timer:FIRST,core:CORE,wood:level.wood,ready:[],team:{tower:0,trap:0,fence:0,wood:0},left:0,lured:{},round});
// 人数に合わせた強さ：獣の数・獣の体力・獣が落とす木材・大型獣の体力（それぞれ、ひとりの時の何倍か）
const CROWD=[null,{count:1,hp:1,wood:1,boss:1},{count:1.6,hp:1.25,wood:.9,boss:2.1},{count:2,hp:1.5,wood:.8,boss:3.1},{count:2.4,hp:1.7,wood:.75,boss:4}];
const party=()=>CROWD[clamp(authority.players.size,1,4)];
const came=new Set(['p1']); // この戦いに木材を持ってきた人
export let def,MOBS,WORKS;
let queue=[],gap=0,quiet=0,waveSize=0,sendAt=0,struck='';

export async function createDefense(){
 def=fresh(1);
 WORKS=createStructures({scene,beasts,power:()=>def.team});
 MOBS=createMobs({T,scene,SPH,V,rnd,clamp,wrapA,joint,addFx,dust,shake,
  follow:()=>!authority,goal,victims,hurt,
  strike:(m,amount,from,flinch)=>transport.send({type:'mob-strike',uid:m.uid,amount,x:from.x,z:from.z,light:!flinch}),
  onKill(m){if(authority)def.wood+=Math.round(m.d.wood*party().wood*(1+def.team.wood))},
  block:(m,r)=>WORKS.block(m,r)});
 await MOBS.load([...new Set(stage.waves.flatMap(w=>Object.keys(w).filter(id=>MOB_DEFS[id])))]);
}

// ---------- 小型獣のねらい ----------
const hunters=()=>[...authority.players.values()].filter(p=>!p.dead);
const corePoint=m=>{const at=FIELD.gatePoint(m);return {id:'core',...at,dist:Math.hypot(m.x-at.x,m.z-at.z)}};
// 狩人1人が引き付けている獣の数
const lured=id=>MOBS.list.reduce((n,m)=>n+(!m.dead&&m.prey===id?1:0),0);
// 近くの狩人を追う。ただし狩人が引き付けられる数は武器ごとに決まっていて、あふれた獣は追わない
// 飛ぶ獣は柵を気にせず、近くの櫓をねらう
function goal(m){
 let best=null,far=m.hate>0?12:6;const before=m.prey;m.prey=null;
 for(const p of hunters()){const d=Math.hypot(p.x-m.x,p.z-m.z);if(d<far&&(p.id===before||lured(p.id)<p.lure)){far=d;best=p}}
 if(best){m.prey=best.id;return best}
 for(const s of WORKS.list){if(s.kind==='trap')continue;if(m.d.fly&&s.kind==='fence')continue;const n=WORKS.nearest(s,m);if(n.dist<(m.d.fly?7:s.kind==='fence'?3.6:1.4)&&n.dist<far){far=n.dist;best=n}}
 if(best)return best;
 const core=corePoint(m);if(core.dist<8)return core;
 const next=nextOnLane(m,FIELD.lanes[m.lane],3);
 return next?{x:next.x+m.side,z:next.z+m.side,way:true}:{...core,way:core.dist>8};
}
const victims=m=>[...hunters(),corePoint(m),...WORKS.list.filter(s=>s.kind!=='trap').map(s=>WORKS.nearest(s,m))];
// 戻り値：狩人に当たったか
function hurt(power,kind,fx,fz,p){
 const damage=power*level.atk;
 if(p.id==='core')hurtCore(damage);
 else if(p.work)WORKS.damage(p.work,damage);
 else if(p.id===transport.id)return hDamage(damage,kind,fx,fz);
 else{transport.send({type:'mob-hit',to:p.id,damage,kind,fx,fz});return true} // よけたかは、仲間の画面で決まる
 return false;
}
function hurtCore(damage){if(def.phase!=='wave')return;def.core=Math.max(0,def.core-damage);GATE.hit()}

// 櫓と罠がねらう相手
function beasts(){
 const out=MOBS.list.filter(m=>!m.dead).map(m=>({x:m.x,z:m.z,r:m.d.r*m.scale,fly:Boolean(m.d.fly)||MOBS.leaping(m),hit:n=>MOBS.strike(m,n,null,false)}));
 if(!M.dead)out.push({x:M.x,z:M.z,r:M.bodyR*1.3,hit:n=>mDamage(n,'body')});
 return out;
}
// 大型獣のねらい：近くの狩人、いなければ里の門
export function bossTarget(x,z){
 const near=hunters().map(p=>({p,d:Math.hypot(p.x-x,p.z-z)})).filter(o=>o.d<14).sort((a,b)=>a.d-b.d)[0];
 return near?.p||corePoint({x,z});
}
// 大型獣の攻撃は、里の門と設置物にも当たる（1つの攻撃で1回）
function bossHits(){
 const attack=authority.attack;if(!attack||authority.phase!=='attack'||attack.kind==='roar')return;
 const elapsed=authority.clock-attack.at-attack.windup,inside=(x,z,r)=>attack.areas.some(a=>activeAttackArea(a,elapsed)&&attackAreaContains(a,x,z,areaProgress(a,elapsed,attack.active),r));
 const once=(key,run)=>{key=attack.id+':'+key+';';if(struck.includes(key))return;struck=struck.split(';').slice(-40).join(';')+key;run()};
 if([-1,0,1].some(s=>inside(FIELD.gatePoint(M).x,FIELD.gate.z+s*(GATE_HALF-1),1)))once('core',()=>hurtCore(attack.damage*2.2));
 for(const s of [...WORKS.list])if(s.kind!=='trap'&&inside(s.x,s.z,1))once(s.id,()=>WORKS.damage(s,attack.damage*4));
}

// ---------- 波 ----------
const crowd=(count,players)=>Math.max(1,Math.round(count*level.count*CROWD[clamp(players,1,4)].count));
export const waveLanes=()=>stage.waves[def.wave-1].lanes||[0,1];
// 次に来る獣の名前と数
export const forecast=players=>Object.entries(stage.waves[def.wave-1]).filter(([id])=>MOB_DEFS[id]).map(([id,count])=>`${MOB_NAMES[id]} ${crowd(count,players)}`).join('・');
function openWave(){
 const n=authority.players.size,plan=stage.waves[def.wave-1],lanes=waveLanes();queue=[];
 for(const [id,count] of Object.entries(plan))if(MOB_DEFS[id]){const all=crowd(count,n);for(let i=0;i<all;i++)queue.push({id,lane:lanes[(i+queue.length)%lanes.length],at:(i+rnd(0,1))/all})}
 queue.sort((a,b)=>a.at-b.at);waveSize=queue.length;gap=0;quiet=0;
 Object.assign(def,{phase:'wave',timer:0,ready:[]});
 if(plan.boss)bossComes(FIELD.lanes[Math.random()<.5?0:1],party().boss);
}
function closeWave(){
 if(def.wave===stage.waves.length){def.phase='won';return}
 Object.assign(def,{phase:'prep',wave:def.wave+1,timer:REST,ready:[]});def.wood+=Math.round(60*(1+def.team.wood));
}
function lose(){def.phase='lost';queue=[]}
export const waiting=()=>online&&def.wave===1;
export function defenseStep(dt){
 WORKS.animate(dt);GATE.set(def.core/CORE);
 if(!authority)return;
 const ids=[...authority.players.keys()];
 for(const id of ids)if(!came.has(id)){came.add(id);def.wood+=MATE_WOOD}
 if(def.phase==='prep'){
  def.ready=def.ready.filter(id=>ids.includes(id)); // 抜けた人の分は数えない
  const all=ids.every(id=>def.ready.includes(id));
  // 共闘の最初の波は、仲間がそろうまで待つ
  if(!waiting())def.timer-=dt;
  if(all||def.timer<=0)openWave();
 }else if(def.phase==='wave'){
  if((gap-=dt)<=0&&queue.length&&MOBS.alive()<ALIVE+MATE_ALIVE*(authority.players.size-1)){
   const {id,lane}=queue.shift(),[at,to]=FIELD.lanes[lane].points;
   MOBS.spawn(id,at.x+rnd(-4,4),at.z+rnd(-4,4),{lane,yaw:Math.atan2(to.x-at.x,to.z-at.z),share:level.hp*party().hp});gap=1.6/(1+.5*(authority.players.size-1));
  }
  bossHits();
  const boss=stage.waves[def.wave-1].boss;
  def.left=queue.length+MOBS.alive()+(boss&&!M.dead?1:0);
  if(boss&&M.dead){queue=[];for(const m of MOBS.list)if(!m.dead)MOBS.strike(m,1e6,null)} // 大型獣が倒れたら、残りも散る
  if(!def.left){if((quiet+=dt)>(boss?4:1.5))closeWave()}else quiet=0;
  if(def.core<=0)lose();
 }
 WORKS.work(def.phase==='wave'?dt:0);
 def.lured=Object.fromEntries(ids.map(id=>[id,lured(id)]));
}
// 新しい戦い
export function resetDefense(round=def.round+1){
 def=fresh(round);queue=[];struck='';came.clear();came.add('p1');MOBS.clear();WORKS.clear();authority?.cancel();hideBoss();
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
  const mob=MOBS.byUid(m.uid);if(mob&&Math.hypot(mob.x-p.x,mob.z-p.z)<34)MOBS.strike(mob,m.amount,{x:m.x,z:m.z},!m.light);
 }
}

// ---------- 共闘：様子を1秒に10回送る ----------
export function shareDefense(dt){
 if((sendAt-=dt)>0)return;sendAt=.1;
 transport.send({type:'def',...def,timer:Math.round(def.timer*10)/10,core:Math.ceil(def.core),works:WORKS.pack(),mobs:MOBS.pack()},{latestOnly:true});
}
export function followDefense(m){
 if(!MOBS||!Array.isArray(m.works)||!Array.isArray(m.mobs)||!['prep','wave','won','lost'].includes(m.phase)||![m.wave,m.timer,m.core,m.wood,m.left,m.round].every(Number.isFinite)||!Array.isArray(m.ready)||!m.team||!m.lured)return;
 if(m.core<def.core&&m.phase==='wave')GATE.hit();
 const {phase,wave,timer,core,wood,ready,team,left,lured,round}=m;
 if(round!==def.round){MOBS.clear();WORKS.clear()}
 def={phase,wave,timer,core,wood,ready,team:{tower:+team.tower||0,trap:+team.trap||0,fence:+team.fence||0,wood:+team.wood||0},left,lured,round};
 WORKS.unpack(m.works);MOBS.unpack(m.mobs);
}
export const CORE_MAX=CORE;
export const waveShare=()=>def.phase==='wave'&&waveSize?def.left/waveSize:1;
