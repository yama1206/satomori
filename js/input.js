// 操作：コントローラー、キーボード＋マウス、スマホの画面のボタン（touch.js）
import {I,view,MOVESET,$} from './state.js?v=0.9.0';
import {activePad,padDown,padStick} from './pad-nav.js?v=0.9.0';
import {audio,silent} from './sound.js?v=0.9.0';
import {touch} from './device.js?v=0.9.0';
import {lookUp} from './combat.js?v=0.9.0';
import {assistYaw,createTouch,pad as finger,touchStep} from './touch.js?v=0.9.0';

const PAD={roll:0,cir:1,sheathe:2,tri:3,build:4,dash:5,aim:6,r2:7,menu:9,run:10,lock:11,up:12,down:13,left:14,right:15};
const KEYS={roll:['Space'],cir:['Mouse2'],sheathe:['KeyR'],tri:['Mouse0'],build:['KeyB'],dash:['ShiftLeft','ShiftRight'],aim:['KeyV'],r2:['KeyC'],menu:['Escape'],run:[],lock:['KeyT'],
 up:['Enter'],down:[],left:['KeyQ','ArrowLeft'],right:['KeyE','ArrowRight'],put:['KeyF'],sell:['KeyX']};
const BOTH=JSON.stringify(MOVESET).includes('"both"');
export let device=touch?'touch':'key'; // いま使っている物：'pad' 'key' 'touch'
export const useTouch=()=>{device='touch'};
export const startTouch=()=>createTouch(useTouch);
const held=new Set(),hits=new Set();let before=[],running=false,buffer=null;

addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code.startsWith('Alt')||e.code==='Space')e.preventDefault();if(!e.repeat)hits.add(e.code);held.add(e.code);device='key';audio()});
addEventListener('keyup',e=>held.delete(e.code));
addEventListener('blur',()=>held.clear());
const canvas=$('c'),locked=()=>document.pointerLockElement===canvas;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
// 指でさわった時は、音を出す許しをもらうだけ（攻撃やマウスの向きには使わない）
let tapped=-1e9;for(const type of ['touchend','click'])addEventListener(type,audio);
addEventListener('touchend',()=>{tapped=performance.now()},{passive:true});
canvas.addEventListener('mousedown',e=>{if(performance.now()-tapped<1000)return;if(silent()&&device==='pad'){audio();return}audio();device='key';if(!locked()){canvas.requestPointerLock?.()?.catch?.(()=>{});return}e.preventDefault();hits.add('Mouse'+e.button);held.add('Mouse'+e.button)});
addEventListener('mouseup',e=>held.delete('Mouse'+e.button));
addEventListener('mousemove',e=>{if(!locked())return;view.camYaw-=e.movementX*.0032;lookUp(e.movementY*.0024)});

// △と○の同時押し（0.06秒以内）。その技がある武器だけ、単押しをほんの少し待つ
function attack(tri,cir,dt){
 if(tri&&cir){buffer=null;return 'both'}
 if(!BOTH)return tri?'tri':cir?'cir':null;
 if(tri||cir){const button=tri?'tri':'cir';if(buffer&&buffer.button!==button){buffer=null;return 'both'}const out=buffer?.button||null;buffer={button,age:0};return out}
 if(buffer&&(buffer.age+=dt)>=.06){const out=buffer.button;buffer=null;return out}
 return null;
}
export const calm=()=>Object.assign(I,{mx:0,my:0,dx:0,dz:0,atk:false,atkHeld:false,tri:false,cir:false,both:false,r2:false,triHeld:false,cirHeld:false,r2Held:false,l2Held:false,r1Held:false,roll:false,sheathe:false,focus:false,guard:false});

// 戻り値：押された操作（メニュー・設置など）。scene は 'menu'（画面の操作中）'pick'（強化を選ぶ）'build'（設置）'fight'
export function readInput(dt,mode){
 const found=activePad(),pad=found?.buttons.length?found:null,down=i=>Boolean(pad&&padDown(pad,i));
 const on=a=>down(PAD[a]??-1)||KEYS[a].some(c=>held.has(c))||finger.held.has(a),hit=a=>PAD[a]!==undefined&&down(PAD[a])&&!before[PAD[a]]||KEYS[a].some(c=>hits.has(c))||finger.hits.has(a);
 const act=Object.fromEntries(['build','menu','up','down','left','right','put','sell','lock','roll','cir','sheathe'].map(a=>[a,hit(a)]));
 act.number=[1,2,3].find(n=>hits.has('Digit'+n))||finger.number;
 let mx=held.has('KeyD')-held.has('KeyA'),my=held.has('KeyW')-held.has('KeyS');
 let tri=hit('tri'),cir=act.cir,r2=hit('r2'),roll=act.roll;
 if(pad){
  const [lx,ly]=padStick(pad,0),[rx,ry]=padStick(pad,1);mx+=lx;my-=ly;
  if(mode!=='menu'){view.camYaw-=rx*2.6*dt;lookUp(ry*1.2*dt)}
  if(hit('run'))running=true;
  let used=lx||ly||rx||ry;for(let i=0;i<18;i++){const v=down(i);if(v&&!before[i])audio();used||=v;before[i]=v}
  if(used)device='pad';
 }else before=[];
 if(!mx&&!my)running=false;
 mx+=finger.x;my+=finger.y;
 const len=Math.hypot(mx,my);if(len>1){mx/=len;my/=len}
 act.ok=act.roll||hits.has('Enter');act.place=act.roll&&device==='pad'||act.put||hits.has('Mouse0');act.back=act.cir;
 const fight=mode==='fight',press=fight?['both','tri','cir'].find(a=>finger.hits.has(a))||attack(tri,cir,dt):null,fx=Math.sin(view.camYaw),fz=Math.cos(view.camYaw);
 calm();
 if(mode!=='menu'){
  const held3=['tri','cir','r2'].map(a=>fight&&on(a));
  Object.assign(I,{mx,my,dx:fx*my-fz*mx,dz:fz*my+fx*mx,tri:press==='tri',cir:press==='cir',both:press==='both',r2:fight&&r2,triHeld:held3[0],cirHeld:held3[1],r2Held:held3[2],
   l2Held:fight&&on('aim'),r1Held:on('dash')||running||finger.run,roll:fight&&roll,sheathe:fight&&act.sheathe,focus:act.lock});
  I.atk=I.tri||I.cir||I.both||I.r2;I.atkHeld=held3.some(Boolean);I.guard=I.r2Held;
 }
 hits.clear();finger.hits.clear();finger.number=0;
 view.assist=device==='touch'?assistYaw:null;touchStep(dt,device==='touch',mode);
 return act;
}
