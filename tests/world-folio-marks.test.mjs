import assert from 'node:assert/strict';
import test from 'node:test';
import { companionFor, readingMarks } from '../src/scripts/mountain-world/folio-marks.ts';
import { discussions } from '../src/scripts/mountain-world/folio-discussions.ts';

test('paired manuscripts share bilingual IDs and return along the same thread', () => {
  for (const id of ['诗词/雪词', '游记/骑往海边', '高数/14级数-v--傅里叶级数', '小说/梦影其一']) {
    const zh = companionFor(id, false), en = companionFor(id, true);
    assert.equal(zh.id, en.id);
    assert.notEqual(zh.caption, en.caption);
    assert.equal(companionFor(zh.id, false).id, id);
  }
  assert.equal(companionFor('missing', false), undefined);
});

test('old Giscus discussions retain the original Hexo path, including non-title slugs', () => {
  assert.equal(discussions['诗词/雪词'], '/2025/12/14/诉衷情：雪/');
  assert.equal(discussions['游记/骑行与园博苑'], '/2026/07/08/杂记/园博苑7.8/');
  assert.equal(discussions['高数/14级数-v--傅里叶级数'], '/2026/05/26/高数/14.级数 V —— 傅里叶级数/');
  const paths = Object.values(discussions);
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) assert.match(path, /^\/\d{4}\/\d{2}\/\d{2}\/[^#?]+\/$/);
});

test('saved marks re-anchor under reflow, ignore a hidden pane, and isolate language editions', t => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
  };
  const pane = { clientHeight:540, scrollTop:300, getBoundingClientRect: () => ({left:0,width:520,top:100}) };
  let layoutTop = 320;
  const root = {}, block = { parentElement: root, getBoundingClientRect: () => ({top:100 + layoutTop - pane.scrollTop}) };
  const body = { firstElementChild: root, contains: () => true, querySelectorAll: () => [ {}, block ] };
  globalThis.document = { elementFromPoint: () => block };
  t.after(() => { delete globalThis.document; delete globalThis.localStorage; });
  const marks = readingMarks(pane, body, '/MyPage');
  for (let i=0;i<14;i++) marks.save('p' + i);
  pane.clientHeight = 0; pane.scrollTop = 0;
  marks.save('p13');
  layoutTop += 125;
  pane.clientHeight = 540;
  const later = readingMarks(pane, body, '/MyPage');
  assert.equal(later.recent.length, 12);
  assert.equal(later.recent[0], 'p13');
  later.restore('p13'); assert.equal(pane.scrollTop,425);
  readingMarks(pane, body, '/MyPage/en').restore('p13'); assert.equal(pane.scrollTop,0);
  values.clear(); globalThis.localStorage.setItem = () => { throw new Error('No storage'); };
  pane.scrollTop = 155;
  marks.save('transient');
  pane.scrollTop = 0;
  marks.restore('transient'); assert.equal(pane.scrollTop,155);
});

test('a late formula reflow restores the saved line once and never steals a later scroll',t=>{
  const memory=new Map(),paints=[];
  globalThis.localStorage={
    getItem:key=>memory.get(key),
    setItem:(key,value)=>memory.set(key,value),
  };
  globalThis.requestAnimationFrame=fn=>paints.push(fn);
  t.after(()=>{delete globalThis.localStorage;delete globalThis.requestAnimationFrame;});
  const key='/MyPage/blog/test',prefix='/MyPage';
  memory.set('cloud-court:marks:'+prefix,JSON.stringify([{key,top:1200,version:2,paragraph:1,offset:10}]));
  const pane={clientHeight:700,scrollTop:0,getBoundingClientRect:()=>({top:50})};
  let y=410;
  const block={isConnected:true,getBoundingClientRect:()=>({top:50+y-pane.scrollTop})};
  const body={querySelectorAll:selector=>selector.includes('data-folio-glyphs')?[{},block]:[{},{},block]};
  const shelf=readingMarks(pane,body,prefix);
  shelf.restore(key);
  assert.equal(pane.scrollTop,400);
  y+=23;
  while(paints.length)paints.shift()();
  assert.equal(pane.scrollTop,423);
  shelf.restore(key);
  pane.scrollTop=612;
  while(paints.length)paints.shift()();
  assert.equal(pane.scrollTop,612);
  shelf.restore(key,false);
  assert.equal(paints.length,0,'passage search owns the next jump');
});

test('walking from a shared manuscript or tray preserves its history without exposing a pose',async t=>{
  const {walkFromPage}=await import('../src/scripts/mountain-world/walk-history.ts');
  const original=['history','location'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]);
  t.after(()=>{for(const [key,desc] of original){
    if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key];
  }});
  const page={pathname:'/MyPage/en/',search:'?print=1',hash:''},entries=[];
  const trail={pushState:(...args)=>entries.push(args),replaceState:()=>assert.fail('do not overwrite the source')};
  Object.defineProperty(globalThis,'location',{value:page,configurable:true});
  Object.defineProperty(globalThis,'history',{value:trail,configurable:true});
  for(const hash of ['#folio/blog/poetry%2Fa-song-of-snow','#cabinet/study/tiles','#walk/dream','']){
    page.hash=hash;walkFromPage();
  }
  assert.deepEqual(entries,[[null,'','/MyPage/en/?print=1'],[null,'','/MyPage/en/?print=1']]);
});
