// 狩人：操作に合わせた動き・技のつなぎ・被弾
import {T,V,P,clamp,wrapA,EASE,sample,lerpP,setAct,blendOut} from './kit.js?v=0.9.0';
import {H,view,weapon,weaponType,ranged,MOVESET} from './state.js?v=0.9.0';
import {HC,STAND,GUARD,mkHunterClips} from './clips.js?v=0.9.0';
import {sfx} from './sound.js?v=0.9.0';
import {sparks,flashCharge} from './fx.js?v=0.9.0';
import {shake} from './fx.js?v=0.9.0';
import {holdWeapon,mountGear} from '../lib/jsm/hunter/weapon-grip.js?v=0.9.0';
import {PALM,createHunterMotionPlayer,hunterMotionProfile} from '../lib/jsm/hunter/hunter-motions.js?v=0.9.0';

const FULL_HP=150;
export const RESPAWN=8; // 力尽きてから、里で起き上がるまでの秒数
export function hunterInit(body,scene){
 Object.assign(H,body);
 H.J.handR.scale.set(1,1,1);H.J.handL.scale.set(1,1,1);scene.add(H.o);mkHunterClips(H.rig);
 mountGear(H.J,H.gear);
 H.weaponLook={lance:'spear',tachi:'greatsword'}[weapon.type]||weapon.type; // 動きの組：槍は盾槍、太刀は大剣のものを使う
 H.pose=P(H.rig,STAND);H.prev=P(H.rig,STAND);H.tmp=P(H.rig,STAND);
 H.o.traverse(m=>{if(m.isMesh)m.receiveShadow=false});
}
export const newBuffs=()=>({attack:0,crit:0,hp:0,speed:0,stamina:0,leech:0,storm:0});
// 新しい戦いの始まり。強化も消える
export function hunterReset(spawn){
 H.buffs=newBuffs();hunterRise(spawn);setAct(H,'loco',.01);
}
export function hunterRise(spawn){
 H.maxHp=FULL_HP+H.buffs.hp;
 Object.assign(H,{x:spawn.x,z:spawn.z,yaw:spawn.yaw,spd:0,hp:H.maxHp,hpR:H.maxHp,st:100,stT:0,drawn:false,act:'loco',t:0,ph:0,blendT:1,blendDur:.1,charge:0,chargeT:0,kbx:0,kbz:0,inv:2,queued:null,hitDone:false,ev:{},dead:0,
  released:false,guard:false,demon:false,flow:0,flowTime:0,perfectTime:0,struck:new Set()});
 view.camYaw=H.yaw;
 H.motionPlayer=createHunterMotionPlayer(H.rig.names);H.motionPlayback=null;
 holdSword(false);
}
export function holdSword(inHand){holdWeapon(H,weapon,inHand)}
export function hLoco(out,dt){
 const drawn=H.drawn,speed=Math.max(0,H.spd),run=drawn?0:T.MathUtils.smoothstep(speed,2.8,5.4);
 const w=T.MathUtils.smoothstep(speed,0,.45),tm=performance.now()/1000;
 // 速く歩くほど歩幅を広げ、足と腕の回転が細かくなりすぎないようにする
 const reach=T.MathUtils.smoothstep(speed,.6,2.4),stride=(drawn?.95:1)*T.MathUtils.lerp(T.MathUtils.lerp(1.35,2.1,reach),2.65,run);
 // 弓で狙ったまま下がる時は、足を逆に送る
 const back=ranged&&(H.aiming||H.stepping)&&H.wantDir!=null&&Math.cos(H.wantDir-H.yaw)<-.3;
 H.ph=(H.ph+(back?-1:1)*speed*dt/stride+1)%1;
 const q=H.ph*Math.PI*2,s=Math.sin(q),c=Math.cos(q);
 const rest=H.clothes?.idlePose||STAND;
 const base=drawn?(ranged?{...GUARD,uArmR:rest.uArmR,fArmR:rest.fArmR,handR:rest.handR}:GUARD):rest;
 const idle={...base,chest:[(base.chest?.[0]||0)+Math.sin(tm*2.2)*.012,base.chest?.[1]||0,0]};
 const drop=T.MathUtils.lerp(.045+.008*reach,.09,run)-T.MathUtils.lerp(.012+.010*reach,.012,run)*Math.cos(2*q);
 const swing=T.MathUtils.lerp(.34,.71,run),elbow=T.MathUtils.lerp(.18,1.02,run);
 const mv=drawn?{...GUARD,spine:[.09,-.28,0]}:{
  spine:[.045+.19*run,.045*s,0],chest:[.012,.065*s,0],head:[-.045-.14*run,-.07*s,0],
  uArmL:[swing*s,0,.10+.045*run],uArmR:[-swing*s,0,-.10-.045*run],
  fArmL:[-elbow-.18*run*Math.max(0,-s),0,0],fArmR:[-elbow-.18*run*Math.max(0,s),0,0],
  handL:[.035,0,0],handR:[.035,0,0]
 };
 // 弓を持って歩く時は、あいている右手だけを、武器を持たない歩きと同じように振る
 if(drawn&&ranged)Object.assign(mv,{uArmR:[-swing*s*.7,0,-.12],fArmR:[-elbow-.12*Math.max(0,s),0,0],handR:[.035,0,0]});
 // 手のひらを体の方へ向ける（立ち姿と同じ向き）
 if(H.clothes)for(const [side,sign] of drawn?(ranged?[['R',-1]]:[]):[['L',1],['R',-1]]){mv['fArm'+side][1]=PALM.forearm*sign;mv['hand'+side][1]=PALM.hand*sign}
 // Solve two-bone leg pose from a continuous stance/swing ankle path.
 // Stance keeps the ankle at a constant height; swing adds clearance.
 const a=H.skinned?H.J.shinL.position.length():.44,b=H.skinned?H.J.footL.position.length():.43;
 for(const [side,phase,sign] of [['L',q,1],['R',q+Math.PI,-1]]){
  const step=Math.sin(phase),lift=Math.max(0,Math.cos(phase));
  const z=step*T.MathUtils.lerp(.22+.12*reach,.41,run)*(drawn?.86:1);
  const y=a+b-drop-lift*T.MathUtils.lerp(.12,.23,run);
  const d=clamp(Math.hypot(y,z),Math.abs(a-b)+.001,a+b-.001);
  const knee=Math.PI-Math.acos(clamp((a*a+b*b-d*d)/(2*a*b),-1,1));
  const hip=-Math.atan2(z,y)-Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
  mv['thigh'+side]=[hip,0,sign*.055];mv['shin'+side]=[knee,0,0];
  mv['foot'+side]=[-hip-knee+.10*lift,0,0];
 }
 mv._r=[-drop,0,0];
 if(H.skinned){const turn=(drawn?.035:.065)*s;mv.hips=[0,-turn,.018*c];mv.spine=[mv.spine[0],mv.spine[1]+turn,-.018*c]}
 lerpP(P(H.rig,idle),P(H.rig,mv),w,out);return out
}
export function pressedBtn(I){return I.both?'both':I.tri?'tri':I.cir?'cir':I.r2?'r2':null}
export function pickMove(map,btn){let id=map?.[btn];if(id&&HC['atk_'+id]?.demonOnly&&!H.demon)id=map.tri;return id&&HC['atk_'+id]?id:null}
export function toggleDemon(){if(H.demon){H.demon=false}else if(H.st>10)hStart('atk_demon')}
export function hStart(a){const fromAtk=H.act.startsWith('atk');setAct(H,a,a==='roll'||a==='hop'?0.06:a.startsWith('atk')?(fromAtk?0.07:0.1):0.12);H.hitIdx=-1;H.struck.clear();
 if(a.startsWith('atk')){const c=HC[a];H.charge=0;H.chargeT=0;H.released=false;H.drawAtk=!H.drawn;H.drawn=true;H.trail.length=0;H.queued=null;H.countered=false;
  if(c.hit&&!ranged&&c.hold===undefined)H.whoosh='swing';if(ranged)sfx('bowDraw');
  if(H.chargeCarry&&c.hold!==undefined){H.charge=H.chargeCarry;flashCharge(H.charge)}H.chargeCarry=0;
  H.assistYaw=null;if(H.aiming||H.focusMode||ranged)H.yaw=view.camYaw;
  else if(view.assist){H.assistYaw=view.assist();if(H.assistYaw!==null)H.yaw+=clamp(wrapA(H.assistYaw-H.yaw),-.9,.9)} // 画面のボタンの時だけ、近くの獣の方へ向く
 }
 if(a==='roll'||a==='hop')sfx('roll');
 if(a==='roll'){H.rollMoving=H.wantDir!=null&&H.spd>1.2;H.st-=25;H.stT=0.6;H.rollDir=H.wantDir??H.yaw;H.yaw=H.rollDir;
  // 弓：回避すると次の射撃の溜め段階が1つ上がる（チャージステップ）
  if(MOVESET.aim&&H.drawn&&weaponType.charge)H.chargeCarry=Math.min((H.lastCharge||0)+1,weaponType.charge.levels.length);}
 if(a==='hop'){H.st-=15;H.stT=0.5;if(H.wantDir!=null){H.yaw=H.wantDir;H.hopSign=1}else H.hopSign=-1}}
