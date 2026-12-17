import {metrics,normalized,systems,type Measurement} from './health.ts';

export type OrganStatus='good'|'watch'|'attention'|'unknown';
export type OrganId='heart'|'lungs'|'brain'|'liver'|'pancreas'|'stomach'|'intestines'|'kidneys'|'bladder'|'glands'|'eyes'|'bones'|'muscles';
export type Organ={id:OrganId;name:string;system:string;description:string;match:RegExp};

export const organs:Organ[]=[
 {id:'heart',name:'Heart',system:'cardiac',description:'Chambers, valves, walls and coronary vessels of the heart.',match:/cusp|leaflet|valve|wall of|cavity of (left|right)|coronary artery|cardiac vein/i},
 {id:'lungs',name:'Lungs & airways',system:'respiratory',description:'Trachea, bronchi, airway trees and pulmonary vessels.',match:/bronch|trachea|pulmonary/i},
 {id:'brain',name:'Brain',system:'nervous',description:'Cerebrum, cerebellum, brainstem and deep nuclei.',match:/gyrus|cerebell|midbrain|pons|medulla oblongata|thalamus|hippocampus|amygdala|caudate nucleus|putamen|globus pallidus|corpus callosum|fornix of forebrain|hypothalamus|mammillary|colliculus|optic chiasm|optic tract|lateral ventricle|third ventricle|fourth ventricle|interventricular foramen|septum of telencephalon|insula|internal capsule|white matter|fusiform|parahippocampal|habenula|commissure|geniculate|stria|peduncle|interpeduncular|lamina terminalis|tuber cinereum|cerebral aqueduct|cerebral artery|communicating artery|choroidal artery|cerebellar artery|cerebral vein|basal vein/i},
 {id:'liver',name:'Liver & gallbladder',system:'digestive',description:'Liver lobes, bile ducts, gallbladder and hepatic vessels.',match:/liver|hepatic|hepatovenous|gallbladder|cystic duct|portal vein/i},
 {id:'pancreas',name:'Pancreas',system:'digestive',description:'Insulin-producing organ behind the stomach, with its feeding vessels.',match:/pancreas|splenic/i},
 {id:'stomach',name:'Stomach',system:'digestive',description:'The stomach, its outlet and gastric vessels.',match:/stomach|gastric/i},
 {id:'intestines',name:'Intestines',system:'digestive',description:'Small bowel, colon, rectum and their mesenteric vessels.',match:/colon|ileum|jejunum|duodenum|appendix|rectum|ileocecal|taenia|mesentery|mesoappendix|colic|ileal|mesenteric/i},
 {id:'kidneys',name:'Kidneys',system:'urinary',description:'Paired filters and their renal vessels.',match:/kidney|\brenal/i},
 {id:'bladder',name:'Bladder & urinary tract',system:'urinary',description:'Ureters, bladder and urethra.',match:/bladder|ureter|urethra/i},
 {id:'glands',name:'Endocrine glands',system:'endocrine',description:'Pituitary, pineal, adrenal and thymus glands with their vessels.',match:/pineal|pituitary|adrenal|suprarenal|thymus/i},
 {id:'eyes',name:'Eyes',system:'sensory',description:'Eyeballs, lenses, retinas, optic nerves and tear system.',match:/eyeball|cornea|corona ciliaris|iris|\blens\b|retina\b|retinal|sclera|vitreous body|lacrimal|tarsal plate|tendinous ring|choroid|optic nerve|ophthalmic/i},
 {id:'bones',name:'Bones & joints',system:'skeletal',description:'Spine, pelvis, ribs and the long bones of the limbs.',match:/vertebr|intervertebral|femur|tibia|fibula|hip bone|sacrum|humerus|radius|ulna|patella|clavicle|scapula|sternum|\brib\b|ribs|costal cartilage/i},
 {id:'muscles',name:'Postural muscles',system:'muscular',description:'Core, back and limb muscles that hold you upright.',match:/abdominis|spinalis|semispinalis|gluteus|femoris|gastrocnemius|soleus|biceps|triceps|deltoid|pectoralis|latissimus|trapezius|vastus|quadratus|obliqu|tibialis|adductor|gracilis|sartorius|hamstring|erector/i},
];

