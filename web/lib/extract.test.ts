import {it} from 'node:test';
import assert from 'node:assert/strict';
import {extract} from './extract.ts';
it('reads a plain local report without any fetch',async()=>{const result=await extract(new File(['Glucose 95 mg/dL'], 'lab.txt'),()=>{});assert.equal(result.text,'Glucose 95 mg/dL')});
it('supports a FHIR Observation without cloud processing',async()=>{const f=new File([JSON.stringify({resourceType:'Observation',code:{text:'HbA1c'},effectiveDateTime:'2026-09-10',valueQuantity:{value:5.5,unit:'%'}})],'record.json');const result=await extract(f,()=>{});assert.match(result.text,/HbA1c: 5.5 %/);assert.match(result.text,/2026-09-10/)});
it('supports HL7 FHIR R4 multi-component Observation (e.g. blood pressure)',async()=>{const f=new File([JSON.stringify({resourceType:'Observation',code:{coding:[{system:'http://loinc.org',code:'85354-9',display:'Blood pressure panel'}]},effectiveDateTime:'2026-09-10',component:[{code:{text:'Systolic BP'},valueQuantity:{value:118,unit:'mmHg'}},{code:{text:'Diastolic BP'},valueQuantity:{value:76,unit:'mmHg'}}]})],'bp.json');const result=await extract(f,()=>{});assert.match(result.text,/Systolic BP: 118 mmHg/);assert.match(result.text,/Diastolic BP: 76 mmHg/)});
it('rejects malformed JSON for correction',async()=>{await assert.rejects(()=>extract(new File(['{bad'], 'bad.json'),()=>{}),/invalid/)});
it('preserves unsupported types without inventing extraction',async()=>{const result=await extract(new File(['opaque'],'scan.nii'),()=>{});assert.equal(result.text,'');assert.match(result.note!,/not automatically parsed/)});
it('formats FHIR comparator, CodeableConcept, and valueString observations',async()=>{
 const f=new File([JSON.stringify({
  resourceType:'Bundle',
  entry:[
   {resource:{resourceType:'Observation',code:{text:'hs-CRP'},effectiveDateTime:'2026-09-10',valueQuantity:{comparator:'<',value:0.05,unit:'mg/L'}}},
   {resource:{resourceType:'Observation',code:{text:'Blood group'},effectiveDateTime:'2026-09-10',valueCodeableConcept:{text:'O positive'}}},
   {resource:{resourceType:'Observation',code:{text:'Lab note'},effectiveDateTime:'2026-09-10',valueString:'Fasting sample'}},
  ],
 })],'fhir.json');
 const result=await extract(f,()=>{});
 assert.match(result.text,/hs-CRP: < 0\.05 mg\/L/);
 assert.match(result.text,/Blood group: O positive/);
 assert.match(result.text,/Lab note: Fasting sample/);
});
it('provides clear guidance notes for HEIC and DOCX files',async()=>{
 const heic=await extract(new File(['heic'],'photo.heic'),()=>{});
 assert.equal(heic.text,'');
 assert.match(heic.note!,/HEIC\/HEIF.*cannot be parsed directly in-browser/);
 const docx=await extract(new File(['docx'],'report.docx'),()=>{});
 assert.equal(docx.text,'');
 assert.match(docx.note!,/DOCX.*cannot be parsed directly in-browser/);
});
