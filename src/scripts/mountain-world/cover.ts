import { lunarPhase } from './celestial-cycle';
import { forecast, seasonAt } from './weather-cycle';

const preference='mountain-first-person:preferences';
const names = [['新月','New moon'],['蛾眉月','Waxing crescent'],['上弦月','First quarter'],['盈凸月','Waxing gibbous'],
  ['满月','Full moon'],['亏凸月','Waning gibbous'],['下弦月','Last quarter'],['残月','Waning crescent']];

export function impression(date:Date,time?:string,weather?:string) {
  const preset=forecast(weather), sky=preset==='auto'?seasonAt(date):preset;
  const hour=time&&time!=='auto'?Number(time):date.getHours()+date.getMinutes()/60;
  const night=hour<5.3||hour>=19.1;
  if(sky==='rain'||sky==='snow')return sky+(night?'-dark':'');
  if(night)return 'night';
  if(sky==='mist')return 'mist';
  return hour<8.1?'dawn':hour<16.45?'day':'dusk';
}

export function phasePath(phase:number) {
  const right=phase<.5, radius=Math.cos(phase*2*Math.PI)*14;
  return 'M20 6A14 14 0 0 '+Number(right)+' 20 34A'+Math.abs(radius).toFixed(3)+' 14 0 0 '+Number(right!==(radius>=0))+' 20 6Z';
}

// A link from the static collection names a walk, never starts WebGL or
// sound on its own. Keep the invitation visible through a language change.
const walks = [
  ['dream', 'piano-seat', '去试羽管键琴', 'Visit the harpsichord'],
  ['piano', 'piano-seat', '到琴前坐下', 'Sit at the piano'],
  ['pillow', 'pillow', '去西窗读诗', 'Read by the west window'],
  ['snow', 'snow', '去茶榭看雪', 'Visit the snowbound pavilion'],
  ['tiles', 'tiles', '去棋亭', 'Go to the pavilion'],
  ['pond', 'garden-light', '去荷池看斜阳', 'Visit the lotus pond'],
  ['lantern', 'projector', '循灯去照影轩', 'Visit Lantern House'],
] as const;

export function invitedWalk(hash: string) {
  return walks.find(([key]) => hash === '#walk/' + key);
}

/** Only the selected plate for the current orientation is fetched. */
export function prepareCover(cover:HTMLElement) {
  const root=cover.closest<HTMLElement>('[data-mountain-world]')!;
  const en=root.dataset.language==='en';
  const one=<T extends HTMLElement=HTMLElement>(sel:string)=>cover.querySelector<T>(sel)!;
  const hour=one<HTMLSelectElement>('[data-plate-hour]'),weather=one<HTMLSelectElement>('[data-plate-weather]');
  const fallback=one<HTMLImageElement>('.mw-cover'), portrait=one<HTMLSourceElement>('source');
  const almanac=one<HTMLDetailsElement>('details');
  const path=cover.dataset.series;
  let selected='';
  function preferences(){
    try { const data=JSON.parse(localStorage.getItem(preference)||'null'); if(data&&typeof data==='object'&&!Array.isArray(data))return data; }
    catch{}
    return {};
  }
  const stored=preferences();
  if(['6.4','12','17.9','22'].includes(stored.hour))hour.value=stored.hour;
  weather.value=forecast(stored.weather);
  function display(){
    const now=new Date(), phase=lunarPhase(now), illumination=.5-.5*Math.cos(2*Math.PI*phase);
    const eighth=Math.round(phase*8)%8;
    const name=illumination>.989?4:illumination<.011?0:
      (eighth%2===1||Math.abs(illumination-.5)<.075)?eighth:
      phase<.25?1:phase<.5?3:phase<.75?5:7;
    one('[data-moon-name]').textContent=names[name][en?1:0];
    cover.querySelector('[data-lunar-disc]')!.setAttribute('d',phasePath(phase));
    const calendar=Intl.DateTimeFormat(en?'en-GB':'zh-CN',{day:'numeric',month:'long',year:'numeric'}).format(now);
    one('[data-lunar-calendar]').textContent=calendar+' · '+(en?'Illuminated ':'月面亮度 ')+Math.round(illumination*100)+'%';
    const plate=impression(now,hour.value,weather.value);
    if(plate===selected)return;
    selected=plate;
    cover.dataset.tone=plate==='night'||plate.endsWith('dark')?'night':'light';
    cover.dataset.plate=plate;
    portrait.srcset=path+plate+'-n.webp';fallback.src=path+plate+'.webp';
  }
  function change(){
    const state={...preferences(),hour:hour.value,weather:weather.value};
    try{localStorage.setItem(preference,JSON.stringify(state));}catch{}
    root.querySelector<HTMLSelectElement>('[data-world-hour]')!.value=hour.value;
    root.querySelector<HTMLSelectElement>('[data-world-weather]')!.value=weather.value;
    display();
  }
  fallback.addEventListener('error',()=>{
    if(selected==='day')return;
    selected='day';cover.dataset.tone='light';
    portrait.srcset=path+'day-n.webp';fallback.src=path+'day.webp';
  },{once:true});
  display();
  const controller=new AbortController(),{signal}=controller;
  for(const control of [hour,weather])control.addEventListener('change',change,{signal});
  one('[data-plate-reset]').addEventListener('click',()=>{hour.value=weather.value='auto';change();},{signal});
  document.addEventListener('click',e=>{if(!(e.target instanceof Node&&almanac.contains(e.target)))almanac.open=false;},{signal});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&almanac.open){almanac.open=false;one('summary').focus();}
  },{signal});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)display();},{signal});
  const enter = one<HTMLButtonElement>('[data-world-load]');
  const language = one<HTMLAnchorElement>('.plate-corners a[hreflang]');
  const caption = enter.textContent;
  function invitation() {
    const trip = invitedWalk(location.hash);
    enter.textContent = trip ? trip[en ? 3 : 2] : caption;
    language.hash = trip ? location.hash : '';
    enter.toggleAttribute('data-invited', Boolean(trip));
  }
  invitation();
  window.addEventListener('hashchange', invitation, {signal});
  enter.addEventListener('click', () => {
    const trip = invitedWalk(location.hash);
    if (trip && !root.dataset.entryPath) {
      root.dataset.entryPath = trip[1];
      if (trip[1] === 'piano-seat') root.dataset.entryInstrument = trip[0];
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    controller.abort();
    almanac.open = false;
  }, {once:true});
}
