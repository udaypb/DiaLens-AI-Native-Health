// General encyclopedia knowledge only. Accepts a fixed biomarker id from the local
// catalog and never patient values, records or free text. Same posture as the WHO route.
import {metrics} from '@/lib/health';

const cache = new Map<string, {at:number; body:unknown}>();
const TTL = 24*60*60*1000;

export async function GET(request: Request) {
 const id = new URL(request.url).searchParams.get('id') ?? '';
 const metric = metrics[id];
 if (!metric) return Response.json({error:'Unknown biomarker id.'},{status:400});
 const hit = cache.get(id);
 if (hit && Date.now()-hit.at < TTL) return Response.json(hit.body as Record<string,unknown>,{headers:{'Cache-Control':'public, max-age=86400'}});
 const title = encodeURIComponent(metric.wiki.replace(/ /g,'_'));
 try {
  const response=await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`,{
   signal:AbortSignal.timeout(12000),
   headers:{Accept:'application/json','User-Agent':'DiaLens/1.0 (local self-hosted health atlas; no patient data)','Api-User-Agent':'DiaLens/1.0 (local self-hosted health atlas; no patient data)'},
  });
  if(!response.ok)throw Error('Wikipedia unavailable');
  const data=await response.json() as {title?:string;extract?:string;content_urls?:{desktop?:{page?:string}};thumbnail?:{source?:string}};
  if(typeof data.extract!=='string'||!data.extract)throw Error('Unexpected Wikipedia response');
  const body={title:data.title||metric.wiki,extract:data.extract,url:data.content_urls?.desktop?.page||`https://en.wikipedia.org/wiki/${title}`,source:'Wikipedia · Text under CC BY-SA 4.0'};
  cache.set(id,{at:Date.now(),body});
  return Response.json(body,{headers:{'Cache-Control':'public, max-age=86400'}});
 }catch{
  return Response.json({error:'Open-source knowledge service could not be reached. The built-in description remains available.'},{status:502});
 }
}
