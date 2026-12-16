// Original blocks for the seven West Window leaves, the open volume
// and the ceramic pillow. 1440 × 960 units on a loose album leaf.
// The profile of every plant, bird and vessel is laid in here by hand.
// Seeds affect the fine cuts only. Text is imposed by the press.
let block='',seed;
function start(value){block='';seed=value}
const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const rnd=(a,b)=>a+(b-a)*roll();
const take=xs=>xs[Math.floor(roll()*xs.length)];
const num=y=>Math.round(y*10)/10;
const pair=(x,y)=>num(x)+' '+num(y);
const group=(attrs='')=>block+='<g '+attrs+'>';
const end=()=>block+='</g>';
function at(x,y,angle=0,sx=1,sy=sx){
  group('transform="translate('+pair(x,y)+') rotate('+angle+') scale('+sx+' '+sy+')"');
}
const path=(d,fill,stroke='none',w=1)=>block+='<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const line=(d,color=ink,w=1)=>path(d,'none',color,w);
const spot=(x,y,r,col,ry=r)=>block+='<ellipse cx="'+num(x)+'" cy="'+num(y)+'" rx="'+num(r)+'" ry="'+num(ry)+'" fill="'+col+'"/>';
const paper='#f6efd9', ink='#232c30', olive='#656f43', stone='#98957a', rouge='#b24532';
function wash(id,colours,axis='y'){
  block+='<defs><linearGradient id="'+id+'" x1="0" x2="'+(axis==='y'?0:1)+'" y1="0" y2="'+(axis==='y'?1:0)+'">'+
    colours.map((v,i)=>'<stop offset="'+i/(colours.length-1)+'" stop-color="'+v+'"/>').join('')+'</linearGradient></defs>';
  return 'url(#'+id+')';
}
function clip(name,d){
  block+='<defs><clipPath id="'+name+'"><path d="'+d+'"/></clipPath></defs>';
  group('clip-path="url(#'+name+')"');
}
function needle(x,y,x1,y1,weight,c,curve=0){
  // A tapered stroke, with a heavier belly on the outward pass.
  const dx=x1-x,dy=y1-y,len=Math.hypot(dx,dy)||1;
  const p=(u,v)=>pair(x+dx*u-dy*v/len,y+dy*u+dx*v/len);
  path('M'+p(0,0)+'Q'+p(.39,curve+weight)+' '+p(1,0)+'Q'+p(.34,curve-weight)+' '+p(0,0),c);
}
function reed(x,y,angle,s,col,stroke=ink){
  at(x,y,angle,s);
  path('M0 0Q-18-46-5-95Q6-135 1-161Q15-139 13-94Q11-58 0 0',col,stroke,1.1);
  line('M0 0Q2-34 0-64Q-2-117 7-136',stroke,1.3);
  needle(-4,-25,-5,-76,1.4,paper,3);
  needle(4,-96,3,-133,2,paper,3);
  end();
}
function flies(x,y,angle,s,c=ink) {
  at(x,y,angle,s);
  path('M-50 6Q-21-23 1 0Q23-24 54-18Q27-14 6 5L5 9L-3 8Q-15-9-50 6',c);
  end();
}
function water(y,colours,x=365,reach=311,n=110,depth=211){
  for(let i=0;i<n;i++){
    const h=rnd(0,depth),r=(1-h/depth)**.64*reach;
    const a=x+rnd(-r,r),b=a+rnd(12,128);
    needle(a,y+h,b,y+h+rnd(-2,2),rnd(1.1,4),take(colours),rnd(-1,1));
  }
}
function mist(y,x,length,colour){
  at(x,y,0,length/330,length/330);
  path('M0 0Q52-5 63-10Q73-13 44-14L29-15Q98-29 163-21Q201-14 264-14Q245-6 190-5Q183 2 218-1Q307-9 329-6Q251 10 125 8L68 5Q113 4 113 0Q75-4 0 0',colour);
  needle(16,6,81,6,1.1,colour);needle(199,-22,274,-18,1.7,colour);
  end();
}

