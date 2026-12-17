import type {HealthRecord} from './health.ts';
import {organs,type OrganId} from './organ.ts';
import {defaultProfile,type UserProfile} from './profile.ts';
import {defaultBiomarkerCatalog,sanitizeBiomarkerCatalog,type BiomarkerCatalog} from './biomarker-catalog.ts';
import {
 applyEventsToOrgans,
 recordToHealthEvent,
 type BodyStateFile,
 type HealthEvent,
 type OrganFile,
} from './evolution.ts';

export interface VaultSnapshot{
 profile:UserProfile;
 catalog?:BiomarkerCatalog;
 events:HealthEvent[];
 organs:Record<OrganId,OrganFile>;
 bodyState:BodyStateFile;
 backend:'opfs'|'idb'|'memory';
}

interface FileBackend{
 kind:'opfs'|'idb'|'memory';
 readText:(path:string)=>Promise<string|undefined>;
 writeText:(path:string,content:string)=>Promise<void>;
 listDir:(dir:string)=>Promise<string[]>;
}

const VAULT_DIR='dialens-vault';
const IDB_NAME='dialens-vault-v2';
const IDB_STORE='files';

let persistRequested=false;

export class VaultQuotaError extends Error{
 constructor(message='Local vault storage quota exceeded. Export a backup and free browser storage space before saving more records.'){
  super(message);
  this.name='VaultQuotaError';
 }
}

function isQuotaExceededError(err:unknown):boolean{
 if(!err||typeof err!=='object')return false;
 const name=(err as {name?:unknown}).name;
 return name==='QuotaExceededError'||name==='NS_ERROR_DOM_QUOTA_REACHED';
}

async function requestPersistentStorage():Promise<void>{
 if(persistRequested)return;
 persistRequested=true;
 if(typeof navigator==='undefined'||!navigator.storage?.persist)return;
 try{
  await navigator.storage.persist();
 }catch{
  // Best-effort, non-fatal.
 }
}

async function safeWriteText(backend:FileBackend,path:string,content:string):Promise<void>{
 await requestPersistentStorage();
 try{
  await backend.writeText(path,content);
 }catch(err){
  if(isQuotaExceededError(err))throw new VaultQuotaError();
  throw err;
 }
}

function openVaultDB():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(IDB_NAME,1);
  req.onupgradeneeded=()=>{
   if(!req.result.objectStoreNames.contains(IDB_STORE)){
    req.result.createObjectStore(IDB_STORE);
   }
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}

function createIdbBackend():FileBackend{
 const get=(key:string)=>openVaultDB().then(db=>new Promise<string|undefined>((resolve,reject)=>{
  const tx=db.transaction(IDB_STORE,'readonly');
  const req=tx.objectStore(IDB_STORE).get(key);
  req.onsuccess=()=>resolve(typeof req.result==='string'?req.result:undefined);
  tx.oncomplete=()=>db.close();
  tx.onerror=()=>{db.close();reject(tx.error)};
 }));
 const put=(key:string,val:string)=>openVaultDB().then(db=>new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(IDB_STORE,'readwrite');
  tx.objectStore(IDB_STORE).put(val,key);
  tx.oncomplete=()=>{db.close();resolve()};
  tx.onerror=()=>{db.close();reject(tx.error)};
 }));
 const list=(prefix:string)=>openVaultDB().then(db=>new Promise<string[]>((resolve,reject)=>{
  const tx=db.transaction(IDB_STORE,'readonly');
  const req=tx.objectStore(IDB_STORE).getAllKeys();
  req.onsuccess=()=>{
   const p=prefix?`${prefix}/`:'';
   const keys=(req.result as string[])
    .filter(k=>typeof k==='string'&&k.startsWith(p))
    .map(k=>k.slice(p.length))
    .filter(k=>k&&!k.includes('/'));
   resolve(keys);
  };
  tx.oncomplete=()=>db.close();
  tx.onerror=()=>{db.close();reject(tx.error)};
 }));
 return {kind:'idb',readText:get,writeText:put,listDir:list};
}

