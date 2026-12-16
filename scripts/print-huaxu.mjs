// A miniature for the inside of the virginal. Drawn in the order of the
// plates, from the sky to the dark framing trees. All distances are in the
// print's own coordinates. `node scripts/print-huaxu.mjs` only uses sharp.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const target=fileURLToPath(new URL('../public/world/music/huaxu.webp',import.meta.url));
let seed=61951;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const r=(lo,hi)=>lo+(hi-lo)*rand();
const pick=colors=>colors[Math.floor(colors.length*rand())];
const ink='#122629',lake='#254948',fern='#436959',moss='#8d955e',hay='#d29d53';
const gold='#e5b56c',paper='#f7deb0',light='#fff0c7',cherry='#b4432d',salmon='#e87c51',rose='#f3a673';
const q=n=>Math.round(n*10)/10;
const xy=(x,y)=>q(x)+' '+q(y);
let out='<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="562" viewBox="0 0 1800 562">';
function group(s){out+='<g '+s+'>'}
function close(){out+='</g>'}
function transform(x,y,s=1,h=s){group('transform="translate('+xy(x,y)+') scale('+xy(s,h)+')"')}
function path(fill,d,pen='none',weight=1){
  out+='<path fill="'+fill+'" d="'+d+'" stroke="'+pen+'" stroke-width="'+q(weight)+'"/>';
}
function cut(color,d,w=1){path('none',d,color,w)}
function rect(f,x,y,w,h){out+='<rect fill="'+f+'" x="'+q(x)+'" y="'+q(y)+'" width="'+q(w)+'" height="'+q(h)+'"/>'}
function disc(f,x,y,r){out+='<circle fill="'+f+'" cx="'+q(x)+'" cy="'+q(y)+'" r="'+q(r)+'"/>'}
function leaf(f,x,y,dx,dy,w){
  const length=Math.hypot(dx,dy),a=dy/length*w,b=-dx/length*w;
  path(f,'M'+xy(x,y)+'q'+xy(dx*.42+a,dy*.42+b)+' '+xy(dx,dy)+'q'+xy(-a-dx*.56,-b-dy*.56)+' '+xy(-dx,-dy)+'Z');
}
function spray(x,y,w,h,tones,count){
  for(let i=0;i<count;i++){
    const a=rand()*Math.PI*2,t=Math.sqrt(rand());
    const px=x+Math.cos(a)*t*w,py=y+Math.sin(a)*t*h;
    const len=r(.1,.42)*w;
    leaf(pick(tones),px,py,len*(px>x?1:-1),len*r(-.62,.48),r(.08,.37)*len);
  }
}
// Broken contours retain their direction even when reduced to the tiny
// painting on the lid. No noise or post-processing filter over the plate.
function ridge(fn,hue,cutoff,slope,chisel){
  let d='M-10 550';
  for(let x=-10;x<=1810;x+=5)d+='L'+xy(x,fn(x)+r(-1.8,1.8));
  path(hue,d+'V550Z');
  for(let i=0;i<440;i++){
    const x=r(0,1800),y=fn(x)+r(1,14),h=r(4,cutoff);
    leaf(chisel,x,y,slope*h,h,r(.37,2.3));
  }
}
out+='<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#617b72"/><stop offset=".38" stop-color="#eca773"/><stop offset=".78" stop-color="#f9d695"/></linearGradient>'+
  '<linearGradient id="hill" x2=".1" y2="1"><stop stop-color="#b5a064"/><stop offset="1" stop-color="#456552"/></linearGradient></defs>';
