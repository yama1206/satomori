// 部屋の中の戦い：大型獣の攻撃の判定と、位置・姿勢・守りの様子のやりとり
import {T,setAct,clamp} from './kit.js?v=0.6.0';
import {H,M,$,scene,online,loadout,weapon} from './state.js?v=0.6.0';
import {lookOf} from './loadout.js?v=0.6.0';
import {BossAuthority,LocalBattlePlayer,MockBattleBus} from './boss-battle.js?v=0.6.0';
import {BossTelegraph} from './boss-telegraph.js?v=0.6.0';
import {BossEffects} from './boss-effects.js?v=0.6.0';
import {VisualSnapshots} from './multiplayer-perf.js?v=0.6.0';
import {PartyLooks,packPose} from './party-look.js?v=0.6.0';
import {HN} from '../lib/jsm/hunter/hunter-rig.js?v=0.6.0';
import {hDamage,hIframe,hunterReset} from './hunter.js?v=0.6.0';
import {hideBoss,mDamage} from './boss.js?v=0.6.0';
import {accept,bossTarget,def,followDefense,shareDefense} from './defense.js?v=0.6.0';
import {FIELD,placeCamera} from './stage.js?v=0.6.0';
import {dust,ring,shake} from './fx.js?v=0.6.0';
import {sfx} from './sound.js?v=0.6.0';
import {syncMates} from './mates.js?v=0.6.0';
import {hold} from './arena.js?v=0.6.0';
import {newRound} from './rounds.js?v=0.6.0';

export let authority,localBattle,transport,snapshot=null,drawn=null;
let looks=null,telegraph,effects,sendClock=0,sendPhase='',controlSequence=0,round=null;
const SILENT=10000; // 便りがこれだけ途切れた仲間は、いない人として進める（ミリ秒）
const frames=new VisualSnapshots();
const myState=()=>({x:H.x,z:H.z,hp:H.hp,maxHp:H.maxHp,yaw:H.yaw,lure:weapon.lure}),myPose=()=>online&&H.J?packPose(H,HN):null;

function takeHit(attack,area,progress){
 if(attack.kind==='roar'){
  if(hIframe()||H.act==='down')return false;
  setAct(H,'cover',.08);H.released=false;H.queued=null;return true;
 }
 const lane=area.kind==='lane',x=lane?T.MathUtils.lerp(area.x,area.endX,progress):area.x,z=lane?T.MathUtils.lerp(area.z,area.endZ,progress):area.z;
 return hDamage(attack.damage,attack.kind,H.x-x,H.z-z);
}
// 里の門前に並ぶ。人数が増えても重ならない
export function startPlace(){
 const n=Number(transport.id.slice(1))-1,side=(n%2?1:-1)*Math.ceil(n/2)*1.6;
 return {...FIELD.spawn,z:FIELD.spawn.z+side};
}
export function beginHunter(){hunterReset(startPlace());hold(H,48,.5);placeCamera()}

function receive(frame){
 snapshot=frame;if(authority)return;
 const b=frame.boss;
 if(round!==b.round){round=b.round;frames.clear();beginHunter();newRound()}
 Object.assign(M,{x:b.x,y:b.y||0,z:b.z,yaw:b.yaw,act:b.act,t:b.t,ph:b.ph,hp:b.hp,maxHp:b.maxHp,dead:b.dead,deadT:b.deadT,rage:b.rage});
 M.o.visible=b.x<900;M.pose.set(b.pose);frames.push(frame,performance.now());
}

export function startBattle(room,onDisconnect){
 transport=room?.transport||new MockBattleBus().connect('p1');
 telegraph=new BossTelegraph(scene);effects=new BossEffects(scene,{ring,dust,sfx,shake,mouth:()=>M.mouthPoint?.()});
 if(transport.id==='p1'){
  authority=new BossAuthority(transport,(from,message)=>{
   const p=authority.players.get(from);
   if(M.dead||p.dead||Math.hypot(p.x-M.x,p.z-M.z)>(message.ranged?32:8))return false;
   mDamage(message.damage,['head','leg'].includes(message.part)?message.part:'body',Number.isFinite(message.stun)?clamp(message.stun,0,200):0);return true;
  });
  authority.pick=bossTarget;authority.limit=Math.max(FIELD.size.x,FIELD.size.z);
 }
 localBattle=new LocalBattlePlayer(transport,{state:myState,pose:myPose,hit:takeHit,onSnapshot:receive});
 if(online)looks=new PartyLooks(transport,()=>lookOf(loadout));
 transport.onMessage((from,m)=>{
  if(authority)accept(from,m);
  else if(from==='p1'&&m?.type==='def')followDefense(m);
  else if(from==='p1'&&m?.type==='mob-hit'&&m.to===transport.id&&[m.damage,m.fx,m.fz].every(Number.isFinite)&&['hit','down'].includes(m.kind))hDamage(clamp(m.damage,0,150),m.kind,m.fx,m.fz);
 });
 transport.onDisconnect(onDisconnect);
 hideBoss();beginHunter();
 if(authority)authority.updatePlayer(transport.id,myState());else localBattle.sendState();
}
export const updateMyState=()=>authority.updatePlayer(transport.id,{...myState(),pose:myPose()});

export function syncBattle(dt){
 sendClock+=dt;looks?.update(dt);
 if(authority){
  updateMyState();authority.dropSilent(SILENT);
  const frame=authority.snapshot({x:M.x,z:M.z,yaw:M.yaw,y:M.y,t:M.t,ph:M.ph,act:M.act,hp:M.hp,maxHp:M.maxHp,dead:Boolean(M.dead),deadT:M.deadT,rage:M.rage,pose:Array.from(M.pose),round:def.round});
  localBattle.receive(frame);
  if(online){
   const b=frame.boss,phase=[b.round,frame.attack?.id,frame.phase,b.dead,b.act,b.hp,b.rage].join(':');
   if(phase!==sendPhase){controlSequence=frame.sequence;Object.assign(frame,{controlSequence,sentAt:performance.now()});transport.send(frame);sendPhase=phase;sendClock=0}
   else if(sendClock>=.05-1e-6){
    Object.assign(frame,{controlSequence,sentAt:performance.now()});
    transport.send(frame,{latestOnly:true,fast:frame.phase!=='attack'});sendClock=Math.max(0,sendClock-.05);
   }
   shareDefense(dt);
  }
 }else if(sendClock>=.05-1e-6){localBattle.sendState({latestOnly:true,fast:true});sendClock=Math.max(0,sendClock-.05)}
 if(!snapshot)return;
 drawn=authority?null:frames.sample(performance.now());
 if(online)syncMates(drawn?.players||snapshot.players,transport.id,looks.looks,dt,snapshot.boss.round,Boolean(drawn));
 telegraph.update(snapshot,{id:transport.id,...myState()});effects.update(snapshot);
 const {attack,phase}=snapshot,warning=$('attack-warning');warning.hidden=phase!=='telegraph'||!attack;
 if(!warning.hidden){const aim=attack.targetPlayerId==='core'?'里の門':attack.targetPlayerId===transport.id?'あなた':attack.targetPlayerId.toUpperCase(),text=attack.label+'　→ '+aim;if(warning.textContent!==text)warning.textContent=text}
}
