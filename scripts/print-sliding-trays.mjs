// Two impressions of the cloud court. The day landscape is cut apart into
// eight movable pearwood slips. The night picture never leaves the box.
// No imported painting, typeface or browser needed. Run with Node + sharp.
import sharp from 'sharp';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../public/world/sliding/',import.meta.url));
fs.mkdirSync(directory,{recursive:true});
const edge = 62; // 62 + 3*300 + 62 = 1024. Same rebate in CSS and in the 3-D joinery.
let seed=61;
const random=()=>((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
const range=(a,b)=>a+(b-a)*random();
const one=values=>values[Math.floor(random()*values.length)];
const number=n=>Math.round(n*10)/10;
const pt=(x,y)=>number(x)+' '+number(y);
const clamp = n=>Math.max(0,Math.min(255,Math.round(n)));
const attrib=(attrs)=>Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ');
let art='';
const group=s=>{art+='<g '+s+'>'};
const end=()=>{art+='</g>'};
const translate=(x,y,s=1,sy=s)=>group('transform="translate('+pt(x,y)+') scale('+pt(s,sy)+')"');
const element=(name,attrs)=>{art+='<'+name+' '+attrib(attrs)+'/>'};
const path=(fill,d,stroke='none',width=1)=>element('path',{d,fill,stroke,'stroke-width':number(width)});
const line=(colour,d,width=1)=>path('none',d,colour,width);
const disc=(fill,cx,cy,r)=>element('circle',{fill,cx:number(cx),cy:number(cy),r:number(r)});
const rect=(fill,x,y,width,height,rx=0)=>element('rect',{fill,x,y,width,height,rx});
function svg(data,n){
  return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+n+'" height="'+n+'" viewBox="0 0 '+n+' '+n+'">'+data+'</svg>');
}

// Smooth, continuous longitudinal fibres. Knots bow the growth rings away
// from the centre of the branch. A different cut comes out on each edge.
const noiseBank=Array.from({length:2048},()=>random()-.5);
function wave(v){
  const i=Math.floor(v),t=v-i,k=t*t*(3-2*t);
  return noiseBank[i&2047]*(1-k)+noiseBank[(i+1)&2047]*k;
}
function wood(size,rail) {
  const out=Buffer.alloc(size*size*3);
  const base=rail?[118,58,27]:[220,177,115];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const north=Math.min(j,size-1-j),west=Math.min(i,size-1-i);
    // Mitred rails meet on the diagonal.
    const side=rail && west<north;
    const x=side?j:i, y=side?i:j;
    const knuckle=side?358:rail?687:94;
    const p=x-knuckle, q=y-(rail?(y<512?16:1008):402);
    const oval=Math.sqrt(p*p*.47+q*q);
    const yy=y + (side?860:0) + 1.6*Math.sin(x*.033+y*.011)+4*wave(x*.005+y*.009)
      +15*Math.sin(x*.0045+y*.008)+12*Math.sin(oval*.03)/(1+oval*.028);
    const ring=.002*yy*yy/(rail?5:8)+yy+.7*wave(x*.004+yy*.02);
    const depth=rail?Math.min(west,north):0;
    const shade = rail ? 9*Math.cos((depth-12)/20) : 7*Math.sin(y*.014)+2.7*Math.cos(x*.036);
    const stripe = 18*wave(ring*.075) + 10*wave(ring*.6) + 6*wave(ring*2.27)
      - Math.max(0,wave(ring*.22)-.21)*49 + 6*wave(.006*x+yy*.025);
    const fibre=stripe+shade+6*(random()-.5) - (oval<42?16*(1-oval/42):0);
    const index=(j*size+i)*3;
    out[index]=clamp(base[0]+fibre);
    out[index+1]=clamp(base[1]+fibre*(rail?.77:1.04));
    out[index+2]=clamp(base[2]+fibre*(rail?.53:1.09));
  }
  return {input:out,raw:{width:size,height:size,channels:3}};
}

