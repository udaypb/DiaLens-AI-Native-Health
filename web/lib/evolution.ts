import {metrics,normalized,type HealthRecord,type Measurement} from './health.ts';
import {
 bodyMorph,
 organBiomarkers,
 organParts,
 organs,
 partBiomarkers,
 rangeStatus,
 type BodyMorph,
 type OrganId,
 type OrganState,
 type OrganStatus,
 type Signal,
} from './organ.ts';
import {ageAtDate,ageReferenceBand,type UserProfile} from './profile.ts';

export type EventSource='lab_upload'|'manual_metric'|'manual_organ_note'|'vitals_wearable';
export type OrganInputKind='symptom'|'observation'|'lifestyle'|'imaging_note';

export interface EventMetric{
 metric:string;
 value:number;
 unit:string;
 low?:number;
 high?:number;
 source?:string;
 excerpt?:string;
}

export interface OrganInput{
 organ:OrganId;
 partId?:string;
 kind:OrganInputKind;
 label:string;
 severity?:1|2|3;
 note?:string;
}

export interface HealthEvent{
 id:string;
 timestamp:string;
 userAge:number;
 source:EventSource;
 recordId?:string;
 reviewedByUser:true;
 tombstoneForEventId?:string;
 replacesEventId?:string;
 metrics?:EventMetric[];
 organInputs?:OrganInput[];
}

export interface OrganNoteEntry{
 id:string;
 date:string;
 userAge:number;
 kind:OrganInputKind;
 label:string;
 severity?:1|2|3;
 note?:string;
 partId?:string;
}

export interface OrganPartState{
 partId:string;
 status:OrganStatus;
 score?:number;
 freshness:number;
 contributingMetrics:string[];
 recentNotes:OrganNoteEntry[];
}

export interface OrganKeyframe{
 date:string;
 userAge:number;
 status:OrganStatus;
 score?:number;
 freshness:number;
 signals:Signal[];
 partScores:Record<string,number|undefined>;
 triggerEventId:string;
}

export interface OrganFile{
 schemaVersion:1;
 organ:OrganId;
 updatedAt:string;
 current:{
  status:OrganStatus;
  score?:number;
  freshness:number;
  userAge?:number;
  signals:Signal[];
  parts:Record<string,OrganPartState>;
 };
 timeline:OrganKeyframe[];
}

export interface BodyStateFile{
 schemaVersion:1;
 updatedAt:string;
 userAge:number;
 morph:BodyMorph;
 organSummary:Record<OrganId,{status:OrganStatus;score?:number;freshness:number}>;
 timeline:Array<{date:string;userAge:number;morph:BodyMorph;triggerEventId?:string}>;
}

const MS_PER_DAY=86400000;

/**
 * Exponential freshness decay (365-day half-life, floored at 0.25) so stale
 * measurements reduce confidence visually rather than looking permanently current.
 */
export function computeFreshness(observationDate:string,referenceDate:string):number{
 const obsMs=Date.parse(observationDate.slice(0,10));
 const refMs=Date.parse(referenceDate.slice(0,10));
 if(!Number.isFinite(obsMs)||!Number.isFinite(refMs))return 1;
 const days=Math.max(0,(refMs-obsMs)/MS_PER_DAY);
 return Math.max(0.25,Math.pow(0.5,days/365));
}

function scoreToStatus(score:number|undefined):OrganStatus{
 if(score===undefined)return 'unknown';
 if(score>=0.75)return 'good';
 if(score>=0.45)return 'watch';
 return 'attention';
}

function severityPenalty(severity?:1|2|3):number{
 if(severity===1)return 0.15;
 if(severity===2)return 0.35;
 if(severity===3)return 0.6;
 return 0;
}

