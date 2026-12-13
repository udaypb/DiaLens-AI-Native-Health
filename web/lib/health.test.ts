import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {parseText,normalized,validDate,inferOrgans,demoRecords,metrics} from './health.ts';
describe('review candidates',()=>{
 it('extracts exact values and supplied ranges',()=>{const [m]=parseText('HbA1c: 5.8 % reference 4.0-5.6','lab','2026-09-10');assert.equal(m.value,5.8);assert.equal(m.unit,'%');assert.equal(m.low,4);assert.equal(m.high,5.6)});
 it('matches long names before overlapping short names',()=>{const [m]=parseText('Hemoglobin A1c 5.5 %','lab','2026-09-10');assert.equal(m.metric,'hba1c')});
 it('does not turn inequalities into exact results',()=>{assert.equal(parseText('eGFR > 90 mL/min/1.73m²','lab','2026-09-10').length,0)});
 it('does not invent missing units',()=>{assert.equal(parseText('Glucose 105','lab','2026-09-10')[0].unit,'')});
 it('does not extract numbers unrelated to a biomarker',()=>{assert.equal(parseText('Patient 25 years old. Report 3321.','lab','2026-09-10').length,0)});
 it('converts glucose mmol/L and both range endpoints',()=>{const m=normalized({...parseText('Glucose 5.5 mmol/L reference 3.9-5.5','lab','2026-09-10')[0]});assert.ok(Math.abs(m.value-99.1001)<.001);assert.equal(m.unit,'mg/dL');assert.ok(Math.abs(m.low!-70.27098)<.001)});
 it('rejects impossible collection dates',()=>{assert.equal(validDate('2026-02-30'),false);assert.equal(validDate('2024-02-29'),true);assert.equal(validDate('09/10/26'),false)});
 it('maps negative mentions to coverage without interpreting disease',()=>{assert.deepEqual(inferOrgans('No renal abnormality.'),['urinary'])});
 it('keeps illustrative records identifiable',()=>{assert.ok(demoRecords().every(r=>r.id.startsWith('demo-')&&r.text.includes('Illustrative')))});
});
it('supports quoted CSV cells and maintains dated observations',()=>{const rows=parseText('2025-01-01\n"HbA1c","6.0","%"\n2026-01-01\nHbA1c 5.7 %','lab','');assert.equal(rows.length,2);assert.equal(rows[0].unit,'%');assert.equal(rows[0].date,'2025-01-01');assert.equal(rows[1].date,'2026-01-01')});
it('canonicalizes non-empty units when factor is 1 and exposes LOINC metadata',()=>{
 const m=normalized({id:'u1',metric:'glucose',value:95,unit:'mg/dl',date:'2026-09-10',source:'lab',excerpt:''});
 assert.equal(m.unit,'mg/dL');
 const empty=normalized({id:'u2',metric:'glucose',value:95,unit:'',date:'2026-09-10',source:'lab',excerpt:''});
 assert.equal(empty.unit,'');
 assert.equal(metrics.hba1c.loinc,'4548-4');
});
