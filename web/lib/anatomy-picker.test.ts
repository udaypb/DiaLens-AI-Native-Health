import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAnatomyPicker} from './anatomy-picker.ts';

const SIZE=27,CENTER=13;

function mockRenderer(){
 const geometry=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial();
 const a=new THREE.Mesh(geometry,material),b=new THREE.Mesh(geometry,material);a.name=b.name='same name';b.position.x=3;
 const camera=new THREE.PerspectiveCamera(32,2,.01,100);camera.position.z=4;camera.updateMatrixWorld();
 const projection=camera.projectionMatrix.clone(),originalTarget={},clear=new THREE.Color('#314159');
 let current:unknown=originalTarget,alpha=.4,patched=0,fail=false,escalate=false,reads=0;
 const renders:number[]=[];
 const renderer={getRenderTarget:()=>current,getClearAlpha:()=>alpha,getClearColor:(c:THREE.Color)=>c.copy(clear),
  setRenderTarget:(t:unknown)=>{current=t},setClearColor:(c:THREE.Color|number,a:number)=>{clear.set(c);alpha=a},clear:()=>{},
  render:(scene:THREE.Scene)=>{renders.push(reads);assert.equal(a.material,material);assert.equal(b.material,material);assert.equal(scene.children.length,2);assert.equal(scene.children[1].matrix.elements[12],3);if(fail)throw Error('render failure')},
  readRenderTargetPixels:(_t:unknown,_x:number,_y:number,_w:number,_h:number,p:Uint8Array)=>{
   p.fill(0);reads++;
   if(escalate&&reads===1)return;               // smallest window: nothing under the pointer
   if(escalate){p[(CENTER*SIZE+CENTER)*4]=1;return} // widened window: thin piece just off-center
   p[(CENTER*SIZE+CENTER)*4]=2;p[(CENTER*SIZE+(CENTER+1))*4]=1;
  }
 } as unknown as THREE.WebGLRenderer;
 const api={renderer,a,b,camera,projection,originalTarget,clear,
  get patched(){return patched},get fail(){return fail},set fail(v:boolean){fail=v},
  get escalate(){return escalate},set escalate(v:boolean){escalate=v;reads=0;renders.length=0},
  get reads(){return reads},get renders(){return renders},
  state(){return{target:current,alpha,alphaHex:clear.getHexString()}},
  dispose(){geometry.dispose();material.dispose()}};
 const picker=createAnatomyPicker(renderer,()=>{patched++});
 return {api,picker};
}

void test('pixel picking preserves exact identity, live scene, camera and renderer state',()=>{
 const {api,picker}=mockRenderer();
 assert.equal(picker.pick([api.a,api.b],api.camera,100,100,800,400,true),api.b);
 assert.equal(api.patched,2);assert.equal(api.state().target,api.originalTarget);assert.equal(api.state().alpha,.4);assert.equal(api.state().alphaHex,'314159');
 assert.deepEqual(api.camera.projectionMatrix,api.projection);assert.equal(api.camera.view,null);
 // The smallest window hit closest to the pointer wins, so no wider window renders.
 assert.equal(api.renders.length,1);assert.equal(api.reads,1);
 assert.equal(picker.pick([api.a,api.b],api.camera,100,100,800,400,false),api.b);assert.equal(api.patched,2);
 api.fail=true;assert.throws(()=>picker.pick([api.a,api.b],api.camera,100,100,800,400,true),/render failure/);
 assert.equal(api.state().target,api.originalTarget);assert.equal(api.state().alpha,.4);
 picker.dispose();api.dispose();
});

void test('a click that misses everything nearby widens the window instead of failing',()=>{
 const {api,picker}=mockRenderer();api.escalate=true;
 assert.equal(picker.pick([api.a,api.b],api.camera,100,100,800,400,true),api.a);
 // Both the exact 7px window and the widened 15px window were consulted.
 assert.equal(api.renders.length,2);assert.equal(api.reads,2);
 assert.equal(api.state().target,api.originalTarget);assert.equal(api.state().alpha,.4);
 assert.equal(picker.pick([],api.camera,100,100,800,400,true),undefined);
 picker.dispose();api.dispose();
});
