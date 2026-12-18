import {metrics} from './health.ts';

export type ReferenceSex='male'|'female';

export interface UserProfile{
 schemaVersion:1;
 id:string;
 birthYear:number;
 birthMonth?:number;
 referenceSex:ReferenceSex;
 heightCm?:number;
 weightKg?:number;
 createdAt:string;
 updatedAt:string;
}

export function defaultProfile(referenceSex:ReferenceSex='male',now:Date=new Date()):UserProfile{
 const iso=now.toISOString();
 return {
  schemaVersion:1,
  id:'default',
  birthYear:now.getUTCFullYear()-30,
  referenceSex,
  createdAt:iso,
  updatedAt:iso,
 };
}

/** Computes whole-year age at a YYYY-MM-DD (or ISO) observation date. */
export function ageAtDate(profile:Pick<UserProfile,'birthYear'|'birthMonth'>,dateStr:string):number{
 const match=dateStr.match(/^(\d{4})(?:-(\d{2}))?/);
 if(!match)return Math.max(0,new Date().getUTCFullYear()-profile.birthYear);
 const year=Number(match[1]);
 const month=match[2]?Number(match[2]):6;
 const birthMonth=profile.birthMonth??6;
 let age=year-profile.birthYear;
 if(month<birthMonth)age-=1;
 return Math.max(0,Math.min(120,age));
}

export interface ReferenceBand{
 low:number;
 high:number;
 origin:'age_reference'|'general';
}

/**
 * Educational reference bands adjusted for user age and reference sex where
 * standard adult reference intervals differ. Never a personalized clinical target.
 */
export function ageReferenceBand(metric:string,age?:number,sex?:ReferenceSex):ReferenceBand{
 const base=metrics[metric];
 if(!base)return {low:0,high:1,origin:'general'};
 const [genLow,genHigh]=base.typical;
 if(age!==undefined&&age<18)return {low:genLow,high:genHigh,origin:'general'};

 if(metric==='hemoglobin'&&sex){
  return sex==='female'
   ?{low:12.0,high:15.5,origin:'age_reference'}
   :{low:13.5,high:17.5,origin:'age_reference'};
 }
 if(metric==='creatinine'&&sex){
  return sex==='female'
   ?{low:0.5,high:1.1,origin:'age_reference'}
   :{low:0.7,high:1.3,origin:'age_reference'};
 }
 if(metric==='ferritin'&&sex){
  return sex==='female'
   ?{low:15,high:150,origin:'age_reference'}
   :{low:30,high:300,origin:'age_reference'};
 }
 if(metric==='uricAcid'&&sex){
  return sex==='female'
   ?{low:2.4,high:6.0,origin:'age_reference'}
   :{low:3.4,high:7.0,origin:'age_reference'};
 }
 if(metric==='egfr'&&age!==undefined){
  if(age>=70)return sex==='female'
   ?{low:58,high:93,origin:'age_reference'}
   :{low:60,high:95,origin:'age_reference'};
  if(age>=50)return sex==='female'?{low:72,high:112,origin:'age_reference'}:{low:75,high:115,origin:'age_reference'};
  return sex==='female'?{low:85,high:118,origin:'age_reference'}:{low:90,high:120,origin:'age_reference'};
 }
 if(metric==='tsh'&&age!==undefined&&age>=65){
  return {low:0.5,high:6.5,origin:'age_reference'};
 }
 return {low:genLow,high:genHigh,origin:'general'};
}

export interface BmiForAgeSummary{
 bmi:number|null;
 source:'profile'|'record'|'none';
 category:string;
 status:'good'|'watch'|'attention'|'unknown';
 ageBand:[number,number];
 ageNote:string;
}

/** Computes BMI and age-aware general reference context from profile height/weight (or a fallback BMI measurement). */
export function computeBmiForAge(
 profile:Pick<UserProfile,'birthYear'|'birthMonth'|'referenceSex'|'heightCm'|'weightKg'>,
 age?:number,
 fallbackBmi?:number,
):BmiForAgeSummary{
 const effectiveAge=age??ageAtDate(profile,new Date().toISOString().slice(0,10));
 let bmi:number|null=null;
 let source:'profile'|'record'|'none'='none';
 if(profile.heightCm&&profile.weightKg&&profile.heightCm>0&&profile.weightKg>0){
  const hm=profile.heightCm/100;
  bmi=Math.round((profile.weightKg/(hm*hm))*10)/10;
  source='profile';
 }else if(fallbackBmi!==undefined&&Number.isFinite(fallbackBmi)&&fallbackBmi>0){
  bmi=Math.round(fallbackBmi*10)/10;
  source='record';
 }

 const ageBand:[number,number]=effectiveAge>=65?[22,27]:[18.5,24.9];
 const ageNote=effectiveAge<20
  ?'Under 20: BMI uses age- and sex-specific growth percentiles rather than fixed adult cutoffs.'
  :effectiveAge>=65
   ?'Age 65+: general reference context often centers around 22–27 kg/m² alongside muscle preservation.'
   :'Adult 20–64 general reference range: 18.5–24.9 kg/m².';

 if(bmi===null){
  return{bmi:null,source:'none',category:'Add height & weight',status:'unknown',ageBand,ageNote};
 }

 if(effectiveAge<20){
  return{bmi,source,category:'Percentile-based for age',status:'unknown',ageBand,ageNote};
 }

 const [lo,hi]=ageBand;
 if(bmi<lo){
  return{bmi,source,category:'Below reference',status:'watch',ageBand,ageNote};
 }
 if(bmi<=hi){
  return{bmi,source,category:'Within reference',status:'good',ageBand,ageNote};
 }
 if(bmi<30){
  return{bmi,source,category:'Above reference',status:'watch',ageBand,ageNote};
 }
 return{bmi,source,category:'Elevated',status:'attention',ageBand,ageNote};
}
