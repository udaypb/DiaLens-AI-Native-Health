#!/usr/bin/env node
/**
 * Standard DiaLens organ asset pipeline:
 * Downloads open-source CC-BY 4.0 anatomical 3D models from the NIH HuBMAP
 * Human Reference Atlas (ccf-3d-reference-object-library), merges multi-part
 * structures per organ while preserving all sub-structure mesh names, and
 * optimizes with gltf-transform (simplify + meshopt) under the 1.5 MiB budget.
 */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR=path.resolve(__dirname,'..');
const ORGANS_DIR=path.join(ROOT_DIR,'web','public','anatomy','organs');
const BASE_URL='https://raw.githubusercontent.com/hubmapconsortium/ccf-3d-reference-object-library/main/';
const MAX_BYTES=1572864;

const ORGAN_RECIPES={
 brain:{
  files:['VH_Male/v1.2/Allen_M_Brain.glb'],
  simplifyRatio:0.25,
 },
 bladder:{
  files:[
   'VH_Male/v1.2/VH_M_Urinary_Bladder.glb',
   'VH_Male/v1.2/VH_M_Ureter_L.glb',
   'VH_Male/v1.2/VH_M_Ureter_R.glb',
   'VH_Male/v1.2/VH_M_Urethra.glb',
  ],
  simplifyRatio:0.7,
 },
 kidneys:{
  files:[
   'VH_Male/v1.2/VH_M_Kidney_L.glb',
   'VH_Male/v1.2/VH_M_Kidney_R.glb',
   'VH_Male/v1.2/VH_M_Blood_Vasculature_Kidney.glb',
  ],
  simplifyRatio:0.42,
 },
 liver:{
  files:[
   'VH_Male/v1.2/VH_M_Liver.glb',
   'VH_Male/v1.2/VH_M_Biliary_Tree.glb',
   'VH_Male/v1.2/VH_M_Gallbladder.glb',
   'VH_Male/v1.2/VH_M_Blood_Vasculature_Liver.glb',
  ],
  simplifyRatio:0.6,
 },
 lungs:{
  files:[
   'VH_Male/v1.2/VH_M_Lung.glb',
   'VH_Male/v1.4/3d-vh-m-trachea.glb',
   'VH_Male/v1.4/3d-vh-m-main-bronchus.glb',
   'VH_Male/v1.4/3d-vh-m-larynx.glb',
  ],
  simplifyRatio:0.22,
 },
 pancreas:{
  files:[
   'VH_Male/v1.2/VH_M_Pancreas.glb',
   'VH_Female/v1.1/VH_F_Ducts_of_Pancreas.glb',
  ],
  simplifyRatio:1,
 },
 intestines:{
  files:[
   'VH_Male/v1.2/VH_M_Small_Intestine.glb',
   'VH_Male/v1.2/SBU_M_Intestine_Large.glb',
  ],
  simplifyRatio:0.8,
 },
 eyes:{
  files:[
   'VH_Male/v1.2/VH_M_Eye_L.glb',
   'VH_Male/v1.2/VH_M_Eye_R.glb',
   'VH_Male/v1.2/VH_M_Muscles_Eye_L.glb',
   'VH_Male/v1.2/VH_M_Muscles_Eye_R.glb',
   'VH_Male/v1.2/VH_M_Nerves_Eye_L.glb',
   'VH_Male/v1.2/VH_M_Nerves_Eye_R.glb',
  ],
  simplifyRatio:0.12,
 },
};

function runGltfTransform(args){
 execFileSync('npx',['--yes','@gltf-transform/cli',...args],{stdio:'pipe'});
}

async function downloadFile(urlPath,destPath){
 const url=BASE_URL+urlPath.split('/').map(encodeURIComponent).join('/');
 const res=await fetch(url);
 if(!res.ok)throw new Error(`HTTP ${res.status} fetching ${url}`);
 const buf=Buffer.from(await res.arrayBuffer());
 await fs.writeFile(destPath,buf);
}

async function buildOrgan(organId,recipe,workDir){
 const organDir=path.join(workDir,organId);
 await fs.mkdir(organDir,{recursive:true});
 const localFiles=[];
 for(let i=0;i<recipe.files.length;i++){
  const f=path.join(organDir,`part_${i}.glb`);
  await downloadFile(recipe.files[i],f);
  localFiles.push(f);
 }

 const mergedPath=path.join(organDir,'merged.glb');
 if(localFiles.length===1){
  await fs.copyFile(localFiles[0],mergedPath);
 }else{
  runGltfTransform(['merge',...localFiles,mergedPath]);
 }

 let ratio=recipe.simplifyRatio;
 const outPath=path.join(ORGANS_DIR,`${organId}.glb`);

 for(let attempt=0;attempt<3;attempt++){
  const simpPath=path.join(organDir,`simp_${attempt}.glb`);
  if(ratio<1){
   runGltfTransform(['simplify',mergedPath,simpPath,'--ratio',String(ratio),'--error','0.02']);
  }else{
   await fs.copyFile(mergedPath,simpPath);
  }
  runGltfTransform(['meshopt',simpPath,outPath]);
  const stat=await fs.stat(outPath);
  if(stat.size<=MAX_BYTES){
   console.log(`✓ ${organId}.glb (${(stat.size/1024).toFixed(0)} KB, ratio=${ratio})`);
   return;
  }
  ratio=Number((ratio*0.55).toFixed(2));
 }
 throw new Error(`${organId}.glb still exceeded ${MAX_BYTES} bytes after simplification.`);
}

async function main(){
 await fs.mkdir(ORGANS_DIR,{recursive:true});
 const only=new Set(process.argv.slice(2).filter(a=>!a.startsWith('-')));
 const workDir=await fs.mkdtemp(path.join(os.tmpdir(),'dialens-hubmap-'));
 try{
  const targets=Object.entries(ORGAN_RECIPES).filter(([id])=>!only.size||only.has(id));
  for(const [organId,recipe] of targets){
   await buildOrgan(organId,recipe,workDir);
  }
  execFileSync('node',[path.join(__dirname,'prepare-organs-glb.mjs')],{stdio:'inherit'});
 }finally{
  await fs.rm(workDir,{recursive:true,force:true});
 }
}

main().catch(err=>{
 console.error(err instanceof Error?err.message:err);
 process.exit(1);
});