export const biomarkerOrgans:Record<string,OrganId[]>={
 hba1c:['pancreas','heart','kidneys','eyes','brain'],
 glucose:['pancreas','brain'],
 ldl:['heart'],
 hdl:['heart'],
 cholesterol:['heart','liver'],
 triglycerides:['heart','liver'],
 alt:['liver'],
 ast:['liver','muscles'],
 creatinine:['kidneys','muscles'],
 egfr:['kidneys'],
 hemoglobin:['bones','heart'],
 tsh:['glands'],
 vitaminD:['bones','muscles'],
 bmi:['heart','bones','muscles'],
 systolicBp:['heart','kidneys','brain','eyes'],
 diastolicBp:['heart','kidneys','brain'],
 restingHr:['heart','lungs'],
 spo2:['lungs','heart','brain'],
 ferritin:['liver','bones','heart','stomach','intestines'],
 crp:['heart','lungs','intestines','bones','muscles','stomach'],
 uricAcid:['kidneys','bones','bladder'],
 bilirubin:['liver','intestines'],
};

export const organBiomarkers:Record<string,string[]>=Object.fromEntries(organs.map(o=>[o.id,Object.entries(biomarkerOrgans).filter(([,list])=>list.includes(o.id)).map(([metric])=>metric)]));

const BUILTIN_BIOMARKER_ORGANS:Record<string,OrganId[]>={...biomarkerOrgans};

export function syncCustomBiomarkerOrgans(custom:Record<string,{organs:OrganId[]}>):void{
 for(const key of Object.keys(biomarkerOrgans)){
  if(!BUILTIN_BIOMARKER_ORGANS[key])delete biomarkerOrgans[key];
 }
 for(const [id,list] of Object.entries(BUILTIN_BIOMARKER_ORGANS)){
  biomarkerOrgans[id]=[...list];
 }
 for(const [id,c] of Object.entries(custom)){
  biomarkerOrgans[id]=[...c.organs];
 }
 for(const o of organs){
  organBiomarkers[o.id]=Object.entries(biomarkerOrgans)
   .filter(([,list])=>list.includes(o.id))
   .map(([metric])=>metric);
 }
}

export function organById(id:string):Organ|undefined{return organs.find(o=>o.id===id)}
export function systemsForMetric(metric:string):string[]{return [...new Set([metrics[metric]?.system,...(biomarkerOrgans[metric]||[]).map(o=>organById(o)?.system)])].filter((s):s is string=>!!s)}

export type RangeOrigin='report'|'age_reference'|'general'|'none';
export type Signal={metric:string;value:number;unit:string;date:string;status:OrganStatus;low?:number;high?:number;rangeOrigin:RangeOrigin;source:string};
export type Tone={status:OrganStatus;score?:number};
export type OrganState={organ:OrganId;status:OrganStatus;score?:number;signals:Signal[]};

export const statusColor:Record<OrganStatus,string>={good:'#5e9c86',watch:'#c2a25a',attention:'#b3705d',unknown:'#9fb0b8'};
export const statusLabel:Record<OrganStatus,string>={good:'In typical range',watch:'Borderline outside',attention:'Outside typical band',unknown:'No signal yet'};

const HIGHER_IS_GOOD=new Set(['hdl','spo2','egfr']);

export function rangeStatus(value:number,low:number,high:number,metric?:string):'good'|'watch'|'attention'{
 const width=high-low||1;
 if(metric&&HIGHER_IS_GOOD.has(metric)){
  if(value>=low)return 'good';
  const distance=low-value;
  return distance<=width*.15?'watch':'attention';
 }
 if(value>=low&&value<=high)return 'good';
 const distance=value<low?low-value:value-high;
 return distance<=width*.15?'watch':'attention';
}
function healthiness(value:number,low:number,high:number,metric?:string):number{
 const width=high-low||1;
 if(metric&&HIGHER_IS_GOOD.has(metric)){
  if(value>=low)return 1;
  const distance=low-value;
  return Math.max(0,1-distance/width);
 }
 if(value>=low&&value<=high)return 1;
 const distance=value<low?low-value:value-high;
 return Math.max(0,1-distance/width);
}

