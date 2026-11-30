const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { writingRequest, promptPlaceholder, readPromptBatch } = require(join(process.env.TALLY_TEST_BUILD, 'writingPrompts.js'));
const { HABIT_TEMPLATES, makeTemplateInput } = require(join(process.env.TALLY_TEST_BUILD, 'templates.js'));
test('habit prompt payload includes name/kind only, never reasons or tracking data',()=>{
  assert.deepEqual(writingRequest({kind:'habit',habitName:' Meditate ',habitType:'build',why:'PRIVATE',logs:['PRIVATE'],id:'PRIVATE'}),
    {kind:'habit',habitName:'Meditate',habitType:'build'});
});
test('journal prompt payload is generic even if accidental personal fields exist',()=>{
  assert.deepEqual(writingRequest({kind:'journal',note:'PRIVATE',mood:'mixed',tags:['PRIVATE'],photo:'PRIVATE'}),{kind:'journal'});
});
test('blank or excessively long habit names do not trigger requests',()=>{
  assert.equal(writingRequest({kind:'habit',habitName:' ',habitType:'build'}),null);
  assert.equal(writingRequest({kind:'habit',habitName:'x'.repeat(121),habitType:'limit'}),null);
});
test('placeholder rotates but disappears on focus or when any writing exists',()=>{
  const p=['A sentence about a valued routine.','Another sentence about regular practice.'];
  assert.equal(promptPlaceholder('',false,p,1,'Write'),p[1]);
  assert.equal(promptPlaceholder('',false,p,3,'Write'),p[1]);
  assert.equal(promptPlaceholder('',true,p,1,'Write'),'');
  assert.equal(promptPlaceholder('My private reason',false,p,1,'Write'),'');
  assert.equal(promptPlaceholder(' ',false,p,1,'Write'),'');
  assert.equal(promptPlaceholder('',false,[],0,'Write'),'Write');
});
test('a prompt batch must be genuinely marked AI and contain bounded sentences',()=>{
  const prompts=Array.from({length:8},(_,i)=>`A practical sentence about the day ${i}.`);
  assert.deepEqual(readPromptBatch({source:'ai',prompts}),prompts);
  assert.throws(()=>readPromptBatch({source:'offline',prompts}));
  assert.throws(()=>readPromptBatch({source:'ai',prompts:['Short']}));
  assert.throws(()=>readPromptBatch({source:'ai',prompts:[...prompts.slice(1),'x'.repeat(181)]}));
});
test('Take medication is a real editable daily preset, not dosage advice',()=>{
  const t=HABIT_TEMPLATES.find(t=>t.name==='Take medication');
  assert.ok(t); const input=makeTemplateInput(t,'2026-10-13');
  assert.equal(input.type,'build'); assert.equal(input.period,'daily'); assert.equal(input.target,1);
  assert.equal(input.startDate,'2026-10-13'); assert.ok(!input.startTime);
});
