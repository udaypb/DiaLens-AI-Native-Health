export type Measurement = {id:string; metric:string; value:number; unit:string; date:string; low?:number; high?:number; source:string; excerpt:string};
export type HealthRecord = {id:string; name:string; date:string; kind:string; text:string; organs:string[]; measurements:Measurement[]; storage?:'opfs'|'idb'; mime?:string; size?:number; note?:string};
export const systems = [
 {id:'skeletal',name:'Skeleton',color:'#dfd8be',description:'Bones & musculoskeletal reports',count:296},
 {id:'muscular',name:'Muscles',color:'#bd7565',description:'Muscles & movement',count:402},
 {id:'cardiac',name:'Heart',color:'#b96059',description:'Circulation & cardiovascular markers',count:23},
 {id:'sensory',name:'Sensory organs',color:'#9fbac3',description:'Eyes, ears & sensory structures',count:45},
 {id:'arterial',name:'Arteries',color:'#b85147',description:'Arterial circulation',count:639},
 {id:'venous',name:'Veins',color:'#628ba6',description:'Venous circulation',count:404},
 {id:'nervous',name:'Nervous system',color:'#d7b660',description:'Brain, spine & nerves',count:139},
 {id:'respiratory',name:'Respiratory',color:'#b28588',description:'Lungs & respiratory reports',count:119},
 {id:'digestive',name:'Digestive',color:'#b9916e',description:'Liver, pancreas & digestive system',count:97},
 {id:'urinary',name:'Urinary',color:'#b37660',description:'Kidneys & urinary system',count:6},
 {id:'lymphatic',name:'Lymphatic',color:'#93a881',description:'Lymphatic structures',count:3},
 {id:'endocrine',name:'Endocrine',color:'#c99d87',description:'Hormones & endocrine markers',count:4},
 {id:'reproductive',name:'Reproductive',color:'#c3a291',description:'Reproductive structures',count:12},
 {id:'integumentary',name:'Body surface',color:'#d5b3a0',description:'Anatomical outline',count:5},
 {id:'connective',name:'Connective tissue',color:'#d1c6aa',description:'Supporting tissue',count:40},
];
export const metrics:Record<string,{name:string;unit:string;system:string;aliases:string[];about:string;typical:[number,number];wiki:string;loinc?:string}> = {
 hba1c:{name:'HbA1c',unit:'%',system:'digestive',aliases:['hba1c','hb a1c','hemoglobin a1c','haemoglobin a1c','a1c'],about:'A measure related to your average blood sugar over the past few months.',typical:[4,5.6],wiki:'Glycated hemoglobin',loinc:'4548-4'},
 glucose:{name:'Glucose',unit:'mg/dL',system:'digestive',aliases:['fasting glucose','glucose','blood sugar'],about:'Blood sugar at the time of the test. Fasting status changes its interpretation.',typical:[70,99],wiki:'Blood sugar',loinc:'2345-7'},
 ldl:{name:'LDL cholesterol',unit:'mg/dL',system:'cardiac',aliases:['ldl cholesterol','ldl-c','ldl'],about:'One of the cholesterol measurements used in cardiovascular assessment.',typical:[50,100],wiki:'Low-density lipoprotein',loinc:'13457-7'},
 hdl:{name:'HDL cholesterol',unit:'mg/dL',system:'cardiac',aliases:['hdl cholesterol','hdl-c','hdl'],about:'A cholesterol measurement interpreted alongside other risk factors.',typical:[40,80],wiki:'High-density lipoprotein',loinc:'2085-9'},
 cholesterol:{name:'Total cholesterol',unit:'mg/dL',system:'cardiac',aliases:['total cholesterol'],about:'Total cholesterol combines several types of cholesterol in the blood.',typical:[120,200],wiki:'Cholesterol',loinc:'2093-3'},
 triglycerides:{name:'Triglycerides',unit:'mg/dL',system:'cardiac',aliases:['triglycerides','triglyceride'],about:'A blood fat measurement that can vary with meals and fasting.',typical:[40,150],wiki:'Triglyceride',loinc:'2571-8'},
 alt:{name:'ALT',unit:'U/L',system:'digestive',aliases:['alanine aminotransferase','sgpt','alt'],about:'An enzyme measured as part of liver assessment; this value alone does not diagnose liver disease.',typical:[7,40],wiki:'Alanine transaminase',loinc:'1742-6'},
 ast:{name:'AST',unit:'U/L',system:'digestive',aliases:['aspartate aminotransferase','sgot','ast'],about:'An enzyme found in liver, muscle and other tissues.',typical:[10,40],wiki:'Aspartate transaminase',loinc:'1920-8'},
 creatinine:{name:'Creatinine',unit:'mg/dL',system:'urinary',aliases:['serum creatinine','creatinine'],about:'A blood measurement used with other information to assess kidney filtration.',typical:[0.6,1.3],wiki:'Creatinine',loinc:'2160-0'},
 egfr:{name:'eGFR',unit:'mL/min/1.73m²',system:'urinary',aliases:['egfr'],about:'An estimate of kidney filtration. Age, calculation method and context matter.',typical:[90,120],wiki:'Glomerular filtration rate',loinc:'33914-3'},
 hemoglobin:{name:'Hemoglobin',unit:'g/dL',system:'cardiac',aliases:['hemoglobin','haemoglobin','hgb'],about:'The oxygen-carrying protein in red blood cells.',typical:[13,17],wiki:'Hemoglobin',loinc:'718-7'},
 tsh:{name:'TSH',unit:'mIU/L',system:'endocrine',aliases:['thyroid stimulating hormone','tsh'],about:'A hormone used to assess thyroid function alongside clinical context.',typical:[0.4,4],wiki:'Thyroid-stimulating hormone',loinc:'3016-3'},
 vitaminD:{name:'Vitamin D',unit:'ng/mL',system:'skeletal',aliases:['25-oh vitamin d','vitamin d','25 hydroxy vitamin d'],about:'A vitamin measurement related to bone and mineral metabolism.',typical:[30,50],wiki:'Vitamin D',loinc:'1989-3'},
 bmi:{name:'BMI',unit:'kg/m²',system:'integumentary',aliases:['body mass index','bmi'],about:'A weight-to-height index. It does not directly measure body composition.',typical:[18.5,24.9],wiki:'Body mass index',loinc:'39156-5'},
 systolicBp:{name:'Systolic blood pressure',unit:'mmHg',system:'cardiac',aliases:['systolic blood pressure','systolic bp','sbp','systolic'],about:'The top blood pressure number, measuring pressure in the arteries when the heart contracts.',typical:[90,120],wiki:'Blood pressure',loinc:'8480-6'},
 diastolicBp:{name:'Diastolic blood pressure',unit:'mmHg',system:'cardiac',aliases:['diastolic blood pressure','diastolic bp','dbp','diastolic'],about:'The bottom blood pressure number, measuring pressure in the arteries between heartbeats.',typical:[60,80],wiki:'Blood pressure',loinc:'8462-4'},
 restingHr:{name:'Resting heart rate',unit:'bpm',system:'cardiac',aliases:['resting heart rate','resting hr','heart rate','pulse','rhr'],about:'Heartbeats per minute while at rest. Fitness, sleep, stress and medications can shift it.',typical:[60,100],wiki:'Heart rate',loinc:'8867-4'},
 spo2:{name:'Oxygen saturation (SpO2)',unit:'%',system:'respiratory',aliases:['oxygen saturation','blood oxygen','spo2','o2 sat'],about:'An estimate of how much oxygen-carrying hemoglobin is saturated in arterial blood.',typical:[95,100],wiki:'Pulse oximetry',loinc:'59408-5'},
 ferritin:{name:'Ferritin',unit:'ng/mL',system:'cardiac',aliases:['serum ferritin','ferritin'],about:'A blood protein that reflects stored iron levels. Inflammation can also raise ferritin.',typical:[30,300],wiki:'Ferritin',loinc:'2276-4'},
 crp:{name:'C-reactive protein (CRP)',unit:'mg/L',system:'cardiac',aliases:['c-reactive protein','hs-crp','hscrp','crp'],about:'A general blood marker of inflammation that can rise with infection, injury or other conditions.',typical:[0,3],wiki:'C-reactive protein',loinc:'1988-5'},
 uricAcid:{name:'Uric acid',unit:'mg/dL',system:'urinary',aliases:['uric acid','urate','serum uric acid'],about:'A breakdown product of purines filtered mainly by the kidneys.',typical:[3.4,7.0],wiki:'Uric acid',loinc:'3084-1'},
 bilirubin:{name:'Total bilirubin',unit:'mg/dL',system:'digestive',aliases:['total bilirubin','bilirubin','tbil'],about:'A yellow pigment formed when red blood cells break down, processed by the liver and bile.',typical:[0.2,1.2],wiki:'Bilirubin',loinc:'1975-2'},
};
export const BUILTIN_METRICS:Record<string,{name:string;unit:string;system:string;aliases:string[];about:string;typical:[number,number];wiki:string;loinc?:string}> = {
 ...metrics,
};

