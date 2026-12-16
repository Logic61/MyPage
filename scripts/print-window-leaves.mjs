// Optional studio press. Exposes no source text to the public directory:
// only still-published excerpts are copied by pages/world/west/[file].ts.
import {windowLeaves} from '../src/data/window-leaves.ts';
import {plate,glaze} from './press/window-blocks.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import sharp from 'sharp';
const root=fileURLToPath(new URL('../',import.meta.url));
const target=root+'src/assets/window/';
mkdirSync(target,{recursive:true});
const type=JSON.parse(process.env.WEST_OUTLINES?readFileSync(process.env.WEST_OUTLINES,'utf8'):
  execFileSync('python',[root+'scripts/window-type.py'],{encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'},maxBuffer:4000000}));
const ink='#1e2c2d', light='#674d33', seal='#ab3826';
const svg=(layer,w=1440,h=960)=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w*1.5+'" height="'+h*1.5+'" viewBox="0 0 '+w+' '+h+'">'+layer+'</svg>');
const path=(d,x,y,s,c)=>'<path d="'+d+'" transform="translate('+x+' '+y+') scale('+s+' '+(-s)+')" fill="'+c+'"/>';
function mark(ch,x,y,size,colour=ink,font='ink',rotation=0) {
  const [d,em,,[x0,y0,x1,y1]]=type[font][ch]??type.song[ch];
  const scale=size/em;
  return '<g transform="translate('+x+' '+y+') rotate('+rotation+')">'+path(d,-(x0+x1)*scale/2,(y0+y1)*scale/2,scale,colour)+'</g>';
}
function roman(text,x,y,size,face='roman',colour=ink,measure=false,tracking=0){
  let result='',advance=0;
  for(const ch of text){
    const [d,em,width]=type[face][ch];
    if(!measure&&d)result+=path(d,x+advance,y,size/em,colour);
    advance+=size*width/em+tracking;
  }
  return measure?advance:result;
}
function wrap(text,width,size,face){
  const rows=[];
  let row='';
  for(const word of text.split(' ')){
    const next=(row?row+' ':'')+word;
    if(row&&roman(next,0,0,size,face,null,true)>width){
      rows.push(row);row=word;
    }else row=next;
  }
  rows.push(row);
  // A verse can continue on an indented line. Balance the last pair
  // before leaving a single verb or noun at the bottom of the leaf.
  const n=rows.length;
  const measure=s=>roman(s,0,0,size,face,null,true);
  if(n>1&&measure(row)<width*.52){
    const words=rows[n-2].split(' ');
    while(words.length>1){
      const upper=words.slice(0,-1).join(' '),lower=words.at(-1)+' '+rows[n-1];
      if(measure(lower)>width||Math.abs(measure(upper)-measure(lower))>Math.abs(measure(rows[n-2])-measure(rows[n-1])))break;
      rows[n-2]=upper;rows[n-1]=lower;words.pop();
    }
  }
  return rows;
}
function chop(x,y,s=1) {
  // A square relief cut of the site's name. Deliberate nicks at the
  // foot of the border distinguish it from a person's signature.
  return '<g transform="translate('+x+' '+y+') rotate(-1.5) scale('+s+')">'+
    '<path fill="'+seal+'" d="M0 1L34 0L37 2L50 1L49 68L50 85L47 85L46 88L43 86L27 88L17 86L3 87L1 84Z"/>'+
    '<path fill="none" stroke="#f6d1a5" stroke-width="1.2" d="M4 5L45 4L45 82L5 83Z"/>'+
    mark('留',25,25,34,'#fce7bc')+mark('云',24,63,37,'#fce7bc')+
    '<path fill="#f9e3b7" d="M30 1L33 8L31 0M1 56L4 54L0 51M50 73L44 76L50 75M4 86L16 86L14 84Z"/></g>';
}
function verse(leaf,en){
  let data='';
  if(en){
    const size=leaf.key==='crow'?43:48;
    const body=leaf.en.map(row=>wrap(row,622,size,'roman'));
    const height=body.flat().length*size*1.22+(body.length-1)*10;
    const col=leaf.key==='light'?790:755;
    let y=411-height/2+size*.65;
    for(const row of body){
      for(let i=0;i<row.length;i++){
        data+=roman(row[i],col+(i?20:0),y,size);y+=size*1.22;
      }
      y+=10;
    }
    y+=38;
    for(const row of wrap(leaf.title[1],534,33,'italic')){
      data+=roman(row,col,y,33,'italic',light);y+=38;
    }
    data+=roman(leaf.date.replaceAll('-','  ·  '),col,y+11,24,'roman',light,false,2.4);
    return data+chop(1310,Math.min(797,y-63),.84);
  }
  const lines=leaf.zh.flatMap(s=>s.length>11&&s.includes('，')?s.match(/[^，]+，?/g):[s]);
  const max=Math.max(...lines.map(line=>[...line.replaceAll(/[，。？]/g,'')].length));
  const size=Math.min(91,696/max);
  const pitch=Math.min(152,size*1.58);
  for(let i=0;i<lines.length;i++){
    const x=1123+((lines.length-1)/2-i)*pitch;
    let y=427-(max-1)*size*.495+i*25;
    let j=0;
    for(let ch of lines[i]){
      const a=Math.cos(j*3.4+i*1.3)*2.8;
      if(ch==='《'||ch==='》'){
        data+=mark(ch,x,y-size*.14,size*.56,light,'song',90);y+=size*.4;
      }else if('，。？'.includes(ch)){
        const question=ch==='？';
        data+=mark(ch,x+(question?2:size*.25),y-size*.22,size*(question?.64:.60),ink,'song');
        y+=size*.46;
      }else{
        const book='芣苢'.includes(ch);
        data+=mark(ch,x+a,y,size*(book?.78:1.03),ink,book?'song':'ink',a*.6);
        y+=size*(book?.83:1.005);
      }
      j++;
    }
  }
  const label=leaf.title[0],size2=label.length>9?31:34;
  const x=809;
  let y=718-size2*(label.length-1)*1.18;
  for(const ch of label){
    data+=mark(ch,x,y,ch==='·'?size2*.82:size2,light,'song');
    y+=size2*1.18;
  }
  return data+chop(x-22,761,.89);
}
let seed=61;
const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const grain=Array.from({length:2048},()=>roll()-.5);
function weave(v){
  const k=Math.floor(v),u=v-k;
  return grain[k&2047]*(1-u)+grain[(k+1)&2047]*u;
}
const u8=n=>Math.max(0,Math.min(255,Math.round(n)));
async function press(layer,file,w=1440,h=960,base=[247,240,218]){
  const {data:source,info}=await sharp(svg(layer,w,h)).flatten({background:{r:base[0],g:base[1],b:base[2]}}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;
  const buf=Buffer.alloc(width*height*3);
  seed=433;
  for(let y=0;y<height;y++) {
    // A faint laid pattern, with a sliding interruption at each chain line.
    const rib=weave(y*.39)*3.4+weave(y*.013)*3+weave(y*.0075)*2;
    for(let x=0;x<width;x++){
      const p=(y*width+x)*3;
      const edge=Math.max(0,1-Math.min(y,x,height-y,width-x)/11);
      const bond=rib+weave(x*.003+y*.012)*5+weave(y*.001+x*.02)*1.8+
        (x%109<2?-1.5:0)+weave(y*.6+x*.031)*2+(roll()-.5)*4.5-7*edge*edge;
      // The ink rides a little higher on a few fibres. Slightly ragged
      // outlines are strongest on solid black, barely present on paper.
      const bleed=(weave(x*.41+y*.05)+weave(y*.5+x*.07)+roll()-.5);
      const offset=Math.min(width-1,Math.max(0,x+Math.round(bleed*.7)))-x;
      const gap=roll()**9*.063;
      for(let c=0;c<3;c++){
        const tone=source[p+c]*.74+source[p+c+offset*3]*.26;
        buf[p+c]=u8(tone+bond+(base[c]-tone)*gap);
      }
    }
  }
  const size=(await sharp(buf,{raw:{width,height,channels:3}}).webp({quality:93,effort:5,smartSubsample:true}).toFile(file)).size;
  console.log(file.slice(root.length),size);
}
for(const leaf of windowLeaves){
  if(process.argv.length>2&&!process.argv.includes(leaf.key))continue;
  const picture=plate(leaf.key);
  for(const en of [false,true])
    await press(picture+verse(leaf,en),target+leaf.key+(en?'-en':'')+'.webp');
}

if(process.argv.length===2||process.argv.includes('rest')){
  const t=root+'public/world/west/';
  mkdirSync(t,{recursive:true});
  let art=glaze()+mark('诗',813,265,49)+mark('经',813,321,49);
  const column=(text,x,y,size,step,colour=ink)=>[...text].map((ch,i)=>mark(ch,x,y+i*step,size,colour,'song')).join('');
  art+=column('周南',627,609,27,37,light)+column('芣苢',625,708,38,48);
  art+=column('采采芣苢',542,618,53,65)+column('薄言采之',450,683,53,65);
  art+=column('车前',292,590,24,30,light);
  await press(art,t+'rest.webp',1024,1024);
}
