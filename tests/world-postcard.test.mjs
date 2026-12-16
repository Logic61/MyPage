import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';

// Resolve TypeScript's extensionless local imports the same way as the client.
const source=buildSync({stdin:{contents:
  "export * from './postcard-print'; export {localPrint} from './postcard';",
  resolveDir:'src/scripts/mountain-world'},bundle:true,format:'esm',write:false});
const {localPrint,paperSize,inscription,printedDate}=await import(
  'data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64')
);

test('a frame can only load bounded local JPEG data',()=>{
  assert.equal(localPrint('data:image/jpeg;base64,/9j/AAAA/w=='),'data:image/jpeg;base64,/9j/AAAA/w==');
  for(const value of [null,'','//example.com/view.jpg','file:///image',
    'data:image/svg+xml;base64,PHN2Zz4=','data:image/jpeg;base64,/9j/ test',
    'data:image/jpeg;base64,/9j/'+'A'.repeat(2_500_000)])assert.equal(localPrint(value),'');
});

test('the inscription takes paper of its own, without cropping the exposure',()=>{
  for(const [w,h] of [[2128,1103],[812,1758],[720,1660],[1700,1000]]){
    const p=paperSize(w,h);
    assert.equal(p.width,w+2*p.edge);
    assert.ok(p.height-h-p.edge>=130*p.unit);
    assert.ok(w>600*p.unit);
  }
  const date=new Date(2026,11,14,0,5);
  assert.equal(printedDate(date),'2026.12.14');
  const view={date,name:'照影轩',nameEn:'Lantern House',hour:17.9,weather:'mist'};
  assert.equal(inscription(view,false),'薄暮  ·  山岚');
  assert.equal(inscription({...view,hour:22,weather:'snow'},true),'Night · Snow');
});
