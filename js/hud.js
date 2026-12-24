// 画面の文字と小さな地図。守りの様子・設置・強化・結果を出す
import {V} from './kit.js?v=0.5.0';
import {H,M,$,ranged} from './state.js?v=0.5.0';
import {boss as beast,stage} from './stages.js?v=0.5.0';
import {FIELD,onScreen} from './stage.js?v=0.5.0';
import {CORE_MAX,MOBS,WORKS,def,forecast,waiting,waveLanes} from './defense.js?v=0.5.0';
import {KINDS} from './structures.js?v=0.5.0';
import {BOONS} from './boons.js?v=0.5.0';
import {RESPAWN} from './hunter.js?v=0.5.0';
import {device} from './input.js?v=0.5.0';
import {padName} from './pad-nav.js?v=0.5.0';
import {run} from './rounds.js?v=0.5.0';
import {snapshot,transport} from './battle.js?v=0.5.0';

const put=(id,text)=>{const el=$(id);if(el.textContent!==text)el.textContent=text},wide=(id,share)=>{$(id).style.width=Math.max(0,Math.min(1,share))*100+'%'},show=(id,on)=>{if($(id).hidden===on)$(id).hidden=!on};
const pad=()=>device==='pad';
// 説明の文のボタン名（△など）を、つないでいるコントローラーの呼び名に替える
const BUTTONS={'×':0,'○':1,'□':2,'△':3,L1:4,R1:5,L2:6,R2:7,R3:11};
const named=text=>pad()?text.replace(/[×○□△]|[LR][123]/g,b=>padName(BUTTONS[b])):text;

// ---------- 小さな地図 ----------
let base,g,K,X,Y,wait=0;
export function createMap(){
 put('bossname',beast.name);
 const cv=$('map'),size=FIELD.size;cv.width=420;cv.height=Math.round(420*size.z/size.x);
 K=cv.width/size.x;X=x=>(x+size.x/2)*K;Y=z=>(z+size.z/2)*K;g=cv.getContext('2d');
 base=document.createElement('canvas');base.width=cv.width;base.height=cv.height;
 const b=base.getContext('2d'),image=b.createImageData(cv.width,cv.height);
 for(let j=0;j<cv.height;j++)for(let i=0;i<cv.width;i++){
  const x=(i+.5)/K-size.x/2,z=(j+.5)/K-size.z/2,d=FIELD.land(x,z);
  image.data.set(FIELD.stream(x,z)<FIELD.creekWide&&d<.6?[70,140,170,235]:d<0?[22,26,18,140]:d<1.4?[40,44,28,255]:FIELD.trail(x,z)<2.6?[176,150,102,235]:[92,122,64,235],(j*cv.width+i)*4);
 }
 b.putImageData(image,0,0);
}
const dot=(x,z,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(X(x),Y(z),r,0,7);g.fill();g.stroke()};
function drawMap(){
 g.clearRect(0,0,base.width,base.height);g.drawImage(base,0,0);g.strokeStyle='#1a1408';g.lineWidth=2;
 for(const s of WORKS.list){g.fillStyle='#f0e2b8';g.fillRect(X(s.x)-4,Y(s.z)-4,8,8);g.strokeRect(X(s.x)-4,Y(s.z)-4,8,8)}
 if(def.phase==='prep'){ // 次の波が来る口
  g.globalAlpha=.6+.35*Math.sin(performance.now()/220);for(const i of waveLanes()){const {x,z}=FIELD.lanes[i].points[0];dot(x,z,13,'#ff5a30')}g.globalAlpha=1;
 }
 { // 里の門と塀
  const {x,z}=FIELD.gate;g.fillStyle='#7a5332';g.fillRect(X(x)-3,Y(z-16),6,32*K);g.fillStyle='#ff9038';g.fillRect(X(x)-6,Y(z-3.6),12,7.2*K);g.strokeRect(X(x)-6,Y(z-3.6),12,7.2*K);
 }
 for(const m of MOBS.list)if(!m.dead)dot(m.x,m.z,5,'#e84a34');
 if(!M.dead)dot(M.x,M.z,11,'#c01c1c');
 for(const p of snapshot?.players||[])if(p.id!==transport.id&&!p.dead)dot(p.x,p.z,7,'#6cc4ff');
 g.save();g.translate(X(H.x),Y(H.z));g.rotate(-H.yaw);g.fillStyle='#fff';g.strokeStyle='#143a66';g.lineWidth=3;
 g.beginPath();g.moveTo(0,14);g.lineTo(9,-9);g.lineTo(0,-4);g.lineTo(-9,-9);g.closePath();g.stroke();g.fill();g.restore();
}

