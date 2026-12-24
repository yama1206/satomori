// 狩人の攻撃の当たり：剣・矢・弓の狙い
import {T,V,rnd,clamp,wrapA} from './kit.js?v=0.8.1';
import {H,M,view,scene,weapon,weaponType,ranged} from './state.js?v=0.8.1';
import {HC} from './clips.js?v=0.8.1';
import {mDamage} from './boss.js?v=0.8.1';
import {MOBS} from './defense.js?v=0.8.1';
import {sfx} from './sound.js?v=0.8.1';
import {shake,sparks,dmgNum,bolt} from './fx.js?v=0.8.1';

// 大型獣の当たり判定（体の球）
function MHBf(){return [['head',null,V(0,0,M.headZ),M.bodyR*0.75],['neck',null,V(0,0,0.4),M.bodyR*0.7],['body',null,V(0,0.2,M.FZ-M.midZ),M.bodyR],['body',null,V(0,0,0),M.bodyR*1.05],['body',null,V(0,0,M.HZ-M.midZ),M.bodyR],['leg','fLL',V(0,-0.3,0),0.5],['leg','fLR',V(0,-0.3,0),0.5],['leg','bLL',V(0,-0.3,0),0.5],['leg','bLR',V(0,-0.3,0),0.5]]}
export function mSpheres(){
 const out=[];for(const [nm,j,lp,r] of MHBf()){const jo=j?M.J[j]:nm==='head'?M.J.head:nm==='neck'?M.J.neck:M.J.torso;out.push([nm,jo.localToWorld(lp.clone()),r*1.25])}
 return out;
}

const shots=[];
const arrowGeometry=new T.ConeGeometry(.04,.37,5).rotateX(Math.PI/2);

