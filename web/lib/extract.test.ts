import {it} from 'node:test';
import assert from 'node:assert/strict';
import {extract} from './extract.ts';
it('reads a plain local report without any fetch',async()=>{const result=await extract(new File(['Glucose 95 mg/dL'], 'lab.txt'),()=>{});assert.equal(result.text,'Glucose 95 mg/dL')});
it('supports a FHIR Observation without cloud processing',async()=>{const f=new File([JSON.stringify({resourceType:'Observation',code:{text:'HbA1c'},effectiveDateTime:'2026-09-10',valueQuantity:{value:5.5,unit:'%'}})],'record.json');const result=await extract(f,()=>{});assert.match(result.text,/HbA1c: 5.5 %/);assert.match(result.text,/2026-09-10/)});
it('rejects malformed JSON for correction',async()=>{await assert.rejects(()=>extract(new File(['{bad'], 'bad.json'),()=>{}),/invalid/)});
it('preserves unsupported types without inventing extraction',async()=>{const result=await extract(new File(['opaque'],'scan.nii'),()=>{});assert.equal(result.text,'');assert.match(result.note!,/not automatically parsed/)});
