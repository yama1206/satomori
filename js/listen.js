// 見えている様子から音を鳴らす：足音・獣の声・里の門。部屋の主でも仲間でも、同じ姿なら同じ音になる
import {H,M,view} from './state.js?v=0.7.0';
import {MCL} from './bull.js?v=0.7.0';
import {CORE_MAX,MOBS,WORKS,def,waiting} from './defense.js?v=0.7.0';
import {boss as beast} from './stages.js?v=0.7.0';
import {snapshot} from './battle.js?v=0.7.0';
import {FIELD} from './stage.js?v=0.7.0';
import {ear,hum,sfx} from './sound.js?v=0.7.0';

const VOICE={slime:'slime',field_rat:'rat',wild_boar:'boar',forest_wolf:'wolf',beetle:'beetle',worker_bee:'bee',poison_frog:'frog',leech:'leech',spore_mushroom:'shroom'};
const crossed=(from,to,shift)=>Math.floor(to-shift)>Math.floor(from-shift);
const mobs=new WeakMap(),works=new WeakMap(),boss={act:'',t:0,ph:0,dead:true,calm:3};
let claws='',stride=0,core=CORE_MAX,second=0,alarm=0;

function hunter(){
 // 足が地面につくのは、1周期に2回
 const now=H.ph*2;if(H.act==='loco'&&H.spd>.6&&crossed(stride,now,.5))sfx('step',{gain:.55+.06*H.spd,rate:H.drawn?.92:1});stride=now;
}
function beasts(){
 for(const m of MOBS.list){
  const voice=VOICE[m.id],was=mobs.get(m);if(!voice)continue;
  if(!was){mobs.set(m,{state:m.state,hp:m.hp,dead:m.dead,slam:false,hop:0});continue}
  const at={x:m.x,z:m.z};
  if(m.dead&&!was.dead)sfx(voice+'Die',{at});
  else if(!m.dead){
   if(m.hp<was.hp)sfx(voice+'Hurt',{at});
   if(m.state!==was.state){was.slam=false;if(m.state==='wind'||m.state==='dash')sfx(voice,{at,gain:m.state==='dash'?1.3:1})}
   if(m.state==='strike'&&m.d.ai==='hop'&&m.t>=.5&&!was.slam){was.slam=true;sfx('slimeSlam',{at})}
   if(m.state==='strike'&&m.d.ai==='spore'&&!was.slam){was.slam=true;sfx('spore',{at})}
   if(m.d.ai==='hop'&&m.moving){const hop=m.idle*6/Math.PI;if(crossed(was.hop,hop,0))sfx('slime',{at,gain:.45,rate:.9});was.hop=hop}
  }
  Object.assign(was,{state:m.state,hp:m.hp,dead:m.dead});
 }
}
// 技ごとの [秒, 音, 大きさ, 高さ]
function cues(act){
 const c=MCL[act];if(!c)return [];
 if(act==='roar')return [[c.shout,beast.voice.roar]];
 if(act==='howlWave')return [[.35,'howl']];
 if(act==='cprep')return [...(beast.model?[]:c.scrape.map(t=>[t,'scrape'])),[c.dur-.12,'growl',1.3]];
 if(act==='stomp')return [[.1,'growl',.8],[c.slam,'stomp',1.2]];
 if(act==='butt')return [[.5,'swingBig',1.1,.75]];
 if(act==='flinch')return [[0,'bullHurt']];
 if(act==='die')return [[0,'bullDie']];
 if(c.hit)return [[.05,'growl',.8],[c.hit[0],'swingBig',1.1,.75]];
 if(c.impact)return [[.05,'growl',.8],act==='leapSlam'||act==='shockFan'?[c.impact,'stomp']:[c.impact,'swingBig',1.1,.75]];
 return [];
}
function bigBeast(dt){
 if(!M.o.visible){Object.assign(boss,{act:'',dead:true,t:0});return}
 const at={x:M.x,z:M.z},fresh=M.act!==boss.act||M.t<boss.t-.3,from=fresh?-1:boss.t;
 for(const [t,name,gain=1,rate=1] of cues(M.act))if(from<t&&M.t>=t)sfx(name,{at,gain,rate:rate*beast.voice.pitch});
 // 爪・牙・しっぽ：当たる時ごとに風を切る
 const attack=snapshot?.attack;if(attack?.fx==='slash')for(const area of attack.areas){
  const key=attack.id+':'+area.from;if(attack.elapsed-attack.windup<area.from||claws.includes(key))continue;
  claws=claws.split(';').slice(-8).join(';')+key+';';sfx('swingBig',{at,rate:.9});
 }
 // 4本の足：駆ける時は強く
 if(!fresh&&!M.dead&&M.ph>boss.ph){const run=M.ph-boss.ph>dt*.95;for(const leg of run?[.25,.13]:[.25,.75])if(crossed(boss.ph,M.ph,leg))sfx('hoof',{at,gain:(run?1.6:.8)*(beast.model?.55:1),rate:(run?.95:1)*beast.voice.pitch})}
 if(!M.dead&&['idle','walk','turn'].includes(M.act)&&(boss.calm-=dt)<=0){boss.calm=6+Math.random()*6;sfx('growl',{at,gain:.6,rate:beast.voice.pitch})}
 Object.assign(boss,{act:M.act,t:M.t,ph:M.ph});
}
function gate(dt){
 const at=FIELD.gate,left=def.core/CORE_MAX;
 if(def.core<core&&def.phase!=='prep')sfx('core',{at,gain:1.2});core=def.core;
 // 門があぶない時は、どこにいても半鐘が鳴る
 if(def.phase==='wave'&&left<.3){if((alarm-=dt)<=0){alarm=6;sfx('alarm')}}else alarm=0;
 for(const s of WORKS.list){const hp=works.get(s);if(s.hp&&hp>s.hp)sfx('woodHit',{at:s});works.set(s,s.hp)}
 const count=Math.ceil(def.timer);if(def.phase==='prep'&&!waiting()&&count!==second&&count>0&&count<=3)sfx('tick');second=count;
 hum('fire',{at,gain:.7});hum('forest');
}
export function listen(dt){
 Object.assign(ear,{x:H.x,z:H.z,yaw:view.camYaw});
 hunter();beasts();bigBeast(dt);gate(dt);
}