export type LatestValue={value:number;unit:string;date:string;low?:number;high?:number;source:string;override:boolean};

export function latestByMetric(measurements:Measurement[],overrides?:Record<string,number>|null):Record<string,LatestValue>{
 const latest:Record<string,Measurement>={};
 for(const m of measurements){const n=normalized(m);const metric=metrics[m.metric]?m.metric:undefined;if(!metric)continue;const prev=latest[metric];if(!prev||n.date.localeCompare(prev.date)>=0)latest[metric]=n}
 const out:Record<string,LatestValue>={};
 for(const [metric,m] of Object.entries(latest))out[metric]={value:m.value,unit:m.unit,date:m.date,low:m.low,high:m.high,source:m.source,override:false};
 if(overrides)for(const [metric,value] of Object.entries(overrides)){if(!metrics[metric]||!Number.isFinite(value))continue;const base=out[metric]||{value:metrics[metric].typical[0],unit:metrics[metric].unit,date:'',source:''};out[metric]={...base,value,override:true}}
 return out;
}

export function organState(organ:OrganId,values:Record<string,LatestValue>):OrganState{
 const signals:Signal[]=(organBiomarkers[organ]||[]).flatMap(metric=>{
  const v=values[metric];if(!v)return [];
  const band=v.low!==undefined&&v.high!==undefined?{low:v.low,high:v.high,origin:'report' as const}:{low:metrics[metric].typical[0],high:metrics[metric].typical[1],origin:'general' as const};
  return [{metric,value:v.value,unit:v.unit,date:v.date,status:rangeStatus(v.value,band.low,band.high,metric),low:band.low,high:band.high,rangeOrigin:band.origin,source:v.source}];
 });
 const scored=signals.filter(s=>s.status!=='unknown');
 const score=scored.length?scored.reduce((n,s)=>n+(s.status==='good'?1:s.status==='watch'?.55:0),0)/scored.length:undefined;
 return {organ,status:score===undefined?'unknown':score>=.75?'good':score>=.45?'watch':'attention',score,signals};
}

export function allOrganStates(measurements:Measurement[],overrides?:Record<string,number>|null):Record<OrganId,OrganState>{
 const values=latestByMetric(measurements,overrides);
 return Object.fromEntries(organs.map(o=>[o.id,organState(o.id,values)])) as Record<OrganId,OrganState>;
}

export type BodyMorph={bulk:number;posture:number;muscle:number;knee:number;vitality:number};

export function bodyMorph(measurements:Measurement[],overrides?:Record<string,number>|null):BodyMorph{
 const values=latestByMetric(measurements,overrides);
 const h=(metric:string)=>{const v=values[metric];if(!v)return undefined;const [low,high]=metrics[metric].typical;return healthiness(v.value,low,high,metric)};
 const mean=(ids:string[],weights:number[])=>{let sum=0,total=0;ids.forEach((id,i)=>{const value=h(id);if(value===undefined)return;sum+=value*weights[i];total+=weights[i]});return total?sum/total:undefined};
 const vitality=mean(['hba1c','glucose','ldl','hdl','cholesterol','triglycerides','alt','ast','creatinine','egfr','hemoglobin','tsh','vitaminD','bmi'],[1.2,1,.8,.8,.6,.8,.7,.5,1,1,.8,.8,.8,1.1])??0.72;
 const metabolic=mean(['bmi','hba1c','glucose','triglycerides','ldl'],[1.4,.9,.7,.8,.7]);
 const bulk=metabolic===undefined?.3:Math.min(1,.08+.85*(1-metabolic));
 const frame=mean(['vitaminD','hemoglobin','creatinine','bmi'],[1.2,.9,.7,2]);
 const muscle=frame===undefined?.55:Math.min(1,.3+.68*frame);
 const postureMarkers=mean(['vitaminD','creatinine','ast','bmi'],[1,1,.8,1]);
 const postureDriver=postureMarkers===undefined?(1-vitality):(0.6*(1-vitality)+0.4*(1-postureMarkers));
 const posture=Math.min(1,.14+.66*postureDriver);
 const vitaminHealth=h('vitaminD'),bmiHealth=h('bmi');
 const knee=Math.min(1,.1+.42*(1-vitality)+(vitaminHealth===undefined?0:.28*(1-vitaminHealth))+(bmiHealth===undefined?0:.2*(1-bmiHealth)));
 return {bulk,posture,muscle,knee,vitality};
}