const dark='#122c31', moss='#344d45', sand='#e6bf79',mist='#e3c994';
function skyline(points,base,fill,hatch,snow,step=5){
  const ridge=[];
  for(let i=1;i<points.length;i++){
    const [x1,y1]=points[i-1], [x2,y2]=points[i];
    const count=Math.max(2,Math.round((x2-x1)/step));
    for(let j=0;j<count;j++){
      const r=j/count;
      const x=x1+(x2-x1)*r;
      const chamfer=(base>400&&base<600?12:4)*Math.sin(r*Math.PI)*wave(x*.034);
      ridge.push([x,y1+(y2-y1)*r+range(-2.5,2.5)+chamfer]);
    }
  }
  ridge.push(points.at(-1));
  const top='M'+ridge.map(([x,y])=>pt(x,y)).join('L');
  path(fill,top+' L'+pt(ridge.at(-1)[0],base)+'H'+ridge[0][0]+'Z');
  if(snow)line(snow,top,1.5);
  if(base===530||base===563){
    for(let i=2;i<ridge.length;i++){
      const [x,y]=ridge[i],delta=base-y;
      const k=wave(x*.014),length=delta*range(.17,.97);
      const dx=k*length*.37,angle=(ridge[i][1]-ridge[i-1][1]);
      const side=angle>0?'#49625d':'#203b42';
      group('opacity=".38"');
      path(side,'M'+pt(x,y+2)+' q'+pt(dx*.2-8,length*.7)+' '+pt(dx,length)+' l'+pt(6-dx,-length*.93)+'Z');
      if(i%2)line(angle>0?hatch[0]:hatch[1],'M'+pt(x+3,y+8)+'l'+pt(dx-6,length*.56),1.17);
      end();
    }
  }
  for(let i=1;i<ridge.length;i++){
    const [x,y]=ridge[i],slope=(x*.03+Math.sin(y*.04));
    const length=Math.min(base-y,range(5,52));
    const d=Math.cos(slope)*length*.45;
    path(one(hatch),'M'+pt(x,y+3)+'l'+pt(d-1,length)+' l'+pt(-d-1,-length*.84)+'Z');
    if(i%4===2)line(hatch[0],'M'+pt(x-3,y+10)+'q'+pt(d*.3,length*.5)+' '+pt(d+1,length),1.4);
  }
}

function canopy(x,y,rx,ry,shade,accent) {
  const dots=[];
  for(let i=0;i<=21;i++){
    const angle=i/21*Math.PI*2;
    dots.push(pt(x+Math.cos(angle)*rx*range(.78,1.05),y+Math.sin(angle)*ry*range(.82,1.12)));
  }
  path(shade,'M'+dots.join('L')+'Z');
  for(let i=0;i<22;i++){
    const phase=range(-1,1),at=x+phase*rx,h=y-ry*Math.cos(phase*1.54);
    const dy=range(-8,2);
    path(i%4?shade:accent,'M'+pt(at,h+5)+'l'+pt(range(-8,6),dy-8)+'l'+pt(6,9)+'Z');
  }
}
function pine(x,y,sx,sy,shade,glint){
  translate(x,y,sx,sy);
  path(shade,'M-13 0 Q4 -67 26 -94 C39 -120 19 -124 40 -159 L54 -184 Q46 -161 40 -143 Q33 -122 42 -110 C51 -84 1 -42 12 0Z');
  line(glint,'M-4 -5C-4 -41 32 -82 34 -97L34 -119M-9 -2Q4 -66 31 -95',2);
  for(const [a,b,c,d,r]of [[34,-103,112,-122,47],[18,-65,-60,-98,58],[44,-143,-20,-144,41],[46,-146,48,-180,49],[38,-106,-89,-53,28],[90,-101,146,-87,25]]){
    path(shade,'M'+pt(a,b+2)+' Q'+pt((c+a)*.54,b+10)+' '+pt(c,d)+' Q'+pt((c+a)*.49,b)+' '+pt(a,b-8));
    for(let j=0;j<4;j++)canopy(c+(j-1.5)*r*.45,d-Math.sin(j)*8,range(.27,.58)*r,range(.17,.39)*r,shade,glint);
  }
  end();
}
function birds(x,y,scale,ink) {
  for(const [a,b,s] of [[0,0,1],[41,13,.78],[67,-7,.66],[94,-26,.47]]) {
    translate(x+a*scale,y+b*scale,s*scale,s*scale);
    path(ink,'M-13 -8 Q-6 -9 0 -3 Q8 -6 16 -2 Q6 -4 0 2 Q-5 -6 -13 -8Z');
    end();
  }
}