// ---------- 操作の説明 ----------
export function help(){
 const p=pad();
 const fight=ranged?(p?'△ 射る（長押しでため）　△＋○ 竜の一矢　L2 狙う':'左クリック 射る（長押しでため）　左＋右 竜の一矢　V 狙う'):
  (p?'△ ため斬り（長押し）　○ なぎ払い　R2 ガード　L2 集中':'左クリック ため斬り（長押し）　右クリック なぎ払い　C ガード　V 集中');
 return fight+(p?'　× 回避　□ 納刀　R1 走る（納刀中）　R3 大型獣を見る':'　Space 回避　R 納刀　Shift 走る（納刀中）　T 大型獣を見る');
}
const buildHelp=()=>pad()?'十字←→ 種類　× 置く　□ 片付ける（木材が半分戻る）　○ 戦いに戻る':'Q・E 種類　左クリック 置く　X 片付ける（木材が半分戻る）　B 戦いに戻る';

export function drawHud(dt,build){
 wide('hpfill',H.hp/H.maxHp);H.hpR+=(H.hp-H.hpR)*Math.min(1,dt*2);wide('hpold',H.hpR/H.maxHp);wide('stfill',H.st/100);
 wide('corefill',def.core/CORE_MAX);put('coretext','里の門　'+Math.ceil(def.core));$('core').classList.toggle('danger',def.core<CORE_MAX*.3);
 put('wood','木材 '+def.wood);
 const last=def.wave===stage.waves.length,mates=snapshot?.players.length||1;
 put('wave',`${last?'最後の波':'第'+def.wave+'波'}　${def.wave}／${stage.waves.length}`);
 if(def.phase==='prep'){
  const ready=def.ready.includes(transport.id),key=pad()?'十字↑':'Enter';
  put('state',(waiting()?'仲間を待っています':'次の波まで '+Math.max(0,Math.ceil(def.timer))+'秒')+(mates>1?`　準備 ${def.ready.length}／${mates}`:'')+`　${key} で${ready?'取り消し':'準備完了'}`);
 }else put('state',def.phase==='wave'?'残りの獣 '+def.left:'');
 const next=def.phase==='prep'&&!run.choices;show('next',next);if(next)put('next','次に来る獣：'+(last?beast.name+'・':'')+forecast(mates));
 const boss=!M.dead;show('boss',boss);if(boss)wide('bossfill',M.hp/M.maxHp);
 // 設置
 show('build',Boolean(build));show('buildhint',!build&&(def.phase==='prep'||def.phase==='wave')&&!run.choices);put('buildhint',named((pad()?'L1':'B')+' で罠・櫓・柵を置く　　門の篝火のそばにいると体力が戻る'));
 if(build){
  for(const [i,el] of [...$('kinds').children].entries()){el.classList.toggle('on',i===build.at);el.classList.toggle('poor',def.wood<Object.values(KINDS)[i].cost)}
  put('buildnote',build.problem||Object.values(KINDS)[build.at].text);put('buildkeys',named(buildHelp()));
 }
 // 強化の3択
 show('boons',Boolean(run.choices));
 if(run.choices){
  const key=run.choices.join();
  if($('cards').dataset.key!==key){$('cards').dataset.key=key;$('cards').replaceChildren(...run.choices.map(id=>{const el=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span'),i=document.createElement('i');b.textContent=BOONS[id].name;s.textContent=BOONS[id].text;i.textContent=BOONS[id].team?'全員に効く':'自分に効く';el.append(b,s,i);return el}))}
  [...$('cards').children].forEach((el,i)=>el.classList.toggle('on',i===run.at));
  put('boonkeys',pad()?named('十字←→ 選ぶ　× 決める'):'1・2・3 で決める（←→ と Enter でも）');
 }
 const counts={};for(const id of run.taken)counts[id]=(counts[id]||0)+1;
 put('taken',Object.entries(counts).map(([id,n])=>BOONS[id].name+(n>1?'×'+n:'')).join('　'));
 show('fallen',Boolean(H.dead)&&def.phase!=='lost');if(H.dead)put('fallen','力尽きた…　里で起き上がるまで '+Math.max(0,Math.ceil(RESPAWN-H.dead))+'秒');
 put('help',build||run.choices?'':named(help()));
 const at=onScreen(V(H.x,2.1,H.z));$('chg').style.left=(at.x*.5+.5)*innerWidth+'px';$('chg').style.top=(.5-at.y*.5)*innerHeight+'px';
 if((wait-=dt)<=0){wait=.1;drawMap()}
}
for(const k of Object.values(KINDS)){const el=document.createElement('div');el.textContent=k.name;const cost=document.createElement('small');cost.textContent='木材 '+k.cost;el.append(cost);$('kinds').append(el)}
