import {test} from 'node:test';
import assert from 'node:assert/strict';
import { PaperRoll, decodeRoll, rollDuration, travel, limitCuts, limitMs } from '../src/scripts/mountain-world/piano-roll.ts';

test('the clock starts on the first chord and the pedal holds sound, not keys',()=>{
  const roll=new PaperRoll();
  assert.equal(roll.elapsed(50000),0);
  roll.strike('one',60,.8477,70000);roll.strike('two',64,.8,70000);
  roll.lift('two',true,70112.4);roll.lift('one',true,70204);
  roll.strike('three',67,.85,70303);
  roll.damp(70405);
  const cuts=roll.finish(70698);
  assert.deepEqual(cuts,[
    {pitch:60,at:0,up:204,end:405,force:.85},
    {pitch:64,at:0,up:112,end:405,force:.8},
    {pitch:67,at:303,up:698,end:698,force:.85}
  ]);
  assert.equal(rollDuration(cuts),698);
  assert.equal(travel(cuts[0],-1),0);assert.ok(travel(cuts[0],65)>.99);
  assert.ok(travel(cuts[0],225)<.6);assert.equal(travel(cuts[0],289),0);
  assert.deepEqual(decodeRoll(JSON.stringify(cuts)),cuts);
});

test('touch glissando, retrigger, simultaneous fingers and immediate releases stay independent',()=>{
  const roll=new PaperRoll();
  roll.strike('a',33,.5,0);roll.strike('b',33,.7,10);roll.strike('a',35,.6,32);
  roll.lift('a',false,32);roll.lift('a',false,100);
  const cuts=roll.finish(120);
  assert.deepEqual(cuts.map(c=>[c.at,c.end]),[[0,32],[10,120],[32,33]]);
  assert.equal(rollDuration([]),0);
  assert.deepEqual(decodeRoll(JSON.stringify(cuts)),cuts);
});

test('a roll is bounded, with no truncated sustained notes beyond the final edge',()=>{
  const roll=new PaperRoll(), many=new PaperRoll();
  roll.strike('a',108,.5,0);roll.lift('a',true,1000);
  roll.strike('b',21,.7,limitMs-1);roll.strike('c',31,.5,limitMs);
  const cuts=roll.finish(limitMs+2000);
  assert.deepEqual(cuts.map(c=>c.end),[limitMs,limitMs]);
  for(let i=0;i<limitCuts+10;i++)many.strike('key',88,.36,i*12);
  assert.equal(many.full,true);
  assert.equal(decodeRoll(JSON.stringify(many.finish(4000))).length,limitCuts);
});

test('local data validation rejects malformed pitches, times and unbounded arrays',()=>{
  const cut={pitch:60,at:150,up:600,end:700,force:.74};
  for(const raw of [null,'',']','true','{}','[null]','[[]]',' '.repeat(28001),JSON.stringify(Array(limitCuts+1).fill(cut))]){
    assert.deepEqual(decodeRoll(raw),[]);
  }
  for(const value of [{at:-1},{at:150.7},{up:150},{end:599},{end:45001},{pitch:20},{pitch:109},{pitch:60.1},{force:1.2},{force:'1'}]){
    assert.deepEqual(decodeRoll(JSON.stringify([{...cut,...value}])),[]);
  }
  assert.deepEqual(decodeRoll(JSON.stringify([cut,{...cut,at:130}])),[]);
  assert.deepEqual(decodeRoll(JSON.stringify([{...cut,other:67}])),[cut]);
});

test('the two manuals share all 549 pitches of the public-domain 35-bar prelude',async()=>{
  const {prelude}=await import('../src/scripts/mountain-world/bwv-846.ts');
  const {createHash}=await import('node:crypto');
  const {bars,cuts}=prelude();
  assert.equal(bars.length,35);
  assert.equal(cuts.length,34*16+5);
  // Ordered note-ons extracted independently from wtk1-prelude1.mid,
  // Mutopia-2011/09/12-5. Sort simultaneous final attacks bass to treble.
  const data=Buffer.from(cuts.map(c=>c.pitch));
  assert.equal(createHash('sha256').update(data).digest('hex'),'f6a2af9bc631a12954fc56e0032bf0b24f770a1f2c94ce0422578786e0a0d135');
  bars.forEach((at,n)=>assert.equal(cuts[n*16].at,at));
  cuts.forEach(({pitch,at,up,end,force},n)=>{
    assert.ok(pitch>=36&&pitch<=84);
    assert.ok((n===0||at>cuts[n-1].at)&&up>at&&end===up);
    assert.ok(force>0&&force<=1);
  });
  assert.ok(cuts[0].up>cuts[7].at&&cuts[0].up<cuts[8].at);
  assert.ok(cuts[33*16].up>cuts[33*16+15].at);
  assert.deepEqual(decodeRoll(JSON.stringify(cuts)),[],'never accept the concert as visitor data');
});