export function recordToHealthEvent(
 record:HealthRecord,
 profile:UserProfile,
 source:EventSource='lab_upload',
):HealthEvent{
 const date=record.date||new Date().toISOString().slice(0,10);
 const userAge=ageAtDate(profile,date);
 const eventMetrics:EventMetric[]=record.measurements.map(m=>({
  metric:m.metric,
  value:m.value,
  unit:m.unit,
  ...(m.low!==undefined?{low:m.low}:{}),
  ...(m.high!==undefined?{high:m.high}:{}),
  source:m.source||record.name,
  excerpt:m.excerpt,
 }));
 const organInputs:OrganInput[]=[];
 if(record.note&&record.organs.length){
  for(const sysOrOrgan of record.organs){
   const matched=organs.find(o=>o.id===sysOrOrgan||o.system===sysOrOrgan);
   if(matched){
    organInputs.push({
     organ:matched.id,
     kind:'observation',
     label:record.kind||'Record note',
     note:record.note,
    });
   }
  }
 }
 return {
  id:`evt-${record.id}`,
  timestamp:date,
  userAge,
  source,
  recordId:record.id,
  reviewedByUser:true,
  ...(eventMetrics.length?{metrics:eventMetrics}:{}),
  ...(organInputs.length?{organInputs}:{}),
 };
}

function buildOrganSnapshot(
 organId:OrganId,
 latestMeasurements:Record<string,Measurement>,
 notes:OrganNoteEntry[],
 profile:UserProfile,
 refDate:string,
):OrganFile['current']{
 const userAge=ageAtDate(profile,refDate);
 const allowedMetrics=organBiomarkers[organId]||[];
 const signals:Signal[]=[];
 for(const metric of allowedMetrics){
  const m=latestMeasurements[metric];
  if(!m)continue;
  const band=m.low!==undefined&&m.high!==undefined
   ?{low:m.low,high:m.high,origin:'report' as const}
   :ageReferenceBand(metric,userAge,profile.referenceSex);
  signals.push({
   metric,
   value:m.value,
   unit:m.unit,
   date:m.date,
   status:rangeStatus(m.value,band.low,band.high,metric),
   low:band.low,
   high:band.high,
   rangeOrigin:band.origin,
   source:m.source,
  });
 }

 const signalFreshness=signals.length
  ?signals.reduce((sum,s)=>sum+computeFreshness(s.date,refDate),0)/signals.length
  :undefined;
 const noteFreshness=notes.length
  ?Math.max(...notes.map(n=>computeFreshness(n.date,refDate)))
  :undefined;
 const freshness=signalFreshness??noteFreshness??0;

 const baseMetricScore=signals.length
  ?signals.reduce((n,s)=>n+(s.status==='good'?1:s.status==='watch'?0.55:0),0)/signals.length
  :undefined;

 const organNotes=notes.filter(n=>n.severity!==undefined);
 const latestOrganPenalty=organNotes.length
  ?Math.max(...organNotes.slice(-3).map(n=>severityPenalty(n.severity)*computeFreshness(n.date,refDate)))
  :0;

 let score=baseMetricScore;
 if(score!==undefined&&latestOrganPenalty>0){
  score=Math.max(0,score-latestOrganPenalty*0.5);
 }else if(score===undefined&&organNotes.length){
  score=Math.max(0,1-latestOrganPenalty);
 }

 const parts:Record<string,OrganPartState>={};
 const partDefs=organParts[organId]||[];
 const partMap=partBiomarkers[organId]||{};
 for(const p of partDefs){
  const pMetrics=partMap[p.id]||[];
  const pSignals=signals.filter(s=>pMetrics.includes(s.metric));
  const pNotes=notes.filter(n=>n.partId===p.id);
  const pMetricScore=pSignals.length
   ?pSignals.reduce((n,s)=>n+(s.status==='good'?1:s.status==='watch'?0.55:0),0)/pSignals.length
   :undefined;
  const pSevNotes=pNotes.filter(n=>n.severity!==undefined);
  const pPenalty=pSevNotes.length
   ?Math.max(...pSevNotes.slice(-3).map(n=>severityPenalty(n.severity)*computeFreshness(n.date,refDate)))
   :0;
  let pScore=pMetricScore;
  if(pScore!==undefined&&pPenalty>0)pScore=Math.max(0,pScore-pPenalty*0.5);
  else if(pScore===undefined&&pSevNotes.length)pScore=Math.max(0,1-pPenalty);

  const pFresh=pSignals.length
   ?pSignals.reduce((sum,s)=>sum+computeFreshness(s.date,refDate),0)/pSignals.length
   :pNotes.length
    ?Math.max(...pNotes.map(n=>computeFreshness(n.date,refDate)))
    :freshness;

  parts[p.id]={
   partId:p.id,
   status:scoreToStatus(pScore),
   ...(pScore!==undefined?{score:pScore}:{}),
   freshness:pScore===undefined?0:pFresh,
   contributingMetrics:pSignals.map(s=>s.metric),
   recentNotes:pNotes.slice(-5).map(({id,date,userAge:uAge,kind,label,severity,note,partId})=>({
    id,date,userAge:uAge,kind,label,...(severity?{severity}:{}),...(note?{note}:{}),...(partId?{partId}:{}),
   })),
  };
 }

 return {
  status:scoreToStatus(score),
  ...(score!==undefined?{score}:{}),
  freshness:score===undefined?0:freshness,
  userAge,
  signals,
  parts,
 };
}