rect('url(#sky)',0,0,1800,343);
disc(light,812,157,72);
for(let i=0;i<33;i++){
  const x=r(260,1480),y=r(67,254);
  if(x>705&&x<836&&y<189)continue;
  leaf(pick([gold,paper,light]),x,y,r(39,350),r(-2,.2),r(.57,2.9));
}
path(paper,'M487 169L668 165Q688 150 716 161L789 165L612 171Z M778 209L980 201Q1001 184 1033 193L1202 199Z');
ridge(x=>222-26*Math.cos(x/57)-13*Math.sin(x/29)-9*Math.cos(x/13)-.058*Math.abs(825-x),'#ba8960',25,.83,'#cb9c71');
ridge(x=>254-41*Math.cos(x/105+.7)-13*Math.sin(x/37)-7*Math.cos(x/15)-.068*Math.abs(860-x),'#718372',25,-.88,'#a49a74');
for(let i=0;i<44;i++){
  const x=r(410,1420);
  leaf(pick([paper,gold,'#f4cc8a']),x,r(230,277),r(46,285),-1,r(.43,2.6));
}
ridge(x=>282-17*Math.sin(x/57)-7*Math.sin(x/14)-.061*Math.abs(897-x),fern,24,.66,'#7e8658');
function cypress(x,y,height,tint,glow){
  const w=height*r(.06,.124);
  path(tint,'M'+xy(x,y-height)+'q'+xy(2.25*w,height*.65)+' '+xy(w*.44,height*.86)+'L'+xy(x,y)+'Q'+xy(x-2.29*w,y-height*.18)+' '+xy(x,y-height)+'Z');
  for(let j=0;j<15;j++){
    const sign=j%2?1:-1,t=r(.18,.94);
    leaf(sign===1?tint:glow,x+sign*w*.4,y-t*height,sign*w*r(.31,.82),-r(.015,.126)*height,r(.12,.41)*w);
  }
}
path('#baaf7d','M328 238L502 226L556 238Q644 227 706 252L792 269Q690 274 653 291L584 306L319 298Z');
path('#e3c084','M278 261Q489 248 521 254L761 263L650 265L515 275Z M454 231L512 208Q588 200 616 221L753 242L539 243Z');
path('#96a274','M366 293Q501 274 630 277L781 282L732 306Z');
for(let x=250;x<1620;x+=r(8,20)){
  const y=326-22*Math.sin(x/75),h=r(38,85)+Math.max(0,Math.abs(x-845)-205)*.131;
  cypress(x,y,h*(1-.75*Math.exp(-((x-605)**2)/12000)),x>800&&x<936?fern:lake,fern);
}
for(let x=185;x<1570;x+=r(19,33)){
  const y=333-11*Math.cos(x/83)+28*Math.exp(-((x-585)**2)/9200);
  spray(x,y,55,r(22,54),[fern,lake,lake],68);
  spray(x-14,y-15,36,15,[moss,fern,fern,fern],19);
}
path('url(#hill)','M0 338Q332 312 645 337T1157 333Q1345 321 1800 353V562H0Z');
for(let i=0;i<700;i++){
  const x=r(400,1450),y=r(350,553);
  leaf(pick([moss,hay,fern,'#aa9855']),x,y,r(12,65),r(-1,1.7),r(.52,2.4));
}
// Three floors, a small upper room set back above a balustrade, and a
// gravel walk which disappears into a band of grass before turning again.
path(gold,'M1140 345C1012 381 1251 399 978 428Q642 466 1022 569H610Q496 466 877 418C1220 377 989 383 1116 345Z');
path(paper,'M1124 353C1031 386 1250 391 945 427C627 462 714 514 927 562L767 561Q493 464 897 419C1211 384 1016 379 1124 353Z');
for(let i=0;i<142;i++)leaf(pick([gold,hay,moss,paper]),r(629,977),r(435,555),r(6,36),r(-.3,1),r(.35,1.5));

