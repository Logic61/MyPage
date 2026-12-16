// The nine diagrams in Graph Theory I and Communication Networks use a
// small, well defined subset of Mermaid. Only recognise these compositions.
// An unfamiliar syntax or topology falls back intact to the code fence.
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const vertex = /^([a-zA-Z]\w*)(?:\(\(([^()]*)\)\)|\(([^()]*)\)|\[([^\]]*)\])?/;

export function readLines(source) {
  const lines=source.trim().split(/\r?\n/).map(s=>s.trim());
  if(!/^graph (TD|LR)$/.test(lines.shift())) return;
  const names=new Map(), edges=[];
  for(let line of lines) {
    if(!line || /^(%%|end$|subgraph\s+)/.test(line))continue;
    if(/^linkStyle default (marker-end:none|interpolate linear)$/.test(line)
      ||/^style L[01]_0 fill:#fff,stroke:#333$/.test(line)
      ||/^linkStyle [\d,]+ stroke:#\d{3},stroke-(width:2px|dasharray: 5 5);$/.test(line))continue;
    let last, style;
    while(line) {
      const match=line.match(vertex);
      if(!match)return;
      const [,id,double,round,box]=match;
      if(last===id)return;
      const label=double??round??box;
      if(label!==undefined || !names.has(id))names.set(id,(label??id).trim());
      if(last && style!=='~~~')edges.push({from:last,to:id,style});
      last=id;
      line=line.slice(match[0].length).trimStart();
      if(!line)break;
      style=line.slice(0,3);
      if(!['===','---','-.-','-->','~~~'].includes(style))return;
      line=line.slice(3).trimStart();
      if(!line)return;
    }
  }
  return {names,edges};
}

const sub = n => String.fromCodePoint(0x2080+n);
const indices = (size,start=0) => Array.from({length:size},(_,i)=>i+start);
const same=(keys,names)=>keys.length===names.size && keys.every(k=>names.has(k));

export function diagramPlan({names,edges}) {
  const nodes=new Map(), headers=[];
  const put=(id,x,y,label=names.get(id),width=0,role='')=>nodes.set(id,{id,x,y,label,width,role});
  const heading=(x,text)=>headers.push({x,text});
  const finish=(key,width,height,zh,en,mode='')=>{
    if(!same([...nodes.keys()],names))return;
    // Do not substitute familiar labels, or name a different diagram after
    // this one just because the node identifiers happen to coincide.
    const counts={adjacency:7,colour:6,pairing:4,quartet:6,tree:6,switch:6,grid:24,butterfly:24,wings:24};
    if(counts[key]!==edges.length)return;
    if([...nodes.values()].some(({id,label})=>label!==names.get(id)&&names.get(id)!==id))return;
    if(new Set(edges.map(({from,to})=>from+':'+to)).size!==edges.length)return;
    if(key==='colour'&&edges.some(({from,to})=>from[0]!=='U'||to[0]!=='V'||from[1]===to[1]))return;
    if(key==='butterfly'&&indices(4).some(i=>names.get('L1_'+i)!==i.toString(2).padStart(2,'0')))return;
    return {key,width,height,zh,en,nodes,headers,mode,edges};
  };
  if(same(indices(7,1).map(n=>'x'+n),names)){
    // The four-cycle and the three branches are visible without crossings.
    [[63,55],[63,176],[179,55],[179,176],[291,55],[291,176],[396,55]]
      .forEach(([x,y],i)=>put('x'+(i+1),x,y,'x'+sub(i+1)));
    return finish('adjacency',456,228,'顶点与边','Vertices and edges');
  }
  if(same(['A','B','C','D'],names)){
    put('A',180,36);put('B',312,219);put('C',48,219);put('D',180,151);
    return finish('quartet',360,258,'四个顶点的完全图','The complete graph on four vertices');
  }
  if(same([...'ABCDEFG'],names)){
    put('A',212,34);put('B',120,124);put('C',304,124);
    [...'DEFG'].forEach((s,i)=>put(s,74+i*92,211));
    return finish('tree',424,250,'二叉树','Binary tree');
  }
  if(names.has('U1')&&names.has('V1')){
    const hub=names.has('Switch'),n=names.has('U3')?3:2;
    const greedy=!hub&&n===3, start=greedy?99:80, end=greedy?305:328;
    for(const group of ['U','V']){
      const x=group==='U'?start:end;
      heading(x,group);
      for(const i of indices(n,1))put(group+i,x,73+82*(i-1),hub?names.get(group+i):group+sub(i),0,greedy?'colour':'');
    }
    if(hub)put('Switch',204,155,'Switch',86);
    return hub?finish('switch',408,281,'输入、交换机与输出','Inputs, switch and outputs')
      :greedy?finish('colour',404,281,'贪心着色','Greedy colouring','colour')
      :finish('pairing',408,198,'两个集合之间的配对','Pairing two sets');
  }
  if(names.has('A11')&&names.has('A44')){
    for(const row of indices(4,1))for(const col of indices(4,1)){
      const id='A'+row+col;
      put(id,63+(col-1)*104,42+(row-1)*81,names.get(id),row===4&&col===1?95:row===4||col===1?66:0);
    }
    return finish('grid',432,330,'二维网格','Two-dimensional mesh');
  }
  if(names.has('L0_0')&&names.has('L2_3')){
    const butterfly=names.has('In0');
    for(const i of indices(4)){
      const y=66+69*i;
      put((butterfly?'In':'I')+i,45,y,'In '+i,70,'in');
      put((butterfly?'Out':'O')+i,455,y,'Out '+i,76,'out');
      for(const l of indices(3))put('L'+l+'_'+i,139+l*111,y);
    }
    for(const l of indices(3))heading(139+l*111,'L'+sub(l));
    // Respect the actual connections drawn in each entry, even if they
    // differ from a canonical network of the same name.
    return finish(butterfly?'butterfly':'wings',500,319,
      butterfly?'蝴蝶网络':'前后两段的连线',butterfly?'Butterfly network':'Connections between stages','route');
  }
}

function stroke({from,to,style},nodes){
  const a=nodes.get(from),b=nodes.get(to),dx=b.x-a.x,dy=b.y-a.y;
  const l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l;
  const radius=b.width ? Math.min(b.width*.5/Math.abs(ux),21/Math.abs(uy)):22;
  const x=b.x-ux*radius,y=b.y-uy*radius;
  const tip=style==='-->'?'<path class="arrow-tip" d="M'+x+' '+y+'l'+(-12*ux+5*uy)+' '+(-12*uy-5*ux)+'l'+(-10*uy)+' '+(10*ux)+'Z"/>':'';
  const kind=style==='-.-'?'skip':style==='==='?'through':'edge';
  return '<g class="'+kind+'" data-from="'+from+'" data-to="'+to+'"><path d="M'+a.x+' '+a.y+'L'+x.toFixed(2)+' '+y.toFixed(2)+'"/>'+tip+'</g>';
}

function vertexInk({id,x,y,width,label,role}){
  const shape=width?'<rect width="'+width+'" height="42" x="'+(-width/2)+'" y="-21" rx="5"/>':'<circle r="22"/>';
  const order=role==='colour'?'<text class="graph-number" y="6" x="'+(id[0]==='U'?-48:48)+'"></text>':'';
  const hit=role?'<rect class="graph-hit" x="-38" y="-33" width="76" height="66"/>':'';
  const ring=id.startsWith('L1_')?'<circle class="graph-jam" r="29" />':'';
  return '<g transform="translate('+x+' '+y+')" data-vertex="'+id+'"'+(role?' data-tap="'+role+'"':'')+'>'+
    shape+'<text y="7">'+escape(label)+'</text>'+order+hit+ring+'</g>';
}

export function inkDiagram(source,en=false) {
  const graph=readLines(source);
  const plan=graph&&diagramPlan(graph);
  if(!plan)return;
  const t=(a,b)=>en?b:a;
  const {width,height,headers,nodes,edges,key,mode}=plan;
  const label=t(plan.zh,plan.en);
  const head=headers.map(({x,text})=>'<text class="graph-head" x="'+x+'" y="24">'+text+'</text>').join('');
  const picture='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+
    '" width="'+width+'" height="'+height+'" role="group" aria-label="'+label+'"><title>'+label+'</title>'+
    head+edges.map(e=>stroke(e,nodes)).join('')+[...nodes.values()].map(vertexInk).join('')+'</svg>';
  const caption=mode?'<div data-ink-play hidden><span role="status"></span><div>'+
    (mode==='colour'?'<button type="button" data-alternate>'+t('换个顺序','Change order')+'</button>':'')+
    (key==='butterfly'?'<button type="button" data-second-route hidden>'+t('再走一路','Trace another')+'</button>':'')+
    '<button type="button" data-unpick>'+t('清空','Clear')+'</button></div></div>':'';
  const text='<details><summary>'+t('原图代码','Diagram source')+'</summary><pre tabindex="0"><code class="source-lines">'+escape(source)+'</code></pre></details>';
  return '<figure class="ink-figure" id="drawing-'+key+'" data-ink-figure="'+key+'" data-model="'+mode+'"><div class="diagram-plate">'+
    picture+'</div><figcaption><span>'+label+'</span>'+text+'</figcaption>'+caption+'</figure>';
}
