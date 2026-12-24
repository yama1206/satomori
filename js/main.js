// 起動と、1コマごとの流れ
import {V,applyPose,clamp,ik2} from './kit.js?v=0.8.1';
import {H,I,M,$,VERSION,cam,loadout,mode,online,params,scene,view,weapon} from './state.js?v=0.8.1';
import {lookOf} from './loadout.js?v=0.8.1';
import {HC} from './clips.js?v=0.8.1';
import {boss,placeCode,readPlace,stage,usePlace} from './stages.js?v=0.8.1';
import {FIELD,buildScene,placeCamera,renderer,updCam,watchSpeed} from './stage.js?v=0.8.1';
import {loadBody} from './body.js?v=0.8.1';
import {RESPAWN,hUpdate,hunterInit,hunterRise} from './hunter.js?v=0.8.1';
import {loadBoss,mUpdate,rollBoss} from './boss.js?v=0.8.1';
import {bowLoose,checkSwordHit,recordTip,updateShots} from './combat.js?v=0.8.1';
import {authority,beginHunter,snapshot,startBattle,startPlace,syncBattle,transport,updateMyState} from './battle.js?v=0.8.1';
import {MOBS,WORKS,ask,createDefense,def,defenseStep,resetDefense,waveLanes} from './defense.js?v=0.8.1';
import {KINDS,createGhost} from './structures.js?v=0.8.1';
import {choose,followRun,newRound,run} from './rounds.js?v=0.8.1';
import {listen} from './listen.js?v=0.8.1';
import {calm,device,readInput} from './input.js?v=0.8.1';
import {createMap,drawHud} from './hud.js?v=0.8.1';
import {initTrail,showMsg,updDmg,updFx,updTrail} from './fx.js?v=0.8.1';
import {VOLUMES,loadSounds,menuSounds,readVolume,saveVolume,sfx,silent} from './sound.js?v=0.8.1';
import {touch} from './device.js?v=0.8.1';
import {hold} from './arena.js?v=0.8.1';
import {activePad,createPadNav} from './pad-nav.js?v=0.8.1';
import {createPeerRoom} from './peer.js?v=0.8.1';
import {alignGrip} from '../lib/jsm/hunter/weapon-grip.js?v=0.8.1';
import {poseGear} from '../lib/jsm/hunter/weapon-models.js?v=0.8.1';
import {HN} from '../lib/jsm/hunter/hunter-rig.js?v=0.8.1';
import {loadHunterMotions} from '../lib/jsm/hunter/hunter-motions.js?v=0.8.1';

const WARM=9,HEAL=10; // 門の篝火の暖かさが届く距離と、1秒に戻る体力
const kinds=Object.keys(KINDS);
let paused=false,ended=false,build=null,ghost,lastKind=0;

// ---------- 止めた時・終わった時・切れた時の板 ----------
function panel(title,text,buttons){
 $('panel-title').textContent=title;$('panel-text').textContent=text;
 $('panel-buttons').replaceChildren(...buttons.map(([label,act])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>act(b);return b}));
 $('panel').hidden=false;document.exitPointerLock?.();
}
const volumeName=()=>'効果音：'+VOLUMES.find(([id])=>id===readVolume())[1];
function nextVolume(button){const i=VOLUMES.findIndex(([id])=>id===readVolume());saveVolume(VOLUMES[(i+1)%VOLUMES.length][0]);button.textContent=volumeName()}
const title=()=>{location.href='index.html'},closePanel=()=>{$('panel').hidden=true;document.activeElement?.blur()};
function pause(on){
 paused=on;if(!on){closePanel();return}
 panel(online?'メニュー（戦いは続いています）':'ひと休み',weapon.name,[['続ける',()=>pause(false)],[volumeName(),nextVolume],...(authority?[['最初からやり直す',again]]:[]),['タイトルへ',title]]);
}
function again(){paused=ended=false;closePanel();resetDefense();newRound();beginHunter();build=null}
function finish(won){
 ended=true;build=null;
 panel(won?'里を守りぬいた！':'里の門が破られた…',won?`${boss.name}を討ち、${stage.waves.length}つの波を越えました。`:`第${def.wave}波で力尽きました。設置物の場所や強化を変えて、もう一度。`,
  [...(authority?[['もう一度',again]]:[]),['タイトルへ',title]]);
 if(!authority)$('panel-text').textContent+='　部屋の主が「もう一度」を選ぶと、また始まります。';
}
const nav=createPadNav({root:()=>$('panel').hidden?null:$('panel'),back(){if(paused){sfx('back');pause(false)}}});