// 1振りで、同じ相手には1回だけ当たる（大型獣は、どの部位でも1匹と数える）
const targetOf=part=>part.startsWith('mob:')?part:'boss';
// 当たった瞬間：ダメージ・ヒットストップ・火花・数字
function dealWeaponHit(part,point,base,level,stop,flinch=true){
 const weak=part==='head',cur=HC[H.act],mob=part.startsWith('mob:'),critical=Math.random()*100<weapon.crit+H.buffs.crit;
 const momentum=(H.demon?1.2:1)*(1+(weaponType.flow?.pct||0)*H.flow/100)*(H.perfectTime>0?1+weaponType.perfect.atkUp:1);
 const damage=Math.round(base*momentum*(H.countered?1.5:1)*(1+weapon.attack/100)*(1+H.buffs.attack)*(weak?1.3:part==='leg'?.85:1)*(critical?1.4:1)*rnd(.95,1.05));
 let shown=damage,guarded=false;
 if(mob){const hit=MOBS.strike(MOBS.byPart(part),damage,H,flinch);if(!hit)return;shown=hit.dmg;guarded=hit.guarded}
 else{mDamage(damage,part,weak?(cur?.stun||0)+(weaponType.stun||0)*(1+level):0)}
 if(weaponType.flow){H.flow=Math.min(H.flow+1,weaponType.flow.max);H.flowTime=weaponType.flow.keep}
 if(H.buffs.leech&&!H.dead)H.hp=Math.min(H.maxHp,H.hp+H.buffs.leech*(weaponType.leech||1));
 if(H.buffs.storm&&(level>=2||H.struck.size===1&&weaponType.storm?.moves.includes(cur?.id)))storm(point,damage*.35*H.buffs.storm,part);
 view.hitStop=Math.max(view.hitStop,(stop[0]+stop[1]*level)*(mob?.5:1));
 shake((mob?.04:.08)+(mob?.03:.06)*level);sparks(point,(mob?5:8)+level*3,weak||critical);dmgNum(point,shown,weak||critical);sfx(guarded?'guard':level>=2?'hitBig':ranged?'arrowHit':'hit',{at:point});
}
// 強化「雷鳴の一撃」：近くの小型獣へ雷が飛ぶ
function storm(from,damage,struck){
 const near=MOBS.list.filter(m=>!m.dead&&'mob:'+m.uid!==struck).map(m=>({m,d:Math.hypot(m.x-from.x,m.z-from.z)})).filter(o=>o.d<7).sort((a,b)=>a.d-b.d).slice(0,3);
 for(const {m} of near){const at=V(m.x,.6,m.z),hit=MOBS.strike(m,damage,H);bolt(from,at);sfx('thunder',{at});if(hit)dmgNum(at,hit.dmg,true)}
}
function shootArrow(c){
 const level=H.charge,scale=weaponType.charge.mult[Math.min(level,weaponType.charge.mult.length)-1]||1;
 H.hitDone=true;H.lastCharge=level;sfx('bowShoot',{gain:.8+.15*level,rate:1-.05*level});
 const {origin,direction}=bowLine(),mesh=new T.Mesh(H.arrow||arrowGeometry,H.bladeMat);
 mesh.position.copy(origin);mesh.rotation.set(-Math.asin(direction.y),Math.atan2(direction.x,direction.z),0,'YXZ');scene.add(mesh);
 shots.push({mesh,direction,left:c.pierce?30:ARROW_RANGE,damage:c.dmg[0]*scale,level,stop:c.stop,pierce:c.pierce,struck:new Set()});
}
export function updateShots(dt){
 const spheres=shots.length?hitSpheres():[];
 for(let i=shots.length-1;i>=0;i--){
  const shot=shots[i], start=shot.mesh.position, step=Math.min(shot.left,dt*26);
  const hit=spheres.find(([part,p,r])=>{
   if(shot.struck.has(targetOf(part)))return false;
   const along=clamp(p.clone().sub(start).dot(shot.direction),0,step);
   return start.clone().addScaledVector(shot.direction,along).distanceToSquared(p)<r*r;
  });
  if(hit){dealWeaponHit(hit[0],hit[1],shot.damage,shot.level,shot.stop);shot.struck.add(targetOf(hit[0]))}
  start.addScaledVector(shot.direction,step);
  shot.left-=step;
  if(hit&&!shot.pierce||shot.left<=0||start.y<0){scene.remove(shot.mesh);shots.splice(i,1)}
 }
}
// 当たり判定の球：大型獣＋小型獣
function hitSpheres(){return [...(M.dead?[]:mSpheres()),...MOBS.spheres()]}
// 剣の刃が通った所にいる相手へ。何匹でもまとめて斬れる
export function checkSwordHit(){
 const c=HC[H.act],w=c?.hits?c.hits[H.hitIdx]:c?.sweep||c?.hit;
 if(!w||!H.inHand||H.t<w[0]||H.t>w[1])return;
 if(ranged){if(!H.hitDone)shootArrow(c);return}
 const spheres=hitSpheres(),level=c.hold!==undefined?H.charge:0;
 if(weaponType.swing){swingHit(c,spheres,level);return}
 for(let z=.3;z<=1.75;z+=.18){
  const p=H.sword.localToWorld(V(0,0,z)),old=H.prevTip?.[Math.round(z*10)],middle=old?.clone().lerp(p,.5);
  for(const [part,at,r] of spheres){
   // 横になぐ刃は高い所を通るので、足もとの小型獣には高さを合わせる
   const center=c.sweep&&part.startsWith('mob:')?V(at.x,Math.max(at.y,p.y),at.z):at;
   if(H.struck.has(targetOf(part))||!(p.distanceTo(center)<r||middle?.distanceTo(center)<r))continue;
   H.struck.add(targetOf(part));dealWeaponHit(part,p,c.dmg[Math.min(level,c.dmg.length-1)],level,c.stop);
  }
 }
}
// 大剣と弓のほかの武器：狩人の前の扇の中にいる相手へ。技の reach と arc は、届く長さと幅の倍率
function swingHit(c,spheres,level){
 const {swing,charge}=weaponType,reach=swing.reach*(c.reach||1),half=Math.min(Math.PI,swing.arc/2*(c.arc||1)),scale=level?charge.mult[Math.min(level,charge.mult.length)-1]:1;
 const near=spheres.map(([part,p,r])=>{const x=p.x-H.x,z=p.z-H.z;return {part,p,r,x,z,d:Math.hypot(x,z)}}).sort((a,b)=>a.d-b.d);
 for(const {part,p,r,x,z,d} of near){
  if(H.struck.has(targetOf(part))||d>reach+r*.55||Math.abs(p.y-1.1)>r+1)continue;
  // 体が大きい相手や近い相手は、端がかかれば当たる
  if(Math.abs(wrapA(Math.atan2(x,z)-H.yaw))>half+Math.asin(Math.min(1,r*.7/Math.max(d,.01))))continue;
  const first=!H.struck.size;H.struck.add(targetOf(part));dealWeaponHit(part,p,c.dmg[0]*scale*(first?1:swing.many),level,c.stop,first||Boolean(swing.heavy));
 }
}
// 弦から手が離れている時：矢を放った後
export function bowLoose(){const c=HC[H.act];return Boolean(ranged&&c?.hit&&H.t>=c.hit[0])}
// ===== 弓の狙い：溜めている間と、狙うボタンの間は、カメラがすぐ後ろへ寄り、矢の飛ぶ先を細い線で見せる =====
// view.aimW：寄り具合（0〜1）、view.aimPitch：狙っている時だけの上下の向き。始めは水平で、終わると元のカメラの高さへ戻る
const ARROW_RANGE=26;let aimLine=null;
const bowDrawing=()=>ranged&&!H.dead&&H.drawn&&(H.aiming||H.act==='atk_shot'&&!H.released&&H.chargeT>.1);
export const lookUp=d=>{if(view.aimKeep>0)view.aimPitch=clamp(view.aimPitch+d,-.6,.6);else view.camPitch=clamp(view.camPitch+d,.02,.95)};
function rayBall(origin,direction,center,radius){const to=center.clone().sub(origin),along=to.dot(direction),miss=to.lengthSq()-along*along;return along<=0||miss>radius*radius?Infinity:Math.max(0,along-Math.sqrt(radius*radius-miss))}
function arrowStop(origin,direction,far,balls){let end=direction.y<-1e-4?Math.min(far,origin.y/-direction.y):far,part=null;for(const [name,p,r] of balls){const d=rayBall(origin,direction,p,r);if(d<end){end=d;part=name}}return {end,part}}
// 矢の出る所と向き。狙っている時は、画面の真ん中にある物へまっすぐ飛ばす
function bowLine(balls=hitSpheres()){
 const flat=V(Math.sin(view.camYaw),0,Math.cos(view.camYaw));
 if(view.aimKeep<=0){const direction=V(Math.sin(H.yaw),0,Math.cos(H.yaw));return {origin:V(H.x,1.30,H.z).addScaledVector(direction,.47),direction}}
 const origin=V(H.x,1.42,H.z).addScaledVector(flat,.47),look=flat.multiplyScalar(Math.cos(view.aimPitch)).setY(-Math.sin(view.aimPitch)),eye=aimPoint().setY(aimPoint().y+.35);
 const {end}=arrowStop(eye,look,ARROW_RANGE,balls);
 return {origin,direction:eye.addScaledVector(look,Math.max(2.5,end)).sub(origin).normalize()}}
