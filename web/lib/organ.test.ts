import {it} from 'node:test';
import assert from 'node:assert/strict';
import {allOrganStates,biomarkerOrgans,bodyMorph,filterStructures,latestByMetric,organs,partBiomarkers,rangeStatus,simulationDefaults,sliderBounds,statusLabel,systemsForMetric,organBiomarkers} from './organ.ts';
import {contextsForPart,organContexts} from './organ-detail.ts';
import {demoRecords,metrics,normalized} from './health.ts';

it('maps one biomarker to several organs',()=>{assert.deepEqual(biomarkerOrgans.hba1c,['pancreas','heart','kidneys','eyes','brain']);assert.ok(biomarkerOrgans.creatinine.includes('muscles'))});
it('keeps every catalog organ and mapping valid',()=>{const ids=organs.map(o=>o.id);for(const list of Object.values(biomarkerOrgans))for(const id of list)assert.ok(ids.includes(id as never));for(const id of ids)assert.ok(organBiomarkers[id].length>0||['lungs','stomach','intestines','bladder'].includes(id))});
it('links a metric to all systems of its organs',()=>{assert.deepEqual(systemsForMetric('hba1c'),['digestive','cardiac','urinary','sensory','nervous'])});
it('classifies values against a band with a near-edge tier',()=>{assert.equal(rangeStatus(5,4,5.6),'good');assert.equal(rangeStatus(5.7,4,5.6),'watch');assert.equal(rangeStatus(9,4,5.6),'attention')});
it('turns records into a matrix of signals per organ',()=>{
 const states=allOrganStates(demoRecords().flatMap(r=>r.measurements));
 assert.equal(states.heart.signals.length,4);assert.equal(states.kidneys.signals.length,2);assert.equal(states.pancreas.signals.length,2);assert.equal(states.bones.signals.length,2);
 assert.ok(states.heart.signals.some(s=>s.metric==='hba1c'&&s.rangeOrigin==='report'));
 assert.equal(states.stomach.signals.length,0);assert.equal(states.stomach.status,'unknown');
});
it('prefers report ranges over general bands',()=>{const [m]=demoRecords()[0].measurements.filter(x=>x.metric==='hba1c');const values=latestByMetric([m]);assert.equal(values.hba1c.low,4);assert.equal(values.hba1c.high,5.6)});
it('scores an organ better when every signal sits inside its band',()=>{
 const states=allOrganStates(demoRecords().flatMap(r=>r.measurements),{ldl:80,bmi:22,hba1c:5,glucose:85});
 assert.equal(states.heart.status,'good');assert.ok((states.heart.score as number)>=.95);
 const poor=allOrganStates([{id:'x',metric:'hba1c',value:9.5,unit:'%',date:'2026-09-01',source:'lab',excerpt:''}],{});
 assert.equal(poor.heart.status,'attention');
});
it('morphs the reference body toward heavy and slouched when signals are poor and upright and lean when they are good',()=>{
 const bad=bodyMorph([{id:'x',metric:'hba1c',value:9.8,unit:'%',date:'2026-09-01',source:'lab',excerpt:''},{id:'y',metric:'bmi',value:38,unit:'kg/m²',date:'2026-09-01',source:'lab',excerpt:''},{id:'z',metric:'glucose',value:180,unit:'mg/dL',date:'2026-09-01',source:'lab',excerpt:''}],{});
 assert.ok(bad.bulk>.7);assert.ok(bad.posture>.5);assert.ok(bad.knee>.4);assert.ok(bad.muscle<.5);
 const good=bodyMorph([],{hba1c:5,glucose:85,ldl:80,hdl:60,cholesterol:160,triglycerides:90,alt:20,ast:25,creatinine:.9,egfr:105,hemoglobin:15,tsh:2,vitaminD:38,bmi:22});
 assert.ok(good.bulk<.25);assert.ok(good.posture<.3);assert.ok(good.muscle>.8);assert.ok(good.knee<.2);
});
it('seeds simulation values from reported metrics only, so unmeasured tests never dilute organ status',()=>{
 const defaults=simulationDefaults(demoRecords().flatMap(r=>r.measurements));
 assert.equal(defaults.hba1c,5.5);assert.equal(defaults.bmi,24.3);assert.equal(defaults.tsh,undefined);
 assert.equal(Object.keys(defaults).length,8);
 const states=allOrganStates(demoRecords().flatMap(r=>r.measurements),{...defaults,bmi:43.5});
 assert.equal(states.heart.status,'watch');assert.equal(states.muscles.status,'watch');assert.equal(states.bones.status,'watch');
});
it('matches anatomical structures by everyday terms as well as exact names',()=>{
 const items=[
  {id:'1',name:'Cavity of left ventricle',system:'cardiac'},
  {id:'2',name:'Right main bronchus',system:'respiratory'},
  {id:'3',name:'Thoracic vertebra T4',system:'skeletal'},
  {id:'4',name:'Skin of trunk',system:'integumentary'},
 ];
 assert.deepEqual(filterStructures(items,'heart').map(x=>x.id),['1']);
 assert.deepEqual(filterStructures(items,'heart ventricle').map(x=>x.id),['1']);
 assert.deepEqual(filterStructures(items,'lung').map(x=>x.id),['2']);
 assert.deepEqual(filterStructures(items,'spine').map(x=>x.id),['3']);
 assert.deepEqual(filterStructures(items,'skin').map(x=>x.id),['4']);
 assert.deepEqual(filterStructures(items,'nonexistent'),[]);
});
it('supports the 8 new consumer vitals/biomarkers, unit conversions, and expanded organ/part mappings',()=>{
 const newMetrics=['systolicBp','diastolicBp','restingHr','spo2','ferritin','crp','uricAcid','bilirubin'];
 for(const m of newMetrics){
  assert.ok(metrics[m],`missing metric ${m}`);
  assert.ok(sliderBounds[m],`missing sliderBounds ${m}`);
  assert.ok((biomarkerOrgans[m]||[]).length>0,`missing biomarkerOrgans ${m}`);
 }
 const normUric=normalized({id:'u1',metric:'uricAcid',value:356.88,unit:'µmol/L',date:'2026-09-01',source:'lab',excerpt:''});
 assert.equal(normUric.unit,'mg/dL');
 assert.ok(Math.abs(normUric.value-6)<0.01);
 const normBili=normalized({id:'b1',metric:'bilirubin',value:17.1,unit:'umol/L',date:'2026-09-01',source:'lab',excerpt:''});
 assert.equal(normBili.unit,'mg/dL');
 assert.ok(Math.abs(normBili.value-1)<0.01);

 assert.ok(partBiomarkers.heart?.valves?.includes('systolicBp'));
 assert.ok(partBiomarkers.liver?.biliary?.includes('bilirubin'));
 assert.ok(partBiomarkers.bones?.legs?.includes('ferritin'));
 assert.ok(partBiomarkers.lungs?.airways?.includes('spo2'));
 assert.ok(partBiomarkers.stomach?.stomach?.includes('crp'));
 assert.ok(partBiomarkers.intestines?.small?.includes('ferritin'));
 assert.ok(partBiomarkers.bladder?.bladder?.includes('uricAcid'));

 const states=allOrganStates([
  {id:'m1',metric:'spo2',value:98,unit:'%',date:'2026-09-01',source:'wearable',excerpt:''},
  {id:'m2',metric:'crp',value:1.2,unit:'mg/L',date:'2026-09-01',source:'lab',excerpt:''},
  {id:'m3',metric:'uricAcid',value:5.0,unit:'mg/dL',date:'2026-09-01',source:'lab',excerpt:''},
 ]);
 assert.equal(states.lungs.status,'good');
 assert.equal(states.stomach.status,'good');
 assert.equal(states.intestines.status,'good');
 assert.equal(states.bladder.status,'good');
});
it('uses updated watch label, directional high-is-good ranges, and updated part/context mappings',()=>{
 assert.equal(statusLabel.watch,'Borderline outside');
 assert.equal(rangeStatus(95,40,80,'hdl'),'good');
 assert.equal(rangeStatus(38,40,80,'hdl'),'watch');
 assert.equal(rangeStatus(100,95,100,'spo2'),'good');
 assert.equal(rangeStatus(125,90,120,'egfr'),'good');
 assert.ok(!partBiomarkers.liver?.biliary?.includes('cholesterol'));
 assert.ok(!partBiomarkers.liver?.biliary?.includes('triglycerides'));
 assert.deepEqual(partBiomarkers.bones?.thorax,['vitaminD','bmi','crp']);
 assert.deepEqual(partBiomarkers.bones?.arms,['vitaminD','bmi','crp']);
 assert.ok((organContexts.brain||[]).length>0);
 assert.ok(contextsForPart('heart','valves',['ldl']).length>0);
 assert.ok(contextsForPart('glands','adrenals',['tsh']).length>0);
 assert.equal(contextsForPart('eyes','vessels',['hba1c']).length,0);
});