// ---------- 設置 ----------
function spot(){
 const yaw=view.camYaw,far=kinds[build.at]==='trap'?2.8:3.2;
 return {kind:kinds[build.at],x:H.x+Math.sin(yaw)*far,z:H.z+Math.cos(yaw)*far,yaw};
}
function buildStep(act){
 if(act.build||act.back){sfx('back');build=null;ghost.show(null);return}
 const move=act.right-act.left;if(move){sfx('move');build.at=(build.at+move+kinds.length)%kinds.length;lastKind=build.at}
 if(act.number)lastKind=build.at=act.number-1;
 const p=spot();build.problem=WORKS.problem(p.kind,p.x,p.z,p.yaw,def.wood);ghost.show(p.kind,p.x,p.z,p.yaw,!build.problem);
 if(act.place){if(build.problem)sfx('deny');else ask({type:'build',...p})}
 if(act.sell||act.sheathe){
  const near=WORKS.list.map(s=>({s,d:WORKS.nearest(s,p).dist})).filter(o=>o.d<2.2).sort((a,b)=>a.d-b.d)[0];
  if(near)ask({type:'sell',id:near.s.id});
 }
}

// ---------- スマホ：コントローラーを待つ ----------
let alone=false,halted=false,begun=false; // コントローラーがない／そのために止めている
function watchPad(){
 const none=!activePad();
 if(none!==alone){
  alone=none;$('nopad').hidden=!none;
  if(none&&!ended&&!paused)pause(halted=true);
  else if(!none&&halted){halted=false;if(paused)pause(false)}
 }
}

// ---------- 1コマ ----------
export function step(dt){
 const menu=!$('panel').hidden,mine=menu?'menu':run.choices?'pick':build?'build':'fight',act=readInput(dt,mine);
 nav.update(dt);if(touch&&begun)watchPad();
 if(act.menu&&!ended&&(!menu||paused))pause(!paused);
 if(paused&&!online)return;
 if(mine==='pick'){
  if(act.right!==act.left)sfx('move');run.at=(run.at+act.right-act.left+3)%3;
  if(act.number)choose(act.number-1);else if(act.ok)choose(run.at);
 }else if(mine==='build')buildStep(act);
 else if(mine==='fight'&&act.build&&!H.dead&&!ended){sfx('ok');build={at:lastKind,problem:''}}
 if(act.up&&mine!=='pick'&&mine!=='menu'&&def.phase==='prep'){sfx('ready');ask({type:'ready'})};
 if(H.dead&&build){build=null;ghost.show(null)}
 if(ended)calm();

 const stop=view.hitStop>0;if(stop)view.hitStop-=dt;
 const slow=stop?dt*.02:dt;
 if(H.inHand)recordTip();
 hUpdate(slow,I);
 if(H.dead>RESPAWN&&def.phase!=='lost'){hunterRise(startPlace());placeCamera()}
 // 門の篝火のそばでは、少しずつ傷がいえる
 if(!H.dead&&H.hp<H.maxHp&&Math.hypot(H.x-FIELD.gate.x,H.z-FIELD.gate.z)<WARM)H.hp=Math.min(H.maxHp,H.hp+HEAL*slow);
 if(authority){updateMyState();authority.step(slow);if(M.o.visible)mUpdate(slow)}
 MOBS.update(slow,H);
 for(const m of MOBS.list){const dx=m.x-cam.position.x,dz=m.z-cam.position.z,d=Math.hypot(dx,dz);m.o.visible=d<12||d<90&&dx*Math.sin(view.camYaw)+dz*Math.cos(view.camYaw)>0}
 defenseStep(slow);

 // 狩人の体：大型獣と設置物から押し出す
 const attack=snapshot?.attack,rushing=snapshot?.phase!=='recovery'&&(attack?.path?.length>0||snapshot?.phase==='attack'&&attack?.attackId==='cprep');
 if(!M.dead&&!rushing)for(const z of [M.FZ,(M.FZ+M.HZ)/2,M.HZ]){
  const p=M.o.localToWorld(V(0,0,z)),r=M.bodyR*1.375+.35,dx=H.x-p.x,dz=H.z-p.z,d=Math.hypot(dx,dz);
  if(d<r&&d>1e-4){H.x=p.x+dx/d*r;H.z=p.z+dz/d*r}
 }
 WORKS.block(H,.35);hold(H,48,.5);
 poseHunter(slow);
 M.o.position.set(M.x,M.y,M.z);M.o.rotation.y=M.yaw;rollBoss();applyPose(M,M.pose);if(M.o.visible)M.mouth?.(M);M.o.updateMatrixWorld(true);
 if(!stop){checkSwordHit();updateShots(slow)}
 syncBattle(dt);
 updTrail();updFx(dt);updCam(dt,I.focus);updDmg(dt);
 if(ended&&def.phase==='prep'){ended=false;closePanel()} // 部屋の主が、もう一度始めた
 const from=followRun();if(from)announce(from);
 listen(dt);drawHud(dt,build);begun=true;
 // コントローラーのボタンだけでは、ブラウザーが音を出させてくれない
 const mute=!silent()||device!=='pad'||readVolume()==='0'||!$('nopad').hidden;if($('soundhint').hidden!==mute)$('soundhint').hidden=mute;
}
// 槍の穂先の向き：突きはまっすぐ前（上段は少し上）、なぎ払いは右から左へ
function lanceAim(){
 const c=HC[H.act];if(weapon.type!=='lance'||!c?.hit||!H.act.startsWith('atk')||H.t>c.hit[1]+.12)return null;
 if(c.id!=='sweep')return {yaw:H.yaw,pitch:c.id[0]==='u'?.22:-.06};
 const u=clamp((H.t-c.hit[0]+.08)/(c.hit[1]-c.hit[0]+.1),0,1);return {yaw:H.yaw-1.2+2.4*u*u*(3-2*u),pitch:-.08};
}
function poseHunter(dt){
 H.o.position.set(H.x,0,H.z);H.o.rotation.y=H.yaw;applyPose(H,H.pose);H.body.quaternion.identity();
 const authored=H.motionPlayer.apply(H,I,H.motionAssets,HC,dt);
 H.clothes.update(dt,{speed:H.spd,yaw:H.yaw,lift:H.body.position.y,attack:H.act==='loco'?0:1},H.o.position.distanceTo(cam.position));
 H.o.updateMatrixWorld(true);alignGrip(H,weapon,authored,dt,lanceAim());poseGear(H,H.inHand,bowLoose());H.o.updateMatrixWorld(true);
 if(!authored&&weapon.type==='greatsword'&&H.inHand&&!['cover','down'].includes(H.act)&&!H.dead){ // 左手で柄を握る
  ik2(H.J.uArmL,H.J.fArmL,H.la,H.lf,H.sword.localToWorld(V(0,0,-.2)),H.J.chest.localToWorld(V(.6,-.5,-.25)));H.J.handL.quaternion.identity();H.J.handL.updateMatrixWorld(true);
 }
 // ため終わったら刃の光を消す。気刃斬り・鬼人化・見切りの間は光らせる
 if(HC[H.act]?.hold===undefined){H.charge=0;H.bladeMat.emissive.set(HC[H.act]?.glow?0x902018:H.demon?0x401010:H.perfectTime>0?0x403010:0)}
}
function announce(from){
 if(def.phase==='wave'){
  if(stage.waves[def.wave-1].boss){showMsg(boss.name+' 襲来','里の門を守れ');sfx('bossWave')}
  else{showMsg('第'+def.wave+'波',waveLanes().length>2?'獣が3つの道から来る':`獣が${stage.from||'森'}から来る`);sfx('wave')}
 }else if(def.phase==='prep'&&from==='wave'){sfx('clear');showMsg('波を越えた','強化を1つ選べます')}
 else if(def.phase==='won'){sfx('win');finish(true)}
 else if(def.phase==='lost'){sfx('lose');finish(false)}
}

