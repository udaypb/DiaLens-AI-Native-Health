'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,X} from 'lucide-react';
import {metrics,systems,type HealthRecord,type Measurement} from '@/lib/health';
import {filterStructures,latestByMetric,organBiomarkers,organs} from '@/lib/organ';

export interface SearchableStructure{
 id:string;
 name:string;
 system:string;
 searchText:string;
}

type FinderTag='all'|'organs'|'biomarkers'|'reports'|'systems'|'parts';

interface FindAnythingProps{
 structures:SearchableStructure[];
 records:HealthRecord[];
 measurements:Measurement[];
 selectedPartId:string;
 partActive:boolean;
 onSelectStructure:(id:string)=>void;
 onSelectOrgan:(organId:string)=>void;
 onSelectMetric:(metricId:string)=>void;
 onSelectSystem:(systemId:string)=>void;
 onSelectRecord:(record:HealthRecord)=>void;
}

function matchesTerms(haystack:string,terms:string[]):boolean{
 if(!terms.length)return true;
 const lower=haystack.toLowerCase();
 return terms.every(t=>lower.includes(t));
}

export default function FindAnything({
 structures,
 records,
 measurements,
 selectedPartId,
 partActive,
 onSelectStructure,
 onSelectOrgan,
 onSelectMetric,
 onSelectSystem,
 onSelectRecord,
}:FindAnythingProps){
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState('');
 const [tag,setTag]=useState<FinderTag>('all');
 const rootRef=useRef<HTMLDivElement>(null);
 const inputRef=useRef<HTMLInputElement>(null);

 useEffect(()=>{
  if(!open)return;
  const onDown=(e:PointerEvent)=>{
   if(rootRef.current&&!rootRef.current.contains(e.target as Node))setOpen(false);
  };
  document.addEventListener('pointerdown',onDown);
  return()=>document.removeEventListener('pointerdown',onDown);
 },[open]);

 const terms=useMemo(()=>query.trim().toLowerCase().split(/\s+/).filter(Boolean),[query]);
 const latestValues=useMemo(()=>latestByMetric(measurements),[measurements]);

 const matchedOrgans=useMemo(()=>organs.filter(o=>{
  const organMetrics=organBiomarkers[o.id]||[];
  const metricText=organMetrics.map(id=>metrics[id]?.name||id).join(' ');
  return matchesTerms(`${o.name} ${o.id} ${o.description} ${metricText}`,terms);
 }),[terms]);

 const matchedBiomarkers=useMemo(()=>Object.entries(metrics).filter(([id,m])=>{
  return matchesTerms(`${id} ${m.name} ${m.wiki||''} ${m.about} ${m.unit}`,terms);
 }),[terms]);

 const matchedReports=useMemo(()=>records.filter(r=>{
  const organNames=r.organs.map(id=>systems.find(s=>s.id===id)?.name||id).join(' ');
  const measText=r.measurements.map(m=>`${metrics[m.metric]?.name||m.metric} ${m.excerpt||''} ${m.value} ${m.unit}`).join(' ');
  return matchesTerms(`${r.name} ${r.date} ${r.kind} ${r.note||''} ${r.text} ${organNames} ${measText}`,terms);
 }),[records,terms]);

 const matchedSystems=useMemo(()=>systems.filter(s=>{
  return matchesTerms(`${s.id} ${s.name} ${s.description}`,terms);
 }),[terms]);

 const matchedParts=useMemo(()=>filterStructures(structures,query),[structures,query]);

 const totalMatches=matchedOrgans.length+matchedBiomarkers.length+matchedReports.length+matchedSystems.length+matchedParts.length;

 const tags:{id:FinderTag;label:string;count:number}[]=[
  {id:'all',label:'All',count:totalMatches},
  {id:'organs',label:'Organs',count:matchedOrgans.length},
  {id:'biomarkers',label:'Biomarkers',count:matchedBiomarkers.length},
  {id:'reports',label:'Reports',count:matchedReports.length},
  {id:'systems',label:'Systems',count:matchedSystems.length},
  {id:'parts',label:'Body parts',count:matchedParts.length},
 ];

 const partCap=tag==='parts'?80:20;
 const showOrgans=(tag==='all'||tag==='organs')&&matchedOrgans.length>0;
 const showBiomarkers=(tag==='all'||tag==='biomarkers')&&matchedBiomarkers.length>0;
 const showReports=(tag==='all'||tag==='reports')&&matchedReports.length>0;
 const showSystems=(tag==='all'||tag==='systems')&&matchedSystems.length>0;
 const showParts=(tag==='all'||tag==='parts')&&matchedParts.length>0;
 const hasAnyVisible=showOrgans||showBiomarkers||showReports||showSystems||showParts;

 return <div className="structure-finder" data-open={open} ref={rootRef}>
  <div className="structure-finder-bar" onClick={()=>{setOpen(true);inputRef.current?.focus();}}>
   <Search size={14} className="finder-icon" aria-hidden="true"/>
   <input
    ref={inputRef}
    id="part-search"
    type="search"
    aria-label="Find anything"
    aria-expanded={open}
    aria-controls="part-search-results"
    placeholder="Find anything — parts, organs, biomarkers, reports…"
    value={query}
    onFocus={()=>setOpen(true)}
    onClick={()=>setOpen(true)}
    onChange={e=>{setQuery(e.target.value);setOpen(true);}}
    onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);e.currentTarget.blur();}}}
   />
   {query&&<button type="button" className="finder-clear" aria-label="Clear search" onClick={e=>{e.stopPropagation();setQuery('');inputRef.current?.focus();}}><X size={13}/></button>}
   <span className="finder-count">{totalMatches.toLocaleString()}</span>
  </div>

  {open&&<div id="part-search-results" className="structure-finder-panel">
   <div className="finder-tags" role="tablist" aria-label="Filter search categories">
    {tags.map(t=><button
     key={t.id}
     type="button"
     role="tab"
     aria-selected={tag===t.id}
     className={tag===t.id?'active':''}
     onClick={()=>setTag(t.id)}
    >{t.label} <em>{t.count}</em></button>)}
   </div>

   <div className="structure-results">
    {!hasAnyVisible&&<p className="finder-empty">No matching parts, organs, biomarkers, or reports.</p>}

    {showOrgans&&<div className="finder-section">
     <div className="finder-section-head"><span>Organs</span><small>{matchedOrgans.length}</small></div>
     {(tag==='all'?matchedOrgans.slice(0,6):matchedOrgans).map(o=>{
      const organMetrics=organBiomarkers[o.id]||[];
      return <button key={'organ-'+o.id} type="button" onClick={()=>{onSelectOrgan(o.id);setOpen(false);}}>
       <div className="finder-row-main"><span>{o.name}</span><i className="finder-pill organ">Organ</i></div>
       <small>{organMetrics.length?organMetrics.map(id=>metrics[id]?.name||id).slice(0,3).join(' · '):o.description}</small>
      </button>;
     })}
    </div>}

    {showBiomarkers&&<div className="finder-section">
     <div className="finder-section-head"><span>Biomarkers &amp; vitals</span><small>{matchedBiomarkers.length}</small></div>
     {(tag==='all'?matchedBiomarkers.slice(0,8):matchedBiomarkers).map(([id,m])=>{
      const latest=latestValues[id];
      return <button key={'metric-'+id} type="button" onClick={()=>{onSelectMetric(id);setOpen(false);}}>
       <div className="finder-row-main"><span>{m.name}</span><i className="finder-pill metric">{latest?`${Number(latest.value.toFixed(2))} ${latest.unit}`:m.unit}</i></div>
       <small>{m.about}</small>
      </button>;
     })}
    </div>}

    {showReports&&<div className="finder-section">
     <div className="finder-section-head"><span>Reports &amp; notes</span><small>{matchedReports.length}</small></div>
     {(tag==='all'?matchedReports.slice(0,6):matchedReports).map(r=><button key={'rec-'+r.id} type="button" onClick={()=>{onSelectRecord(r);setOpen(false);}}>
      <div className="finder-row-main"><span>{r.name}</span><i className="finder-pill report">{r.kind}</i></div>
      <small>{r.date} · {r.measurements.length} measurements</small>
     </button>)}
    </div>}

    {showSystems&&<div className="finder-section">
     <div className="finder-section-head"><span>Body systems</span><small>{matchedSystems.length}</small></div>
     {(tag==='all'?matchedSystems.slice(0,6):matchedSystems).map(s=><button key={'sys-'+s.id} type="button" onClick={()=>{onSelectSystem(s.id);setOpen(false);}}>
      <div className="finder-row-main"><span>{s.name}</span><i className="finder-pill system">{s.count} parts</i></div>
      <small>{s.description}</small>
     </button>)}
    </div>}

    {showParts&&<div className="finder-section">
     <div className="finder-section-head"><span>Body parts</span><small>{matchedParts.length}</small></div>
     {matchedParts.slice(0,partCap).map(s=><button key={'part-'+s.id} type="button" aria-pressed={partActive&&selectedPartId===s.id} onClick={()=>{onSelectStructure(s.id);setOpen(false);}}>
      <div className="finder-row-main"><span>{s.name}</span><i className="finder-pill part">{s.system}</i></div>
     </button>)}
     {matchedParts.length>partCap&&<button type="button" className="finder-more" onClick={()=>setTag('parts')}>Show more matching body parts ({matchedParts.length - partCap} more)</button>}
    </div>}

    {!structures.length&&(tag==='all'||tag==='parts')&&<p className="finder-empty">3D body parts are still loading…</p>}
   </div>
  </div>}
 </div>;
}
