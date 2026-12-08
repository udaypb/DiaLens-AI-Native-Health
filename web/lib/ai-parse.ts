import type{Measurement} from './health.ts';
import {metrics,validDate} from './health.ts';
const MODEL_ID='Qwen2.5-1.5B-Instruct-q4f16_1-MLC';
export function gpuAvailable(){return typeof navigator!=='undefined'&&'gpu' in navigator}
let enginePromise:Promise<import('@mlc-ai/web-llm').MLCEngine>|undefined;
async function getEngine(onProgress:(s:string)=>void){
 if(!enginePromise)enginePromise=(async()=>{const {CreateMLCEngine}=await import('@mlc-ai/web-llm');return CreateMLCEngine(MODEL_ID,{initProgressCallback:p=>{if(p.progress!==undefined)onProgress(`Loading on-device AI · ${Math.round(p.progress*100)}%`);else if(p.text)onProgress(p.text)}})})().catch(e=>{enginePromise=undefined;throw e});
 return enginePromise;
}
export async function aiParse(text:string,source:string,fallbackDate:string,onProgress:(s:string)=>void):Promise<Measurement[]>{
 const engine=await getEngine(onProgress);
 const allowed=Object.entries(metrics).map(([id,m])=>`${id} (${m.name}, canonical unit ${m.unit})`).join('; ');
 const messages=[{role:'system' as const,content:`You extract laboratory measurements from health report text. Return ONLY a JSON array, no prose and no markdown fences. Each element is {"metric":"...","value":0,"unit":"...","date":"...","low":0,"high":0,"evidence":"..."}. metric must be exactly one of: ${allowed}. date must be ISO yyyy-mm-dd or an empty string. Include low and high only when a reference range is printed. value must be an exact number printed in the text: never compute, convert or guess, and never output inequalities such as "<" or ">". evidence must be the exact source line the value came from. Return [] when nothing is found.`},{role:'user' as const,content:`Collection date if not stated: ${fallbackDate||'unknown'}\n\nReport text:\n${text}`}];
 onProgress('Reading text with on-device AI…');
 const reply=await engine.chat.completions.create({messages,temperature:0,max_tokens:2048});
 const raw=reply.choices[0]?.message.content;
 return parseAiJson(typeof raw==='string'?raw:'',fallbackDate).map(r=>({...r,id:crypto.randomUUID(),source,excerpt:r.excerpt||'[AI]'}));
}
export function parseAiJson(raw:string,fallbackDate:string):Omit<Measurement,'id'|'source'>[]{
 const start=raw.indexOf('['),end=raw.lastIndexOf(']');
 if(start<0||end<=start)return [];
 let data:unknown;
 try{data=JSON.parse(raw.slice(start,end+1))}catch{return []}
 if(!Array.isArray(data))return [];
 const out:Omit<Measurement,'id'|'source'>[]=[];
 for(const item of data){
  if(!item||typeof item!=='object')continue;
  const row=item as Record<string,unknown>;
  const metric=typeof row.metric==='string'?row.metric:'';
  if(!metrics[metric])continue;
  const value=typeof row.value==='number'?row.value:Number.NaN;
  if(!Number.isFinite(value))continue;
  const unit=typeof row.unit==='string'&&row.unit.trim()?row.unit.trim():metrics[metric].unit;
  const date=typeof row.date==='string'&&validDate(row.date)?row.date:validDate(fallbackDate)?fallbackDate:'';
  const low=typeof row.low==='number'?row.low:Number.NaN,high=typeof row.high==='number'?row.high:Number.NaN;
  out.push({metric,value,unit,date,...(Number.isFinite(low)&&Number.isFinite(high)&&low<=high?{low,high}:{}),excerpt:typeof row.evidence==='string'?row.evidence:''});
 }
 return out;
}
export function mergeMeasurements(regexRows:Measurement[],aiRows:Measurement[]):Measurement[]{
 const seen=new Set(regexRows.map(r=>`${r.metric}|${r.date}`)),out=[...regexRows];
 for(const row of aiRows){const key=`${row.metric}|${row.date}`;if(seen.has(key))continue;seen.add(key);out.push(row)}
 return out;
}
