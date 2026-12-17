import type { Bar } from './mozart-k265';

// SMF 0/1, PPQN only. https://midi.org/standard-midi-files-specification
// Pure local decoding, not a synthesizer. No device messages are forwarded.
export const MIDI_MAX_BYTES = 2 * 1024 * 1024;
const errors = {
  size: 'MIDI 文件不能超过 2 MB。', invalid: 'MIDI 文件不完整或格式有误。',
  unsupported: '请用标准 MIDI 0 或 1 型文件，时间格式选 PPQN。',
  empty: '没有可练习的非打击乐音符。', complex: '曲谱太长，请先截取一段再导入。',
  range: '这条音轨超出钢琴的 88 键范围，请换一轨。',
};
function fail(code: keyof typeof errors): never {
  throw Object.assign(new Error(errors[code]), {code});
}

type Note = { pitch: number; start: number; duration: number };
/** Zero-based file track and channel. Start and duration are original MIDI ticks. */
export type MidiPracticeTrack = { index: number; channel: number; name: string; notes: Note[] };

export function parseMidiPractice(input: Uint8Array | ArrayBuffer) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (data.length > MIDI_MAX_BYTES) fail('size');
  let pos = 0, limit = data.length, events = 0;
  function take(n: number) {
    if (n > limit - pos) fail('invalid');
    pos += n;
    return pos - n;
  }
  const byte = () => data[take(1)];
  const word = () => byte() * 256 + byte();
  const long = () => word() * 65536 + word();
  function vlq() {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const b = byte();
      n = n * 128 + (b & 127);
      if (b < 128) return n;
    }
    return fail('invalid');
  }

  if (long() !== 0x4d546864) fail('invalid'); // MThd
  const header = long();
  if (header < 6) fail('invalid');
  const format = word(), count = word(), ppqn = word();
  take(header - 6);
  if (format > 1 || (ppqn & 0x8000)) fail('unsupported');
  if (!count || !ppqn || (!format && count !== 1)) fail('invalid');
  if (count > 128) fail('complex');
  const tracks: MidiPracticeTrack[] = [];
  const decoder = new TextDecoder();
  for (let index = 0; index < count;) {
    const id = long(), size = long();
    if (id !== 0x4d54726b) { take(size); continue; } // Skip extension chunks.
    if (size > limit - pos) fail('invalid');
    limit = pos + size; // No event can consume bytes from the next track.
    const channels = new Map<number, Note[]>();
    const held = new Map<number, Note>();
    let tick = 0, running = 0, name = '', ended = false;
    while (pos < limit) {
      if (++events > 100_000) fail('complex');
      tick += vlq();
      let status = byte();
      if (status < 128) {
        if (!running) fail('invalid');
        status = running;
        pos--;
      }
      if (status >= 0xf0) {
        running = 0;
        if (status !== 0xff && status !== 0xf0 && status !== 0xf7) fail('invalid');
        const meta = status === 0xff ? byte() : -1;
        const len = vlq(), start = take(len);
        if (meta === 0x2f) {
          if (len || pos !== limit) fail('invalid');
          ended = true;
        } else if (meta === 3 && !name) {
          // Untrusted plain text; render with textContent, never as markup.
          name = decoder.decode(data.subarray(start, start + Math.min(len, 128)))
            .replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim().slice(0, 40);
        }
        continue;
      }
      running = status;
      const kind = status >> 4, channel = status & 15;
      const pitch = byte(), value = (kind === 12 || kind === 13) ? 0 : byte();
      if (pitch >= 128 || value >= 128) fail('invalid');
      if (channel === 9 || (kind !== 8 && kind !== 9)) continue;
      const key = channel * 128 + pitch, old = held.get(key);
      if (old) {
        old.duration = tick - old.start;
        held.delete(key);
      }
      if (kind === 9 && value) {
        const note = {pitch, start: tick, duration: 0};
        if (!channels.has(channel)) channels.set(channel, []);
        channels.get(channel)!.push(note);
        held.set(key, note);
      }
    }
    if (!ended) fail('invalid');
    for (const note of held.values()) note.duration = tick - note.start;
    for (const [channel, all] of channels) {
      // Upper voice: ignore accompanying attacks under a still-sounding note.
      const notes: Note[] = [];
      for (const note of all) {
        if (!note.duration) continue;
        const prev = notes.at(-1);
        if (prev && prev.start + prev.duration > note.start) {
          if (note.pitch < prev.pitch) continue;
          if (prev.start === note.start) notes.pop();
        }
        notes.push(note);
      }
      if (notes.length) tracks.push({index, channel, name, notes});
    }
    index++;
    limit = data.length;
  }
  if (!tracks.length) fail('empty');
  // Prefer a sustained treble part over a bass line or isolated high effects.
  const rank = (t: MidiPracticeTrack) =>
    t.notes.reduce((s, n) => s + n.pitch, 0) / Math.max(8, t.notes.length);
  return {tracks: tracks.sort((a, b) => rank(b) - rank(a)), ppqn};
}

/** Approximate one-hand exercise, not the original meter. Each group spans
 * four quarters. Round absolute positions, not durations, to avoid drift. */
export function midiPracticeBars(track: MidiPracticeTrack, ppqn: number): {bars: Bar[]; ticksPerBar: number} {
  if (!track.notes.length) fail('empty');
  const ticksPerBar = 16, bars: [number, number][][] = [];
  const grid = (tick: number) => Math.round(tick * 4 / ppqn);
  const first = Math.floor(grid(track.notes[0].start) / ticksPerBar) * ticksPerBar;
  const line: {pitch:number; start:number; end:number}[] = [];
  for (const note of track.notes) {
    const start = grid(note.start) - first;
    const end = Math.max(start + 1, grid(note.start + note.duration) - first);
    if (!Number.isSafeInteger(end) || end > 512 * ticksPerBar) fail('complex');
    if (note.pitch < 21 || note.pitch > 108) fail('range');
    const prev = line.at(-1);
    if (prev && prev.start === start) {
      if (prev.pitch > note.pitch) continue;
      line.pop();
    }
    line.push({pitch: note.pitch, start, end});
  }
  let cursor = 0;
  function fill(pitch: number, to: number) {
    while (cursor < to) {
      if (cursor % ticksPerBar === 0) bars.push([]);
      const n = Math.min(to - cursor, ticksPerBar - cursor % ticksPerBar);
      bars.at(-1)!.push([pitch, n]);
      cursor += n;
      if (pitch) pitch = -1; // continuation, not another attack
    }
  }
  for (const [i, note] of line.entries()) {
    fill(0, note.start);
    fill(note.pitch, Math.min(note.end, line[i + 1]?.start ?? note.end));
  }
  fill(0, Math.ceil(cursor / ticksPerBar) * ticksPerBar);
  return {bars, ticksPerBar};
}
