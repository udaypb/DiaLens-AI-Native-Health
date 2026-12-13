import {it} from 'node:test';
import assert from 'node:assert/strict';
import {pickableMeshes,organCameraDistance,stableStructureAnchor,fullBodyCameraDistance,localizedSelectionRadius} from './anatomy-render.ts';
import {contextsForPart,structureDescription,organContexts} from './organ-detail.ts';
import {organParts,organBiomarkers,type OrganId} from './organ.ts';
void it('repeated pointer picking cannot resurrect hidden parts or hidden systems',()=>{
 const shown={visible:true,parent:null,userData:{system:'cardiac'}};
 const hidden=Object.freeze({visible:false,parent:shown,userData:{system:'cardiac'}});
 const hiddenGroup=Object.freeze({visible:false,parent:null,userData:{}});
 const background=Object.freeze({visible:true,parent:hiddenGroup,userData:{system:'skeletal'}});
 const meshes=Object.freeze([shown,hidden,background]);
 for(let i=0;i<100;i++)assert.deepEqual(pickableMeshes(meshes,true),[shown]);
 assert.equal(hidden.visible,false);assert.equal(background.parent.visible,false);
});
void it('body picking skips transparent skin while preserving visible anatomy',()=>{
 const skin={visible:true,parent:null,userData:{system:'integumentary'}};
 const heart={visible:true,parent:null,userData:{system:'cardiac'}};
 assert.deepEqual(pickableMeshes([skin,heart],false),[heart]);
});
void it('portrait and landscape camera distances contain the complete organ sphere',()=>{
 for(const radius of [.025,.08,.25,1])for(const aspect of [.45,1,1.8]){
  const distance=organCameraDistance(radius,32,aspect);
  const angle=Math.atan(Math.tan(16*Math.PI/180)*Math.min(1,aspect));
  assert.ok(distance*Math.sin(angle)>radius);
 }
});
void it('every structure has an explanation; relationships only reference valid parts and measured tests',()=>{
 for(const [organ,parts] of Object.entries(organParts))for(const part of parts)assert.ok(structureDescription(organ as OrganId,part.id).length>35);
 for(const [organ,contexts] of Object.entries(organContexts))for(const c of contexts){
  for(const part of c.parts||[])assert.ok(organParts[organ as OrganId]?.some(p=>p.id===part));
  for(const metric of c.metrics)assert.ok(organBiomarkers[organ].includes(metric));
 }
 assert.deepEqual(contextsForPart('heart','coronary',[]),[]);
 assert.deepEqual(contextsForPart('heart','veins',['ldl']),[]);
 assert.equal(contextsForPart('heart','valves',['ldl']).length,1);
 assert.equal(contextsForPart('heart','coronary',['ldl']).length,1);
});

void it('structure anchors stay bound through rotation, hiding and future augmentation',()=>{
 const original={radius:.2,name:'original mesh',visible:true};
 const smaller={radius:.1,name:'small mesh',visible:true};
 const anchor=stableStructureAnchor([smaller,original]);
 assert.equal(anchor,original);
 const added={radius:.9,name:'new augmented mesh',visible:true};
 for(let frame=0;frame<360;frame++){
  original.visible=frame%2===0;
  assert.equal(stableStructureAnchor([added,smaller,original],anchor),original);
 }
 assert.equal(stableStructureAnchor([],anchor),original);
 assert.equal(stableStructureAnchor([]),undefined);
});
void it('full body reset fits the complete body in portrait and landscape',()=>{
 for(const aspect of [.3,.45,.7,1,1.8,2.4]){
  const d=fullBodyCameraDistance(32,aspect),tan=Math.tan(16*Math.PI/180);
  assert.ok((d-.22)*tan>.98,'head and feet must be inside frame');
  assert.ok((d-.22)*tan*aspect>.48,'hands must be inside frame');
 }
 assert.ok(fullBodyCameraDistance(32,.3)>fullBodyCameraDistance(32,1.8));
});
void it('broad muscle selections are localized while tiny structures stay fully highlighted',()=>{
 assert.equal(localizedSelectionRadius('muscular',.03),0);
 assert.equal(localizedSelectionRadius('digestive',.2),0);
 assert.ok(localizedSelectionRadius('muscular',.2)>0);
 assert.ok(localizedSelectionRadius('muscular',.2)<.2);
});
