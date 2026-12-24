// 遊んでいる機械：スマホ・タブレットか、画質は軽くするか
const KEY='satomori_quality_v1';
// iPad は自分をパソコンと名のるので、さわれる画面かどうかも見る
export const touch=matchMedia('(pointer:coarse)').matches||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1;
export const QUALITY=[['auto','自動'],['light','軽い'],['high','きれい']];
export function readQuality(){try{const v=localStorage.getItem(KEY);if(QUALITY.some(([id])=>id===v))return v}catch{}return 'auto'}
export function saveQuality(v){try{localStorage.setItem(KEY,v)}catch{}}
export const light=()=>{const v=readQuality();return v==='light'||v==='auto'&&touch};
