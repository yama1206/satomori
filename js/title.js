// タイトル：支度を選んで、ひとり・部屋を作る・部屋に入る
import {CHOICES,readLoadout,saveLoadout} from './loadout.js?v=0.9.0';
import {QUALITY,readQuality,saveQuality,touch} from './device.js?v=0.9.0';
import {LEVELS,STAGES,readPlace,savePlace} from './stages.js?v=0.9.0';
import {VOLUMES,audio,loadSounds,menuSounds,readVolume,saveVolume} from './sound.js?v=0.9.0';
import {runPadNav} from './pad-nav.js?v=0.9.0';

const $=id=>document.getElementById(id),loadout=readLoadout();
$('ver').textContent='ver 0.9.0';
function choice(label,items,now,pick){
 const box=document.createElement('label'),select=document.createElement('select');
 for(const [value,text] of items)select.add(new Option(text,value,false,now===value));
 select.onchange=()=>pick(select.value);box.append(label,select);$('choices').append(box);
}
const place=readPlace(),names=table=>Object.entries(table).map(([id,{name}])=>[id,name]);
choice('狩場',names(STAGES),place.stage,value=>{place.stage=value;savePlace(place)});
choice('難しさ',names(LEVELS),place.level,value=>{place.level=value;savePlace(place)});
for(const [key,{label,items}] of Object.entries(CHOICES))choice(label,items,loadout[key],value=>{loadout[key]=value;saveLoadout(loadout)});
choice('画質',QUALITY,readQuality(),saveQuality);
choice('効果音',VOLUMES,readVolume(),saveVolume);
loadSounds(['move','ok']);menuSounds();for(const type of ['pointerup','keydown'])addEventListener(type,audio);
if(touch)$('note').textContent='画面を横向きにして遊びます。画面のボタンでも、コントローラーでも遊べます。';
const go=query=>{saveLoadout(loadout);location.href='play.html?'+query+(query.startsWith('mode=guest')?'':`&stage=${place.stage}&level=${place.level}`)};
$('solo').onclick=()=>go('mode=solo');
$('host').onclick=()=>go('mode=host');
$('join').onclick=()=>{const code=$('code').value.trim();if(/^\d{6}$/.test(code))go('mode=guest&code='+code);else $('note').textContent='部屋の番号は、数字6桁です。'};
$('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()};
runPadNav({root:()=>document.querySelector('main')});
