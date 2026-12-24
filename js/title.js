// タイトル：支度を選んで、ひとり・部屋を作る・部屋に入る
import {CHOICES,readLoadout,saveLoadout} from './loadout.js?v=0.1.0';
import {runPadNav} from './pad-nav.js?v=0.1.0';

const $=id=>document.getElementById(id),loadout=readLoadout();
$('ver').textContent='ver 0.1.0';
for(const [key,{label,items}] of Object.entries(CHOICES)){
 const box=document.createElement('label'),select=document.createElement('select');
 for(const [value,text] of items)select.add(new Option(text,value,false,loadout[key]===value));
 select.onchange=()=>{loadout[key]=select.value;saveLoadout(loadout)};box.append(label,select);$('choices').append(box);
}
const go=query=>{saveLoadout(loadout);location.href='play.html?'+query};
$('solo').onclick=()=>go('mode=solo');
$('host').onclick=()=>go('mode=host');
$('join').onclick=()=>{const code=$('code').value.trim();if(/^\d{6}$/.test(code))go('mode=guest&code='+code);else $('note').textContent='部屋の番号は、数字6桁です。'};
$('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()};
runPadNav({root:()=>document.querySelector('main')});
