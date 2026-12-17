'use client';
import {useMemo,useState} from 'react';
import {BUILTIN_METRICS,metrics,normalized,type Measurement} from '@/lib/health';
import {latestByMetric,rangeStatus,statusColor,statusLabel,type OrganStatus} from '@/lib/organ';

interface BiomarkersViewProps{
 measurements:Measurement[];
 sim:Record<string,number>|null;
 onSelectMetric:(metricId:string)=>void;
}

type BioFilter='all'|'measured'|'flagged';

export default function BiomarkersView({measurements,sim,onSelectMetric}:BiomarkersViewProps){
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<BioFilter>('all');

 const latest=useMemo(()=>latestByMetric(measurements,sim),[measurements,sim]);

 const historyByMetric=useMemo(()=>{
  const map:Record<string,Measurement[]>={};
  for(const m of measurements){
   const norm=normalized(m);
   (map[m.metric]??=[]).push(norm);
  }
  for(const list of Object.values(map)){
   list.sort((a,b)=>a.date.localeCompare(b.date));
  }
  return map;
 },[measurements]);

 const entries=useMemo(()=>{
  const q=query.trim().toLowerCase();
  return Object.entries(metrics).map(([id,m])=>{
   const cur=latest[id];
   const isBuiltin=Boolean(BUILTIN_METRICS[id]);
   const hasBand=isBuiltin||(m.typical[0]!==0||m.typical[1]!==0)||(cur?.low!==undefined&&cur?.high!==undefined);
   const low=cur?.low??m.typical[0];
   const high=cur?.high??m.typical[1];
   const status:OrganStatus=cur&&hasBand?rangeStatus(cur.value,low,high,id):'unknown';
   const hist=historyByMetric[id]||[];
   const prev=hist.length>=2?hist[hist.length-2]:undefined;
   const delta=cur&&prev?cur.value-prev.value:undefined;
   return {id,m,cur,low,high,hasBand,status,delta,count:hist.length};
  }).filter(item=>{
   if(filter==='measured'&&!item.cur)return false;
   if(filter==='flagged'&&(!item.cur||!item.hasBand||item.status==='good'))return false;
   if(!q)return true;
   return item.m.name.toLowerCase().includes(q)||item.id.toLowerCase().includes(q)||item.m.about.toLowerCase().includes(q);
  });
 },[latest,historyByMetric,query,filter]);

 const measuredCount=Object.keys(latest).length;
 const flaggedCount=Object.entries(metrics).filter(([id,m])=>{
  const cur=latest[id];
  if(!cur)return false;
  const isBuiltin=Boolean(BUILTIN_METRICS[id]);
  const hasBand=isBuiltin||(m.typical[0]!==0||m.typical[1]!==0)||(cur.low!==undefined&&cur.high!==undefined);
  if(!hasBand)return false;
  return rangeStatus(cur.value,cur.low??m.typical[0],cur.high??m.typical[1],id)!=='good';
 }).length;

 return <section className="biomarkers-view">
  <div className="biomarkers-toolbar">
   <input
    type="search"
    aria-label="Filter biomarkers"
    placeholder="Search biomarkers & vitals…"
    value={query}
    onChange={e=>setQuery(e.target.value)}
   />
   <div className="biomarkers-filters" role="group" aria-label="Filter biomarkers by status">
    <button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>All ({Object.keys(metrics).length})</button>
    <button type="button" className={filter==='measured'?'active':''} onClick={()=>setFilter('measured')}>Measured ({measuredCount})</button>
    <button type="button" className={filter==='flagged'?'active':''} onClick={()=>setFilter('flagged')}>Flagged ({flaggedCount})</button>
   </div>
  </div>

  {entries.length===0?<div className="chart-empty">
   <p>No biomarkers match your current filter.</p>
  </div>:<div className="biomarkers-grid">
   {entries.map(({id,m,cur,low,high,hasBand,status,delta,count})=>{
    const span=Math.max(1e-4,high-low);
    const minR=low-span*0.35;
    const maxR=high+span*0.35;
    const bandLeft=Math.max(2,Math.min(94,((low-minR)/(maxR-minR))*100));
    const bandWidth=Math.max(10,Math.min(96-bandLeft,((high-low)/(maxR-minR))*100));
    const dotLeft=cur&&hasBand?Math.max(4,Math.min(96,((cur.value-minR)/(maxR-minR))*100)):undefined;

    return <button key={id} type="button" className="biomarker-card" data-status={status} onClick={()=>onSelectMetric(id)}>
     <div className="biomarker-card-head">
      <strong>{m.name}</strong>
      <span className="insight-pill" data-status={status}>
       <i style={{background:statusColor[status]}}/>
       {cur&&!hasBand?'Recorded':statusLabel[status]}
      </span>
     </div>

     <div className="biomarker-card-val">
      <strong>{cur?Number(cur.value.toFixed(2)):'—'} <small>{cur?.unit||m.unit}</small></strong>
      {delta!==undefined&&Math.abs(delta)>1e-6&&<em data-pos={delta>=0}>{delta>0?'+':''}{Number(delta.toFixed(2))}</em>}
      {cur?.date&&<span className="biomarker-card-date">{cur.date}{count>1?` · ${count} pts`:''}</span>}
     </div>

     {hasBand&&<div className="signal-mini-bar" aria-hidden="true">
      <span style={{left:`${bandLeft}%`,width:`${bandWidth}%`}}/>
      {dotLeft!==undefined&&<b style={{left:`${dotLeft}%`,background:statusColor[status]}}/>}
     </div>}

     <div className="biomarker-card-foot">
      <span>{hasBand?`${cur?.low!==undefined&&cur?.high!==undefined?'Report range':'Reference'}: ${low}–${high} ${m.unit}`:'No reference band'}</span>
     </div>
    </button>;
   })}
  </div>}
 </section>;
}