/**
 * Deterministic reducer: replays chronological HealthEvents against a UserProfile
 * to materialize 13 lightweight OrganFiles and a BodyStateFile.
 */
export function applyEventsToOrgans(
 profile:UserProfile,
 events:HealthEvent[],
 referenceDate?:string,
):{organs:Record<OrganId,OrganFile>;bodyState:BodyStateFile}{
 const removedIds=new Set<string>();
 for(const e of events){
  if(e.tombstoneForEventId)removedIds.add(e.tombstoneForEventId);
  if(e.replacesEventId)removedIds.add(e.replacesEventId);
 }
 const activeEvents=events.filter(e=>!e.tombstoneForEventId&&!removedIds.has(e.id));
 const sorted=[...activeEvents].sort((a,b)=>a.timestamp.localeCompare(b.timestamp));
 const nowDate=referenceDate||sorted.at(-1)?.timestamp.slice(0,10)||new Date().toISOString().slice(0,10);
 const nowIso=new Date().toISOString();

 const latestMetrics:Record<string,Measurement>={};
 const organNotes=Object.fromEntries(organs.map(o=>[o.id,[] as OrganNoteEntry[]])) as Record<OrganId,OrganNoteEntry[]>;
 const timelines=Object.fromEntries(organs.map(o=>[o.id,[] as OrganKeyframe[]])) as Record<OrganId,OrganKeyframe[]>;
 const bodyTimeline:Array<{date:string;userAge:number;morph:BodyMorph;triggerEventId?:string}>=[];

 for(const evt of sorted){
  const evtDate=evt.timestamp.slice(0,10);
  const touchedOrgans=new Set<OrganId>();

  if(evt.metrics){
   for(const em of evt.metrics){
    if(!metrics[em.metric])continue;
    const norm=normalized({
     id:`${evt.id}-${em.metric}`,
     metric:em.metric,
     value:em.value,
     unit:em.unit||metrics[em.metric].unit,
     date:evtDate,
     low:em.low,
     high:em.high,
     source:em.source||evt.source,
     excerpt:em.excerpt||'',
    });
    const prev=latestMetrics[em.metric];
    if(!prev||norm.date.localeCompare(prev.date)>=0){
     latestMetrics[em.metric]=norm;
    }
    for(const o of organs){
     if((organBiomarkers[o.id]||[]).includes(em.metric))touchedOrgans.add(o.id);
    }
   }
  }

  if(evt.organInputs){
   for(const inp of evt.organInputs){
    if(!organNotes[inp.organ])continue;
    organNotes[inp.organ].push({
     id:evt.id,
     date:evtDate,
     userAge:evt.userAge,
     kind:inp.kind,
     label:inp.label,
     severity:inp.severity,
     note:inp.note,
     partId:inp.partId,
    });
    touchedOrgans.add(inp.organ);
   }
  }

  for(const oId of touchedOrgans){
   const snap=buildOrganSnapshot(oId,latestMetrics,organNotes[oId],profile,evtDate);
   const partScores:Record<string,number|undefined>={};
   for(const [pId,ps] of Object.entries(snap.parts))partScores[pId]=ps.score;
   const kf:OrganKeyframe={
    date:evtDate,
    userAge:evt.userAge,
    status:snap.status,
    ...(snap.score!==undefined?{score:snap.score}:{}),
    freshness:snap.freshness,
    signals:snap.signals,
    partScores,
    triggerEventId:evt.id,
   };
   const list=timelines[oId];
   const existingIdx=list.findIndex(x=>x.triggerEventId===evt.id);
   if(existingIdx>=0)list[existingIdx]=kf;
   else list.push(kf);
  }

  const morph=bodyMorph(Object.values(latestMetrics));
  const bIdx=bodyTimeline.findIndex(x=>x.triggerEventId===evt.id);
  const bEntry={date:evtDate,userAge:evt.userAge,morph,triggerEventId:evt.id};
  if(bIdx>=0)bodyTimeline[bIdx]=bEntry;
  else bodyTimeline.push(bEntry);
 }

 const organFiles={} as Record<OrganId,OrganFile>;
 const organSummary={} as Record<OrganId,{status:OrganStatus;score?:number;freshness:number}>;

 for(const o of organs){
  const current=buildOrganSnapshot(o.id,latestMetrics,organNotes[o.id],profile,nowDate);
  organFiles[o.id]={
   schemaVersion:1,
   organ:o.id,
   updatedAt:nowIso,
   current,
   timeline:timelines[o.id],
  };
  organSummary[o.id]={
   status:current.status,
   ...(current.score!==undefined?{score:current.score}:{}),
   freshness:current.freshness,
  };
 }

 const finalMorph=bodyMorph(Object.values(latestMetrics));
 const bodyState:BodyStateFile={
  schemaVersion:1,
  updatedAt:nowIso,
  userAge:ageAtDate(profile,nowDate),
  morph:finalMorph,
  organSummary,
  timeline:bodyTimeline,
 };

 return {organs:organFiles,bodyState};
}