export const sliderBounds:Record<string,[number,number]>={
 hba1c:[3.5,12],glucose:[40,300],ldl:[30,250],hdl:[20,120],cholesterol:[80,350],triglycerides:[30,500],
 alt:[5,200],ast:[5,200],creatinine:[.2,3],egfr:[15,130],hemoglobin:[7,20],tsh:[.05,10],vitaminD:[5,80],bmi:[15,45],
 systolicBp:[70,200],diastolicBp:[40,130],restingHr:[35,150],spo2:[80,100],ferritin:[5,600],crp:[0,30],uricAcid:[1.5,12],bilirubin:[0.1,5],
};

export function simulationDefaults(measurements:Measurement[]):Record<string,number>{
 const values=latestByMetric(measurements);
 const out:Record<string,number>={};
 for(const id of Object.keys(values))out[id]=values[id].value;
 return out;
}

export type OrganPart={id:string;name:string;match:RegExp};
export const organParts:Partial<Record<OrganId,OrganPart[]>>={
 heart:[
  {id:'chambers',name:'Chambers & walls',match:/cavity of|wall of/i},
  {id:'valves',name:'Valves & cusps',match:/cusp|leaflet/i},
  {id:'coronary',name:'Coronary arteries',match:/coronary artery/i},
  {id:'veins',name:'Cardiac veins',match:/cardiac vein/i},
 ],
 lungs:[
  {id:'airways',name:'Larynx, trachea & bronchi',match:/larynx|trachea|main bronchus|bronchus/i},
  {id:'trees',name:'Lobes & bronchial trees',match:/lung|lobe|bronchial tree|bronch/i},
  {id:'vessels',name:'Pulmonary vessels',match:/pulmonary/i},
 ],
 brain:[
  {id:'cortex',name:'Cerebral cortex & fibers',match:/gyrus|sulcus|cortex|area|piriform|insula|fusiform|parahippocampal|white matter|internal capsule|corpus callosum|fornix|septum|commissure|olfactory/i},
  {id:'cerebellum',name:'Cerebellum',match:/cerebell|vermis|flocculus|nodulus/i},
  {id:'stem',name:'Brainstem',match:/midbrain|pons|medulla oblongata|colliculus|peduncle|lamina terminalis|tuber cinereum/i},
  {id:'nuclei',name:'Deep nuclei & limbic',match:/caudate|putamen|pallidus|thalamus|hippocampus|amygdala|accumbens|claustrum|basal forebrain|septal|bed nucleus|habenula|mammillary|geniculate|stria|subiculum|dentate/i},
  {id:'ventricles',name:'Ventricles',match:/ventricle|interventricular foramen|aqueduct/i},
  {id:'arteries',name:'Cerebral arteries',match:/cerebral artery|communicating artery|choroidal artery|cerebellar artery/i},
  {id:'veins',name:'Cerebral veins',match:/cerebral vein|basal vein/i},
 ],
 liver:[
  {id:'lobes',name:'Liver lobes',match:/lobe of liver|\bliver\b/i},
  {id:'biliary',name:'Gallbladder & bile ducts',match:/gallbladder|duct|biliary/i},
  {id:'arteries',name:'Hepatic arteries',match:/hepatic artery|vasculature/i},
  {id:'portal',name:'Portal veins',match:/portal vein/i},
  {id:'veins',name:'Hepatic veins',match:/hepatic vein/i},
 ],
 pancreas:[
  {id:'parenchyma',name:'Pancreas & duct',match:/pancreas|pancreatic duct|duct/i},
  {id:'vessels',name:'Splenic & pancreatic vessels',match:/splenic|pancreaticoduodenal|pancreatic artery|pancreatic vein/i},
 ],
 stomach:[
  {id:'stomach',name:'Stomach',match:/stomach/i},
  {id:'vessels',name:'Gastric vessels',match:/gastric/i},
 ],
 intestines:[
  {id:'duodenum',name:'Duodenum',match:/duodenum/i},
  {id:'small',name:'Small intestine (jejunum & ileum)',match:/small intestine|jejunum|ileum|ileocecal|taenia/i},
  {id:'colon',name:'Large intestine & colon',match:/large intestine|colon|colic|mesenteric|mesentery/i},
  {id:'rectum',name:'Rectum',match:/rectum/i},
  {id:'appendix',name:'Appendix',match:/appendix|mesoappendix/i},
 ],
 kidneys:[
  {id:'kidneys',name:'Kidneys (cortex, medulla & pelvis)',match:/kidney|cortex|medulla|pyramid|pelvis|calyx|papilla/i},
  {id:'arteries',name:'Renal arteries & vasculature',match:/renal artery|vasculature/i},
  {id:'veins',name:'Renal veins',match:/renal vein/i},
 ],
 bladder:[
  {id:'trigone',name:'Trigone, neck & orifices',match:/trigone|neck|orifice/i},
  {id:'bladder',name:'Bladder dome & fundus',match:/fundus|dome|bladder/i},
  {id:'ureters',name:'Ureters',match:/ureter(?!al orifice)/i},
  {id:'urethra',name:'Urethra',match:/urethra/i},
 ],
 glands:[
  {id:'pineal',name:'Pineal gland',match:/pineal/i},
  {id:'pituitary',name:'Pituitary gland',match:/pituitary/i},
  {id:'adrenals',name:'Adrenal glands',match:/adrenal/i},
  {id:'thymus',name:'Thymus gland',match:/thymus/i},
  {id:'vessels',name:'Suprarenal vessels',match:/suprarenal/i},
 ],
 eyes:[
  {id:'globe',name:'Eyeball, cornea & sclera',match:/eyeball|eye|cornea|sclera|vitreous|anterior chamber/i},
  {id:'lensiris',name:'Lens, iris & extraocular muscles',match:/\blens\b|iris|ciliary|choroid|muscle|rectus|oblique/i},
  {id:'retina',name:'Retina',match:/retina/i},
  {id:'optic',name:'Optic & orbital nerves',match:/optic|nerve|tendinous ring/i},
  {id:'lacrimal',name:'Lacrimal system',match:/lacrimal|tarsal/i},
  {id:'vessels',name:'Orbital vessels',match:/ophthalmic/i},
 ],
 bones:[
  {id:'spine',name:'Spine',match:/vertebr|sacrum|coccyx/i},
  {id:'thorax',name:'Ribs, sternum & shoulder girdle',match:/\brib\b|ribs|costal|sternum|clavicle|scapula/i},
  {id:'pelvis',name:'Pelvis',match:/hip bone/i},
  {id:'legs',name:'Leg bones',match:/femur|tibia|fibula|patella/i},
  {id:'arms',name:'Arm bones',match:/humerus|radius|ulna/i},
 ],
 muscles:[
  {id:'core',name:'Core',match:/abdominis|obliqu|pyramidal|quadratus lumborum|transversus/i},
  {id:'back',name:'Back',match:/spinalis|semispinalis|erector|latissimus|trapezius|splenius|rhomboideus|iliocostalis|longissimus/i},
  {id:'glutes',name:'Glutes',match:/gluteus/i},
  {id:'thighs',name:'Thighs',match:/femoris|vastus|adductor|gracilis|sartorius|tensor|hamstring/i},
  {id:'calves',name:'Calves & shins',match:/gastrocnemius|soleus|tibialis|peroneus|digitorum/i},
  {id:'shoulders',name:'Shoulders & arms',match:/deltoid|pectoralis|biceps|triceps|supraspinatus|infraspinatus|subscapularis|teres|coracobrachialis|brachialis|brachioradialis|anconeus/i},
 ],
};

