import test from 'node:test';
import assert from 'node:assert/strict';
import {pianoLabel,pianoPitch,pianoCode,pianoInput} from '../src/scripts/mountain-world/piano-map.ts';
import {mozart} from '../src/scripts/mountain-world/mozart-k265.ts';

test('the three keyboard rows, their sharps and their displayed shortcuts agree',()=>{
  for (const [i,row] of ['ZXCVBNM','ASDFGHJ','QWERTYU'].entries()){
    for (const [j,letter] of [...row].entries()){
      const pitch=48+12*i+[0,2,4,5,7,9,11][j];
      assert.equal(pianoPitch('Key'+letter,false),pitch);
      assert.equal(pianoPitch('Key'+letter,true),pitch+Number(j!==2&&j!==6));
    }
  }
  for(const offset of [-12,0,12]){
    for(let note=48;note<=88;note++){
      const label=pianoLabel(note+offset,offset);
      assert.match(label,/^⇧?[A-Z]$/);
      assert.equal(pianoPitch('Key'+label.at(-1),label.startsWith('⇧'),offset),note+offset);
    }
  }
  assert.deepEqual([...'1234567890'].map(ch=>pianoPitch('Digit'+ch,false)),[60,62,64,65,67,69,71,72,74,76]);
  assert.equal(pianoPitch('KeyK',false),72);assert.equal(pianoPitch('Comma',false),60);
  assert.equal(pianoPitch('Space',false),undefined);
});

test('Mozart treble part: playable pitches, two beats per bar, written A B and return',()=>{
  for(const section of mozart){
    assert.equal(section.length,24);assert.deepEqual(section.slice(16),section.slice(0,8));
    for(const bar of section){
      assert.equal(bar.reduce((total,[,ticks])=>total+ticks,0),8);
      for(const [pitch] of bar)if(pitch)assert.ok(pitch>=71&&pitch<=88&&pianoLabel(pitch));
    }
  }
  const line=bar=>bar.map(([pitch])=>pianoLabel(pitch)).join(' ');
  assert.equal(line(mozart[0].slice(0,4).flat()),'Q Q T T Y Y T T');
  assert.equal(line(mozart[1][0]),'W Q J Q J Q J Q');
  assert.equal(line(mozart[1][1]),'Y T ⇧R T ⇧R T ⇧R T');
});

test('needs physical Shift, not Caps Lock; compatibility falls back to actual characters only for missing codes',()=>{
  assert.equal(pianoPitch(pianoCode({code:'KeyA',key:'S'}),true),61);
  assert.equal(pianoPitch(pianoCode({code:'Digit1',key:'!'}),true),61);
  assert.equal(pianoPitch(pianoCode({code:'',key:'!'}),true),61);
  assert.equal(pianoPitch(pianoCode({code:'Unidentified',key:'A'}),false),60);
  assert.equal(pianoPitch(pianoCode({code:'',key:':'}),true),76);
  assert.equal(pianoPitch(pianoCode({code:'KeyZ',key:'Z'}),true),49);
  assert.equal(pianoPitch(pianoCode({code:'KeyQ',key:'Q'}),true),73);
  const state=pianoInput();
  const key=(code,key,type='keydown',shiftKey=false)=>state.update({code,key,type,shiftKey,getModifierState:()=>shiftKey});
  assert.equal(key('ShiftRight','Shift','keydown',true).shift,true);
  assert.equal(key('ShiftLeft','Shift','keydown',true).sharp,true);
  assert.equal(key('ShiftRight','Shift','keyup',true).sharp,true);
  assert.equal(key('Digit1','!','keydown',true).sharp,true);
  assert.equal(key('ShiftLeft','Shift','keyup').sharp,false);
  assert.equal(key('KeyZ','Z').sharp,false);
  state.clear();
  assert.equal(key('KeyA','A').sharp,false);
});
