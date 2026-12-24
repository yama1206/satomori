// 狩人ひとり分の体：防具・顔・武器。自分にも仲間にも使う
import {T,gtex} from './kit.js?v=0.8.0';
import {WEAPONS} from './state.js?v=0.8.0';
import {HN,SK,makeHunterRig} from '../lib/jsm/hunter/hunter-rig.js?v=0.8.0';
import {catalog,wardrobe} from '../lib/jsm/hunter/wardrobe.js?v=0.8.0';
import {normalizeAppearance} from '../lib/jsm/hunter/appearance.js?v=0.8.0';
import {buildModelSword,mountGear,sheatheWeapon} from '../lib/jsm/hunter/weapon-grip.js?v=0.8.0';
import {light} from './device.js?v=0.8.0';
import {loadWeaponAsset} from '../lib/jsm/hunter/weapon-models.js?v=0.8.0';

const SLOTS=['head','body','arm','waist','leg'];
let sets=null;
export async function loadBody(look){
 sets??=catalog();
 const all=await sets,weapon=Object.hasOwn(WEAPONS,look.weapon)?WEAPONS[look.weapon]:WEAPONS.greatsword;
 const model=await loadWeaponAsset(weapon.id,'?v=0.8.0');
 if(!model)throw new Error('武器を読み込めませんでした');
 const appearance=normalizeAppearance(look.appearance),{sword,bladeMat,gear,arrow}=buildModelSword(model,gtex);
 const rig=makeHunterRig(T,true,true,appearance.sex),clothes=wardrobe(rig,all,appearance.sex);
 // 軽い画質では、いつも遠くから見る時の形を使う（近くの形は読み込みもしない）
 const lite=light(),lod=lite?'far':'near';
 const outfit=Object.fromEntries(SLOTS.map(slot=>[slot,Object.hasOwn(all,look[slot])?look[slot]:'none']));
 try{
  try{await clothes.dress(outfit,{appearance},lod)}
  catch(error){console.warn('防具を読み込めないため、防具なしで表示します',error);await clothes.dress({},{appearance},lod)}
 }catch(error){clothes.dispose();throw error}
 if(lite){const update=clothes.update;clothes.update=(dt,input)=>update(dt,input,99);clothes.stage.traverse(m=>{if(m.isMesh)m.castShadow=true})}
 const {o,pivot,body,J}=rig;
 for(const name in SK.bind)J[name].rotation.set(0,0,0);
 return {o,pivot,body,J,sword,bladeMat,gear,arrow,clothes,weapon,offhand:weapon.type==='dual'?sword.clone():null,rig:{J,names:HN,n:HN.length},bx:0,by:-.6,bz:0,la:-SK.fArm[1],lf:-SK.hand[1],skinned:true};
}

// 人ごとの色。名札・仲間の一覧・地図で同じ色を使う
export const COLORS={p1:'#ffd35c',p2:'#6cc4ff',p3:'#8cf08a',p4:'#ff9ccf'};
function nameTag(id){
 const c=document.createElement('canvas');c.width=128;c.height=48;const g=c.getContext('2d');
 g.fillStyle='#1d1a16cc';g.beginPath();g.roundRect(4,4,120,40,10);g.fill();
 g.fillStyle=COLORS[id]||'#fff3d2';g.font='bold 26px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(id.toUpperCase(),64,26);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,transparent:true}));tag.scale.set(.6,.225,1);tag.position.y=2.25;tag.renderOrder=5;return tag;
}
// 仲間の姿。hold(true) で武器を手に、false で背中に
export async function loadMate(look,id){
 const mate=await loadBody(look),{J,sword,weapon}=mate,tag=nameTag(id);
 mountGear(J,mate.gear);J.handR.scale.set(1,1,1);J.handL.scale.set(1,1,1);
 let inHand=null;
 const hold=on=>{if(on===inHand)return;inHand=on;
  for(const [blade,hand,side] of [[sword,J.handR,0],[mate.offhand,J.handL,-.2]]){
   if(!blade)continue;
   blade.position.set(0,0,0);blade.quaternion.identity();blade.scale.set(1,1,1);
   if(on){blade.position.set(0,-.075,.01);hand.add(blade)}else sheatheWeapon(J,blade,weapon.type,side);
  }};
 hold(false);mate.o.add(tag);
 return Object.assign(mate,{hold,holding:()=>inHand,dispose(){mate.o.removeFromParent();tag.material.map.dispose();tag.material.dispose();mate.clothes.dispose()}});
}