/** Maps anatomical sub-structures to the biomarkers that provide context for them. */
export const partBiomarkers:Partial<Record<OrganId,Record<string,string[]>>>={
 heart:{
  chambers:['hemoglobin','bmi','hba1c','systolicBp','diastolicBp','restingHr'],
  valves:['systolicBp','diastolicBp','restingHr','crp'],
  coronary:['ldl','hdl','cholesterol','triglycerides','hba1c','systolicBp','diastolicBp','crp'],
 },
 lungs:{
  airways:['spo2','crp'],
  trees:['spo2','crp'],
  vessels:['spo2','restingHr','systolicBp'],
 },
 brain:{
  cortex:['hba1c','glucose','spo2'],
  arteries:['hba1c','glucose','systolicBp','diastolicBp','spo2'],
 },
 liver:{
  lobes:['alt','ast','cholesterol','triglycerides','ferritin','bilirubin'],
  biliary:['bilirubin'],
 },
 pancreas:{
  parenchyma:['hba1c','glucose'],
 },
 stomach:{
  stomach:['ferritin','crp'],
 },
 intestines:{
  duodenum:['ferritin','bilirubin'],
  small:['ferritin','crp'],
  colon:['crp','ferritin'],
 },
 kidneys:{
  kidneys:['creatinine','egfr','hba1c','uricAcid','systolicBp','diastolicBp'],
  arteries:['hba1c','egfr','systolicBp','diastolicBp'],
 },
 bladder:{
  bladder:['uricAcid'],
  ureters:['uricAcid'],
 },
 glands:{
  pituitary:['tsh'],
 },
 eyes:{
  retina:['hba1c','systolicBp'],
  vessels:['hba1c','systolicBp'],
 },
 bones:{
  spine:['vitaminD','bmi','crp'],
  thorax:['vitaminD','bmi','crp'],
  pelvis:['vitaminD','bmi'],
  legs:['vitaminD','bmi','hemoglobin','ferritin','uricAcid','crp'],
  arms:['vitaminD','bmi','crp'],
 },
 muscles:{
  core:['bmi','creatinine','ast'],
  back:['vitaminD','bmi','crp'],
  thighs:['vitaminD','creatinine','ast','bmi','crp'],
 },
};

