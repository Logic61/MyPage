import { inkDiagram } from './ink-diagrams.mjs';

const terms={
  abstract:['摘要','Abstract'],important:['要点','Important'],tip:['提示','Tip'],
  info:['说明','Note'],cite:['引文','Quotation'],check:['验证','Check'],
};
function marginalNote(node,en) {
  const first=node.children[0], line=first?.children?.[0];
  if(first?.type!=='paragraph'||line?.type!=='text')return;
  const marker=line.value.match(/^\[!([^\]\r\n]*)\][+-]?[ \t]*/);
  if(!marker)return;
  const kind=marker[1].trim(), common=terms[kind.toLowerCase()];
  const remainder=line.value.slice(marker[0].length);
  const title=common&&(remainder&&!/^[\r\n]/.test(remainder)||!remainder&&first.children.length>1)
    ? '' : common?.[+en]??kind;
  // A hand-written title after a standard marker already names the note.
  // Preserve its formatting and all remaining paragraphs and equations.
  line.value=remainder.replace(/^\r?\n/,'');
  if(!line.value)first.children.shift();
  if(!first.children.length)node.children.shift();
  if(title)node.children.unshift({
    type:'paragraph',data:{hProperties:{className:['ink-caption']}},
    children:[{type:'text',value:title}],
  });
  const proof=/证明|proof|引理|lemma|归纳|induction/i.test(kind);
  node.data={...node.data,hProperties:{className:['ink-note',proof?'ink-proof':'ink-aside']}};
}

// The original subheading abbreviates the argument below it. Keep the
// author's words and fragment URL. A separate, unindexed printer's note
// demonstrates the distinction, including on a page with scripts disabled.
function paritySlip(tree,file,en){
  if(!/(?:^|[\\/])数学随笔[\\/]数学随笔12\.md$/.test(file.path||''))return;
  const where=tree.children.findIndex(node=>node.type==='heading'&&node.depth===4&&
    node.children[0]?.value===(en?'Therefore, the number of inversions is an invariant.':'从而逆序对是不变量'));
  if(where<0)return;
  const cells=[...'abcdefgh'].map(c=>'<span>'+c+'</span>').join('');
  tree.children.splice(where+1,0,{type:'html',value:
    '<aside class="ink-parity"><div><span class="ink-caption">'+(en?'Go pavilion':'棋亭旁批')+'</span> '+
    (en?'The invariant here is the parity of the inversion count.':'这里不变的是逆序数的奇偶性。')+'</div>'+
    '<details><summary><span class="slip-grid" aria-hidden="true">'+cells+'</span>'+
    '<span class="slip-count">'+
    '<span class="at-rest">N = 0 · '+(en?'even':'偶')+'</span>'+
    '<span class="in-motion">N = 2 · '+(en?'even':'偶')+'</span>'+
    '<span class="slip-line" aria-hidden="true">'+cells+'</span></span>'+
    '<span class="slip-turn"><span class="at-rest">'+(en?'Slide f ↓':'下移 f ↓')+
    '</span><span class="in-motion">'+(en?'Return f ↑':'复位 f ↑')+'</span></span></summary>'+
    '<div>'+(en?'In reading order, f passes g and h. This adds two inversions, (g, f) and (h, f).':
      '逐行读去，f 越过了 g 和 h，多出 (g, f) 和 (h, f) 两对逆序。')+'</div></details></aside>',
  });
}

/** A small set of book conventions shared by the canonical post and folio. */
export function inkNotes() {
  return (tree,file)=>{
    const en=/(^|[\\/])blog-en[\\/]/.test(file.path||'');
    function visit(node){
      if(node.type==='code'&&node.lang?.toLowerCase()==='mermaid'){
        const picture=inkDiagram(node.value,en);
        if(picture){node.type='html';node.value=picture;}
      }
      if(node.type==='blockquote')marginalNote(node,en);
      node.children?.forEach(visit);
    }
    visit(tree);
    paritySlip(tree,file,en);
  };
}

// MathJax replaces the original code element with a visual SVG. Match by
// document order only when the whole pass succeeds. Avoid walking SVG paths
// in large manuscripts. TeX comments are not alternate text.
const sources=new WeakMap();
function walk(node,visit) {
  if(node.tagName==='svg'||visit(node)===false)return;
  node.children?.forEach(child=>walk(child,visit));
}
export function mathOriginals(){
  return (tree,file)=>{
    const labels=[];
    walk(tree,node=>{
      const classes=node.properties?.className;
      if(Array.isArray(classes)&&classes.some(k=>['language-math','math-inline','math-display'].includes(k))){
        labels.push(node.children.map(child=>child.value||'').join('').replace(/(?<!\\)%[^\n]*/g,'').trim());
        return false;
      }
    });
    if(labels.length)sources.set(file,labels);
  };
}
export function mathLabels(){
  return (tree,file)=>{
    const labels=sources.get(file);
    if(!labels)return;
    sources.delete(file);
    const images=[];
    walk(tree,node=>{
      if(node.tagName==='mjx-container'){
        images.push(node.children.find(child=>child.tagName==='svg'));
        return false;
      }
    });
    if(images.length===labels.length)images.forEach((svg,i)=>{
      if(svg&&labels[i])svg.properties.ariaLabel=labels[i];
    });
  };
}