let disabledMetricIds=new Set<string>();

export function syncBiomarkerCatalog(catalog?:{
 overrides?:Record<string,{enabled?:boolean;aliases?:string[];typical?:[number,number]}>;
 custom?:Record<string,{id:string;name:string;unit:string;system:string;aliases:string[];typical?:[number,number];about:string}>;
}):void{
 for(const key of Object.keys(metrics)){
  if(!BUILTIN_METRICS[key])delete metrics[key];
 }
 for(const [id,def] of Object.entries(BUILTIN_METRICS)){
  metrics[id]={...def,aliases:[...def.aliases],typical:[def.typical[0],def.typical[1]]};
 }
 disabledMetricIds=new Set<string>();
 if(!catalog)return;
 for(const [id,ov] of Object.entries(catalog.overrides||{})){
  if(ov.enabled===false)disabledMetricIds.add(id);
  const target=metrics[id];
  if(!target)continue;
  if(ov.aliases?.length)target.aliases=[...ov.aliases];
  if(ov.typical)target.typical=[ov.typical[0],ov.typical[1]];
 }
 for(const [id,c] of Object.entries(catalog.custom||{})){
  if(catalog.overrides?.[id]?.enabled===false)disabledMetricIds.add(id);
  metrics[id]={
   name:c.name,
   unit:c.unit,
   system:c.system,
   aliases:c.aliases.length?c.aliases:[c.name.toLowerCase()],
   about:c.about,
   typical:c.typical??[0,0],
   wiki:c.name,
  };
 }
}

