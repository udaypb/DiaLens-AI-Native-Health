import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {parseAiJson,mergeMeasurements} from './ai-parse.ts';
import type {Measurement} from './health.ts';
describe('on-device AI parsing',()=>{
 it('parses a valid array and defaults a missing unit',()=>{const [m]=parseAiJson('[{"metric":"hba1c","value":5.8,"unit":"","date":"2026-09-10","low":4,"high":5.6,"evidence":"HbA1c 5.8 %"}]','');assert.equal(m.metric,'hba1c');assert.equal(m.value,5.8);assert.equal(m.unit,'%');assert.equal(m.date,'2026-09-10');assert.equal(m.low,4);assert.equal(m.high,5.6);assert.equal(m.excerpt,'HbA1c 5.8 %')});
 it('ignores prose around the array',()=>{const rows=parseAiJson('Here you go:\n[{"metric":"ldl","value":142,"unit":"mg/dL","date":"2026-09-10"}]\nDone.','');assert.equal(rows.length,1);assert.equal(rows[0].metric,'ldl')});
 it('drops unknown metric ids and non-finite values',()=>{const rows=parseAiJson('[{"metric":"unknownBiomarker","value":40,"unit":"ng/mL"},{"metric":"glucose","value":"105","unit":"mg/dL"},{"metric":"alt","value":null,"unit":"U/L"},{"metric":"tsh","value":2.1,"unit":"mIU/L"}]','2026-09-10');assert.deepEqual(rows.map(r=>r.metric),['tsh'])});
 it('drops invalid low and high pairs',()=>{const rows=parseAiJson('[{"metric":"hdl","value":44,"unit":"mg/dL","low":80,"high":40},{"metric":"ldl","value":142,"unit":"mg/dL","low":0},{"metric":"ast","value":25,"unit":"U/L","low":10,"high":40}]','');assert.equal(rows[0].low,undefined);assert.equal(rows[0].high,undefined);assert.equal(rows[1].low,undefined);assert.equal(rows[2].low,10);assert.equal(rows[2].high,40)});
 it('applies the fallback date only when the row date is invalid',()=>{const rows=parseAiJson('[{"metric":"creatinine","value":0.9,"unit":"mg/dL","date":"09/10/26"},{"metric":"egfr","value":95,"unit":"mL/min/1.73m²","date":"2026-09-10"}]','2026-09-11');assert.equal(rows[0].date,'2026-09-11');assert.equal(rows[1].date,'2026-09-10');assert.equal(parseAiJson('[{"metric":"bmi","value":24.3,"unit":"kg/m²"}]','')[0].date,'')});
 it('returns nothing for garbage text',()=>{assert.deepEqual(parseAiJson('I could not read this report.','2026-09-10'),[]);assert.deepEqual(parseAiJson('[{"metric":','2026-09-10'),[]);assert.deepEqual(parseAiJson('{"metric":"hba1c","value":5.8}','2026-09-10'),[])});
});
describe('merging regex and AI rows',()=>{
 const regexRow:Measurement={id:'candidate-0',metric:'hba1c',value:5.8,unit:'%',date:'2026-09-10',source:'lab.txt',excerpt:'HbA1c 5.8 %'};
 const aiRow:Measurement={id:'ai-0',metric:'hba1c',value:5.9,unit:'%',date:'2026-09-10',source:'lab.txt',excerpt:'[AI] HbA1c 5.9 %'};
 it('keeps the regex row on the same metric and date',()=>{const merged=mergeMeasurements([regexRow],[aiRow]);assert.equal(merged.length,1);assert.equal(merged[0].value,5.8);assert.equal(merged[0].excerpt,'HbA1c 5.8 %')});
 it('adds an AI row for a metric the regex missed',()=>{const merged=mergeMeasurements([regexRow],[{...aiRow,id:'ai-1',metric:'tsh',value:2.1,unit:'mIU/L',excerpt:'TSH 2.1 mIU/L'}]);assert.equal(merged.length,2);assert.equal(merged[1].metric,'tsh');assert.equal(merged[1].id,'ai-1')});
 it('leaves the AI excerpt untouched',()=>{const merged=mergeMeasurements([],[aiRow]);assert.equal(merged[0].excerpt,'[AI] HbA1c 5.9 %');assert.equal(merged[0].source,'lab.txt')});
});