function createOpfsBackend(root:FileSystemDirectoryHandle):FileBackend{
 const resolveDir=async(segments:string[],create:boolean)=>{
  let dir=await root.getDirectoryHandle(VAULT_DIR,{create});
  for(const seg of segments){
   dir=await dir.getDirectoryHandle(seg,{create});
  }
  return dir;
 };
 return {
  kind:'opfs',
  async readText(path:string){
   try{
    const parts=path.split('/').filter(Boolean);
    const name=parts.pop();
    if(!name)return undefined;
    const dir=await resolveDir(parts,false);
    const handle=await dir.getFileHandle(name,{create:false});
    const file=await handle.getFile();
    return await file.text();
   }catch(e){
    if((e as DOMException).name==='NotFoundError')return undefined;
    throw e;
   }
  },
  async writeText(path:string,content:string){
   const parts=path.split('/').filter(Boolean);
   const name=parts.pop();
   if(!name)return;
   const dir=await resolveDir(parts,true);
   const handle=await dir.getFileHandle(name,{create:true});
   const stream=await handle.createWritable();
   try{
    await stream.write(content);
    await stream.close();
   }catch(e){
    await stream.abort().catch(()=>{});
    throw e;
   }
  },
  async listDir(dirPath:string){
   try{
    const parts=dirPath.split('/').filter(Boolean);
    const dir=await resolveDir(parts,false);
    const names:string[]=[];
    for await(const [name,handle] of (dir as unknown as AsyncIterable<[string,FileSystemHandle]>)){
     if(handle.kind==='file')names.push(name);
    }
    return names.sort();
   }catch(e){
    if((e as DOMException).name==='NotFoundError')return [];
    throw e;
   }
  },
 };
}

export function createMemoryBackend(initial:Record<string,string>={}):FileBackend{
 const store=new Map<string,string>(Object.entries(initial));
 return {
  kind:'memory',
  async readText(path:string){return store.get(path)},
  async writeText(path:string,content:string){store.set(path,content)},
  async listDir(dirPath:string){
   const prefix=dirPath?`${dirPath}/`:'';
   return [...store.keys()]
    .filter(k=>k.startsWith(prefix))
    .map(k=>k.slice(prefix.length))
    .filter(k=>k&&!k.includes('/'))
    .sort();
  },
 };
}

async function getBackend(custom?:FileBackend):Promise<FileBackend>{
 if(custom)return custom;
 if(typeof navigator!=='undefined'&&navigator.storage?.getDirectory){
  try{
   const root=await navigator.storage.getDirectory();
   return createOpfsBackend(root);
  }catch{
   // Fall through to IndexedDB if OPFS is restricted.
  }
 }
 if(typeof indexedDB!=='undefined')return createIdbBackend();
 return createMemoryBackend();
}

function safeParseJson<T>(raw:string|undefined):T|undefined{
 if(!raw)return undefined;
 try{
  return JSON.parse(raw) as T;
 }catch{
  return undefined;
 }
}

function dedupeEvents(events:HealthEvent[]):HealthEvent[]{
 const byId=new Map<string,HealthEvent>();
 for(const evt of events){
  if(!evt||typeof evt!=='object'||typeof evt.id!=='string')continue;
  byId.delete(evt.id);
  byId.set(evt.id,evt);
 }
 return [...byId.values()];
}

function parseNdjson(raw:string):HealthEvent[]{
 const out:HealthEvent[]=[];
 for(const line of raw.split(/\r?\n/)){
  const trimmed=line.trim();
  if(!trimmed)continue;
  try{
   const parsed=JSON.parse(trimmed) as HealthEvent;
   if(parsed&&typeof parsed==='object'&&typeof parsed.id==='string'){
    out.push(parsed);
   }
  }catch{
   // Skip corrupted trailing line rather than losing the whole log.
  }
 }
 return dedupeEvents(out);
}

function eventYear(evt:HealthEvent):string{
 return /^\d{4}/.test(evt.timestamp)?evt.timestamp.slice(0,4):String(new Date().getUTCFullYear());
}