export function hUpdate(dt,I){const c=HC[H.act];H.inv=Math.max(0,H.inv-dt);
 H.perfectTime=Math.max(0,H.perfectTime-dt);
 H.flowTime-=dt;
 if(H.flow>0&&H.flowTime<=0){H.flow--;H.flowTime=weaponType.flow.decay}
 if(H.demon){H.st=Math.max(0,H.st-7*dt);H.stT=.3;if(H.st<=0||!H.drawn)H.demon=false}
 H.aiming=Boolean(MOVESET.aim&&I.l2Held&&!H.dead&&['loco','guard'].includes(H.act)||MOVESET.aim&&I.l2Held&&H.act.startsWith('atk'));
 H.focusMode=Boolean(!MOVESET.aim&&I.l2Held&&H.drawn&&!H.dead);
 H.stepping=Boolean(HC[H.act]?.walk&&!H.dead&&H.motionAssets?.['bow-shoot']);
 H.guard=Boolean(MOVESET.r2==='guard'&&weaponType.guard&&I.r2Held&&H.act==='loco'&&H.st>=8&&!H.dead);
 // スタミナ
 H.stT-=dt;if(H.stT<=0&&H.act!=='roll')H.st=Math.min(100,H.st+28*(1+H.buffs.stamina)*dt);
 const ang=Math.hypot(I.mx,I.my)>0.2?Math.atan2(I.dx,I.dz):null;H.wantDir=ang;
 if(H.dead){H.dead+=dt;sample(HC.down,Math.min(1.4,H.t+=dt),H.tmp);blendOut(H,H.tmp,dt);return}
 if(H.guard){
  if(!H.drawn){H.drawn=true;holdSword(true)}
  // ガード中の△：カウンター突き（ランス）
  if(I.tri&&MOVESET.guardStart?.tri){H.guard=false;hStart('atk_'+MOVESET.guardStart.tri);return}
  const walk=(weapon.type==='lance'||weapon.type==='sword')&&ang!==null?1.1:0;
  H.spd=walk;if(walk){H.x+=Math.sin(ang)*walk*dt;H.z+=Math.cos(ang)*walk*dt}
  if(ang!==null&&!walk)H.yaw+=clamp(wrapA(ang-H.yaw),-3*dt,3*dt);
  if(I.roll&&H.st>=20){H.guard=false;hStart(MOVESET.hop?'hop':'roll');return}
  if(walk>0)hLoco(H.tmp,dt);else H.tmp.set(P(H.rig,GUARD));blendOut(H,H.tmp,dt);return;
 }
 if(H.aiming&&!H.drawn){H.drawn=true;holdSword(true)}
 if(H.act==='loco'){const mag=ang===null?0:Math.min(1,Math.hypot(I.mx,I.my));
  const strafe=(H.aiming||H.focusMode)&&H.drawn;
  const sprint=!H.drawn&&I.r1Held&&H.st>1&&mag>.2;
  const mx=(strafe?(H.aiming?1.8:2.3):H.drawn?3.2:sprint?8.8:6.4)*(1+H.buffs.speed);
  if(sprint){H.st=Math.max(0,H.st-16*dt);H.stT=.4}
  if(strafe){
   H.yaw+=clamp(wrapA(view.camYaw-H.yaw),-12*dt,12*dt);
   H.spd+=(mx*mag-H.spd)*Math.min(1,dt*10);
   if(ang!==null){H.x+=Math.sin(ang)*H.spd*dt;H.z+=Math.cos(ang)*H.spd*dt}
  }else{
   if(ang!==null){const d=wrapA(ang-H.yaw);H.yaw+=clamp(d,-(H.drawn?6:11)*dt,(H.drawn?6:11)*dt)}
   H.spd+=(mx*mag*(ang!==null?Math.max(0.2,Math.cos(wrapA(ang-H.yaw))):0)-H.spd)*Math.min(1,dt*10);
   H.x+=Math.sin(H.yaw)*H.spd*dt;H.z+=Math.cos(H.yaw)*H.spd*dt;
  }
  hLoco(H.tmp,dt);blendOut(H,H.tmp,dt);
  const btn=pressedBtn(I);
  if(I.roll&&H.st>=20)hStart(MOVESET.hop&&H.drawn?'hop':'roll');
  else if(btn==='r2'&&MOVESET.r2==='demon')toggleDemon();
  else if(btn&&!(btn==='r2'&&MOVESET.r2==='guard')){const id=pickMove(MOVESET.start,btn);
   // 抜刀攻撃：背中から抜くモーションを見せてから技へ
   if(id&&!H.drawn&&!ranged&&H.motionAssets?.[hunterMotionProfile(H).draw]){hStart('draw');H.queued=btn}
   else if(id)hStart('atk_'+id)}
  else if(I.sheathe){if(H.drawn){H.demon=false;hStart('sheathe')}else if(H.motionAssets?.[hunterMotionProfile(H).draw])hStart('draw')}return}
 // 弓は引いている間も歩ける
 if(H.stepping){const mag=ang===null?0:Math.min(1,Math.hypot(I.mx,I.my));H.spd+=(2*mag-H.spd)*Math.min(1,dt*10);
  if(ang!==null){H.x+=Math.sin(ang)*H.spd*dt;H.z+=Math.cos(ang)*H.spd*dt}
  if(!H.hitDone)H.yaw=view.camYaw;
 }else H.spd=0;
 const t0=H.t;let rate=H.demon&&H.act.startsWith('atk')?1.15:H.act==='draw'&&H.queued?1.8:1;
 if(c&&c.hold!==undefined&&H.t>=c.hold&&H.chargeT>=0&&!H.released){ // ため：ボタンを押し続けると構えたままためる
  const levels=weaponType.charge?.levels||[.55,1.1];
  if(I[c.holdBtn+'Held']&&H.chargeT<(ranged?60:levels.at(-1)+.35)){H.t=c.hold;H.chargeT+=dt;const lv=Math.max(H.charge,levels.filter(time=>H.chargeT>=time).length);if(lv>H.charge){H.charge=lv;flashCharge(lv)}rate=0;if(ranged||H.aiming)H.yaw=view.camYaw}else{H.released=true;if(!ranged)H.whoosh=H.charge?'swingBig':'swing'}}
 if(rate)H.t+=dt*rate;
 // 風切りは、刃が当たる少し前に
 if(H.whoosh&&c?.hit&&H.t>=c.hit[0]-.12){sfx(H.whoosh);H.whoosh=null}
 if(H.act.startsWith('atk')&&H.t<0.12&&(H.assistYaw??ang)!==null&&!ranged&&!H.aiming&&!H.focusMode){H.yaw+=clamp(wrapA((H.assistYaw??ang)-H.yaw),-8*dt,8*dt)}
 if(c?.move)for(const [a,b,dist,ease=EASE.sio] of c.move){const u0=clamp((t0-a)/(b-a),0,1),u1=clamp((H.t-a)/(b-a),0,1),d=(ease(u1)-ease(u0))*dist*(H.act.startsWith('atk')?1+H.charge*0.1:H.act==='hop'?H.hopSign:1);H.x+=Math.sin(H.yaw)*d;H.z+=Math.cos(H.yaw)*d}
 if(c?.hits){const i=c.hits.findIndex(w=>H.t>=w[0]&&H.t<=w[1]);if(i>=0&&i!==H.hitIdx){H.hitIdx=i;H.hitDone=false;H.struck.clear();if(i>0)sfx('swing')}}
 if(H.act.startsWith('atk')&&H.drawAtk&&!H.inHand&&H.t>Math.min(.22,c.dur*.23)){holdSword(true);sfx('draw')}
 if(H.act==='atk_demon'&&!H.demon&&H.t>=c.dur*.6){H.demon=true;sfx('charge2')}
 if(H.act==='draw'){
  const btn=pressedBtn(I);if(btn)H.queued=btn;
  if(!H.inHand&&H.t>=c.swap){holdSword(true);H.drawn=true;sfx('draw')}
  // 抜刀攻撃は、剣を振りかぶったところで技へつなぐ（遅くならないように）
  if(H.t>=c.dur*(H.queued?.7:1)&&H.queued){const id=pickMove(MOVESET.start,H.queued);H.queued=null;if(id){hStart('atk_'+id);H.t=(HC['atk_'+id].hold??0)*.6;return}}
 }
 if(H.act==='sheathe'){if(ang!==null){H.yaw+=clamp(wrapA(ang-H.yaw),-4*dt,4*dt);H.x+=Math.sin(H.yaw)*1.5*dt;H.z+=Math.cos(H.yaw)*1.5*dt}if(H.inHand&&H.t>c.swap){holdSword(false);H.drawn=false;sfx('sheathe')}}
 if(H.act==='down'||H.act==='hit'){H.x+=H.kbx*dt;H.z+=H.kbz*dt;const k=Math.exp(-dt*(H.act==='down'?3.5:8));H.kbx*=k;H.kbz*=k;if(H.act==='down'&&H.t>0.8&&H.t<1.5&&I.roll){hStart('roll');return}}
 if(H.stepping)hLoco(H.tmp,dt);else if(c)sample(c,H.t,H.tmp);
 blendOut(H,H.tmp,dt);
 if(H.act.startsWith('atk')){
  // 先行入力：技の途中で押したボタンを覚えておき、つなぎの時間になったら次の技へ
  const btn=pressedBtn(I);
  if(btn&&H.t>0.08)H.queued=btn;
  if(I.roll&&H.t>0.08)H.queued='roll';
  if(c.repeat&&I[c.repeat+'Held']&&H.t>=c.win[0]&&!H.queued)H.queued=c.repeat;
  if(H.queued&&H.queued!=='roll'&&H.t>=c.win[0]){
   const q=H.queued;
   if(q==='r2'&&MOVESET.r2==='demon'){H.queued=null;toggleDemon();if(H.act!=='atk_demon')return;return}
   const id=pickMove(c.next,q);
   if(id){H.queued=null;H.released=false;hStart('atk_'+id);return}
  }
  if(H.t>=c.cancel&&H.queued==='roll'&&H.st>=20){H.queued=null;H.released=false;hStart(MOVESET.hop?'hop':'roll');return}}
 if(H.t>=(c?c.dur:1)){H.released=false;H.queued=null;setAct(H,'loco',0.18)}}
