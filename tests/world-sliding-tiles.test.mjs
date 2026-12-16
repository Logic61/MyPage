import { inkNotes } from '../src/utils/ink-notes.mjs';
import { load } from 'cheerio';
import test from 'node:test';
import assert from 'node:assert/strict';
import { available, decodeTrays, inversions, letters, layouts, slide } from '../src/scripts/mountain-world/sliding-tiles.ts';

test('the first vertical move creates two real inversions and its reverse removes them',()=>{
  const f=slide(layouts[0],'f');
  assert.deepEqual(f,{
    board:'abcde_ghf',tile:'f',from:5,to:8,passed:'gh',before:0,after:2,
    pairs:[{pair:'gf',added:true},{pair:'hf',added:true}],
  });
  assert.deepEqual(slide(f.board,'f').pairs,[{pair:'gf',added:false},{pair:'hf',added:false}]);
  const h=slide(layouts[0],'h');
  assert.equal(h.after,0);
  assert.equal(h.board,'abcdefg_h');
  assert.equal(h.passed,'');
  assert.equal(slide(layouts[1],'f').after,3);
  assert.equal(slide('abcde_ghf','g'),undefined,'adjacent rows do not wrap');
  for(const wrong of ['','_','fgh','z','e','a'])assert.equal(slide(layouts[0],wrong),undefined);
});

test('a resumed tray must be a permutation with the parity of its own paper diagram',()=>{
  const defaults={active:0,boards:[...layouts]};
  for(const raw of ['','false','{','{"active":55}','{"boards":[false,"abc"]}',JSON.stringify({boards:[layouts[1],layouts[0]]})]){
    assert.deepEqual(decodeTrays(raw),defaults);
  }
  const moved={active:1,boards:['abcde_ghf','abc_efhdg']};
  moved.boards[1]=slide(slide(layouts[1],'f').board,'e').board;
  assert.deepEqual(decodeTrays(JSON.stringify(moved)),moved);
});

test('all legal slides stay on their side of the proof, including cancelling crossings',()=>{
  // Independent breadth-first traversal. Use geometric neighbours, not the
  // controller predicate, so a missing direction also fails the count.
  const seen=new Set();
  for(const [parity,start] of layouts.entries()){
    assert.ok(!seen.has(start));
    seen.add(start);
    const queue=[start];
    let width=1,diameter=0,changes=new Set();
    for(let at=0;at<queue.length;at++){
      if(at===width){diameter++;width=queue.length;}
      const board=queue[at],gap=board.indexOf('_');
      for(let i=0;i<9;i++){
        const legal=Math.abs(gap%3-i%3)+Math.abs(Math.floor(gap/3)-Math.floor(i/3))===1;
        if(legal!==available(board,i))assert.fail(board+' / '+i);
        if(!legal)continue;
        const step=slide(board,board[i]);
        const delta=step.after-step.before;
        changes.add(delta);
        if(!step||step.after%2!==parity||step.pairs.reduce((n,p)=>n+(p.added?1:-1),0)!==delta||
          step.passed.length!==(Math.abs(gap-i)===3?2:0))assert.fail(JSON.stringify(step));
        if(seen.has(step.board))continue;
        seen.add(step.board);queue.push(step.board);
      }
    }
    assert.deepEqual([...changes].sort(),[-2,0,2]);
    assert.equal(queue.length,181440);assert.equal(diameter,31);
  }
  assert.equal(seen.size,362880);
  assert.equal(inversions(letters),0);
});

test('the two editions keep the concise heading and give a distinct reversible marginal example',()=>{
  const f=slide(layouts[0],'f');
  for(const en of [false,true]){
    const title=en?'Therefore, the number of inversions is an invariant.':'从而逆序对是不变量';
    const tree={type:'root',children:[{type:'heading',depth:4,children:[{type:'text',value:title}]}]};
    const prefix=en?'src/content/blog-en/':'src/content/blog/';
    inkNotes()(tree,{path:prefix+'数学随笔/数学随笔11.md'});
    assert.equal(tree.children.length,1);
    inkNotes()(tree,{path:prefix+'数学随笔/数学随笔12.md'});
    assert.equal(tree.children.length,2);
    assert.equal(tree.children[0].children[0].value,title);
    const $=load(tree.children[1].value,{},false);
    assert.equal($('aside details summary').length,1);
    assert.equal($('.slip-grid').text(),letters);assert.equal($('.slip-line').text(),letters);
    for(const {pair} of f.pairs)assert.ok($('details>div').text().includes('('+[...pair].join(', ')+')'));
    for(const [key,n] of [['at-rest',f.before],['in-motion',f.after]])
      assert.equal($('.slip-count .'+key).text(),'N = '+n+' · '+(en?'even':'偶'));
  }
});
