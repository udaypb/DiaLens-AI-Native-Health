import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {ageAtDate,ageReferenceBand,defaultProfile} from './profile.ts';
import {applyEventsToOrgans,computeFreshness,recordToHealthEvent,stateAtDate,type HealthEvent} from './evolution.ts';
import {demoRecords} from './health.ts';

describe('profile & age reference bands',()=>{
 it('computes user age accurately at observation dates',()=>{
  const p={...defaultProfile('male'),birthYear:1990,birthMonth:6};
  assert.equal(ageAtDate(p,'2020-05-01'),29);
  assert.equal(ageAtDate(p,'2020-07-01'),30);
 });

 it('adjusts reference bands by sex and age when report range is absent',()=>{
  const femHgb=ageReferenceBand('hemoglobin',35,'female');
  const maleHgb=ageReferenceBand('hemoglobin',35,'male');
  assert.equal(femHgb.origin,'age_reference');
  assert.ok(femHgb.low<maleHgb.low);
  const olderEgfr=ageReferenceBand('egfr',72,'male');
  const youngEgfr=ageReferenceBand('egfr',30,'male');
  assert.ok(olderEgfr.low<youngEgfr.low);

  const femFerritin=ageReferenceBand('ferritin',35,'female');
  const maleFerritin=ageReferenceBand('ferritin',35,'male');
  assert.equal(femFerritin.low,15);assert.equal(femFerritin.high,150);
  assert.equal(maleFerritin.low,30);assert.equal(maleFerritin.high,300);

  const femUric=ageReferenceBand('uricAcid',35,'female');
  const maleUric=ageReferenceBand('uricAcid',35,'male');
  assert.equal(femUric.low,2.4);assert.equal(femUric.high,6.0);
  assert.equal(maleUric.low,3.4);assert.equal(maleUric.high,7.0);

  const pedEgfr=ageReferenceBand('egfr',12,'female');
  assert.equal(pedEgfr.origin,'general');
  const pedHgb=ageReferenceBand('hemoglobin',10,'female');
  assert.equal(pedHgb.origin,'general');
  assert.deepEqual(olderEgfr,{low:60,high:95,origin:'age_reference'});
  const femYoungEgfr=ageReferenceBand('egfr',30,'female');
  assert.ok(femYoungEgfr.low<youngEgfr.low);
  assert.deepEqual(ageReferenceBand('tsh',68,'female'),{low:0.5,high:6.5,origin:'age_reference'});
 });
});

