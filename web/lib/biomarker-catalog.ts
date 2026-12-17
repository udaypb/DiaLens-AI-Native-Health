import type {OrganId} from './organ.ts';

export interface BiomarkerOverride{
 enabled?:boolean;
 aliases?:string[];
 typical?:[number,number];
}

export interface CustomBiomarker{
 id:string;
 name:string;
 unit:string;
 system:string;
 organs:OrganId[];
 aliases:string[];
 typical?:[number,number];
 about:string;
 source:'manual'|'ai_discovered';
 addedAt:string;
}

export interface BiomarkerCatalog{
 schemaVersion:1;
 overrides:Record<string,BiomarkerOverride>;
 custom:Record<string,CustomBiomarker>;
}

export function defaultBiomarkerCatalog():BiomarkerCatalog{
 return {schemaVersion:1,overrides:{},custom:{}};
}

export function slugifyBiomarkerName(name:string):string{
 const slug=name
  .toLowerCase()
  .replace(/[^a-z0-9]+/g,'_')
  .replace(/^_+|_+$/g,'')
  .slice(0,42);
 return `custom:${slug||'biomarker'}`;
}

export function isMetricEnabled(catalog:BiomarkerCatalog|undefined,id:string):boolean{
 return catalog?.overrides[id]?.enabled!==false;
}

export function sanitizeBiomarkerCatalog(raw:unknown):BiomarkerCatalog{
 const base=defaultBiomarkerCatalog();
 if(!raw||typeof raw!=='object')return base;
 const obj=raw as Record<string,unknown>;
 if(obj.overrides&&typeof obj.overrides==='object'){
  for(const [id,val] of Object.entries(obj.overrides as Record<string,unknown>)){
   if(!val||typeof val!=='object')continue;
   const ov=val as Record<string,unknown>;
   const clean:BiomarkerOverride={};
   if(typeof ov.enabled==='boolean')clean.enabled=ov.enabled;
   if(Array.isArray(ov.aliases)){
    clean.aliases=ov.aliases.filter((a):a is string=>typeof a==='string'&&a.trim().length>0).map(a=>a.trim().toLowerCase());
   }
   if(Array.isArray(ov.typical)&&ov.typical.length===2&&Number.isFinite(ov.typical[0])&&Number.isFinite(ov.typical[1])&&Number(ov.typical[0])<=Number(ov.typical[1])){
    clean.typical=[Number(ov.typical[0]),Number(ov.typical[1])];
   }
   base.overrides[id]=clean;
  }
 }
 if(obj.custom&&typeof obj.custom==='object'){
  for(const [id,val] of Object.entries(obj.custom as Record<string,unknown>)){
   if(!val||typeof val!=='object')continue;
   const c=val as Record<string,unknown>;
   if(typeof c.name!=='string'||!c.name.trim())continue;
   const cleanId=typeof c.id==='string'&&c.id.startsWith('custom:')?c.id:(id.startsWith('custom:')?id:slugifyBiomarkerName(c.name));
   const typical=Array.isArray(c.typical)&&c.typical.length===2&&Number.isFinite(c.typical[0])&&Number.isFinite(c.typical[1])&&Number(c.typical[0])<=Number(c.typical[1])
    ?[Number(c.typical[0]),Number(c.typical[1])] as [number,number]
    :undefined;
   const aliases=Array.isArray(c.aliases)&&c.aliases.length
    ?c.aliases.filter((a):a is string=>typeof a==='string'&&a.trim().length>0).map(a=>a.trim().toLowerCase())
    :[c.name.trim().toLowerCase()];
   base.custom[cleanId]={
    id:cleanId,
    name:c.name.trim(),
    unit:typeof c.unit==='string'?c.unit.trim():'',
    system:typeof c.system==='string'&&c.system.trim()?c.system.trim():'cardiac',
    organs:Array.isArray(c.organs)?c.organs.filter((o):o is OrganId=>typeof o==='string'):[],
    aliases,
    ...(typical?{typical}:{}),
    about:typeof c.about==='string'&&c.about.trim()?c.about.trim():'User or AI-discovered biomarker tracked from local records.',
    source:c.source==='ai_discovered'?'ai_discovered':'manual',
    addedAt:typeof c.addedAt==='string'&&c.addedAt?c.addedAt:new Date().toISOString().slice(0,10),
   };
  }
 }
 return base;
}

export function mergeDiscoveredBiomarkers(
 catalog:BiomarkerCatalog,
 discovered:CustomBiomarker[],
 existingAliases:Set<string>,
):{catalog:BiomarkerCatalog;added:CustomBiomarker[]}{
 if(!discovered.length)return {catalog,added:[]};
 const nextCustom={...catalog.custom};
 const added:CustomBiomarker[]=[];
 for(const item of discovered){
  const lowerName=item.name.trim().toLowerCase();
  if(!lowerName)continue;
  if(nextCustom[item.id])continue;
  if(existingAliases.has(lowerName)||item.aliases.some(a=>existingAliases.has(a.toLowerCase())))continue;
  nextCustom[item.id]=item;
  added.push(item);
  existingAliases.add(lowerName);
  for(const a of item.aliases)existingAliases.add(a.toLowerCase());
 }
 if(!added.length)return {catalog,added:[]};
 return {
  catalog:{...catalog,custom:nextCustom},
  added,
 };
}
