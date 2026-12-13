'use client';
import {organParts, statusLabel, type OrganId, type Signal} from '@/lib/organ';
import {structureDescription,contextsForPart} from '@/lib/organ-detail';
import {metrics} from '@/lib/health';
export default function StructureDetail({organ,part,signals,freshness,onSignal,onClose}:{organ:OrganId;part:string;signals:Signal[];freshness?:number;onSignal:(metric:string)=>void;onClose:()=>void}){
 const definition=organParts[organ]?.find(p=>p.id===part);if(!definition)return null;
 const contexts=contextsForPart(organ,part,signals.map(s=>s.metric));
 const related=signals.filter(s=>contexts.some(c=>c.metrics.includes(s.metric)));
 const isStale=freshness!==undefined&&freshness>0&&freshness<0.7;
 return <section className="structure-detail" aria-label="Structure information"><button className="close-structure" aria-label="Close structure information" onClick={onClose}>×</button><strong>{definition.name}</strong><p>{structureDescription(organ,part)}</p>{isStale&&<span className="freshness-badge">Older record · consider updating</span>}{contexts.map(c=><div key={c.url}><p>{c.text}</p><a href={c.url} target="_blank" rel="noreferrer">{c.source} ↗</a></div>)}{related.length>0&&<div className="structure-signals">{related.map(s=><button key={s.metric} data-status={s.status} onClick={()=>onSignal(s.metric)}><b>{metrics[s.metric].name}</b> {s.value} {s.unit}<small>{statusLabel[s.status]} · {s.low}–{s.high} ({s.rangeOrigin}) · {s.date||'Simulation'}</small></button>)}</div>}{!contexts.length&&<p className="fine">No specific biomarker relationship is mapped to this structure. Organ-level results do not identify damage here.</p>}</section>
}
