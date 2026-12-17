import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMidiPractice, midiPracticeBars, MIDI_MAX_BYTES } from '../src/scripts/mountain-world/midi-import.ts';

const eot = [0, 255, 47, 0];
function smf(tracks, {format = tracks.length > 1 ? 1 : 0, ppqn = 96} = {}) {
  const bytes = [77, 84, 104, 100, 0, 0, 0, 6, 0, format, 0, tracks.length, ppqn >> 8, ppqn & 255];
  for (const track of tracks) {
    const n = track.length;
    bytes.push(77, 84, 114, 107, 0, n >> 16, (n >> 8) & 255, n & 255);
    for (const b of track) bytes.push(b);
  }
  return Uint8Array.from(bytes);
}

test('format 0: channels, running status, chords, zero-velocity release and genuine rests', () => {
  const data = smf([[
    0, 192, 0, 0, 208, 64, 0, 176, 64, 127,
    0, 153, 44, 100, 0, 145, 48, 64,
    0, 144, 60, 90, 0, 64, 90, 0, 62, 90,
    24, 55, 90, 72, 64, 0, 24, 66, 80, 48, 128, 66, 0,
    0, 129, 48, 0, ...eot,
  ]]);
  const {tracks, ppqn} = parseMidiPractice(data.buffer);
  assert.equal(ppqn, 96);
  assert.deepEqual(tracks.map(t=>t.channel), [0, 1]); // No drums or merged bass.
  assert.deepEqual(tracks[0].notes, [
    {pitch:64, start:0, duration:96}, {pitch:66, start:120, duration:48},
  ]);
  assert.deepEqual(midiPracticeBars(tracks[0], ppqn), {
    bars:[[[64,4], [0,1], [66,2], [0,9]]], ticksPerBar:16,
  });
});

test('format 1: metadata, SysEx, VLQs, multi-byte note length, tied bar and first empty bar skipped', () => {
  const file = smf([
    [0, 255, 81, 3, 7, 161, 32, ...eot],
    [0, 255, 3, 6, ...Buffer.from('<Solo>'), 0, 240, 2, 12, 247,
      0x85, 0x50, 144, 72, 64, 0x81, 0x40, 128, 72, 0, ...eot],
  ]);
  const {tracks, ppqn} = parseMidiPractice(file);
  assert.deepEqual(tracks, [{
    index:1, channel:0, name:'Solo', notes:[{pitch:72, start:720, duration:192}],
  }]);
  assert.deepEqual(midiPracticeBars(tracks[0], ppqn).bars, [
    [[0,14],[72,2]], [[-1,6],[0,10]],
  ]);
});

test('round absolute attacks, suppress near-simultaneous duplicates; no drift after triplets', () => {
  const notes = [0, 1, 32, 64, 96].map((start,i)=>({start, pitch:65+i, duration:32}));
  assert.deepEqual(midiPracticeBars({notes},96).bars, [
    [[66,1],[67,2],[68,1],[69,1],[0,11]],
  ]);
});

test('reject malformed headers, unsupported timing, isolated running data and out-of-chunk reads', () => {
  const note = [0, 144, 60, 64, 96, 60, 0, ...eot];
  const file = smf([note]);
  for (let i=0;i<file.length;i++) {
    assert.throws(()=>parseMidiPractice(file.subarray(0,i)),{code:'invalid'});
  }
  for (const track of [
    [0, 64, 127, ...eot], [0, 144, 60, 255, ...eot], [0, 255, 3, 8, ...eot],
    [128, 128, 128, 128, 0, ...note], [0, 144, 60, 90, 12, 255, 1, 0, 0, 60, 0, ...eot],
  ]) assert.throws(()=>parseMidiPractice(smf([track,note])),{code:'invalid'});
  for (const options of [{ppqn:0xe728},{format:2}]) {
    assert.throws(()=>parseMidiPractice(smf([note],options)),{code:'unsupported'});
  }
  assert.throws(()=>parseMidiPractice(smf([[0,153,60,64,96,60,0,...eot]])),{code:'empty'});
});

test('file/event and duration caps; out-of-range pitches never silently transposed', () => {
  assert.throws(()=>parseMidiPractice(new Uint8Array(MIDI_MAX_BYTES+1)),{code:'size'});
  const tooMany = [0,192,1];
  for(let i=0;i<100_000;i++) tooMany.push(0,1);
  tooMany.push(...eot);
  assert.throws(()=>parseMidiPractice(smf([tooMany])),{code:'complex'});
  const {tracks,ppqn} = parseMidiPractice(smf([
    [0,144,60,64, 255,255,255,127,60,0,...eot], [0,144,120,64,96,120,0,...eot],
  ]));
  for(const t of tracks) assert.throws(
    ()=>midiPracticeBars(t,ppqn), {code:t.index ? 'range' : 'complex'},
  );
});
