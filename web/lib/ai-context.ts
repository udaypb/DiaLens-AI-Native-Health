import {metrics,normalized,type HealthRecord,type Measurement} from './health.ts';
import {latestByMetric,organBiomarkers,organs,rangeStatus,statusLabel,type OrganId,type OrganState} from './organ.ts';

export interface HealthContextInput{
 organStates:Record<OrganId,OrganState>;
 measurements:Measurement[];
 records:HealthRecord[];
 userAge?:number;
 demo:boolean;
}

export type ChatIntent='greeting'|'health_data';

const URGENT_RE=/\b(chest pain|shortness of breath|trouble breathing|cannot breathe|can't breathe|sudden weakness|slurred speech|fainting|passing out|severe bleeding|suicidal|suicide)\b/i;
const GREETING_RE=/^\s*(?:hi+|hello+|hey+|yo+|sup|good\s+(?:morning|afternoon|evening)|how\s+are\s+you|thanks?|thank\s+you|ok(?:ay)?|bye|help|what\s+can\s+you\s+do)[!?. ,]*$/i;
const HEALTH_KEYWORD_RE=/\b(lab|labs|marker|markers|biomarker|biomarkers|report|reports|record|records|organ|organs|score|trend|trends|range|bands?|value|values|blood|sugar|glucose|hba1c|a1c|cholesterol|ldl|hdl|triglyceride|creatinine|egfr|alt|ast|vitamin|bmi|pressure|bp|heart|lung|liver|kidney|brain|pancreas|thyroid|eye|bone|muscle|symptom|note)\b/i;
const BROAD_QUERY_RE=/\b(summar|overview|all|everything|outside|flagged|abnormal|latest|recent|overall)\b/i;

export function detectUrgentSymptoms(text:string):boolean{
 return URGENT_RE.test(text);
}

export function classifyChatIntent(question:string):ChatIntent{
 const q=question.trim();
 if(!q)return 'greeting';
 if(HEALTH_KEYWORD_RE.test(q))return 'health_data';
 if(GREETING_RE.test(q))return 'greeting';
 if(q.split(/\s+/).length<=3&&!/\?/.test(q))return 'greeting';
 return 'health_data';
}

export function buildHealthContext(
 {organStates,measurements,records,userAge,demo}:HealthContextInput,
 filter?:{organIds?:OrganId[];metricIds?:string[]},
):string{
 const latest=latestByMetric(measurements);
 const allowedMetrics=filter?.metricIds?new Set(filter.metricIds):null;
 const allowedOrgans=filter?.organIds?new Set(filter.organIds):null;

 const metricLines=Object.entries(metrics).flatMap(([id,m])=>{
  if(allowedMetrics&&!allowedMetrics.has(id))return [];
  const v=latest[id];
  if(!v)return [];
  const norm=normalized({id:'ctx',metric:id,value:v.value,unit:v.unit,date:v.date,source:v.source,low:v.low,high:v.high,excerpt:''});
  const low=norm.low??m.typical[0];
  const high=norm.high??m.typical[1];
  const status=rangeStatus(norm.value,low,high,id);
  const origin=norm.low!==undefined&&norm.high!==undefined?'report range':'general reference';
  return [`- ${m.name}: ${Number(norm.value.toFixed(2))} ${norm.unit} (${statusLabel[status]}, ${origin} ${low}–${high} ${norm.unit}, ${norm.date})`];
 });

 const organLines=organs.flatMap(o=>{
  if(allowedOrgans&&!allowedOrgans.has(o.id))return [];
  const st=organStates[o.id];
  if(!st||st.status==='unknown')return [];
  const score=st.score!==undefined?` · score ${Math.round(st.score*100)}/100`:'';
  return [`- ${o.name}: ${statusLabel[st.status]}${score}`];
 });

 const recentRecords=[...records]
  .sort((a,b)=>b.date.localeCompare(a.date))
  .slice(0,5)
  .map(r=>`- ${r.date}: ${r.name} (${r.kind}${r.note?` · ${r.note}`:''})`);

 return [
  `Workspace: ${demo?'Sample illustrative records':'Personal device records'}${userAge!==undefined?` · Age ${userAge}`:''}`,
  '',
  'Latest reviewed biomarkers & vitals:',
  ...(metricLines.length?metricLines:['- None recorded yet.']),
  '',
  'Tracked organ summary:',
  ...(organLines.length?organLines:['- No organ signals yet.']),
  '',
  'Recent records:',
  ...(recentRecords.length?recentRecords:['- None recorded yet.']),
 ].join('\n');
}

export function selectHealthContext(question:string,input:HealthContextInput):{intent:ChatIntent;contextSummary:string}{
 const intent=classifyChatIntent(question);
 if(intent==='greeting'){
  return {intent,contextSummary:''};
 }
 if(!BROAD_QUERY_RE.test(question)){
  const matchedOrgans=organs.filter(o=>new RegExp(`\\b(${o.id}|${o.name.split(/\s+/)[0]})\\b`,'i').test(question));
  if(matchedOrgans.length){
   const organIds=matchedOrgans.map(o=>o.id);
   const metricIds=[...new Set(organIds.flatMap(id=>organBiomarkers[id]||[]))];
   return {intent,contextSummary:buildHealthContext(input,{organIds,metricIds})};
  }
 }
 return {intent,contextSummary:buildHealthContext(input)};
}

export function fallbackSummaryReply(measurements:Measurement[],organStates:Record<OrganId,OrganState>,question=''):string{
 if(classifyChatIntent(question)==='greeting'){
  return 'Hi! Ask me about any lab marker, organ score, or recent report in your DiaLens workspace.';
 }
 const latest=latestByMetric(measurements);
 const entries=Object.entries(latest);
 if(!entries.length){
  return 'WebGPU is not available in this browser, and no measurements are loaded yet. Add a lab report or switch to Sample records to inspect your markers.';
 }
 const flagged=entries.filter(([id,v])=>{
  const m=metrics[id];
  if(!m)return false;
  const low=v.low??m.typical[0];
  const high=v.high??m.typical[1];
  return rangeStatus(v.value,low,high,id)!=='good';
 });
 const organAlerts=organs.filter(o=>organStates[o.id]?.status==='watch'||organStates[o.id]?.status==='attention');
 const lines=[
  'On-device AI requires a WebGPU browser (such as Chrome or Edge). Here is a deterministic summary of your loaded markers:',
  `• ${entries.length} biomarkers recorded (${flagged.length} outside typical range).`,
 ];
 if(flagged.length){
  lines.push(`• Flagged markers: ${flagged.map(([id,v])=>`${metrics[id]?.name||id} (${Number(v.value.toFixed(2))} ${v.unit})`).join(', ')}.`);
 }
 if(organAlerts.length){
  lines.push(`• Organs to review: ${organAlerts.map(o=>`${o.name} (${statusLabel[organStates[o.id].status]})`).join(', ')}.`);
 }
 return lines.join('\n');
}

export interface RelatedLinks{
 metrics:{id:string;label:string}[];
 organs:{id:OrganId;label:string}[];
 records:{id:string;label:string;date:string}[];
}

const METRIC_MATCHERS=Object.entries(metrics).map(([id,m])=>({
 id,
 label:m.name,
 nameLower:m.name.toLowerCase(),
 wikiLower:m.wiki&&m.wiki.length>3?m.wiki.toLowerCase():'',
 idRegex:new RegExp(`\\b${id}\\b`,'i'),
}));

const ORGAN_MATCHERS=organs.map(o=>({
 id:o.id,
 label:o.name,
 regex:new RegExp(`\\b(${o.id}|${o.name.split(/\s+/)[0]})\\b`,'i'),
}));

export function extractRelatedLinks(
 text:string,
 {records,measurements}:{records:HealthRecord[];measurements:Measurement[]},
):RelatedLinks{
 const lower=text.toLowerCase();
 const measuredSet=new Set(measurements.map(m=>m.metric));

 const matchedMetrics=METRIC_MATCHERS
  .filter(m=>lower.includes(m.nameLower)||m.idRegex.test(text)||(!!m.wikiLower&&lower.includes(m.wikiLower)))
  .sort((a,b)=>Number(measuredSet.has(b.id))-Number(measuredSet.has(a.id)))
  .slice(0,4)
  .map(({id,label})=>({id,label}));

 const matchedOrgans=ORGAN_MATCHERS
  .filter(o=>o.regex.test(text))
  .slice(0,3)
  .map(({id,label})=>({id,label}));

 const matchedMetricIds=new Set(matchedMetrics.map(m=>m.id));
 const matchedRecords=[...records]
  .sort((a,b)=>b.date.localeCompare(a.date))
  .filter(r=>
   (r.name.length>3&&lower.includes(r.name.toLowerCase()))||
   (r.date&&lower.includes(r.date))||
   r.measurements.some(m=>matchedMetricIds.has(m.metric))
  )
  .slice(0,2)
  .map(r=>({id:r.id,label:r.name,date:r.date}));

 return {metrics:matchedMetrics,organs:matchedOrgans,records:matchedRecords};
}
