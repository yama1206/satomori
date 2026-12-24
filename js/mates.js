// 共に戦う仲間の姿：届いた支度と姿勢で動かす。見た目だけに使う
import {T} from './kit.js?v=0.5.0';
import {scene,cam} from './state.js?v=0.5.0';
import {loadMate} from './body.js?v=0.5.0';
import {HN} from '../lib/jsm/hunter/hunter-rig.js?v=0.5.0';
import {poseGear} from '../lib/jsm/hunter/weapon-models.js?v=0.5.0';
import {showPose} from './party-look.js?v=0.5.0';

const mates=new Map(),scratch=new T.Quaternion();
async function dress(mate,id,look,key){
 mate.loading=true;mate.key=key;
 try{
  const body=await loadMate(look,id);
  if(mates.get(id)!==mate){body.dispose();return}
  mate.body?.dispose();mate.body=body;mate.first=true;mate.group.add(body.o);
 }catch(error){console.warn('仲間の姿を読み込めませんでした',error);setTimeout(()=>{mate.key=null},5000)}
 finally{mate.loading=false}
}
export function syncMates(players,myId,looks,dt,round,smooth){
 for(const [id,mate] of mates)if(id===myId||!players.some(p=>p.id===id)){mate.body?.dispose();scene.remove(mate.group);mates.delete(id)}
 for(const p of players){
  if(p.id===myId)continue;
  let mate=mates.get(p.id);
  if(!mate){mate={group:new T.Group(),speed:0,round:null};scene.add(mate.group);mates.set(p.id,mate)}
  const look=looks[p.id],key=look&&JSON.stringify(look),at=mate.group.position;
  if(look&&!mate.loading&&key!==mate.key)dress(mate,p.id,look,key);
  const snap=mate.round!==round||Math.hypot(p.x-at.x,p.z-at.z)>3,k=snap||smooth?1:1-Math.exp(-28*dt);mate.round=round;
  const moved=snap?0:k*Math.hypot(p.x-at.x,p.z-at.z);if(dt>0)mate.speed+=(Math.min(10,moved/dt)-mate.speed)*Math.min(1,dt*9);
  at.x+=(p.x-at.x)*k;at.z+=(p.z-at.z)*k;
  mate.group.rotation.y+=Math.atan2(Math.sin(p.yaw-mate.group.rotation.y),Math.cos(p.yaw-mate.group.rotation.y))*k;
  const body=mate.body;if(!body)continue;
  if(p.pose){body.hold(showPose(body,HN,p.pose,mate.first?1:Math.min(1,dt*18),scratch));mate.first=false}
  poseGear(body,body.holding());
  body.clothes.update(dt,{speed:mate.speed,yaw:p.yaw,lift:body.body.position.y},at.distanceTo(cam.position));
 }
}
export const mateCount=()=>mates.size;
