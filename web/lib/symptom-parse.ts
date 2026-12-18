import {organById,type OrganId} from './organ.ts';

export interface ParsedSymptoms{
 organs:OrganId[];
 systems:string[];
 labels:string[];
 severity:1|2|3;
 suggestedTitle:string;
}

interface SymptomRule{
 pattern:RegExp;
 organ:OrganId;
 label:string;
}

const SYMPTOM_RULES:SymptomRule[]=[
 {pattern:/\b(chest\s*(?:pain|tightness|pressure|ache|discomfort)|palpitation|racing\s*heart|heart\s*(?:beat|flutter|pain)|angina)\b/i,organ:'heart',label:'Chest / heart symptom'},
 {pattern:/\b(shortness\s*of\s*breath|breathless|wheez(?:e|ing)|cough(?:ing)?|lung|chest\s*congestion|phlegm|asthma)\b/i,organ:'lungs',label:'Breathing / lung symptom'},
 {pattern:/\b(headache|migraine|dizz(?:y|iness)|vertigo|brain\s*fog|confusion|memory|insomnia|sleep\s*(?:issue|trouble|poor)|fatigue|tired(?:ness)?|exhausted)\b/i,organ:'brain',label:'Head / neurological symptom'},
 {pattern:/\b(jaundice|yellow\s*(?:skin|eyes)|right\s*upper\s*(?:quadrant|abdomen)|liver)\b/i,organ:'liver',label:'Liver / upper abdomen symptom'},
 {pattern:/\b(blood\s*sugar|hypoglycemi|hyperglycemi|pancreas|shaky\s*after\s*(?:eating|meals))\b/i,organ:'pancreas',label:'Metabolic / glucose symptom'},
 {pattern:/\b(stomach\s*(?:pain|ache|cramp|upset)|nausea|vomit(?:ing)?|heartburn|acid\s*reflux|indigestion|gastritis|appetite\s*loss)\b/i,organ:'stomach',label:'Stomach / reflux symptom'},
 {pattern:/\b(bloat(?:ed|ing)|diarrhea|constipation|abdominal\s*(?:pain|cramp)|belly\s*ache|bowel|ibs|gas\s*pain)\b/i,organ:'intestines',label:'Digestive / bowel symptom'},
 {pattern:/\b(flank\s*pain|kidney|lower\s*side\s*ache|renal)\b/i,organ:'kidneys',label:'Kidney / flank symptom'},
 {pattern:/\b(urinat(?:e|ion|ing)|bladder|burning\s*pee|frequent\s*pee|urgency|nocturia)\b/i,organ:'bladder',label:'Bladder / urinary symptom'},
 {pattern:/\b(thyroid|hormone|hot\s*flash|cold\s*intolerance|night\s*sweats|gland|swollen\s*neck)\b/i,organ:'glands',label:'Endocrine / gland symptom'},
 {pattern:/\b(eye\s*(?:pain|strain|ache)|dry\s*eyes|blurry\s*vision|vision\s*(?:blur|change)|red\s*eyes|floaters)\b/i,organ:'eyes',label:'Eye / vision symptom'},
 {pattern:/\b(back\s*(?:pain|ache)|lower\s*back|spine|neck\s*pain|joint\s*(?:pain|stiffness|ache)|knee\s*(?:pain|ache|stiff)|hip\s*(?:pain|ache)|shoulder\s*(?:pain|ache)|wrist|ankle|arthritis|bone\s*pain)\b/i,organ:'bones',label:'Joint / spine / bone pain'},
 {pattern:/\b(muscle\s*(?:pain|ache|soreness|cramp|spasm|weakness)|sore\s*(?:legs|arms|calves|thighs|muscles)|charley\s*horse|strain)\b/i,organ:'muscles',label:'Muscle pain / soreness'},
];

const SEVERE_RE=/\b(severe|intense|sharp|stabbing|unbearable|throbbing|excruciating|worst|bad|awful|10\/10|9\/10|8\/10)\b/i;
const MILD_RE=/\b(mild|slight|minor|little|faint|light|occasional)\b/i;

/** Extracts affected organs, body systems, labels, and severity from a plain-language symptom description. */
export function parsePlainLanguageSymptoms(text:string):ParsedSymptoms{
 const trimmed=text.trim();
 const foundOrgans=new Set<OrganId>();
 const foundLabels:string[]=[];
 for(const rule of SYMPTOM_RULES){
  if(rule.pattern.test(trimmed)){
   foundOrgans.add(rule.organ);
   if(!foundLabels.includes(rule.label))foundLabels.push(rule.label);
  }
 }
 // Generic pain fallback when user mentions pain/ache without a specific body part
 if(foundOrgans.size===0&&/\b(pain|ache|aching|hurt|hurting|sore|discomfort|stiff)\b/i.test(trimmed)){
  foundOrgans.add('muscles');
  foundLabels.push('General pain / discomfort');
 }
 const organs=[...foundOrgans];
 const systems=[...new Set(organs.map(id=>organById(id)?.system).filter((s):s is string=>Boolean(s)))];
 const severity:1|2|3=SEVERE_RE.test(trimmed)?3:MILD_RE.test(trimmed)?1:2;
 const suggestedTitle=foundLabels.length
  ?`Symptom log · ${foundLabels.slice(0,2).join(', ')}`
  :'Custom symptom note';
 return{organs,systems,labels:foundLabels,severity,suggestedTitle};
}
