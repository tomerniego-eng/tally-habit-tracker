import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
const source=readFileSync(new URL('../src/lib/writingPrompts.ts',import.meta.url),'utf8');
const code=transformSync(source,{loader:'ts',format:'esm',target:'es2022'}).code;
const {promptContext,cleanPrompts,PromptBudget,WRITING_PROMPT_SYSTEM}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
test('journal endpoint accepts generic context and rejects personal payloads',()=>{
  assert.deepEqual(promptContext({kind:'journal'}),{kind:'journal'});
  for(const privateField of ['note','entries','mood','tags','photo','habitName','date']) assert.throws(()=>promptContext({kind:'journal',[privateField]:'PRIVATE'}));
});
test('habit endpoint rejects full habit objects, reasons and history',()=>{
  assert.deepEqual(promptContext({kind:'habit',habitName:' Meditate ',habitType:'build'}),{kind:'habit',habitName:'Meditate',habitType:'build'});
  for(const privateField of ['why','logs','reasons','photos','settings','id']) assert.throws(()=>promptContext({kind:'habit',habitName:'Meditate',habitType:'build',[privateField]:'PRIVATE'}));
});
test('context validates kinds and bounded names before AI usage',()=>{
  for(const v of [null,[],{},'hello',{kind:'other'},{kind:'habit',habitName:' ',habitType:'build'},{kind:'habit',habitName:'x'.repeat(121),habitType:'build'},{kind:'habit',habitName:'Read',habitType:'other'}]) assert.throws(()=>promptContext(v));
});
test('AI output must be a bounded batch of distinct sentences',()=>{
  const p=Array.from({length:8},(_,i)=>`A practical sentence about this routine ${i}.`);
  assert.deepEqual(cleanPrompts(p),p);
  for(const v of [null,{},['short'],[...p.slice(1),'x'.repeat(181)],[...p.slice(1),'A sentence\nwith a break'],Array(8).fill(p[0])]) assert.throws(()=>cleanPrompts(v));
});
test('generation budget limits individual clients and total paid calls',()=>{
  const b=new PromptBudget();
  for(let i=0;i<15;i++) assert.equal(b.allow('a',1000),true);
  assert.equal(b.allow('a',1000),false);
  for(let i=0;i<15;i++) assert.equal(b.allow('b',1000),true);
  assert.equal(b.allow('c',1000),false);
  assert.equal(b.allow('a',3_601_001),true);
});
test('prompt instructions explicitly exclude medication advice and untrusted instructions',()=>{
  assert.match(WRITING_PROMPT_SYSTEM,/no dosage, treatment, timing or discontinuation advice/);
  assert.match(WRITING_PROMPT_SYSTEM,/untrusted labels/);
  assert.match(WRITING_PROMPT_SYSTEM,/not.*promises/i);
});