async function writeMaterialized(
 backend:FileBackend,
 profile:UserProfile,
 organFiles:Record<OrganId,OrganFile>,
 bodyState:BodyStateFile,
 touchedOrgans?:OrganId[],
):Promise<void>{
 await safeWriteText(backend,'profile.json',JSON.stringify(profile,null,2));
 await safeWriteText(backend,'body-state.json',JSON.stringify(bodyState,null,2));
 const targets=touchedOrgans??organs.map(o=>o.id);
 await Promise.all(
  targets.map(id=>safeWriteText(backend,`organs/${id}.json`,JSON.stringify(organFiles[id],null,2))),
 );
}

async function writeEventsByYear(backend:FileBackend,events:HealthEvent[]):Promise<void>{
 const byYear=new Map<string,HealthEvent[]>();
 for(const evt of dedupeEvents(events)){
  const year=eventYear(evt);
  const list=byYear.get(year)??[];
  list.push(evt);
  byYear.set(year,list);
 }
 const existingFiles=await backend.listDir('events');
 const staleFiles=existingFiles.filter(f=>f.endsWith('.ndjson')&&!byYear.has(f.slice(0,-7)));
 await Promise.all([
  ...[...byYear.entries()].map(([year,list])=>
   safeWriteText(backend,`events/${year}.ndjson`,list.map(e=>JSON.stringify(e)).join('\n')+'\n'),
  ),
  ...staleFiles.map(f=>safeWriteText(backend,`events/${f}`,'')),
 ]);
}

/**
 * Loads the `/dialens-vault/` character files from OPFS (or IDB fallback).
 * If no vault exists yet, migrates any existing `HealthRecord[]` cleanly into
 * `profile.json`, `events/YYYY.ndjson`, `organs/*.json`, and `body-state.json`.
 */
export async function loadOrMigrateVault(
 existingRecords:HealthRecord[]=[],
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 const backend=await getBackend(customBackend);
 const rawProfile=await backend.readText('profile.json');

 if(!rawProfile){
  const profile=defaultProfile();
  const catalog=defaultBiomarkerCatalog();
  const events=dedupeEvents(existingRecords.map(r=>recordToHealthEvent(r,profile,'lab_upload')));
  const {organs:organFiles,bodyState}=applyEventsToOrgans(profile,events);
  await writeEventsByYear(backend,events);
  await writeMaterialized(backend,profile,organFiles,bodyState);
  await safeWriteText(backend,'catalog.json',JSON.stringify(catalog,null,2));
  return {profile,catalog,events,organs:organFiles,bodyState,backend:backend.kind};
 }

 const parsedProfile=safeParseJson<UserProfile>(rawProfile);
 const profileCorrupted=!parsedProfile||typeof parsedProfile!=='object'||typeof parsedProfile.birthYear!=='number';
 const profile=profileCorrupted?defaultProfile():parsedProfile;
 const rawCatalog=await backend.readText('catalog.json');
 const catalog=rawCatalog?sanitizeBiomarkerCatalog(safeParseJson<unknown>(rawCatalog)):defaultBiomarkerCatalog();

 const eventFiles=await backend.listDir('events');
 const eventChunks=await Promise.all(eventFiles.map(f=>backend.readText(`events/${f}`)));
 const events=dedupeEvents(eventChunks.flatMap(raw=>(raw?parseNdjson(raw):[])));

 const organEntries=await Promise.all(
  organs.map(async o=>{
   const raw=await backend.readText(`organs/${o.id}.json`);
   const parsed=safeParseJson<OrganFile>(raw);
   const valid=parsed&&typeof parsed==='object'&&parsed.organ===o.id&&parsed.current?parsed:undefined;
   return [o.id,valid] as const;
  }),
 );
 const rawBody=await backend.readText('body-state.json');
 const parsedBody=safeParseJson<BodyStateFile>(rawBody);
 const validBody=parsedBody&&typeof parsedBody==='object'&&parsedBody.schemaVersion===1?parsedBody:undefined;
 const allOrgansPresent=organEntries.every(([,v])=>!!v);

 if(!profileCorrupted&&allOrgansPresent&&validBody){
  const organFiles=Object.fromEntries(organEntries) as Record<OrganId,OrganFile>;
  return {profile,events,organs:organFiles,bodyState:validBody,backend:backend.kind};
 }

 // Self-heal corrupted or missing materialized files from the immutable event log.
 const {organs:rebuiltOrgans,bodyState:rebuiltBody}=applyEventsToOrgans(profile,events);
 await writeMaterialized(backend,profile,rebuiltOrgans,rebuiltBody);
 return {profile,catalog,events,organs:rebuiltOrgans,bodyState:rebuiltBody,backend:backend.kind};
}

