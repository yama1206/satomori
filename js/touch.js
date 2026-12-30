// スマホの画面のボタン：左半分をなぞって移動、右半分をなぞって見回す、右下のボタンで戦う
// 押した・押している操作の名前は input.js の KEYS と同じ。input.js が毎コマ読む
import {wrapA,clamp} from './kit.js?v=0.9.0';
import {$,H,M,MOVESET,ranged,view,weapon} from './state.js?v=0.9.0';
import {MOBS,def} from './defense.js?v=0.9.0';
import {aimPoint,lookUp,mSpheres} from './combat.js?v=0.9.0';

export const pad={x:0,y:0,run:false,number:0,hits:new Set(),held:new Set()};

// ---------- ボタン：[操作, 右からの位置, 下からの位置, 大きさ, 出す場面]（単位は --u） ----------
// 名前は 攻撃（△）・もう一つの攻撃（○）・同時押しの技・R2 の技
const NAMES={greatsword:['ため斬り','なぎ払い','タックル','ガード'],tachi:['縦斬り','突き','見切り','気刃斬り'],sword:['斬る','突進','盾打ち','ガード'],
 dual:['連斬り','突進','乱舞','鬼人化'],hammer:['縦振り','横殴り','','ため'],lance:['突き','上突き','なぎ払い','ガード'],bow:['射る','','竜の矢','']}[weapon.type];
const fight=()=>scene==='fight'&&!H.dead,build=()=>scene==='build';
const LAYOUT=[
 ['tri',NAMES[0],0,.1,1.6,fight],['roll',MOVESET.hop?'ステップ':'回避',1.75,0,1.1,fight],['r2',NAMES[3],3,0,1.1,fight],['cir',NAMES[1],1.75,1.25,1.05,fight],
 ['both',NAMES[2],.2,1.9,1.1,()=>fight()&&(weapon.type!=='dual'||H.demon)],['sheathe','納刀',3,1.25,.85,()=>fight()&&H.drawn],['lock','大型獣',1.6,2.45,.9,()=>fight()&&!M.dead],
 ['build','設置',3,2.25,.95,fight],
 ['put','置く',0,.1,1.6,build],['sell','片付ける',1.75,0,1.1,build],['build','戻る',1.75,1.25,1.05,build],
];
const LINGER=300; // 槍：ガードをはなしてすぐの突きも、カウンターになる（親指1本で出せるように）
let scene='menu',below=0,buttons=[],stick=null,drag=null,looked=-1e9,mark=null,layer,knob,ring;

const now=()=>performance.now();
function look(dx,dy){
 looked=now();const fine=view.aimKeep>0?.55:1;if(Math.hypot(dx,dy)>.5)mark=null; // 自分で狙ったら、自動の狙いをやめる
 view.camYaw-=dx*.0062*fine;lookUp(dy*.0042*fine);
}
function button(name,label,x,y,size,when){
 const el=document.createElement('button');el.type='button';el.textContent=label;el.tabIndex=-1;el.dataset.act=name;el.hidden=true;
 el.style.cssText=`right:calc(var(--u)*${x});bottom:calc(var(--u)*${y});width:calc(var(--u)*${size});height:calc(var(--u)*${size})`;
 const b={el,name,when,id:null,off:0,up(){if(b.id===null)return;b.id=null;el.classList.remove('down');if(name==='r2'&&MOVESET.guardStart)b.off=now()+LINGER;else pad.held.delete(name)}};
 let px=0,py=0,far=false;
 el.addEventListener('pointerdown',e=>{
  e.preventDefault();if(b.id!==null)return;try{el.setPointerCapture(e.pointerId)}catch{}
  b.id=e.pointerId;b.off=0;px=e.clientX;py=e.clientY;far=false;el.classList.add('down');pad.hits.add(name);pad.held.add(name);
  if(ranged&&(name==='tri'||name==='both'))aimAt();
 });
 // ボタンを押したまま指をすべらせても、見回せる（弓を引きながら狙える）
 el.addEventListener('pointermove',e=>{
  if(e.pointerId!==b.id)return;const dx=e.clientX-px,dy=e.clientY-py;if(!far&&Math.hypot(dx,dy)<12)return;
  if(far)look(dx,dy);far=true;px=e.clientX;py=e.clientY;
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{if(e.pointerId===b.id)b.up()});
 layer.append(el);buttons.push(b);
}
function tap(el,name){el.addEventListener('click',()=>pad.hits.add(name))}
const unit=()=>ring.offsetWidth/1.9; // 輪の大きさは --u の1.9倍

function tilt(e){
 const r=stick.r;let dx=e.clientX-stick.x,dy=e.clientY-stick.y,l=Math.hypot(dx,dy);
 if(l>r*1.7){stick.x+=dx*(1-r*1.7/l);stick.y+=dy*(1-r*1.7/l);place();dx*=r*1.7/l;dy*=r*1.7/l;l=r*1.7} // 指が離れすぎたら、輪がついてくる
 const m=clamp((l/r-.12)/.7,0,1);pad.x=l?dx/l*m:0;pad.y=l?-dy/l*m:0;pad.run=l>r*1.3;
 const k=Math.min(l,r)/(l||1);knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;ring.classList.toggle('run',pad.run);
}
const place=()=>{ring.style.left=stick.x+'px';ring.style.top=stick.y+'px'};
function dropStick(){stick=null;pad.x=pad.y=0;pad.run=false;ring.classList.remove('on','run');ring.style.left=ring.style.top=knob.style.transform=''}

// 全画面にして、横向きに固定する（できない機械では何もしない。iPhone はホーム画面に追加すると全画面になる）
let asked=false;
function fullscreen(){
 if(asked||matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches||document.fullscreenElement)return;asked=true;
 document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});
}
// 画面にさわらない時間があっても消えないように
let awake=null;async function keepAwake(){if(awake||document.hidden||!navigator.wakeLock)return;try{awake=await navigator.wakeLock.request('screen');awake.addEventListener('release',()=>{awake=null})}catch{awake=null}}

