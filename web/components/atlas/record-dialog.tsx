'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Upload,FileText,Plus,Trash2,Check,ShieldCheck,Sparkles,NotebookPen} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Switch} from '@/components/ui/switch';
import {extract} from '@/lib/extract';
import {aiParseAndDiscover,mergeMeasurements,gpuAvailable} from '@/lib/ai-parse';
import type {CustomBiomarker} from '@/lib/biomarker-catalog';
import {inferOrgans,metrics,parseText,systems,validDate,type HealthRecord,type Measurement} from '@/lib/health';
import {organById,systemsForMetric} from '@/lib/organ';
import {parsePlainLanguageSymptoms} from '@/lib/symptom-parse';
import {saveRecord} from '@/lib/vault';

interface Props{
 open:boolean;
 initialMode?:'upload'|'text';
 initialDate?:string;
 onClose:()=>void;
 onSaved:(r:HealthRecord)=>void;
 onDiscoveredBiomarkers?:(discovered:CustomBiomarker[])=>Promise<CustomBiomarker[]>;
}

const TEXT_EXAMPLES=[
 'Sharp lower back pain and knee stiffness since morning, mild headache',
 'Chest tightness and shortness of breath on stairs, BP 134/86',
 'Stomach cramping and heartburn after dinner, feeling fatigued',
];