// The shape of the east hall, glimpsed through the empty square.
function house(x,y,s,ink,light){
  translate(x,y,s);
  path(ink,'M-137 0H-118V-10H-110V-24H-101V-83H104V-23H111V-11H120V-2H135V15H-137Z');
  for(let k=-3;k<=3;k++){
    const at=k*27;
    rect(light,at-10,-71,20,43);
    line(ink,'M'+at+' -71v42M'+(at-10)+' -58h20M'+(at-10)+' -45h20',1.7);
  }
  path(ink,'M-144 -117Q-123 -91 -76 -105L-44 -128H45L76 -105Q124 -94 144 -117L133 -92Q128 -81 91 -80H-92Q-128 -80 -144 -117Z');
  line(sand,'M-144 -117Q-123 -91 -76 -105L-44 -128H45L76 -105Q124 -94 144 -117M-94 -83H93',1.7);
  path(ink,'M-56 -137L-38 -131H39L56 -137L49 -125H-51Z');
  for(const k of [-1,1]){
    line(ink,'M'+pt(k*86,-82)+' v66',6);
    disc(light,k*111,-66,7);
    line(ink,'M'+pt(k*111,-88)+'v15',1.8);
  }
  end();
}

function moonPlate(){
  art='<defs><linearGradient id="sky" x2=".1" y2="1"><stop stop-color="#17232e"/><stop offset=".39" stop-color="#325058"/><stop offset=".73" stop-color="#81a095"/><stop offset="1" stop-color="#b7bd9f"/></linearGradient></defs>';
  rect('url(#sky)',0,0,900,900);
  for(let i=0;i<173;i++)disc(one(['#99b6ab','#739897','#d5c791']),range(8,887),range(6,441),range(.4,1.85));
  disc('#f7df9b',774,133,65);
  for(let i=0;i<48;i++){
    const y=110+Math.sin(i*.913)*87+i*.63;
    const x=range(616,869);
    path(i%4?'#3f5a5f':'#849689','M'+pt(x,y)+'l'+pt(range(52,173),-2)+'l-110 3Z');
  }
  skyline([[0,365],[58,311],[138,354],[215,241],[236,258],[285,104],[326,203],[346,156],[408,168],
    [464,331],[537,274],[604,343],[696,272],[709,261],[743,303],[816,271],[853,329],[900,281]],
    530,'#365154',['#607573','#253f4a','#30454b','#93a08b'],'#b3b79a');
  skyline([[0,354],[93,365],[157,421],[171,396],[245,431],[269,354],[302,306],[390,413],[466,361],
    [507,422],[545,409],[667,463],[722,401],[775,414],[799,344],[852,373],[902,331]],563,'#496568',['#2a454d','#82917d','#607f79'],'#acb797');
  for(let j=0;j<50;j++){
    const x=range(-157,865),y=range(407,562);
    path(one(['#859785','#708e85','#5e7972']),'M'+pt(x,y)+' l'+pt(range(97,329),range(-6,4))+' l-80 5Z');
  }
  birds(421,452,1.47,dark);
  rect('#466567',0,547,900,353);
  for(let i=0;i<244;i++){
    const x=range(-45,868),y=range(550,904);
    path(x>597&&x<775?one([sand,'#8da596','#587773']):one(['#88a18e','#667f71','#273e47']),
      'M'+pt(x,y)+' l'+pt(range(17,114),range(-4,2))+' l-75 3Z');
  }
  path('#233840','M900 462L870 481L820 474L759 523L727 526L634 559L801 583L900 574Z');
  for(let i=0;i<75;i++)canopy(range(812,910),range(481,578),range(8,29),range(4,10),dark,'#6e8a73');
  pine(50,336,.95,1.25,'#0b2027','#6b8d77');
  path(dark,'M0 302L83 313L120 388L161 412L188 530L254 579L0 620Z');
  skyline([[0,480],[143,493],[195,542],[251,559],[262,583],[376,651],[505,701],[575,762],[614,795],[700,825],[780,818],[842,791],[900,753]],
    904,'#1c3336',[moss,dark,'#6a715e'],'#a69d68');
  pine(68,646,1.28,1.31,'#0b2027','#718263');
  pine(193,894,1.73,1.63,dark,'#687352');
  pine(423,897,.8,.74,'#102628',moss);
  house(753,813,.882,'#152831','#ffc776');
  path('#10262c','M560 900L579 829L645 814L818 813L900 771V900Z');
  line('#8e8354','M579 829L645 814L818 813L900 771 M639 831L844 830',2);
  for(let i=0;i<7;i++)line('#9e936d','M'+pt(717-i*6,840+i*6)+'h'+(68+i*10),2);
  return art;
}

