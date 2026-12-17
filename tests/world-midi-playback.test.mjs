import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMidiPlayback, createMidiTransport, MIDI_PLAYBACK_MAX_BYTES} from '../src/scripts/mountain-world/midi-playback.ts';

const end=[0,255,47,0];
const hdr=(ppqn,n)=>[77,84,104,100,0,0,0,6,0,Number(n>1),0,n,ppqn>>8,ppqn&255];
function midi(ppqn,...tracks){
  return new Uint8Array([
    ...hdr(ppqn,tracks.length),
    ...tracks.flatMap(t=>[77,84,114,107,0,t.length>>16,t.length>>8&255,t.length&255,...t]),
  ]);
}

test('two tracks retain every chord voice, same pitch and overlapping notes, tempo changes, and velocity',()=>{
  const playback=parseMidiPlayback(midi(96,
    [0,255,81,3,7,161,32, 96,255,81,3,15,66,64, 96,255,47,0],
    [0,144,60,75, 0,64,100, 96,60,0, 96,64,0, ...end],
    [48,144,60,33, 48,144,60,44, 48,128,60,0, 48,128,60,0, ...end],
    [0,153,60,88, 96,60,0, ...end],
  ));
  assert.equal(playback.duration,1.5);
  assert.deepEqual(playback.notes,[
    {pitch:60,velocity:75,start:0,duration:.5,keyDuration:.5,track:1,channel:0},
    {pitch:64,velocity:100,start:0,duration:1.5,keyDuration:1.5,track:1,channel:0},
    {pitch:60,velocity:33,start:.25,duration:.75,keyDuration:.75,track:2,channel:0},
    {pitch:60,velocity:44,start:.5,duration:1,keyDuration:1,track:2,channel:0},
  ]);
});

test('CC64 keeps sound, not a depressed key; track end releases notes lacking release',()=>{
  const playback=parseMidiPlayback(midi(96,[
    0,176,64,127, 0,144,60,80, 24,60,0, 24,60,70, 24,60,0, 24,176,64,0,
    0,144,62,60, 96,255,47,0,
  ]));
  assert.deepEqual(playback.notes,[
    {pitch:60,velocity:80,start:0,duration:.5,keyDuration:.125,track:0,channel:0},
    {pitch:60,velocity:70,start:.25,duration:.25,keyDuration:.125,track:0,channel:0},
    {pitch:62,velocity:60,start:.5,duration:.5,keyDuration:.5,track:0,channel:0},
  ]);
  const t=createMidiTransport(()=>0,{schedule(){},clear(){}});
  t.load(playback);
  t.seek(.45);
  assert.equal(t.sounding().length,2);
  assert.equal(t.pressed().length,0);
});

test('bounded decoding rejects malformed fields, time modes, and pathological lengths/polyphony',()=>{
  const good=midi(96,[0,144,60,100, 96,60,0, ...end]);
  for(let i=0;i<good.length;i++) assert.throws(()=>parseMidiPlayback(good.subarray(0,i)),{code:'invalid'});
  assert.throws(()=>parseMidiPlayback(midi(0xe728,[...end])),{code:'unsupported'});
  assert.throws(()=>parseMidiPlayback(midi(96,[0,255,81,3,0,0,0,...end])),{code:'invalid'});
  assert.throws(()=>parseMidiPlayback(midi(96,[0,153,66,100,96,66,0,...end])),{code:'empty'});
  assert.throws(()=>parseMidiPlayback(new Uint8Array(MIDI_PLAYBACK_MAX_BYTES+1)),{code:'size'});
  assert.throws(()=>parseMidiPlayback(midi(96,[0,144,60,1,255,255,255,127,60,0,...end])),{code:'complex'});
  const crowded=Array.from({length:129},()=>[0,144,62,64]).flat();
  assert.throws(()=>parseMidiPlayback(midi(96,[...crowded,96,255,47,0])),{code:'complex'});
});

test('pause/seek/stop cancel scheduled audio; resume restores actual still-sounding voices, not released keys',()=>{
  const playback=parseMidiPlayback(midi(96,[
    0,176,64,127, 0,144,60,80, 24,60,0, 24,60,70, 24,60,0, 24,176,64,0,
    0,144,62,60, 96,255,47,0,
  ]));
  let now=10, clears=0, queued=[];
  const t=createMidiTransport(()=>now,{
    schedule(note,when,offset){queued.push({note,when,offset});},
    clear(){clears++;queued=[];},
  });
  assert.equal(t.state(),'idle');
  t.load(playback);
  t.play(); t.tick();
  assert.deepEqual(queued.map(({note,when})=>[note.pitch,when]),[[60,10]]);
  now=10.2; t.tick(); t.tick();
  assert.deepEqual(queued.map(({note,when})=>[note.pitch,when]),[[60,10],[60,10.25]]);
  t.pause();
  assert.equal(t.state(),'paused');
  assert.equal(queued.length,0);
  now=110;
  t.seek(.4375); t.play();
  assert.deepEqual(queued.map(({note,when,offset})=>[note.pitch,when,offset]),[
    [60,110,.4375], [60,110,.1875], [62,110.0625,0],
  ]);
  assert.equal(t.pressed().length,0);
  t.seek(.75);
  assert.equal(t.state(),'playing');
  assert.deepEqual(queued.map(({note,offset})=>[note.pitch,offset]),[[62,.25]]);
  t.stop(); t.tick();
  assert.equal(clears,5);
  assert.equal(t.time(),0);
  assert.equal(queued.length,0);
});

test('late tick skips expired backlog, catches still-playing notes once, reaches ended and replays',()=>{
  const note=(pitch,start,duration)=>({pitch,start,duration,keyDuration:duration,velocity:70,track:0,channel:0});
  let now=0, log=[];
  const t=createMidiTransport(()=>now,{
    schedule(n,when,offset){log.push([n.pitch,when,offset]);},
    clear(){log=[];},
  });
  t.load({notes:[note(62,.125,.125),note(64,.5,.5),note(66,1.25,.5)],duration:2});
  t.play();
  now=.75; t.tick(); t.tick();
  assert.deepEqual(log,[[64,.75,.25]]);
  now=2; t.tick();
  assert.deepEqual(log,[]);
  assert.equal(t.state(),'ended');
  assert.equal(t.time(),2);
  t.play(); now=2.05; t.tick();
  assert.deepEqual(log,[[62,2.125,0]]);
});

test('pedal can be in another MIDI track but not on another MIDI port',()=>{
  const playback=parseMidiPlayback(midi(96,
    [0,176,64,127, 96,176,64,0, ...end],
    [0,144,60,70, 48,60,0, ...end],
    [0,255,33,1,1, 0,144,64,80, 48,64,0, ...end],
  ));
  assert.deepEqual(playback.notes.map(n=>[n.pitch,n.keyDuration,n.duration]),[
    [60,.25,.5], [64,.25,.25],
  ]);
});