// Plantago asiatica. Five curved veins per blade and individual
// interrupted spikes. The Monday leaf and the book share one plant.
function ovate(x,y,angle,sx,sy,colour,variation=0){
  at(x,y,angle,sx,sy);
  const d=variation%2?'M0 0Q-16-44-58-93Q-90-134-86-198Q-83-260-46-281Q-19-298 4-299Q63-289 80-244Q106-174 47-101Q27-80 12-42L3 0Z':
   'M1 1Q-16-72-59-128Q-74-147-70-162Q-91-217-44-271Q-23-294 8-301Q50-282 66-214Q80-165 44-111Q17-68 3 0Z';
  path(d,colour,ink,1.5);
  for(const side of [-1,1]){
    const w=variation%2?112:87;
    for(let i=1;i<=3;i++){
      const a=w*side*i/3;
      const vein='M0 -16C'+pair(a*.15,-96)+' '+pair(a*1.27,-163)+' '+pair(a*.61,-238)+'Q'+pair(a*.38,-281)+' 5 -296';
      line(vein,i===3?ink:'#384b32',1.95);
      at(2,-1);line(vein,'#cacf96',1.2);end();
    }
    for(let i=0;i<33;i++){
      const yy=rnd(-270,-85),m=Math.sin((-yy-50)/255*Math.PI)**.77;
      const xx=m*rnd(5,w*.5)*side;
      needle(xx,yy,xx+side*rnd(6,15),yy-rnd(6,25),rnd(.5,1.65),take([ink,'#d8daa2','#4d5b39']),side*rnd(-4,4));
    }
  }
  path('M1 3Q-7-167 7-291Q1-98 6-3Z','#efdea3','#374b35',1.4);
  end();
}
function spike(x,y,angle,size){
  at(x,y,angle,size);
  line('M0 0Q-9-162 9-334L19-467','#3e4d33',4.2);
  line('M2 0Q-6-162 11-334L22-466','#c0b984',1.4);
  for(let i=0;i<40;i++){
    if(i>=30&&roll()>.56)continue;
    const yy=-486+i*4.7,xx=20-i*.34;
    const weight=1.7+Math.sin(Math.min(1,i/36)*Math.PI)**.56*3.15;
    for(let side of [-1,1]){
      const p=xx+side*rnd(2,6);
      spot(p,yy+rnd(-2,2),weight,take([olive,ink,stone,'#905629']),weight*1.6);
      needle(p,yy+4,p+side*4,yy-3,2.4,'#f0d49e');
      if(roll()>.54){
        line('M'+pair(p,yy)+'l'+pair(side*4,-6),ink,1);
        spot(p+side*4,yy-6,1.9,take([paper,rouge,'#cca65f']));
      }
    }
  }
  end();
}
function plantain(x,y,s){
  at(x,y,0,s);
  for(let i=0;i<26;i++)needle(rnd(-114,122),rnd(-14,4),rnd(-196,186),rnd(3,15),rnd(1.4,5),take([stone,olive,ink]),rnd(-6,7));
  const blade=(a,w,h,col,alt=0)=>ovate(rnd(-6,6),rnd(-10,6),a,w,h,col,alt);
  blade(-26,.68,1.26,'#728057');
  blade(28,.72,1.15,'#879760',1);
  blade(-57,.81,.93,'#a7ac6d');
  blade(66,.67,1.01,'#667249',1);
  spike(3,1,-1,1.11);spike(-3,-8,-16,.93);spike(9,3,34,.88);
  blade(13,.57,.82,'#5d7555');
  blade(-80,.57,.90,'#b6ad62',1);
  blade(-8,.41,.82,'#bac87d');
  blade(87,.41,.68,'#8c985e',1);
  blade(-115,.35,.35,'#657751');
  blade(108,.32,.48,'#a3a553',1);
  end();
}
function moonGrass(){
  const d='M123 406C128 224 248 106 418 109C605 111 691 252 690 390C687 556 557 690 394 684C231 683 121 557 123 406Z';
  path(d,wash('even',['#20465b','#45768a','#b6c6b5','#e0daba']));
  clip('bay',d);
  for(let i=0;i<94;i++)spot(rnd(127,674),rnd(118,485),rnd(.45,1.65),take(['#adc6c2',paper,'#6c8da1']));
  spot(497,257,94,'#fbf3d3');
  mist(278,360,369,'#8fa8aa');
  mist(317,110,341,'#c9c8a8');
  ridge([[79,450],[201,431],[226,435],[305,400],[324,403],[379,351],[410,347],[453,411],[481,417],[523,404],[544,401],[613,363],[699,362]],668,'#819994','#6a8780','#b4be9f');
  ridge([[75,439],[209,461],[302,450],[410,399],[427,400],[450,439],[483,437],[522,426],[607,386],[637,405],[719,372]],710,'#496c71','#34575d','#72948a');
  mist(451,217,440,'#cad0b3');
  path('M100 466L269 482L338 490L488 484L659 457L734 462V691H86Z','#436675');
  water(497,['#bcc195','#9eb3a6','#dfd7a7'],480,186,139,171);
  islet(427,497,.72,'#284955');
  for(let i=0;i<80;i++){
    const x=rnd(390,690),h=rnd(560,678);
    needle(x,h,x+rnd(-50,90),h-rnd(55,155),rnd(2,6),take(['#344b45','#829967','#374339']),rnd(-38,38));
  }
  end();
  plantain(322,756,.99);
  for(let i=0;i<12;i++)needle(390+rnd(0,209),747+rnd(0,23),422+rnd(15,251),759+rnd(0,26),rnd(1,2.8),take([stone,olive,ink]),4);
}

const plates={plantain:moonGrass,willow,seed:seeds,duet,rouge:fragment,crow:snow,light};
export function plate(key){
  start(61+Object.keys(plates).indexOf(key)*73);
  plates[key]();
  return block;
}

// Broken silhouette, broad shadows, then shorter directional cuts.
function ridge(points,bottom,base,shade,lit,rough=4){
  let top='M'+pair(...points[0]),faces='';
  const segments=[];
  for(let i=1;i<points.length;i++){
    const [x0,y0]=points[i-1],[x1,y1]=points[i];
    const step=(x1-x0)/Math.max(1,Math.ceil((x1-x0)/6));
    const u=(y1-y0)/(x1-x0);
    for(let x=x0;x<x1-.01;x+=step){
      const h=y0+(x-x0)*u+rnd(-1,1)*rough;
      top+='L'+pair(x,h);
      segments.push([x,h,u]);
    }
    top+='L'+pair(x1,y1);
    if(u>.25&&x1-x0>14){
      const cx=x0+(x1-x0)*.32;
      faces+='M'+pair(x0,y0)+'L'+pair(x1,y1+rough)+'L'+pair(x1+rnd(0,12),y1+10)+
        'L'+pair(cx+rnd(-5,10),y1+5)+'L'+pair(cx-3,y0+8)+'Z';
    }
  }
  path(top+'V'+bottom+'H'+points[0][0]+'Z',base);
  path(faces,shade);
  for(const [x,y,u] of segments){
    if(u>.1)needle(x,y,x+rnd(1,19),y+rnd(6,19),rnd(2,6),shade,1);
    else{
      needle(x,y+2,x-rnd(5,15),y+rnd(6,17),rnd(.77,2.6),lit,rnd(-3,2));
      if(roll()>.68)spot(x-3,y+3,rnd(1,2.5),shade,rnd(1.4,4.1));
    }
  }
}
function islet(x,y,s,col){
  at(x,y,0,s);
  path('M-133 0L-81-6L-68-5L-55-11L-42-12L-19-17L-4-19L12-18L28-13L45-13L57-8L85-5L99-5L128-1Z',col);
  for(let i=0;i<62;i++){
    const x=rnd(-98,91),h=(1-Math.abs(x)/100)*(rnd(16,41)+15*Math.sin(.12*x));
    line('M'+pair(x,-2)+'v-'+num(h),col,1.2);
    for(let j=0;j<5;j++){
      const a=j*h/9;
      needle(x,-h+a,x+rnd(-11,-3),-h+a+9,6,col);
      needle(x,-h+a,x+rnd(3,10),-h+a+8,6,col);
    }
  }
  needle(-145,3,151,2,1.5,col);
  needle(-72,7,110,8,1.5,col);
  end();
}

