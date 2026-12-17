import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fixedDo } from '../src/scripts/mountain-world/fixed-do.ts';
import { originalPopStudy } from '../src/scripts/mountain-world/original-pop-study.ts';
import { parseMidiPractice,midiPracticeBars } from '../src/scripts/mountain-world/midi-import.ts';
import { pianoLabel,pianoPitch,pianoCode } from '../src/scripts/mountain-world/piano-map.ts';
import { expandedStudies } from '../src/scripts/mountain-world/expanded-studies.ts';

test('fixed-do remains C-referenced, with octave record, irrespective of key',()=>{
  assert.deepEqual(fixedDo(48),{label:'1',octave:-1});
  assert.deepEqual(fixedDo(61),{label:'♯1',octave:0});
  assert.deepEqual(fixedDo(74),{label:'2',octave:1});
  assert.deepEqual(fixedDo(88),{label:'3',octave:2});
});

test('original pop piece MIDI round-trips the identical melody without triggering accompaniment',()=>{
  const bytes=fs.readFileSync(new URL('../public/world/music/after-the-rain.mid',import.meta.url));
  const {tracks,ppqn}=parseMidiPractice(bytes);
  const melody=tracks.find(t=>t.name==='Melody');
  assert.ok(melody);
  assert.deepEqual(midiPracticeBars(melody,ppqn).bars, originalPopStudy.parts.flatMap(p=>p.bars));
  assert.ok(tracks.length>=2);
});

test('new shelf entries have unique route IDs and followable fixed-length bars',()=>{
  const entries=[...expandedStudies,originalPopStudy];
  assert.equal(new Set(entries.map(t=>t.id)).size,entries.length);
  for(const piece of entries){
    assert.match(piece.id,/^[a-z0-9-]+$/);
    for(const part of piece.parts){
      assert.ok(part.bars.length>0);
      for(const bar of part.bars){
        assert.equal(bar.reduce((n,[,ticks])=>n+ticks,0),part.ticksPerBar,piece.id);
        for(const [pitch] of bar)if(pitch>0){
          const label=pianoLabel(pitch);
          assert.match(label,/^⇧?[A-Z]$/);
          assert.equal(pianoPitch(pianoCode({code:'',key:label.at(-1)}),label.startsWith('⇧')),pitch,piece.id);
        }
      }
    }
  }
});
