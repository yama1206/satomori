// 効果音：snd/ の音を読み、場所に合わせて大きさと左右を変えて鳴らす（元の素材は snd/SOURCES.md）
// 名前：[種類の数, 大きさ, 高さのばらつき, 続けて鳴らす時の間（秒）]
const BANK={
 swing:[2,.5,.08,.04],swingBig:[2,.75,.06,.05],hit:[3,.8,.08,.03],hitBig:[2,1,.05,.03],guard:[2,.8,.05,.05],hurt:[2,.9,.06,.08],roll:[2,.7,.06,.1],draw:[1,.7,.03,.1],sheathe:[1,.7,.03,.1],
 bowDraw:[1,.7,.05,.2],bowShoot:[2,.8,.05,.05],arrowHit:[2,.7,.08,.03],charge1:[1,.7,0,.1],charge2:[1,.75,0,.1],charge3:[1,.85,0,.1],step:[4,.45,.08,.08],down:[1,.9,0,.3],rise:[1,.8,0,.5],thunder:[1,.8,.06,.1],
 boar:[2,.8,.1,.12],boarHurt:[1,.7,.1,.12],boarDie:[1,.8,.08,.08],rat:[2,.6,.12,.1],ratHurt:[1,.6,.1,.1],ratDie:[1,.7,.1,.08],slime:[3,.5,.12,.1],slimeHurt:[1,.7,.1,.1],slimeSlam:[1,.9,.08,.08],slimeDie:[1,.8,.08,.08],
 wolf:[2,.7,.1,.15],wolfHurt:[1,.6,.1,.12],wolfDie:[1,.7,.08,.08],beetle:[2,.7,.1,.12],beetleHurt:[1,.6,.1,.1],beetleDie:[1,.8,.08,.08],bee:[2,.6,.1,.12],beeHurt:[1,.6,.1,.1],beeDie:[1,.7,.1,.08],howl:[1,1,.02,1],
 frog:[2,.7,.1,.15],frogHurt:[1,.6,.1,.1],frogDie:[1,.7,.08,.08],leech:[2,.6,.12,.12],leechHurt:[1,.6,.1,.1],leechDie:[1,.7,.1,.08],shroom:[1,.7,.1,.12],shroomHurt:[1,.6,.1,.1],shroomDie:[1,.7,.08,.08],spore:[1,.8,.08,.1],
 roar:[1,1,.02,1],growl:[3,.7,.05,.6],bullHurt:[1,.9,.03,.5],bullDie:[1,1,0,1],hoof:[2,.55,.08,.05],scrape:[2,.8,.05,.1],stomp:[2,1,.04,.08],
 build:[1,.9,.04,.05],sell:[1,.8,.04,.05],break:[1,.9,.06,.05],woodHit:[3,.7,.08,.12],trap:[1,.7,.06,.05],tower:[1,.55,.08,.05],deny:[1,.7,0,.15],core:[2,1,.04,.2],alarm:[1,.8,0,2],
 wave:[1,1,0,.5],bossWave:[1,1,0,.5],clear:[1,1,0,.5],win:[1,1,0,.5],lose:[1,1,0,.5],tick:[1,.7,0,.2],ready:[1,.8,0,.1],move:[1,.6,.02,.03],ok:[1,.7,0,.05],back:[1,.7,0,.05],boon:[1,.9,0,.1],
};
const LOOPS={fire:.8,forest:.7},FAR=42,MAX=28;
const KEY='satomori_sound_v1';
export const VOLUMES=[['1','大きい'],['0.6','ふつう'],['0.3','小さい'],['0','なし']];
export function readVolume(){try{const v=localStorage.getItem(KEY);if(VOLUMES.some(([id])=>id===v))return v}catch{}return '0.6'}
export function saveVolume(v){try{localStorage.setItem(KEY,v)}catch{}if(master)master.gain.value=Number(v)}

// 聞いている所（狩人の場所とカメラの向き）。main.js が毎コマ書く
export const ear={x:0,z:0,yaw:0};
let AC=null,master=null,playing=0;const files=new Map(),sounds=new Map(),before=new Map(),last=new Map(),loops=new Map();

