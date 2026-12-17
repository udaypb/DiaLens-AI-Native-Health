'use client';
import {useDeferredValue,useMemo,useState} from 'react';
import {ArrowLeft,CheckCircle2,Pencil,Plus,RotateCcw,Sparkles,Trash2} from 'lucide-react';
import {Switch} from '@/components/ui/switch';
import {BUILTIN_METRICS,metrics,systems} from '@/lib/health';
import {biomarkerOrgans,organs,type OrganId} from '@/lib/organ';
import {slugifyBiomarkerName,type BiomarkerCatalog,type CustomBiomarker} from '@/lib/biomarker-catalog';

interface BiomarkerManagerProps{
 catalog:BiomarkerCatalog;
 onSaveCatalog:(next:BiomarkerCatalog)=>Promise<void>;
 onBack?:()=>void;
}

type ManagerFilter='all'|'builtin'|'custom';

interface EditorDraft{
 mode:'add'|'edit';
 id:string;
 isBuiltin:boolean;
 name:string;
 unit:string;
 system:string;
 organ:string;
 aliasesText:string;
 low:string;
 high:string;
}

function emptyDraft():EditorDraft{
 return {
  mode:'add',
  id:'',
  isBuiltin:false,
  name:'',
  unit:'mg/dL',
  system:'cardiac',
  organ:'heart',
  aliasesText:'',
  low:'',
  high:'',
 };
}

const SYSTEM_COLOR=Object.fromEntries(systems.map(s=>[s.id,s.color]));
const SYSTEM_NAME=Object.fromEntries(systems.map(s=>[s.id,s.name]));