function corner(){
  const metal='M3 95V9Q3 3 10 3H95L94 15Q69 23 31 31Q23 69 15 94Z';
  path('#2c1913','M2 98V8L8 2H99V18L35 36L19 98Z');
  path('url(#brass)',metal,'#ffa',.75);
  line('#684324','M9 85V9H85 M15 84L25 26L84 15',1.45);
  for(let p of [[17,17],[14,55],[55,14]]){
    disc('#4f321f',p[0],p[1],4.4);disc('#b78d4c',p[0]-.6,p[1]-1.1,3.1);
    disc('#f3d897',p[0]-1.2,p[1]-2,1.6);
  }
}
function frame(){
  const night=moonPlate();
  art='<defs><linearGradient id="brass" x1="0" x2=".22" y1="0" y2=".92"><stop stop-color="#8c6738"/><stop offset=".3" stop-color="#d3af6d"/><stop offset=".7" stop-color="#b4884f"/><stop offset="1" stop-color="#805525"/></linearGradient>'+
    '<clipPath id="bed"><rect width="900" height="900"/></clipPath></defs>';
  translate(edge,edge);group('clip-path="url(#bed)"');art+=night;end();end();
  for(let i=0;i<4;i++){
    group('transform="rotate('+(i*90)+' 512 512)"');
    const dark=i===1||i===2;
    path(dark?'#422110':'#c68148','M0 0H1024L1016 8H8Z');
    path(dark?'#ae6738':'#552918','M51 51H973L962 62H62Z');
    line('#2e1c0f','M7 7L61 61 M47 47H977 M17 17H1007',2);
    line('#e6b56e','M19 19H1005 M44 44H980',1.73);
    line('#3e2515','M7 8H1016',2);
    line('#eeb976','M53 53H970',1.21);
    line('#26160e','M61 61H963',3);
    corner();
    end();
  }
  return art;
}

