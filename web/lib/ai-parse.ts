import type {Measurement} from './health.ts';
import {isMetricExtractionEnabled,metrics,systems,validDate} from './health.ts';
import {organs,type OrganId} from './organ.ts';
import {slugifyBiomarkerName,type CustomBiomarker} from './biomarker-catalog.ts';
import {selectHealthContext,type HealthContextInput} from './ai-context.ts';

export const GEMMA_MODEL_ID='gemma3-1b-it-q4f16_1-MLC';
const PRELOAD_KEY='dialens.aiPreload';

export interface ChatTurn{
 role:'user'|'assistant';
 content:string;
}

export function gpuAvailable(){
 return typeof navigator!=='undefined'&&'gpu' in navigator;
}

export function isAiPreloadEnabled():boolean{
 try{return typeof localStorage!=='undefined'&&localStorage.getItem(PRELOAD_KEY)==='1';}
 catch{return false;}
}

export function setAiPreloadEnabled(enabled:boolean):void{
 try{
  if(typeof localStorage==='undefined')return;
  if(enabled)localStorage.setItem(PRELOAD_KEY,'1');
  else localStorage.removeItem(PRELOAD_KEY);
 }catch{}
}

export async function isGemmaCached():Promise<boolean>{
 try{
  if(typeof caches==='undefined')return false;
  const webllm=await import('@mlc-ai/web-llm');
  if(await webllm.hasModelInCache(GEMMA_MODEL_ID))return true;
  const keys=await caches.keys();
  for(const k of keys){
   const cache=await caches.open(k);
   const reqs=await cache.keys();
   if(reqs.some(r=>r.url.includes('gemma3-1b')||r.url.includes('gemma-3-1b')))return true;
  }
  return false;
 }catch{
  return false;
 }
}

type AnyEngine=import('@mlc-ai/web-llm').MLCEngineInterface;
let enginePromise:Promise<AnyEngine>|undefined;

async function getEngine(onProgress:(s:string)=>void):Promise<AnyEngine>{
 if(!enginePromise){
  enginePromise=(async()=>{
   setAiPreloadEnabled(true);
   const webllm=await import('@mlc-ai/web-llm');
   const initProgressCallback=(p:{progress?:number;text?:string})=>{
    if(p.progress!==undefined&&p.progress>0){
     onProgress(`Setting up AI for you · ${Math.round(p.progress*100)}%`);
    }else if(p.text){
     onProgress(p.text);
    }
   };
   if(typeof Worker!=='undefined'){
    try{
     const worker=new Worker(new URL('./ai-worker.ts',import.meta.url),{type:'module'});
     return await webllm.CreateWebWorkerMLCEngine(worker,GEMMA_MODEL_ID,{initProgressCallback});
    }catch{
     // Fall back to main-thread engine if worker bundling is unavailable.
    }
   }
   return await webllm.CreateMLCEngine(GEMMA_MODEL_ID,{initProgressCallback});
  })().catch(e=>{
   enginePromise=undefined;
   throw e;
  });
 }
 return enginePromise;
}

export async function warmAiEngine(onProgress:(s:string)=>void):Promise<boolean>{
 if(!gpuAvailable())return false;
 await getEngine(onProgress);
 return true;
}

export async function clearAiModelCache():Promise<void>{
 setAiPreloadEnabled(false);
 const pending=enginePromise;
 enginePromise=undefined;
 if(pending){
  try{
   const eng=await pending;
   await eng.unload?.();
  }catch{}
 }
 try{
  const webllm=await import('@mlc-ai/web-llm');
  await webllm.deleteModelAllInfoInCache(GEMMA_MODEL_ID);
 }catch{}
 try{
  if(typeof caches!=='undefined'){
   const keys=await caches.keys();
   await Promise.all(
    keys
     .filter(k=>k.startsWith('webllm/'))
     .map(k=>caches.delete(k)),
   );
  }
 }catch{}
}

export async function aiParse(text:string,source:string,fallbackDate:string,onProgress:(s:string)=>void):Promise<Measurement[]>{
 const res=await aiParseAndDiscover(text,source,fallbackDate,onProgress);
 return res.measurements;
}

