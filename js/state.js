// 画面全体で使う物：選んだ支度、狩人(H)、大型獣(M)、カメラの向き、場面
import {T} from './kit.js?v=0.8.1';
import {readLoadout} from './loadout.js?v=0.8.1';
import {weaponMoves} from '../lib/jsm/hunter/hunter-moves.js?v=0.8.1';

export const VERSION='0.8.1';
export const $=id=>document.getElementById(id);
export const params=new URLSearchParams(location.search);
export const mode=params.get('mode')||'solo',online=mode!=='solo';
export const loadout=readLoadout();
// 武器の性能。power は技の強さ、charge はため時間（秒）と倍率
// hurtMult：受ける傷の倍率
// lure：一度に引き付けられる小型獣の数。あふれた獣は里の門へ向かう
// swing：剣先が届く長さ（m）と左右の幅（ラジアン）。これがある武器は、狩人の前の扇の中の相手に当たる
//  many は、いちばん近い相手のほかに当たる分の威力。heavy の武器は、当たった小型獣を全部ひるませる（ほかは、いちばん近い1匹だけ）
// leech：強化「血の猛り」で1回に戻る体力の倍率　storm：強化「雷鳴の一撃」が出る技と、その説明
export const WEAPONS={
 greatsword:{id:'iron_greatsword',type:'greatsword',name:'鉄の大剣',attack:25,crit:5,lure:4,
  kind:{power:1.25,hurtMult:.75,guard:{mult:.5},charge:{levels:[.55,1.1,1.65]}}},
 bow:{id:'iron_bow',type:'bow',name:'鉄の弓',attack:10,crit:10,lure:1,
  kind:{power:.58,bow:true,hurtMult:1.25,charge:{levels:[.35,.8,1.3],mult:[1.4,2.3,3.3]}}},
 // 片手剣：手数と守りの両立。盾で打つと大型獣の頭に効く
 sword:{id:'iron_sword',type:'sword',name:'鉄の片手剣',attack:10,crit:5,lure:3,
  kind:{power:.54,guard:{mult:.65},swing:{reach:1.9,arc:1.92,many:.3},storm:{moves:['fin','bash'],text:'3段目の斬りと盾打ちで、まわりに雷'}}},
 // 太刀：広く届く。ぎりぎりで回避すると（perfect）、しばらく攻撃が上がる
 tachi:{id:'iron_tachi',type:'tachi',name:'鉄の太刀',attack:11,crit:8,lure:3,
  kind:{power:.62,swing:{reach:2.4,arc:1.75,many:.35},perfect:{window:.2,atkUp:.25,time:8},storm:{moves:['s3'],text:'気刃斬りの3段目で、まわりに雷'}}},
 // 双剣：当て続けると勢い（flow）がたまって威力が上がる
 dual:{id:'iron_dual',type:'dual',name:'鉄の双剣',attack:10,crit:12,lure:2,
  kind:{power:.24,swing:{reach:1.8,arc:2.09,many:.3},leech:.5,flow:{max:10,pct:6,keep:1.5,decay:.25},storm:{moves:['d3','dance'],text:'回転斬りと乱舞で、まわりに雷'}}},
 // 槌：ためて打つ。大型獣の頭に当てると、ひるませやすい
 hammer:{id:'iron_hammer',type:'hammer',name:'鉄の槌',attack:12,crit:3,lure:3,
  kind:{power:.8,swing:{reach:2.2,arc:1.92,many:.4,heavy:true},stun:48,charge:{levels:[.6,1.2],mult:[2.4,3.8]},storm:{moves:['h3'],text:'かち上げと2段階のため攻撃で、まわりに雷'}}},
 // 槍：いちばん固い盾で、いちばん多くの獣を引き受ける。幅は狭いが、まっすぐ遠くへ届く
 lance:{id:'iron_lance',type:'lance',name:'鉄の槍',attack:11,crit:5,lure:6,
  kind:{power:.7,guard:{mult:.2},swing:{reach:3,arc:.6,many:.5},storm:{moves:['m3','u3','counter'],text:'3段目の突きとカウンターで、まわりに雷'}}},
};
export const weapon=WEAPONS[loadout.weapon],weaponType=weapon.kind,ranged=Boolean(weaponType.bow),MOVESET=weaponMoves(weapon.type);
export const H={},M={},I={}; // I は、そのコマの操作（input.js が書く）
export const view={camYaw:0,camPitch:.3,aimPitch:0,aimKeep:0,aimW:0,shake:0,hitStop:0};
export const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,1500);