export function createTouch(use){
 layer=$('touch');ring=$('stick');knob=ring.firstElementChild;
 for(const row of LAYOUT)if(row[1])button(...row);
 tap($('t-menu'),'menu');tap($('t-ready'),'up');
 [...$('kinds').children].forEach((el,i)=>el.addEventListener('click',()=>{pad.number=i+1}));
 addEventListener('pointerdown',e=>{if(e.pointerType==='touch')use()},true);
 addEventListener('touchend',()=>{fullscreen();keepAwake()},{passive:true});
 for(const type of ['gesturestart','dblclick'])document.addEventListener(type,e=>e.preventDefault());
 $('hud').addEventListener('contextmenu',e=>e.preventDefault());
 const c=$('c');
 c.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;try{c.setPointerCapture(e.pointerId)}catch{}
  if(e.clientX<innerWidth*.45){if(stick)return;stick={id:e.pointerId,x:e.clientX,y:e.clientY,r:unit()*.95};place();ring.classList.add('on');tilt(e)}
  else if(!drag)drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 c.addEventListener('pointermove',e=>{
  if(stick?.id===e.pointerId)tilt(e);
  else if(drag?.id===e.pointerId){if(scene!=='menu')look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY}
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(type,e=>{if(stick?.id===e.pointerId)dropStick();if(drag?.id===e.pointerId)drag=null});
}

// ---------- ねらいの手助け：指ではカメラの向きを細かく合わせにくいので ----------
const targets=()=>[...MOBS.list.filter(m=>!m.dead).map(m=>({x:m.x,z:m.z,r:m.d.r*m.scale,m})),...(M.dead?[]:[{x:M.x,z:M.z,r:M.bodyR*1.3,m:M}])];
function pick(yaw,range,cone,weight){
 let best=null,cost=Infinity;
 for(const t of targets()){
  const d=Math.max(0,Math.hypot(t.x-H.x,t.z-H.z)-t.r),a=Math.abs(wrapA(Math.atan2(t.x-H.x,t.z-H.z)-yaw)),score=d+a*weight;
  if(d<range&&a<cone&&score<cost){cost=score;best=t}
 }
 return best;
}
// 剣や槌：近くの獣の方へ向いて振る。スティックを倒している時は、その方にいる獣だけ
export function assistYaw(){
 const t=H.wantDir!=null?pick(H.wantDir,3.5,1,2):pick(H.yaw,4,Math.PI,1.2);
 return t?Math.atan2(t.x-H.x,t.z-H.z):null;
}
// 弓：画面の真ん中に近い獣へ、カメラを合わせる
function aimAt(){if(!H.dead)mark=pick(view.camYaw,20,.8,14)?.m||null}
function followMark(dt){
 if(!mark||mark.dead||H.dead||!(pad.held.has('tri')||H.act.startsWith('atk'))){mark=null;return}
 if(H.act.startsWith('atk')){if(view.aimKeep<=0)view.aimPitch=0;view.aimKeep=Math.max(view.aimKeep,.3)}
 const at=mark===M?mSpheres().find(s=>s[0]==='body')[1]:MOBS.spheres().find(([part])=>part==='mob:'+mark.uid)?.[1];if(!at)return;
 const eye=aimPoint(),k=Math.min(1,dt*16),flat=Math.hypot(at.x-eye.x,at.z-eye.z);
 view.camYaw+=wrapA(Math.atan2(at.x-eye.x,at.z-eye.z)-view.camYaw)*k;
 if(view.aimKeep>0)view.aimPitch+=(clamp(Math.atan2(eye.y+.35-at.y,flat),-.6,.6)-view.aimPitch)*k;
}

// 1コマごと。on：画面のボタンで遊んでいるか　mode：いまの場面
export function touchStep(dt,on,mode){
 if(!layer)return;
 scene=on?mode:'menu';document.body.classList.toggle('touch-on',on);
 for(const b of buttons){
  const show=b.when();if(b.el.hidden===show){b.el.hidden=!show;if(!show)b.up()}
  if(b.off&&now()>b.off){b.off=0;pad.held.delete(b.name)}
 }
 $('t-menu').hidden=!on||mode==='menu'||mode==='pick';$('t-ready').hidden=!on||def.phase!=='prep'||mode==='menu'||mode==='pick';
 ring.hidden=scene==='menu'||scene==='pick';
 const under=Math.round($('map').getBoundingClientRect().bottom)+8;if(under!==below)$('t-menu').style.top=(below=under)+'px'; // メニューは、小さな地図のすぐ下
 if(scene==='menu'){if(stick)dropStick();for(const b of buttons)b.off=0;pad.held.clear();mark=null;return}
 if(ranged)followMark(dt);
 // 走る時は、進む方へカメラが少しずつ回る（自分で見回した後と、技の間は回さない）
 if(mode==='fight'&&!drag&&H.act==='loco'&&view.aimKeep<=0&&now()-looked>700)view.camYaw-=pad.x*(pad.run?1.2:.8)*dt;
}