export default function RecordDialog({open,initialMode='upload',initialDate,onClose,onSaved,onDiscoveredBiomarkers}:Props){
 const today=useMemo(()=>new Date().toISOString().slice(0,10),[]);
 const [mode,setMode]=useState<'upload'|'text'>(initialMode);
 const [file,setFile]=useState<File>(),[name,setName]=useState(''),[text,setText]=useState(''),[kind,setKind]=useState('Lab report'),[note,setNote]=useState(''),[date,setDate]=useState(today),[rows,setRows]=useState<Measurement[]>([]),[organs,setOrgans]=useState<string[]>([]),[busy,setBusy]=useState(''),[error,setError]=useState(''),[discoveryNote,setDiscoveryNote]=useState(''),[reviewed,setReviewed]=useState(false),[step,setStep]=useState(0);
 const input=useRef<HTMLInputElement>(null);

 function reset(){
  setMode(initialMode);
  setFile(undefined);
  setName('');
  setText('');
  setKind('Lab report');
  setNote('');
  setDate(initialDate&&initialDate!=='all'&&validDate(initialDate)?initialDate:today);
  setRows([]);
  setOrgans([]);
  setError('');
  setDiscoveryNote('');
  setReviewed(false);
  setStep(0);
 }

 useEffect(()=>{
  if(!open)return;
  setMode(initialMode);
  setDate(initialDate&&initialDate!=='all'&&validDate(initialDate)?initialDate:today);
 },[open,initialMode,initialDate,today]);

 async function read(f:File){
  setError('');setBusy('Opening record…');setReviewed(false);
  try{
   const result=await extract(f,setBusy);
   setFile(f);setName(f.name);setKind(result.kind);setNote(result.note||'');setText(result.text);
   const d=result.text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]||'';
   setDate(validDate(d)?d:(initialDate&&initialDate!=='all'&&validDate(initialDate)?initialDate:today));
   const found=parseText(result.text,f.name,d);
   setRows(found);
   setOrgans([...new Set([...inferOrgans(result.text),...found.flatMap(m=>systemsForMetric(m.metric))])]);
   setStep(1);
  }catch(e){
   setError((e as Error).message||'Could not read this file. Try a text report.');
  }finally{
   setBusy('');
  }
 }

 async function extractFromFreeText(){
  setError('');setDiscoveryNote('');
  if(!text.trim())return setError('Describe your symptoms or paste lab text first.');
  const detectedDate=text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const effectiveDate=validDate(date)?date:(detectedDate&&validDate(detectedDate)?detectedDate:today);
  setDate(effectiveDate);

  const sym=parsePlainLanguageSymptoms(text);
  const resolvedName=name.trim()||(sym.labels.length?sym.suggestedTitle:'Custom health record');
  const regexRows=parseText(text,resolvedName,effectiveDate);
  let mergedRows=regexRows;

  if(gpuAvailable()){
   setBusy('Extracting & mapping with local AI…');
   try{
    const {measurements:aiRows,discovered}=await aiParseAndDiscover(text,resolvedName,effectiveDate,s=>setBusy(s));
    if(discovered.length&&onDiscoveredBiomarkers){
     const added=await onDiscoveredBiomarkers(discovered);
     if(added.length)setDiscoveryNote(`Added ${added.length} new biomarker${added.length===1?'':'s'} to Biomarker Manager: ${added.map(a=>a.name).join(', ')}.`);
    }
    mergedRows=mergeMeasurements(regexRows,aiRows);
   }catch{
    // Local regex + symptom extraction still completes cleanly if AI fails
   }finally{
    setBusy('');
   }
  }

  const mappedSystems=[...new Set([
   ...inferOrgans(text),
   ...sym.systems,
   ...mergedRows.flatMap(m=>systemsForMetric(m.metric)),
  ])];

  const severityLabel=sym.severity===3?'Severe':sym.severity===1?'Mild':'Moderate';
  const organNames=sym.organs.map(id=>organById(id)?.name||id);
  const autoNote=sym.organs.length
   ?`Severity: ${severityLabel} · Linked organs: ${organNames.join(', ')}`
   :'';

  setName(resolvedName);
  setKind(mergedRows.length>0&&!sym.organs.length?'Lab report':'Symptom note');
  setNote(autoNote);
  setRows(mergedRows);
  setOrgans(mappedSystems);
  setReviewed(true);
  setStep(1);
 }

 function patch(id:string,changes:Partial<Measurement>){
  setReviewed(false);
  setRows(rows.map(r=>r.id===id?{...r,...changes}:r));
 }

 async function save(){
  setError('');
  if(!name.trim()||!validDate(date))return setError('Add a record title and a valid collection or symptom date.');
  if(rows.some(r=>(r.date&&!validDate(r.date))||!Number.isFinite(r.value)||!r.unit.trim()||(r.low!==undefined&&!Number.isFinite(r.low))||(r.high!==undefined&&!Number.isFinite(r.high))||(r.low!==undefined&&r.high!==undefined&&r.low>r.high)))return setError('Check values, units and ranges. Each measurement needs a unit; lower ranges cannot exceed upper ranges.');
  if(!reviewed)return setError('Confirm you reviewed the values, units, date and body systems.');
  setBusy('Saving to your device…');
  try{
   const id=crypto.randomUUID();
   const record:HealthRecord={
    id,
    name:name.trim(),
    date,
    kind,
    text,
    note,
    organs:[...new Set([...organs,...rows.flatMap(m=>systemsForMetric(m.metric))])],
    measurements:rows.map(r=>({...r,id:crypto.randomUUID(),date:r.date||date,source:name.trim()})),
    mime:file?.type,
    size:file?.size,
   };
   onSaved(await saveRecord(record,file));
   reset();
   onClose();
  }catch{
   setError('Could not save. Browser storage may be full or unavailable. Your review is still here; free space and retry.');
  }finally{
   setBusy('');
  }
 }

 async function scanAi(){
  setError('');setDiscoveryNote('');setBusy('Setting up AI for you…');
  try{
   const {measurements:found,discovered}=await aiParseAndDiscover(text,name,date,s=>setBusy(s));
   if(discovered.length&&onDiscoveredBiomarkers){
    const added=await onDiscoveredBiomarkers(discovered);
    if(added.length)setDiscoveryNote(`Added ${added.length} new biomarker${added.length===1?'':'s'} to Biomarker Manager: ${added.map(a=>a.name).join(', ')}.`);
   }
   setRows(old=>mergeMeasurements(old,found));
   setOrgans(old=>[...new Set([...old,...found.flatMap(m=>systemsForMetric(m.metric))])]);
   setReviewed(false);
   if(!found.length)setError('On-device AI found no additional measurements. Check the text or add values manually.');
  }catch{
   setError('On-device AI scan failed. You can still use the extracted text and add values manually.');
  }finally{
   setBusy('');
  }
 }

 return(
  <Dialog open={open} onOpenChange={v=>{if(!v&&!busy){reset();onClose()}}}>
   <DialogContent className="record-modal" showCloseButton={!busy}>
    <DialogTitle>Add health record</DialogTitle>
    <DialogDescription>Upload a PDF/file or describe symptoms and results in plain text. Extracted locally and saved on this device.</DialogDescription>

    {step===0?(
     <>
      <div className="record-mode-tabs" role="tablist" aria-label="Choose how to add a record">
       <button type="button" role="tab" aria-selected={mode==='upload'} onClick={()=>setMode('upload')}>
        <Upload size={14}/> Upload PDF or file
       </button>
       <button type="button" role="tab" aria-selected={mode==='text'} onClick={()=>setMode('text')}>
        <NotebookPen size={14}/> Describe or paste text
       </button>
      </div>

      {mode==='upload'?(
       <>
        <div className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&e.dataTransfer.files[0])void read(e.dataTransfer.files[0])}}>
         <Upload size={30}/>
         <h3>Drop a PDF lab report or choose a file.</h3>
         <p>Automatically extracts dates, biomarkers, and body systems.</p>
         <button className="primary" disabled={!!busy} onClick={()=>input.current?.click()}>Choose a file</button>
         <input ref={input} hidden type="file" onChange={e=>e.target.files?.[0]&&void read(e.target.files[0])}/>
         <p className="fine">PDF, images, text, CSV, FHIR JSON, DICOM and other source files · up to 50 MB</p>
        </div>
        <p className="fine"><ShieldCheck size={14}/> Files and extracted text never leave this browser. English OCR is available for images and scanned PDFs.</p>
       </>
      ):(
       <div className="symptom-form">
        <div className="symptom-row-top">
         <label>
          <span>Date</span>
          <input type="date" max={today} value={date} onChange={e=>setDate(e.target.value)}/>
         </label>
         <label>
          <span>Title (optional)</span>
          <input type="text" value={name} placeholder="Auto-generated from your text" onChange={e=>setName(e.target.value)}/>
         </label>
        </div>
        <label className="symptom-textarea-label">
         <span>Describe symptoms, pain, or paste lab text</span>
         <textarea
          rows={4}
          value={text}
          placeholder="Example: Sharp lower back pain and knee stiffness since morning, BP 128/82, mild headache..."
          onChange={e=>setText(e.target.value)}
         />
        </label>
        <div className="symptom-examples">
         <small>Try an example:</small>
         <div>
          {TEXT_EXAMPLES.map(ex=>(
           <button key={ex} type="button" className="symptom-example-chip" onClick={()=>setText(ex)}>{ex}</button>
          ))}
         </div>
        </div>
        <button type="button" className="primary" disabled={!!busy||!text.trim()} onClick={()=>void extractFromFreeText()}>
         <Sparkles size={15}/> {gpuAvailable()?'Extract & map with AI':'Extract & map to record'}
        </button>
       </div>
      )}
     </>
    ):(
     <>
      <div className="form-grid">
       <label>Record title<input value={name} onChange={e=>{setName(e.target.value);setReviewed(false)}}/></label>
       <label>Collection / symptom date<input type="date" value={date} onChange={e=>{setDate(e.target.value);setReviewed(false)}}/></label>
      </div>
      <p className="fine">{kind}{note?' · '+note:''}</p>
      <label>Source text / symptom details<textarea rows={4} value={text} placeholder="e.g. Right knee pain after walking. Or paste: HbA1c 5.6 % reference 4.0–5.6" onChange={e=>{setText(e.target.value);setReviewed(false)}}/></label>
      <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
       <button className="secondary" onClick={()=>{const found=parseText(text,name,date);const sym=parsePlainLanguageSymptoms(text);setRows(found);setOrgans([...new Set([...inferOrgans(text),...sym.systems,...found.flatMap(m=>systemsForMetric(m.metric))])]);setReviewed(false)}}><FileText size={15}/> Re-extract from text</button>
       {gpuAvailable()&&<button className="secondary" disabled={!!busy} onClick={()=>void scanAi()}><Sparkles size={15}/> Scan with on-device AI</button>}
      </div>
      <div className="review-heading"><strong>Review measurements <span>{rows.length}</span></strong><div style={{display:'flex',flexWrap:'wrap',gap:'0.35rem'}}><button type="button" className="small-button" onClick={()=>{setRows([...rows,{id:crypto.randomUUID(),metric:'bmi',value:0,unit:metrics.bmi.unit,date,source:name,excerpt:'Manually entered'}]);setReviewed(false)}}><Plus size={14}/> Weight / BMI</button><button type="button" className="small-button" onClick={()=>{setRows([...rows,{id:crypto.randomUUID(),metric:'systolicBp',value:0,unit:metrics.systolicBp.unit,date,source:name,excerpt:'Manually entered'},{id:crypto.randomUUID(),metric:'diastolicBp',value:0,unit:metrics.diastolicBp.unit,date,source:name,excerpt:'Manually entered'}]);setReviewed(false)}}><Plus size={14}/> Blood pressure</button><button type="button" className="small-button" onClick={()=>{setRows([...rows,{id:crypto.randomUUID(),metric:'glucose',value:0,unit:metrics.glucose.unit,date,source:name,excerpt:'Manually entered'}]);setReviewed(false)}}><Plus size={14}/> Glucose</button><button type="button" className="small-button" onClick={()=>{setRows([...rows,{id:crypto.randomUUID(),metric:'hba1c',value:0,unit:'%',date,source:name,excerpt:'Manually entered'}]);setReviewed(false)}}><Plus size={14}/> Add value</button></div></div>
      {!rows.length&&<p className="empty-note">No numeric measurements found. You can save this symptom/text record and its mapped body systems, or add values manually.</p>}
      <div className="review-rows">{rows.map((r,i)=><div className="review-row" key={r.id}><label>Measurement<select value={r.metric} onChange={e=>patch(r.id,{metric:e.target.value,unit:metrics[e.target.value].unit})}>{Object.entries(metrics).map(([k,m])=><option value={k} key={k}>{m.name}</option>)}</select></label><label>Value<input aria-label={'Value '+(i+1)} type="number" step="any" value={Number.isNaN(r.value)?'':r.value} onChange={e=>patch(r.id,{value:e.target.value===''?NaN:Number(e.target.value)})}/></label><label>Unit<input aria-label={'Unit '+(i+1)} value={r.unit} placeholder={metrics[r.metric].unit} onChange={e=>patch(r.id,{unit:e.target.value})}/></label><label>Result date<input type="date" value={r.date||date} onChange={e=>patch(r.id,{date:e.target.value})}/></label><label>Range low<input type="number" step="any" value={r.low??''} onChange={e=>patch(r.id,{low:e.target.value===''?undefined:Number(e.target.value)})}/></label><label>Range high<input type="number" step="any" value={r.high??''} onChange={e=>patch(r.id,{high:e.target.value===''?undefined:Number(e.target.value)})}/></label><button aria-label={'Remove measurement '+(i+1)} className="icon-button" onClick={()=>{setRows(rows.filter(x=>x.id!==r.id));setReviewed(false)}}><Trash2 size={15}/></button><p className="source-excerpt">{r.excerpt}</p></div>)}</div>
      <div className="review-heading"><strong>Body systems mentioned</strong></div>
      <div className="organ-tags">{systems.filter(s=>s.id!=='integumentary').map(s=><label key={s.id}><Switch aria-label={'Tag '+s.name} checked={organs.includes(s.id)} onCheckedChange={v=>{setOrgans(v?[...organs,s.id]:organs.filter(x=>x!==s.id));setReviewed(false)}}/>{s.name}</label>)}</div>
      <p className="fine">Measurements also link to the organs and systems they relate to. Mentions include normal and negative findings; they do not mean disease is present.</p>
      <label className="confirm-row"><Switch checked={reviewed} onCheckedChange={setReviewed}/> {file?'I checked the date, values, units, ranges and body systems against my record.':'I confirm this extracted record and mapped systems are accurate.'}</label>
      <div style={{display:'flex',gap:'8px',justifyContent:'flex-end'}}>
       <button type="button" className="secondary" disabled={!!busy} onClick={()=>setStep(0)}>Back</button>
       <button className="primary" disabled={!!busy||!reviewed} onClick={()=>void save()}><Check size={17}/> Save record</button>
      </div>
     </>
    )}

    {discoveryNote&&<p className="health-chat-cleared" role="status">{discoveryNote}</p>}
    {busy&&<p className="status-message" role="status">{busy}</p>}
    {error&&<p className="error-message" role="alert">{error}</p>}
   </DialogContent>
  </Dialog>
 );
}