function house(){
  transform(1138,348,1.14);
  // The setting sun falls across the stucco from the left.
  const shade='#aa6841',tile='#8c4332';
  for(const x of [-177,-158,-120,106,127,172])cypress(x,-8,r(83,162),ink,fern);
  rect(ink,-128,-103,250,111);
  path(shade,'M120 -104L162 -112V-15L120 2Z');
  for(let j=0;j<4;j++)cut(tile,'M121 '+(-22*j)+'l41 -14',1.6);
  for(let j=0;j<3;j++)for(let i=0;i<2;i++){
    const x=127+j*12,y=-14-i*41-j*4;
    path(lake,'M'+xy(x,y)+'v-26l6 -2v26Z');
    rect(gold,x+2,y-24,1,20);
  }
  rect(gold,-126,-102,244,95);
  for(let y=-93;y<-6;y+=5)rect('#c28149',-126,y,244,.54);
  path(tile,'M-141 -103L-101 -132H95L134 -103L175 -115L146 -139H-73L-101 -132L-141 -103Z',ink,2);
  path('#843f31','M93 -132L146 -139L175 -115L134 -103Z');
  path(cherry,'M-139 -103L-101 -132H95L129 -103Z');
  for(let i=0;i<47;i++)cut(salmon,'M'+xy(-129+i*5.5,-105)+'l'+xy(32-i*1.38,-26),.68);
  path(ink,'M-137 -103H134L174 -115V-110L124 -96H-127ZM-105 -133L-74 -141H145L150 -136H96Z');
  for(const x of [-89,80]){
    rect(shade,x,-150,13,33);rect(gold,x,-150,9,33);rect(lake,x-2,-153,17,4);
  }
  rect(gold,-54,-167,113,56);rect(shade,59,-167,18,49);
  path(ink,'M-65 -164L-48 -183H56L86 -171L75 -165Z');
  path(tile,'M-62 -168L-47 -183H39L60 -168Z');
  rect(light,-56,-164,115,3);
  function windowAt(x,y,h,lit){
    path(light,'M'+xy(x-9,y)+'v-'+h+'q9 -15 18 0v'+h+'Z');
    path(ink,'M'+xy(x-7,y)+'v-'+(h-1)+'q7 -11 14 0v'+h+'Z');
    rect(lit?gold:fern,x-5,y-h+2,10,h-4);
    rect(lake,x-1,y-h,2,h);rect(lake,x-6,y-h+7,12,1.4);
    rect(tile,x-10,y,20,2.6);
  }
  for(let i=-2;i<=2;i++)windowAt(i*21,-126,24,i===0);
  for(let x=-58;x<=58;x+=6)rect(ink,x,-125,2,15);
  for(const y of [-125,-114])rect(ink,-60,y,123,3);
  for(const x of [-105,-75,-45,43,73,103]){
    windowAt(x,-56,27,false);windowAt(x,-12,29,x===-75||x===103);
  }
  for(const y of [-99,-51,-9]){
    rect(shade,-127,y,247,4);
    rect(light,-130,y-2,253,2);
  }
  rect(lake,-33,-93,64,87);
  rect(shade,-26,-87,50,81);
  windowAt(-1,-53,30,true);
  rect(ink,-15,-41,28,37);rect(gold,-13,-37,4,30);
  for(const x of [-36,-25,24,35]){
    rect(shade,x-4,-95,9,91);rect(paper,x-5,-95,6,91);
    for(const y of [-92,-49,-10])rect(light,x-7,y,12,5);
  }
  path(ink,'M-52 -93L-1 -131L50 -93Z');
  path(paper,'M-47 -92L-1 -124L46 -92Z');
  path(shade,'M-31 -97L-1 -118L30 -97Z');
  disc(ink,-1,-105,7);disc(gold,-2,-106,4);
  for(let x=-34;x<=37;x+=5)rect(ink,x,-59,1.7,14);
  for(const y of [-58,-46])rect(ink,-40,y,81,2);
  for(let j=0;j<5;j++){
    rect(j%2?gold:lake,-43-j*3,-5+3*j,86+j*6,3);
  }
  close();
}
// Short penumbras anchor posts, walls and hooves to the slope.
path(fern,'M980 351L1166 333L1319 326L1551 367L1453 378L1193 362L1143 359L1093 360L1003 356Z');
path(lake,'M986 352L1323 331L1458 360L1255 357L1192 361L1107 353Z');
path(moss,'M939 345L1045 343L1103 354L996 352Z');
path(lake,'M583 394L544 390L490 390L435 403L506 396Z M640 390L571 390L509 414L580 396Z');
house();
function deer(){
  // Mo Yu and Gan Tang disagree about how literally an audience hears
  // a composer's intentions. Leave one listener at the bend of the path.
  transform(573,392,1.1);
  path(ink,'M-60 -48Q-67 -48 -69 -59Q-62 -54 -56 -55Q-48 -65 -29 -61Q-3 -57 12 -64Q28 -63 38 -98Q28 -100 27 -110Q39 -108 44 -102L54 -103L69 -94L67 -89L51 -90Q44 -87 44 -72Q45 -48 29 -34L29 -26L32 -6L36 -1L30 0L27 -5L22 -35L18 -36L12 -23L9 -4L13 0H5L7 -22L9 -41Q-16 -37 -27 -42Q-35 -36 -40 -32L-47 -27L-42 -6L-37 -1L-44 0L-51 -26L-48 -38L-60 -26L-62 -6L-57 -1L-65 -1L-64 -27Q-64 -29 -58 -37Z');
  cut(ink,'M46 -101Q12 -117 20 -146M28 -119L11 -131L6 -142M21 -126L32 -141M50 -102Q45 -115 59 -135M47 -115L41 -126L42 -138M52 -126L69 -144M55 -126L68 -129',2.6);
  cut(gold,'M-62 -47Q-56 -58 -48 -59M51 -101L66 -94M40 -78Q40 -57 27 -43',2.4);
  path(fern,'M-48 -53Q-28 -62 15 -60Q9 -47 -14 -49ZM-61 -51L-53 -45L-55 -41Z');
  path(fern,'M-57 -52Q-55 -63 -33 -58Q-47 -55 -47 -38Z');disc(gold,54,-97,1.6);
  for(let i=0;i<16;i++)disc(gold,r(-46,8),r(-54,-48),r(.6,1.32));
  close();
}
deer();
for(let i=0;i<9;i++) {
  const x=706+16*i,y=210-4*i+Math.sin(i*.85)*20;
  transform(x,y,r(.38,.87));
  path(ink,'M-14 -2Q-7 -5 0 0Q3 -6 13 -8Q5 -5 0 4Q-9 -2 -14 -2Z');
  close();
}

