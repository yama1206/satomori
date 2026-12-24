// 狩場と難しさの表。場所を増やす時は、ここと field-map.js の形、field-◯◯.js の景色を足す
// waves：波ごとの獣の数。boss はその波に大型獣が来る。lanes は獣が来る道の番号（なければ 0 と 1）。from は獣が来る所（なければ森）
export const STAGES={
 meadow:{name:'里の草原',boss:'meadow_bull',waves:[
  {field_rat:6,slime:3},
  {field_rat:8,wild_boar:3,slime:3},
  {wild_boar:7,field_rat:12,slime:5},
  {wild_boar:11,field_rat:16,slime:9},
  {field_rat:8,wild_boar:4,boss:true},
 ]},
 forest:{name:'古森の小川',boss:'wolf',waves:[
  {forest_wolf:4,worker_bee:2},
  {forest_wolf:5,worker_bee:4,beetle:1},
  {forest_wolf:7,worker_bee:5,beetle:3,lanes:[0,1,2]},
  {forest_wolf:10,worker_bee:8,beetle:5,lanes:[0,1,2]},
  {forest_wolf:6,worker_bee:5,beetle:2,boss:true,lanes:[0,1,2]},
 ]},
 swamp:{name:'霧の沼地',from:'沼',boss:'swamp_croc',waves:[
  {leech:5,poison_frog:2},
  {leech:6,poison_frog:4,spore_mushroom:1},
  {leech:8,poison_frog:5,spore_mushroom:3,lanes:[0,1,2]},
  {leech:10,poison_frog:8,spore_mushroom:4,lanes:[0,1,2]},
  {leech:8,poison_frog:5,spore_mushroom:2,boss:true,lanes:[0,1,2]},
 ]},
};
// 大型獣。charge は突進の速さと痛さ（pounce があると飛びかかり）、voice は声の高さと吠え声
export const BOSSES={
 meadow_bull:{name:'暴角獣',height:3,hp:6500,voice:{pitch:1,roar:'roar'}},
 wolf:{name:'古狼',model:'img/3d/bosses/wolf.glb',height:2.3,hp:5600,quick:1.35,charge:{windup:.64,dashSpeed:17,damage:38,pounce:.74},voice:{pitch:1.35,roar:'howl'}},
 swamp_croc:{name:'沼喰いワニ',model:'img/3d/bosses/swamp_croc.glb',height:1.45,hp:6200,quick:1.15,voice:{pitch:.78,roar:'roar'}},
};
// 獣の体力・攻撃・数と、最初の木材
export const LEVELS={
 easy:{name:'やさしい',hp:.8,atk:.7,count:.85,wood:130},
 normal:{name:'ふつう',hp:1,atk:1,count:1,wood:100},
 hard:{name:'むずかしい',hp:1.3,atk:1.25,count:1.3,wood:110},
};
const KEY='satomori_place_v1';
export function readPlace(){
 let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
 return {stage:Object.hasOwn(STAGES,saved.stage)?saved.stage:'meadow',level:Object.hasOwn(LEVELS,saved.level)?saved.level:'normal'};
}
export function savePlace(place){try{localStorage.setItem(KEY,JSON.stringify(place))}catch{}}

// いま遊んでいる狩場。共闘では、部屋の主が選んだものに全員がそろう
export let stage=STAGES.meadow,stageId='meadow',boss=BOSSES.meadow_bull,level=LEVELS.normal;
export const placeCode=(stage,level)=>`satomori:${stage}:${level}`;
export function usePlace(code){
 const [,s,l]=String(code).split(':');if(!Object.hasOwn(STAGES,s)||!Object.hasOwn(LEVELS,l))throw new Error('この狩場は、まだ遊べません。');
 stageId=s;stage=STAGES[s];boss=BOSSES[stage.boss];level=LEVELS[l];
}