/**
 * Resolves the character's organ states and body morph at any historical date
 * from materialized OrganFiles (O(1) keyframe lookup).
 */
export function stateAtDate(
 organFiles:Record<OrganId,OrganFile>,
 bodyState:BodyStateFile,
 targetDate:string,
):{
 organStates:Record<OrganId,OrganState>;
 freshness:Record<OrganId,number>;
 morph:BodyMorph;
 userAge:number;
}{
 const organStates={} as Record<OrganId,OrganState>;
 const freshness={} as Record<OrganId,number>;

 for(const o of organs){
  const file=organFiles[o.id];
  if(!file){
   organStates[o.id]={organ:o.id,status:'unknown',signals:[]};
   freshness[o.id]=0;
   continue;
  }
  if(!targetDate||targetDate==='all'){
   organStates[o.id]={
    organ:o.id,
    status:file.current.status,
    score:file.current.score,
    signals:file.current.signals,
   };
   freshness[o.id]=file.current.freshness;
   continue;
  }
  const kf=[...file.timeline].reverse().find(k=>k.date<=targetDate);
  if(!kf){
   organStates[o.id]={organ:o.id,status:'unknown',signals:[]};
   freshness[o.id]=0;
  }else{
   organStates[o.id]={
    organ:o.id,
    status:kf.status,
    score:kf.score,
    signals:kf.signals??file.current.signals.filter(s=>s.date<=targetDate),
   };
   freshness[o.id]=computeFreshness(kf.date,targetDate);
  }
 }

 const bKf=targetDate&&targetDate!=='all'
  ?[...bodyState.timeline].reverse().find(k=>k.date<=targetDate)
  :undefined;

 return {
  organStates,
  freshness,
  morph:bKf?bKf.morph:bodyState.morph,
  userAge:bKf?bKf.userAge:bodyState.userAge,
 };
}