const url=name=>`snd/${name}.mp3?v=0.7.0`;
const get=name=>fetch(url(name)).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).catch(error=>{console.warn('音を読み込めませんでした',name,error);return null});
// 先に読んでおき、音を出せるようになったら使える形に直す
export function loadSounds(names=[...Object.keys(BANK),...Object.keys(LOOPS)]){
 for(const name of names)for(const file of LOOPS[name]?[name]:Array.from({length:BANK[name][0]},(_,i)=>BANK[name][0]>1?name+(i+1):name))if(!files.has(file)){files.set(file,get(file));if(AC)decode(file)}
}
async function decode(file){
 const data=await files.get(file);if(!data||sounds.has(file))return;
 try{const sound=await AC.decodeAudioData(data);sounds.set(file,LOOPS[file]?seamless(sound):sound)}catch(error){console.warn('音を使えませんでした',file,error)}
}
// くり返す音：前後の無音を落とし、終わりを始めに重ねて、つなぎ目をなくす
function seamless(sound){
 const rate=sound.sampleRate,cut=Math.round(rate*.1),cross=Math.round(rate*.8),from=sound.getChannelData(0).subarray(cut,sound.length-cut),n=from.length-cross;
 const out=AC.createBuffer(1,n,rate),to=out.getChannelData(0);to.set(from.subarray(0,n));
 for(let i=0;i<cross;i++){const k=i/cross;to[i]=from[i]*Math.sqrt(k)+from[n+i]*Math.sqrt(1-k)}
 return out;
}
// 画面をさわった時・ボタンを押した時に呼ぶ。ブラウザーは、さわるまで音を出させてくれない
export function audio(){
 if(!AC){
  try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch{return}
  const press=AC.createDynamicsCompressor();press.threshold.value=-14;press.ratio.value=5;press.release.value=.2;
  master=AC.createGain();master.gain.value=Number(readVolume());
  // 同じ時にたくさん鳴っても割れないように、最後で頭をおさえる
  const lid=AC.createDynamicsCompressor();lid.threshold.value=-8;lid.knee.value=0;lid.ratio.value=20;lid.attack.value=.001;lid.release.value=.08;
  const out=AC.createGain();out.gain.value=.7;master.connect(press).connect(lid).connect(out).connect(AC.destination);
  for(const file of files.keys())decode(file);
 }
 if(AC.state!=='running')AC.resume()?.catch?.(()=>{});
}
export const silent=()=>AC?.state!=='running';
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():audio()});
// iPhone：消音スイッチが入っていても、ゲームの音を出す
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}

// 遠いほど小さく、カメラから見て右の物は右から聞こえる
function place(at){
 if(!at)return {near:1,pan:0};
 const dx=at.x-ear.x,dz=at.z-ear.z,d=Math.hypot(dx,dz);if(d>=FAR)return {near:0,pan:0};
 const near=(1-d/FAR)/(1+(d/9)**2),side=(-dx*Math.cos(ear.yaw)+dz*Math.sin(ear.yaw))/Math.max(4,d);
 return {near,pan:Math.max(-1,Math.min(1,side))*.75};
}
// at：鳴る場所 {x,z}（なければ耳もと）　gain：大きさ　rate：高さ（1より小さいと低い）
export function sfx(name,{at=null,gain=1,rate=1}={}){
 const bank=BANK[name];if(!bank){console.warn('知らない音',name);return}
 if(!AC||AC.state!=='running'||!master.gain.value)return;
 const [count,size,wide,gap]=bank,{near,pan}=place(at),level=size*gain*near,now=AC.currentTime;
 if(level<.02||now-(last.get(name)??-9)<gap||playing>=MAX&&level<.6)return;
 let pick=Math.floor(Math.random()*count);if(count>1&&pick===before.get(name))pick=(pick+1)%count; // 同じ音を続けない
 const sound=sounds.get(count>1?name+(pick+1):name);if(!sound)return;
 last.set(name,now);before.set(name,pick);
 const source=AC.createBufferSource(),volume=AC.createGain();source.buffer=sound;source.playbackRate.value=rate*(1+(Math.random()*2-1)*wide);volume.gain.value=level;
 let end=source.connect(volume);if(pan&&AC.createStereoPanner){const side=AC.createStereoPanner();side.pan.value=pan;end=end.connect(side)}
 end.connect(master);playing++;source.onended=()=>{playing--;end.disconnect()};source.start();
 sfx.log?.push(name);
}
// 画面のボタン：選ぶ場所が動いた時と、決めた時
export function menuSounds(){
 addEventListener('focusin',e=>{if(e.target.classList?.contains('pad-focus'))sfx('move')});
 addEventListener('change',()=>sfx('move'));
 addEventListener('click',e=>{if(e.target.closest?.('button'))sfx('ok')});
}
// 鳴りつづける音の大きさ（場所つき）
export function hum(name,{at=null,gain=1}={}){
 if(!AC||AC.state!=='running'||!sounds.has(name))return;
 let one=loops.get(name);
 if(!one){const source=AC.createBufferSource(),volume=AC.createGain();source.buffer=sounds.get(name);source.loop=true;volume.gain.value=0;source.connect(volume).connect(master);source.start();loops.set(name,one=volume)}
 one.gain.setTargetAtTime(LOOPS[name]*gain*place(at).near,AC.currentTime,.15);
}