// The fifteen-day sky. The branch comes through from beyond the margin;
// two swallows change direction over the lit edge of a bank of cloud.
function willow(){
  const d='M57 149Q379 75 697 121L724 762Q438 854 82 794Z';
  path(d,wash('mist',['#46667d','#c8a6a1','#ebad88','#fbe5b6','#c7c096']));
  clip('river',d);
  spot(557,554,71,'#fff0ba');
  mist(529,434,237,'#f4cd97');
  mist(424,269,384,'#efd2b1');
  mist(348,76,379,'#df9990');
  mist(579,372,431,'#f6dda9');
  mist(317,525,302,'#d8b9a9');
  for(let i=0;i<76;i++){
    const x=rnd(34,734),y=rnd(307,635);
    needle(x,y,x+rnd(10,158),y-rnd(0,5),rnd(.8,2.65),take(['#f8d5a8','#e09e84','#ecc398']));
  }
  ridge([[37,573],[143,575],[215,588],[294,543],[369,607],[426,571],[469,624],[562,586],[642,613],[721,529]],736,'#bd8b7d','#a27162','#e2a982',5);
  mist(608,80,410,'#fbdbab');
  ridge([[30,561],[129,608],[199,594],[304,656],[367,628],[425,648],[558,636],[586,621],[619,625],[684,600],[758,579]],758,'#857b73','#676b65','#bcb092');
  path('M0 682L785 660V920H0Z','#e4b774');
  water(680,['#fce3ae','#774937','#be8560','#e1d1a1'],364,422,180,181);
  islet(566,697,.83,'#47544b');
  // Sloping tiled eaves, one bright casement and three birds at dusk.
  path('M0 657L119 698L223 713L211 725L199 722V852H-5Z','#433d37');
  path('M49 654Q143 698 257 677Q230 694 209 731Q90 710 44 694Z','#222f36');
  line('M75 681Q179 715 227 696M73 676Q163 704 232 690M239 680L209 722','#a68e78',2.3);
  for(let i=0;i<5;i++){
    const x=101+i*15,y=728+3*i;
    path('M'+pair(x,y)+'l10 2v22l-10-2Z','#e4a75c');
    path('M'+pair(x,y+25)+'l10 2v9l-10-2Z','#f2c682');
  }
  path('M22 754L242 778L278 778L286 772Q277 803 240 806L156 921H16Z','#1b2b32');
  for(let i=0;i<9;i++)needle(72+i*19,788,105+i*19,833,2.4,'#869184',6);
  end();
  flies(453,488,-9,.72);flies(384,526,13,.45);flies(603,396,-12,.98);
  // Hanging twigs all issue from the same turning bough.
  for(let i=0;i<17;i++){
    if([3,11,12,15].includes(i))continue;
    const x=80+i*28.5,y=166-i*3+21*Math.sin(i*.24);
    const len=rnd(177,552)*(1-i*.031);
    const z=rnd(14,93),v=rnd(-56,21);
    const p=t=>[x+z*t+v*Math.sin(6*t),y+t*len];
    let d='M'+pair(x,y);
    for(let u=0;u<40;u++)d+='L'+pair(...p((u+1)/40));
    line(d,i%3?'#333730':'#5e4c37',rnd(1.1,2.7));
    const n=Math.ceil(len/22);
    for(let j=0;j<n;j++){
      const [a,b]=p(j/n);
      if(roll()<.12)continue;
      const dx=rnd(19,60)*(j%2?1:-.58)+24,h=rnd(47,98);
      const col=take(['#45503c','#203a34','#7d8846','#3a4931','#1a302e','#8d893f']);
      needle(a,b,a+dx,b+h,rnd(5,11),col,dx*.42);
      if(j%4===0)needle(a+1,b+5,a+dx-3,b+h-8,1.4,'#d5ad65',dx*.33);
    }
  }
  path('M30 92Q133 111 185 150Q242 159 330 126L347 132Q467 93 612 108L654 118Q475 106 358 151L340 147Q196 221 61 160Z','#282c29');
  path('M78 114Q149 132 198 174Q116 132 86 134L147 157L100 150Q189 222 337 147Q239 176 191 166Z','#65543a');
  for(let i=0;i<14;i++)needle(rnd(213,271),rnd(147,174),rnd(282,345),rnd(135,151),rnd(1,3),take(['#b6955e','#7d804c',ink]),7);
  line('M50 81Q132 106 211 145M317 126L340 124Q461 90 527 93M598 103L678 120','#262c26',2.5);
}