export function isMetricExtractionEnabled(id:string):boolean{
 return !disabledMetricIds.has(id);
}

export function inferOrgans(text:string) { const s=new Set<string>(); const rules:Record<string,RegExp>={cardiac:/\b(heart|cardiac|cholesterol|troponin|ecg|echocardiogram)\b/i,respiratory:/\b(lung|lungs|chest|pulmonary|respiratory|spirometry)\b/i,digestive:/\b(liver|hepatic|pancreas|abdomen|abdominal|stomach|bowel)\b/i,urinary:/\b(kidney|renal|urinary|creatinine|egfr)\b/i,nervous:/\b(brain|headache|neurolog|spine|spinal)\b/i,endocrine:/\b(thyroid|tsh|hormone)\b/i,skeletal:/\b(bone|fracture|knee|shoulder|joint|hip|back pain)\b/i}; for(const [id,re] of Object.entries(rules))if(re.test(text))s.add(id);return [...s]; }
export function validDate(s:string) { return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s; }
export function parseText(text:string,source:string,date:string):Measurement[]{
 const out:Measurement[]=[];
 let observedDate=date;
 for(const rawLine of text.split(/[\r\n]+/)) {
  const line=rawLine.replace(/"/g,'').replace(/[,;\t]+/g,' ');const detected=line.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];if(detected&&validDate(detected))observedDate=detected;
  const candidates=Object.entries(metrics).filter(([metric])=>!disabledMetricIds.has(metric)).flatMap(([metric,m])=>m.aliases.map(alias=>({metric,m,alias}))).sort((a,b)=>b.alias.length-a.alias.length);
  for(const {metric,m,alias} of candidates){
   const re=new RegExp('(?:^|[^a-z])'+alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b\\s*[:=,;]?\\s*(?:\\([^)]*\\)\\s*)?([<>≤≥]?)\\s*(-?\\d+(?:\\.\\d+)?)\\s*([a-zA-Zµμ%][a-zA-Z0-9µμ%/².^-]*(?:\\/1\\.73m[²2])?)?','i');
   const hit=line.match(re); if(!hit)continue;
   // Inequalities are not exact numeric observations; keep only in source text.
   if(hit[1])break;
   const value=Number(hit[2]);if(!Number.isFinite(value))break;
   let unit=hit[3]||'';if(/^(reference|range|normal|high|low|h|l)$/i.test(unit))unit='';
   const range=line.slice((hit.index||0)+hit[0].length).match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/);
   out.push({id:`candidate-${out.length}`,metric,value,unit,date:observedDate,source,excerpt:rawLine.trim(),...(range?{low:Number(range[1]),high:Number(range[2])}:{})});break;
  }
 }
 return out;
}
export function normalized(m:Measurement):Measurement { const u=m.unit.toLowerCase().replace(/\s/g,'');let factor=1;
 if(u==='mmol/l'&&m.metric==='glucose')factor=18.0182;
 if(u==='mmol/l'&&['ldl','hdl','cholesterol'].includes(m.metric))factor=38.67;
 if(u==='mmol/l'&&m.metric==='triglycerides')factor=88.57;
 if(['µmol/l','μmol/l','umol/l'].includes(u)&&m.metric==='creatinine')factor=1/88.4;
 if(['µmol/l','μmol/l','umol/l'].includes(u)&&m.metric==='uricAcid')factor=1/59.48;
 if(['µmol/l','μmol/l','umol/l'].includes(u)&&m.metric==='bilirubin')factor=1/17.1;
 return {...m,value:m.value*factor,low:m.low===undefined?undefined:m.low*factor,high:m.high===undefined?undefined:m.high*factor,unit:factor===1?(m.unit.trim()!==''?(metrics[m.metric]?.unit||m.unit):m.unit):metrics[m.metric].unit};
}
export function demoRecords():HealthRecord[]{return ['2025-09-12','2025-12-10','2026-03-14','2026-06-12','2026-09-08'].map((date,i)=>({id:`demo-${i}`,name:i===4?'Annual wellness panel':'Follow-up blood panel',date,kind:'Lab report',text:'Illustrative sample data, not a real patient.',organs:['cardiac','digestive','urinary','skeletal'],measurements:[['hba1c',[6.1,5.9,5.8,5.6,5.5],4,5.6],['ldl',[142,136,124,116,108],0,100],['hdl',[44,46,48,51,54],40,80],['glucose',[113,108,103,99,96],70,99],['alt',[34,31,29,27,25],7,40],['creatinine',[.96,.94,.98,.93,.92],.6,1.3],['bmi',[31.2,29.4,27.6,25.9,24.3],18.5,24.9],['vitaminD',[22,26,29,33,36],30,50]].map(([metric,values,low,high])=>({id:`demo-${metric}-${i}`,metric:metric as string,value:(values as number[])[i],unit:metrics[metric as string].unit,date,low:low as number,high:high as number,source:'Illustrative sample report',excerpt:'Demo values and ranges only.'}))}));}
