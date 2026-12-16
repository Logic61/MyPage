import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {readLines,inkDiagram} from '../src/utils/ink-diagrams.mjs';
import {greedyColour,traceArcs} from '../src/scripts/reading-tools.ts';

const books=[
  ['2.图论(I)',[[7,7],[6,6],[4,4],[4,6]]],
  ['4.通信网络',[[7,6],[7,6],[16,24],[20,24],[20,24]]],
];
const sources=(edition,chapter)=>[...readFileSync('src/content/'+edition+'/离散/'+chapter+'.md','utf8')
  .replaceAll('\r','').matchAll(/^\x60{3}mermaid\s*\n([\s\S]*?)^\x60{3}/gm)].map(m=>m[1].trim());

test('all nine diagrams keep the authored labels, edge directions and editable source in both editions',()=>{
  for(const [chapter,counts] of books){
    const zh=sources('blog',chapter),en=sources('blog-en',chapter);
    assert.equal(zh.length,counts.length);
    assert.equal(zh.length,en.length);
    for(let i=0;i<counts.length;i++){
      const a=readLines(zh[i]),b=readLines(en[i]);
      assert.deepEqual([a.names.size,a.edges.length],counts[i]);
      assert.deepEqual(a,b);
      for(const code of [zh[i],en[i]]){
        const $=load(inkDiagram(code),{},false);
        assert.equal($('[data-vertex]').length,a.names.size);
        const edges=$('[data-from]').toArray().map(el=>[$(el).attr('data-from'),$(el).attr('data-to')]);
        assert.deepEqual(edges,a.edges.map(e=>[e.from,e.to]));
        assert.equal($('details code').text(),code);
        assert.equal($('script,iframe,foreignObject').length,0);
      }
    }
  }
  assert.equal(inkDiagram('graph LR\nNew --- Example'),undefined);
  assert.equal(inkDiagram('graph TD\nx1 -->|raw| x2'),undefined);
  assert.equal(inkDiagram('graph TD\nx1<script>alert(1)</script> --- x2'),undefined);
});

test('unfamiliar drawing instructions and reused vertex IDs fall back to the original manuscript',()=>{
  const graph=sources('blog',books[0][0])[0];
  assert.equal(inkDiagram(graph+'\nstyle x3 stroke-width:10px;'),undefined);
  assert.equal(inkDiagram(graph+'\nx2 --- x2'),undefined);
  assert.equal(inkDiagram(graph.replace(/x1/g,'x1((someone else))')),undefined);
  assert.equal(inkDiagram(graph+'\nx1 --- x3'),undefined);
  assert.equal(inkDiagram('graph TD\nA --- B --- C --- D'),undefined);
});

test('a greedy colouring of this graph depends on the order and is proper for all 720 permutations',()=>{
  const {names,edges}=readLines(sources('blog',books[0][0])[1]);
  const distribution=new Map();
  function every(order,rest){
    if(!rest.length){
      const colours=greedyColour(order,edges);
      for(const {from,to}of edges)assert.notEqual(colours.get(from),colours.get(to));
      const n=new Set(colours.values()).size;
      distribution.set(n,(distribution.get(n)??0)+1);
      return;
    }
    for(const key of rest)every([...order,key],rest.filter(id=>id!==key));
  }
  every([],Array.from(names.keys()));
  assert.deepEqual([...distribution.keys()].sort(),[2,3]);
  assert.equal(distribution.get(2)+distribution.get(3),720);
  assert.equal(new Set(greedyColour(['U1','V1','U2','V2','U3','V3'],edges).values()).size,3);
  assert.equal(new Set(greedyColour([...names.keys()],edges).values()).size,2);
});

test('the two network illustrations trace all terminal pairs using only edges of that particular manuscript',()=>{
  const sketches=sources('blog',books[1][0]);
  for(const [source,input,output] of [[sketches[3],'In','Out'],[sketches[4],'I','O']]){
    const {edges}=readLines(source);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const path=traceArcs(input+i,output+j,edges);
      assert.deepEqual(path,[input+i,'L0_'+i,'L1_'+((i&1)|(j&2)),'L2_'+j,output+j]);
      for(let s=1;s<path.length;s++)assert.ok(edges.some(edge=>edge.from===path[s-1]&&edge.to===path[s]));
    }
    assert.deepEqual(traceArcs(output+3,input+1,edges),[]);
  }
});

test('the butterfly can demonstrate the bottleneck for disjoint pairs without inventing a switch',()=>{
  const drawings=sources('blog',books[1][0]);
  assert.match(inkDiagram(drawings[3]),/data-second-route/);
  assert.doesNotMatch(inkDiagram(drawings[4]),/data-second-route/);
  const {edges}=readLines(drawings[3]);
  let pairs=0,shared=0;
  for(let a=0;a<4;a++)for(let b=0;b<4;b++){
    const fixed=traceArcs('In'+a,'Out'+b,edges);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      if(a===i||b===j)continue;
      const second=traceArcs('In'+i,'Out'+j,edges);
      const common=fixed.filter(key=>second.includes(key));
      const meet=(a&1)===(i&1)&&(b&2)===(j&2);
      assert.deepEqual(common,meet?[fixed[2]]:[]);
      if(meet)shared++;
      pairs++;
    }
  }
  assert.equal(pairs,144);
  assert.equal(shared,16);
});
