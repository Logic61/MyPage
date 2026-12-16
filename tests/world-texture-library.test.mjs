import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import ts from 'typescript';
import * as THREE from 'three';

const code=ts.transpileModule(
  fs.readFileSync(new URL('../src/scripts/mountain-world/materials.ts',import.meta.url),'utf8'),
  {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}},
).outputText;
function surfaces(options,handset,existing) {
  const entry={};
  vm.runInNewContext(code,{exports:entry, require(id){
    if(id==='three')return options.three||THREE;
    assert.equal(id,'./surface-pixels');
    return {};
  },AbortController,...options});
  return entry.createSurfaceLibrary(undefined,handset,existing);
}

test('two cliffs share one decode and keep independent samplers, opposite UV conventions stay distinct',async()=>{
  const orientations=[];
  let closed=0;
  const library=surfaces({
    fetch:async url=>({ok:true,blob:async()=>url}),
    createImageBitmap:async(url,options)=>{
      assert.equal(url,'granite.webp');
      assert.equal(options.colorSpaceConversion,'none');
      assert.equal(options.premultiplyAlpha,'none');
      orientations.push(options.imageOrientation);
      return {close(){closed++}};
    }
  });
  const [west,east,raw]=await Promise.all([library.print('granite.webp'),library.print('granite.webp'),library.print('granite.webp',false)]);
  assert.deepEqual(orientations,['flipY','none']);
  assert.notEqual(west,east);
  assert.equal(west.source,east.source);
  assert.notEqual(west.source,raw.source);
  assert.equal(raw.flipY,false);
  west.repeat.set(7,8);
  assert.equal(east.repeat.x,1);
  west.dispose();
  assert.equal(closed,0);
  east.dispose();raw.dispose();library.dispose();library.dispose();
  assert.equal(closed,2);
  await assert.rejects(library.print('old.webp'),/released/);
});

test('a late bitmap is closed on page exit, even after its network transfer has finished',async()=>{
  let finish,signal,closed=0;
  const started=new Promise(begin=>{
    const library=surfaces({
      fetch:async (_,options)=>{signal=options.signal;return {ok:true,blob:async()=>({})}},
      createImageBitmap:()=>new Promise(resolve=>{finish=resolve;begin({library,task})}),
    });
    const task=library.print('new.webp');
  });
  const {library,task}=await started;
  library.dispose();
  assert.equal(signal.aborted,true);
  finish({close(){closed++}});
  await assert.rejects(task,/released/);
  assert.equal(closed,1);
});

test('an older decoder can still load the top-down screen through Three',async()=>{
  const calls=[];
  const library=surfaces({
    fetch:async()=>({ok:true,blob:async()=>({})}),
    createImageBitmap:async()=>{throw new TypeError('Decoder unavailable')},
    three:{...THREE,TextureLoader:class {async loadAsync(url){calls.push(url);return new THREE.Texture()}}},
  });
  const top=await library.print('moon.webp',false);
  assert.deepEqual(calls,['moon.webp']);
  assert.equal(top.flipY,false);
  top.dispose();library.dispose();
});

test('a missing small-screen copy falls back to the original once for both cliffs',async()=>{
  const requests=[];
  const options={
    fetch:async url=>{
      requests.push(url);
      return {ok:!url.includes('handset'),status:404,blob:async()=>({})};
    },
    createImageBitmap:async()=>({close(){}}),
  };
  const exports={};
  vm.runInNewContext(code,{exports,require:id=>id==='three'?THREE:{},AbortController,...options});
  const library=exports.createSurfaceLibrary(undefined,{'rock.webp':'handset/rock-q.webp'});
  const [a,b]=await Promise.all([library.print('/world/rock.webp'),library.print('/world/rock.webp')]);
  assert.equal(a.source,b.source);
  assert.deepEqual(requests,['/world/handset/rock-q.webp','/world/rock.webp']);
  a.dispose();b.dispose();library.dispose();
});

test('borrow only an approved print, preserve the source and resize the flipped copy for the handset',async()=>{
  let closed=0;
  class Bitmap {close(){closed++}}
  const photo=new Bitmap(),map=new THREE.Texture(photo);
  map.name='pine';map.flipY=false;
  const garden=new THREE.Group();
  garden.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map})));
  const requests=[],copies=[];
  const library=surfaces({
    ImageBitmap:Bitmap, fetch:async url=>{requests.push(url);return {ok:true,blob:async()=>url}},
    createImageBitmap:async (image,options)=>{copies.push([image,options.imageOrientation,options.resizeWidth]);return new Bitmap()},
  },{'pine.webp':'handset/pine.webp'},{garden,prints:{'pine.webp':580},base:'/MyPage'});
  const [a,b]=await Promise.all([library.print('/MyPage/world/pine.webp'),library.print('/MyPage/world/pine.webp')]);
  assert.equal(a.source,b.source);
  assert.deepEqual(requests,[]);
  assert.deepEqual(copies,[[photo,'flipY',580]]);
  assert.notEqual(a.image,photo);
  await library.print('/MyPage/world/pine.webp',false);
  assert.deepEqual(copies[1],[photo,'none',580]);
  await library.print('/Elsewhere/pine.webp');
  assert.deepEqual(requests,['/Elsewhere/handset/pine.webp']);
  library.dispose();
  assert.equal(closed,3,'the borrowed image belongs to the model until it is released');
});

test('decoders unable to flip a borrowed image fall back to the original file',async()=>{
  class Bitmap {close(){}}
  const map=new THREE.Texture(new Bitmap());map.name='granite';map.flipY=false;
  const garden=new THREE.Group();garden.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map})));
  const calls=[];
  const library=surfaces({ImageBitmap:Bitmap,fetch:async url=>{calls.push(url);return {ok:true,blob:async()=>url}},
    createImageBitmap:async image=>{
      if(image===map.image){calls.push('borrowed');throw new Error('Conversion unavailable')}
      return new Bitmap();
    },
  },undefined,{garden,prints:{'granite.webp':0},base:''});
  await library.print('/world/granite.webp');
  assert.deepEqual(calls,['borrowed','/world/granite.webp']);
  library.dispose();
});
