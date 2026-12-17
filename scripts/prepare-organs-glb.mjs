#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const MAX_ORGAN_BYTES=1572864; // 1.5 MiB strict budget per organ GLB
const GLB_MAGIC=0x46546c67; // 'glTF' in little-endian
const GLB_CHUNK_JSON=0x4e4f534a; // 'JSON'
const GLB_CHUNK_BIN=0x004e4942; // 'BIN\0'
const VALID_ORGAN_IDS=new Set([
 'heart',
 'lungs',
 'brain',
 'liver',
 'pancreas',
 'stomach',
 'intestines',
 'kidneys',
 'bladder',
 'glands',
 'eyes',
 'bones',
 'muscles',
]);

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ORGANS_DIR=path.resolve(__dirname,'..','web','public','anatomy','organs');

function parseArgs(argv){
 const opts={
  dir:DEFAULT_ORGANS_DIR,
  dryRun:false,
  allowUnknown:false,
  help:false,
 };
 for(let i=0;i<argv.length;i++){
  const arg=argv[i];
  if(arg==='--help'||arg==='-h')opts.help=true;
  else if(arg==='--dry-run')opts.dryRun=true;
  else if(arg==='--allow-unknown')opts.allowUnknown=true;
  else if(arg==='--dir'&&argv[i+1])opts.dir=path.resolve(argv[++i]);
  else if(arg.startsWith('--dir='))opts.dir=path.resolve(arg.slice(6));
  else throw new Error(`Unknown argument: ${arg}`);
 }
 return opts;
}

function validateGlbBuffer(buf,filename){
 if(buf.length<20){
  throw new Error(`${filename}: file too small (${buf.length} bytes) to be a valid glTF 2.0 GLB.`);
 }
 const magic=buf.readUInt32LE(0);
 const version=buf.readUInt32LE(4);
 const declaredLength=buf.readUInt32LE(8);
 if(magic!==GLB_MAGIC){
  throw new Error(`${filename}: invalid GLB magic header (expected 0x46546c67).`);
 }
 if(version!==2){
  throw new Error(`${filename}: unsupported GLB version ${version} (expected 2).`);
 }
 if(declaredLength!==buf.length){
  throw new Error(`${filename}: GLB header length (${declaredLength}) does not match file size (${buf.length}).`);
 }
 // Khronos glTF 2.0 spec: Chunk 0 must be JSON, 4-byte aligned, with asset.version === "2.0"
 const jsonLen=buf.readUInt32LE(12);
 const jsonType=buf.readUInt32LE(16);
 if(jsonType!==GLB_CHUNK_JSON){
  throw new Error(`${filename}: chunk 0 must be JSON (0x4e4f534a).`);
 }
 if(jsonLen%4!==0||20+jsonLen>buf.length){
  throw new Error(`${filename}: invalid JSON chunk length (${jsonLen}).`);
 }
 let gltf;
 try{
  gltf=JSON.parse(buf.subarray(20,20+jsonLen).toString('utf8'));
 }catch{
  throw new Error(`${filename}: chunk 0 is not valid UTF-8 JSON.`);
 }
 if(!gltf?.asset||typeof gltf.asset.version!=='string'||!gltf.asset.version.startsWith('2.')){
  throw new Error(`${filename}: glTF asset.version must be 2.x per Khronos glTF 2.0 spec.`);
 }
 let offset=20+jsonLen;
 while(offset<buf.length){
  if(offset+8>buf.length)throw new Error(`${filename}: truncated glTF chunk header at ${offset}.`);
  const chunkLen=buf.readUInt32LE(offset);
  const chunkType=buf.readUInt32LE(offset+4);
  if(chunkLen%4!==0||offset+8+chunkLen>buf.length){
   throw new Error(`${filename}: invalid chunk length (${chunkLen}) at offset ${offset}.`);
  }
  if(chunkType!==GLB_CHUNK_BIN&&chunkType!==GLB_CHUNK_JSON){
   // Unknown extension chunks are allowed by glTF 2.0 spec as long as 4-byte aligned.
  }
  offset+=8+chunkLen;
 }
}

async function main(){
 const opts=parseArgs(process.argv.slice(2));
 if(opts.help){
  console.log(`Usage: node scripts/prepare-organs-glb.mjs [options]

Validates .glb files in web/public/anatomy/organs/, enforces the < 1.5 MB
(${MAX_ORGAN_BYTES} bytes) per-organ budget, computes sha256 digests, and writes
manifest.json with CC-BY-SA-4.0 Z-Anatomy attribution.

Options:
  --dir <path>       Target organs directory (default: web/public/anatomy/organs)
  --dry-run          Validate and print summary without writing manifest.json
  --allow-unknown    Allow .glb filenames outside the 13 DiaLens organ IDs
  -h, --help         Show this help message`);
  return;
 }

 await fs.mkdir(opts.dir,{recursive:true});
 const entries=await fs.readdir(opts.dir,{withFileTypes:true});
 const glbFiles=entries
  .filter(e=>e.isFile()&&e.name.toLowerCase().endsWith('.glb'))
  .map(e=>e.name)
  .sort();

 const errors=[];
 const organs={};

 for(const file of glbFiles){
  const organId=path.basename(file,path.extname(file));
  if(!opts.allowUnknown&&!VALID_ORGAN_IDS.has(organId)){
   errors.push(`${file}: "${organId}" is not one of the 13 DiaLens organ IDs.`);
   continue;
  }

  const fullPath=path.join(opts.dir,file);
  const buf=await fs.readFile(fullPath);

  try{
   validateGlbBuffer(buf,file);
  }catch(err){
   errors.push(err instanceof Error?err.message:String(err));
   continue;
  }

  if(buf.length>=MAX_ORGAN_BYTES){
   errors.push(`${file}: ${buf.length} bytes exceeds the < ${MAX_ORGAN_BYTES} byte (1.5 MiB) per-organ budget.`);
   continue;
  }

  const sha256=crypto.createHash('sha256').update(buf).digest('hex');
  organs[organId]={
   file,
   bytes:buf.length,
   sha256,
  };
 }

 if(errors.length>0){
  for(const err of errors)console.error(`ERROR: ${err}`);
  process.exitCode=1;
  return;
 }

 const manifest={
  schemaVersion:1,
  license:'CC-BY-4.0 / CC-BY-SA-4.0',
  attribution:'NIH HuBMAP Human Reference Atlas (CC-BY-4.0) & Z-Anatomy (CC-BY-SA-4.0)',
  source:'HuBMAP HRA & Z-Anatomy',
  generatedAt:new Date().toISOString(),
  maxBytesPerOrgan:MAX_ORGAN_BYTES,
  organs,
 };

 const manifestPath=path.join(opts.dir,'manifest.json');
 if(!opts.dryRun){
  await fs.writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n','utf8');
 }

 const count=Object.keys(organs).length;
 console.log(
  `${opts.dryRun?'[dry-run] ':''}Validated ${count} organ GLB file(s) in ${opts.dir}`+
   (opts.dryRun?'':` -> ${manifestPath}`),
 );
}

main().catch(err=>{
 console.error(err instanceof Error?err.message:String(err));
 process.exitCode=1;
});