const systemSearchById=new Map(systems.map(s=>[s.id,`${s.name} ${s.description}`]));
const extraStructureTerms:[RegExp,string][]=[
 [/vertebr|spinal/i,'spine backbone'],
 [/crani|skull|mandible|maxilla|zygomatic|parietal|frontal bone|occipital|temporal bone/i,'skull head jaw'],
 [/auditory|cochlea|tympanic|vestibul|malleus|incus|stapes|auricle|ear/i,'ear hearing'],
 [/pharynx|larynx|vocal|epiglottis|trachea/i,'throat airway voice'],
 [/colon|ileum|jejunum|duodenum|rectum|intestin|cecum|appendix/i,'gut bowel'],
 [/thorac|sternum|\brib\b|ribs|pectoral/i,'chest ribcage'],
];
const systemExtraTerms:Record<string,string>={
 integumentary:'skin',
 arterial:'blood vessel artery',
 venous:'blood vessel vein',
};

/** Builds a lowercase searchable string combining anatomical name, system labels, organ matches, and everyday terms. */
export function structureSearchText(name:string,system:string):string{
 const parts=[name,system,systemSearchById.get(system)||'',systemExtraTerms[system]||''];
 for(const o of organs)if(o.system===system||o.match.test(name))parts.push(o.id,o.name,o.description);
 for(const [re,terms] of extraStructureTerms)if(re.test(name))parts.push(terms);
 return parts.join(' ').toLowerCase();
}

/** Filters anatomical structures by requiring every whitespace-separated query token to match. */
export function filterStructures<T extends {name:string;system:string;searchText?:string}>(items:T[],query:string):T[]{
 const tokens=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 if(!tokens.length)return items;
 return items.filter(item=>{
  const text=item.searchText??structureSearchText(item.name,item.system);
  return tokens.every(t=>text.includes(t));
 });
}