// ---------- 起動 ----------
const loading=text=>{$('ld-text').textContent=text};
function stuck(text){
 $('ld').hidden=false;loading(text);const back=document.createElement('a');back.href='index.html';back.textContent='タイトルに戻る';$('ld').append(back);
}
async function start(){
 loading(online?'部屋につないでいます…':'読み込んでいます…');
 const saved=readPlace(),code=placeCode(params.get('stage')||saved.stage,params.get('level')||saved.level);
 const room=online?await createPeerRoom(mode,params.get('code')||'',code,{retry:mode==='lguest'?20:0}):null;
 if(room&&(mode==='host'||mode==='lhost')){$('room').hidden=false;$('room').textContent='部屋の番号 '+room.code}
 usePlace(room?room.bossId:code);
 loading(stage.name+'と狩人を用意しています…');
 loadSounds();menuSounds();await buildScene();
 const [body,motions]=await Promise.all([loadBody(lookOf(loadout)),loadHunterMotions(HN,{blocky:true}),loadBoss(scene),createDefense()]);
 hunterInit(Object.assign(body,{motionAssets:motions}),scene);initTrail();ghost=createGhost(scene);createMap();
 startBattle(room,()=>stuck('部屋の主との接続が切れました。'));
 $('ver').textContent='ver '+VERSION;$('ld').hidden=true;
 let last=performance.now();
 const loop=now=>{
  const ms=now-last;last=now;
  if(!window.SATO_MANUAL){step(clamp(ms/1000,0,.05));renderer.render(scene,cam);watchSpeed(ms)}
  requestAnimationFrame(loop);
 };
 requestAnimationFrame(loop);
 addEventListener('pagehide',()=>room?.close());
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!ended&&$('panel').hidden)pause(true)});
}
// 動作の確認用
window.SATO={H,I,M,step,ask,run,view,cam,get def(){return def},get MOBS(){return MOBS},get WORKS(){return WORKS},get field(){return FIELD},get authority(){return authority},get transport(){return transport},draw(){renderer.render(scene,cam);return renderer.info.render},ready:false};
start().then(()=>{window.SATO.ready=true},error=>{console.error(error);stuck(error.message||'始められませんでした。')});
