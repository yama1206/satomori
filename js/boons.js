// 強化：波を越えるたびに、3つの中から1つを選ぶ
import {H,ranged,weaponType} from './state.js?v=0.8.1';

// team のものは、全員に効く（ホストが数える）
export const BOONS={
 attack:{name:'猛者の腕',text:'攻撃 +15%',apply:b=>{b.attack+=.15}},
 crit:{name:'獣の急所',text:'会心 +10%',apply:b=>{b.crit+=10}},
 hp:{name:'頑健',text:'体力の上限 +40',apply:b=>{b.hp+=40;H.maxHp+=40;if(!H.dead)H.hp+=40}},
 speed:{name:'韋駄天',text:'移動の速さ +10%',apply:b=>{b.speed+=.1}},
 stamina:{name:'長息',text:'スタミナの回復 +40%',apply:b=>{b.stamina+=.4}},
 leech:{name:'血の猛り',text:'攻撃を当てるたびに体力 +'+2*(weaponType.leech||1),apply:b=>{b.leech+=2}},
 storm:{name:'雷鳴の一撃',text:weaponType.storm?.text||(ranged?'2段階以上ためた矢で、まわりに雷':'2段階以上のため斬りで、まわりに雷'),apply:b=>{b.storm+=1}},
 tower:{team:true,name:'速射の弦',text:'弓櫓の射る速さ +30%'},
 trap:{team:true,name:'鋭いトゲ',text:'トゲ罠の威力 +50%'},
 fence:{team:true,name:'鉄の留め具',text:'柵の耐久 +60%'},
 wood:{team:true,name:'木こりの勘',text:'手に入る木材 +30%'},
 mend:{team:true,name:'門の修理',text:'里の門を30%直す'},
};
export const TEAM={tower:.3,trap:.5,fence:.6,wood:.3};
export function offer(){
 const ids=Object.keys(BOONS),out=[];
 while(out.length<3)out.push(...ids.splice(Math.floor(Math.random()*ids.length),1));
 return out;
}
