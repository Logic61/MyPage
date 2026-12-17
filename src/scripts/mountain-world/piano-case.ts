import * as THREE from 'three';
import { batch, joinery, panelTexture } from './joinery';
import { manual, seatInput } from './manual';
import { bindDream, buildVirginal } from './virginal';
import { LANTERN_FLOOR as floor, LANTERN_HOUSE as plan } from './hall-terrace';
import type { LanternOptions } from './lantern-house';
import type { Finishes } from './lantern-finishes';
import { spiderLilies } from './piano-flowers';

export type CabinetAction = 'projector'|'album'|'piano'|'etude'|'score'|'study'|'letters';
export type OpenCabinet = (action:CabinetAction, focus?:string)=>void;
const V=THREE.Vector3;

/** Retain the natural-key spacing right through the short bottom octave.
 * The same pitch numbers are used by the keyboard in the reading view. */
export function buildPiano(parent:THREE.Group, m:Finishes, options:LanternOptions, open:OpenCabinet) {
  const {environment,furniture,base,roll}=options;
  const originX=plan.x+4.79, originZ=plan.z-.19;
  const frame=new THREE.Group(), score=new THREE.Group(), keys=new THREE.Group(),piano=new THREE.Group();
  frame.name='Upright · fluted walnut case and seat';
  keys.name='Upright · A0 to C8';
  score.name='Frédéric Chopin · Op. 10 No. 12';
  piano.add(frame,score,keys);
  piano.position.set(originX,floor,originZ);piano.rotation.y=-Math.PI/2;
  parent.add(piano);
  const {block,turned,cylinder,dowel}=joinery(frame);
  const black=m.keep(new THREE.MeshStandardMaterial({color:0x161819,roughness:.273,metalness:.085}));
  const ivory=m.keep(new THREE.MeshStandardMaterial({color:0xeee5ca,roughness:.345,emissive:0xffdda3,emissiveIntensity:.135}));
  const velvet=m.keep(new THREE.MeshStandardMaterial({color:0x822f27,roughness:.91}));
  const leather=m.keep(new THREE.MeshStandardMaterial({color:0x2b2625,roughness:.55}));
  const {ebony,wood,gold}=m;
  const signs=[-1,1];
  // Soundboard, kick board, keyboard bed and hinged front.
  block(ebony,0,.664,-.153,1.492,1.217,.333,.019);
  block(wood,0,.362,.017,1.352,.529,.036,.009);
  block(ebony,0,.376,.038,1.275,.431,.021,.014);
  block(ebony,0,.091,.052,1.419,.063,.126,.007);
  block(ebony,0,.662,.17,1.551,.084,.384,.013);
  block(black,0,.707,.256,1.246,.011,.182);
  block(ebony,0,.942,.047,1.396,.391,.075,.012);
  block(wood,0,1.12,.092,1.359,.235,.039,.01);
  block(ebony,0,1.124,.117,1.29,.192,.021,.014);
  block(ebony,0,1.292,-.107,1.568,.061,.498,.014);
  block(wood,0,1.256,-.105,1.547,.024,.474,.007);
  block(gold,0,1.247,.13,1.506,.003,.007);
  block(ebony,0,.81,.125,1.241,.116,.066,.006);
  block(velvet,0,.762,.17,1.246,.013,.009);
  block(gold,0,.843,.163,.415,.004,.004);
  cylinder(gold,0,.815,.16,.018,.008,10).rotation.x=Math.PI/2;
  for(const k of signs){
    // The carved cheeks carry the keybed all the way to the feet.
    const x=k*.702;
    block(ebony,x,.705,-.067,.107,1.142,.395,.011);
    block(ebony,x,.734,.205,.141,.117,.328,.012);
    block(wood,x,.786,.248,.131,.031,.244,.006);
    block(ebony,x,.088,.137,.127,.081,.466,.016);
    for(const z of [-.213,.288]){
      cylinder(gold,x,.037,z,.036,.043,12).rotation.z=Math.PI/2;
      block(ebony,x,.103,z,.119,.095,.113,.013);
    }
    turned(ebony,x,.133,.269,[[.049,0],[.048,.061],[.054,.069],[.034,.087],[.031,.288],[.046,.339],[.056,.356],
      [.048,.378],[.062,.42],[.051,.471],[.055,.512],[.053,.523]]);
    for(const y of [.19,.486,.582])cylinder(gold,x,y,.269,.055,.008);
    cylinder(gold,k*.648,.982,.108,.009,.146).rotation.z=Math.PI/2;
    for(let j=0;j<4;j++)cylinder(wood,x+(j-1.5)*.02,1.055,.133,.006,.299,8);
    block(gold,x,.882,.134,.081,.005,.008);
    block(gold,x,1.211,.134,.081,.005,.008);
  }
  for(const dx of [-.071,0,.071]) {
    block(black,dx,.114,.118,.047,.037,.021,.004);
    block(gold,dx,.109,.186,.023,.02,.137,.008).rotation.x=.075;
    const pad=joinery(frame).put(gold,new THREE.SphereGeometry(.022,16,9),dx,.103,.266);
    pad.scale.set(1.04,.554,2.213);
  }
  const press=manual(keys,ivory,black,'upright');
  // A pivoting reading light is clamped to the upper lid. The shade has a
  // real open underside and a lighter interior facing the sheet music.
  cylinder(gold,0,1.337,-.018,.084,.027);
  cylinder(ebony,0,1.352,-.018,.061,.014);
  dowel(gold,new V(0,1.352,-.018),new V(0,1.518,-.018),.009,10);
  dowel(gold,new V(0,1.518,-.018),new V(0,1.493,.244),.011,10);
  for(const point of [[1.518,-.018],[1.493,.244]]){
    cylinder(gold,0,point[0],point[1],.024,.051).rotation.z=Math.PI/2;
  }
  const shade=joinery(frame).put(m.patina,new THREE.CylinderGeometry(.051,.051,.481,24,1,true,-Math.PI/2,Math.PI),
    0,1.433,.246);
  shade.rotation.set(-1.42,0,Math.PI/2,'XYZ');
  const liner=m.keep(new THREE.MeshStandardMaterial({
    color:0xffe0a8,roughness:.52,side:THREE.BackSide,emissive:0xffc274,emissiveIntensity:1.12,
  }));
  const inside=joinery(frame).put(liner,new THREE.CylinderGeometry(.049,.049,.472,24,1,true,-Math.PI/2,Math.PI),
    0,1.433,.246);
  inside.rotation.copy(shade.rotation);
  for(const end of signs){
    const y=1.433+.0077*end,z=.246-.05*end;
    dowel(gold,new V(-.241,y,z),new V(.241,y,z),.0033,8);
    cylinder(gold,end*.252,1.433,.246,.023,.018,16).rotation.z=Math.PI/2;
    cylinder(ebony,end*.264,1.433,.246,.013,.008,12).rotation.z=Math.PI/2;
  }
  for(const s of signs)cylinder(gold,.241*s,1.433,.246,.052,.009,20).rotation.z=Math.PI/2;
  cylinder(m.lamp,0,1.423,.246,.021,.471,16).rotation.z=Math.PI/2;
  spiderLilies(frame,m,-.568,1.324,-.062);
  // Pyramid metronome, with an ivory scale and sliding brass weight.
  const metro=joinery(frame).put(wood,new THREE.CylinderGeometry(.024,.091,.229,4,1,false,Math.PI/4),.562,1.437,-.017);
  metro.scale.z=.94;
  block(ivory,.562,1.454,.029,.025,.19,.004).rotation.x=-.211;
  block(gold,.562,1.451,.04,.006,.202,.007).rotation.z=-.18;
  block(gold,.573,1.498,.046,.027,.027,.012,.002);
  for(let i=0;i<12;i++)block(ebony,.554,1.383+.012*i,.047-.00258*i,.008,.001,.004);
  // Book rest tilted back, with a brass stop below the two facing pages.
  const paper=joinery(score),pages: THREE.MeshStandardMaterial[]=[];
  paper.block(ebony,0,1.024,.177,.575,.381,.028,.011).rotation.x=-.169;
  paper.block(wood,0,.839,.216,.634,.026,.129,.006);
  paper.block(gold,0,.856,.276,.628,.009,.006);
  for (const k of signs) {
    const page=m.keep(new THREE.MeshStandardMaterial({color:0xfff2ce,emissive:0xffe2ad,emissiveIntensity:.295,roughness:.91}));
    pages.push(page);
    const p=paper.block(ivory,k*.122,1.021,.21,.242,.343,.012,.003);
    p.rotation.set(-.169,-k*.078,0,'XYZ');
    const sheet=paper.put(page,new THREE.PlaneGeometry(.242,.343,16,8),k*.122,1.022,.217);
    const points=sheet.geometry.getAttribute('position');
    for(let i=0;i<points.count;i++){
      const t=.5+k*points.getX(i)/.242;
      points.setZ(i,.009*Math.sin(t*Math.PI)+.0025);
    }
    sheet.geometry.computeVertexNormals();
    sheet.rotation.copy(p.rotation);
  }
  const seat=new THREE.Group(),bench=joinery(seat),book=bindDream(m);
  seat.name='照影轩 · piano stool';piano.add(seat,book);
  // Seat on four tapered legs. Avoid making the walk require a sidestep
  // between the pedals and the bench.
  bench.block(ebony,0,.407,.96,.716,.085,.36,.012);
  bench.block(leather,0,.468,.96,.746,.093,.391,.039);
  for(const k of signs){
    for(const d of signs){
      const x=k*.301,z=.96+d*.126;
      bench.turned(ebony,x,0,z,[[.028,0],[.027,.029],[.019,.077],[.034,.282],[.043,.316],[.042,.389]],8);
      bench.cylinder(gold,x,.023,z,.029,.011,8);
    }
    for(let i=0;i<5;i++)bench.cylinder(ebony,(i-2)*.128,.515,.96+k*.077,.008,.002);
    bench.dowel(gold,new V(.33*k,.41,.96),new V(.37*k,.41,.96),.018);
    bench.cylinder(ebony,.369*k,.41,.96,.038,.029).rotation.z=Math.PI/2;
  }
  for(const g of [frame,score,seat])batch(g);
  const spool=makePlayer(piano,m,roll);
  const virginal=buildVirginal(piano,m,base,ivory);
  environment.colliders.push(
    {x:originX-.026,z:originZ,halfX:.359,halfZ:.774},
    {x:originX-.96,z:originZ,halfX:.205,halfZ:.385},
    {x:originX-.566,z:originZ,halfX:.197,halfZ:.342}
  );
  const approach=new V(originX-1.591,floor,originZ);
  furniture.interactions.push(
    {id:'piano',kind:'instrument',position:new V(originX-.235,floor+.748,originZ-.204),approach,
      get label(){return roll?.virginal?'试弹羽管键琴':'试琴与记谱';},
      get labelEn(){return roll?.virginal?'Play the harpsichord':'Play the piano';},
      meshes:[frame,keys,virginal.body,virginal.keys],radius:2.37,
      activate:()=>roll?.virginal?open('piano','dream'):open('piano')},
    {id:'piano-seat',kind:'bench',position:new V(originX-.98,floor+.515,originZ-.082),approach:approach.clone(),
      label:'坐在琴前',labelEn:'Sit at the keys',meshes:[seat],radius:2.28,
      get sitPosition(){return new V(originX-1.003,floor+.515,originZ+(roll?.virginal?.083:0));},
      sitYaw:-Math.PI/2,sitPitch:-.382},
    {id:'dream',kind:'print',position:new V(originX-.993,floor+.539,originZ+.225),approach:approach.clone(),
      get label(){return roll?.virginal?'合上《幻梦》，回到钢琴':'翻开《幻梦》';},
      get labelEn(){return roll?.virginal?'Return to the piano':'Open Phantom Dream';},
      meshes:[book],radius:2.26,activate:()=>roll?.virginal?open('piano'):open('piano','dream')},
    {id:'piano-roll',kind:'print',position:new V(originX-.04,floor+1.422,originZ-.354),
      approach:new V(originX-1.42,floor,originZ-.69),meshes:[spool.body],radius:2.38,
      get label(){return roll?.playing?'收起琴声':roll?.present?'听上次的琴卷':'在纸卷上记一段'},
      get labelEn(){return roll?.playing?'Stop the roll':roll?.present?'Play your roll':'Write a piano roll'},
      activate:()=>{if(roll?.present)roll.listen();else open('piano','paper');}},
    {id:'etude',kind:'print',position:new V(originX-.229,floor+1.019,originZ+.115),approach:approach.clone(),
      get label(){return roll?.virginal?(roll.playing?'暂歇':'听巴赫的前奏曲'):'打开曲库';},
      get labelEn(){return roll?.virginal?(roll.playing?'Pause':'Play Bach’s Prelude'):'Open the score library';},
      meshes:[score,virginal.lid],radius:2.38,activate:()=>roll?.virginal?roll.recital():open('piano','library')}
  );
  let leftPage=0, moving=false, primed=false;
  const sheets=new Map<number,THREE.Texture>();
  function setSheet(page:THREE.MeshStandardMaterial,t:THREE.Texture){
    if(!page.map)page.needsUpdate=true;
    page.map=page.emissiveMap=t;
  }
  function update(near:boolean,eye:THREE.Vector3,night:number,reduced:boolean){
    const changed=!!roll?.virginal;
    frame.visible=!changed;
    keys.visible=score.visible=spool.body.visible=near&&!changed;
    book.visible=near;
    if(roll?.playing&&(eye.x<originX-9||eye.z>plan.z+plan.halfZ+.35))roll.stop();
    const sounding=!!roll?.playing&&!reduced;
    const demo=roll?.demo?.active()&&!reduced?roll.demo.pressed:undefined;
    const strikes=demo??(sounding?roll?.pressed:undefined);
    if(!primed&&roll?.present&&(eye.x-originX)**2+(eye.z-originZ)**2<5.2**2){
      primed=true;roll.prepare();
    }
    const hand=!reduced?roll?.bench?.heights():undefined;
    virginal.update(changed,night,sounding?roll?.pressed:undefined,hand);
    if(near){
      ivory.emissiveIntensity=.105+night*.126;
      if(!changed)spool.update(sounding);
    }
    if(((strikes||hand)&&!changed)||moving)press(!changed?strikes:undefined,hand);
    moving=(!!strikes||!!hand)&&!changed;
    if(!near||changed)return;
    const opening=2*Math.floor(((roll?.sheet??1)-1)/2)+1;
    if(opening===leftPage)return;
    leftPage=opening;
    pages.forEach((p,i)=>{
      const number=opening+i,t=sheets.get(number);
      if(t){setSheet(p,t);return;}
      m.load(base+'/world/music/chopin-'+number+'.webp',paper=>{
        sheets.set(number,paper);
        if(opening===leftPage)setSheet(p,paper);
      });
    });
  }
  return {update,stool:seatInput(keys,virginal.keys,roll)};
}

