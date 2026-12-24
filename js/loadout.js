// 狩人の支度（体・防具・武器・顔）。タイトルで選び、この端末に保存する
import {recommendedHairColor} from '../lib/jsm/hunter/appearance.js?v=0.8.1';
const KEY='satomori_loadout_v1';
export const CHOICES={
 weapon:{label:'武器',items:[['greatsword','大剣（引き付け4）'],['tachi','太刀（引き付け3）'],['sword','片手剣（引き付け3）'],['dual','双剣（引き付け2）'],['hammer','槌（引き付け3）'],['lance','槍（引き付け6）'],['bow','弓（引き付け1）']]},
 sex:{label:'体',items:[['female','女性'],['male','男性']]},
 armor:{label:'防具',items:[['wolf','古狼'],['boar','大猪'],['leather','革'],['cloth','布']]},
 face:{label:'顔',items:[['0','1'],['1','2'],['2','3'],['3','4'],['4','5'],['5','6']]},
};
// 顔の番号は体ごとに appearance.js の一覧から選ぶ
export const FACES={female:[19,21,49,50,53,59],male:[5,6,7,34,35,38]};
// 顔ごとの髪型（同じく appearance.js の番号）
const HAIR={female:[3,8,25,26,29,30],male:[0,1,2,4,0,1]};
export function cleanLoadout(value){
 return Object.fromEntries(Object.entries(CHOICES).map(([key,{items}])=>[key,items.some(([id])=>id===value?.[key])?value[key]:items[0][0]]));
}
export function readLoadout(){try{return cleanLoadout(JSON.parse(localStorage.getItem(KEY)))}catch{return cleanLoadout()}}
export const saveLoadout=value=>{try{localStorage.setItem(KEY,JSON.stringify(cleanLoadout(value)))}catch{}};
// 仲間へ送る形
export function lookOf(loadout){
 const face=Number(loadout.face),hair=HAIR[loadout.sex][face];
 const outfit=Object.fromEntries(['head','body','arm','waist','leg'].map(slot=>[slot,loadout.armor]));
 return {...outfit,weapon:loadout.weapon,appearance:{sex:loadout.sex,face:FACES[loadout.sex][face],hair,hairColor:Math.max(0,recommendedHairColor(hair)),skin:4}};
}