// A cotton rose from Seeds. A bloom turns from a white to a carmine
// impression, petals fall, split pods and bristled seed ride the gust.
function hibiscus(x,y,s,deep=false){
  at(x,y,-13,s,s*.91);
  const outside=deep?'#ab352f':'#d77265', inside=deep?'#ee977d':'#fff9df';
  for(let i=0;i<5;i++){
    at(3,rnd(-7,7),i*72+rnd(-5,3),rnd(.89,1.09),rnd(.94,1.04));
    const paint=wash('petal'+x+i,[inside,deep?'#dd655a':'#f7d1bb',outside,'#8b2730']);
    const edge='M0 4Q-33-9-46-19Q-80-28-110-68Q-129-93-128-133Q-129-164-104-171L-97-184Q-75-200-56-204L-39-202L-28-208L-20-204L-12-208Q24-201 53-182L51-177Q82-160 90-129L81-120Q68-101 71-86Q70-41 0 4';
    path(edge,paint,deep?'#8c322a':'#964544',2.1);
    line('M-109-156Q-69-140-28-59M-97-182Q-44-135-23-22M76-127Q32-91 3-11',outside,1.1);
    for(let j=0;j<39;j++){
      const t=rnd(-.9,.85),h=rnd(64,188)-t*t*54;
      needle(3+t*18,-16-rnd(3,53),t*123-18,-h,rnd(.9,2.6),take([inside,outside,inside,'#f5bda4']),t*17);
    }
    path('M-63-35L-47-34L-53-53L-34-44L-40-54Q-21-49-20-32L-7-53L2-29L20-56L18-40L51-54Q38-24-3 4Z','#8e2b2a');
    end();
  }
  path('M-5 12Q38 1 70-84L74-94L81-91Q64 7 5 15',inside,'#8e2b2a',2);
  for(let i=0;i<59;i++){
    const a=rnd(-1,1),t=rnd(0,1),x=61+t*14,y=-40-44*t;
    const x1=x+a*32,y1=y-rnd(4,22);
    line('M'+pair(x,y)+'L'+pair(x1,y1),paper,1.55);
    spot(x1,y1,3.4,take(['#efc257','#ea8c22','#f9d890','#85451d']),2.7);
  }
  for(let i=0;i<5;i++){
    const x=57+i*13,y=-96-rnd(2,27);
    line('M76-84L'+pair(x,y),'#fdd79d',2.4);spot(x,y,5,'#921e24');
  }
  end();
}
function cottonLeaf(x,y,a,size,col){
  at(x,y,a,size);
  const d='M-2 0L-74-9L-73-16L-118-27L-108-31L-161-57L-117-58L-122-66L-87-62L-92-72L-61-69L-106-111L-94-112L-139-164L-91-133L-94-145L-51-110L-58-133L-24-91L-39-160L-27-151L-33-183L-24-181L-17-218L-10-205L1-262L21-186L26-199L27-153L39-168L34-135L45-142L30-91L66-125L69-119L124-168L92-121L105-125L60-73L162-98L126-68L131-63L77-41L94-38L34-27L10-8Z';
  path(d,col,'#2f4034',2.1);
  for(const [x1,y1] of [[-142,-54],[-119,-144],[1,-238],[111,-153],[146,-88]]){
    needle(0,1,x1,y1,6,'#c7bf7a',2);
    line('M3 0L'+pair(x1+2,y1),'#354935',1.7);
    for(let j=1;j<12;j++){
      const t=j/14;
      const xx=x1*t,yy=y1*t;
      const d=rnd(9,26)*(j%2?1:-1);
      needle(xx,yy,xx+.091*x1-d*y1/195,yy+.086*y1+d*x1/184,rnd(1,2.2),take(['#b6b874','#2f4235']),rnd(-4,3));
    }
  }
  end();
}
function kernel(x,y,a,s){
  at(x,y,a,s);
  for(let j=1;j<19;j++){
    const t=j/19*Math.PI;
    needle(-Math.cos(t)*9,-Math.sin(t)*7,-Math.cos(t)*17,-Math.sin(t)*18,1,'#655136',-3);
  }
  path('M-10 1C-10-9-5-12 0-11C12-11 14 6 7 7Q4 8-2 4L-5 6Q-10 7-10 1','#503426');
  spot(4,-6,2.8,'#c89955');end();
}
function seeds(){
  const shadow='#57684b';
  path('M141 864Q193 789 198 670Q201 584 294 477L360 360L367 366L305 481Q217 581 212 673Q204 801 161 865Z','#6b5339',ink,2.5);
  for(let j=0;j<6;j++)
    line('M'+pair(143+3*j,rnd(828,855))+'Q'+pair(192+3*j,784)+' '+pair(197+3*j,650),take([stone,'#bb935b',ink]),rnd(.9,2.3));
  line('M200 693Q169 566 191 500M212 631Q353 614 423 660M218 604Q149 513 137 455M275 510Q362 418 541 435M273 497Q234 484 185 379',shadow,7.4);
  cottonLeaf(244,569,-44,.94,'#748450');
  cottonLeaf(198,624,-137,.54,'#45654f');
  cottonLeaf(391,436,63,.98,'#3b6854');
  cottonLeaf(349,654,149,.91,'#405f4f');
  cottonLeaf(285,643,105,.69,'#92924f');
  // The corolla was shed from this dry calyx.
  at(524,437,57,.9);
  for(let i=0;i<8;i++)reed(0,2,-80+i*22,.32+rnd(0,.22),take([olive,shadow,'#9a833e']));
  for(let i=0;i<5;i++){
    const p=rnd(-9,9);
    at(p,0,-58+i*28,.76);
    path('M0 0Q-47-39-24-96Q-20-81-3-76Q27-63 20-19L7-2Z','#b49151','#563921',2.6);
    path('M-24-96Q-10-40 9-26L0-17Q-21-30-24-96','#503f2f');
    for(let j=0;j<5;j++)kernel(-14+j*4,-65+j*7,rnd(0,33),.43);
    end();
  }
  end();
  line('M201 652Q193 757 117 787','#5a623e',4.8);
  hibiscus(419,653,.70,true);
  hibiscus(294,351,1.045);
  for(const [x,y,a,s] of [[584,345,-42,1.04],[597,319,67,.68],[638,264,150,.92],[661,249,-5,.72],[727,163,148,.68],[543,336,112,.72]])kernel(x,y,a,s);
  for(const [x,y,a] of [[635,347,54],[601,223,79],[673,112,11]]){
    at(x,y,a);
    path('M0 13Q-47-38-19-67Q-8-51 19-64Q44-41 0 13','#d57d66','#793f2e',1.7);
    needle(0,4,-5,-56,4,'#f8ceb1',-9);
    end();
  }
  for(let i=0;i<7;i++)needle(449+rnd(0,71),rnd(352,373),rnd(586,728),rnd(84,230),rnd(.7,1.26),'#b69769',rnd(32,100));
}

