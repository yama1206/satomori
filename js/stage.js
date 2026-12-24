// 描く道具・景色・カメラ
import {T,V,rnd,wrapA} from './kit.js?v=0.4.0';
import {H,M,view,scene,cam,$} from './state.js?v=0.4.0';
import {aimPoint,updAim} from './combat.js?v=0.4.0';
import {arena} from './arena.js?v=0.4.0';
import {FrameQuality} from './multiplayer-perf.js?v=0.4.0';
import {stageId} from './stages.js?v=0.4.0';
import {buildHearth} from './hearth.js?v=0.4.0';
import {light} from './device.js?v=0.4.0';

export const renderer=new T.WebGLRenderer({canvas:$('c'),antialias:true});
const lite=light(),quality=new FrameQuality(Math.min(1.5,devicePixelRatio||1),lite?.6:.7);
renderer.setPixelRatio(quality.ratio);renderer.shadowMap.enabled=true;renderer.shadowMap.type=lite?T.PCFShadowMap:T.PCFSoftShadowMap;
function resize(){renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
new ResizeObserver(resize).observe($('c'));resize(); // 向きを変えた時も、ここに来る

export let STAGE=null,FIELD=null,HEARTH=null;
export async function buildScene(){
 const {buildStage}=await import(`./field-${stageId}.js?v=0.4.0`);
 STAGE=buildStage({T,scene,lite});if(lite)scene.userData.sun.shadow.mapSize.set(1024,1024);arena.field=FIELD=STAGE.field;HEARTH=buildHearth(scene,FIELD);
}
// 起伏は見た目だけ。画面に重ねる文字も同じだけ持ち上げる
export const onScreen=v=>{v.y+=STAGE.wave(v.x,v.z);return v.project(cam)};

// 遅い時は、自動で細かさを下げる
let elapsed=0,frames=[];
export function watchSpeed(ms){
 if(document.hidden||ms>1000){elapsed=0;frames=[];return}
 if(ms<=0)return;
 elapsed+=ms;frames.push(ms);if(elapsed<1000)return;
 frames.sort((a,b)=>a-b);
 const ratio=quality.sample(frames.length*1000/elapsed,frames[Math.floor((frames.length-1)*.95)]);
 if(Math.abs(renderer.getPixelRatio()-ratio)>.001){renderer.setPixelRatio(ratio);resize();STAGE.setQuality(ratio/quality.max)}
 elapsed=0;frames=[];
}

const look=V(0,1.5,0);let far=6.5,turnTo=null;
export function placeCamera(){look.set(H.x,1.45,H.z);turnTo=null}
export function updCam(dt,lock){
 if(lock&&!M.dead)turnTo=Math.atan2(M.x-H.x,M.z-H.z);
 if(turnTo!==null){const d=wrapA(turnTo-view.camYaw);view.camYaw+=d*Math.min(1,dt*8);if(Math.abs(d)<.02)turnTo=null}
 updAim(dt);
 const aim=view.aimKeep>0,near=!M.dead&&Math.hypot(M.x-H.x,M.z-H.z)<26;
 look.lerp(aim?aimPoint():V(H.x,1.45,H.z),Math.min(1,dt*(aim?14:9)));
 far+=((aim?1.9:near?8.4:7)-far)*Math.min(1,dt*(aim?8:2));
 const pitch=T.MathUtils.lerp(view.camPitch,view.aimPitch,view.aimW),flat=Math.cos(pitch),p=cam.position;
 p.set(look.x-Math.sin(view.camYaw)*far*flat,look.y+far*Math.sin(pitch)+.6-.25*view.aimW,look.z-Math.cos(view.camYaw)*far*flat);
 if(view.shake>.001){p.x+=rnd(-1,1)*view.shake*.4;p.y+=rnd(-1,1)*view.shake*.4;view.shake*=Math.exp(-dt*9)}
 const up=STAGE.wave(look.x,look.z);
 STAGE.camClip(p,look,dt);p.y=Math.max(p.y+up,STAGE.floor(p.x,p.z)+.5);cam.lookAt(look.x,look.y+.35+up,look.z);
 STAGE.update(dt,p);HEARTH.update(dt);
 const {sun,sunOff:off=[-25,45,-18],sky}=scene.userData,high=FIELD.lift(H.x,H.z);
 sun.position.set(H.x+off[0],off[1]+high,H.z+off[2]);sun.target.position.set(H.x,high,H.z);sky.position.copy(p);
}