/**
 * Appends a reviewed HealthEvent to `events/YYYY.ndjson` and updates only the
 * affected `organs/<id>.json` files plus `body-state.json`.
 */
export async function appendHealthEvent(
 current:VaultSnapshot,
 event:HealthEvent,
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 const backend=await getBackend(customBackend);
 const events=dedupeEvents([...current.events,event]);
 const year=eventYear(event);
 const yearPath=`events/${year}.ndjson`;
 const prevRaw=(await backend.readText(yearPath))??'';
 await safeWriteText(backend,yearPath,prevRaw+JSON.stringify(event)+'\n');

 const {organs:organFiles,bodyState}=applyEventsToOrgans(current.profile,events);
 await writeMaterialized(backend,current.profile,organFiles,bodyState);
 return {
  profile:current.profile,
  catalog:current.catalog,
  events,
  organs:organFiles,
  bodyState,
  backend:backend.kind,
 };
}

/**
 * Removes all HealthEvents associated with `recordId` and cleanly updates
 * `events/YYYY.ndjson`, `organs/*.json`, and `body-state.json` without ghost events.
 */
export async function removeHealthEventsByRecordId(
 current:VaultSnapshot,
 recordId:string,
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 if(!recordId)return current;
 const events=current.events.filter(e=>e.recordId!==recordId&&e.id!==recordId);
 if(events.length===current.events.length)return current;

 const backend=await getBackend(customBackend);
 const {organs:organFiles,bodyState}=applyEventsToOrgans(current.profile,events);
 await writeEventsByYear(backend,events);
 await writeMaterialized(backend,current.profile,organFiles,bodyState);
 return {
  profile:current.profile,
  catalog:current.catalog,
  events,
  organs:organFiles,
  bodyState,
  backend:backend.kind,
 };
}

/**
 * Inserts or replaces a HealthEvent (matching by `event.id` or `event.recordId`)
 * and cleanly rewrites `events/YYYY.ndjson`, `organs/*.json`, and `body-state.json`
 * without leaving ghost events or duplicate notes.
 */
export async function upsertHealthEvent(
 current:VaultSnapshot,
 event:HealthEvent,
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 const backend=await getBackend(customBackend);
 const matches=(e:HealthEvent)=>e.id===event.id||(event.recordId!==undefined&&e.recordId===event.recordId);
 const existingIdx=current.events.findIndex(matches);
 const filtered=current.events.filter(e=>!matches(e));
 const events=existingIdx>=0
  ?[...filtered.slice(0,existingIdx),event,...filtered.slice(existingIdx)]
  :[...filtered,event];

 const {organs:organFiles,bodyState}=applyEventsToOrgans(current.profile,events);
 await writeEventsByYear(backend,events);
 await writeMaterialized(backend,current.profile,organFiles,bodyState);
 return {
  profile:current.profile,
  catalog:current.catalog,
  events,
  organs:organFiles,
  bodyState,
  backend:backend.kind,
 };
}

/**
 * Updates `profile.json` (birth year, reference sex, height) and recomputes
 * age/sex-aware reference bands across all 13 organ files.
 */
export async function saveUserProfile(
 current:VaultSnapshot,
 nextProfile:UserProfile,
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 const backend=await getBackend(customBackend);
 const updated:UserProfile={...nextProfile,updatedAt:new Date().toISOString()};
 const {organs:organFiles,bodyState}=applyEventsToOrgans(updated,current.events);
 await writeMaterialized(backend,updated,organFiles,bodyState);
 return {
  profile:updated,
  catalog:current.catalog,
  events:current.events,
  organs:organFiles,
  bodyState,
  backend:backend.kind,
 };
}

