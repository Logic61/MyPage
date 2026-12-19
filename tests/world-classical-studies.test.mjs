import assert from 'node:assert/strict';
import test from 'node:test';
import { classicalStudies } from '../src/scripts/mountain-world/classical-studies.ts';
import {pianoLabel,pianoCode,pianoPitch} from '../src/scripts/mountain-world/piano-map.ts';

test('all four source excerpts remain playable in the original mapping',()=>{
  assert.equal(classicalStudies.length,4);
  assert.equal(new Set(classicalStudies.map(p=>p.id)).size,4);
  for(const item of classicalStudies)for(const part of item.parts){
    assert.ok(item.source.startsWith('https:'));
    for(const bar of part.bars){
      assert.equal(bar.reduce((sum,[,ticks])=>sum+ticks,0),part.ticksPerBar);
      for(const [pitch] of bar)if(pitch>0){
        const label=pianoLabel(pitch);
        assert.match(label,/^⇧?[A-Z]$/);
        assert.equal(pianoPitch(pianoCode({code:'',key:label.at(-1)}),label.startsWith('⇧')),pitch);
      }
    }
  }
});

test('extended Mozart excerpts finish at their documented phrase boundaries',()=>{
  const k525=classicalStudies.find(p=>p.id==='mozart-k525').parts[0].bars;
  const k545=classicalStudies.find(p=>p.id==='mozart-k545').parts[0].bars;
  assert.equal(k525.length,14);assert.equal(k545.length,12);
  assert.deepEqual(k525.at(-1),[[55,2],[0,2],[57,2],[0,2],[59,2],[0,6]]);
  assert.deepEqual(k545.at(-1),[[62,4],[67,4],[55,4],[0,4]]);
});