test('late sample decodes, network loss and the two different tunings share no slots',async t=>{
  const {makeKeyBank}=await import('../src/scripts/mountain-world/keybank.ts');
  const lifecycle=new AbortController(),queue=[];
  const bank=makeKeyBank('/MyPage',lifecycle.signal);
  t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>queue.push({url,resolve})));
  const ctx={decodeAudioData:async data=>({numberOfChannels:2,length:1000,name:data})};
  const first=bank.warm(ctx,60,'flemish');
  assert.equal(first,bank.warm(ctx,60,'flemish'));
  const piano=bank.warm(ctx,60,'salamander');
  assert.deepEqual(queue.map(i=>i.url),['flemish','salamander'].map(b=>'/MyPage/world/music/'+b+'/C4.mp3'));
  const finish=i=>queue[i].resolve({ok:true,arrayBuffer:()=>queue[i].url});
  finish(1);await piano;finish(0);await first;
  assert.equal(bank.read(ctx,60,'salamander').buffer.name,queue[1].url);
  assert.equal(bank.read(ctx,60,'flemish').buffer.name,queue[0].url);
  const near=bank.read(ctx,61,'flemish');
  assert.equal(near.buffer.name,queue[0].url);
  assert.ok(Math.abs(near.rate-2**(1/12))<.0001);
  const pending=bank.warm(ctx,62,'flemish');
  queue[2].resolve({ok:false});await pending;
  await bank.warm(ctx,62,'flemish');
  assert.equal(queue.length,3,'a missed note is not fetched four times per beat');
  lifecycle.abort();
  assert.equal(bank.read(ctx,60,'flemish'),undefined);
  assert.equal(queue.length,3);
});

test('a scheduled change of instrument uses the new recording if ready, without waiting past the mix deadline',async t=>{
  const {makeKeyBank}=await import('../src/scripts/mountain-world/keybank.ts');
  const lifecycle=new AbortController(),queue=[],sounded=[];
  const bank=makeKeyBank('/MyPage',lifecycle.signal);
  t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>queue.push({url,resolve})));
  t.mock.timers.enable({apis:['setTimeout']});
  const ctx={currentTime:2,decodeAudioData:async data=>({numberOfChannels:2,length:1000,name:data})};
  const finish=i=>queue[i].resolve({ok:true,arrayBuffer:()=>queue[i].url});
  const sound=pitch=>()=>sounded.push(bank.read(ctx,pitch,'flemish')?.buffer.name??'fallback');
  bank.schedule(ctx,60,'flemish',2.12,sound(60));
  assert.equal(sounded.length,0);
  const first=bank.warm(ctx,60,'flemish');
  t.mock.timers.tick(39);finish(0);await first;
  assert.deepEqual(sounded,[queue[0].url]);
  bank.schedule(ctx,72,'flemish',2.12,sound(72));
  const other=bank.warm(ctx,72,'flemish');
  t.mock.timers.tick(82);assert.equal(sounded.length,1);
  t.mock.timers.tick(4);assert.equal(sounded.at(-1),'fallback');
  finish(1);await other;t.mock.timers.tick(150);
  assert.equal(sounded.length,2,'a late decode cannot sound a second attack');
  bank.schedule(ctx,80,'flemish',2.118,sound(80));
  const last=bank.warm(ctx,80,'flemish');
  lifecycle.abort();finish(2);await last;t.mock.timers.tick(300);
  assert.equal(sounded.length,2,'closing the cabinet discards the in-flight note');
});

test('the next figure refreshes a cached note instead of letting a newly decoded bass evict it',async t=>{
  const {makeKeyBank}=await import('../src/scripts/mountain-world/keybank.ts');
  const life=new AbortController(),bank=makeKeyBank('/MyPage',life.signal),files=[];
  t.mock.method(globalThis,'fetch',async url=>{
    files.push(url);return {ok:true,arrayBuffer:()=>url};
  });
  // Three 15 MiB samples fit alongside one another. The fourth displaces one.
  const ctx={decodeAudioData:async name=>({name,numberOfChannels:2,length:15*1024**2/8})};
  for (const pitch of [60,66,72,60,48])await bank.warm(ctx,pitch,'salamander');
  assert.equal(files.length,4);
  assert.equal(bank.read(ctx,60,'salamander')?.buffer.name,files[0]);
  assert.equal(files.length,4);
  await bank.warm(ctx,66,'salamander');
  assert.equal(files[4],files[1]);
  life.abort();
});
