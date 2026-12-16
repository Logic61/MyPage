import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareSurfacePixels, prepareTerraces } from '../src/scripts/mountain-world/prepare-surfaces.ts';

test('courtyard textures transfer once and release the worker on completion, failure or early exit', async t => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  let worker;
  const workers = [];
  class TestWorker {
    stops = 0;
    constructor() { worker = this; workers.push(this); }
    postMessage(batch) { this.batch = batch; }
    terminate() { this.stops++; }
  }
  globalThis.window = new EventTarget();
  globalThis.Worker = TestWorker;
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
    if (previousWorker) Object.defineProperty(globalThis, 'Worker', previousWorker);
    else delete globalThis.Worker;
  });

  const visit = new AbortController();
  const prepared = prepareSurfacePixels(visit.signal);
  assert.equal(worker.batch, 'all');
  const returned = new Map();
  worker.onmessage({ data: returned });
  assert.equal(await prepared, returned);
  visit.abort();
  assert.equal(worker.stops, 1);

  const failed = prepareSurfacePixels(new AbortController().signal);
  worker.onerror();
  assert.equal(await failed, undefined);
  assert.equal(worker.stops, 1);

  const noRenderer = new AbortController();
  const pending = prepareSurfacePixels(noRenderer.signal);
  noRenderer.abort();
  assert.equal(await pending, undefined);
  assert.equal(worker.stops, 1);

  window.navigator = { hardwareConcurrency: 8 };
  const split = prepareSurfacePixels(new AbortController().signal);
  const [stone, finish] = workers.slice(-2);
  assert.deepEqual([stone.batch, finish.batch], ['stonework', 'finishes']);
  finish.onmessage({ data: new Map([['paper', 2]]) });
  stone.onmessage({ data: new Map([['stone', 1]]) });
  assert.deepEqual(await split, new Map([['stone', 1], ['paper', 2]]));
  assert.equal(stone.stops, 1);
  assert.equal(finish.stops, 1);

  const partial = prepareSurfacePixels(new AbortController().signal);
  workers.at(-2).onerror();
  worker.onmessage({ data: returned });
  assert.equal(await partial, returned);

  const interrupted = new AbortController();
  const abandoned = prepareSurfacePixels(interrupted.signal);
  interrupted.abort();
  assert.equal(await abandoned, undefined);
  assert.deepEqual(workers.slice(-2).map(w => w.stops), [1, 1]);

  const leaving = new AbortController();
  const planting = prepareTerraces(leaving.signal, true);
  assert.equal(worker.batch, true);
  leaving.abort();
  worker.onmessage({data:{beds:[],colliders:[]}});
  assert.equal(await planting, undefined);
  assert.equal(worker.stops, 1, 'Closing the courtyard during transfer terminates its worker exactly once.');
  const planted = prepareTerraces(new AbortController().signal, false);
  const value = {beds:[], colliders:[],coarse:false};
  worker.onmessage({data:value});
  assert.equal(await planted,value);
  assert.equal(worker.stops,1);
  delete globalThis.Worker;
  assert.equal(await prepareTerraces(new AbortController().signal,false), undefined);
  assert.equal(await prepareSurfacePixels(new AbortController().signal), undefined);
});
