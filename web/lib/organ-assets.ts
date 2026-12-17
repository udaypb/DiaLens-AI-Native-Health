import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import type {OrganId} from './organ.ts';

export const ORGAN_GLB_CACHE_NAME='dialens-organs-glb-v1';
export const ORGAN_MANIFEST_URL='/anatomy/organs/manifest.json';
const MAX_LRU_ORGANS=3;

export interface OrganAssetEntry{
 file:string;
 bytes:number;
 sha256:string;
}

export interface OrganAssetManifest{
 schemaVersion:1;
 license:string;
 attribution:string;
 source:string;
 generatedAt:string;
 maxBytesPerOrgan?:number;
 organs:Partial<Record<OrganId,OrganAssetEntry>>;
}

export interface LoadedOrganAsset{
 organId:OrganId;
 scene:THREE.Group;
 entry:OrganAssetEntry;
}

let manifestCache:OrganAssetManifest|null|undefined;
let manifestInFlight:Promise<OrganAssetManifest|null>|null=null;
let gltfLoader:GLTFLoader|null=null;
const lruCache=new Map<OrganId,LoadedOrganAsset>();

function isAbortError(err:unknown):boolean{
 return err instanceof Error&&err.name==='AbortError';
}

function throwIfAborted(signal?:AbortSignal):void{
 if(signal?.aborted){
  throw new DOMException('Organ asset load aborted','AbortError');
 }
}

function getLoader():GLTFLoader{
 if(!gltfLoader){
  gltfLoader=new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
 }
 return gltfLoader;
}

function disposeMaterial(material:THREE.Material):void{
 for(const value of Object.values(material)){
  if(value instanceof THREE.Texture){
   value.dispose();
  }
 }
 material.dispose();
}

export function disposeObject3D(root:THREE.Object3D):void{
 root.traverse(obj=>{
  const mesh=obj as THREE.Mesh;
  if(mesh.geometry){
   mesh.geometry.dispose();
  }
  if(mesh.material){
   if(Array.isArray(mesh.material)){
    for(const mat of mesh.material)disposeMaterial(mat);
   }else{
    disposeMaterial(mesh.material);
   }
  }
 });
}

function touchLru(organId:OrganId,asset:LoadedOrganAsset):void{
 lruCache.delete(organId);
 lruCache.set(organId,asset);
 while(lruCache.size>MAX_LRU_ORGANS){
  const oldestKey=lruCache.keys().next().value;
  if(!oldestKey)break;
  const oldest=lruCache.get(oldestKey);
  lruCache.delete(oldestKey);
  if(oldest)disposeObject3D(oldest.scene);
 }
}

/**
 * Clears the in-memory 3-organ LRU cache and disposes all GPU geometries,
 * materials, and textures, as well as the cached manifest reference.
 */
export function disposeOrganAssets():void{
 for(const asset of lruCache.values()){
  disposeObject3D(asset.scene);
 }
 lruCache.clear();
 manifestCache=undefined;
 manifestInFlight=null;
}

/**
 * Reads `/anatomy/organs/manifest.json`. Gracefully returns `null` when the
 * manifest is not present yet so un-upgraded organs fall back to BodyParts3D `.bin`.
 */
export async function loadOrganManifest(signal?:AbortSignal):Promise<OrganAssetManifest|null>{
 throwIfAborted(signal);
 if(manifestCache!==undefined)return manifestCache;
 if(manifestInFlight&&!signal){
  return manifestInFlight;
 }

 const run=(async():Promise<OrganAssetManifest|null>=>{
  try{
   const res=await fetch(ORGAN_MANIFEST_URL,{signal});
   if(!res.ok){
    manifestCache=null;
    return null;
   }
   const data=(await res.json()) as Partial<OrganAssetManifest>;
   if(!data||data.schemaVersion!==1||typeof data.organs!=='object'||!data.organs){
    manifestCache=null;
    return null;
   }
   const manifest:OrganAssetManifest={
    schemaVersion:1,
    license:typeof data.license==='string'?data.license:'CC-BY-SA-4.0',
    attribution:typeof data.attribution==='string'?data.attribution:'Z-Anatomy',
    source:typeof data.source==='string'?data.source:'Z-Anatomy',
    generatedAt:typeof data.generatedAt==='string'?data.generatedAt:'',
    ...(typeof data.maxBytesPerOrgan==='number'?{maxBytesPerOrgan:data.maxBytesPerOrgan}:{}),
    organs:data.organs,
   };
   manifestCache=manifest;
   return manifest;
  }catch(err){
   if(isAbortError(err))throw err;
   manifestCache=null;
   return null;
  }finally{
   manifestInFlight=null;
  }
 })();

 if(!signal){
  manifestInFlight=run;
 }
 return run;
}

async function fetchGlbArrayBuffer(url:string,signal?:AbortSignal):Promise<ArrayBuffer>{
 throwIfAborted(signal);
 let cache:Cache|undefined;
 if(typeof caches!=='undefined'){
  try{
   cache=await caches.open(ORGAN_GLB_CACHE_NAME);
   const cached=await cache.match(url);
   if(cached){
    throwIfAborted(signal);
    return await cached.arrayBuffer();
   }
  }catch(err){
   if(isAbortError(err))throw err;
   // Cache API unavailable or restricted; fall through to network fetch.
  }
 }

 const res=await fetch(url,{signal});
 if(!res.ok){
  throw new Error(`Failed to fetch organ GLB (${res.status}): ${url}`);
 }
 if(cache){
  await cache.put(url,res.clone()).catch(()=>{});
 }
 throwIfAborted(signal);
 return await res.arrayBuffer();
}

function parseGlb(buffer:ArrayBuffer):Promise<GLTF>{
 const loader=getLoader();
 return new Promise((resolve,reject)=>{
  loader.parse(buffer,'',resolve,reject);
 });
}

/**
 * Lazily loads a Z-Anatomy `.glb` asset for `organId` using `GLTFLoader` +
 * `MeshoptDecoder`, Cache API (`dialens-organs-glb-v1`), `AbortController`
 * support, and a 3-organ LRU cache with geometry/material/texture disposal.
 *
 * Returns `null` if `/anatomy/organs/manifest.json` is absent or does not
 * list `organId`, allowing callers to fall back to BodyParts3D `.bin`.
 */
export async function loadOrganGlb(
 organId:OrganId,
 options?:{signal?:AbortSignal},
):Promise<LoadedOrganAsset|null>{
 const signal=options?.signal;
 throwIfAborted(signal);

 const cached=lruCache.get(organId);
 if(cached){
  touchLru(organId,cached);
  return cached;
 }

 const manifest=await loadOrganManifest(signal);
 const entry=manifest?.organs?.[organId];
 if(!entry||!entry.file){
  return null;
 }

 const url=entry.file.startsWith('/')?entry.file:`/anatomy/organs/${entry.file}`;
 const buffer=await fetchGlbArrayBuffer(url,signal);
 throwIfAborted(signal);

 const gltf=await parseGlb(buffer);
 const root=new THREE.Group();
 const scenes=gltf.scenes?.length?gltf.scenes:[gltf.scene];
 for(const s of scenes){
  if(s)root.add(s);
 }
 if(signal?.aborted){
  disposeObject3D(root);
  throw new DOMException('Organ asset load aborted','AbortError');
 }

 const asset:LoadedOrganAsset={
  organId,
  scene:root,
  entry,
 };
 touchLru(organId,asset);
 return asset;
}