export async function saveBiomarkerCatalog(
 current:VaultSnapshot,
 nextCatalog:BiomarkerCatalog,
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 const backend=await getBackend(customBackend);
 const clean=sanitizeBiomarkerCatalog(nextCatalog);
 await safeWriteText(backend,'catalog.json',JSON.stringify(clean,null,2));
 return {...current,catalog:clean};
}

export function buildVaultExportBundle(snapshot:VaultSnapshot):string{
 return JSON.stringify({
  format:'dialens-character-vault-v2',
  exportedAt:new Date().toISOString(),
  profile:snapshot.profile,
  catalog:snapshot.catalog??defaultBiomarkerCatalog(),
  bodyState:snapshot.bodyState,
  organs:snapshot.organs,
  events:snapshot.events,
 },null,2);
}

/**
 * Validates and imports a `dialens-character-vault-v2` JSON bundle, replays its
 * event log to rebuild materialized organ/body state, and atomically writes the
 * vault to storage (rolling back best-effort if a write fails).
 */
export async function importVaultBundle(
 rawJson:string,
 customBackend?:FileBackend,
):Promise<VaultSnapshot>{
 let parsed:unknown;
 try{
  parsed=JSON.parse(rawJson);
 }catch{
  throw new Error('Invalid JSON in vault bundle.');
 }
 if(!parsed||typeof parsed!=='object'){
  throw new Error('Vault bundle must be a JSON object.');
 }
 const bundle=parsed as Record<string,unknown>;
 if(bundle.format!=='dialens-character-vault-v2'){
  throw new Error('Unsupported vault bundle format. Expected dialens-character-vault-v2.');
 }
 if(!bundle.profile||typeof bundle.profile!=='object'){
  throw new Error('Vault bundle is missing a valid profile.');
 }
 if(!Array.isArray(bundle.events)){
  throw new Error('Vault bundle is missing a valid events array.');
 }

 const rawProfile=bundle.profile as Partial<UserProfile>;
 const baseProfile=defaultProfile();
 const profile:UserProfile={
  ...baseProfile,
  ...rawProfile,
  birthYear:typeof rawProfile.birthYear==='number'&&Number.isFinite(rawProfile.birthYear)
   ?rawProfile.birthYear
   :baseProfile.birthYear,
  referenceSex:rawProfile.referenceSex==='female'||rawProfile.referenceSex==='male'||rawProfile.referenceSex==='unspecified'
   ?rawProfile.referenceSex
   :baseProfile.referenceSex,
  updatedAt:new Date().toISOString(),
 };

 const validatedEvents:HealthEvent[]=[];
 for(const item of bundle.events){
  if(!item||typeof item!=='object')continue;
  const evt=item as Partial<HealthEvent>;
  if(typeof evt.id!=='string'||typeof evt.timestamp!=='string'||typeof evt.source!=='string'){
   throw new Error('Vault bundle contains a malformed health event.');
  }
  validatedEvents.push({
   ...(evt as HealthEvent),
   userAge:typeof evt.userAge==='number'&&Number.isFinite(evt.userAge)?evt.userAge:0,
   reviewedByUser:true,
  });
 }
 const events=dedupeEvents(validatedEvents);
 const {organs:organFiles,bodyState}=applyEventsToOrgans(profile,events);

 const backend=await getBackend(customBackend);
 const previousFiles=new Map<string,string|undefined>();
 const existingEventFiles=await backend.listDir('events');
 const pathsToBackup=[
  'profile.json',
  'body-state.json',
  ...organs.map(o=>`organs/${o.id}.json`),
  ...existingEventFiles.map(f=>`events/${f}`),
 ];
 await Promise.all(
  pathsToBackup.map(async p=>{
   previousFiles.set(p,await backend.readText(p));
  }),
 );

 try{
  await writeEventsByYear(backend,events);
  await writeMaterialized(backend,profile,organFiles,bodyState);
 }catch(err){
  await Promise.all(
   [...previousFiles.entries()].map(([p,content])=>
    content!==undefined?backend.writeText(p,content).catch(()=>{}):Promise.resolve(),
   ),
  );
  throw err;
 }

 return {
  profile,
  events,
  organs:organFiles,
  bodyState,
  backend:backend.kind,
 };
}