// Two lines crossing in the air. The forked tails and the repeated
// low skips across the water carry the counterpoint of Two Poems.
function swallow(x,y,angle,s,reverse){
  at(x,y,angle,reverse?-s:s,s);
  const blue='#254157',black='#182734';
  path('M-21-19Q-71-101-129-103Q-210-127-278-178Q-269-138-191-93Q-242-109-264-127Q-213-74-130-53Q-193-59-231-83Q-214-55-149-36L-175-38Q-145-10-53 3Z',blue,black,3);
  for(let i=0;i<12;i++){
    const a=i/12;
    needle(-72,-33-a*24,-185-68*a,-29-125*a,3.5,take(['#829294','#121d23','#68818a']),-13);
  }
  path('M-89-19Q-167-26-271-81Q-254-55-149-3Q-203 14-296 17Q-203 45-81 10Z',black,ink,1);
  needle(-129,-11,-211,-44,6,'#faf2ce');needle(-128,0,-222,24,7,paper);
  path('M-129-16Q-73-52-4-44Q11-73 54-57L78-35L69-21Q63 4 29 26Q-24 56-99 10L-134 7Z',black,ink,1.3);
  path('M-112 3Q-78 1-56-6Q-1 33 42 13L29 27Q-12 54-94 11L-121 10Z','#fff8dd',ink,1.3);
  path('M-28-1Q21-6 29-32Q55-60 74-37L58-29L64-14L36 5Q18 8-28-1','#a8422f');
  path('M36-39Q56-53 67-41L48-33Z','#d2683d');
  path('M52-31Q69-40 101-34L66-24Z',black);
  needle(70,-32,92,-34,2,paper);
  spot(38,-35,7,paper,6);spot(39,-35,6,'#111719');spot(42,-38,2.4,paper);
  // The near wing has a strong, single leading edge and separate primaries.
  path('M-54 0Q-79 16-104 55L-148 126L-236 188Q-223 191-191 180L-209 194Q-182 193-153 173L-166 190Q-140 185-108 152L-119 171Q-73 141-48 108L-54 126Q-24 102-7 65L-9 86Q19 55 14 16Q-2-13-54 0',blue,black,3);
  for(let i=0;i<17;i++){
    const t=i/16;
    needle(-8-40*t,15+7*t,-9-202*t,68+119*t,rnd(3,7),take([black,'#698a99','#3e5b71']),rnd(-28,-10));
  }
  for(let i=0;i<50;i++){
    const a=rnd(-52,2),b=rnd(20,60);
    needle(a,b,a-rnd(2,17),b+rnd(12,23),2.5,roll()<.22?paper:'#658a99',-4);
  }
  for(let i=0;i<37;i++){
    const x=rnd(-84,2);
    needle(x,15+rnd(-4,5),x-11,3,2,take([ink,stone,'#9f755a']));
  }
  end();
}
function duet(){
  const blue='#43757e',clear='#84abb0';
  path('M90 712Q411 840 696 617Q629 743 505 778Q619 786 719 727Q661 792 431 847L298 822Q134 796 90 712Z','#bfc8a6');
  path('M368 730Q623 693 663 620Q642 683 541 706L605 707Z','#70999c');
  for(let j=0;j<5;j++){
    const x=137+j*49,y=344+j*26;
    const d='M'+pair(x,y)+'Q'+pair(368,385+j*37)+' '+pair(696,157+j*38);
    line(d,j<3?'#6da1a7':'#d2a357',rnd(.78,1.65));
  }
  for(let i=0;i<38;i++){
    const x=rnd(211,730),y=rnd(691,768);
    needle(x,y,x-rnd(22,142),y+rnd(4,43),rnd(.75,3),take([clear,olive,blue]),rnd(-22,4));
  }
  for(let i=0;i<4;i++) {
    const y=742+i*13;
    line('M'+pair(286-37*i,y+13)+
      'c-53-10-31-24 71-32M'+pair(419+32*i,y-30)+'c79 5 66 29-80 30',blue,2.6-i*.29);
  }
  for(let i=0;i<14;i++){
    spot(rnd(254,394),rnd(645,713),rnd(1.5,4),blue);
  }
  for(let i=0;i<9;i++){
    const x=125+rnd(-26,41);
    reed(x,748+rnd(0,22),rnd(-17,42),rnd(1,2.1),take([olive,'#556e57','#acb676']));
  }
  swallow(309,219,-1,.84,false);
  swallow(431,576,-19,.92,true);
}

// A pot of rouge is tilted just enough for its colour to touch
// the sky. The clouds carry the three lines of A Fragment.
function fragment(){
  const c='#9c453b';
  const d='M145 597C-6 348 300 208 541 158L644 108Q664 173 590 221Q733 195 744 106Q742 303 522 388Q681 345 706 280Q619 430 428 467Q257 522 241 622Z';
  path(d,wash('sunset',['#6a7083','#b97c7e','#d56c59','#e5ab77','#f9dc9d']));
  clip('dye',d);
  spot(530,293,73,'#ffebc3');
  for(let i=0;i<5;i++){
    const x=rnd(119,356),y=317+i*44;
    mist(y,x,rnd(268,462),take(['#e2a788','#ffd9a4','#c46c5e','#e17958']));
  }
  for(let i=0;i<84;i++){
    const x=rnd(34,742),y=rnd(125,521);
    needle(x,y,x+rnd(20,190),y-rnd(5,96),rnd(1.5,5.4),take(['#ffc98a','#efd2ab','#a9514a','#eda678']),rnd(-24,4));
  }
  for(let i=0;i<39;i++)needle(222,652,rnd(103,605),rnd(244,465),rnd(1.1,3.2),take(['#9b4647','#f6af6a',paper]),rnd(-196,6));
  end();
  // Separate long cuts in the direction of the high clouds.
  line('M93 471Q47 270 529 124M86 432Q102 321 279 233M387 502Q562 489 652 376M524 517Q657 448 694 371',c,1.1);
  flies(369,203,-8,.43);flies(326,222,10,.29);flies(292,204,-19,.31);
  at(268,643,-13);
  spot(12,93,166,'#9c8061',24);
  path('M-172-1C-164 53-121 78-111 89L-108 104Q-52 133 112 105L112 88Q168 51 171-2Z',wash('ware',['#6e9b89','#c4d9bb','#ebddb2','#659684','#476e6c'],'x'),'#293c35',3);
  line('M-108 84Q-33 112 115 82M-138 64Q-51 102 137 63','#374e41',2.6);
  for(let i=0;i<14;i++){
    const x=-145+i*21;
    needle(x,22,x*.84,75-x*x*.0007,3,'#516f56',-x*.06);
  }
  spot(0,-7,174,ink,47);spot(0,-9,171,'#d9debc',46);spot(0,-8,158,'#5c6552',37);
  spot(0,-5,154,'#722623',33);
  spot(1,3,145,'#bc4035',24);
  path('M-121-4Q-18-34 78 0Q-38-11-92 4Z','#f17c5c');
  for(let i=0;i<46;i++)spot(rnd(-106,103),rnd(-12,16),rnd(.8,2.2),take(['#d58b5e','#f9854c','#96382c']));
  path('M-78 1Q-117-26-137-100L-117-122Q-102-42-69-29L-77-54Q-35-11-7-2Z',wash('smear',['#eda774','#cf4c36','#ac3529']));
  end();
  at(535,693,31);
  path('M-146-27L-158-6Q-151 94-2 99Q129 96 159 8L146-31Z','#698678',ink,3);
  spot(0,-11,158,ink,99);spot(0,-15,155,'#c6ce9d',96);
  spot(0,-14,147,'#67794c',91);spot(0,-15,145,'#e0dbb2',89);
  spot(0,-17,132,'#759479',82);spot(0,-19,129,'#cad8af',79);
  for(let i=0;i<7;i++){
    at(0,-20,i*360/7,1.02,.76);
    path('M-4-7Q-83-98-19-91Q-6-94 2-79Q44-88 12-37L4-8','#7ba593','#385749',1.7);
    needle(1,-12,-20,-77,6,'#eae8ba',-3);end();
  }
  spot(0,-20,15,'#63816a',10);spot(-4,-22,9,'#fef0b8',6);
  end();
}