export default function BiomarkerManager({catalog,onSaveCatalog,onBack}:BiomarkerManagerProps){
 const [query,setQuery]=useState('');
 const deferredQuery=useDeferredValue(query);
 const [filter,setFilter]=useState<ManagerFilter>('all');
 const [draft,setDraft]=useState<EditorDraft|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);

 const indexedRows=useMemo(()=>{
  return Object.entries(metrics).map(([id,m])=>{
   const customDef=catalog.custom[id];
   const ov=catalog.overrides[id];
   const isBuiltin=Boolean(BUILTIN_METRICS[id]);
   const enabled=ov?.enabled!==false;
   const hasBand=isBuiltin||(m.typical[0]!==0||m.typical[1]!==0);
   const sourceTag=customDef?(customDef.source==='ai_discovered'?'AI added':'Custom'):'Built-in';
   const linkedOrgan=(customDef?.organs[0]??biomarkerOrgans[id]?.[0]??'') as string;
   const sysColor=SYSTEM_COLOR[m.system]||'#7a909a';
   const sysName=SYSTEM_NAME[m.system]||m.system;
   const searchBlob=`${m.name} ${id} ${m.unit} ${sysName} ${m.aliases.join(' ')}`.toLowerCase();
   return {id,m,isBuiltin,customDef,ov,enabled,hasBand,sourceTag,linkedOrgan,sysColor,sysName,searchBlob};
  });
 },[catalog]);

 const rows=useMemo(()=>{
  const q=deferredQuery.trim().toLowerCase();
  return indexedRows.filter(r=>{
   if(filter==='builtin'&&!r.isBuiltin)return false;
   if(filter==='custom'&&r.isBuiltin)return false;
   if(!q)return true;
   return r.searchBlob.includes(q);
  });
 },[indexedRows,deferredQuery,filter]);

 const builtinCount=Object.keys(BUILTIN_METRICS).length;
 const customCount=Object.keys(catalog.custom).length;
 const activeCount=useMemo(()=>indexedRows.filter(r=>r.enabled).length,[indexedRows]);

 function toggleEnabled(id:string,enabled:boolean){
  const next:BiomarkerCatalog={
   ...catalog,
   overrides:{
    ...catalog.overrides,
    [id]:{...catalog.overrides[id],enabled},
   },
  };
  void onSaveCatalog(next);
 }

 function openEdit(id:string){
  const m=metrics[id];
  if(!m)return;
  const isBuiltin=Boolean(BUILTIN_METRICS[id]);
  const customDef=catalog.custom[id];
  const hasBand=isBuiltin||(m.typical[0]!==0||m.typical[1]!==0);
  const linkedOrgan=customDef?.organs[0]??biomarkerOrgans[id]?.[0]??'';
  setError('');
  setDraft({
   mode:'edit',
   id,
   isBuiltin,
   name:m.name,
   unit:m.unit,
   system:m.system,
   organ:linkedOrgan,
   aliasesText:m.aliases.join(', '),
   low:hasBand?String(m.typical[0]):'',
   high:hasBand?String(m.typical[1]):'',
  });
 }

 async function submitDraft(e:{preventDefault:()=>void}){
  e.preventDefault();
  if(!draft||busy)return;
  setError('');
  const name=draft.name.trim();
  if(!name){
   setError('Biomarker name is required.');
   return;
  }
  const aliases=draft.aliasesText
   .split(',')
   .map(s=>s.trim().toLowerCase())
   .filter(Boolean);
  if(!aliases.length)aliases.push(name.toLowerCase());

  let typical:[number,number]|undefined;
  const hasLow=draft.low.trim()!=='',hasHigh=draft.high.trim()!=='';
  if(hasLow||hasHigh){
   const lo=Number(draft.low),hi=Number(draft.high);
   if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi){
    setError('Reference band must be valid numbers with Low <= High.');
    return;
   }
   typical=[lo,hi];
  }

  setBusy(true);
  try{
   if(draft.isBuiltin){
    const next:BiomarkerCatalog={
     ...catalog,
     overrides:{
      ...catalog.overrides,
      [draft.id]:{
       ...catalog.overrides[draft.id],
       aliases,
       ...(typical?{typical}:{}),
      },
     },
    };
    await onSaveCatalog(next);
   }else{
    const id=draft.mode==='add'?slugifyBiomarkerName(name):draft.id;
    const prev=catalog.custom[id];
    const entry:CustomBiomarker={
     id,
     name,
     unit:draft.unit.trim()||'units',
     system:draft.system||'cardiac',
     organs:draft.organ?[draft.organ as OrganId]:[],
     aliases,
     ...(typical?{typical}:{}),
     about:prev?.about||'Custom biomarker tracked from your local reports.',
     source:prev?.source??'manual',
     addedAt:prev?.addedAt??new Date().toISOString().slice(0,10),
    };
    const next:BiomarkerCatalog={
     ...catalog,
     custom:{...catalog.custom,[id]:entry},
    };
    await onSaveCatalog(next);
   }
   setDraft(null);
  }finally{
   setBusy(false);
  }
 }

 async function removeCustom(id:string){
  if(busy)return;
  setBusy(true);
  try{
   const nextCustom={...catalog.custom};
   delete nextCustom[id];
   const nextOverrides={...catalog.overrides};
   delete nextOverrides[id];
   await onSaveCatalog({...catalog,custom:nextCustom,overrides:nextOverrides});
   if(draft?.id===id)setDraft(null);
  }finally{
   setBusy(false);
  }
 }

 async function resetBuiltin(id:string){
  if(busy)return;
  setBusy(true);
  try{
   const nextOverrides={...catalog.overrides};
   delete nextOverrides[id];
   await onSaveCatalog({...catalog,overrides:nextOverrides});
   if(draft?.id===id)setDraft(null);
  }finally{
   setBusy(false);
  }
 }

 const editorForm=draft?<form className="bm-editor" onSubmit={e=>void submitDraft(e)}>
  <div className="bm-editor-head">
   <strong>{draft.mode==='add'?'Add custom biomarker':`Edit ${draft.name}`}</strong>
   <button type="button" className="text-button" onClick={()=>setDraft(null)}>Cancel</button>
  </div>
  <div className="bm-editor-grid">
   <label>Biomarker name
    <input required disabled={draft.isBuiltin} placeholder="e.g. Apolipoprotein B" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/>
   </label>
   <label>Unit
    <input disabled={draft.isBuiltin} placeholder="e.g. mg/dL" value={draft.unit} onChange={e=>setDraft({...draft,unit:e.target.value})}/>
   </label>
   <label>Body system
    <select disabled={draft.isBuiltin} value={draft.system} onChange={e=>setDraft({...draft,system:e.target.value})}>
     {systems.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
   </label>
   <label>Linked organ
    <select disabled={draft.isBuiltin} value={draft.organ} onChange={e=>setDraft({...draft,organ:e.target.value})}>
     <option value="">None</option>
     {organs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
   </label>
   <label className="bm-span-2">Report aliases (comma-separated, matched in PDFs)
    <input placeholder="e.g. apob, apo b, apolipoprotein b" value={draft.aliasesText} onChange={e=>setDraft({...draft,aliasesText:e.target.value})}/>
   </label>
   <label>Reference low (optional)
    <input type="number" step="any" placeholder="e.g. 40" value={draft.low} onChange={e=>setDraft({...draft,low:e.target.value})}/>
   </label>
   <label>Reference high (optional)
    <input type="number" step="any" placeholder="e.g. 100" value={draft.high} onChange={e=>setDraft({...draft,high:e.target.value})}/>
   </label>
  </div>
  {error&&<p className="error-message" role="alert" style={{margin:'4px 0 0'}}>{error}</p>}
  <div className="bm-editor-actions">
   <button type="submit" className="primary" disabled={busy} style={{minHeight:'34px',padding:'6px 14px',fontSize:'12px'}}>
    {busy?'Saving…':draft.mode==='add'?'Add to catalog':'Save changes'}
   </button>
  </div>
 </form>:null;

 return <section className="bm-manager">
  <div className="bm-stats">
   <div className="bm-stat-card">
    <span>Active extractors</span>
    <strong><CheckCircle2 size={14} aria-hidden="true"/> {activeCount} / {builtinCount+customCount}</strong>
   </div>
   <div className="bm-stat-card">
    <span>Built-in</span>
    <strong>{builtinCount}</strong>
   </div>
   <div className="bm-stat-card">
    <span>Custom &amp; AI</span>
    <strong><Sparkles size={13} aria-hidden="true"/> {customCount}</strong>
   </div>
   <div className="bm-stat-cta">
    {onBack&&<button type="button" className="text-button" onClick={onBack}><ArrowLeft size={14}/> Back</button>}
    <button type="button" className="primary" style={{minHeight:'36px',padding:'7px 14px',fontSize:'12px'}} onClick={()=>{setError('');setDraft(draft?.mode==='add'?null:emptyDraft());}}>
     <Plus size={14}/> Add biomarker
    </button>
   </div>
  </div>

  {draft?.mode==='add'&&editorForm}

  <div className="biomarkers-toolbar">
   <input type="search" aria-label="Search biomarker catalog" placeholder="Filter by name, alias, unit, or system…" value={query} onChange={e=>setQuery(e.target.value)}/>
   <div className="biomarkers-filters" role="group" aria-label="Catalog source filter">
    <button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>All ({builtinCount+customCount})</button>
    <button type="button" className={filter==='builtin'?'active':''} onClick={()=>setFilter('builtin')}>Built-in ({builtinCount})</button>
    <button type="button" className={filter==='custom'?'active':''} onClick={()=>setFilter('custom')}>Custom &amp; AI ({customCount})</button>
   </div>
  </div>

  <div className="bm-list">
   {rows.map(r=><div key={r.id} className="bm-item">
    <article className={'bm-row '+(r.enabled?'':'disabled')}>
     <div className="bm-row-main">
      <Switch checked={r.enabled} aria-label={'Extract '+r.m.name} onCheckedChange={v=>toggleEnabled(r.id,v)}/>
      <div className="bm-row-info">
       <div className="bm-row-title">
        <i className="bm-sys-dot" style={{background:r.sysColor}} title={r.sysName} aria-hidden="true"/>
        <strong>{r.m.name}</strong>
        <span className={'bm-badge '+(r.customDef?.source==='ai_discovered'?'ai':r.isBuiltin?'builtin':'custom')}>
         {r.customDef?.source==='ai_discovered'&&<Sparkles size={10} aria-hidden="true"/>}
         {r.sourceTag}
        </span>
        <em>{r.m.unit}</em>
        <span className="bm-band-pill">{r.hasBand?`${r.m.typical[0]}–${r.m.typical[1]} ${r.m.unit}`:'No band'}</span>
       </div>
       <div className="bm-aliases">
        {r.m.aliases.slice(0,5).map(a=><span key={a} className="bm-alias-pill">{a}</span>)}
        {r.m.aliases.length>5&&<span className="bm-alias-pill more">+{r.m.aliases.length-5}</span>}
       </div>
      </div>
     </div>
     <div className="bm-row-actions">
      <button type="button" className={'icon-button '+(draft?.mode==='edit'&&draft.id===r.id?'active':'')} aria-label={'Edit '+r.m.name} title="Edit aliases & reference band" onClick={()=>draft?.mode==='edit'&&draft.id===r.id?setDraft(null):openEdit(r.id)}><Pencil size={14}/></button>
      {r.isBuiltin&&r.ov&&<button type="button" className="icon-button" aria-label={'Reset '+r.m.name} title="Reset to built-in defaults" onClick={()=>void resetBuiltin(r.id)}><RotateCcw size={14}/></button>}
      {!r.isBuiltin&&<button type="button" className="icon-button" aria-label={'Delete '+r.m.name} title="Remove custom biomarker" onClick={()=>void removeCustom(r.id)}><Trash2 size={14}/></button>}
     </div>
    </article>
    {draft?.mode==='edit'&&draft.id===r.id&&editorForm}
   </div>)}
   {rows.length===0&&<p className="fine" style={{textAlign:'center',padding:'18px'}}>No biomarkers match your filter.</p>}
  </div>
 </section>;
}
