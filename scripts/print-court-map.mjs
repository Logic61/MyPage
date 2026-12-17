#!/usr/bin/env node
/**
 * Print an oblique woodcut from the walkable courtyard's measurements.
 * The coordinates stay in metres. Height is folded into the roofs, rock
 * faces and rails, leaving the ground plane free for a live compass.
 * Run "npm run world:map" after changes to the garden plan.
 */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { CHESS_PATH, CHESS_PAVILION as chess, COURT_OUTLINE, EAST_BRIDGE, HALL_STEPS, LANTERN_HOUSE as house,
  RIDGE, SUN_DAIS as dial, TEA_PAVILION as tea, WING } from '../src/scripts/mountain-world/hall-terrace.ts';
import { COURTYARD_POOL as pond, FORECOURT_PLANTER } from '../src/scripts/mountain-world/water-court.ts';
import { atlasBox, depth } from '../src/data/map-scale.ts';

const ink='#22383b', mineral='#52787a', stone='#b8baa2', pale='#e1dfc7', brown='#805438',
  dark='#382e26', paper='#fffaef', brass='#dda85f', vermilion='#bc4d2b', slate='#2c424a';
let seed=13479;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const range=(a,b)=>a+rand()*(b-a);
const pick=items=>items[Math.floor(rand()*items.length)];
const n=v=>Math.round(v*1000)/1000;
const p=(x,y)=>n(x)+' '+n(y);
const pts=points=>points.map(([x,y])=>p(x,y)).join(' ');
const content=[];
function path(d,fill='none',stroke=ink,w=.07,opacity=1){
  content.push(`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-opacity="${opacity}" fill-opacity="${opacity}"/>`);
}
function patch(points,fill,stroke=ink,w=.07,opacity=1){
  path('M'+pts(points)+'Z',fill,stroke,w,opacity);
}
function line(points,color=ink,w=.055,opacity=1){
  path('M'+pts(points),'none',color,w,opacity);
}
function stroke(x,y,x2,y2,color=ink,w=.055,opacity=1){
  line([[x,y],[x2,y2]],color,w,opacity);
}
function oval(x,y,w,h,fill,stroke=ink,sw=.065,opacity=1){
  content.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(w)}" ry="${n(h)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-opacity="${opacity}" fill-opacity="${opacity}"/>`);
}
function tile(x,y,w,h,fill,stroke=ink,sw=.075,opacity=1){
  patch([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],fill,stroke,sw,opacity);
}
function group(x,y,block,scaleX=1,scaleY=scaleX,opacity=1){
  content.push(`<g transform="translate(${p(x,y)})scale(${p(scaleX,scaleY)})" opacity="${opacity}">`);
  block();content.push('</g>');
}
function bough(x,y,r,c){
  let needles=[];
  const count=Math.round(17+r*8);
  for(let i=0;i<count;i++){
    const a=2*Math.PI*i/count, l=range(.56,1.23)*r;
    needles.push([x+l*Math.cos(a),y+l*.48*Math.sin(a)]);
  }
  patch(needles,c,ink,.04);
  for(let i=0;i<9;i++){
    const a=i*.31+3.38,l=r*range(.61,.98);
    stroke(x+Math.cos(a)*l*.57,y+Math.sin(a)*l*.2,x+Math.cos(a)*l,y+Math.sin(a)*l*.47,paper,.033,.54);
  }
}
function pine(x,y,size=1,red=false,side=1){
  group(x,y,()=>{
    const c=red?['#a03926','#c65832','#c97937']:['#204546','#315d56','#48816c'];
    patch([[-.18,0],[.07,-.62],[.26,-1.43],[-.23,-2.21],[.15,-3.4],[.26,-3.44],
      [-.06,-2.21],[.44,-1.45],[.25,-.56],[.14,-.06],[.46,.1],[.07,.05],[-.57,.14]],brown,dark,.075);
    line([[-.06,-.2],[.31,-1.36],[-.14,-2.18]],brass,.038);
    for(const [sx,sy,ex,ey,r] of [[.21,-.81,-1.37,-1.71,.72],[.21,-1.14,1.23,-2.02,.81],
      [-.06,-2.22,-.91,-2.56,.75],[-.09,-2.22,.72,-3.04,.64],[.1,-2.9,-.05,-3.65,.81]]){
      const bx=sx+(ex-sx)*.52;
      patch([[sx,sy],[bx,ey+.49],[ex,ey],[bx,ey+.35],[sx,sy-.17]],ink,dark,.026);
      bough(ex,ey,r,c[0]);
      bough(ex+r*.43,ey-.12,r*.68,c[1]);bough(ex-r*.32,ey-.24,r*.7,c[2]);
    }
  },size*side,size);
}
function stoneFace(x,y,width,length,color,opacity=1){
  group(x,y,()=>{
    const dx=range(-.36,.3)*width;
    const end=dx+range(-.18,.18)*width;
    patch([[0,.1],[.25*width,-.35],[.72*width,-.19],[width,.04],[width*.87+dx,length*.47],
      [width*.64+end,length*.85],[width*.23+end,length],[.12*width+end,length*.74],[dx,length*.34]],color,ink,.055);
    patch([[width*.46,-.08],[width*.96,.06],[width*.75+dx,length*.42],[width*.32+end,length*.89],
      [width*.33+dx,length*.58],[width*.54+dx,length*.42]],ink,'none',0,.54);
    for(let i=0;i<14;i++){
      const a=range(.11,.89),turn=range(.12,.3),run=range(.4,.84);
      const strokes=[[width*a,range(-.08,.11)],[dx*.57+(a+.03)*width,length*turn],
        [dx+(a-.03)*width,length*.37],[end+(a*.51+.11)*width,length*run]];
      line(strokes,i%5?ink:paper,range(.025,.079),range(.35,.8));
    }
  },1,1,opacity);
}
// Broken vertical strokes separate the cliff wall from horizontal banks of vapour.
function cliff(x,y,half,ry,height){
  group(x,y,()=>{
    patch([[-half,0],[-.8*half,.5*height],[-.61*half,.72*height],[.07*half,ry+.97*height],
      [.63*half,ry+.54*height],[.97*half,.32*height],[half,.18]],mineral,ink,.07);
    for(let i=0;i<31;i++){
      const f=i/30,a=f*Math.PI,dx=-Math.cos(a)*half;
      const spread=Math.sin(a);
      stoneFace(dx-.096*half,Math.sin(a)*ry-range(.35,1.1),range(.09,.24)*half,
        height*(.325+.8*spread)*range(.71,1.13),pick([mineral,'#7c9188',stone,'#3d6062']),1);
    }
    oval(0,0,half,ry,pale,ink,.12);
    oval(0,.06,half-.21,ry-.15,'none',mineral,.06);
  });
}
function cloud(x,y,size,opacity=1){
  group(x,y,()=>{
    const d='M-6 .17 Q-4 .14 -3 -.01 C-3 -1 -1.88 -.82 -1.31 -.84 Q-.58 -2.09 .83 -1.27 C1.7 -1.39 2.6 -.78 2.64 -.53 Q3.73 -.64 4.33 -.07 L6.8 .09 Q4.4 .27 2.34 .23 Q1.12 .68 -.83 .39 Q-3.41 .66 -6 .17Z';
    path(d,paper,mineral,.046);
    path('M-4.31 .08 C-1.6 .17 -.21 -.63 .92 -.13 Q1.55 .26 2.7 -.06 M-1 -.71 C-.62 -1.16 .37 -1.41 .56 -.84 Q.68 -.42 .13 -.41','none',mineral,.036,.62);
    stroke(-5.92,.64,-1.03,.65,mineral,.036,.63);stroke(1.4,.58,4.3,.51,mineral,.06,.57);
  },size*(x<0?-.92:1),size*(.89+.21*Math.sin(x+y)),opacity);
}
function peak(x,y,w,h,opacity){
  group(x,y,()=>{
    const points=[];
    for(let i=0;i<=68;i++){
      const u=(i-34)/34,s=Math.abs(u),spur=Math.sin(u*21+x)*Math.cos(u*7+y);
      const l=h*(1-s**1.07)*(.79+.14*spur+.063*Math.sin(u*52)+range(-.022,.069));
      points.push([w*u-.1*l,-l]);
    }
    patch(points,pale,mineral,.06);
    for(const [x,v] of points.slice(1,-1)){
      for(let i=0;i<2;i++){
        const dx=range(.046,.26)*w;
        line([[x,v],[x+dx*.38,v*.79],[x+dx*.49,v*.58],[x+dx,v*range(.14,.47)]],mineral,.065,.75);
      }
    }
  },1,1,opacity);
}

// A low ridge with two tapering hips. The fan of cuts follows the tiles
// from the ridge to the turned-up eave instead of crossing the roof.
function roof(half,high,edge=0,colour=slate) {
  const foot=d=>edge-.66*Math.abs(d)**5;
  const peak=d=>edge-high-.34*Math.abs(d)**7;
  const run=half*.63;
  const outline=top=>Array.from({length:25},(_,i)=>{
    const u=i/12-1;
    return [(top?run:half)*u,top?peak(u):foot(u)];
  });
  patch(outline(true).concat(outline(false).reverse()),colour,ink,.15);
  const count=Math.round(half*5);
  for(let i=-count;i<=count;i++){
    const a=i/count;
    const left=a*run,right=a*half,top=peak(a),bottom=foot(a);
    const d='M'+p(left,top)+'Q'+p(left,top+(bottom-top)*.64)+' '+p(right,bottom);
    path(d,'none',i%4===0?'#98aaa0':mineral,.067,.95);
    if(i%2===0)oval(right,bottom,.072,.062,brass,ink,.016);
  }
  line(outline(true),ink,.26);
  line(outline(true).map(([x,y])=>[x,y-.05]),'#9f9173',.105);
  line(outline(false),ink,.18);line(outline(false).map(([x,y])=>[x,y+.093]),brass,.06);
  for(const s of [-1,1]){
    path('M'+p(run*s,peak(1))+'Q'+p((run+.38)*s,peak(1)+.15)+' '+p((run+.47)*s,peak(1)-.47)+
      'L'+p((run-.15)*s,peak(1)+.1)+'Z',ink,ink,.1);
    line([[s*half,foot(1)+.03],[s*(half+.25),foot(1)-.34],[s*(half-.14),foot(1)-.14]],ink,.115);
  }
}
function lantern(x,y,s=.7){
  group(x,y,()=>{
    tile(-.035,-.4,.07,1.19,brown,brown,.03);
    oval(0,0,.26,.43,brass,ink,.081);
    tile(-.18,-.46,.36,.11,dark,ink,.03);
    tile(-.17,.34,.34,.1,dark,ink,.03);
    stroke(-.05,-.27,-.05,.26,paper,.08);
    stroke(0,.46,0,.78,vermilion,.1);
  },s);
}
function hall(x,y,span,high,count,kind='hall') {
  group(x,y,()=>{
    const space=span/(count+.7),half=space*count/2;
    tile(-half-.23,-.14,2*half+.46,.31,stone,ink,.09);
    for(let i=0;i<count;i++){
      const left=-half+i*space,right=left+space;
      const middle=i===(count-1)/2;
      if(kind==='hall'||kind==='tea'||kind==='tower'){
        tile(left,-high,space,high,brown,dark);
        if(kind==='hall'&&middle){
          oval(0,-high*.46,space*.4,space*.4,pale,dark,.13);
          oval(0,-high*.46,space*.33,space*.33,'none',mineral,.04);
        }else if(!middle||kind==='tea'){
          tile(left+.21,-high+.36,space-.42,high-.54,kind==='tower'?brass:'#edd09b',ink,.082);
          for(let j=1;j<6;j++){
            const a=left+.21+j*(space-.42)/6;
            stroke(a,-high+.36,a,-.17,brown,.057);
          }
          for(let j=1;j<4;j++)stroke(left+.2,-.22-(high-.57)*j/4,right-.19,-.22-(high-.57)*j/4,brown,.052);
        } else tile(left+.16,-high+.38,space-.32,high-.37,ink,ink,.052);
      }
      if(kind==='open'&&middle)oval(0,-high*.5,space*.56,space*.56,'none',ink,.22);
    }
    for(let i=0;i<=count;i++){
      const a=-half+i*space;
      tile(a-.13,-high,.26,high,vermilion,dark,.092);
      stroke(a-.03,-high+.23,a-.03,-.17,brass,.034);
      tile(a-.24,-.22,.48,.28,stone,ink,.065);
    }
    tile(-half-.25,-high-.06,2*half+.5,.37,vermilion,dark,.1);
    stroke(-half-.28,-high+.18,half+.24,-high+.18,brass,.067);
    for(let i=0;i<=count;i++){
      const a=-half+i*space;
      tile(a-.31,-high-.08,.62,.3,mineral,ink,.068);
      tile(a-.5,-high-.04,1,.11,brass,ink,.04);
    }
    if(kind==='hall')roof(span*.425,1.62,-high-1.11,mineral);
    roof(span*.5,Math.min(high*.83,span/4.05),-high);
    if(kind!=='tea'){
      tile(-.98,-high+.03,1.96,.61,ink,brass,.082);
      for(const a of [-.53,0,.53])oval(a,-high+.33,.085,.084,brass,'none',0);
      for(const s of [-1,1])lantern(s*(half-.34),-high+.72,.81);
    }
  });
}
function octagon(x,y,r){
  group(x,y,()=>{
    oval(0,.09,r,r*.61,pale,ink,.1);
    for(const a of [-.71,-.39,.39,.71]){
      const h=Math.abs(a)>.5?0:.42;
      tile(a*r-.1,-2.4,.2,2.4+h,vermilion,dark,.089);
    }
    line([[-r,-2.2],[-.64*r,-1.79],[.64*r,-1.79],[r,-2.2]],brown,.26);
    for(const [f,t] of [[-1,-.56],[-.56,.56],[.56,1]]){
      const parts=[[0,-4.3]];
      for(let i=0;i<13;i++){
        const a=f+(t-f)*i/12;
        parts.push([r*a,-1.82-.65*a**4]);
      }
      patch(parts,f<-.56?mineral:slate,ink,.087);
      for(const [u,v] of parts.slice(1)){
        path('M0 -4.3Q'+p(u*.31,-2.51)+' '+p(u,v),'none',pale,.037,.57);
      }
    }
    oval(0,-4.35,.155,.22,brass,ink,.09);
    for(const s of [-1,1])lantern(.68*r*s,-1.51,.55);
    tile(-.71,-.67,1.42,.43,brown,dark,.073);
  });
}
function parapet(x1,y1,x2,y2,count,post=.62,color=brown) {
  const u=(x2-x1)/count,v=(y2-y1)/count;
  for(const y of [.11,post*.7])stroke(x1,y1-y,x2,y2-y,color,.095);
  for(let i=0;i<=count;i++){
    const x=x1+i*u,y=y1+i*v;
    tile(x-.082,y-post,.164,post+.09,stone,ink,.056);
    tile(x-.126,y-post-.08,.252,.18,pale,ink,.06);
  }
}
function passage(x1,x2,y,width,color=pale){
  const lo=y-width*.5,hi=y+width*.5;
  tile(x1,lo,x2-x1,width,color,ink,.095);
  tile(x1,hi,x2-x1,.27,brown,dark,.077);
  for(let x=x1+.42;x<=x2;x+=.47)stroke(x,lo,x,hi,brown,.043,.85);
  for(let x=x1+.68;x<x2-.6;x+=2.3){
    line([[x-.52,hi+.28],[x,hi+1.06],[x+.52,hi+.28]],brown,.18);
    stroke(x,hi+.24,x,hi+1.09,ink,.14);
  }
  for(const v of [lo,hi])parapet(x1,v,x2,v,8,.68);
}
function stair(x,lo,hi,w,flights,tread){
  const y=lo*depth,length=(hi-lo)*depth;
  tile(x-w,y,w*2,length,'#deb785',dark,.083);
  for(const run of flights)for(let i=0;i<run.count;i++){
    const v=((run.toe??run.edge)-i*tread)*depth;
    stroke(x-w,v,x+w,v,brown,.122);
  }
  for(const a of [x-w,x+w])parapet(a,y,a,y+length,7,.54);
}
function maple(x,y,s){
  group(x,y,()=>{
    for(const [a,b,c,d] of [[0,0,.49,-3.18],[.15,-.45,-1.39,-1.55],[.29,-1.17,1.62,-2.24],[.31,-1.91,-.89,-2.95]]){
      line([[a,b],[a+(c-a)*.41,b+(d-b)*.73],[c,d]],dark,.185);
      for(let i=0;i<11;i++)bough(c+range(-1,1),d+range(-.61,.32),range(.3,.73),pick(['#9a442a','#c45531','#b04a28','#c87c39']));
    }
  },s);
}

// Far mountains are progressively lighter. Leave a quiet margin around the sheet.
for(const args of [[-12,-5,13,16,.38],[-3,-10,11,13,.47],[12,-3,13,17,.43],[-30,12,9,17,.34],
  [32,1,6.2,15,.31],[-11,-6,5,14,.22],[21,17,12,8,.41],[-18,18,13,8,.36],[-27,27,8,9,.29],
  [13,29,9,12,.22],[-18,31,10,8,.31],[31,25,6,10,.26]]){
  peak(...args);
}
for(const [x,y,s] of [[10,-16,1.1],[-16,-12,1],[-29,12,1.5],[-29,23,1.16],[29,21,1.4],[17,25,1]]){
  cloud(x,y,s,.84);
}
for(const s of [-1,1])for(let i=0;i<24;i++){
  const x=s*range(6,34),y=range(9,30);
  stroke(x,y,x+s*range(-1,3),y-.07,mineral,.049,.25);
}

// The two outlying rooms sit on their own ledges.
cliff(RIDGE.x,RIDGE.z*depth,5.72,3.67,7.81);
cliff(house.x,house.z*depth,7.82,3.96,7.87);
for(const [x,y,s] of [[-24.2,-9.21,.87],[-21.2,-9.2,.72],[23.3,-13.3,.85],[25.1,-13.2,.68],[28.6,-12.8,.86]]){
  pine(x,y,s);
}
for(const s of [-1,1]){
  pine(RIDGE.x+s*4.23,-5.11,s===1?1.53:1.28,false,s);
  pine(house.x+s*6.72,-9.08,s===1?1.6:1.34,false,-s);
}
hall(RIDGE.x,(RIDGE.z+RIDGE.half)*depth,8.66,3.18,3,'open');
hall(house.x,(house.z+house.halfZ)*depth,13.6,3.61,5,'tower');
stair(RIDGE.x,RIDGE.z+RIDGE.half,RIDGE.bridgeZ,RIDGE.halfWidth,RIDGE.flights,RIDGE.tread);
stair(house.x,house.z+house.halfZ,house.landing,house.halfWidth,house.flights,house.tread);
cloud(-30,-.06,.93,.91);cloud(33,-.22,.74,.85);
passage(RIDGE.x-RIDGE.halfWidth,RIDGE.start,RIDGE.bridgeZ*depth,RIDGE.halfWidth*2*depth,'#c89a71');
cloud(-24,8,1.13,.96);
passage(EAST_BRIDGE.landing,EAST_BRIDGE.end,EAST_BRIDGE.z*depth,EAST_BRIDGE.width*depth);

// The circular bronze gate faces the main court.
group(dial.x,dial.z*depth,()=>{
  cliff(0,0,4.32,3.84,6.87);
  for(const {radius:r} of dial.steps)oval(0,0,r,r*depth,pale,brown,.071);
  for(let i=-4;i<=7;i++){
    const a=i*Math.PI/8;
    tile(4.09*Math.cos(a)-.095,3.44*Math.sin(a)-.72,.19,.83,stone,ink,.072);
  }
  for(const x of [-1.02,1.02]){
    tile(x-.54,-.27,1.08,.51,ink,brown,.06);
    tile(x-.34,-.71,.68,.57,mineral,ink,.071);
  }
  oval(0,-2.28,1.67,2.04,'none',ink,.57);
  oval(-.08,-2.31,1.7,2.02,'none',brass,.109);
  for(const x of [-2.58,2.58])lantern(x,.07,.85);
});
cloud(25.5,13.3,1.43,.91);

// Centre. Stand the stone over the gorge before laying the houses on top.
const rim=COURT_OUTLINE.map(([x,z])=>[x,z*depth]);
patch([[-15,0],[-14,8],[-11.2,11.2],[-9,15.6],[-4,17.5],[-2.3,21.9],[1.03,22.16],[4,17.12],[11.85,14.42],[14,10],[15,2]],mineral);
for(let i=9;i<rim.length-2;i++){
  const [x1,y1]=rim[i],[x2,y2]=rim[i+1],steps=Math.ceil(Math.hypot(x2-x1,y2-y1)*2.72);
  for(let j=0;j<steps;j++){
    const x=x1+(x2-x1)*j/steps,y=y1+(y2-y1)*j/steps;
    stoneFace(x-.64,y-.73,range(.82,2.21),range(4.5,8.9)*(1-.026*Math.abs(x)),pick([stone,mineral,'#729087','#405b60']));
  }
}
patch(rim,pale,ink,.16);
for(let i=0;i<7;i++)pine(-12+4*i,-7.83,range(.96,1.95),i===4,i%2?1:-1);
for(let i=-6;i<=6;i++)stroke(-7.4,i,7.4,i,stone,.051);
for(let i=-7;i<=7;i++)stroke(i,-6.35,i,6.59,stone,.045);
for(const s of [-1,1]){
  line([[s*6.9,-7.34],[s*6.84,4.18],[s*5.13,6.84],[s*3.2,8.02],[s*1.75,8.02]],mineral,.33);
  for(const y of [-4.68,-1.83,.8])pine(s*14.45,y,range(1.03,1.42),false,-s);
  tile(s===1?6.85:-13.6,-6.59,6.75,8.44,brown,ink,.081);
  const centre=s*(WING.inner+WING.outer+3.26)/2;
  hall(centre,1.33,6.85,2.82,3,'tea');
  // Show the roof slope above the façade and the shaded side loggia.
  group(centre,-1.58,()=>roof(3.4,5.85,0,slate));
  for(let i=0;i<=4;i++){
    stroke(s*7.47,2.24+i*.42,s*9.26,2.24+i*.42,stone,.12);
  }
}
const stairTop=HALL_STEPS.front*depth;
tile(-6.21,stairTop-2.02,12.42,1.85,stone,ink);
tile(-2.31,stairTop-1.94,4.62,1.97,pale,ink);
for(let i=0;i<HALL_STEPS.count;i++){
  const y=stairTop-i*HALL_STEPS.tread*depth;
  stroke(-HALL_STEPS.stairHalf,y,HALL_STEPS.stairHalf,y,brown,.086);
}
hall(0,stairTop-1.36,15.41,4.27,5);
for(const a of [-1,1])parapet(a*2.41,stairTop-.46,a*6.18,stairTop-.46,4,.65,ink);
tile(pond.x0,pond.z0*depth,pond.x1-pond.x0,(pond.z1-pond.z0)*depth,'#70a197',ink,.16);
for(let i=0;i<41;i++){
  const x=range(-2.16,1.79),y=range(2.24,5.48);
  stroke(x,y,x+range(.17,.41),y-.013,paper,.039,.6);
}
for(const [x,y] of [[-1.46,2.91],[-1.29,3.54],[1.36,4.34],[1.21,4.81],[-1.92,3.32]]){
  oval(x,y,.31,.2,'#436845',ink,.041);oval(x+.04,y-.24,.12,.14,vermilion,pale,.021);
}
// Give the new rock its own cut without reshuffling the remaining garden.
const gardenSeed=seed;
cliff(chess.x,chess.z*depth,chess.radius,chess.radius*depth,4.57);
seed=gardenSeed;
for(const {x0,x1,z0,z1} of CHESS_PATH)tile(x0,z0*depth,x1-x0,(z1-z0)*depth,pale,ink);
const [approach,arm]=CHESS_PATH;
parapet(arm.x0,arm.z1*depth,arm.x1,arm.z1*depth,3,.55,ink);
parapet(approach.x0,approach.z0*depth,approach.x0,approach.z1*depth,3,.55,ink);
octagon(chess.x,chess.z*depth,chess.eaves*1.18);
hall(tea.x,(tea.z+tea.eaveHalfZ)*depth,5.48,2.45,3,'tea');
for(const s of [-1,1]){
  pine(s*6.68,5.66,1.16,false,s);
  pine(s*8.61,10.02,.74,false,s);
  const tree=s*Math.abs((FORECOURT_PLANTER.x0+FORECOURT_PLANTER.x1)/2);
  tile(tree-1.03,8.37,2.06,.87,stone,ink);
  if(s===-1)maple(tree,8.67,1.21);
  else pine(tree,8.67,1.31);
  maple(s*13.68,s<0?2.83:5.77,.58);
  parapet(s*2.09,12.34,s*8.86,9.26,6,.68,ink);
  for(const y of [2.23,5.68])lantern(s*2.81,y,.62);
}
hall(0,11.51,7.93,2.57,1,'gate');
for(const s of [-1,1]){
  pine(s*9.04,11.89,.96,false,s);
  for(let i=0;i<21;i++){
    const x=s*(3.74+.06*i)+range(-.1,.1),y=13+.29*i;
    stroke(x,y,x+.12*s,y+range(.1,.45),pale,.091,.88);
  }
  cloud(s*10.2,s>0?14.03:15.81,1.37,.91);cloud(s*(s>0?6.92:5.81),s>0?18.78:20.41,.86,.93);
  cloud(s*19.1,s>0?21.19:24.6,1.48,.92);
  if(s>0)cloud(s*23.1,29.64,1.21,.71);
}

// Long southern crossing and the landing at which each walk begins.
cliff(0,34*depth,4.45,3.43,4.5);
const entry=15.75*depth,end=31.1*depth;
tile(-1.65,entry,3.3,end-entry,pale,ink);
for(let i=0;i<=22;i++)stroke(-1.59,entry+.57*i,1.59,entry+.57*i,stone,.071);
for(const s of [-1,1]){
  parapet(s*1.62,entry,s*1.62,end,12,.77,ink);
  lantern(s*2.9,26.25,1.33);
  pine(s*4.05,29.61,.7,false,s);
}
oval(0,34*depth,2.19,1.62,'none',brown,.117);
oval(0,34*depth,1.92,1.38,'none',brown,.071);
cloud(.1,33.21,1.49,.98);
for(let i=0;i<7;i++){
  const x=-26+i*1.62,v=16.09+Math.abs(i-3)*.58+range(-.5,.31);
  path('M'+p(x,v)+'q.43 -.31 .7 .18q.22 -.41 .67 -.4q-.39 .15 -.63 .59Z',ink,'none',0,.85);
}

const [,,w,h]=atlasBox;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*41}" height="${h*41}" viewBox="${atlasBox.join(' ')}" stroke-linecap="round" stroke-linejoin="round">${content.join('')}</svg>`;
const output='public/world/cloud-court-atlas.webp';
const image=await sharp(Buffer.from(svg)).resize(w*22,h*22).webp({quality:86,effort:5,alphaQuality:84}).toBuffer();
await writeFile(output,image);
console.log(output, w*22, 'x', h*22, Math.round(image.length/1024), 'KiB');
