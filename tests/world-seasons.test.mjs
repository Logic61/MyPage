import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as court from '../src/scripts/mountain-world/hall-terrace.ts';
import {localDay,stageFor} from '../src/scripts/mountain-world/seed.ts';
import * as moon from '../src/scripts/mountain-world/celestial-cycle.ts';
import {standardPairs, sliceAt, correlated, correlation, rank, levels, exchange, comparable, readStudy} from '../src/scripts/mountain-world/cabinet-maths.ts';

const source=fs.readFileSync(new URL('../src/scripts/mountain-world/weather-cycle.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const seasons={};
vm.runInNewContext(compiled,{exports:seasons,require:id=>{assert.equal(id,'./hall-terrace');return court;}});

test('the mountain almanac uses a local calendar day, never a network or a reroll',()=>{
  assert.equal(seasons.forecast('toString'),'auto');
  assert.equal(seasons.forecast('mist'),'mist');
  const observations=new Set();
  for(let i=0;i<365;i++) {
    const date=new Date(2026,0,1+i,0,1),sky=seasons.seasonAt(date);
    date.setHours(23,59);
    observations.add(sky); assert.equal(seasons.seasonAt(date),sky);
    if(date.getMonth()>2&&date.getMonth()<10)assert.notEqual(sky,'snow');
  }
  assert.deepEqual([...observations].sort(),['clear','mist','rain','snow']);
});

test('seedlings follow local mornings, and do not appear before the poem was opened',()=>{
  const start=localDay(new Date(2026,11,31,23,59));
  const next=localDay(new Date(2027,0,1,0,1));
  assert.equal(next,start+1);
  assert.equal(stageFor(next,null),0);
  assert.equal(stageFor(start,next),0);
  assert.equal(stageFor(start,start),1);
  assert.equal(stageFor(next,start),2);
  assert.equal(stageFor(next+2,start),3);
  assert.equal(stageFor(next+6,start),4);
});

test('cover and courtyard share the weather and local date, including the lunar terminator',()=>{
  const source=fs.readFileSync(new URL('../src/scripts/mountain-world/cover.ts',import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const exports={};
  vm.runInNewContext(code,{exports,require:id=>id==='./celestial-cycle'?moon:seasons});
  const now=new Date(2026,11,14,14,0);
  assert.equal(exports.impression(now,'auto','clear'),'day');
  assert.equal(exports.impression(now,'6.4','clear'),'dawn');
  assert.equal(exports.impression(now,'17.9','clear'),'dusk');
  assert.equal(exports.impression(now,'22','snow'),'snow-dark');
  const today=seasons.seasonAt(now);
  assert.equal(exports.impression(now),today==='clear'?'day':today);
  assert.match(exports.phasePath(0),/0 1 20 34A14\.000 14 0 0 0 /);
  assert.match(exports.phasePath(.5),/0 0 20 34A14\.000 14 0 0 0 /);
  assert.notEqual(exports.phasePath(.75),exports.phasePath(.25));
  assert.equal(exports.invitedWalk('#walk/snow')[1],'snow');
  for(const year of [2025,2026,2027,2028]){
    assert.equal(exports.impression(new Date(year,11,14,13),'auto','auto'),'snow');
    assert.equal(exports.impression(new Date(year,11,14,13),'auto','clear'),'day');
  }
  assert.equal(exports.invitedWalk('#walk/dream')[1],'piano-seat');
  assert.equal(exports.invitedWalk('#walk/piano')[1],'piano-seat');
  assert.equal(exports.invitedWalk('#walk/pond')[1],'garden-light');
  assert.equal(exports.invitedWalk('#walk/lantern')[1],'projector');
  for(const hash of ['#cabinet/piano/dream','#walk/','#__proto__','#walk/toString','#walk/lantern/'])
    assert.equal(exports.invitedWalk(hash),undefined);
});

test('wind and rain follow the eaves and leave the pool, bridge and landings open',()=>{
  const {shelterAt}=seasons;
  for(const [x,z] of seasons.eaves)assert.equal(shelterAt(x,court.walkRiseAt(x,z)+1.98,z),1);
  const chess=court.CHESS_PAVILION;
  assert.equal(shelterAt(chess.x,2,chess.z),1);
  for(const [x,z] of [[0,5],[0,22],[26,-2.6],[-23,2],[17.5,5],[-17.5,5]])
    assert.equal(shelterAt(x,2,z),0);
  assert.equal(shelterAt(26,5,-12),0);
  assert.ok(shelterAt(26,.18,-7.42)>0&&shelterAt(26,.18,-7.42)<1);
});

test('moving rho keeps the same independent draws, with valid degenerate endpoints',()=>{
  const original=standardPairs(29,30000);
  assert.deepEqual(standardPairs(29,10),original.slice(0,10));
  for(const rho of [-1,-.67,0,.33,1]){
    const points=correlated(original,rho);
    const law=sliceAt(rho,-1.32);
    assert.equal(law.mean,-1.32*rho);
    assert.equal(law.variance,1-rho*rho);
    assert.ok(Math.abs(correlation(points)-rho)<.025);
    for(let i=0;i<10;i++){
      const [x,y]=points[i];
      assert.equal(x,original[i][0]);
      assert.equal(y,x*rho+law.sigma*original[i][1]);
    }
  }
});

test('the whole Boolean lattice is reachable and every exchange yields an antichain',()=>{
  for(const n of [3,4]){
    const rows=levels(n);
    assert.deepEqual(rows.map(row=>row.length),n===3?[1,3,3,1]:[1,4,6,4,1]);
    rows.forEach((row,i)=>row.forEach(set=>assert.equal(rank(set),i)));
    const pending=[[]], seen=new Set(['']);
    for(const family of pending){
      assert.ok(family.length<=rows[n>>1].length);
      for(const choice of rows.flat()){
        const next=exchange(family,choice).sort((a,b)=>a-b);
        assert.equal(next.includes(choice),!family.includes(choice));
        for(let i=0;i<next.length;i++)for(let j=0;j<i;j++)assert.equal(comparable(next[i],next[j]),false);
        const id=next.join(',');
        if(!seen.has(id)){seen.add(id);pending.push(next);}
      }
    }
    assert.equal(seen.size,n===3?20:168);
  }
});

test('a damaged local plate cannot supply invalid ranks or a non-real covariance',()=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>JSON.stringify({page:'notebook',n:3,family:[5,3,-1,16,1,null,{}],rho:5,seed:-2}),
  }});
  try {
    const state=readStudy();
    assert.equal(state.page,'normal');assert.equal(state.rho,.7);assert.equal(state.seed,4294967294);
    assert.deepEqual(state.family,[1]);
  } finally {
    if(saved)Object.defineProperty(globalThis,'localStorage',saved);
    else delete globalThis.localStorage;
  }
});