export async function aiParseAndDiscover(
 text:string,
 source:string,
 fallbackDate:string,
 onProgress:(s:string)=>void,
):Promise<{measurements:Measurement[];discovered:CustomBiomarker[]}>{
 const engine=await getEngine(onProgress);
 const allowed=Object.entries(metrics)
  .filter(([id])=>isMetricExtractionEnabled(id))
  .map(([id,m])=>`${id} (${m.name}, canonical unit ${m.unit})`)
  .join('; ');
 const systemIds=systems.map(s=>s.id).join(', ');
 const organIds=organs.map(o=>o.id).join(', ');
 const messages=[
  {
   role:'system' as const,
   content:`You extract laboratory measurements from health report text. Return ONLY a JSON array, no prose and no markdown fences. Each element is {"metric":"...","name":"...","value":0,"unit":"...","date":"...","low":0,"high":0,"system":"...","organ":"...","evidence":"..."}. Use an existing metric id from: ${allowed}. If a real lab test in the text is NOT in that list, set "metric":"new:<Test Name>" and include "name", "unit", "system" (one of: ${systemIds}), and "organ" (one of: ${organIds}). date must be ISO yyyy-mm-dd or "". Include low and high ONLY when a reference range is printed in the text. value must be an exact printed number (never compute, guess, or output "<"/">"). evidence must be the exact source line. Return [] when nothing is found.`,
  },
  {
   role:'user' as const,
   content:`Collection date if not stated: ${fallbackDate||'unknown'}\n\nReport text:\n${text}`,
  },
 ];
 onProgress('Reading text with on-device AI…');
 const reply=await engine.chat.completions.create({messages,temperature:0,max_tokens:2048});
 const raw=reply.choices[0]?.message.content;
 const parsed=parseAiDiscoveryJson(typeof raw==='string'?raw:'',fallbackDate);
 return {
  measurements:parsed.rows.map(r=>({...r,id:crypto.randomUUID(),source,excerpt:r.excerpt||'[AI]'})),
  discovered:parsed.discovered,
 };
}

export async function streamHealthChat({
 history,
 question,
 healthInput,
 contextSummary,
 onToken,
 onProgress,
}:{
 history:ChatTurn[];
 question:string;
 healthInput?:HealthContextInput;
 contextSummary?:string;
 onToken:(partial:string)=>void;
 onProgress:(s:string)=>void;
}):Promise<string>{
 const engine=await getEngine(onProgress);
 const selected=healthInput?selectHealthContext(question,healthInput):{intent:'health_data' as const,contextSummary:contextSummary||''};
 const isGreeting=selected.intent==='greeting';
 const recentHistory=isGreeting?[]:history.slice(-6).map(m=>({role:m.role,content:m.content}));
 const systemPrompt=isGreeting
  ?[
    'You are DiaLens Assistant, a friendly local health-record helper.',
    'Reply in 1 to 2 short sentences and ask what lab marker, organ score, or report the user would like to inspect.',
   ].join('\n')
  :[
    'You are DiaLens Assistant, an educational health-record helper running locally in the user browser.',
    'Answer clearly and concisely in plain language using ONLY the reviewed records and reference bands below.',
    'Rules:',
    '1. Never invent lab numbers, dates, or ranges not present in the context. If a marker is missing, say it is not recorded.',
    '2. Never diagnose diseases, prescribe medication, or give treatment orders. Frame findings as educational context to discuss with a clinician.',
    '3. Keep answers focused (3–6 short sentences or concise bullet points).',
    '',
    'USER HEALTH SNAPSHOT:',
    selected.contextSummary,
   ].join('\n');
 const messages=[
  {role:'system' as const,content:systemPrompt},
  ...recentHistory,
  {role:'user' as const,content:question},
 ];

 onProgress('Thinking…');
 const stream=await engine.chat.completions.create({
  messages,
  temperature:0.25,
  max_tokens:512,
  stream:true,
 });

 let full='';
 for await(const chunk of stream){
  const delta=chunk.choices[0]?.delta?.content||'';
  if(delta){
   full+=delta;
   onToken(full);
  }
 }
 return full.trim()||'I could not generate a response for that question.';
}

