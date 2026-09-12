import {it} from 'node:test';
import assert from 'node:assert/strict';
import {allOrganStates,biomarkerOrgans,bodyMorph,latestByMetric,organs,rangeStatus,simulationDefaults,systemsForMetric,organBiomarkers} from './organ.ts';
import {demoRecords,metrics} from './health.ts';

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