// The snow-bound twig. Bend the wood where the feet meet it. Retain a
// broad wedge of bare paper at the right for the bird's questioning gaze.
function snow(){
  const charcoal='#202831',dark='#131e28';
  const blue='#526978',white='#fffdf0';
  const d='M85 506C65 328 150 138 376 107C576 77 713 215 702 474Q700 722 488 765C218 837 99 645 85 506Z';
  path(d,wash('winter',['#577484','#a2b7bd','#e4e4d2']));
  clip('storm',d);
  ridge([[66,486],[122,459],[160,408],[274,354],[306,279],[369,346],[414,353],[495,266],[532,264],[567,220],[592,245],[614,244],[689,322],[744,363]],595,'#bbcbd0','#8fa5ab','#f2f0e3',6);
  path('M404 363L530 259L566 213L616 247L642 276L622 263L619 279L602 260L594 291L583 260L556 249L536 287L523 279L483 326L497 290Z',white);
  mist(354,342,389,'#e3e4d6');
  ridge([[47,520],[158,373],[212,401],[266,501],[378,397],[516,480],[606,413],[630,408],[704,359]],836,'#778f95','#556e7c','#b0c9c6',4);
  mist(490,331,426,'#d6dcce');
  mist(517,364,308,'#e7ebe0');
  for(let i=0;i<30;i++){
    const x=rnd(99,712),y=rnd(490,866);
    const bias=(x<322?-.34:.42);
    line('M'+pair(x,y+80)+'l'+pair(bias*48,-223),'#61717a',2.4);
    for(let j=1;j<14;j++){
      const h=y-158+j*12;
      const p=x+bias*44*(1-j/17);
      for(const k of [-1,1])needle(p,h,p+k*j*3,h+j*2+7,rnd(4,12),take(['#c2cfd0','#74949a',white]),4*k);
    }
  }
  for(let i=0;i<265;i++)spot(rnd(87,707),rnd(93,733),rnd(.62,3.5),take([white,white,'#d5dddc']));
  end();
  // A twig forks below the snow. Leave a thinner tip beyond the toes.
  path('M32 824Q123 728 158 723Q188 680 269 679Q290 673 358 651L407 647Q430 647 500 634L614 588L736 570L608 599L488 647L353 666L286 692L209 702L145 750L54 868Z','#463e38',charcoal,2.5);
  path('M66 809L88 757L116 752L143 712L180 708L205 677L269 661Q303 664 357 638Q405 634 474 630L571 594L589 595L512 633Q411 650 349 655L276 682Q185 690 162 729Q125 729 66 809',white,'#aab4b0',1.4);
  for(let i=0;i<30;i++)needle(98+rnd(-30,12),799+rnd(-27,23),rnd(162,227),rnd(699,712),rnd(.95,2.8),take(['#938466',ink,'#e7e1c9']),-15);
  line('M539 617Q612 556 655 537L682 485M604 567L647 506M694 575Q644 619 637 689L588 745M636 690L626 738',ink,3.5);
  for(const [x,y,a] of [[678,495,13],[659,519,30],[628,532,-36],[606,730,219],[638,675,159],[650,603,-22]]){
    at(x,y,a);
    path('M0 3Q-16-6-2-32Q11-13 0 3','#7f4f31',ink,2);
    needle(0,1,0,-26,2.4,'#f5d293');end();
  }
  // One foot sunk deeper than the other; all claws meet the branch.
  for(const [x,y] of [[386,650],[457,641]]){
    at(x,y);
    path('M-32-118L-4-113L-20-72L7-16L26-11L41-6L43 11L26 1L4-5L-19-1L-28 5L-16-15L-2-16L-30-66Z',dark);
    line('M4-10Q20-17 28-7L31 7M4-9Q17-5 12 9M-9-21L-24-65',charcoal,5.6);
    for(let i=0;i<6;i++)needle(-19+i*3,-58+i*6,-13+i*3,-61+i*6,1.8,'#abb9bc');
    end();
  }
  path('M326 408Q214 447 54 532L92 531L66 548L122 543L98 559Q178 563 305 529L380 477Z',dark);
  for(let i=0;i<7;i++)needle(92+rnd(0,30),522+5*i,289,444+8*i,3.5,blue,-2);
  path('M228 464Q258 355 402 311Q406 237 466 211Q543 190 578 259L572 308L544 335Q552 407 525 475Q494 538 431 550L429 570L403 545L398 558L341 529L279 519L212 517Z',charcoal,dark,4);
  path('M402 318Q422 233 497 228Q530 226 579 261L536 283Q470 268 450 361Z','#344a58');
  path('M475 292Q505 308 560 265L574 322L549 351L533 407L502 433L505 391L473 415Z',dark);
  path('M544 281Q599 241 670 294Q629 289 565 326L544 318L592 296L548 302Z',dark);
  path('M568 278Q594 258 644 286L603 275Z','#7b8683');
  line('M564 301L604 295L648 289M561 313L592 301','#6d838e',1.8);
  path('M494 277Q514 256 535 276Q525 303 494 277','#a3a38a');
  spot(516,277,15,dark);spot(519,274,11,'#1d1e1d');spot(520,271,4.1,white);
  for(let i=0;i<79;i++){
    const x=rnd(458,526),y=rnd(348,473);
    needle(x,y,x-17,y+24,rnd(1,5),take([dark,blue,'#344553']),9);
  }
  // Two overlapping rows of coverts, then the long, worn primaries.
  path('M433 343Q483 399 424 437L346 510Q286 529 220 504L138 499L243 430Q294 312 408 324Z','#293948',dark,3);
  for(let i=0;i<8;i++){
    const d='M'+pair(349+10*i,361+7*i)+'Q'+pair(316,443+6*i)+' '+pair(120+i*18,493+4*i)+
      'Q'+pair(207+i*17,433+4*i)+' '+pair(286+i*12,380+7*i)+'Z';
    path(d,take([dark,'#192830',charcoal]),blue,1.4);
    needle(154+i*18,479+i*4,314+i*12,384+7*i,1.7,blue,22);
  }
  for(let row=0;row<3;row++){
    for(let i=0;i<8-row;i++){
      const x=359+i*17-row*18-i*i*.55,y=334+row*27+i*7;
      path('M'+pair(x,y)+'q-42 19-56 48q21-3 75-23Z',take(['#3a4a54','#34434a','#253540']));
      needle(x-45,y+43,x+7,y+21,rnd(1.1,3.1),blue,1.8);
    }
  }
  for(let i=0;i<36;i++){
    const x=rnd(275,395),y=349+(399-x)*.44+rnd(-4,25);
    needle(x,y,x-rnd(9,32),y+21,rnd(1.6,4),take([dark,blue,'#9aaca9']),7);
  }
  for(let i=0;i<31;i++){
    const x=rnd(463,534),y=214+Math.abs(x-498)*.26+rnd(-2,8);
    needle(x,y,x-14,y+9,2.6,take([blue,'#9fadbd']));
  }
  for(let i=0;i<17;i++)spot(rnd(125,648),rnd(98,606),rnd(1.7,4.5),white);
}

