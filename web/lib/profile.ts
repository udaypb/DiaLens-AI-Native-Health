import {metrics} from './health.ts';

export type ReferenceSex='male'|'female';

export interface UserProfile{
 schemaVersion:1;
 id:string;
 birthYear:number;
 birthMonth?:number;
 referenceSex:ReferenceSex;
 heightCm?:number;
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