export function parseAiDiscoveryJson(
 raw:string,
 fallbackDate:string,
):{rows:Omit<Measurement,'id'|'source'>[];discovered:CustomBiomarker[]}{
 const start=raw.indexOf('['),end=raw.lastIndexOf(']');
 if(start<0||end<=start)return {rows:[],discovered:[]};
 let data:unknown;
 try{data=JSON.parse(raw.slice(start,end+1));}catch{return {rows:[],discovered:[]};}
 if(!Array.isArray(data))return {rows:[],discovered:[]};

 const validSystemIds=new Set(systems.map(s=>s.id));
 const validOrganIds=new Set<string>(organs.map(o=>o.id));
 const aliasToMetric=new Map<string,string>();
 for(const [id,m] of Object.entries(metrics)){
  aliasToMetric.set(id.toLowerCase(),id);
  aliasToMetric.set(m.name.toLowerCase(),id);
  for(const a of m.aliases)aliasToMetric.set(a.toLowerCase(),id);
 }

 const rows:Omit<Measurement,'id'|'source'>[]=[];
 const discoveredMap=new Map<string,CustomBiomarker>();
 const today=new Date().toISOString().slice(0,10);

 for(const item of data){
  if(!item||typeof item!=='object')continue;
  const row=item as Record<string,unknown>;
  const rawMetric=typeof row.metric==='string'?row.metric.trim():'';
  const value=typeof row.value==='number'?row.value:Number.NaN;
  if(!Number.isFinite(value))continue;

  const date=typeof row.date==='string'&&validDate(row.date)?row.date:validDate(fallbackDate)?fallbackDate:'';
  const low=typeof row.low==='number'?row.low:Number.NaN,high=typeof row.high==='number'?row.high:Number.NaN;
  const hasRange=Number.isFinite(low)&&Number.isFinite(high)&&low<=high;
  const evidence=typeof row.evidence==='string'?row.evidence:'';

  if(metrics[rawMetric]){
   if(!isMetricExtractionEnabled(rawMetric))continue;
   const unit=typeof row.unit==='string'&&row.unit.trim()?row.unit.trim():metrics[rawMetric].unit;
   rows.push({metric:rawMetric,value,unit,date,...(hasRange?{low,high}:{}),excerpt:evidence});
   continue;
  }

  if(/^new:/i.test(rawMetric)){
   const rawName=(typeof row.name==='string'&&row.name.trim()?row.name.trim():rawMetric.replace(/^new:\s*/i,'').trim());
   if(rawName.length<2||!evidence.trim())continue;
   const matchedExisting=aliasToMetric.get(rawName.toLowerCase());
   if(matchedExisting){
    if(!isMetricExtractionEnabled(matchedExisting))continue;
    const unit=typeof row.unit==='string'&&row.unit.trim()?row.unit.trim():metrics[matchedExisting].unit;
    rows.push({metric:matchedExisting,value,unit,date,...(hasRange?{low,high}:{}),excerpt:evidence});
    continue;
   }
   const unit=typeof row.unit==='string'&&row.unit.trim()?row.unit.trim():'';
   if(!unit)continue;
   const customId=slugifyBiomarkerName(rawName);
   if(!discoveredMap.has(customId)){
    const sys=typeof row.system==='string'&&validSystemIds.has(row.system)?row.system:'cardiac';
    const org=typeof row.organ==='string'&&validOrganIds.has(row.organ)?(row.organ as OrganId):undefined;
    discoveredMap.set(customId,{
     id:customId,
     name:rawName,
     unit,
     system:sys,
     organs:org?[org]:[],
     aliases:[rawName.toLowerCase()],
     ...(hasRange?{typical:[low,high] as [number,number]}:{}),
     about:`Extracted from ${evidence.trim()}`,
     source:'ai_discovered',
     addedAt:today,
    });
   }
   rows.push({metric:customId,value,unit,date,...(hasRange?{low,high}:{}),excerpt:evidence});
  }
 }
 return {rows,discovered:[...discoveredMap.values()]};
}

export function parseAiJson(raw:string,fallbackDate:string):Omit<Measurement,'id'|'source'>[]{
 return parseAiDiscoveryJson(raw,fallbackDate).rows;
}

export function mergeMeasurements(regexRows:Measurement[],aiRows:Measurement[]):Measurement[]{
 const seen=new Set(regexRows.map(r=>`${r.metric}|${r.date}`)),out=[...regexRows];
 for(const row of aiRows){
  const key=`${row.metric}|${row.date}`;
  if(seen.has(key))continue;
  seen.add(key);
  out.push(row);
 }
 return out;
}
