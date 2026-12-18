'use client';
import {useEffect,useMemo,useState} from 'react';
import {NotebookPen,Sparkles} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {systems,type HealthRecord} from '@/lib/health';
import {organById,organs,type OrganId} from '@/lib/organ';
import {parsePlainLanguageSymptoms} from '@/lib/symptom-parse';
import {saveRecord} from '@/lib/vault';

interface Props{
 open:boolean;
 initialDate?:string;
 onClose:()=>void;
 onSaved:(record:HealthRecord,selectedOrgans:OrganId[],severity:1|2|3)=>void;
}

const EXAMPLES=[
 'Sharp lower back pain and knee stiffness since morning',
 'Mild headache, eye strain, and afternoon fatigue',
 'Stomach cramping and heartburn after dinner',
 'Chest tightness and shortness of breath on stairs',
];

function validDate(s:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const t=Date.parse(`${s}T00:00:00Z`);
 return Number.isFinite(t)&&t<=Date.now()+86400000;
}

export default function SymptomDialog({open,initialDate,onClose,onSaved}:Props){
 const today=useMemo(()=>new Date().toISOString().slice(0,10),[]);
 const [date,setDate]=useState(today);
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [manualOrgans,setManualOrgans]=useState<OrganId[]|null>(null);
 const [severityOverride,setSeverityOverride]=useState<1|2|3|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 useEffect(()=>{
  if(!open)return;
  setDate(initialDate&&initialDate!=='all'&&validDate(initialDate)?initialDate:today);
  setTitle('');
  setDescription('');
  setManualOrgans(null);
  setSeverityOverride(null);
  setError('');
 },[open,initialDate,today]);

 const parsed=useMemo(()=>parsePlainLanguageSymptoms(description),[description]);
 const activeOrgans=manualOrgans??parsed.organs;
 const activeSeverity=severityOverride??parsed.severity;
 const activeSystems=useMemo(()=>[...new Set(activeOrgans.map(id=>organById(id)?.system).filter((s):s is string=>Boolean(s)))],[activeOrgans]);

 function toggleOrgan(id:OrganId){
  const base=manualOrgans??parsed.organs;
  setManualOrgans(base.includes(id)?base.filter(x=>x!==id):[...base,id]);
 }

 async function handleSave(){
  setError('');
  if(!description.trim())return setError('Describe the symptoms or discomfort you are experiencing.');
  if(!validDate(date))return setError('Choose a valid date (cannot be in the future).');
  setBusy(true);
  try{
   const severityLabel=activeSeverity===3?'Severe':activeSeverity===1?'Mild':'Moderate';
   const organNames=activeOrgans.map(id=>organById(id)?.name||id);
   const recordName=title.trim()||parsed.suggestedTitle;
   const noteParts=[
    `Severity: ${severityLabel}`,
    organNames.length?`Linked organs: ${organNames.join(', ')}`:'',
   ].filter(Boolean);
   const record:HealthRecord={
    id:crypto.randomUUID(),
    name:recordName,
    date,
    kind:'Symptom note',
    text:description.trim(),
    note:noteParts.join(' · '),
    organs:activeSystems,
    measurements:[],
   };
   const savedRecord=await saveRecord(record);
   onSaved(savedRecord,activeOrgans,activeSeverity);
   onClose();
  }catch{
   setError('Could not save symptom record. Browser storage may be unavailable.');
  }finally{
   setBusy(false);
  }
 }

 return(
  <Dialog open={open} onOpenChange={v=>{if(!v&&!busy)onClose()}}>
   <DialogContent className="record-modal symptom-modal">
    <DialogTitle><NotebookPen size={18} style={{display:'inline',verticalAlign:'-3px',marginRight:8}}/>Log symptoms in plain language</DialogTitle>
    <DialogDescription>Describe pain, fatigue, or any symptoms in your own words. Saved locally as a custom record for the chosen date.</DialogDescription>

    <div className="symptom-form">
     <div className="symptom-row-top">
      <label>
       <span>Date</span>
       <input type="date" max={today} value={date} onChange={e=>setDate(e.target.value)}/>
      </label>
      <label>
       <span>Record title (optional)</span>
       <input type="text" value={title} placeholder={parsed.suggestedTitle} onChange={e=>setTitle(e.target.value)}/>
      </label>
     </div>

     <label className="symptom-textarea-label">
      <span>How are you feeling?</span>
      <textarea
       rows={4}
       value={description}
       placeholder="Example: Sharp lower back pain and knee stiffness since morning, plus mild headache..."
       onChange={e=>setDescription(e.target.value)}
      />
     </label>

     <div className="symptom-examples">
      <small>Quick examples:</small>
      <div>
       {EXAMPLES.map(ex=>(
        <button key={ex} type="button" className="symptom-example-chip" onClick={()=>{setDescription(ex);setManualOrgans(null);setSeverityOverride(null)}}>
         {ex}
        </button>
       ))}
      </div>
     </div>

     <div className="symptom-severity">
      <span>Severity</span>
      <div role="group" aria-label="Symptom severity">
       {([1,2,3] as const).map(lvl=>(
        <button
         key={lvl}
         type="button"
         aria-pressed={activeSeverity===lvl}
         data-severity={lvl}
         onClick={()=>setSeverityOverride(lvl)}
        >
         {lvl===1?'Mild':lvl===2?'Moderate':'Severe'}
        </button>
       ))}
      </div>
     </div>

     <div className="symptom-detected">
      <div className="symptom-detected-head">
       <span><Sparkles size={13}/> Linked organs {manualOrgans===null&&parsed.organs.length>0?'(auto-detected)':''}</span>
       {manualOrgans!==null&&<button type="button" className="text-button" onClick={()=>setManualOrgans(null)}>Reset auto-detect</button>}
      </div>
      <div className="symptom-organ-chips">
       {organs.map(o=>{
        const selected=activeOrgans.includes(o.id);
        return(
         <button
          key={o.id}
          type="button"
          className="symptom-organ-chip"
          aria-pressed={selected}
          onClick={()=>toggleOrgan(o.id)}
         >
          {o.name}
         </button>
        );
       })}
      </div>
      {activeSystems.length>0&&(
       <p className="fine" style={{margin:'4px 0 0'}}>
        Body systems: {activeSystems.map(id=>systems.find(s=>s.id===id)?.name||id).join(', ')}
       </p>
      )}
     </div>

     {error&&<p className="error-message" role="alert">{error}</p>}

     <div className="sheet-toolbar" style={{justifyContent:'flex-end',marginTop:4}}>
      <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
      <button type="button" className="primary" disabled={busy} onClick={()=>void handleSave()}>
       {busy?'Saving…':'Save symptom record'}
      </button>
     </div>
    </div>
   </DialogContent>
  </Dialog>
 );
}
