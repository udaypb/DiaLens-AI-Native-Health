'use client';
import {useEffect,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {organParts,organs,type OrganId} from '@/lib/organ';
import {ageAtDate,type ReferenceSex,type UserProfile} from '@/lib/profile';
import type {HealthEvent,OrganInputKind} from '@/lib/evolution';

interface QuickPickChip{
 label:string;
 kind?:OrganInputKind;
}

const quickPickChipsByOrgan:Record<OrganId,readonly QuickPickChip[]>={
 heart:[
  {label:'Resting pulse check',kind:'observation'},
  {label:'Chest tightness noted',kind:'symptom'},
  {label:'Exercise recovery',kind:'lifestyle'},
  {label:'Blood pressure check',kind:'observation'},
 ],
 lungs:[
  {label:'Shortness of breath',kind:'symptom'},
  {label:'Morning cough',kind:'symptom'},
  {label:'Clear breathing',kind:'observation'},
  {label:'Peak flow / spirometry',kind:'observation'},
 ],
 brain:[
  {label:'Headache / tension',kind:'symptom'},
  {label:'Sleep quality note',kind:'lifestyle'},
  {label:'Focus & clarity',kind:'observation'},
 ],
 liver:[
  {label:'Routine lab follow-up',kind:'observation'},
  {label:'Post-meal comfort',kind:'observation'},
  {label:'Alcohol-free streak',kind:'lifestyle'},
 ],
 pancreas:[
  {label:'Fasting glucose check',kind:'observation'},
  {label:'Post-meal energy',kind:'observation'},
  {label:'A1c follow-up',kind:'observation'},
 ],
 stomach:[
  {label:'Post-meal fullness',kind:'observation'},
  {label:'Heartburn / reflux',kind:'symptom'},
  {label:'Appetite change',kind:'observation'},
  {label:'Nausea noted',kind:'symptom'},
  {label:'Ferritin / iron check',kind:'observation'},
  {label:'CRP inflammation note',kind:'observation'},
 ],
 intestines:[
  {label:'Bloating after meals',kind:'symptom'},
  {label:'Bowel habit change',kind:'observation'},
  {label:'Abdominal cramping',kind:'symptom'},
  {label:'Comfortable digestion',kind:'observation'},
  {label:'Ferritin / iron check',kind:'observation'},
  {label:'CRP inflammation note',kind:'observation'},
 ],
 kidneys:[
  {label:'Daily hydration',kind:'lifestyle'},
  {label:'Flank comfort',kind:'observation'},
  {label:'Creatinine / eGFR note',kind:'observation'},
 ],
 bladder:[
  {label:'Frequent urination',kind:'symptom'},
  {label:'Nighttime waking',kind:'symptom'},
  {label:'Hydration check',kind:'lifestyle'},
  {label:'Urgency noted',kind:'symptom'},
 ],
 glands:[
  {label:'Energy / fatigue shift',kind:'symptom'},
  {label:'Temperature sensitivity',kind:'observation'},
  {label:'Sleep quality note',kind:'lifestyle'},
  {label:'Thyroid / hormone lab',kind:'observation'},
 ],
 eyes:[
  {label:'Screen eye strain',kind:'symptom'},
  {label:'Vision clarity check',kind:'observation'},
  {label:'Dry eyes noted',kind:'symptom'},
 ],
 bones:[
  {label:'Joint stiffness',kind:'symptom'},
  {label:'Knee pain / discomfort',kind:'symptom'},
  {label:'Posture / back ache',kind:'symptom'},
  {label:'Mobility check',kind:'observation'},
  {label:'Vitamin D / DEXA note',kind:'imaging_note'},
 ],
 muscles:[
  {label:'Muscle soreness',kind:'symptom'},
  {label:'Strength / recovery',kind:'lifestyle'},
  {label:'Flexibility note',kind:'observation'},
 ],
};

interface OrganNoteDialogProps{
 open:boolean;
 onClose:()=>void;
 initialOrgan?:OrganId;
 initialPart?:string;
 initialTab?:'note'|'profile';
 profile:UserProfile;
 onSaveEvent:(event:HealthEvent)=>Promise<void>;
 onSaveProfile:(profile:UserProfile)=>Promise<void>;
}

export default function OrganNoteDialog({
 open,
 onClose,
 initialOrgan='heart',
 initialPart='',
 initialTab='note',
 profile,
 onSaveEvent,
 onSaveProfile,
}:OrganNoteDialogProps){
 const [tab,setTab]=useState<'note'|'profile'>(initialTab);
 const [organ,setOrgan]=useState<OrganId>(initialOrgan);
 const [partId,setPartId]=useState<string>(initialPart);
 const [kind,setKind]=useState<OrganInputKind>('observation');
 const [label,setLabel]=useState('');
 const [severity,setSeverity]=useState<''|'1'|'2'|'3'>('1');
 const [date,setDate]=useState(new Date().toISOString().slice(0,10));
 const [note,setNote]=useState('');
 const [birthYear,setBirthYear]=useState(String(profile.birthYear));
 const [referenceSex,setReferenceSex]=useState<ReferenceSex>(profile.referenceSex);
 const [heightCm,setHeightCm]=useState(profile.heightCm?String(profile.heightCm):'');
 const [weightKg,setWeightKg]=useState(profile.weightKg?String(profile.weightKg):'');
 const [noteError,setNoteError]=useState('');
 const [profileError,setProfileError]=useState('');
 const [busy,setBusy]=useState(false);

 const parts=organParts[organ]||[];
 const quickPicks=quickPickChipsByOrgan[organ]||[];
 const currentYear=new Date().getUTCFullYear();

 useEffect(()=>{
  if(!open)return;
  setTab(initialTab);
  setOrgan(initialOrgan);
  setPartId(initialPart);
  setBirthYear(String(profile.birthYear));
  setReferenceSex(profile.referenceSex);
  setHeightCm(profile.heightCm?String(profile.heightCm):'');
  setWeightKg(profile.weightKg?String(profile.weightKg):'');
  setNoteError('');
  setProfileError('');
 },[open,initialTab,initialOrgan,initialPart,profile.birthYear,profile.referenceSex,profile.heightCm,profile.weightKg]);

 async function submitNote(e:{preventDefault:()=>void}){
  e.preventDefault();
  setNoteError('');
  if(!label.trim()){
   setNoteError('Please enter a short label (cannot be blank or spaces only).');
   return;
  }
  setBusy(true);
  try{
   const evt:HealthEvent={
    id:`manual-${Date.now()}`,
    timestamp:date,
    userAge:ageAtDate(profile,date),
    source:'manual_organ_note',
    reviewedByUser:true,
    organInputs:[{
     organ,
     ...(partId?{partId}:{}),
     kind,
     label:label.trim(),
     ...(severity?{severity:Number(severity) as 1|2|3}:{}),
     ...(note.trim()?{note:note.trim()}:{}),
    }],
   };
   await onSaveEvent(evt);
   setLabel('');
   setNote('');
   onClose();
  }finally{
   setBusy(false);
  }
 }

 async function submitProfile(e:{preventDefault:()=>void}){
  e.preventDefault();
  setProfileError('');
  const yr=Number(birthYear);
  if(!birthYear.trim()||!Number.isFinite(yr)||yr<1900||yr>currentYear){
   setProfileError(`Enter a valid birth year between 1900 and ${currentYear}.`);
   return;
  }
  const trimmedHeight=heightCm.trim();
  const h=Number(trimmedHeight);
  if(trimmedHeight&&(!Number.isFinite(h)||h<60||h>250)){
   setProfileError('Enter a height between 60 and 250 cm, or leave it blank.');
   return;
  }
  const trimmedWeight=weightKg.trim();
  const w=Number(trimmedWeight);
  if(trimmedWeight&&(!Number.isFinite(w)||w<20||w>350)){
   setProfileError('Enter a weight between 20 and 350 kg, or leave it blank.');
   return;
  }
  setBusy(true);
  try{
   const nextProfile:UserProfile={
    ...profile,
    birthYear:Math.round(yr),
    referenceSex,
   };
   if(trimmedHeight)nextProfile.heightCm=Math.round(h);
   else delete nextProfile.heightCm;
   if(trimmedWeight)nextProfile.weightKg=Math.round(w*10)/10;
   else delete nextProfile.weightKg;
   await onSaveProfile(nextProfile);
   onClose();
  }finally{
   setBusy(false);
  }
 }

 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy)onClose()}}>
  <DialogContent className="record-dialog">
   <DialogTitle>{tab==='note'?'Log organ observation':'Age & profile'}</DialogTitle>
   <DialogDescription>
    {tab==='note'
     ?'Updates are stored locally in this organ’s file and timeline. Educational tracking only — not a diagnosis.'
     :'Used locally to compute age at each record and age-adjusted reference bands.'}
   </DialogDescription>
   <div className="sheet-toolbar" style={{marginBottom:'0.75rem'}}>
    <button type="button" className={tab==='note'?'primary':'secondary'} onClick={()=>{setTab('note');setNoteError('');setProfileError('');}}>Organ note</button>
    <button type="button" className={tab==='profile'?'primary':'secondary'} onClick={()=>{setTab('profile');setNoteError('');setProfileError('');}}>Age & profile</button>
   </div>

   {tab==='note'?<form onSubmit={e=>void submitNote(e)} style={{display:'grid',gap:'0.65rem'}}>
    <label>Organ
     <select value={organ} onChange={e=>{setOrgan(e.target.value as OrganId);setPartId('');if(noteError)setNoteError('');}}>
      {organs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
     </select>
    </label>
    {parts.length>0&&<label>Body part / sub-structure (optional)
     <select value={partId} onChange={e=>{setPartId(e.target.value);if(noteError)setNoteError('');}}>
      <option value="">Whole organ</option>
      {parts.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
     </select>
    </label>}
    <label>Type
     <select value={kind} onChange={e=>{setKind(e.target.value as OrganInputKind);if(noteError)setNoteError('');}}>
      <option value="observation">Personal observation</option>
      <option value="symptom">Symptom note</option>
      <option value="lifestyle">Lifestyle / habit</option>
      <option value="imaging_note">Scan / imaging note</option>
     </select>
    </label>
    <label>Short label
     <input required placeholder="e.g. Resting heart rate 62 bpm, or Mild knee stiffness" value={label} onChange={e=>{setLabel(e.target.value);if(noteError)setNoteError('');}}/>
    </label>
    {quickPicks.length>0&&<fieldset style={{display:'flex',flexWrap:'wrap',gap:'0.35rem',border:0,padding:0,margin:0}} aria-label="Quick-pick observations">
     {quickPicks.map(chip=>{
      const active=label===chip.label;
      return <button
       key={chip.label}
       type="button"
       aria-pressed={active}
       onClick={()=>{setLabel(chip.label);if(chip.kind)setKind(chip.kind);if(noteError)setNoteError('');}}
       style={{
        fontSize:'11px',
        padding:'4px 9px',
        borderRadius:'999px',
        border:active?'1px solid #2f4956':'1px solid #dce3e7',
        background:active?'#eaf3f1':'#f7f9fa',
        color:active?'#2f4956':'#596e7c',
       }}
      >{chip.label}</button>;
     })}
    </fieldset>}
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0.5rem'}}>
     <label>Date
      <input type="date" required value={date} onChange={e=>{setDate(e.target.value);if(noteError)setNoteError('');}}/>
     </label>
     <label>Intensity
      <select value={severity} onChange={e=>{setSeverity(e.target.value as ''|'1'|'2'|'3');if(noteError)setNoteError('');}}>
       <option value="">Informational only</option>
       <option value="1">Mild (1)</option>
       <option value="2">Moderate (2)</option>
       <option value="3">Notable (3)</option>
      </select>
     </label>
    </div>
    {severity==='3'&&<output style={{display:'block',margin:0,padding:'0.6rem 0.75rem',borderRadius:'8px',background:'#fdf3e7',border:'1px solid #e6b87d',color:'#6b4214',fontSize:'12px',lineHeight:1.45}}>
     <strong>Notable symptom intensity:</strong> If you are experiencing severe chest pain, trouble breathing, sudden weakness, or other urgent symptoms, seek immediate medical attention or call emergency services. DiaLens is for personal tracking only.
    </output>}
    <label>Details (optional)
     <textarea rows={2} placeholder="Context for your own records..." value={note} onChange={e=>{setNote(e.target.value);if(noteError)setNoteError('');}}/>
    </label>
    <p className="fine" style={{margin:0,fontSize:'11px',color:'#69818b'}}>Personal record only — not a diagnosis or medical advice. Discuss new or persistent symptoms with a clinician.</p>
    {noteError&&<p className="error-message" role="alert" style={{margin:0}}>{noteError}</p>}
    <div className="sheet-toolbar">
     <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
     <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save to organ file'}</button>
    </div>
   </form>:<form noValidate onSubmit={e=>void submitProfile(e)} style={{display:'grid',gap:'0.65rem'}}>
    <label>Birth year
     <input type="number" min={1900} max={currentYear} required value={birthYear} onChange={e=>{setBirthYear(e.target.value);if(profileError)setProfileError('');}}/>
    </label>
    <label>Reference sex
     <select value={referenceSex} onChange={e=>{setReferenceSex(e.target.value as ReferenceSex);if(profileError)setProfileError('');}}>
      <option value="male">Male reference</option>
      <option value="female">Female reference</option>
     </select>
    </label>
    <label>Height in cm (optional)
     <input type="number" min={60} max={250} placeholder="e.g. 172" value={heightCm} onChange={e=>{setHeightCm(e.target.value);if(profileError)setProfileError('');}}/>
    </label>
    <label>Weight in kg (optional)
     <input type="number" min={20} max={350} step="0.1" placeholder="e.g. 70" value={weightKg} onChange={e=>{setWeightKg(e.target.value);if(profileError)setProfileError('');}}/>
    </label>
    {profileError&&<p className="error-message" role="alert" style={{margin:0}}>{profileError}</p>}
    <div className="sheet-toolbar">
     <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
     <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Update profile'}</button>
    </div>
   </form>}
  </DialogContent>
 </Dialog>;
}
