import {test} from 'node:test';
import assert from 'node:assert/strict';
import {excerpt} from '../src/scripts/mountain-world/folio-finder.ts';

test('reading excerpts keep the original spelling, including across line breaks',()=>{
  assert.deepEqual(excerpt('应疑瘦枝，\n  负雪堪栖否。','负雪堪栖否'),
    {before:'应疑瘦枝， ',hit:'负雪堪栖否',after:'。'});
  assert.deepEqual(excerpt('The Great\nWind.','great wind',true),{before:'The ',hit:'Great Wind',after:'.'});
  assert.deepEqual(excerpt('S & T: R*(x) <= 1','R*(x)'),{before:'S & T: ',hit:'R*(x)',after:' <= 1'});
  assert.equal(excerpt('a','   '),undefined);
  assert.equal(excerpt('a','b'),undefined);
});

test('short snippets never split a surrogate pair at the margin',()=>{
  const many='𠮷'.repeat(30);
  const result=excerpt(many+'正中'+many,'正中');
  assert.equal(result.before,'…'+'𠮷'.repeat(19));
  assert.equal(result.after,'𠮷'.repeat(19)+'…');
});