/** Brass spools on a canted tray. Each perforation has the visitor's real
 * onset, pitch and duration. The empty tray carries only its guide ruling. */
function makePlayer(piano:THREE.Group,m:Finishes,roll:LanternOptions['roll']){
  const body=new THREE.Group(), cradle=new THREE.Group();
  body.name='琴卷 · paper transport';
  body.position.set(-.354,1.423,.014);
  body.rotation.x=-.645;
  piano.add(body);body.add(cradle);
  const {block,cylinder}=joinery(cradle);
  const w=.193, h=.151;
  block(m.ebony,0,0,-.014,.243,.187,.03,.006);
  for(const side of [-1,1]){
    block(m.gold,side*.109,0,.003,.007,.187,.011,.002);
    block(m.ebony,side*.096,-.029,-.053,.021,.097,.053,.004).rotation.x=.645;
    cylinder(m.gold,0,side*.078,.008,.007,.273,10).rotation.z=Math.PI/2;
    cylinder(m.gold,.135*side,.078,.008,.015,.01).rotation.z=Math.PI/2;
    cylinder(m.silk,0,side*.078,.008,.015,.195).rotation.z=Math.PI/2;
  }
  batch(cradle);
  const texture=m.image(panelTexture(384,300,()=>{}));
  const sheet=m.keep(new THREE.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffd18b,emissiveIntensity:.34,roughness:.84}));
  const parts=joinery(body);
  parts.put(sheet,new THREE.PlaneGeometry(w,h),0,0,.017);
  const reader=parts.block(m.red,0,-.06,.022,.207,.003,.002);
  const canvas=texture.image as HTMLCanvasElement, ctx=canvas.getContext('2d');
  let last:readonly import('./piano-roll').Cut[]|undefined;
  function print(cuts:readonly import('./piano-roll').Cut[]){
    if(!ctx)return;
    ctx.fillStyle='#f4e2bd';ctx.fillRect(0,0,384,300);
    for(let i=0;i<26;i++){
      ctx.fillStyle=i%5?'#e8d2ac':'#c3a573';ctx.fillRect(16+14*i,0,1,300);
    }
    ctx.fillStyle='#643926';
    for(let i=0;i<14;i++)for(const x of [4,375])ctx.fillRect(x,8+i*21,5,10);
    const length=cuts.reduce((n,c)=>Math.max(c.end,n),1);
    const lo=Math.min(57,...cuts.map(c=>c.pitch)),hi=Math.max(72,...cuts.map(c=>c.pitch));
    for(const c of cuts){
      ctx.fillStyle=c.pitch%12===0?'#aa4430':'#2f2622';
      ctx.fillRect(25+(c.pitch-lo)*321/(hi-lo),7+276*c.at/length,12,Math.max(9,276*(c.up-c.at)/length));
    }
    texture.needsUpdate=true;
  }
  const blank:never[]=[];
  return {body,update(sounding:boolean){
    const cuts=roll?.cuts??blank;
    if(last!==cuts){last=cuts;print(cuts);}
    reader.position.y=sounding?h*(.48-.928*(roll?.position??0)):-.062;
  }};
}
