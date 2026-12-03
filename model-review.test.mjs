import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewText } from './model-review.mjs';

test('different inference passes produce an evidence-anchored interpretation', async () => {
  const msg='The hardwood will arrive Friday.';
  const answers=[{type:'delay',quote:'arrive Friday'}, {supported:true}];
  const result=await reviewText(msg,async()=>answers.shift());
  assert.equal(result.type,'delay');
  assert.equal(answers.length,0);
});
test('a disagreement, invented quote or unsupported action falls back to clarification', async () => {
  for (const answers of [
    [{type:'delay',quote:'Friday'},{supported:false}],
    [{type:'completion',quote:'something never supplied'}],
    [{type:'approve',quote:'Friday'}]
  ]) {
    assert.equal((await reviewText('Friday',async()=>answers.shift())).type,'unclear');
  }
});