function blossom(x,y,k,color){
  transform(x,y,k);
  for(let t=0;t<5;t++){
    group('transform="rotate('+(72*t)+')"');
    path(color,'M0 0Q-9 0 -6 -8Q-4 -11 0 -9Q4 -10 6 -7Q7 -2 0 0Z');
    cut(color===paper?salmon:light,'M0 -2L1 -6',.75);
    close();
  }
  disc(hay,0,0,2.8);disc(ink,.2,.5,1.2);close();
}
function bank(){
  path(lake,'M-10 302Q97 302 378 363L466 401L578 433L645 454L589 463L555 527L568 573H-10Z');
  path(ink,'M-10 325Q213 330 416 400L620 463L512 580H-10Z');
  for(let i=0;i<55;i++){
    const x=r(19,604),y=324+x*.17+r(-19,30);
    spray(x,y,42,18,[fern,lake,ink,fern],21);
    if(x>413)spray(x+12,y-10,28,9,[moss,hay,fern],16);
  }
  for(let i=0;i<86;i++){
    const x=r(74,626),y=393+x*.185+r(-23,65);
    const h=r(15,68),slope=r(-.8,1)*h;
    cut(i%2?fern:moss,'M'+xy(x,y)+'q'+xy(0,-h*.55)+' '+xy(slope,-h),1);
    leaf(i%2?moss:fern,x,y-11,r(-28,30),-h*.62,r(4,11));
    if(i%2)blossom(x+slope,y-h,r(.23,.84),pick([salmon,cherry,paper,gold]));
  }
}
bank();transform(1800,0,-1,1);bank();close();
function wood(){
  for(let i=0;i<6;i++){
    const x=96+51*i;
    transform(x,0,i%2?.73:.94,1-i*.019);
    path(lake,'M-47 397L-21 366Q-3 329 -13 237T-39 0H46Q22 120 22 217T32 361L65 382L35 383L67 399L19 390L-65 407Z');
    cut(fern,'M19 351Q8 287 17 243L19 185M-7 393Q6 348 0 255',4);
    path(lake,'M-8 287Q-66 189 -110 127L-155 60L-42 211L-20 226Q77 177 122 118L43 207Z');
    for(let j=0;j<15;j++){
      const ox=r(-116,128),oy=r(29,182);
      spray(ox,oy,57,22,[lake,lake,fern,ink],24);
    }
    close();
  }
  path(ink,'M-10 -4H478L359 37L231 87L150 193L12 338L-10 341Z');
  // The branching and the long cuts follow the grain down into the roots.
  path(ink,'M59 496Q138 398 134 291C117 212 94 172 -6 115V-21L216 -17Q180 75 219 119C262 91 303 89 356 85Q461 72 549 2L618 -5Q548 71 429 101L346 138Q272 162 251 210C221 284 217 349 251 408L337 455L247 442L331 489L212 478L153 528Z');
  path(lake,'M217 161C235 119 283 115 332 101L417 91L334 120Q254 146 217 199Z M163 323Q179 293 158 203Q177 217 174 284Q195 261 188 220L180 138Q205 167 199 248Q193 290 163 323Z M143 414L197 292L185 380L219 417L188 405L158 437Z');
  path(lake,'M281 411L379 389L460 403L392 408Z');
  for(let j=0;j<11;j++){
    const x=r(205,228),y=r(179,345);
    cut(j%3?fern:hay,'M'+xy(x,y)+'q-14 24 -6 67',r(.8,2.05));
  }
  cut(hay,'M250 383Q223 356 226 310M243 225Q250 190 296 155M315 144L343 130',2.7);
  cut(fern,'M116 406Q170 337 133 229L84 149M186 99Q203 120 194 167M158 419Q175 366 158 332',3);
  path(ink,'M297 123Q436 60 501 99L585 118L668 91L606 131L542 133L466 111L422 108Z');
  path(ink,'M497 96Q531 143 548 149L626 174L572 164L569 178L571 209L563 192L566 162L539 155Z M611 113Q634 87 686 63L652 86Z M342 145Q385 168 412 166L355 165Z');
  path(lake,'M615 102L680 60L645 83Z M568 174L575 153L611 147Z');
  for(let i=0;i<56;i++){
    const x=r(-40,690),y=rand()*(x<384?122:65)-20;
    spray(x,y,68,37,[ink,ink,lake],55);
  }
  for(let i=0;i<36;i++){
    const x=r(301,686),y=r(41,91)+.22*(x-308);
    spray(x,y,42,21,[ink,ink,lake,fern],41);
    if(i%3===0)spray(x+12,y+14,29,12,[fern,fern,moss],15);
  }
  for(let i=0;i<42;i++){
    const x=r(373,717),y=r(20,102)+.19*(x-310);
    if(i%3)blossom(x,y,r(.22,.77),pick([cherry,salmon,paper]));
    else leaf(pick([gold,fern]),x,y,-3,14,4);
  }
}
wood();transform(1803,-27,-.72,1.095);wood();close();
for(const k of [-1,1]){
  transform(k===1?0:1800,0,k,1);
  // Boughs of flowering crabapple close the bottom edge.
  path(ink,'M-3 430Q149 403 326 464T655 548L747 574H-3Z');
  for(let i=0;i<75;i++){
    const x=r(5,664),y=410+x*.181+r(-36,46);
    leaf(pick([ink,lake,fern,moss]),x,y+24,r(-39,44),r(-45,-13),r(6,16));
    leaf(pick([fern,moss]),x,y+18,r(-26,41),r(-29,-8),r(4,12));
    if(i%4===0)blossom(x,y,r(.56,1.37),pick([paper,cherry,salmon]));
  }
  path(lake,'M26 569L158 443Q185 436 214 402L266 397L192 433L173 448L293 422L343 391L312 427L184 462L121 540Z');
  for(let i=0;i<26;i++){
    const x=r(58,276),y=505-(x-50)*.45+r(-37,31);
    leaf(i%2?moss:fern,x,y,r(-49,60),r(-39,24),r(9,24));
    blossom(x+17,y,r(.65,1.82),pick([cherry,salmon,rose,paper]));
  }
  close();
}
for(let i=0;i<58;i++){
  const x=r(21,1772),y=r(428,575);
  leaf(pick([salmon,gold,paper]),x,y,r(3,15),r(-3,.8),r(1,3));
}
// Where two plates meet, split the silhouette with tapered branchlets.
for(const [x,y,w,k] of [[359,357,41,1],[376,196,58,.8],[1418,340,68,.86],[612,177,26,.67],[641,83,28,.94],[1413,150,42,.7],[603,156,18,.65],[1383,123,59,1],[297,357,43,1]]){
  for(let j=0;j<6;j++){
    const a=x+r(-w,w),b=y+r(-w*.6,w*.6);
    spray(a,b,33*k,16*k,[fern,lake,ink],33);
    if(j<3)blossom(a+16,b+9,r(.32,.86),pick([rose,gold]));
    leaf(moss,a,b,r(-15,18),12,r(1,5));
  }
}
for(const [x,y,k] of [[966,346,1],[1360,350,1.27],[1417,366,.82],[1493,344,1.31],[250,379,1.68],[185,412,1.6],[390,395,.98]]){
  spray(x,y,47*k,17*k,[ink,lake,lake],61);spray(x-6,y-5,42*k,9*k,[fern,moss,fern],35);
  for(let j=0;j<15;j++)disc(pick([cherry,rose,gold]),r(x-24*k,x+23*k),y-r(0,k*13),r(.65,2.42));
}
for(let i=0;i<77;i++){
  const x=r(573,680),y=424-.114*(x-637)+r(0,22);
  leaf(pick([fern,moss,lake]),x,y,r(-20,21),-r(4,27),r(1,5));
}
for(let i=0;i<134;i++){
  const x=r(131,1723),y=r(375,476);
  if(Math.abs(x-920)<316)continue;
  if(x<523||x>1261)leaf(pick([moss,fern,ink]),x,y,r(7,23),r(-14,-3),r(1,4));
}
path(lake,'M345 145Q403 211 468 219L423 222L396 203L365 202L366 239L359 206Z');
for(const [x,y] of [[1474,260],[1455,293],[942,354],[940,355],[425,218],[386,207],[372,233],[297,254],[334,241],[1387,263]]){
  for(let i=0;i<10;i++)leaf(pick([fern,lake,moss]),x+r(-4,16),y+r(-7,11),r(-11,20),r(-13,-2),r(1,6));
}
for(const [x,y,s] of [[569,186,1],[1395,173,-1],[383,227,1],[486,94,1],[1426,146,-1]]){
  transform(x,y,s,.85);
  path(ink,'M-3 -23Q9 6 48 28Q8 18 -5 -8Z');
  for(let k=0;k<38;k++){
    const a=r(-4,57),b=a*.38+r(-5,10);
    leaf(pick([ink,fern,lake]),a,b,r(-3,21),r(-14,16),r(3,6));
  }
  for(let k=0;k<4;k++)blossom(r(24,57),r(6,28),r(.35,.61),pick([rose,paper]));
  close();
}
// A narrow mitred border and four small pierced corners.
for(const [stroke,width,inset] of [[ink,21,9],[gold,2,17],[gold,2,23],[ink,1.7,25]]){
  cut(stroke,'M'+xy(inset,inset)+'H'+(1800-inset)+'V'+(562-inset)+'H'+inset+'Z',width);
}
for(const u of [-1,1])for(const v of [-1,1]){
  transform(u===1?22:1778,v===1?22:540,u,v);
  path(ink,'M0 0H91Q68 6 61 19Q23 16 18 62Q5 74 0 89Z',gold,2.5);
  blossom(20,19,1.1,gold);leaf(hay,17,32,-9,25,7);leaf(hay,33,14,23,-5,6);
  close();
}
out+='</svg>';
await sharp(Buffer.from(out),{density:133}).resize(1800,562).webp({quality:93,smartSubsample:true}).toFile(target);
