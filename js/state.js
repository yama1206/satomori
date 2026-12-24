// 画面全体で使う物：選んだ支度、狩人(H)、大型獣(M)、カメラの向き、場面
import {T} from './kit.js?v=0.6.0';
import {readLoadout} from './loadout.js?v=0.6.0';
import {weaponMoves} from '../lib/jsm/hunter/hunter-moves.js?v=0.6.0';

export const VERSION='0.6.0';
export const $=id=>document.getElementById(id);
export const params=new URLSearchParams(location.search);
export const mode=params.get('mode')||'solo',online=mode!=='solo';
export const loadout=readLoadout();
// 武器の性能。power は技の強さ、charge はため時間（秒）と倍率
// lure：一度に引き付けられる小型獣の数。あふれた獣は里の門へ向かう
export const WEAPONS={
 greatsword:{id:'iron_greatsword',type:'greatsword',name:'鉄の大剣',attack:12,crit:5,lure:6,
  kind:{power:1.25,guard:{mult:.5},charge:{levels:[.55,1.1,1.65]}}},
 bow:{id:'iron_bow',type:'bow',name:'鉄の弓',attack:10,crit:10,lure:3,
  kind:{power:.62,bow:true,hurtMult:1.25,charge:{levels:[.35,.8,1.3],mult:[1.4,2.3,3.3]}}},
};
export const weapon=WEAPONS[loadout.weapon],weaponType=weapon.kind,ranged=Boolean(weaponType.bow),MOVESET=weaponMoves(weapon.type);
export const H={},M={},I={}; // I は、そのコマの操作（input.js が書く）
export const view={camYaw:0,camPitch:.3,aimPitch:0,aimKeep:0,aimW:0,shake:0,hitStop:0};
export const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,1500);
