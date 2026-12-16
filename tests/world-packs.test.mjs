import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {gardenPrints, identicalPrints, courtPacks, courtPackIndex, packCourtModel} from '../src/utils/court-packs.mjs';
import {modelSources, requestModelFiles} from '../src/scripts/mountain-world/model-downloads.ts';

const root='/MyPage/world/blender/';
const glb=file=>readFileSync(new URL('../public/world/blender/'+file,import.meta.url));

test('static model packs round-trip the actual authored files, only immutable keys use force-cache',async t=>{
  const calls=[], progress=[];
  let bytes=0,original=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.ok(url.startsWith(root+'packs/'));
    assert.equal(options.cache,'force-cache');
    const part=url.slice((root+'packs/').length,-4);
    assert.match(part,/^[a-z]+-[0-9a-f]{16}$/);
    calls.push(part);
    const packed=packCourtModel(part);bytes+=packed.length;
    return new Response(packed);
  });
  const transfer=requestModelFiles('/MyPage/',(n,total)=>progress.push([n,total]),courtPackIndex);
  for(const {name,data}of await Promise.all(transfer.requests)){
    const source=glb(modelSources[name]);original+=source.length;
    assert.ok(source.equals(Buffer.from(data)),name);
  }
  assert.equal(calls.length,courtPacks.length);
  assert.equal(new Set(calls).size,calls.length);
  assert.ok(bytes<original,bytes+' vs '+original);
  assert.deepEqual(progress,Array.from(courtPacks,(_,i)=>[i+1,courtPacks.length]));
});

test('a missing, damaged or out-of-date pack falls back just for that file',async t=>{
  const originals=[];
  const packs={hall:'missing',lotus:'damaged',tea:'old',go:'okay'};
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(!url.includes('packs/')){
      assert.equal(options.cache,'default');
      originals.push(url);
      return new Response(glb(url.slice(root.length)));
    }
    if(url.endsWith('/missing.bin'))return new Response(null,{status:404});
    if(url.endsWith('/damaged.bin'))return new Response('damaged stream');
    if(url.endsWith('/old.bin'))return new Response(gzipSync('not a model'));
    return new Response(packCourtModel(courtPackIndex.go));
  });
  const transfer=requestModelFiles('/MyPage',undefined,packs);
  for(const {name,data}of await Promise.all(transfer.requests))assert.ok(glb(modelSources[name]).equals(Buffer.from(data)),name);
  assert.equal(originals.length,courtPacks.length-1);
  assert.ok(!originals.includes(root+modelSources.go));
});

test('browsers without native inflate request the unchanged GLB URLs directly',async t=>{
  const previous=globalThis.DecompressionStream;
  try{
    globalThis.DecompressionStream=undefined;
    const urls=[];
    t.mock.method(globalThis,'fetch',async(url)=>{urls.push(url);return new Response('original')});
    await Promise.all(requestModelFiles('/MyPage',undefined,courtPackIndex).requests);
    assert.deepEqual(urls,Object.values(modelSources).map(f=>root+f));
  }finally{ globalThis.DecompressionStream=previous; }
});

test('closing the courtyard cancels every active transfer with no second wave of requests',async t=>{
  const urls=[];
  t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    urls.push(url);
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  });
  const visit=requestModelFiles('/MyPage',undefined,courtPackIndex);
  visit.controller.abort();
  for(const item of await Promise.all(visit.requests))assert.equal(item.data,undefined);
  assert.equal(urls.length,courtPacks.length);
  assert.ok(urls.every(u=>u.includes('packs/')));
});

test('only byte-identical garden textures can be borrowed and a changed print automatically opts out',()=>{
  const data=glb(modelSources.garden);
  assert.ok(gardenPrints.includes('pine-bough.webp'));
  const changed=identicalPrints(data,file=>{
    const bytes=readFileSync(new URL('../public/world/'+file,import.meta.url));
    if(file==='pine-bough.webp')bytes[30]^=1;
    return bytes;
  });
  assert.deepEqual(changed,gardenPrints.filter(file=>file!=='pine-bough.webp'));
  assert.deepEqual(identicalPrints(data,()=>undefined),[]);
});
