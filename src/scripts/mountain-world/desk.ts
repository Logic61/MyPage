import * as THREE from 'three';
import { growSeed } from './seed';
import type { Furnishings, Interaction, WorldUI } from './types';

type Page={paper:THREE.Texture; meshes:THREE.Mesh[]; rect:THREE.Box3};
const seedId='诗词/种子';
const font='Georgia,"Courtyard Entry","Courtyard Lettering","Songti SC",SimSun,"Noto Serif SC",serif';

/** Greedy break at a Chinese character or an English word. No made-up copy if
 * a technical paper has no safe plain-text abstract. */
function lines(ctx:CanvasRenderingContext2D, text:string, width:number, count:number){
  const words=text.match(/[a-zA-Z0-9’'-]+|./gu)??[];
  const rows:string[]=[];
  let line='';
  for(const word of words){
    if(line&&ctx.measureText(line+word).width>width){
      if(rows.length===count-1){
        while(line.length&&ctx.measureText(line+'…').width>width)line=line.slice(0,-1);
        line+='…';break;
      }
      rows.push(line.trim());line='';
    }
    line+=word;
  }
  if(line.trim())rows.push(line.trim());
  return rows;
}

function imprint(page:Page,row:HTMLAnchorElement,en:boolean,verse:boolean,returning:boolean) {
  const canvas=page.paper.image as HTMLCanvasElement;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const {date,description,category}=row.dataset;
  const title=row.textContent?.trim()||'';
  ctx.save();
  ctx.setTransform(canvas.width/512,0,0,canvas.height/704,0,0);
  const colour=ctx.createLinearGradient(0,0,512,0);
  colour.addColorStop(0,verse?'#ece3ce':'#cdba9e');
  colour.addColorStop(.15,'#ece1c9');colour.addColorStop(.85,'#efe7d3');
  colour.addColorStop(1,verse?'#c9b89e':'#ede1c9');
  ctx.fillStyle=colour;ctx.fillRect(0,0,512,704);
  ctx.textBaseline='middle';ctx.fillStyle='#7b5332';
  ctx.font='500 24px '+font;
  ctx.textAlign='left';
  ctx.fillText(verse?category||'':returning?(en?'Last read':'续读'):(en?'Recent writing':'近作'),50,56,213);
  ctx.textAlign='right';
  if(date)ctx.fillText(date,462,56,221);
  ctx.strokeStyle='#a99060';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(49,88);ctx.lineTo(463,88);ctx.stroke();
  ctx.textAlign='left';
  ctx.font='600 '+(en?'43':'50')+'px '+font;ctx.fillStyle='#253536';
  const heading=lines(ctx,title,413,4);
  heading.forEach((line,i)=>ctx.fillText(line,50,152+60*i,411));
  const start=165+60*heading.length;
  const coda=!verse&&row.dataset.postId===seedId;
  if(verse||coda){
    ctx.fillStyle='#30483e';
    if(en){
      ctx.font='italic 35px Georgia,serif';
      const words=coda?['The spent flowers','entrust the seeds','of stories to the wind.','','Because of them,','time will sprout.']
        :['I entrust the seeds','of stories to the wind.','','Time will make','them sprout.'];
      words.forEach((l,i)=>ctx.fillText(l,52,start+50+i*49,398));
    }else{
      ctx.font='500 33px '+font;
      const verseLines=coda?['残花将故事的种子寄予风，','时间将因其发芽。']:['我将故事的种子寄予风','时间将使之发芽。'];
      verseLines.forEach((l,i)=>[...l].forEach((char,j)=>ctx.fillText(char,i?225:335,229+35*j)));
    }
  }else{
    ctx.font='30px '+font;ctx.fillStyle='#4c4a42';
    const excerpt=lines(ctx,description||category||'',407,Math.floor((611-start)/45));
    excerpt.forEach((line,i)=>ctx.fillText(line,52,start+i*45,407));
  }
  ctx.strokeStyle='#a4432e';ctx.lineWidth=4;ctx.strokeRect(49,598,51,51);
  ctx.fillStyle='#a4432e';ctx.textAlign='center';ctx.font='bold 37px '+font;ctx.fillText('云',74,625);
  ctx.restore();page.paper.needsUpdate=true;
}

export function bindManuscript(root:HTMLElement,furniture:Furnishings,ui:WorldUI,en:boolean,signal:AbortSignal){
  const dialog=root.querySelector<HTMLDialogElement>('[data-world-reader]');
  const entries=[...root.querySelectorAll<HTMLAnchorElement>('[data-world-article]')];
  const byId=new Map(entries.map(row=>[row.dataset.postId,row]));
  const seed=byId.get(seedId);
  if(!dialog||!entries.length)return ()=>{};
  const pages=new Map<string,Page>();
  furniture.root.updateWorldMatrix(true,true);
  furniture.root.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const name=o.material?.name, paper=o.material?.map;
    if((name!=='InkNotes'&&name!=='InkVerse') || !(paper?.image instanceof HTMLCanvasElement))return;
    const page:Page=pages.get(name)??{paper,meshes:[],rect:new THREE.Box3()};
    page.meshes.push(o);page.rect.expandByObject(o,true);pages.set(name,page);
  });
  const right=pages.get('InkNotes'),left=pages.get('InkVerse');
  if(!right||!left)return ()=>{};
  const approach=right.rect.getCenter(new THREE.Vector3());approach.z=-8.96;
  let recent=entries[0];
  const resume:Interaction={
    id:'manuscript',kind:'print',position:right.rect.getCenter(new THREE.Vector3()),approach,
    radius:2.46,label:'近作',labelEn:'Recent writing',meshes:right.meshes,
    activate:()=>ui.openPost(recent.dataset.postId!),
  };
  furniture.interactions.push(resume);
  const plant=seed?growSeed(furniture.root,left.rect,right.rect):undefined;
  if(seed){
    imprint(left,seed,en,true,false);
    furniture.interactions.push({
      id:'seed',kind:'print',position:left.rect.getCenter(new THREE.Vector3()),approach:approach.clone(),
      radius:2.46,label:'读《种子》',labelEn:'Read Seeds',meshes:[...left.meshes,...(plant?[plant.root]:[])],
      activate:()=>ui.openPost(seedId),
    });
  }
  function show(){
    const saved=byId.get(dialog!.dataset.lastPage);
    recent=saved??entries[0];
    imprint(right!,recent,en,false,!!saved);
    const title=(recent.textContent||'').trim();
    resume.label=(saved?'续读':'近作')+' · '+(title.length>13?title.slice(0,12)+'…':title);
    resume.labelEn=(saved?'Resume':'Recent')+' · '+(title.length>28?title.slice(0,27)+'…':title);
    plant?.update(saved===seed);
  }
  show();
  dialog.addEventListener('page-unfolded',show,{signal});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)plant?.update(false);},{signal});
  return ()=>plant?.dispose();
}