// A small italic alphabet with blunt entry strokes and a knife-cut eye.
// Coordinates use a 100 by 132 em box and a common baseline at 103.
const bowl='M77 51C69 29 48 36 33 53C19 69 15 99 30 104C45 109 62 86 72 72L68 64C59 82 43 99 37 94C29 87 42 53 54 46C63 40 68 45 70 55Z';
const stem='M71 42L84 38L73 89Q71 98 84 84L87 88Q70 110 61 103Q56 100 61 83Z';
const right='M33 91C39 63 57 35 73 37C92 39 90 70 73 90Q52 113 30 101L34 92C54 116 81 51 68 47C60 44 44 63 38 90Z';
const tall='M27 11L57 5L36 99L25 103Q22 101 24 91L40 19Q41 15 26 16Z';
const glyphs=[
  [bowl+stem, -2, -4],
  [right+tall, 1, 7],
  ['M79 49C80 33 55 30 35 50C17 69 17 103 38 105Q58 108 73 84L69 80Q53 98 43 94C22 85 58 22 66 49C67 61 78 60 79 49Z',3,-4],
  [bowl+'M64 12L93 5L73 88Q70 98 84 84L87 88Q70 109 61 103Q56 100 61 83L77 19Q78 15 64 16Z',-4,7],
  ['M35 74C82 68 92 43 71 37C37 26 4 93 34 104Q52 111 74 85L71 81C55 97 30 105 38 68C44 41 66 34 66 48Q65 62 33 69Z',1,-4],
  ['M21 125C29 139 35 120 37 102L47 47H34L36 40H48Q57 0 82 5C101 8 86 28 79 18Q64 -3 61 40H78L75 47H60L50 101C45 128 30 143 15 136Q5 131 11 123Q16 119 21 125Z',2,3],
  [bowl+'M71 42L84 38L68 109Q61 140 32 138Q7 135 12 122Q16 115 25 123C38 146 52 124 55 106Z',-1,-9],
  [tall+'M36 80C49 49 70 28 82 40C91 49 64 98 78 91L87 82L90 86Q75 107 64 103Q56 100 62 83L70 54C74 35 43 66 35 98Z',-1,7],
];
function slips(){
  art='';
  group('opacity=".62"');
  skyline([[0,240],[45,222],[73,233],[97,225],[129,249],[224,198],[248,209],[269,193],[342,243],
    [406,228],[445,245],[517,209],[544,225],[609,183],[638,214],[702,235],[801,200],[836,218],[894,203],[900,207]],
    300,'#c69155',['#ddad71','#7d5e3d','#936633'],mist,3);
  skyline([[0,230],[50,253],[87,249],[101,255],[148,248],[202,261],[268,229],[314,248],[367,241],[467,276],[515,257],[574,235],[619,251],
    [688,228],[724,242],[802,234],[866,256],[901,243]],301,'#83764f',['#9c8960','#6d613e','#534933'],'#e8c083',4);
  for(let i=0;i<78;i++){
    const x=range(-14,850),y=range(249,303);
    path(one([mist,'#c8995a','#d5ad6f']),'M'+pt(x,y)+'l'+pt(range(30,126),-3)+' l-70 5Z');
  }
  birds(40,194,.63,'#683d22');
  birds(682,188,.52,'#754222');
  end();
  art+='<defs><clipPath id="middle"><rect y="302" width="900" height="296"/></clipPath></defs>';
  group('opacity=".65" clip-path="url(#middle)"');
  path('#a5753b','M0 562L74 553L128 557L232 528L318 577H377L474 543L528 555L567 546L637 557L763 530L900 539V600H0Z');
  for(let i=0;i<196;i++){
    const x=range(1,898), y=range(558,604)+Math.cos(x*.019)*11;
    const ink=one(['#655836','#887344','#c79654']);
    path(ink,'M'+pt(x,y)+' l'+pt(range(-1.3,1.3),range(-22,-5))+' l1 24Z');
    canopy(x,y,range(7,23),range(2,8),ink,'#b9a36d');
  }
  pine(324,599,.7,.65,'#5f512b','#9c8152');
  pine(883,616,-.75,.75,'#524424','#a47847');
  end();
  group('opacity=".7"');
  for(let i=0;i<123;i++){
    const x=range(-25,590),y=range(826,896);
    path(one(['#a66e36','#8b643c',mist]),'M'+pt(x,y)+' l'+pt(range(20,94),-2)+' l-40 3Z');
  }
  path('#655c3c','M0 818L38 835L117 868L147 867L263 898H0Z');
  pine(10,840,.44,.54,'#645630','#ae8854');
  path('#67513b','M355 847L404 846L426 838L410 854L373 856Z');
  line('#9b6738','M385 850V795 M385 812L401 846',2);
  path('#faf0be','M382 801Q362 817 360 838L382 843Z');
  end();
  // Shallow double bevel on each of the eight separate blocks.
  for(let i=0;i<8;i++){
    translate(i%3*300,Math.floor(i/3)*300);
    for(let k=0;k<4;k++){
      group('transform="rotate('+(90*k)+' 150 150)"');
      path(one(k===1||k===2?['#88532e','#995329']:['#f0c681','#ffdc9b']),
        'M1 1H299L290 10H10Z');
      line('#774321','M10 10H290',1);
      line('#80552f','M21 21H279',1.62);
      line('#f1ce88','M23 23H277',1);
      end();
    }
    const [glyph,dx,dy]=glyphs[i];
    const s=1.54,x=150 - 50*s+dx, y=133-66*s+dy;
    translate(x+1.8,y+2.6,s,s);
    for(const stroke of glyph.split(/(?=M)/))path('#fbe1ad',stroke);
    end();
    translate(x,y,s,s);
    for(const stroke of glyph.split(/(?=M)/))path(i>5?'#8e2f1d':'#29231a',stroke);
    end();end();
  }
  return art;
}

async function press(name,size,data,frame=false) {
  const {input,raw}=wood(size,frame);
  const print=sharp(input,{raw}).composite([{input:svg(data,size)}]);
  const plate=await print.png().toBuffer();
  const file=directory+name;
  const a=await sharp(plate).webp({quality:91,effort:6}).toFile(file+'.webp');
  const b=await sharp(plate).resize(size/2).webp({quality:84,effort:6}).toFile(file+'-small.webp');
  console.log(name,a.size,b.size);
}
await press('night',1024,frame(),true);
await press('day',900,slips());