describe('organ evolution & sub-structure updates',()=>{
 it('decays freshness over time with a 365-day half-life floored at 0.25',()=>{
  assert.equal(computeFreshness('2026-01-01','2026-01-01'),1);
  const oneYear=computeFreshness('2025-01-01','2026-01-01');
  assert.ok(Math.abs(oneYear-0.5)<0.02);
  const fiveYears=computeFreshness('2020-01-01','2026-01-01');
  assert.equal(fiveYears,0.25);
 });

 it('updates individual organs, sub-structures, and timeline keyframes from events',()=>{
  const profile={...defaultProfile('female'),birthYear:1990};
  const events:HealthEvent[]=[
   {
    id:'e1',
    timestamp:'2024-06-01',
    userAge:ageAtDate(profile,'2024-06-01'),
    source:'lab_upload',
    reviewedByUser:true,
    metrics:[{metric:'ldl',value:160,unit:'mg/dL'}],
   },
   {
    id:'e2',
    timestamp:'2026-06-01',
    userAge:ageAtDate(profile,'2026-06-01'),
    source:'manual_organ_note',
    reviewedByUser:true,
    metrics:[{metric:'ldl',value:92,unit:'mg/dL'}],
    organInputs:[{organ:'bones',partId:'spine',kind:'observation',label:'Lower back stiffness',severity:2}],
   },
  ];
  const {organs,bodyState}=applyEventsToOrgans(profile,events,'2026-06-01');
  assert.equal(organs.heart.timeline.length,2);
  assert.equal(organs.heart.timeline[0].status,'attention');
  assert.equal(organs.heart.current.status,'good');
  assert.equal(organs.heart.current.parts.coronary.status,'good');
  assert.equal(organs.bones.current.parts.spine.status,'watch');
  assert.equal(organs.bones.current.parts.spine.recentNotes[0].label,'Lower back stiffness');
  assert.equal(bodyState.userAge,36);

  const past=stateAtDate(organs,bodyState,'2024-12-01');
  assert.equal(past.organStates.heart.status,'attention');
  assert.equal(past.organStates.heart.signals.length,1);
  assert.equal(past.organStates.heart.signals[0].value,160);
  assert.equal(past.organStates.heart.signals[0].status,'attention');
  assert.equal(organs.heart.current.signals[0].value,92);
  assert.equal(past.userAge,34);
 });

 it('filters tombstoned and superseded events during organ evolution',()=>{
  const profile={...defaultProfile('male'),birthYear:1990};
  const events:HealthEvent[]=[
   {
    id:'e1',
    timestamp:'2025-01-10',
    userAge:34,
    source:'lab_upload',
    reviewedByUser:true,
    metrics:[{metric:'ldl',value:190,unit:'mg/dL'}],
   },
   {
    id:'e2',
    timestamp:'2025-02-10',
    userAge:34,
    source:'lab_upload',
    reviewedByUser:true,
    metrics:[{metric:'crp',value:12,unit:'mg/L'}],
   },
   {
    id:'e3',
    timestamp:'2025-03-01',
    userAge:34,
    source:'manual_metric',
    reviewedByUser:true,
    replacesEventId:'e1',
    metrics:[{metric:'ldl',value:90,unit:'mg/dL'}],
   },
   {
    id:'e4',
    timestamp:'2025-04-01',
    userAge:34,
    source:'manual_metric',
    reviewedByUser:true,
    tombstoneForEventId:'e2',
   },
  ];
  const {organs,bodyState}=applyEventsToOrgans(profile,events,'2025-04-01');
  assert.equal(organs.heart.current.status,'good');
  assert.equal(organs.heart.current.signals.length,1);
  assert.equal(organs.heart.current.signals[0].metric,'ldl');
  assert.equal(organs.heart.current.signals[0].value,90);
  assert.equal(organs.lungs.current.status,'unknown');
  assert.equal(bodyState.timeline.length,1);
  assert.equal(bodyState.timeline[0].date,'2025-03-01');
 });

 it('converts legacy HealthRecords cleanly to HealthEvents',()=>{
  const profile=defaultProfile();
  const demo=demoRecords();
  const events=demo.map(r=>recordToHealthEvent(r,profile));
  const {organs}=applyEventsToOrgans(profile,events,'2026-09-08');
  assert.equal(organs.heart.timeline.length,5);
  assert.equal(organs.heart.current.status,'good');
 });

 it('preserves multiple same-day events in organ and body timelines',()=>{
  const profile=defaultProfile('male');
  const events:HealthEvent[]=[
   {id:'same-1',timestamp:'2026-05-01T08:00:00Z',userAge:30,source:'lab_upload',reviewedByUser:true,metrics:[{metric:'ldl',value:150,unit:'mg/dL'}]},
   {id:'same-2',timestamp:'2026-05-01T14:00:00Z',userAge:30,source:'manual_metric',reviewedByUser:true,metrics:[{metric:'ldl',value:95,unit:'mg/dL'}]},
  ];
  const {organs,bodyState}=applyEventsToOrgans(profile,events,'2026-05-01');
  assert.equal(organs.heart.timeline.length,2);
  assert.equal(bodyState.timeline.length,2);
  assert.equal(organs.heart.timeline[0].triggerEventId,'same-1');
  assert.equal(organs.heart.timeline[1].triggerEventId,'same-2');
 });
});