function light(){
  // The competition of little lights barely reaches the window. A broad
  // reflection of the moon runs almost to the lower sill.
  const d='M67 313L251 115L522 110L708 301L709 617L529 805L251 807L66 626Z';
  const glazing='#3c3632',light='#e3a158',golden='#ffde89';
  path(d,wash('heavens',['#112b3b','#295871','#d39d72']));
  clip('lake',d);
  for(let i=0;i<82;i++)spot(rnd(68,701),rnd(109,414),rnd(.55,1.6),take(['#c2d3c2',light,'#47697a']));
  spot(391,264,87,'#fceab4');
  mist(296,394,335,'#c7b98b');
  mist(394,178,343,'#d49e61');
  mist(361,15,286,'#c88d65');
  for(let i=0;i<18;i++){
    const x=rnd(53,756),y=rnd(308,405);
    needle(x,y,x+rnd(21,152),y-3,rnd(.74,2.2),take([light,'#8e7971','#749095']));
  }
  ridge([[32,457],[97,431],[203,369],[211,402],[228,392],[304,443],[361,441],[418,396],[484,467],[563,439],[619,402],[756,427]],551,'#597075','#37556a','#789591');
  ridge([[37,393],[242,473],[320,441],[381,474],[511,470],[604,448],[747,395]],557,'#214251','#223441','#527477');
  islet(442,515,1.7,'#213239');
  path('M38 513L747 509L739 843L32 831Z',wash('reflection',['#52737a','#284f5e','#243b4a']));
  for(let i=0;i<195;i++){
    const x=rnd(51,739),y=rnd(511,774);
    needle(x,y,x+rnd(9,95),y+rnd(-1,3),rnd(.8,3.4),take(['#9da994','#597377','#314d53','#142f3c']));
  }
  for(let j=0;j<60;j++){
    const x=rnd(99,654);
    spot(x,rnd(490,506),rnd(1.7,4.5),take([light,golden,'#c0643e']));
    for(let i=0;i<7;i++)needle(x+rnd(-6,7),522+i*4,x+rnd(2,11),522+i*4,2.4,take([golden,'#ee8551','#a85033']));
  }
  for(let j=0;j<127;j++){
    const y=rnd(508,803),x=388+rnd(-1,1)*(y-470)*.33;
    needle(x,y,x+Math.sin(j)*rnd(19,73),y+1.6,rnd(1.8,4.4),take([light,golden,'#ebc282','#fbf0cc']));
  }
  // Pier parapet, one lit paper lamp; two far silhouettes in mid-step.
  path('M52 670Q172 560 365 584L368 709L334 707L325 627L294 634L297 719H263Q258 551 85 739Z','#1c2b2d');
  line('M61 636Q187 550 362 566','#2d2f2e',7);
  line('M61 633Q187 547 362 563','#c67d43',2.8);
  for(let i=0;i<7;i++){
    const x=126+36*i,y=567+Math.max(0,300-x)**2*.001;
    line('M'+pair(x,y-4)+'v39','#332e26',6);spot(x,y-7,5,'#282425');
  }
  path('M342 595L363 592V709L344 711Z','#314044');
  line('M350 548L358 594M340 581L340 623','#231f21',8);
  spot(350,546,6,'#171a1b');
  for(let j=0;j<7;j++)needle(309,708+j*4,385,707+j*5,2.5,take([light,'#466977','#192e35']));
  at(221,582);
  for(let i=0;i<2;i++){
    at(i*39,-5-i*7,i?-8:4,.91,i?.92:.84);
    path('M-12-21L-9-68Q1-81 10-72L17-27L24-4L16 0L5-22L-2 0L-13-1L-9-22Z','#182228');
    spot(0,-81,10,'#131e25',11);
    needle(11,-63,12,-34,3,light);
    end();
  }end();
  path('M30 731Q164 690 309 732L263 820H25Z','#172c37');
  line('M95 443L130 687M85 455L184 449','#2b2523',7);
  line('M160 450V465M160 512V537','#e6a25b',2.9);
  spot(161,489,18,light,25);spot(161,489,12,golden,25);
  for(let j=0;j<=3;j++)line('M144 '+(471+j*12)+'h33','#884b33',1.9);
  end();
  // Lattice stops short of the view.
  line(d,glazing,13);
  at(389,462,0,1.064);at(-389,-462);line(d,'#874e33',4);end();end();
  at(389,462,0,1.033);at(-389,-462);line(d,'#a17c4f',7);end();end();
  for(const side of [-1,1]){
    at(387,466,0,side,1);at(-387,-466);
    line('M66 348H281V115M146 349V264H283M145 264H111M214 267V168M68 433H102V351M281 154H334V113',glazing,8);
    line('M69 347H280V118M147 349V265H279','#cd9459',1.1);
    end();end();
  }
}

