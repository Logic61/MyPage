import test from 'node:test';
import assert from 'node:assert/strict';
import { createMusic, createAmbience } from '../src/scripts/mountain-world/music.ts';

test('music resumes the same recording, draws a different successor and bounds failed requests', t => {
  const players = [];
  class AudioStub {
    constructor(url) { this.url = url; this.plays = 0; players.push(this); }
    play() { this.plays++; return Promise.resolve(); }
    pause() { this.paused = true; }
    load() {}
    removeAttribute() {}
  }
  t.mock.method(Math, 'random', () => 0);
  const previous = Object.getOwnPropertyDescriptor(globalThis,'Audio');
  Object.defineProperty(globalThis,'Audio',{ configurable:true, value:AudioStub });
  t.after(() => { if (previous) Object.defineProperty(globalThis,'Audio',previous); else delete globalThis.Audio; });
  let failures = 0;
  const music = createMusic('/MyPage', () => failures++);
  assert.equal(players.length,0);
  music.setAudible(true);
  assert.equal(players[0].url,'/MyPage/world/music/barcarolle.m4a');
  music.setAudible(false); music.setAudible(true);
  assert.equal(players.length,1); assert.equal(players[0].plays,2);
  players[0].onended();
  assert.equal(players[1].url,'/MyPage/world/music/pastoral.m4a');
  for (let i=0;i<5;i++) players.at(-1).onerror();
  assert.equal(failures,1);
  assert.equal(new Set(players.slice(1).map(audio => audio.url)).size,5);
  music.setAudible(true);
  music.select('heart-linked');
  assert.equal(players.at(-1).url, '/MyPage/world/music/heart-linked.m4a');
  players.at(-1).onended();
  assert.equal(players.at(-1).url, '/MyPage/world/music/heart-linked.m4a');
  music.setAudible(false);
  const count = players.length;
  music.select('misty-boat');
  assert.equal(players.length,count);
  music.setAudible(true);
  assert.equal(players.at(-1).url, '/MyPage/world/music/misty-boat.m4a');
  music.select('shuffle');
  assert.equal(players.at(-1).url,'/MyPage/world/music/barcarolle.m4a');
  const played = players.length;
  music.select('quiet'); music.setAudible(false); music.setAudible(true);
  assert.equal(players.length,played);
  assert.ok(players.at(-1).paused);
  music.select('shuffle');
  const last = players.at(-1);
  music.dispose();
  assert.equal(last.paused,true); assert.equal(last.onended,null);
});

test('moving a block can sound above a quiet cabinet, never a hidden or silent tab',t=>{
  const starts=[],buses=[];
  function parameter(){
    return {setTargetAtTime(v){this.value=v}, setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  }
  class Source {
    constructor(kind){this.kind=kind;for(const k of ['pan','frequency','Q','playbackRate','gain'])this[k]=parameter()}
    connect(next){if(next==='speaker')buses.push(this.gain);return next}
    start(time){starts.push([this.kind,time])}
    stop(){}
  }
  class Mixer {
    currentTime=2;destination='speaker';sampleRate=1000;
    createGain(){return new Source('gain')}
    createStereoPanner(){return new Source('pan')}
    createBiquadFilter(){return new Source('filter')}
    createBuffer(){return {getChannelData:()=>new Float32Array(4000)}}
    createBufferSource(){return new Source('grain')}
    createOscillator(){return new Source('knock')}
    async resume(){}
    async close(){}
  }
  const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
  Object.defineProperty(globalThis,'AudioContext',{configurable:true,value:Mixer});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'AudioContext',original);else delete globalThis.AudioContext});
  const sound=createAmbience('/',()=>assert.fail('music should remain off'));
  sound.select('quiet');
  sound.setHidden(true,true);
  sound.tile();assert.equal(starts.length,0);
  sound.toggle();starts.length=0;
  assert.deepEqual(buses.map(b=>b.value),[0,.42]);
  sound.rustle();sound.shutter();sound.wing(.5,1,0);assert.equal(starts.length,0);
  sound.tile();
  assert.deepEqual(starts,[['grain',2],['knock',2.122],['knock',2.125]]);
  sound.setLevels(0);sound.tile();assert.equal(starts.length,3);
  sound.setLevels(50);sound.setHidden(true);
  assert.deepEqual(buses.map(b=>b.value),[0,0]);
  sound.tile();assert.equal(starts.length,3);
  sound.setHidden(false);sound.tile();assert.equal(starts.length,3);
  assert.deepEqual(buses.map(b=>b.value),[.5,0]);
  sound.wing(22,0,1);assert.equal(starts.length,3);
  sound.setReading(true);sound.wing(-1,3,.8);assert.equal(starts.length,3);
  sound.setReading(false);sound.wing(-1,3,.8);sound.wing(-1,3,.8,true);
  assert.deepEqual(starts.splice(3),[['grain',2],['grain',2]]);
  sound.setHidden(true,true);sound.toggle();
  sound.tile();assert.equal(starts.length,3);
  sound.dispose();
});
