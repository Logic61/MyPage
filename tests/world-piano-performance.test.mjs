import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMidiPlayback,createMidiTransport} from '../src/scripts/mountain-world/midi-playback.ts';

test('the three full scores use true polyphony on the piano, without folding register',()=>{
  for(const [filename,count] of [['bach-bwv846',549],['beethoven-fur-elise',905],['joplin-entertainer',2621]]){
    const timeline=parseMidiPlayback(fs.readFileSync(new URL('../public/world/music/'+filename+'.mid',import.meta.url)));
    assert.equal(timeline.notes.length,count);
    assert.ok(new Set(timeline.notes.map(n=>n.track)).size>=2,filename);
    const starts=Object.groupBy(timeline.notes,n=>n.start);
    const chord=Object.values(starts).find(group=>new Set(group.map(n=>n.pitch)).size>=3);
    assert.ok(chord,filename);
    let clock=10,anySounding=false;
    const transport=createMidiTransport(()=>clock,{
      schedule(note,when,offset){assert.ok(when>=clock&&offset>=0);anySounding ||= chord.some(n=>n.pitch===note.pitch);},
      clear(){anySounding=false;},
    });
    transport.load(timeline);transport.seek(chord[0].start);transport.play();
    for(const pitch of chord.map(n=>n.pitch))assert.ok(transport.pressed().some(n=>n.pitch===pitch));
    assert.ok(anySounding);
    transport.pause();assert.equal(anySounding,false);
    transport.stop();assert.equal(transport.time(),0);
    assert.ok(timeline.notes.every(n=>n.pitch>=21&&n.pitch<=108));
  }
});