export function hIframe(){const c=HC[H.act];return H.dead||H.inv>0||(c?.ifr&&H.t>=c.ifr[0]&&H.t<=c.ifr[1]+0)}
export function hDamage(dmg,kind,fx,fz){
 const poison=kind==='poison';
 if((!poison&&hIframe())||H.dead){
  if(!H.dead&&H.act==='roll'&&weaponType.perfect&&H.t<=weaponType.perfect.window){if(!H.perfectTime){sfx('charge2');sparks(V(H.x,1.2,H.z),6,true)}H.perfectTime=weaponType.perfect.time}
  return false;
 }
 if(!poison&&weaponType.hurtMult)dmg*=weaponType.hurtMult;
 const cur=HC[H.act],counterGuard=Boolean(!poison&&cur?.guardFrames&&H.t>=cur.guardFrames[0]&&H.t<=cur.guardFrames[1]);
 const armored=Boolean(!poison&&(cur?.armor===true||cur?.armor===kind)&&H.t<=(cur.hit?.[1]??0)+.05);
 if(!poison&&(H.guard||counterGuard)){H.st=Math.max(0,H.st-16);H.stT=.55;dmg*=weaponType.guard?.mult??.5}
 if(armored)dmg*=.7;
  H.hp=Math.max(0,H.hp-Math.max(1,Math.round(dmg)));sfx(H.guard||counterGuard?'guard':'hurt');
 if(!poison)shake(kind==='down'?0.35:0.15);
 const l=Math.hypot(fx,fz)||1;if(H.inHand&&!H.drawn)holdSword(false);
 if(H.hp<=0){sfx('down');H.dead=0.001;setAct(H,'down',0.08);H.t=0;H.kbx=fx/l*7;H.kbz=fz/l*7;return true}
 if(poison)return true;
 if(H.guard||counterGuard){H.inv=.2;if(counterGuard){H.countered=true;sparks(V(H.x,1.2,H.z),6,false);}return true}
 if(armored){H.inv=.15;return true}
 if(kind==='down'){setAct(H,'down',0.06);H.kbx=fx/l*8;H.kbz=fz/l*8;H.yaw=Math.atan2(-fx,-fz)}else{setAct(H,'hit',0.05);H.kbx=fx/l*4;H.kbz=fz/l*4}
 H.inv=0.25;H.released=false;H.queued=null;return true}