export const aimPoint=()=>V(H.x-Math.cos(view.camYaw)*.55,1.52,H.z+Math.sin(view.camYaw)*.55);
export function updAim(dt){
 if(!ranged)return;
 const on=bowDrawing();if(on){if(view.aimKeep<=0)view.aimPitch=0;view.aimKeep=.45}else view.aimKeep=Math.max(0,view.aimKeep-dt); // 続けて射る時に、カメラが行ったり来たりしないよう少し待つ
 if(H.dead||H.act==='roll')view.aimKeep=0;
 view.aimW+=((view.aimKeep>0?1:0)-view.aimW)*Math.min(1,dt*10);if(view.aimW<.002)view.aimW=0;
 if(!aimLine){
  const mat=color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.75,depthWrite:false,fog:false});
  const line=new T.Mesh(new T.CylinderGeometry(.03,.005,1,6,32,true).translate(0,.5,0).rotateX(Math.PI/2),mat(0xfff4c8)),dot=new T.Mesh(new T.SphereGeometry(1,12,8),mat(0xfff4c8));
  dot.material.depthTest=false;dot.renderOrder=6;line.frustumCulled=dot.frustumCulled=false;scene.add(line,dot);aimLine={line,dot}}
 const {line,dot}=aimLine;line.visible=dot.visible=on;if(!on)return;
 const balls=hitSpheres(),{origin,direction}=bowLine(balls),{end,part}=arrowStop(origin,direction,ARROW_RANGE,balls);
 line.position.copy(origin);line.rotation.set(-Math.asin(direction.y),Math.atan2(direction.x,direction.z),0,'YXZ');line.scale.set(1,1,Math.max(.1,end));
 dot.position.copy(origin).addScaledVector(direction,end);dot.scale.setScalar(.035+.006*end);
 for(const m of [line,dot])m.material.color.setHex(part?0xff5a3c:0xfff4c8)}
export function recordTip(){const sw=H.sword,o={};for(let z=0.3;z<=1.75;z+=0.18)o[Math.round(z*10)]=sw.localToWorld(V(0,0,z));H.prevTip=o}

