import { lunarPhase } from './celestial-cycle';

export type ViewLabel = { name:string; nameEn:string; weather:string; hour:number; date:Date };

const two = (n:number) => String(n).padStart(2,'0');
export function printedDate(d:Date){
  return [d.getFullYear(),two(d.getMonth()+1),two(d.getDate())].join('.');
}

export function inscription(view:ViewLabel, en:boolean) {
  const h=view.hour;
  const light=h>=19.5||h<4.9?['夜','Night']:h<7.6?['晓','Dawn']:h<11?['清晨','Morning']:
    h<14?['日中','Noon']:h<16.8?['午后','Afternoon']:['薄暮','Dusk'];
  const sky=({rain:['檐雨','Rain'],snow:['落雪','Snow'],mist:['山岚','Mist'],clear:['晴明','Clear']} as const)
    [view.weather as 'mist'|'clear'|'rain'|'snow'];
  return [light[+en],sky?.[+en]].filter(Boolean).join(en?' · ':'  ·  ');
}

export function paperSize(w:number,h:number) {
  // Use the full camera negative, including portrait and ultrawide frames.
  const unit=Math.max(.64,Math.min(w/1130,Math.max(w,h)/1540));
  const edge=Math.round(unit*(h>w?43:37));
  return {w,h,edge,unit,width:w+edge*2,height:h+edge+Math.round(unit*(h>w?153:133))};
}

type Ink=CanvasRenderingContext2D;

function moon(c:Ink,turn:number) {
  // Ink the unlit side with fine cross-grain. The white side opens on the
  // right as the moon waxes. This is the same angle used by the sky.
  const phase=2*Math.PI*turn;
  const start=turn<.5?-1:1;
  c.save();
  c.lineWidth=1.25;c.strokeStyle='#423e32';
  c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.stroke();
  c.strokeStyle='#4a4d40';c.lineWidth=1.65;
  for(let y=-18;y<=18;y+=2) {
    const r=Math.sqrt(19*19-y*y);
    c.beginPath();c.moveTo(r*start,y);c.lineTo(-start*r*Math.cos(phase),y);c.stroke();
  }
  c.restore();
}
function seal(c:Ink){
  c.save();
  c.fillStyle='#a53720';c.strokeStyle='#a53720';c.lineWidth=2;
  c.rotate(-.018);
  c.beginPath();c.moveTo(-20,-34);c.lineTo(18,-35);c.lineTo(20,33);
  c.lineTo(-19,34);c.closePath();c.stroke();
  c.fillRect(-17,-31,34,62);
  c.fillStyle='#f5e9ca';c.textAlign='center';c.textBaseline='middle';
  c.font='29px "Cloudrest Inscription",KaiTi,serif';
  c.fillText('留',0,-14,31);c.fillText('云',0,16,31);c.restore();
}

/** Draw on the paper only. Visitors can keep an unlettered copy of the
 * camera frame, without applying a tint or projecting DOM controls. */
export function strikePrint(negative:HTMLCanvasElement,view:ViewLabel,en:boolean){
  const sheet=document.createElement('canvas');
  const {width,height,w,h,edge,unit}=paperSize(negative.width,negative.height);
  sheet.width=width;sheet.height=height;
  const ctx=sheet.getContext('2d',{alpha:false});
  if(!ctx)throw Error('No paper canvas');
  const paper=ctx.createLinearGradient(0,0,width*.52,height);
  paper.addColorStop(0,'#f2e9d4');paper.addColorStop(.5,'#faf4e5');paper.addColorStop(1,'#ede2c9');
  ctx.fillStyle=paper;ctx.fillRect(0,0,width,height);
  // Sparse strands follow the two long deckle edges. This sequence is
  // reproducible so two impressions of one visit have identical grain.
  let seed=781;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  for(let i=0;i<1700;i++){
    const y=rand()<.22?rand()*edge:h+edge+(height-h-edge)*rand();
    ctx.fillStyle=rand()<.5?'#7e5b3210':'#fffaed7d';
    ctx.fillRect(rand()*width,y,unit*(2+rand()*23),.3+unit*rand()*.53);
  }
  ctx.drawImage(negative,edge,edge);
  ctx.strokeStyle='#705838';ctx.lineWidth=1.1*unit;
  const out=4*unit;
  ctx.strokeRect(edge-out,edge-out,w+out*2,h+out*2);
  ctx.translate(edge,h+edge+(height-h-edge)*.494);
  ctx.scale(unit,unit);
  const span=w/unit, digits=printedDate(view.date);
  ctx.save();ctx.translate(22,0);seal(ctx);ctx.restore();
  ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='#292e26';
  ctx.font='36px "Courtyard Lettering", "Noto Serif SC", KaiTi, SimSun, serif';
  ctx.fillText(view.name,67,-12,span*.48);
  ctx.font='20px Georgia,serif';ctx.fillStyle='#665736';
  ctx.fillText(view.nameEn,69,23,span*.51);
  ctx.save();ctx.translate(span-22,-4);moon(ctx,lunarPhase(view.date));ctx.restore();
  ctx.fillStyle='#3b4035';ctx.textAlign='right';ctx.font='26px Georgia,serif';
  ctx.fillText(digits,span-64,-14,span*.30);
  ctx.fillStyle='#705838';ctx.font='19px "Courtyard Lettering", Georgia, SimSun, serif';
  ctx.fillText(inscription(view,en),span-65,21,span*.30);
  return sheet;
}
