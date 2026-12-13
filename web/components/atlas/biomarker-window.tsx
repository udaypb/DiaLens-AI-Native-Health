'use client';
import {useEffect,useState} from 'react';
import {BookOpen,ChevronRight,X} from 'lucide-react';
import {metrics,type Measurement} from '@/lib/health';
import {biomarkerOrgans,organById,statusColor,statusLabel,type OrganStatus,type Tone} from '@/lib/organ';
type Wiki={title:string;extract:string;url:string;source:string};
type Props={metric:string;value:number|null;status:OrganStatus;band:{low:number;high:number;origin:'report'|'general'}|null;simulated:boolean;history:Measurement[];tones:Record<string,Tone>;onOrgan:(organ:string)=>void;onTrend:()=>void;onClose:()=>void};
export default function BiomarkerWindow({metric,value,status,band,simulated,history,tones,onOrgan,onTrend,onClose}:Props){
 const m=metrics[metric];
 const [wiki,setWiki]=useState<Wiki|null>(null),[pending,setPending]=useState(true),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();setWiki(null);setUnavailable(false);setPending(true);
  fetch(`/api/biomarker?id=${encodeURIComponent(metric)}`,{signal:controller.signal}).then(r=>r.ok?r.json() as Promise<Wiki>:Promise.reject(Error())).then(data=>{setWiki(data);setPending(false)}).catch(()=>{if(!controller.signal.aborted){setUnavailable(true);setPending(false)}});
  return()=>controller.abort();
 },[metric]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[onClose]);
 if(!m)return null;
 const affected=biomarkerOrgans[metric]||[];
 return <aside className="biomarker-window" role="dialog" aria-label={m.name+' reference'}>
  <header><div><span className="window-eyebrow">BIOMARKER · GENERAL REFERENCE</span><h3>{m.name}{m.wiki&&m.wiki.toLowerCase()!==m.name.toLowerCase()?` (${m.wiki})`:''}</h3></div><button className="icon-button" aria-label={'Close '+m.name+' reference'} onClick={onClose}><X size={16}/></button></header>
  <div className="window-value" data-status={status}><strong>{value===null?'—':Number(value.toFixed(2))}<small> {m.unit}</small></strong><span>{statusLabel[status]}{simulated?' · simulated':''}</span></div>
  {band&&<p className="window-band">Compared with the {band.origin==='report'?'range supplied in your report':'general reference band'}: {band.low}–{band.high} {m.unit}.</p>}
  <p className="window-about">{m.about}</p>
  <div className="window-wiki" aria-live="polite">
   {pending&&<p className="wiki-status">Reaching an open-source health encyclopedia...</p>}
   {unavailable&&<p className="wiki-status muted">Open-source service is unreachable right now. The built-in description above still applies.</p>}
   {wiki&&<><div className="wiki-head"><BookOpen size={15}/><b>{wiki.title}</b></div><p>{wiki.extract}</p><a href={wiki.url} target="_blank" rel="noreferrer">Read the full article ↗</a><small>{wiki.source}</small></>}
  </div>
  {affected.length>0&&<div className="window-organs"><span className="window-eyebrow">ASSOCIATED ORGANS IN THIS ATLAS</span><div>{affected.map(id=>{const organ=organById(id);if(!organ)return null;const tone=tones[id];return <button key={id} onClick={()=>onOrgan(id)}><i style={{background:tone&&tone.status!=='unknown'?statusColor[tone.status]:'#9fb0b8'}}/>{organ.name}</button>})}</div></div>}
  {history.length>0&&<div className="window-history"><div className="window-history-head"><span className="window-eyebrow">YOUR REVIEWED VALUES</span><button className="text-button" onClick={onTrend}>Open trend <ChevronRight size={13}/></button></div><ul>{[...history].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(h=><li key={h.id}><span>{h.date}</span><b>{Number(h.value.toFixed(2))} {h.unit}</b></li>)}</ul></div>}
  <p className="fine">Educational context from open-source references, plus your own reviewed numbers. Not medical advice, a diagnosis, or a personalized target.</p>
 </aside>
}
