import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {parsePlainLanguageSymptoms} from './symptom-parse.ts';

describe('plain-language symptom parser',()=>{
 it('detects organs, systems, labels, and severe level from natural pain text',()=>{
  const res=parsePlainLanguageSymptoms('Sharp lower back pain and knee stiffness since morning, plus mild headache');
  assert.ok(res.organs.includes('bones'));
  assert.ok(res.organs.includes('brain'));
  assert.ok(res.systems.includes('skeletal'));
  assert.ok(res.systems.includes('nervous'));
  assert.equal(res.severity,3);
  assert.ok(res.suggestedTitle.startsWith('Symptom log ·'));
 });

 it('detects mild severity and digestive/cardiac symptoms',()=>{
  const mild=parsePlainLanguageSymptoms('Mild heartburn and bloating after dinner');
  assert.ok(mild.organs.includes('stomach'));
  assert.ok(mild.organs.includes('intestines'));
  assert.equal(mild.severity,1);

  const chest=parsePlainLanguageSymptoms('Chest tightness and shortness of breath on stairs');
  assert.ok(chest.organs.includes('heart'));
  assert.ok(chest.organs.includes('lungs'));
  assert.equal(chest.severity,2);
 });

 it('falls back to general pain when body part is unspecified',()=>{
  const res=parsePlainLanguageSymptoms('Feeling sore and aching today');
  assert.deepEqual(res.organs,['muscles']);
  assert.deepEqual(res.labels,['General pain / discomfort']);
 });
});