// Surface sampler. The face of the eight-sided pillow is concave in
// the model; this cut only carries the brushwork on its white slip.
// The broad curling strokes turn at the corners of the ceramic body.
export function glaze(){
  start(117);
  const black='#2e211e',umber='#563d30';
  path('M0 0H1024V1024H0Z','#eadab4');
  path('M1 77L124 1H443L565 80L565 314L446 395H119L0 312Z','#f8e8c4');
  for(let k=0;k<3;k++){
    const d=16+12*k;
    const edge=[[d,87+d*.43],[125+d*.49,d],[442-d*.49,d],[566-d,86+d*.43],[566-d,311-d*.43],[440-d*.55,396-d],[123+d*.44,396-d],[d,309-d*.47]];
    line('M'+edge.map(p=>pair(...p)).join('L')+'Z',k===0?umber:black,[2.8,9,2.5][k]);
  }
  path('M144 321L158 321L213 271L224 270L233 258L224 259L276 191L286 191L299 169L290 169L328 96L315 111L275 169L263 176L270 178L217 251L211 248L203 258L208 262Z',black);
  line('M211 267L274 194M238 234Q248 213 259 198M151 324Q158 308 204 269',umber,1.8);
  line('M221 256Q286 223 326 224T468 195M279 176Q321 151 374 149L482 162M265 186Q214 143 139 166M214 257Q160 213 94 227M311 217L388 259L434 258',black,3.7);
  for(const [x,y,a,b,t,h] of [[300,155,433,78,11,-27],[315,155,471,104,15,-25],
    [351,149,498,187,12,-24],[358,150,468,210,15,12],[269,183,130,101,16,8],
    [225,162,111,199,11,26],[223,159,183,75,12,-26],[215,176,69,156,9,-13],
    [214,244,88,290,17,26],[172,235,123,178,12,28],[231,252,180,114,18,-27],
    [259,236,315,331,16,23],[306,224,423,328,14,23],[338,227,467,277,14,19],
    [352,221,499,224,11,-24],[314,220,412,178,7,-21],[312,149,344,78,9,-12],
    [307,228,284,305,11,-18],[241,248,206,322,14,12],[252,249,251,344,11,-18]]){
    needle(x,y,a,b,t,black,h);
    if(roll()<.5)needle(x,y+1,a,b+2,2,umber,h-7);
  }
  for(let i=0;i<92;i++){
    const x=rnd(596,1006),y=rnd(19,146);
    spot(x,y,rnd(.4,1.37),'#c8ac84');
  }
  for(let i=0;i<2;i++){
    at(600+i*205,17,0,1,i?-1:1);
    if(i)at(0,-124);
    path('M0 69C25-7 131-24 113 56C106 94 52 93 54 63Q55 34 83 48Q71 33 59 40C31 37 54 112 97 88Q139 71 148 26Q153 15 178 18Q190 27 164 40Q155 48 129 92Q102 132 53 103Q13 61 57 27Q112 6 102 58C129 19 66-5 28 51L0 81Z',black);
    needle(8,100,48,73,16,black,-20);
    needle(112,115,197,40,19,umber,-13);
    needle(150,112,201,55,17,black,-15);
    if(i)end();end();
  }
  line('M586 11H1012M587 153H1012',black,6);
  line('M586 19H1012M587 146H1012',umber,2);
  // Sewn blue linen cover, 216 × 342 units.
  path('M765 193H981V535H765Z','#143548');
  for(let i=0;i<350;i++){
    const x=rnd(764,979),y=rnd(194,531);
    needle(x,194,x+rnd(-4,4),531,rnd(.41,1.4),take(['#254658','#21354b','#2b4d5b']));
    needle(766,y,979,y+1,rnd(.48,1.5),take(['#173443','#204552']));
  }
  path('M782 210H843V388H782Z','#f8e6bf',umber,2.4);
  line('M786 215H839V382H786Z','#9e6f43',1.2);
  line('M953 196V531','#112437',2.2);
  line('M955 196V531','#adb192',.85);
  // Two interior leaves, 684 × 504, on unsigned cream paper.
  path('M17 491H701V995H17Z',wash('book',['#f3e7c8','#fbf0d5','#f7edcc','#d9bd8d','#a28563','#e9ce9f','#f9eacf','#f7eed8','#e9daba'],'x'));
  path('M156 493H324L344 494V994H161Z','#f8edcf');
  path('M361 491H701V995H361Z',wash('right',['#b99a6d','#f6e5c1','#f7ebcf','#f5e9cb','#e6d0a5'],'x'));
  path('M326 491H357V994H326Z',wash('inner',['#f9edce','#d2b68e','#9f7c59'],'x'));
  for(const x of [51,386]){
    line('M'+x+' 543h278v391h-278Z',umber,3.5);
    line('M'+(x+6)+' 550h266v377h-266Z',umber,1.5);
  }
  plantain(187,848,.421);
  return block;
}
